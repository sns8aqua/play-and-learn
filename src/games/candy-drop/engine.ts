import type { GameOutcome, GameSettings, Player, Rng } from '@/core/types';

/**
 * Rules: cut the rope so the candy drops into the dino's mouth. Level 1: the dino waits under the
 * candy. Level 2: the dino sways slowly, so pick the moment. Level 3: two candies. Missing is
 * never a loss: the rope grows back and the child tries again. Solo only.
 *
 * Time is data: a `cut` carries the level clock `t` (ms since the level began). The fall takes a
 * fixed FALL_MS, so the engine knows where the dino will be when the candy lands.
 */
export const FALL_MS = 900;
/** How far either side of its centre the dino's mouth catches a candy (fraction of field width). */
export const MOUTH_HALF = 0.16;

export interface LevelConfig {
  /** Candy x positions (fraction of the field width). */
  candies: readonly number[];
  /** Sway amplitude of the dino around the centre, and the period in ms (0 = stands still). */
  sway: number;
  periodMs: number;
}
export const LEVELS: readonly LevelConfig[] = [
  { candies: [0.5], sway: 0, periodMs: 0 },
  { candies: [0.5], sway: 0.22, periodMs: 7000 },
  { candies: [0.3, 0.7], sway: 0.22, periodMs: 7000 },
];

/** Dino centre x at level time `t`. */
export function dinoX(level: number, t: number): number {
  const cfg = LEVELS[Math.min(level, LEVELS.length - 1)]!;
  return cfg.sway === 0 ? 0.5 : 0.5 + cfg.sway * Math.sin((2 * Math.PI * t) / cfg.periodMs);
}

export interface CandyState {
  playerId: string;
  level: number;
  /** Per candy of the current level: still hanging, or eaten. */
  eaten: boolean[];
  fed: number;
  tries: number;
  last: { kind: 'fed' | 'miss' | 'level'; candy: number; n: number } | null;
  finished: boolean;
}

export type CandyAction = { type: 'cut'; candy: number; t: number };

export function createInitialState(ctx: {
  players: Player[];
  settings: GameSettings;
  rng: Rng;
}): CandyState {
  if (ctx.players.length !== 1) throw new RangeError('Candy Drop is a one-player game');
  return {
    playerId: ctx.players[0]!.id,
    level: 0,
    eaten: LEVELS[0]!.candies.map(() => false),
    fed: 0,
    tries: 0,
    last: null,
    finished: false,
  };
}

export function reducer(state: CandyState, action: CandyAction): CandyState {
  if (state.finished || action.type !== 'cut') return state;
  const { candy } = action;
  if (!Number.isInteger(candy) || candy < 0 || candy >= state.eaten.length || state.eaten[candy]) {
    return state;
  }
  if (!Number.isFinite(action.t)) return state;
  const t = Math.min(Math.max(action.t, 0), 3_600_000);
  const n = (state.last?.n ?? 0) + 1;
  const cfg = LEVELS[state.level]!;
  const lands = dinoX(state.level, t + FALL_MS);
  const tries = state.tries + 1;
  if (Math.abs(cfg.candies[candy]! - lands) > MOUTH_HALF) {
    return { ...state, tries, last: { kind: 'miss', candy, n } };
  }
  const eaten = state.eaten.map((e, i) => e || i === candy);
  const fed = state.fed + 1;
  if (!eaten.every(Boolean))
    return { ...state, eaten, fed, tries, last: { kind: 'fed', candy, n } };
  const level = state.level + 1;
  if (level >= LEVELS.length) {
    return {
      ...state,
      eaten,
      fed,
      tries,
      level,
      last: { kind: 'level', candy, n },
      finished: true,
    };
  }
  return {
    ...state,
    level,
    eaten: LEVELS[level]!.candies.map(() => false),
    fed,
    tries,
    last: { kind: 'level', candy, n },
  };
}

export const selectCurrentPlayerId = (s: CandyState): string | null =>
  s.finished ? null : s.playerId;
export const selectScores = (s: CandyState): Record<string, number> => ({ [s.playerId]: s.fed });
export const selectResult = (s: CandyState): GameOutcome | null =>
  s.finished ? { winnerIds: [], scores: { [s.playerId]: s.fed } } : null;
