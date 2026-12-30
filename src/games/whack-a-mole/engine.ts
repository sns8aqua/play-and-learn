import { createRng } from '@/core/rng';
import { advanceTurn } from '@/core/turns';
import type { GameOutcome, GameSettings, Player, Rng } from '@/core/types';

/**
 * Rules: players take turns of TURN_MS. Moles and decoy flowers pop up in a 3x3 grid on a seeded
 * schedule; whacking a mole scores, whacking a flower costs a point, whacking an empty hole does
 * nothing. Score = hits - flower hits (never below 0). Highest score wins; solo has no winner.
 * Every player gets the same planned schedule (one seed per game), so turns are comparable.
 *
 * Time is data: the view sends `tick` with the elapsed ms (only while not paused).
 */
export const GRID_COLS = 3;
export const HOLES = GRID_COLS * GRID_COLS;
export const TURN_MS = 30_000;
export const FIRST_POP_MS = 600;
export const DECOY_CHANCE = 0.25;
/** How long a pop stays up and the gap to the next one, from the start of a turn to its end. */
export const UP_MS = { start: 1500, end: 800 };
export const GAP_MS = { start: 800, end: 380 };

export type PopKind = 'mole' | 'decoy';

/** A scheduled pop. `index` numbers pops within a turn. */
export interface PlannedPop {
  index: number;
  at: number;
  hole: number;
  kind: PopKind;
  upMs: number;
}

/** What is up in a hole right now. */
export interface Popup {
  id: number;
  kind: PopKind;
  until: number;
}

export interface Tally {
  hits: number;
  decoys: number;
  misses: number;
}

export interface WhackState {
  order: string[];
  turn: number;
  phase: 'ready' | 'playing';
  seed: number;
  elapsedMs: number;
  holes: (Popup | null)[];
  next: PlannedPop;
  tally: Record<string, Tally>;
  /** Latest event for feedback; `n` counts events so the view reacts once. */
  last: {
    kind: 'hit' | 'decoy' | 'miss' | 'timeup';
    playerId: string;
    hole: number | null;
    n: number;
  } | null;
  finished: boolean;
}

export type WhackAction =
  { type: 'start' } | { type: 'tick'; dt: number } | { type: 'whack'; hole: number };

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Independent seed per pop, so the schedule is a pure function of (seed, index). */
const mix = (seed: number, index: number) => (seed ^ Math.imul(index + 1, 0x9e3779b1)) >>> 0;

/** The schedule: pop `index` of a turn, given when the previous pop appeared. Pure. */
export function planPop(seed: number, index: number, prevAt: number): PlannedPop {
  const rng = createRng(mix(seed, index));
  const progress = Math.min(prevAt / TURN_MS, 1);
  const gap = lerp(GAP_MS.start, GAP_MS.end, progress) * (0.7 + 0.6 * rng.next());
  const upMs = lerp(UP_MS.start, UP_MS.end, progress) * (0.85 + 0.3 * rng.next());
  return {
    index,
    at: index === 0 ? FIRST_POP_MS : Math.round(prevAt + gap),
    hole: rng.int(HOLES),
    kind: rng.next() < DECOY_CHANCE ? 'decoy' : 'mole',
    upMs: Math.round(upMs),
  };
}

const emptyHoles = (): (Popup | null)[] => Array<Popup | null>(HOLES).fill(null);
const freshTurn = (seed: number) => ({
  phase: 'ready' as const,
  elapsedMs: 0,
  holes: emptyHoles(),
  next: planPop(seed, 0, 0),
});

export function createInitialState(ctx: {
  players: Player[];
  settings: GameSettings;
  rng: Rng;
}): WhackState {
  if (ctx.players.length < 1) throw new RangeError('Whack-a-Mole needs at least 1 player');
  const ids = ctx.players.map((p) => p.id);
  const seed = ctx.rng.int(2 ** 31);
  return {
    order: ids,
    turn: 0,
    seed,
    ...freshTurn(seed),
    tally: Object.fromEntries(ids.map((id) => [id, { hits: 0, decoys: 0, misses: 0 }])),
    last: null,
    finished: false,
  };
}

const expire = (holes: (Popup | null)[], t: number) =>
  holes.some((h) => h && h.until <= t) ? holes.map((h) => (h && h.until <= t ? null : h)) : holes;

