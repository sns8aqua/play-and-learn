import type { GameOutcome, GameSettings, Player, Rng } from '@/core/types';

/**
 * Hot Potato for 2-4 players on one device. Each round a hidden fuse is drawn from the seeded rng
 * and stored in state; the engine never reads a clock. While the fuse burns the view sends one
 * `tick` every TICK_MS and the holder passes the device on. Whoever holds it when the fuse goes
 * off loses a life; a player with no lives left is out; the last player standing wins.
 */
export const LIVES = 3;
/** The view sends one tick this often; the engine only counts ticks. */
export const TICK_MS = 250;
export const TICKS_PER_SECOND = 1000 / TICK_MS;
/** Fuse length range, in ticks (8 to 20 seconds). */
export const FUSE_MIN_TICKS = 8 * TICKS_PER_SECOND;
export const FUSE_MAX_TICKS = 20 * TICKS_PER_SECOND;

export interface HotPotatoState {
  order: string[];
  lives: Record<string, number>;
  /** Index into `order` of the player holding the potato. */
  holder: number;
  /** 'ready': waiting to light the fuse. 'exploded': the last fuse just went off. */
  phase: 'ready' | 'burning' | 'exploded' | 'finished';
  round: number;
  /** Ticks this round's fuse lasts. Secret: views must never render it or anything derived from it. */
  fuse: number;
  /** Ticks counted so far this round. Secret too. */
  elapsed: number;
  passes: number;
  /** Who held the potato when it last went off. */
  lastLoser: string | null;
}

export type HotPotatoAction =
  { type: 'light' } | { type: 'pass' } | { type: 'tick' } | { type: 'next' };

export const drawFuse = (rng: Rng): number =>
  FUSE_MIN_TICKS + rng.int(FUSE_MAX_TICKS - FUSE_MIN_TICKS + 1);

export function createInitialState(ctx: {
  players: Player[];
  settings: GameSettings;
  rng: Rng;
}): HotPotatoState {
  if (ctx.players.length < 2 || ctx.players.length > 4) {
    throw new RangeError('Hot Potato needs 2 to 4 players');
  }
  const ids = ctx.players.map((p) => p.id);
  return {
    order: ids,
    lives: Object.fromEntries(ids.map((id) => [id, LIVES])),
    holder: 0,
    phase: 'ready',
    round: 1,
    fuse: drawFuse(ctx.rng),
    elapsed: 0,
    passes: 0,
    lastLoser: null,
  };
}

export const alivePlayers = (s: HotPotatoState): string[] =>
  s.order.filter((id) => s.lives[id]! > 0);

/** Next player after `index` (in seating order) who still has lives. */
export function nextAlive(s: HotPotatoState, index: number): number {
  for (let step = 1; step <= s.order.length; step++) {
    const i = (index + step) % s.order.length;
    if (s.lives[s.order[i]!]! > 0) return i;
  }
  return index;
}

export function reducer(
  state: HotPotatoState,
  action: HotPotatoAction,
  ctx: { rng: Rng },
): HotPotatoState {
  switch (action.type) {
    case 'light':
      return state.phase === 'ready' ? { ...state, phase: 'burning' } : state;
    case 'pass':
      if (state.phase !== 'burning') return state;
      return { ...state, holder: nextAlive(state, state.holder), passes: state.passes + 1 };
    case 'tick': {
      if (state.phase !== 'burning') return state;
      const elapsed = state.elapsed + 1;
      if (elapsed < state.fuse) return { ...state, elapsed };
      const loser = state.order[state.holder]!;
      return {
        ...state,
        elapsed,
        phase: 'exploded',
        lives: { ...state.lives, [loser]: state.lives[loser]! - 1 },
        lastLoser: loser,
      };
    }
    case 'next': {
      if (state.phase !== 'exploded') return state;
      if (alivePlayers(state).length <= 1) return { ...state, phase: 'finished' };
      return {
        ...state,
        phase: 'ready',
        round: state.round + 1,
        holder: nextAlive(state, state.holder),
        fuse: drawFuse(ctx.rng),
        elapsed: 0,
        passes: 0,
      };
    }
    default:
      return assertNever(action);
  }
}

function assertNever(x: never): never {
  throw new Error(`Unhandled action ${JSON.stringify(x)}`);
}

/** The holder acts (lights, passes, sends ticks, continues after a pop). */
export const selectCurrentPlayerId = (s: HotPotatoState): string | null =>
  s.phase === 'finished' ? null : s.order[s.holder]!;

export const selectScores = (s: HotPotatoState): Record<string, number> => s.lives;

export function selectResult(s: HotPotatoState): GameOutcome | null {
  if (s.phase !== 'finished') return null;
  return { winnerIds: alivePlayers(s), scores: s.lives };
}
