import { createQuizEngine } from '@/core/questions/quizGame';
import { shuffleOptions } from '../quizBuilders';
import { SCIENCE_QUESTIONS } from './data/questions';

export const QUESTIONS_PER_PLAYER = 5;

export type {
  QuizState as ScienceState,
  QuizAction as ScienceAction,
} from '@/core/questions/quizGame';

/** Multiple choice and true/false questions from one bank; mcq options are reshuffled each ask. */
export const engine = createQuizEngine({
  pool: SCIENCE_QUESTIONS,
  questionsPerPlayer: QUESTIONS_PER_PLAYER,
  freshen: shuffleOptions,
});
