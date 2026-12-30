import { describe, expect, it } from 'vitest';
import { checkContent, type RawFile } from './check';

// Real bundled files, as raw JSON, through the same checks the CLI runs.
const modules = import.meta.glob('../../../content/**/*.json', { eager: true, import: 'default' });
const REAL: RawFile[] = Object.entries(modules).map(([path, data]) => ({
  path: path.replace('../../../', ''),
  data,
}));
const TODAY = '2026-12-30';

const clone = () => structuredClone(REAL);
const tf = (files: RawFile[]) => files.find((f) => f.path.includes('true-or-false'))!;
const trivia = (files: RawFile[]) => files.find((f) => f.path.includes('trivia-battle/animals'))!;
const items = (f: RawFile) => (f.data as { items: Record<string, unknown>[] }).items;

describe('content check', () => {
  it('accepts the shipped content, with draft warnings only', () => {
    const r = checkContent(REAL, { today: TODAY });
    expect(r.errors).toEqual([]);
    expect(r.warnings.some((w) => /draft/.test(w))).toBe(true);
    expect(r.stats.slice(0, 5).map((s) => s.total)).toEqual([114, 36, 108, 96, 90]);
    // Phase 9 banks
    const total = (bank: string) => r.stats.find((s) => s.bank === bank)?.total;
    expect(total('capital-cities')).toBe(108);
    expect(total('continents-quiz')).toBe(96);
    expect(total('science-quiz')).toBe(90);
    // Phase 11
    expect(total('word-scramble')).toBe(90);
    // Phase 14
    expect(total('party-words')).toBe(110);
  });

  it('release mode fails on drafts, and passes once everything is reviewed', () => {
    const r = checkContent(REAL, { today: TODAY, release: true });
    expect(r.errors.join('\n')).toMatch(/draft/);
    const reviewed = clone();
    for (const f of reviewed) {
      for (const item of items(f)) {
        item.review = { status: 'reviewed', by: 'Test', on: '2026-12-01', source: 'test' };
        if (item.volatile) item.recheckBy = '2099-01-01';
      }
    }
    expect(checkContent(reviewed, { today: TODAY, release: true }).errors).toEqual([]);
  });

  it('release mode fails on an overdue recheckBy; normal mode only warns', () => {
    const files = clone();
    const item = items(trivia(files))[0]!;
    item.volatile = true;
    item.recheckBy = '2026-01-01';
    expect(checkContent(files, { today: TODAY }).warnings.join()).toMatch(/overdue/);
    expect(checkContent(files, { today: TODAY, release: true }).errors.join()).toMatch(/overdue/);
  });

  it('rejects a wrong schema version, a bad status and a missing field', () => {
    const files = clone();
    (trivia(files).data as { schema: number }).schema = 2;
    items(tf(files))[0]!.review = { status: 'done', by: '', on: '', source: '' };
    delete items(tf(files))[1]!.explanation;
    const text = checkContent(files, { today: TODAY }).errors.join('\n');
    expect(text).toMatch(/schema must be 1/);
    expect(text).toMatch(/review\.status must be one of/);
    expect(text).toMatch(/"explanation" must be/);
  });

  it('rejects a reviewed item without reviewer and date', () => {
    const files = clone();
    items(tf(files))[0]!.review = { status: 'reviewed', by: '', on: '', source: '' };
    const text = checkContent(files, { today: TODAY }).errors.join('\n');
    expect(text).toMatch(/needs review\.by/);
    expect(text).toMatch(/needs review\.on/);
  });

  it('rejects volatile without recheckBy', () => {
    const files = clone();
    items(tf(files))[0]!.volatile = true;
    expect(checkContent(files, { today: TODAY }).errors.join()).toMatch(/volatile item needs recheckBy/);
  });

  it('rejects duplicate ids across banks', () => {
    const files = clone();
    const dup = structuredClone(items(trivia(files))[0]!);
    dup.id = items(tf(files))[0]!.id;
    items(trivia(files)).push(dup);
    expect(checkContent(files, { today: TODAY }).errors.join()).toMatch(/duplicate id "tf-easy-01"/);
  });

  it('rejects an answer that is not among the options', () => {
    const files = clone();
    items(trivia(files))[0]!.correct = 'z';
    expect(checkContent(files, { today: TODAY }).errors.join()).toMatch(/correct answer not in options/);
  });

  it('rejects an unknown bank and a bank without files', () => {
    const files = clone().filter((f) => !f.path.includes('true-or-false'));
    expect(checkContent(files, { today: TODAY }).errors.join()).toMatch(/"true-or-false" has no content/);
    const bad = clone();
    (trivia(bad).data as { bank: string }).bank = 'nope';
    expect(checkContent(bad, { today: TODAY }).errors.join()).toMatch(/unknown bank "nope"/);
  });
});
