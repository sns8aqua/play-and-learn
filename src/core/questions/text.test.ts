import { describe, expect, it } from 'vitest';
import { matchesTypedAnswer, normalizeAnswer } from './text';
import type { Question } from './types';

const q: Question = {
  id: 'q',
  category: 'c',
  type: 'clue',
  difficulty: 'easy',
  prompt: 'p',
  options: [
    { id: 'us', label: 'United States' },
    { id: 'ca', label: 'Canada' },
  ],
  correct: 'us',
  explanation: 'e',
  acceptedAnswers: ['USA', 'U.S.A.', 'America'],
};

describe('normalizeAnswer', () => {
  it('ignores case, accents, punctuation, spacing and a leading "the"', () => {
    expect(normalizeAnswer("  The  Côte-d'Ivoire ")).toBe('cote d ivoire');
    expect(normalizeAnswer('U.S.A.')).toBe('u s a');
    expect(normalizeAnswer('Bosnia & Herzegovina')).toBe('bosnia and herzegovina');
  });
});

describe('matchesTypedAnswer', () => {
  it('accepts the label and every alias, in any case', () => {
    for (const t of [
      'United States',
      'united states',
      'USA',
      'u.s.a',
      'the united states',
      'America',
    ]) {
      expect(matchesTypedAnswer(q, t), t).toBe(true);
    }
  });
  it('rejects other countries, near misses and empty input', () => {
    for (const t of ['Canada', 'United', 'States of', 'Unites States', '', '   ']) {
      expect(matchesTypedAnswer(q, t), t).toBe(false);
    }
  });
});
