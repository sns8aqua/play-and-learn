import { describe, expect, it } from 'vitest';
import { createRng } from '../rng';
import type { Difficulty, GameSettings, Player } from '../types';
import {
  difficultyFor,
  emptyPicker,
  isCorrect,
  pickQuestion,
  pointsFor,
  validateQuestions,
  type Question,
} from '.';

const q = (id: string, difficulty: Difficulty, extra: Partial<Question> = {}): Question => ({
  id,
  category: 'test',
  type: 'mcq',
  difficulty,
  prompt: 'p',
  options: [
    { id: 'a', label: 'A' },
    { id: 'b', label: 'B' },
  ],
  correct: 'a',
  explanation: 'e',
  ...extra,
});
const pool = [
  ...['e1', 'e2', 'e3'].map((i) => q(i, 'easy')),
  ...['m1', 'm2'].map((i) => q(i, 'medium')),
  q('h1', 'hard'),
];
const player = (extra: Partial<Player> = {}): Player => ({
  id: 'p',
  name: 'P',
  avatar: 'x',
  colour: 'red',
  ageGroup: '7-9',
  score: 0,
  ...extra,
});
const indiv: GameSettings = { difficultyMode: 'individual', sharedDifficulty: 'hard' };
const shared: GameSettings = { difficultyMode: 'shared', sharedDifficulty: 'medium' };

describe('pickQuestion', () => {
  it('filters by difficulty', () => {
    const r = pickQuestion(pool, 'medium', emptyPicker(), createRng(1));
    expect(r.question.difficulty).toBe('medium');
  });
  it('never repeats until the tier is exhausted, then reshuffles', () => {
    const rng = createRng(7);
    let picker = emptyPicker();
    const seen: string[] = [];
    for (let i = 0; i < 3; i++) {
      const r = pickQuestion(pool, 'easy', picker, rng);
      seen.push(r.question.id);
      picker = r.picker;
    }
    expect(new Set(seen).size).toBe(3);
    const again = pickQuestion(pool, 'easy', picker, rng);
    expect(['e1', 'e2', 'e3']).toContain(again.question.id);
    expect(again.picker.used).toEqual([again.question.id]);
  });
  it('is deterministic for a seed', () => {
    const a = pickQuestion(pool, 'easy', emptyPicker(), createRng(3)).question.id;
    const b = pickQuestion(pool, 'easy', emptyPicker(), createRng(3)).question.id;
    expect(a).toBe(b);
  });
  it('falls back to the nearest tier when empty', () => {
    const r = pickQuestion([q('e', 'easy')], 'hard', emptyPicker(), createRng(1));
    expect(r.question.id).toBe('e');
  });
  it('throws on an empty pool', () => {
    expect(() => pickQuestion([], 'easy', emptyPicker(), createRng(1))).toThrow();
  });
});

describe('difficultyFor', () => {
  it('individual mode uses age group', () => {
    expect(difficultyFor(player({ ageGroup: '4-6' }), indiv)).toBe('easy');
    expect(difficultyFor(player({ ageGroup: '10-12' }), indiv)).toBe('medium');
    expect(difficultyFor(player({ ageGroup: 'adult' }), indiv)).toBe('hard');
  });
  it('shared mode uses the shared difficulty', () => {
    expect(difficultyFor(player({ ageGroup: '4-6' }), shared)).toBe('medium');
  });
  it('manual override always wins', () => {
    expect(difficultyFor(player({ difficulty: 'hard' }), shared)).toBe('hard');
  });
});

describe('answers and scoring', () => {
  it('validates answers', () => {
    expect(isCorrect(q('x', 'easy'), 'a')).toBe(true);
    expect(isCorrect(q('x', 'easy'), 'b')).toBe(false);
    expect(isCorrect(q('x', 'easy', { correct: ['a', 'b'] }), ['b', 'a'])).toBe(true);
  });
  it('awards points minus hints, floor 1, zero when wrong', () => {
    expect(pointsFor(q('x', 'medium'), true, 0)).toBe(20);
    expect(pointsFor(q('x', 'medium'), true, 2)).toBe(10);
    expect(pointsFor(q('x', 'easy'), true, 9)).toBe(1);
    expect(pointsFor(q('x', 'hard'), false, 0)).toBe(0);
    expect(pointsFor(q('x', 'easy', { points: 50 }), true, 1)).toBe(45);
  });
});

describe('validateQuestions', () => {
  it('accepts a valid pool', () => expect(validateQuestions(pool)).toEqual([]));
  it('detects duplicates, bad answers and low counts', () => {
    const errs = validateQuestions(
      [q('d', 'easy'), q('d', 'easy', { correct: 'zzz' }), q('p', 'easy', { type: 'picture' })],
      { minPerDifficulty: 2 },
    );
    expect(errs.join('\n')).toMatch(/duplicate id/);
    expect(errs.join('\n')).toMatch(/not in options/);
    expect(errs.join('\n')).toMatch(/without image/);
    expect(errs.join('\n')).toMatch(/only 0 medium/);
  });
});
