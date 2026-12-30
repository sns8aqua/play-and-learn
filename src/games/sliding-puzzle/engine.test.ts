import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/rng';
import type { GameSettings, Player } from '@/core/types';
import { GRID_SIZES } from './data/grids';
import {
  GAP,
  createInitialState,
  gapTarget,
  isSolved,
  moveTile,
  neighbours,
  reducer,
  scramble,
  selectCurrentPlayerId,
  selectResult,
  selectScores,
  solvedBoard,
  type SlideAction,
  type SlideState,
} from './engine';
import { isSolvable, solve } from './testSolver';

const player = (id: string): Player => ({
  id,
  name: id,
  avatar: 'x',
  colour: 'red',
  ageGroup: '7-9',
  score: 0,
});
const settings: GameSettings = { difficultyMode: 'individual', sharedDifficulty: 'easy' };

function setup(ids: string[], seed = 1, size = '3x3') {
  const rng = createRng(seed);
  let state = createInitialState({ players: ids.map(player), settings, rng });
  state = reducer(state, { type: 'chooseSize', size }, { rng });
  const act = (a: SlideAction) => (state = reducer(state, a, { rng }));
  return { rng, act, get: () => state };
}

/** Plays the solver's gap moves for the current player. */
function solveNow(act: (a: SlideAction) => SlideState, s: SlideState) {
  const path = solve(s.board, s.size!.n, { weight: s.size!.n === 3 ? 1 : 3 })!;
  for (const dir of path) act({ type: 'slide', dir });
  return path.length;
}

describe('board helpers', () => {
  it('builds the solved board with the gap last', () => {
    expect(solvedBoard(3)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, GAP]);
    expect(isSolved(solvedBoard(4))).toBe(true);
    expect(isSolved([1, 2, 3, 4, 5, 6, 7, GAP, 8])).toBe(false);
  });

  it('moves the gap within the edges only', () => {
    expect(gapTarget(8, 'up', 3)).toBe(5);
    expect(gapTarget(8, 'left', 3)).toBe(7);
    expect(gapTarget(8, 'down', 3)).toBeNull();
    expect(gapTarget(8, 'right', 3)).toBeNull();
    expect(gapTarget(3, 'left', 3)).toBeNull(); // no wrap to the row above
    expect(gapTarget(2, 'right', 3)).toBeNull(); // no wrap to the next row
  });

  it('slides only tiles next to the gap', () => {
    const b = solvedBoard(3);
    expect(moveTile(b, 7, 3)).toEqual([1, 2, 3, 4, 5, 6, 7, GAP, 8]);
    expect(moveTile(b, 5, 3)).toEqual([1, 2, 3, 4, 5, GAP, 7, 8, 6]);
    expect(moveTile(b, 0, 3)).toBeNull(); // far away
    expect(moveTile(b, 4, 3)).toBeNull(); // diagonal
    expect(moveTile(b, 8, 3)).toBeNull(); // the gap itself
    expect(moveTile(b, -1, 3)).toBeNull();
    expect(moveTile(b, 1.5, 3)).toBeNull();
  });
});

describe('start position (solvability)', () => {
  it('every 3x3 start over many seeds is solvable by parity and by an optimal solver', () => {
    for (let seed = 1; seed <= 150; seed++) {
      const board = scramble(3, GRID_SIZES[0]!.scramble, createRng(seed));
      expect(isSolved(board), `seed ${seed}`).toBe(false);
      expect(isSolvable(board, 3), `seed ${seed}`).toBe(true);
      const path = solve(board, 3);
      expect(path, `seed ${seed}`).not.toBeNull();
      expect(path!.length).toBeLessThanOrEqual(31); // God's number for the 8-puzzle
    }
  });

  it('every 4x4 start over many seeds is solvable by parity and by a solver', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const board = scramble(4, GRID_SIZES[1]!.scramble, createRng(seed));
      expect(isSolved(board), `seed ${seed}`).toBe(false);
      expect(isSolvable(board, 4), `seed ${seed}`).toBe(true);
      expect(solve(board, 4, { weight: 3 }), `seed ${seed}`).not.toBeNull();
    }
  });

  it('parity holds for many more seeds, and the check rejects a swapped pair', () => {
    for (let seed = 1; seed <= 1000; seed++) {
      for (const size of GRID_SIZES) {
        expect(isSolvable(scramble(size.n, size.scramble, createRng(seed)), size.n)).toBe(true);
      }
    }
    // The famous unsolvable 14-15 swap, and a 3x3 with two tiles swapped.
    const fifteen = solvedBoard(4);
    [fifteen[13], fifteen[14]] = [fifteen[14]!, fifteen[13]!];
    expect(isSolvable(fifteen, 4)).toBe(false);
    expect(isSolvable([2, 1, 3, 4, 5, 6, 7, 8, GAP], 3)).toBe(false);
  });

  it('keeps every tile exactly once', () => {
    const board = scramble(4, 80, createRng(9));
    expect([...board].sort((a, b) => a - b)).toEqual([...Array(16).keys()]);
  });

  it('is deterministic per seed and varies across seeds', () => {
    expect(scramble(4, 80, createRng(5))).toEqual(scramble(4, 80, createRng(5)));
    expect(scramble(4, 80, createRng(5))).not.toEqual(scramble(4, 80, createRng(6)));
  });
});

