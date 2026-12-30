import { advanceTurn } from '@/core/turns';
import type { GameOutcome, GameSettings, Player, Rng } from '@/core/types';
import { BOARD_SIZES, SYMBOLS, pairsOf, type BoardSize } from './data/cards';

/**
 * Rules: on your turn flip two cards. A match scores a point and YOU GO AGAIN. A mismatch stays
 * visible until `resolve`, then both cards turn back and the turn passes. Most pairs wins; equal
 * top scores share the win. Solo play ends with no winner and "fewest moves" as the metric.
 */
export interface Card {
  symbol: string;
  /** Player who found the pair, or null while the card is still in play. */
  matchedBy: string | null;
}

export interface MemState {
  order: string[];
  turn: number;
  /** 'size': waiting for the first player to pick a board size. */
  phase: 'size' | 'play';
  size: BoardSize | null;
  cards: Card[];
  /** Indexes of cards turned up but not matched. Two entries means a mismatch is being shown. */
  faceUp: number[];
  scores: Record<string, number>;
  /** Pairs of cards flipped per player. */
  moves: Record<string, number>;
  /** What the last move did, for announcements. */
  last: { playerId: string; matched: boolean } | null;
  finished: boolean;
}

export type MemAction =
  { type: 'chooseSize'; size: string } | { type: 'flip'; index: number } | { type: 'resolve' };

export function createInitialState(ctx: {
  players: Player[];
  settings: GameSettings;
  rng: Rng;
}): MemState {
  if (ctx.players.length < 1) throw new RangeError('Memory Match needs at least 1 player');
  const ids = ctx.players.map((p) => p.id);
  return {
    order: ids,
    turn: 0,
    phase: 'size',
    size: null,
    cards: [],
    faceUp: [],
    scores: Object.fromEntries(ids.map((id) => [id, 0])),
    moves: Object.fromEntries(ids.map((id) => [id, 0])),
    last: null,
    finished: false,
  };
}

/** Shuffled deck for a board size: the first N symbols of the (shuffled) art set, twice each. */
export function buildDeck(size: BoardSize, rng: Rng): Card[] {
  const chosen = rng.shuffle(SYMBOLS).slice(0, pairsOf(size));
  return rng.shuffle([...chosen, ...chosen]).map((symbol) => ({ symbol, matchedBy: null }));
}

export const isResolving = (s: MemState): boolean => s.faceUp.length === 2;

export function reducer(state: MemState, action: MemAction, ctx: { rng: Rng }): MemState {
  if (state.finished) return state;
  switch (action.type) {
    case 'chooseSize': {
      if (state.phase !== 'size') return state;
      const size = BOARD_SIZES.find((s) => s.id === action.size);
      if (!size) return state;
      return { ...state, phase: 'play', size, cards: buildDeck(size, ctx.rng) };
    }
    case 'flip': {
      const { index } = action;
      if (state.phase !== 'play' || isResolving(state)) return state; // input blocked while a mismatch shows
      const card = state.cards[index];
      if (!Number.isInteger(index) || !card || card.matchedBy !== null) return state;
      if (state.faceUp.includes(index)) return state; // same card twice is ignored
      if (state.faceUp.length === 0) return { ...state, faceUp: [index], last: null };
      const first = state.faceUp[0]!;
      const player = state.order[state.turn]!;
      const moves = { ...state.moves, [player]: state.moves[player]! + 1 };
      if (state.cards[first]!.symbol !== card.symbol) {
        return {
          ...state,
          faceUp: [first, index],
          moves,
          last: { playerId: player, matched: false },
        };
      }
      const cards = state.cards.map((c, i) =>
        i === first || i === index ? { ...c, matchedBy: player } : c,
      );
      return {
        ...state,
        cards,
        faceUp: [],
        moves,
        scores: { ...state.scores, [player]: state.scores[player]! + 1 },
        last: { playerId: player, matched: true },
        finished: cards.every((c) => c.matchedBy !== null),
      };
    }
    case 'resolve': {
      if (!isResolving(state)) return state;
      return { ...state, faceUp: [], turn: advanceTurn(state.turn, state.order.length) };
    }
    default:
      return assertNever(action);
  }
}

function assertNever(x: never): never {
  throw new Error(`Unhandled action ${JSON.stringify(x)}`);
}

export const selectCurrentPlayerId = (s: MemState): string | null =>
  s.finished ? null : s.order[s.turn]!;

export const selectScores = (s: MemState): Record<string, number> => s.scores;

export function selectResult(s: MemState): GameOutcome | null {
  if (!s.finished) return null;
  const top = Math.max(...Object.values(s.scores));
  const solo = s.order.length === 1;
  return {
    winnerIds: solo ? [] : s.order.filter((id) => s.scores[id] === top),
    scores: s.scores,
    metricLabel: 'Moves',
    metrics: s.moves,
    lowerIsBetter: true,
    // Bests are kept per board size (Phase 13): a 4x3 game never competes with a 6x5 one.
    ...(s.size ? { variant: s.size.id } : {}),
  };
}
