import type { GameOutcome, GameSettings, Player, Rng } from '@/core/types';

/**
 * Rules: tap an egg a few times to crack it and a baby dino hatches. Four eggs, a different dino
 * in each (seeded). Tapping is always right: nothing to lose. Solo only.
 */
export const EGGS = 4;
export const TAPS_TO_HATCH = 3;
export const SPECIES = ['🦕', '🦖', '🐊', '🐢', '🦎', '🐉'] as const;
export type Species = (typeof SPECIES)[number];

export interface Egg {
  taps: number;
  /** The dino inside (decided up front by the seed; shown only once hatched). */
  species: Species;
  hatched: boolean;
}

export interface EggState {
  playerId: string;
  eggs: Egg[];
  last: { kind: 'tap' | 'hatch'; egg: number; n: number } | null;
  finished: boolean;
}

export type EggAction = { type: 'tap'; egg: number };

export function createInitialState(ctx: {
  players: Player[];
  settings: GameSettings;
  rng: Rng;
}): EggState {
  if (ctx.players.length !== 1) throw new RangeError('Dino Eggs is a one-player game');
  const species = ctx.rng.shuffle(SPECIES).slice(0, EGGS);
  return {
    playerId: ctx.players[0]!.id,
    eggs: species.map((s) => ({ taps: 0, species: s, hatched: false })),
    last: null,
    finished: false,
  };
}

export const hatchedCount = (s: EggState): number => s.eggs.filter((e) => e.hatched).length;

export function reducer(state: EggState, action: EggAction): EggState {
  if (state.finished || action.type !== 'tap') return state;
  const egg = state.eggs[action.egg];
  if (!Number.isInteger(action.egg) || !egg || egg.hatched) return state;
  const taps = egg.taps + 1;
  const hatched = taps >= TAPS_TO_HATCH;
  const eggs = state.eggs.map((e, i) => (i === action.egg ? { ...e, taps, hatched } : e));
  const n = (state.last?.n ?? 0) + 1;
  return {
    ...state,
    eggs,
    last: { kind: hatched ? 'hatch' : 'tap', egg: action.egg, n },
    finished: eggs.every((e) => e.hatched),
  };
}

export const selectCurrentPlayerId = (s: EggState): string | null =>
  s.finished ? null : s.playerId;
export const selectScores = (s: EggState): Record<string, number> => ({
  [s.playerId]: hatchedCount(s),
});
export const selectResult = (s: EggState): GameOutcome | null =>
  s.finished ? { winnerIds: [], scores: { [s.playerId]: hatchedCount(s) } } : null;
