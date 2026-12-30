import { createQuizEngine } from '@/core/questions/quizGame';
import { shuffleOptions } from '../quizBuilders';
import { ODD_QUESTIONS } from './data/questions';

export const QUESTIONS_PER_PLAYER = 5;

export type { QuizState as OddState, QuizAction as OddAction } from '@/core/questions/quizGame';

/** Players take turns; difficulty follows age group (or the shared/manual setting). Items are reshuffled each ask. */
export const engine = createQuizEngine({
  pool: ODD_QUESTIONS,
  questionsPerPlayer: QUESTIONS_PER_PLAYER,
  freshen: shuffleOptions,
});
