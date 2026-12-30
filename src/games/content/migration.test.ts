import { describe, expect, it } from 'vitest';
import { QUESTION_BANKS } from './index';
import snapshot from './migration.snapshot.json';

/**
 * Regression check for the Phase 3c migration (TS data -> JSON): every question keeps its id,
 * difficulty and correct answer, in the same order. [id, difficulty initial, correct label].
 */
describe('content migration snapshot', () => {
  const expected = snapshot as unknown as Record<string, [string, string, string][]>;
  for (const bank of QUESTION_BANKS) {
    it(`${bank.gameId} matches the pre-migration bank`, () => {
      const actual = bank.questions.map((q) => {
        const correct = Array.isArray(q.correct) ? q.correct[0] : q.correct;
        return [q.id, q.difficulty[0], q.options.find((o) => o.id === correct)?.label];
      });
      expect(actual).toEqual(expected[bank.gameId]);
    });
  }
  it('has the expected bank sizes', () => {
    expect(Object.fromEntries(QUESTION_BANKS.map((b) => [b.gameId, b.questions.length]))).toEqual({
      'flag-challenge': 114,
      'guess-the-country': 36,
      'trivia-battle': 108,
      'true-or-false': 96,
    });
  });
});
