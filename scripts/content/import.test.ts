import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkContent, type RawFile } from '../../src/games/content/check';
import { CSV_LAYOUTS, importCsv } from './import';
import { parseCsv } from './csv';

const modules = import.meta.glob('../../content/**/*.json', { eager: true, import: 'default' });
const EXISTING: RawFile[] = Object.entries(modules).map(([path, data]) => ({
  path: path.replace('../../', ''),
  data,
}));
const OPTS = { today: '2026-12-30', source: 'Test source' };

const HEADER = 'category,difficulty,prompt,correct,wrong1,wrong2,wrong3,explanation';
const row = (prompt: string, extra = '') =>
  `Animals,easy,${prompt},Whale,Shark,Eel,Cod,Whales are mammals.${extra}`;

describe('importCsv', () => {
  it('imports valid rows as drafts with new ids, the source recorded, and a valid result', () => {
    const r = importCsv(`${HEADER}\n${row('Which sea animal is a mammal?')}\n${row('Which one sings?')}`, 'trivia-battle', EXISTING, OPTS);
    expect(r.errors).toEqual([]);
    expect(r.added).toBe(2);
    expect(r.changes.map((c) => c.path)).toEqual(['content/trivia-battle/animals.json']);
    const added = r.changes[0]!.data.items.filter((i) => i.review.source === 'Test source');
    expect(added.map((i) => i.id)).toEqual(['trivia-easy-37', 'trivia-easy-38']);
    expect(added.every((i) => i.review.status === 'draft')).toBe(true);
    const after = EXISTING.map((f) => {
      const change = r.changes.find((c) => c.path === f.path);
      return change ? { path: f.path, data: change.data } : f;
    });
    expect(checkContent(after, { today: OPTS.today }).errors).toEqual([]);
  });

  it('reports bad rows with line numbers and returns nothing to write', () => {
    const csv = [
      HEADER,
      row('Good question?'),
      'Animals,easy,,Whale,Shark,Eel,Cod,Missing prompt',
      'Animals,impossible,Bad tier?,Whale,Shark,Eel,Cod,Because',
      'Plants,easy,Wrong category?,Whale,Shark,Eel,Cod,Because',
      'Animals,easy,Same labels?,Whale,Whale,Eel,Cod,Because',
    ].join('\n');
    const r = importCsv(csv, 'trivia-battle', EXISTING, OPTS);
    expect(r.changes).toEqual([]);
    const text = r.errors.join('\n');
    expect(text).toMatch(/line 3: missing prompt/);
    expect(text).toMatch(/line 4: difficulty must be/);
    expect(text).toMatch(/line 5: category "Plants"/);
    expect(text).toMatch(/line 6: .*duplicate option labels/);
    expect(text).not.toMatch(/line 2:/);
  });

  it('rejects unknown columns, missing columns, empty files and a missing source', () => {
    expect(importCsv('a,b\n1,2', 'trivia-battle', EXISTING, OPTS).errors.join()).toMatch(/unknown column "a"/);
    expect(importCsv('category,prompt\nx,y', 'trivia-battle', EXISTING, OPTS).errors.join()).toMatch(/missing required column "difficulty"/);
    expect(importCsv(HEADER, 'trivia-battle', EXISTING, OPTS).errors.join()).toMatch(/no rows/);
    expect(importCsv(`${HEADER}\n${row('Q?')}`, 'trivia-battle', EXISTING, { today: OPTS.today }).errors.join()).toMatch(/no source/);
  });

  it('rejects duplicate prompts (against existing content and within the file)', () => {
    const existing = 'Which animal is known as the "King of the Jungle"?';
    const r = importCsv(`${HEADER}\n${row(`"${existing.replaceAll('"', '""')}"`)}\n${row('New?')}\n${row('New?')}`, 'trivia-battle', EXISTING, OPTS);
    expect(r.errors.join('\n')).toMatch(/line 2: duplicate prompt/);
    expect(r.errors.join('\n')).toMatch(/line 4: duplicate prompt/);
  });

  it('imports true/false, flag and guess rows', () => {
    const tf = importCsv('difficulty,statement,answer,explanation\neasy,Water is wet.,true,Yes.', 'true-or-false', EXISTING, OPTS);
    expect(tf.errors).toEqual([]);
    expect(tf.changes[0]!.path).toBe('content/true-or-false/statements.json');
    const badTf = importCsv('difficulty,statement,answer,explanation\neasy,Water is wet.,maybe,Yes.', 'true-or-false', EXISTING, OPTS);
    expect(badTf.errors.join()).toMatch(/line 2: answer must be true or false/);

    const flag = importCsv('code,name,continent,difficulty,fact\nxk,Kosovo,Europe,hard,A young country in Europe.', 'flag-challenge', EXISTING, OPTS);
    expect(flag.errors).toEqual([]);
    expect(flag.changes[0]!.data.items.at(-1)).toMatchObject({ id: 'flag-xk', difficulty: 'hard' });
    const dup = importCsv('code,name,continent,difficulty,fact\nus,Again,Europe,easy,x', 'flag-challenge', EXISTING, OPTS);
    expect(dup.errors.join()).toMatch(/line 2: country "us" already exists/);
    const guess = importCsv('code,difficulty,clue1,clue2,clue3,clue4\nzz,easy,a,b,c,d', 'guess-the-country', EXISTING, OPTS);
    expect(guess.errors.join()).toMatch(/line 2: unknown country "zz"/);
  });
});

describe('importCsv for Odd One Out', () => {
  const H = 'category,difficulty,item1,item2,item3,item4,odd,explanation';
  it('imports a set as a draft and rejects bad rows with line numbers', () => {
    const ok = importCsv(`${H}\nFood,easy,Pear,Plum,Peach,Pencil,pencil,A pencil is not food.`, 'odd-one-out', EXISTING, OPTS);
    expect(ok.errors).toEqual([]);
    expect(ok.changes[0]!.path).toBe('content/odd-one-out/food.json');
    expect(ok.changes[0]!.data.items.find((i) => i.id === 'odd-easy-31')).toMatchObject({ odd: 'Pencil' });
    const bad = importCsv(
      [
        H,
        'Food,easy,Pear,Plum,Peach,Pencil,Banana,Not in the list.',
        'Food,easy,Dog,Cat,Horse,Apple,Apple,An apple is a fruit. The others are animals.',
        'Space,easy,A,B,C,D,D,Wrong category',
      ].join('\n'),
      'odd-one-out',
      EXISTING,
      OPTS,
    );
    expect(bad.changes).toEqual([]);
    const text = bad.errors.join('\n');
    expect(text).toMatch(/line 2: "odd" must match one of the items/);
    expect(text).toMatch(/line 3: this set of items already exists/);
    expect(text).toMatch(/line 4: category "Space"/);
  });
});

describe('CSV templates', () => {
  it('each template header matches the documented columns for its bank', () => {
    const kinds: Record<string, keyof typeof CSV_LAYOUTS> = {
      'trivia-battle': 'mcq',
      'true-or-false': 'tf',
      'flag-challenge': 'flag',
      'guess-the-country': 'guess',
      'odd-one-out': 'odd',
      'word-scramble': 'word',
      'party-words': 'prompt',
    };
    for (const name of readdirSync('content/templates')) {
      const bank = name.replace('.csv', '');
      const header = parseCsv(readFileSync(`content/templates/${name}`, 'utf8')).rows[0]!.cells;
      const layout = CSV_LAYOUTS[kinds[bank]!];
      expect(header.slice().sort()).toEqual([...layout.required, ...layout.optional].sort());
    }
  });
});

// Word Scramble (Phase 11)
describe('importCsv: word-scramble', () => {
  const WORD_HEADER = 'category,difficulty,word,clue,accepted';
  it('imports words as drafts into the category file and runs the word rules on the result', () => {
    const r = importCsv(
      `${WORD_HEADER}\nAnimals,easy,owl,A bird that hunts at night.,low\nFood,medium,muffin,A small round cake.,`,
      'word-scramble',
      EXISTING,
      OPTS,
    );
    expect(r.errors).toEqual([]);
    expect(r.changes.map((c) => c.path)).toEqual([
      'content/word-scramble/animals.json',
      'content/word-scramble/food.json',
    ]);
    const owl = r.changes[0]!.data.items.find((i) => i.id === 'word-easy-31');
    expect(owl).toMatchObject({ word: 'owl', acceptedAnswers: ['low'], review: { status: 'draft' } });
  });

  it('rejects existing words, anagram collisions and wrong lengths', () => {
    const csv = [
      WORD_HEADER,
      'Animals,easy,duck,Already there.,',
      'Animals,easy,owl,A bird that hunts at night.,',
      'Food,easy,blueberry,Too long for easy.,',
    ].join('\n');
    const r = importCsv(csv, 'word-scramble', EXISTING, OPTS);
    expect(r.changes).toEqual([]);
    expect(r.errors.join('\n')).toMatch(/line 2: the word "duck" already exists/);
    const after = importCsv(csv.split('\n').filter((_, i) => i !== 1).join('\n'), 'word-scramble', EXISTING, OPTS);
    const text = after.errors.join('\n');
    expect(text).toMatch(/"owl" can also be unscrambled to "low"/);
    expect(text).toMatch(/"blueberry" has 9 letters \(easy needs 3-5\)/);
  });
});
