import type { GameOutcome, GameSettings, Player, Rng } from '@/core/types';

/**
 * Rock Paper Scissors for two players on one device. Both pick in secret (the view collects the
 * picks through HiddenChoiceRound), then the round is revealed. Ties are replayed and do not count.
 * The first player picks the match length: best of 3 (first to 2) or best of 5 (first to 3).
 */
export const HANDS = ['rock', 'paper', 'scissors'] as const;
export type Hand = (typeof HANDS)[number];

export const BEST_OF_OPTIONS = [3, 5] as const;
export type BestOf = (typeof BEST_OF_OPTIONS)[number];

/** What each hand beats. */
export const BEATS: Record<Hand, Hand> = { rock: 'scissors', paper: 'rock', scissors: 'paper' };

export const isHand = (value: unknown): value is Hand => HANDS.includes(value as Hand);
export const winsNeeded = (bestOf: BestOf): number => (bestOf + 1) / 2;

/** 1 when `a` beats `b`, -1 when `b` beats `a`, 0 for a tie. */
export function compareHands(a: Hand, b: Hand): 1 | 0 | -1 {
  if (a === b) return 0;
  return BEATS[a] === b ? 1 : -1;
}

export interface RpsRound {
  picks: Record<string, Hand>;
  /** Null for a tie. */
  winnerId: string | null;
}

export interface RpsState {
  order: [string, string];
  /** 'length': the first player picks best of 3 or 5. 'reveal': the last round is on show. */
  phase: 'length' | 'choose' | 'reveal' | 'finished';
  bestOf: BestOf | null;
  wins: Record<string, number>;
  /** Every revealed round, ties included. */
  rounds: RpsRound[];
}

export type RpsAction =
  | { type: 'chooseLength'; bestOf: number }
  /** Both secret picks at once, keyed by player id (only leaves HiddenChoiceRound when complete). */
  | { type: 'reveal'; picks: Record<string, unknown> }
  | { type: 'next' };

export function createInitialState(ctx: {
  players: Player[];
  settings: GameSettings;
  rng: Rng;
}): RpsState {
  if (ctx.players.length !== 2) throw new RangeError('Rock Paper Scissors needs exactly 2 players');
  const [a, b] = ctx.players as [Player, Player];
  return {
    order: [a.id, b.id],
    phase: 'length',
    bestOf: null,
    wins: { [a.id]: 0, [b.id]: 0 },
    rounds: [],
  };
}

export const matchDecided = (s: RpsState): boolean =>
  s.bestOf !== null && s.order.some((id) => s.wins[id]! >= winsNeeded(s.bestOf!));

export function reducer(state: RpsState, action: RpsAction): RpsState {
  switch (action.type) {
    case 'chooseLength': {
      if (state.phase !== 'length') return state;
      const bestOf = BEST_OF_OPTIONS.find((b) => b === action.bestOf);
      if (!bestOf) return state;
      return { ...state, phase: 'choose', bestOf };
    }
    case 'reveal': {
      if (state.phase !== 'choose') return state;
      const [a, b] = state.order;
      const pa = action.picks?.[a];
      const pb = action.picks?.[b];
      if (!isHand(pa) || !isHand(pb)) return state; // unvalidated input never reaches state
      const result = compareHands(pa, pb);
      const winnerId = result === 0 ? null : result > 0 ? a : b;
      const wins = winnerId ? { ...state.wins, [winnerId]: state.wins[winnerId]! + 1 } : state.wins;
      return {
        ...state,
        phase: 'reveal',
        wins,
        rounds: [...state.rounds, { picks: { [a]: pa, [b]: pb }, winnerId }],
      };
    }
    case 'next': {
      if (state.phase !== 'reveal') return state;
      return { ...state, phase: matchDecided(state) ? 'finished' : 'choose' };
    }
    default:
      return assertNever(action);
  }
}

function assertNever(x: never): never {
  throw new Error(`Unhandled action ${JSON.stringify(x)}`);
}

/** Simultaneous game: either player may act (the picks themselves stay hidden in the view). */
export const selectCurrentPlayerId = (): string | null => null;

export const selectScores = (s: RpsState): Record<string, number> => s.wins;

export const lastRound = (s: RpsState): RpsRound | null => s.rounds[s.rounds.length - 1] ?? null;

export function selectResult(s: RpsState): GameOutcome | null {
  if (s.phase !== 'finished' || !s.bestOf) return null;
  const target = winsNeeded(s.bestOf);
  return {
    winnerIds: s.order.filter((id) => s.wins[id]! >= target),
    scores: s.wins,
    // Bests are kept per match length: 3 round wins are only possible in a best of 5.
    variant: `best-of-${s.bestOf}`,
  };
}
