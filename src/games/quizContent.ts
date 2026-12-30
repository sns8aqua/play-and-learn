import type { Question } from '@/core/questions/types';
import { FLAG_QUESTIONS } from './flag-challenge/data/questions';

/** Every shipped question bank. The validator script and its Vitest wrapper iterate this list. */
export const QUESTION_BANKS: { gameId: string; minPerDifficulty: number; questions: Question[] }[] =
  [{ gameId: 'flag-challenge', minPerDifficulty: 30, questions: FLAG_QUESTIONS }];
