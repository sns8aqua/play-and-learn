import { advanceTurn } from '../turns';
import type { Difficulty, GameOutcome, GameSettings, Player, Rng } from '../types';
import { difficultyFor, emptyPicker, isCorrect, pickQuestion, pointsFor } from './engine';
import { matchesTypedAnswer, TYPED_WRONG } from './text';
import type { PickerState } from './engine';
import type { Question } from './types';

/**
 * Generic pure engine for turn-based quiz games: each player in turn gets a question at their
 * own difficulty, answers (optionally using hints), sees feedback, then passes on with `next`.
 * A concrete quiz game only supplies a question pool (see games/flag-challenge/engine.ts).
 */
export interface QuizConfig {
  pool: readonly Question[];
  /** Questions each player answers. */
  questionsPerPlayer: number;
  /** Optional hook to re-roll a pooled question (e.g. fresh distractors) when it is asked. */
  freshen?: (question: Question, rng: Rng) => Question;
}

export interface CurrentQuestion {
  question: Question;
  hintsUsed: number;
  /** Chosen option id; null while open. */
  answer: string | null;
  /** Points earned for this answer (set once answered). */
  points: number;
}

export interface QuizState {
  order: string[];
  turn: number;
  asked: number;
  totalQuestions: number;
  difficulties: Record<string, Difficulty>;
  scores: Record<string, number>;
  tally: Record<string, { correct: number; total: number }>;
  picker: PickerState;
  current: CurrentQuestion | null;
  finished: boolean;
}

export type QuizAction =
  | { type: 'answer'; optionId: string }
  /** Typed answer (only for questions with `acceptedAnswers`). */
  | { type: 'text'; text: string }
  | { type: 'hint' }
  | { type: 'next' };

export function createQuizEngine(config: QuizConfig) {
  function ask(state: QuizState, rng: Rng): QuizState {
    const playerId = state.order[state.turn]!;
    const picked = pickQuestion(config.pool, state.difficulties[playerId]!, state.picker, rng);
    const question = config.freshen ? config.freshen(picked.question, rng) : picked.question;
    return {
      ...state,
      picker: picked.picker,
      current: { question, hintsUsed: 0, answer: null, points: 0 },
    };
  }

  function createInitialState(ctx: {
    players: Player[];
    settings: GameSettings;
    rng: Rng;
  }): QuizState {
    const ids = ctx.players.map((p) => p.id);
    return ask(
      {
        order: ids,
        turn: 0,
        asked: 0,
        totalQuestions: ids.length * config.questionsPerPlayer,
        difficulties: Object.fromEntries(
          ctx.players.map((p) => [p.id, difficultyFor(p, ctx.settings)]),
        ),
        scores: Object.fromEntries(ids.map((id) => [id, 0])),
        tally: Object.fromEntries(ids.map((id) => [id, { correct: 0, total: 0 }])),
        picker: emptyPicker(),
        current: null,
        finished: false,
      },
      ctx.rng,
    );
  }

  function reducer(state: QuizState, action: QuizAction, ctx: { rng: Rng }): QuizState {
    const cur = state.current;
    if (state.finished || !cur) return state;
    const id = state.order[state.turn]!;
    switch (action.type) {
      case 'hint': {
        if (cur.answer !== null || cur.hintsUsed >= (cur.question.hints?.length ?? 0)) return state;
        return { ...state, current: { ...cur, hintsUsed: cur.hintsUsed + 1 } };
      }
      case 'answer':
      case 'text': {
        if (cur.answer !== null) return state;
        let answer: string;
        if (action.type === 'answer') {
          if (!cur.question.options.some((o) => o.id === action.optionId)) return state;
          answer = action.optionId;
        } else {
          if (!cur.question.acceptedAnswers || !action.text.trim()) return state;
          answer = matchesTypedAnswer(cur.question, action.text)
            ? [cur.question.correct].flat()[0]!
            : TYPED_WRONG;
        }
        const ok = isCorrect(cur.question, answer);
        const points = pointsFor(cur.question, ok, cur.hintsUsed);
        const t = state.tally[id]!;
        return {
          ...state,
          scores: { ...state.scores, [id]: state.scores[id]! + points },
          tally: {
            ...state.tally,
            [id]: { correct: t.correct + (ok ? 1 : 0), total: t.total + 1 },
          },
          current: { ...cur, answer, points },
        };
      }
      case 'next': {
        if (cur.answer === null) return state;
        const asked = state.asked + 1;
        if (asked >= state.totalQuestions) {
          return { ...state, asked, current: null, finished: true };
        }
        return ask({ ...state, asked, turn: advanceTurn(state.turn, state.order.length) }, ctx.rng);
      }
    }
  }

  const selectCurrentPlayerId = (s: QuizState): string | null =>
    s.finished ? null : (s.order[s.turn] ?? null);

  const selectScores = (s: QuizState): Record<string, number> => s.scores;

  function selectResult(s: QuizState): GameOutcome | null {
    if (!s.finished) return null;
    const top = Math.max(...Object.values(s.scores));
    return {
      // Solo play has nobody to beat, so there is no winner (ARCHITECTURE 9b).
      winnerIds:
        s.order.length === 1
          ? []
          : Object.entries(s.scores)
              .filter(([, v]) => v === top)
              .map(([id]) => id),
      scores: s.scores,
      correct: s.tally,
    };
  }

  return { createInitialState, reducer, selectCurrentPlayerId, selectScores, selectResult };
}
