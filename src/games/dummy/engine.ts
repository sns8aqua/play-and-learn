import { advanceTurn } from '@/core/turns';
import type { GameOutcome, GameSettings, Player, Rng } from '@/core/types';

/** Test-only game: each player takes 3 turns drawing 1-5 points; highest total wins. */
export const TURNS_EACH = 3;

export interface DummyState {
  order: string[];
  turn: number;
  scores: Record<string, number>;
  taken: number;
}

export type DummyAction = { type: 'draw' };

export function createInitialState(ctx: {
  players: Player[];
  settings: GameSettings;
  rng: Rng;
}): DummyState {
  return {
    order: ctx.players.map((p) => p.id),
    turn: 0,
    scores: Object.fromEntries(ctx.players.map((p) => [p.id, 0])),
    taken: 0,
  };
}

export function reducer(state: DummyState, action: DummyAction, ctx: { rng: Rng }): DummyState {
  if (action.type !== 'draw' || selectResult(state)) return state;
  const id = state.order[state.turn]!;
  return {
    ...state,
    scores: { ...state.scores, [id]: state.scores[id]! + 1 + ctx.rng.int(5) },
    turn: advanceTurn(state.turn, state.order.length),
    taken: state.taken + 1,
  };
}

export const selectCurrentPlayerId = (s: DummyState): string | null =>
  selectResult(s) ? null : (s.order[s.turn] ?? null);

export const selectScores = (s: DummyState): Record<string, number> => s.scores;

export function selectResult(s: DummyState): GameOutcome | null {
  if (s.taken < s.order.length * TURNS_EACH) return null;
  const top = Math.max(...Object.values(s.scores));
  const winners = Object.entries(s.scores)
    .filter(([, v]) => v === top)
    .map(([id]) => id);
  return { winnerIds: winners.length === 1 ? winners : [], scores: s.scores };
}

/** Test-only computer move: a bot simply draws on its turn. */
export const selectBotAction = (s: DummyState): DummyAction | null =>
  selectResult(s) ? null : { type: 'draw' };
