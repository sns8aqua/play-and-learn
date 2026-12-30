import { describe, expect, it } from 'vitest';
import type { Question } from './types';
import { validateQuestions, type WordRules } from './validate';

const RULES: WordRules = {
  length: { easy: [3, 5], medium: [5, 7], hard: [7, 10] },
  dictionary: ['shore', 'tea', 'eat'],
};

const word = (
  id: string,
  answer: string,
  prompt: string,
  extra: Partial<Question> = {},
): Question => ({
  id,
  category: 'Animals',
  type: 'mcq',
  difficulty: 'easy',
  prompt,
  options: [{ id: 'word', label: answer }],
  correct: 'word',
  explanation: 'because',
  acceptedAnswers: [],
  ...extra,
});

const check = (qs: Question[]) => validateQuestions(qs, { words: RULES }).join('\n');

describe('word bank rules', () => {
  it('accepts a valid word with a single option', () => {
    expect(validateQuestions([word('a', 'frog', 'gorf')], { words: RULES })).toEqual([]);
  });

  it('rejects anagram collisions with the dictionary unless accepted', () => {
    expect(check([word('a', 'ate', 'tae')])).toMatch(/also be unscrambled to "tea"/);
    expect(check([word('a', 'ate', 'tae', { acceptedAnswers: ['tea', 'eat'] })])).toBe('');
    expect(check([word('h', 'horse', 'shoer', { difficulty: 'medium' })])).toMatch(
      /"horse" can also be unscrambled to "shore"/,
    );
  });

  it('rejects anagram collisions between words of the same bank', () => {
    const lemon = word('l', 'lemon', 'nolem');
    const melon = word('m', 'melon', 'nomel');
    const text = check([lemon, melon]);
    expect(text).toMatch(/"lemon" can also be unscrambled to "melon"/);
    expect(text).toMatch(/"melon" can also be unscrambled to "lemon"/);
    expect(
      check([
        { ...lemon, acceptedAnswers: ['melon'] },
        { ...melon, acceptedAnswers: ['lemon'] },
      ]),
    ).toBe('');
  });

  it('checks word length by difficulty', () => {
    expect(check([word('a', 'elephant', 'tnahpele')])).toMatch(/8 letters \(easy needs 3-5\)/);
    expect(check([word('a', 'cat', 'tac', { difficulty: 'hard' })])).toMatch(
      /3 letters \(hard needs 7-10\)/,
    );
  });

  it('rejects accepted answers that are not anagrams, bad words, duplicates and bad prompts', () => {
    expect(check([word('a', 'frog', 'gorf', { acceptedAnswers: ['toad'] })])).toMatch(
      /"toad" must be a different word with the same letters/,
    );
    expect(check([word('a', 'Frog', 'gorf')])).toMatch(/lower-case letters/);
    expect(check([word('a', 'frog', 'gorf'), word('b', 'frog', 'rogf')])).toMatch(
      /already in the bank/,
    );
    expect(check([word('a', 'frog', 'frog')])).toMatch(/prompt must be a scramble/);
    expect(check([word('a', 'frog', 'gorfs')])).toMatch(/prompt must be a scramble/);
    expect(check([word('a', 'aaa', 'aaa')])).toMatch(/cannot be scrambled/);
  });

  it('needs exactly one option and acceptedAnswers', () => {
    const two = word('a', 'frog', 'gorf', {
      options: [
        { id: 'word', label: 'frog' },
        { id: 'x', label: 'toad' },
      ],
    });
    expect(check([two])).toMatch(/exactly 1 option/);
    expect(check([word('a', 'frog', 'gorf', { acceptedAnswers: undefined })])).toMatch(
      /needs acceptedAnswers/,
    );
    // Without the word rules a one-option question is still an error.
    expect(validateQuestions([word('a', 'frog', 'gorf')]).join()).toMatch(/at least 2 options/);
  });
});
