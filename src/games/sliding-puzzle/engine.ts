import type { GameOutcome, GameSettings, Player, Rng } from '@/core/types';
import { GRID_SIZES, type GridSize } from './data/grids';

/**
 * Rules: the first player picks a grid (3x3 or 4x4). Every player then solves the SAME seeded
 * puzzle on their own, one after another, so move counts are comparable. Fewest moves among the
 * players who solved it wins (ties share); giving up ends that player's attempt with no metric.
 * Solo play ends with no winner and "fewest moves" as the metric.
 *
 * A board is a flat row-major list of tile numbers 1..n*n-1, with 0 for the gap. Solved means
 * 1, 2, ..., n*n-1 and the gap last.
 */
export const GAP = 0;

export type Direction = 'up' | 'down' | 'left' | 'right';

export interface SlideState {
  order: string[];
  /** Index in `order` of the player solving now. Each player gets one attempt, in order. */
  turn: number;
  /** 'size': first player picks the grid. 'between': last attempt shown, next player to begin. */
  phase: 'size' | 'play' | 'between';
  size: GridSize | null;
  /** The shared start position (always solvable: made by legal moves from solved). */
  start: number[];
  /** The current player's board. */
  board: number[];
  moves: Record<string, number>;
  /** How each finished attempt ended. */
  results: Record<string, 'solved' | 'gaveUp'>;
  /** The attempt that just ended, for announcements. */
  last: { playerId: string; solved: boolean; moves: number } | null;
  finished: boolean;
}

export type SlideAction =
  | { type: 'chooseSize'; size: string }
  /** Tap a tile next to the gap: it slides into the gap. */
  | { type: 'tap'; index: number }
  /** Arrow keys: the gap moves one step in that direction. */
  | { type: 'slide'; dir: Direction }
  | { type: 'giveUp' }
  /** The next player starts their attempt on the same start position. */
  | { type: 'begin' };

export const solvedBoard = (n: number): number[] =>
  Array.from({ length: n * n }, (_, i) => (i === n * n - 1 ? GAP : i + 1));

export const isSolved = (board: readonly number[]): boolean =>
  board.every((v, i) => (i === board.length - 1 ? v === GAP : v === i + 1));

/** Index the gap moves to in a direction, or null at the edge. */
export function gapTarget(gap: number, dir: Direction, n: number): number | null {
  const row = Math.floor(gap / n);
  const col = gap % n;
  switch (dir) {
    case 'up':
      return row > 0 ? gap - n : null;
    case 'down':
      return row < n - 1 ? gap + n : null;
    case 'left':
      return col > 0 ? gap - 1 : null;
    case 'right':
      return col < n - 1 ? gap + 1 : null;
    default:
      return assertNever(dir);
  }
}

const DIRECTIONS: readonly Direction[] = ['up', 'down', 'left', 'right'];

/** Cells next to `index` (the tiles that can slide into a gap there). */
export function neighbours(index: number, n: number): number[] {
  return DIRECTIONS.map((d) => gapTarget(index, d, n)).filter((i): i is number => i !== null);
}

/** Slides the tile at `index` into the gap. Null when the tile is not next to the gap. */
export function moveTile(board: readonly number[], index: number, n: number): number[] | null {
  if (!Number.isInteger(index) || index < 0 || index >= board.length) return null;
  const gap = board.indexOf(GAP);
  if (!neighbours(gap, n).includes(index)) return null;
  const next = [...board];
  next[gap] = board[index]!;
  next[index] = GAP;
  return next;
}

/**
 * Start position: random legal moves played from the solved board (never a direct shuffle, so
 * it is always solvable). A move never undoes the previous one, and the result is never solved.
 */
export function scramble(n: number, count: number, rng: Rng): number[] {
  let board = solvedBoard(n);
  let previousGap = -1;
  for (let i = 0; i < count || isSolved(board); i++) {
    const gap = board.indexOf(GAP);
    const options = neighbours(gap, n).filter((c) => c !== previousGap);
    board = moveTile(board, rng.pick(options), n)!;
    previousGap = gap;
  }
  return board;
}

