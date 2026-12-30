import { createQuizEngine } from '@/core/questions/quizGame';
import { freshenGuess, GUESS_QUESTIONS } from './data/questions';

export const QUESTIONS_PER_PLAYER = 4;

export type { QuizState as GuessState, QuizAction as GuessAction } from '@/core/questions/quizGame';

export const engine = createQuizEngine({
  pool: GUESS_QUESTIONS,
  questionsPerPlayer: QUESTIONS_PER_PLAYER,
  freshen: freshenGuess,
});
