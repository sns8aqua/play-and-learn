import { createQuizEngine, type QuizAction, type QuizState } from '@/core/questions/quizGame';
import type { Question } from '@/core/questions/types';
import type { Difficulty, Rng } from '@/core/types';
import { CAPITAL_QUESTIONS, freshenCapital } from './data/questions';

export const QUESTIONS_PER_PLAYER = 5;

/** Hard questions are answered by typing the capital (no options); the other tiers are multiple choice. */
export const TYPED_DIFFICULTY: Difficulty = 'hard';
export const isTypedQuestion = (question: Question): boolean =>
  question.difficulty === TYPED_DIFFICULTY;

export type { QuizState as CapitalState, QuizAction as CapitalAction } from '@/core/questions/quizGame';

const base = createQuizEngine({
  pool: CAPITAL_QUESTIONS,
  questionsPerPlayer: QUESTIONS_PER_PLAYER,
  freshen: freshenCapital,
});

/** The shared quiz engine, plus the typed-only rule: text on hard questions, options elsewhere. */
function reducer(state: QuizState, action: QuizAction, ctx: { rng: Rng }): QuizState {
  const question = state.current?.question;
  if (question && (action.type === 'text' || action.type === 'answer')) {
    const typed = isTypedQuestion(question);
    if (typed !== (action.type === 'text')) return state;
  }
  return base.reducer(state, action, ctx);
}

export const engine = { ...base, reducer };
