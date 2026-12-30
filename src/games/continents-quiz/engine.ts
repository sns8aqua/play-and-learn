import { createQuizEngine } from '@/core/questions/quizGame';
import { CONTINENT_QUESTIONS, freshenContinent } from './data/questions';

export const QUESTIONS_PER_PLAYER = 5;

export type {
  QuizState as ContinentsState,
  QuizAction as ContinentsAction,
} from '@/core/questions/quizGame';

export const engine = createQuizEngine({
  pool: CONTINENT_QUESTIONS,
  questionsPerPlayer: QUESTIONS_PER_PLAYER,
  freshen: freshenContinent,
});
