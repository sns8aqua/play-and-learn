import { describe, expect, it } from 'vitest';
import { PARTY_GAME_CATEGORIES } from './banks';
import { checkContent, type RawFile } from './check';
import { bannedWordsIn, checkPartyWords } from './partyRules';
import { PARTY_ENTRIES, PARTY_QUESTIONS, PARTY_WORDS } from './partyWords';

const modules = import.meta.glob('../../../content/**/*.json', { eager: true, import: 'default' });
const REAL: RawFile[] = Object.entries(modules).map(([path, data]) => ({
  path: path.replace('../../../', ''),
  data,
}));
const TODAY = '2026-12-30';
type Item = Record<string, unknown>;
const items = (f: RawFile) => (f.data as { items: Item[] }).items;
const party = (files: RawFile[], name: string) =>
  files.find((f) => f.path === `content/party-words/${name}.json`)!;
const errorsAfter = (change: (files: RawFile[]) => void) => {
  const files = structuredClone(REAL);
  change(files);
  return checkContent(files, { today: TODAY }).errors.join('\n');
};

describe('party words bank', () => {
  it('is valid, bundled and entirely draft until a person reviews it', () => {
    const r = checkContent(REAL, { today: TODAY });
    expect(r.errors).toEqual([]);
    expect(r.stats.find((s) => s.bank === 'party-words')).toMatchObject({
      total: 110,
      byDifficulty: { easy: 40, medium: 40, hard: 30 },
      byStatus: { draft: 110, reviewed: 0, 'needs-recheck': 0 },
    });
    expect(checkPartyWords(PARTY_QUESTIONS)).toEqual([]);
    expect(PARTY_WORDS).toHaveLength(110);
    expect(PARTY_ENTRIES.every((e) => e.review.status === 'draft')).toBe(true);
  });

  it('gives each game at least 20 words per difficulty after its category filter', () => {
    for (const categories of Object.values(PARTY_GAME_CATEGORIES)) {
      for (const d of ['easy', 'medium', 'hard']) {
        const n = PARTY_WORDS.filter((w) => w.difficulty === d && categories.includes(w.category));
        expect(n.length).toBeGreaterThanOrEqual(20);
      }
    }
  });

  it('matches banned words as whole words only', () => {
    expect(bannedWordsIn('Shoot a GUN')).toEqual(['gun', 'shoot']);
    expect(bannedWordsIn('Skill')).toEqual([]);
    expect(bannedWordsIn('Hello')).toEqual([]);
  });

  it('rejects a banned word, a duplicate and a bad shape', () => {
    const text = errorsAfter((files) => {
      const animals = items(party(files, 'animals'));
      animals[0]!.text = 'Stupid dog';
      animals[1]!.text = 'giraffe'; // duplicate of a medium word, case-insensitive
      animals[2]!.text = 'Fish!';
    });
    expect(text).toMatch(/party-easy-01": banned word\(s\) stupid/);
    expect(text).toMatch(/duplicate word "Giraffe" \(also party-easy-02\)/);
    expect(text).toMatch(/party-easy-03": "Fish!" must be letters/);
  });

  it('keeps film titles out of the easy (ages 4-6) words and rejects unknown categories', () => {
    const text = errorsAfter((files) => {
      items(party(files, 'movies-for-kids'))[0]!.difficulty = 'easy';
      items(party(files, 'jobs'))[0]!.category = 'Cars';
    });
    expect(text).toMatch(/easy words \(ages 4-6\) cannot be in "Movies for kids"/);
    expect(text).toMatch(/category "Cars" is not one of/);
  });

  it('fails when a game would run short of words', () => {
    const text = errorsAfter((files) => {
      for (const name of ['animals', 'jobs']) {
        const f = party(files, name);
        (f.data as { items: Item[] }).items = items(f).filter((i) => i.difficulty !== 'hard');
      }
    });
    expect(text).toMatch(/pictionary: only 12 hard words \(need 20\)/);
  });
});
