import type { Question } from '@/core/questions/types';
import type { ValidationOptions } from '@/core/questions/validate';
import { FLAG_QUESTIONS } from './flag-challenge/data/questions';
import { GUESS_QUESTIONS } from './guess-the-country/data/questions';
import { TRIVIA_CATEGORIES, TRIVIA_QUESTIONS } from './trivia-battle/data/questions';
import { TF_QUESTIONS } from './true-or-false/data/questions';

export interface QuestionBank {
  gameId: string;
  questions: Question[];
  rules: ValidationOptions;
}

/** Every shipped question bank. The validator script and its Vitest wrapper iterate this list. */
export const QUESTION_BANKS: QuestionBank[] = [
  { gameId: 'flag-challenge', rules: { minPerDifficulty: 30 }, questions: FLAG_QUESTIONS },
  // 36 countries (12 per tier), each with 3 hints on top of the free first clue.
  {
    gameId: 'guess-the-country',
    rules: { minPerDifficulty: 10, minHints: 3 },
    questions: GUESS_QUESTIONS,
  },
  {
    gameId: 'trivia-battle',
    rules: { minPerDifficulty: 30, categories: TRIVIA_CATEGORIES, minPerCategory: 4 },
    questions: TRIVIA_QUESTIONS,
  },
  {
    gameId: 'true-or-false',
    rules: { minPerDifficulty: 30, trueFalseBalance: true },
    questions: TF_QUESTIONS,
  },
];