describe('game flow', () => {
  it('starts on the size step and picks a grid for everyone', () => {
    const rng = createRng(1);
    const s0 = createInitialState({ players: [player('a')], settings, rng });
    expect(s0.phase).toBe('size');
    expect(reducer(s0, { type: 'chooseSize', size: '9x9' }, { rng })).toBe(s0);
    expect(reducer(s0, { type: 'tap', index: 0 }, { rng })).toBe(s0);
    const s1 = reducer(s0, { type: 'chooseSize', size: '4x4' }, { rng });
    expect(s1.phase).toBe('play');
    expect(s1.board).toHaveLength(16);
    expect(s1.board).toEqual(s1.start);
    expect(reducer(s1, { type: 'chooseSize', size: '3x3' }, { rng })).toBe(s1);
  });

  it('counts legal moves only; illegal taps and edge slides change nothing', () => {
    const g = setup(['a']);
    const gap = g.get().board.indexOf(GAP);
    const far = g.get().board.findIndex((_, i) => i !== gap && !neighbours(gap, 3).includes(i));
    const before = g.get();
    g.act({ type: 'tap', index: far });
    g.act({ type: 'tap', index: gap });
    g.act({ type: 'slide', dir: 'sideways' as never });
    expect(g.get()).toBe(before);
    const dirs = (['up', 'down', 'left', 'right'] as const).filter(
      (d) => gapTarget(gap, d, 3) === null,
    );
    for (const dir of dirs) g.act({ type: 'slide', dir });
    expect(g.get()).toBe(before);
    const target = gapTarget(gap, gap >= 3 ? 'up' : 'down', 3)!;
    g.act({ type: 'tap', index: target });
    expect(g.get().board[gap]).toBe(before.board[target]);
    expect(g.get().moves.a).toBe(1);
  });

  it('solo: solving ends the game with no winner, the move count and the grid variant', () => {
    const g = setup(['a'], 3, '4x4');
    const n = solveNow(g.act, g.get());
    const s = g.get();
    expect(s.finished).toBe(true);
    expect(selectCurrentPlayerId(s)).toBeNull();
    expect(selectResult(s)).toEqual({
      winnerIds: [],
      scores: { a: 20 },
      metricLabel: 'Moves',
      metrics: { a: n },
      lowerIsBetter: true,
      variant: '4x4',
    });
    // Moves after the end are ignored.
    expect(reducer(s, { type: 'slide', dir: 'up' }, { rng: g.rng })).toBe(s);
  });

  it('every player solves the same start in turn; fewest moves wins', () => {
    const g = setup(['a', 'b', 'c'], 7);
    const start = g.get().start;
    // a solves optimally.
    const best = solveNow(g.act, g.get());
    expect(g.get().phase).toBe('between');
    expect(g.get().last).toEqual({ playerId: 'a', solved: true, moves: best });
    expect(selectCurrentPlayerId(g.get())).toBe('b');
    expect(reducer(g.get(), { type: 'tap', index: 0 }, { rng: g.rng })).toBe(g.get()); // must begin
    g.act({ type: 'begin' });
    expect(g.get().board).toEqual(start);
    // b wastes two moves first, then solves.
    const gap = g.get().board.indexOf(GAP);
    const there = gapTarget(gap, gap >= 3 ? 'up' : 'down', 3)!;
    g.act({ type: 'tap', index: there });
    g.act({ type: 'tap', index: gap });
    solveNow(g.act, g.get());
    g.act({ type: 'begin' });
    // c gives up.
    g.act({ type: 'giveUp' });
    const r = selectResult(g.get())!;
    expect(r.winnerIds).toEqual(['a']);
    expect(r.metrics).toEqual({ a: best, b: best + 2 }); // no metric for a give-up
    expect(r.scores).toEqual({ a: 10, b: 10, c: 0 });
  });

  it('equal fewest moves share the win; nobody solving is a draw', () => {
    const tie = setup(['a', 'b'], 11);
    solveNow(tie.act, tie.get());
    tie.act({ type: 'begin' });
    solveNow(tie.act, tie.get());
    expect(selectResult(tie.get())!.winnerIds).toEqual(['a', 'b']);

    const none = setup(['a', 'b'], 11);
    none.act({ type: 'giveUp' });
    expect(none.get().last).toMatchObject({ playerId: 'a', solved: false });
    none.act({ type: 'begin' });
    none.act({ type: 'giveUp' });
    const r = selectResult(none.get())!;
    expect(r.winnerIds).toEqual([]);
    expect(r.metrics).toEqual({});
    expect(selectScores(none.get())).toEqual({ a: 0, b: 0 });
  });

  it('give up and begin are ignored in the wrong phase', () => {
    const rng = createRng(1);
    const s0 = createInitialState({ players: [player('a'), player('b')], settings, rng });
    expect(reducer(s0, { type: 'giveUp' }, { rng })).toBe(s0);
    const s1 = reducer(s0, { type: 'chooseSize', size: '3x3' }, { rng });
    expect(reducer(s1, { type: 'begin' }, { rng })).toBe(s1);
  });

  it('is deterministic: same seed and actions give the same game', () => {
    const run = () => {
      const g = setup(['a', 'b'], 42, '4x4');
      g.act({ type: 'slide', dir: 'up' });
      g.act({ type: 'slide', dir: 'left' });
      return g.get();
    };
    expect(run()).toEqual(run());
  });

  it('needs at least one player', () => {
    expect(() => createInitialState({ players: [], settings, rng: createRng(1) })).toThrow();
  });
});
