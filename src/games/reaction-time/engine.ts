import { advanceTurn } from '@/core/turns';
import type { GameOutcome, GameSettings, Player, Rng } from '@/core/types';

/**
 * Rules: players take turns; each has ATTEMPTS_PER_PLAYER tries. A try: press Start, wait for the
 * signal (a random, seeded wait), then tap as fast as possible. Pressing before the signal, or
 * implausibly fast after it, is a false start and scores a penalty time; no tap within SLOW_MS
 * counts as SLOW_MS. Lowest average wins (equal averages share the win; solo has no winner).
 *
 * The engine never reads a clock: the view measures the reaction (signal paint to press) and
 * passes it in, and tells the engine when the wait it was given has elapsed.
 */
export const ATTEMPTS_PER_PLAYER = 5;
/** Seeded wait before the signal. Long enough that the signal can never flicker (WCAG 2.3.1). */
export const MIN_WAIT_MS = 1500;
export const MAX_WAIT_MS = 4000;
/** Faster than this is anticipation, not reaction (the sprint false-start rule): a false start. */
export const MIN_PLAUSIBLE_MS = 100;
/** The signal stays up this long; no tap by then counts as this time. */
export const SLOW_MS = 1500;
/** What a false start costs: never better than reacting slowly. */
export const FALSE_START_PENALTY_MS = SLOW_MS;
/**
 * After each try the pad ignores Start for this long (the view enforces it). With MIN_WAIT_MS it
 * caps the pad at 2 colour changes per second however fast someone mashes (tested).
 */
export const RESULT_HOLD_MS = 1000;
/** Points = (SCORE_BASE_MS - average) / 10, floored at 0: faster is more points. */
export const SCORE_BASE_MS = 1000;

export type Attempt =
  | { kind: 'hit'; ms: number }
  | { kind: 'early' } // pressed before the signal, or implausibly fast
  | { kind: 'slow' };

export type Phase = 'ready' | 'waiting' | 'signal';

export interface ReactionState {
  order: string[];
  turn: number;
  phase: Phase;
  /** Wait drawn for the current try (meaningful while 'waiting'). */
  waitMs: number;
  attempts: Record<string, Attempt[]>;
  /** Latest finished or voided try, for feedback; `n` counts events so the view can react once. */
  last: { playerId: string; attempt: Attempt | null; n: number } | null;
  finished: boolean;
}

export type ReactionAction =
  | { type: 'arm' }
  | { type: 'signal' }
  | { type: 'tap'; ms: number }
  | { type: 'early' }
  /** The game was paused mid-try: the try does not count and is taken again. */
  | { type: 'cancel' };

export function createInitialState(ctx: {
  players: Player[];
  settings: GameSettings;
  rng: Rng;
}): ReactionState {
  if (ctx.players.length < 1) throw new RangeError('Reaction Time needs at least 1 player');
  const ids = ctx.players.map((p) => p.id);
  return {
    order: ids,
    turn: 0,
    phase: 'ready',
    waitMs: MIN_WAIT_MS,
    attempts: Object.fromEntries(ids.map((id) => [id, []])),
    last: null,
    finished: false,
  };
}

/** The signal schedule: a seeded wait in [MIN_WAIT_MS, MAX_WAIT_MS]. */
export const drawWait = (rng: Rng): number => MIN_WAIT_MS + rng.int(MAX_WAIT_MS - MIN_WAIT_MS + 1);

/** Validates a measured reaction (ms from signal paint to press). Null when not a number at all. */
export function judgeReaction(ms: number): Attempt | null {
  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms < 0) return null;
  if (ms < MIN_PLAUSIBLE_MS) return { kind: 'early' };
  if (ms >= SLOW_MS) return { kind: 'slow' };
  return { kind: 'hit', ms: Math.round(ms) };
}

export const attemptMs = (a: Attempt): number =>
  a.kind === 'hit' ? a.ms : a.kind === 'slow' ? SLOW_MS : FALSE_START_PENALTY_MS;

function record(state: ReactionState, attempt: Attempt): ReactionState {
  const player = state.order[state.turn]!;
  const mine = [...state.attempts[player]!, attempt];
  const attempts = { ...state.attempts, [player]: mine };
  const turnDone = mine.length >= ATTEMPTS_PER_PLAYER;
  const lastPlayer = state.turn === state.order.length - 1;
  return {
    ...state,
    phase: 'ready',
    attempts,
    turn: turnDone && !lastPlayer ? advanceTurn(state.turn, state.order.length) : state.turn,
    last: { playerId: player, attempt, n: (state.last?.n ?? 0) + 1 },
    finished: turnDone && lastPlayer,
  };
}

export function reducer(
  state: ReactionState,
  action: ReactionAction,
  ctx: { rng: Rng },
): ReactionState {
  if (state.finished) return state;
  switch (action.type) {
    case 'arm':
      return state.phase === 'ready'
        ? { ...state, phase: 'waiting', waitMs: drawWait(ctx.rng) }
        : state;
    case 'signal':
      return state.phase === 'waiting' ? { ...state, phase: 'signal' } : state;
    case 'early':
      return state.phase === 'waiting' ? record(state, { kind: 'early' }) : state;
    case 'tap': {
      if (state.phase !== 'signal') return state;
      const attempt = judgeReaction(action.ms);
      return attempt ? record(state, attempt) : state;
    }
    case 'cancel': {
      if (state.phase === 'ready') return state;
      const player = state.order[state.turn]!;
      return {
        ...state,
        phase: 'ready',
        last: { playerId: player, attempt: null, n: (state.last?.n ?? 0) + 1 },
      };
    }
    default:
      return assertNever(action);
  }
}

function assertNever(x: never): never {
  throw new Error(`Unhandled action ${JSON.stringify(x)}`);
}

/** Average of a player's tries in ms (penalties included), or null before their first try. */
export function averageMs(state: ReactionState, playerId: string): number | null {
  const list = state.attempts[playerId] ?? [];
  if (list.length === 0) return null;
  return Math.round(list.reduce((sum, a) => sum + attemptMs(a), 0) / list.length);
}

export const pointsFor = (avg: number | null): number =>
  avg === null ? 0 : Math.max(0, Math.round((SCORE_BASE_MS - avg) / 10));

export const selectCurrentPlayerId = (s: ReactionState): string | null =>
  s.finished ? null : s.order[s.turn]!;

export const selectScores = (s: ReactionState): Record<string, number> =>
  Object.fromEntries(s.order.map((id) => [id, pointsFor(averageMs(s, id))]));

export function selectResult(s: ReactionState): GameOutcome | null {
  if (!s.finished) return null;
  const metrics = Object.fromEntries(s.order.map((id) => [id, averageMs(s, id)!]));
  const best = Math.min(...Object.values(metrics));
  return {
    winnerIds: s.order.length === 1 ? [] : s.order.filter((id) => metrics[id] === best),
    scores: selectScores(s),
    metricLabel: 'Average ms',
    metrics,
    lowerIsBetter: true,
  };
}

/** Pad colour tone for a phase. A calm change of tone, plus text and icon, is the signal. */
export type Tone = 'idle' | 'wait' | 'go';
export const toneFor = (phase: Phase): Tone =>
  phase === 'signal' ? 'go' : phase === 'waiting' ? 'wait' : 'idle';
