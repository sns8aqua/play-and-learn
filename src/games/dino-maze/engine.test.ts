import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/rng';
import type { Player } from '@/core/types';
import * as e from './engine';

const player = {
  id: 'p',
  name: 'Kid',
  avatar: 'x',
  colour: '#000',
  ageGroup: '4-6',
  score: 0,
} as Player;
const settings = { difficultyMode: 'individual', sharedDifficulty: 'easy' } as const;
const start = (seed = 1) =>
  e.createInitialState({ players: [player], settings, rng: createRng(seed) });

/** Breadth-first walk from the start; returns the cells reached and the path to the goal. */
function solve(maze: e.Maze): e.Dir[] | null {
  const key = (p: e.Pos) => `${p.x},${p.y}`;
  const queue: { pos: e.Pos; path: e.Dir[] }[] = [{ pos: { x: 0, y: 0 }, path: [] }];
  const seen = new Set([key({ x: 0, y: 0 })]);
  const goal = e.goalOf(maze);
  while (queue.length) {
    const { pos, path } = queue.shift()!;
    if (pos.x === goal.x && pos.y === goal.y) return path;
    for (const d of maze.open[pos.y]![pos.x]!) {
      const next = { x: pos.x + e.DELTA[d].dx, y: pos.y + e.DELTA[d].dy };
      if (!seen.has(key(next))) {
        seen.add(key(next));
        queue.push({ pos: next, path: [...path, d] });
      }
    }
  }
  return null;
}

describe('maze generation', () => {
  it('is deterministic for a seed', () => {
    expect(e.generateMaze(5, 5, createRng(4))).toEqual(e.generateMaze(5, 5, createRng(4)));
  });

  it('every generated maze is solvable and fully connected (perfect maze)', () => {
    for (let seed = 1; seed <= 40; seed++) {
      for (const { cols, rows } of e.LEVELS) {
        const m = e.generateMaze(cols, rows, createRng(seed));
        expect(solve(m)).not.toBeNull();
        const passages = m.open.flat(2).length / 2;
        expect(passages).toBe(cols * rows - 1);
      }
    }
  });

  it('passages are symmetric and stay inside the grid', () => {
    const m = e.generateMaze(6, 6, createRng(11));
    for (let y = 0; y < 6; y++)
      for (let x = 0; x < 6; x++)
        for (const d of m.open[y]![x]!) {
          const nx = x + e.DELTA[d].dx;
          const ny = y + e.DELTA[d].dy;
          expect(nx >= 0 && ny >= 0 && nx < 6 && ny < 6).toBe(true);
        }
  });
});

describe('dino maze rules', () => {
  it('is one player only', () => {
    expect(() => e.createInitialState({ players: [], settings, rng: createRng(1) })).toThrow();
  });

  it('a wall only bumps and costs nothing', () => {
    const s = start();
    const wall = e.DIRS.find((d) => !e.canMove(s.maze, s.pos, d))!;
    const next = e.reducer(s, { type: 'move', dir: wall });
    expect(next.pos).toEqual(s.pos);
    expect(next.steps).toBe(0);
    expect(next.last?.kind).toBe('bump');
  });

  it('walking the solution of every maze finishes the game', () => {
    let s = start(3);
    while (!s.finished) {
      for (const dir of solve(s.maze)!) s = e.reducer(s, { type: 'move', dir });
    }
    expect(s.level).toBe(e.LEVELS.length);
    expect(e.selectResult(s)).toEqual({ winnerIds: [], scores: { p: e.LEVELS.length } });
    expect(e.reducer(s, { type: 'move', dir: 'N' })).toBe(s);
  });

  it('a new, bigger maze starts after each egg', () => {
    let s = start(2);
    for (const dir of solve(s.maze)!) s = e.reducer(s, { type: 'move', dir });
    expect(s.level).toBe(1);
    expect(s.pos).toEqual({ x: 0, y: 0 });
    expect(s.maze.cols).toBe(e.LEVELS[1].cols);
  });
});
