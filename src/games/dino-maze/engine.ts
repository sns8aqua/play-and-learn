import { createRng } from '@/core/rng';
import type { GameOutcome, GameSettings, Player, Rng } from '@/core/types';

/**
 * Rules: guide the dino through a maze to its egg. Three mazes, each a little bigger. Walking
 * into a wall just bumps (no penalty). Every maze is generated from the seed and is always
 * solvable (a "perfect" maze: exactly one path between any two cells). Solo only.
 */
export const LEVELS = [
  { cols: 4, rows: 4 },
  { cols: 5, rows: 5 },
  { cols: 6, rows: 6 },
] as const;

export type Dir = 'N' | 'E' | 'S' | 'W';
export const DIRS: readonly Dir[] = ['N', 'E', 'S', 'W'];
export const DELTA: Record<Dir, { dx: number; dy: number }> = {
  N: { dx: 0, dy: -1 },
  E: { dx: 1, dy: 0 },
  S: { dx: 0, dy: 1 },
  W: { dx: -1, dy: 0 },
};
const OPPOSITE: Record<Dir, Dir> = { N: 'S', E: 'W', S: 'N', W: 'E' };

export interface Maze {
  cols: number;
  rows: number;
  /** open[y][x] lists the directions you can walk from that cell. */
  open: Dir[][][];
}

export interface Pos {
  x: number;
  y: number;
}

/** Recursive backtracker: carves a perfect maze. Pure given the rng. */
export function generateMaze(cols: number, rows: number, rng: Rng): Maze {
  const open: Dir[][][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => []),
  );
  const seen = Array.from({ length: rows }, () => Array<boolean>(cols).fill(false));
  const stack: Pos[] = [{ x: 0, y: 0 }];
  seen[0]![0] = true;
  while (stack.length > 0) {
    const cur = stack[stack.length - 1]!;
    const options = rng.shuffle(DIRS).filter((d) => {
      const nx = cur.x + DELTA[d].dx;
      const ny = cur.y + DELTA[d].dy;
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !seen[ny]![nx];
    });
    const d = options[0];
    if (!d) {
      stack.pop();
      continue;
    }
    const next = { x: cur.x + DELTA[d].dx, y: cur.y + DELTA[d].dy };
    open[cur.y]![cur.x]!.push(d);
    open[next.y]![next.x]!.push(OPPOSITE[d]);
    seen[next.y]![next.x] = true;
    stack.push(next);
  }
  return { cols, rows, open };
}

export const canMove = (maze: Maze, pos: Pos, dir: Dir): boolean =>
  maze.open[pos.y]![pos.x]!.includes(dir);

const mix = (seed: number, level: number) => (seed ^ Math.imul(level + 1, 0x9e3779b1)) >>> 0;
const mazeFor = (seed: number, level: number): Maze =>
  generateMaze(LEVELS[level]!.cols, LEVELS[level]!.rows, createRng(mix(seed, level)));

export interface MazeState {
  playerId: string;
  seed: number;
  level: number;
  maze: Maze;
  pos: Pos;
  /** Steps taken in total. */
  steps: number;
  last: { kind: 'step' | 'bump' | 'egg'; n: number } | null;
  finished: boolean;
}

export type MazeAction = { type: 'move'; dir: Dir };

export function createInitialState(ctx: {
  players: Player[];
  settings: GameSettings;
  rng: Rng;
}): MazeState {
  if (ctx.players.length !== 1) throw new RangeError('Dino Maze is a one-player game');
  const seed = ctx.rng.int(2 ** 31);
  return {
    playerId: ctx.players[0]!.id,
    seed,
    level: 0,
    maze: mazeFor(seed, 0),
    pos: { x: 0, y: 0 },
    steps: 0,
    last: null,
    finished: false,
  };
}

export const goalOf = (maze: Maze): Pos => ({ x: maze.cols - 1, y: maze.rows - 1 });

export function reducer(state: MazeState, action: MazeAction): MazeState {
  if (state.finished || action.type !== 'move') return state;
  const n = (state.last?.n ?? 0) + 1;
  if (!canMove(state.maze, state.pos, action.dir)) return { ...state, last: { kind: 'bump', n } };
  const pos = {
    x: state.pos.x + DELTA[action.dir].dx,
    y: state.pos.y + DELTA[action.dir].dy,
  };
  const steps = state.steps + 1;
  const goal = goalOf(state.maze);
  if (pos.x !== goal.x || pos.y !== goal.y)
    return { ...state, pos, steps, last: { kind: 'step', n } };
  const level = state.level + 1;
  if (level >= LEVELS.length) {
    return { ...state, pos, steps, level, last: { kind: 'egg', n }, finished: true };
  }
  return {
    ...state,
    level,
    maze: mazeFor(state.seed, level),
    pos: { x: 0, y: 0 },
    steps,
    last: { kind: 'egg', n },
  };
}

export const selectCurrentPlayerId = (s: MazeState): string | null =>
  s.finished ? null : s.playerId;
export const selectScores = (s: MazeState): Record<string, number> => ({ [s.playerId]: s.level });
export const selectResult = (s: MazeState): GameOutcome | null =>
  s.finished ? { winnerIds: [], scores: { [s.playerId]: LEVELS.length } } : null;
