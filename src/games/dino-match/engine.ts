import type { GameOutcome, GameSettings, Player, Rng } from '@/core/types';

/**
 * Rules: flip two cards to find matching dinos. Round 1 has 3 pairs, round 2 has 4. No move
 * count, no timer, no loss. A mismatch stays face up until the next tap (the view also hides it
 * after a short pause), so there is nothing to rush. Solo only.
 */
export const FACES = ['🦕', '🦖', '🐊', '🐢', '🦎', '🐉', '🥚', '🌋'] as const;
export const ROUND_PAIRS = [3, 4] as const;

export interface Card {
  id: number;
  face: string;
}

export interface MatchState {
  playerId: string;
  round: number;
  cards: Card[];
  matched: number[];
  /** Face-up cards that are not matched yet (0 to 2). */
  up: number[];
  /** Pairs found in total. */
  pairs: number;
  /** Faces and card order of every round, decided up front by the seed (the reducer needs no rng). */
  faces: string[][];
  orders: number[][];
  last: { kind: 'flip' | 'match' | 'miss' | 'round'; n: number } | null;
  finished: boolean;
}

export type MatchAction = { type: 'flip'; id: number } | { type: 'hide' };

/** The cards of one round: each face twice, in the given order. */
function deal(faces: string[], order: number[]): Card[] {
  const deck = [...faces, ...faces];
  return order.map((src, id) => ({ id, face: deck[src]! }));
}

export function createInitialState(ctx: {
  players: Player[];
  settings: GameSettings;
  rng: Rng;
}): MatchState {
  if (ctx.players.length !== 1) throw new RangeError('Dino Match is a one-player game');
  const chosen = ctx.rng.shuffle(FACES);
  const faces = ROUND_PAIRS.map((n) => chosen.slice(0, n));
  const orders = faces.map((f) =>
    ctx.rng.shuffle(Array.from({ length: f.length * 2 }, (_, i) => i)),
  );
  return {
    playerId: ctx.players[0]!.id,
    round: 0,
    cards: deal(faces[0]!, orders[0]!),
    matched: [],
    up: [],
    pairs: 0,
    faces,
    orders,
    last: null,
    finished: false,
  };
}

export function reducer(state: MatchState, action: MatchAction): MatchState {
  if (state.finished) return state;
  const n = (state.last?.n ?? 0) + 1;
  if (action.type === 'hide') {
    return state.up.length === 2 ? { ...state, up: [] } : state;
  }
  if (action.type !== 'flip') return state;
  const card = state.cards.find((c) => c.id === action.id);
  if (!card || state.matched.includes(card.id) || state.up.includes(card.id)) return state;
  // Tapping while a mismatch is showing turns that pair back first.
  const up = state.up.length === 2 ? [] : state.up;
  if (up.length === 0) return { ...state, up: [card.id], last: { kind: 'flip', n } };

  const first = state.cards.find((c) => c.id === up[0])!;
  if (first.face !== card.face)
    return { ...state, up: [first.id, card.id], last: { kind: 'miss', n } };

  const matched = [...state.matched, first.id, card.id];
  const pairs = state.pairs + 1;
  if (matched.length < state.cards.length) {
    return { ...state, matched, up: [], pairs, last: { kind: 'match', n } };
  }
  const round = state.round + 1;
  if (round >= ROUND_PAIRS.length) {
    return { ...state, matched, up: [], pairs, round, last: { kind: 'round', n }, finished: true };
  }
  return {
    ...state,
    round,
    cards: deal(state.faces[round]!, state.orders[round]!),
    matched: [],
    up: [],
    pairs,
    last: { kind: 'round', n },
  };
}

export const selectCurrentPlayerId = (s: MatchState): string | null =>
  s.finished ? null : s.playerId;
export const selectScores = (s: MatchState): Record<string, number> => ({ [s.playerId]: s.pairs });
export const selectResult = (s: MatchState): GameOutcome | null =>
  s.finished ? { winnerIds: [], scores: { [s.playerId]: s.pairs } } : null;