/** Puts a pop in its hole, or the next free one; skipped when every hole is busy. */
function place(holes: (Popup | null)[], pop: PlannedPop): (Popup | null)[] {
  for (let k = 0; k < HOLES; k++) {
    const h = (pop.hole + k) % HOLES;
    if (holes[h] === null) {
      const out = [...holes];
      out[h] = { id: pop.index, kind: pop.kind, until: pop.at + pop.upMs };
      return out;
    }
  }
  return holes;
}

function tick(state: WhackState, dt: number): WhackState {
  const end = Math.min(state.elapsedMs + dt, TURN_MS);
  let { holes, next } = state;
  // Events in time order: expiries before each pop, then the pop, then expiries up to `end`.
  while (next.at <= end && next.at < TURN_MS) {
    holes = place(expire(holes, next.at), next);
    next = planPop(state.seed, next.index + 1, next.at);
  }
  holes = expire(holes, end);
  if (end < TURN_MS) return { ...state, elapsedMs: end, holes, next };

  const player = state.order[state.turn]!;
  const last = {
    kind: 'timeup' as const,
    playerId: player,
    hole: null,
    n: (state.last?.n ?? 0) + 1,
  };
  if (state.turn === state.order.length - 1) {
    return { ...state, elapsedMs: TURN_MS, holes: emptyHoles(), next, last, finished: true };
  }
  return {
    ...state,
    turn: advanceTurn(state.turn, state.order.length),
    ...freshTurn(state.seed),
    last,
  };
}

function whack(state: WhackState, hole: number): WhackState {
  if (!Number.isInteger(hole) || hole < 0 || hole >= HOLES) return state;
  const player = state.order[state.turn]!;
  const pop = state.holes[hole];
  const t = state.tally[player]!;
  const kind = pop ? (pop.kind === 'mole' ? 'hit' : 'decoy') : 'miss';
  const tally =
    kind === 'hit'
      ? { ...t, hits: t.hits + 1 }
      : kind === 'decoy'
        ? { ...t, decoys: t.decoys + 1 }
        : { ...t, misses: t.misses + 1 };
  const holes = pop ? state.holes.map((h, i) => (i === hole ? null : h)) : state.holes;
  return {
    ...state,
    holes,
    tally: { ...state.tally, [player]: tally },
    last: { kind, playerId: player, hole, n: (state.last?.n ?? 0) + 1 },
  };
}

export function reducer(state: WhackState, action: WhackAction): WhackState {
  if (state.finished) return state;
  switch (action.type) {
    case 'start':
      return state.phase === 'ready' ? { ...state, phase: 'playing' } : state;
    case 'tick':
      if (state.phase !== 'playing') return state;
      if (typeof action.dt !== 'number' || !Number.isFinite(action.dt) || action.dt <= 0) {
        return state;
      }
      return tick(state, action.dt);
    case 'whack':
      return state.phase === 'playing' ? whack(state, action.hole) : state;
    default:
      return assertNever(action);
  }
}

function assertNever(x: never): never {
  throw new Error(`Unhandled action ${JSON.stringify(x)}`);
}

/** Ms until something on screen changes: a pop, an expiry, the countdown or the end of the turn. */
export function nextEventIn(s: WhackState): number {
  if (s.phase !== 'playing' || s.finished) return Number.POSITIVE_INFINITY;
  const nextSecond = (Math.floor(s.elapsedMs / 1000) + 1) * 1000;
  const times = [s.next.at, nextSecond, ...s.holes.flatMap((h) => (h ? [h.until] : []))];
  return Math.max(0, Math.min(...times) - s.elapsedMs);
}

export const secondsLeft = (s: WhackState): number => Math.ceil((TURN_MS - s.elapsedMs) / 1000);

export const scoreOf = (t: Tally): number => Math.max(0, t.hits - t.decoys);

export const selectCurrentPlayerId = (s: WhackState): string | null =>
  s.finished ? null : s.order[s.turn]!;

export const selectScores = (s: WhackState): Record<string, number> =>
  Object.fromEntries(s.order.map((id) => [id, scoreOf(s.tally[id]!)]));

export function selectResult(s: WhackState): GameOutcome | null {
  if (!s.finished) return null;
  const scores = selectScores(s);
  const top = Math.max(...Object.values(scores));
  return {
    winnerIds: s.order.length === 1 ? [] : s.order.filter((id) => scores[id] === top),
    scores,
  };
}
