import { createQuizEngine } from '@/core/questions/quizGame';
import { TF_QUESTIONS } from './data/questions';

export const QUESTIONS_PER_PLAYER = 5;

export type { QuizState as TfState, QuizAction as TfAction } from '@/core/questions/quizGame';

export const engine = createQuizEngine({
  pool: TF_QUESTIONS,
  questionsPerPlayer: QUESTIONS_PER_PLAYER,
});
