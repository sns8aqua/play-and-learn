import { describe, expect, it } from 'vitest';
import type { RawFile } from '../../src/games/content/check';
import { importCsv } from './import';

const modules = import.meta.glob('../../content/**/*.json', { eager: true, import: 'default' });
const EXISTING: RawFile[] = Object.entries(modules).map(([path, data]) => ({
  path: path.replace('../../', ''),
  data,
}));
const OPTS = { today: '2026-12-30', source: 'Test source' };
const HEADER = 'category,difficulty,text';

describe('importCsv for party words (Phase 14)', () => {
  it('imports words as drafts into the category file with new ids', () => {
    const r = importCsv(`${HEADER}\nAnimals,easy,Horse\nJobs,hard,Blacksmith`, 'party-words', EXISTING, OPTS);
    expect(r.errors).toEqual([]);
    expect(r.changes.map((c) => c.path)).toEqual([
      'content/party-words/animals.json',
      'content/party-words/jobs.json',
    ]);
    const added = r.changes.flatMap((c) => c.data.items.filter((i) => i.review.source === 'Test source'));
    expect(added.map((i) => i.id)).toEqual(['party-easy-41', 'party-hard-31']);
    expect(added.every((i) => i.review.status === 'draft')).toBe(true);
  });

  it('rejects duplicates and banned words before anything is written', () => {
    const dup = importCsv(`${HEADER}\nAnimals,easy,dog`, 'party-words', EXISTING, OPTS);
    expect(dup.errors.join()).toMatch(/line 2: duplicate word "dog"/);
    const banned = importCsv(`${HEADER}\nActions,medium,Shooting stars`, 'party-words', EXISTING, OPTS);
    expect(banned.changes).toEqual([]);
    expect(banned.errors.join()).toMatch(/banned word\(s\) shooting/);
  });
});
