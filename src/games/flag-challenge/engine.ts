import { createQuizEngine } from '@/core/questions/quizGame';
import { FLAG_QUESTIONS, freshenQuestion } from './data/questions';

export const QUESTIONS_PER_PLAYER = 5;

export type { QuizState as FlagState, QuizAction as FlagAction } from '@/core/questions/quizGame';

export const engine = createQuizEngine({
  pool: FLAG_QUESTIONS,
  questionsPerPlayer: QUESTIONS_PER_PLAYER,
  freshen: freshenQuestion,
});
