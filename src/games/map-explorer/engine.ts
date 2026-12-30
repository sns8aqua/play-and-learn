import {
  difficultyFor,
  emptyPicker,
  pickQuestion,
  type PickerState,
} from '@/core/questions/engine';
import type { Question } from '@/core/questions/types';
import { scoreAnswer } from '@/core/scoring';
import { advanceTurn } from '@/core/turns';
import type { Difficulty, GameOutcome, GameSettings, Player, Rng } from '@/core/types';
import { ANSWER_CODES, MAP_QUESTIONS } from './data/countries';

/**
 * Map Explorer rules: each player in turn is given a country and taps it on the map (or picks it
 * from the country list). A small dedicated engine rather than `createQuizEngine`: the answer is
 * any country on the map, not one of a few options. It still uses the shared picker (no repeats)
 * and difficulty scoring. Pan and zoom are view state and never reach the engine.
 */
export const QUESTIONS_PER_PLAYER = 5;
/** One hint: highlight the target's continent (costs HINT_PENALTY like other hints). */
export const MAX_HINTS = 1;

export interface MapTurn {
  /** Country to find (ISO alpha-2, lowercase). */
  code: string;
  difficulty: Difficulty;
  hintsUsed: number;
  /** Code the player tapped or picked; null while open. */
  answer: string | null;
  points: number;
}

export interface MapState {
  order: string[];
  turn: number;
  asked: number;
  totalQuestions: number;
  difficulties: Record<string, Difficulty>;
  scores: Record<string, number>;
  tally: Record<string, { correct: number; total: number }>;
  picker: PickerState;
  current: MapTurn | null;
  finished: boolean;
}

export type MapAction = { type: 'answer'; code: string } | { type: 'hint' } | { type: 'next' };

export interface MapConfig {
  /** One question per country and tier; question ids are country codes. */
  pool: readonly Question[];
  /** Every code that is a valid answer (any tappable country). */
  answerCodes: readonly string[];
  questionsPerPlayer: number;
}

export function createMapEngine(config: MapConfig) {
  const valid = new Set(config.answerCodes);

  function ask(state: MapState, rng: Rng): MapState {
    const id = state.order[state.turn]!;
    const picked = pickQuestion(config.pool, state.difficulties[id]!, state.picker, rng);
    const q = picked.question;
    return {
      ...state,
      picker: picked.picker,
      current: { code: q.id, difficulty: q.difficulty, hintsUsed: 0, answer: null, points: 0 },
    };
  }

  function createInitialState(ctx: { players: Player[]; settings: GameSettings; rng: Rng }) {
    const ids = ctx.players.map((p) => p.id);
    if (ids.length === 0) throw new RangeError('Map Explorer needs at least one player');
    const state: MapState = {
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
    };
    return ask(state, ctx.rng);
  }

  function reducer(state: MapState, action: MapAction, ctx: { rng: Rng }): MapState {
    const cur = state.current;
    if (state.finished || !cur) return state;
    const id = state.order[state.turn]!;
    switch (action.type) {
      case 'hint':
        if (cur.answer !== null || cur.hintsUsed >= MAX_HINTS) return state;
        return { ...state, current: { ...cur, hintsUsed: cur.hintsUsed + 1 } };
      case 'answer': {
        if (cur.answer !== null || typeof action.code !== 'string' || !valid.has(action.code)) {
          return state;
        }
        const ok = action.code === cur.code;
        const points = ok ? scoreAnswer(cur.difficulty, cur.hintsUsed) : 0;
        const t = state.tally[id]!;
        return {
          ...state,
          scores: { ...state.scores, [id]: state.scores[id]! + points },
          tally: {
            ...state.tally,
            [id]: { correct: t.correct + (ok ? 1 : 0), total: t.total + 1 },
          },
          current: { ...cur, answer: action.code, points },
        };
      }
      case 'next': {
        if (cur.answer === null) return state;
        const asked = state.asked + 1;
        if (asked >= state.totalQuestions)
          return { ...state, asked, current: null, finished: true };
        return ask({ ...state, asked, turn: advanceTurn(state.turn, state.order.length) }, ctx.rng);
      }
      default: {
        const never: never = action;
        return never;
      }
    }
  }

  const selectCurrentPlayerId = (s: MapState): string | null =>
    s.finished ? null : (s.order[s.turn] ?? null);

  const selectScores = (s: MapState): Record<string, number> => s.scores;

  function selectResult(s: MapState): GameOutcome | null {
    if (!s.finished) return null;
    const top = Math.max(...Object.values(s.scores));
    return {
      // Solo play has nobody to beat, so there is no winner (ARCHITECTURE 9b).
      winnerIds:
        s.order.length === 1
          ? []
          : Object.entries(s.scores)
              .filter(([, v]) => v === top)
              .map(([pid]) => pid),
      scores: s.scores,
      correct: s.tally,
    };
  }

  return { createInitialState, reducer, selectCurrentPlayerId, selectScores, selectResult };
}

export const engine = createMapEngine({
  pool: MAP_QUESTIONS,
  answerCodes: ANSWER_CODES,
  questionsPerPlayer: QUESTIONS_PER_PLAYER,
});

/** True once the turn was answered with the right country. */
export const isRight = (turn: MapTurn) => turn.answer !== null && turn.answer === turn.code;
