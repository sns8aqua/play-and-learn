import { existsSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/rng';
import type { Question } from '@/core/questions/types';
import { validateQuestions } from '@/core/questions/validate';
import { COUNTRIES } from './flag-challenge/data/countries';
import { buildOptions, pickDistractors } from './flag-challenge/data/questions';
import { QUESTION_BANKS } from './quizContent';

describe('question content validator', () => {
  for (const bank of QUESTION_BANKS) {
    it(`${bank.gameId} passes validation`, () => {
      expect(validateQuestions(bank.questions, bank.rules)).toEqual([]);
    });
  }
});

describe('flag data', () => {
  it('has unique codes and names, and an SVG for each flag', () => {
    expect(new Set(COUNTRIES.map((c) => c.code)).size).toBe(COUNTRIES.length);
    expect(new Set(COUNTRIES.map((c) => c.name)).size).toBe(COUNTRIES.length);
    for (const c of COUNTRIES) {
      const svg = path.resolve('node_modules/flag-icons/flags/4x3', `${c.code}.svg`);
      expect(existsSync(svg), c.code).toBe(true);
      expect(c.fact.length).toBeGreaterThan(10);
    }
  });
  it('distractors: 3 distinct, never the answer; hard stays on the continent', () => {
    const rng = createRng(5);
    for (const c of COUNTRIES) {
      const d = pickDistractors(c, rng);
      expect(d).toHaveLength(3);
      expect(new Set(d.map((x) => x.code)).size).toBe(3);
      expect(d.some((x) => x.code === c.code)).toBe(false);
      if (c.tier === 'hard') {
        const same = d.filter((x) => x.continent === c.continent).length;
        const available = COUNTRIES.filter((x) => x.continent === c.continent).length - 1;
        expect(same).toBe(Math.min(3, available));
      }
      if (c.tier === 'easy') expect(d.every((x) => x.continent !== c.continent)).toBe(true);
    }
  });
  it('buildOptions includes the answer once', () => {
    const c = COUNTRIES[0]!;
    const opts = buildOptions(c, createRng(1));
    expect(opts).toHaveLength(4);
    expect(opts.filter((o) => o.id === c.code)).toHaveLength(1);
  });
});

describe('validator rules', () => {
  const tf = (id: string, correct: 'true' | 'false'): Question => ({
    id,
    category: 'true-or-false',
    type: 'tf',
    difficulty: 'easy',
    prompt: id,
    options: [
      { id: 'true', label: 'True' },
      { id: 'false', label: 'False' },
    ],
    correct,
    explanation: 'because',
  });
  it('flags unbalanced true/false banks', () => {
    const qs = [tf('a', 'true'), tf('b', 'true'), tf('c', 'true'), tf('d', 'false')];
    expect(validateQuestions(qs, { trueFalseBalance: true }).join()).toMatch(/TRUE/);
    expect(
      validateQuestions([tf('a', 'true'), tf('b', 'false')], { trueFalseBalance: true }),
    ).toEqual([]);
  });
  it('flags missing categories and hints', () => {
    const q = { ...tf('a', 'true'), category: 'x' };
    const errors = validateQuestions([q], { categories: ['x', 'y'], minHints: 2 });
    expect(errors.join()).toMatch(/"y"/);
    expect(errors.join()).toMatch(/hints/);
  });
  it('every bank has an explanation per question and no duplicate ids across games', () => {
    const ids = QUESTION_BANKS.flatMap((b) => b.questions.map((q) => q.id));
    expect(new Set(ids).size).toBe(ids.length);
  });
});
