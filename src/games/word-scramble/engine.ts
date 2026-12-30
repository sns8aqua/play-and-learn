import { createQuizEngine, type QuizState } from '@/core/questions/quizGame';
import { scrambleWord } from '@/core/questions/scramble';
import type { Question } from '@/core/questions/types';
import type { Rng } from '@/core/types';
import { WORD_QUESTIONS } from './data/words';

export const WORDS_PER_PLAYER = 5;

export type WordState = QuizState;
export type WordAction =
  { type: 'text'; text: string } | { type: 'hint' } | { type: 'giveUp' } | { type: 'next' };

/** The answer of a word question (its single option). */
export const answerOf = (question: Question): string => question.options[0]?.label ?? '';

/** Fresh seeded scramble each time a word is asked; never the word or another accepted answer. */
export const rescramble = (question: Question, rng: Rng): Question => ({
  ...question,
  prompt: scrambleWord(answerOf(question), rng, question.acceptedAnswers),
});

/**
 * Giving up is recorded like a wrong typed answer. This text normalises to an empty string, which
 * never matches an answer, so the quiz engine marks it wrong (0 points) and shows the word.
 */
export const GIVE_UP_TEXT = '?';

/**
 * Turn-based like the other quiz games (difficulty follows age group: easy 3-5 letters, medium 5-7,
 * hard 7-10). Built on the shared quiz engine; only typed answers are accepted (there are no
 * options to pick from) and a player may give up.
 */
export function createWordEngine(pool: readonly Question[] = WORD_QUESTIONS) {
  const quiz = createQuizEngine({
    pool,
    questionsPerPlayer: WORDS_PER_PLAYER,
    freshen: rescramble,
  });
  function reducer(state: WordState, action: WordAction, ctx: { rng: Rng }): WordState {
    switch (action.type) {
      case 'text':
      case 'hint':
      case 'next':
        return quiz.reducer(state, action, ctx);
      case 'giveUp':
        return quiz.reducer(state, { type: 'text', text: GIVE_UP_TEXT }, ctx);
      default: {
        const unknown: never = action;
        void unknown;
        return state;
      }
    }
  }
  return { ...quiz, reducer };
}

export const engine = createWordEngine();
