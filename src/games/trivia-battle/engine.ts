import { createQuizEngine } from '@/core/questions/quizGame';
import { shuffleOptions } from '../quizBuilders';
import { TRIVIA_QUESTIONS } from './data/questions';

export const QUESTIONS_PER_PLAYER = 5;

export type {
  QuizState as TriviaState,
  QuizAction as TriviaAction,
} from '@/core/questions/quizGame';

export const engine = createQuizEngine({
  pool: TRIVIA_QUESTIONS,
  questionsPerPlayer: QUESTIONS_PER_PLAYER,
  freshen: shuffleOptions,
});