export function createInitialState(ctx: {
  players: Player[];
  settings: GameSettings;
  rng: Rng;
}): SlideState {
  if (ctx.players.length < 1) throw new RangeError('Sliding Puzzle needs at least 1 player');
  const ids = ctx.players.map((p) => p.id);
  return {
    order: ids,
    turn: 0,
    phase: 'size',
    size: null,
    start: [],
    board: [],
    moves: Object.fromEntries(ids.map((id) => [id, 0])),
    results: {},
    last: null,
    finished: false,
  };
}

/** Ends the current player's attempt; the next player waits on 'between', or the game ends. */
function endAttempt(state: SlideState, solved: boolean): SlideState {
  const player = state.order[state.turn]!;
  const results = {
    ...state.results,
    [player]: solved ? ('solved' as const) : ('gaveUp' as const),
  };
  const last = { playerId: player, solved, moves: state.moves[player]! };
  if (state.turn === state.order.length - 1) return { ...state, results, last, finished: true };
  return { ...state, results, last, phase: 'between', turn: state.turn + 1 };
}

function applyMove(state: SlideState, board: number[] | null): SlideState {
  if (!board) return state;
  const player = state.order[state.turn]!;
  const next = { ...state, board, moves: { ...state.moves, [player]: state.moves[player]! + 1 } };
  return isSolved(board) ? endAttempt(next, true) : next;
}

export function reducer(state: SlideState, action: SlideAction, ctx: { rng: Rng }): SlideState {
  if (state.finished) return state;
  switch (action.type) {
    case 'chooseSize': {
      if (state.phase !== 'size') return state;
      const size = GRID_SIZES.find((s) => s.id === action.size);
      if (!size) return state;
      const start = scramble(size.n, size.scramble, ctx.rng);
      return { ...state, phase: 'play', size, start, board: start };
    }
    case 'tap': {
      if (state.phase !== 'play' || !state.size) return state;
      return applyMove(state, moveTile(state.board, action.index, state.size.n));
    }
    case 'slide': {
      if (state.phase !== 'play' || !state.size) return state;
      if (!DIRECTIONS.includes(action.dir)) return state;
      const target = gapTarget(state.board.indexOf(GAP), action.dir, state.size.n);
      return target === null
        ? state
        : applyMove(state, moveTile(state.board, target, state.size.n));
    }
    case 'giveUp':
      return state.phase === 'play' ? endAttempt(state, false) : state;
    case 'begin':
      return state.phase === 'between'
        ? { ...state, phase: 'play', board: state.start, last: null }
        : state;
    default:
      return assertNever(action);
  }
}

function assertNever(x: never): never {
  throw new Error(`Unhandled value ${JSON.stringify(x)}`);
}

export const selectCurrentPlayerId = (s: SlideState): string | null =>
  s.finished ? null : s.order[s.turn]!;

export const selectScores = (s: SlideState): Record<string, number> =>
  Object.fromEntries(
    s.order.map((id) => [id, s.results[id] === 'solved' && s.size ? s.size.points : 0]),
  );

export function selectResult(s: SlideState): GameOutcome | null {
  if (!s.finished) return null;
  const solvers = s.order.filter((id) => s.results[id] === 'solved');
  const fewest = Math.min(...solvers.map((id) => s.moves[id]!));
  return {
    winnerIds: s.order.length === 1 ? [] : solvers.filter((id) => s.moves[id] === fewest),
    scores: selectScores(s),
    metricLabel: 'Moves',
    // Only solvers have a move count: a give-up is "not measured", so it never becomes a best.
    metrics: Object.fromEntries(solvers.map((id) => [id, s.moves[id]!])),
    lowerIsBetter: true,
    ...(s.size ? { variant: s.size.id } : {}),
  };
}
