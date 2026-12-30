import { describe, expect, it } from 'vitest';
import { createRng } from '../rng';
import type { Difficulty, Rng } from '../types';
import { BOT_RANDOMNESS, botLevel, chooseMove, scoreMoves, type TwoPlayerGame } from './index';

// A tiny Tic-Tac-Toe written only for these tests (core may not import games).
type Cell = 'X' | 'O' | null;
interface T {
  cells: Cell[];
  toMove: 'X' | 'O';
}
const LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];
const winner = (c: Cell[]): Cell =>
  LINES.map(([a, b, d]) => (c[a!] && c[a!] === c[b!] && c[a!] === c[d!] ? c[a!] : null)).find(
    Boolean,
  ) ?? null;
const ttt: TwoPlayerGame<T, number> = {
  moves: (s) => (winner(s.cells) ? [] : s.cells.flatMap((c, i) => (c ? [] : [i]))),
  play: (s, m) => ({
    cells: s.cells.map((c, i) => (i === m ? s.toMove : c)),
    toMove: s.toMove === 'X' ? 'O' : 'X',
  }),
  result: (s) => {
    const w = winner(s.cells);
    if (w) return w === s.toMove ? 1 : -1;
    return s.cells.every(Boolean) ? 0 : null;
  },
};
const board = (rows: string, toMove: 'X' | 'O'): T => ({
  cells: [...rows.replace(/\s/g, '')].map((ch) => (ch === '.' ? null : (ch as 'X' | 'O'))),
  toMove,
});
const EMPTY = board('... ... ...', 'X');

function playOut(depthX: number, depthO: number, rng: Rng, randX = 0, randO = 0): Cell | 'draw' {
  let s = EMPTY;
  while (ttt.result(s) === null) {
    const x = s.toMove === 'X';
    const m = chooseMove(ttt, s, {
      depth: x ? depthX : depthO,
      rng,
      randomness: x ? randX : randO,
    });
    expect(m).not.toBeNull();
    expect(ttt.moves(s)).toContain(m);
    s = ttt.play(s, m!);
  }
  return winner(s.cells) ?? 'draw';
}

describe('computer opponent search', () => {
  it('takes an immediate win', () => {
    // X X .   O O .   . . .
    const s = board('XX. OO. ...', 'X');
    for (let seed = 0; seed < 20; seed++)
      expect(chooseMove(ttt, s, { depth: 2, rng: createRng(seed) })).toBe(2);
  });

  it('blocks an immediate loss', () => {
    const s = board('OO. X.. ..X', 'X');
    for (let seed = 0; seed < 20; seed++)
      expect(chooseMove(ttt, s, { depth: 2, rng: createRng(seed) })).toBe(2);
  });

  it('prefers the quicker win when several moves win', () => {
    const scored = scoreMoves(ttt, board('XX. OO. X..', 'X'), 9);
    const best = scored.reduce((a, b) => (b.score > a.score ? b : a));
    expect([2, 3]).toContain(best.move); // both win at once; anything else is slower
    expect(best.score).toBeGreaterThan(scored.find((m) => m.move === 5)!.score);
  });

  it('never makes an illegal move at any level, with random play mixed in', () => {
    for (let seed = 0; seed < 40; seed++) {
      const rng = createRng(seed);
      playOut(1 + (seed % 9), 1 + ((seed * 7) % 9), rng, 0.5, 0.3);
    }
  });

  it('full search never loses: perfect against perfect is always a draw', () => {
    for (let seed = 0; seed < 5; seed++) expect(playOut(9, 9, createRng(seed))).toBe('draw');
  });

  // 15 random opponents per side: each full search from an empty board is costly, and 40 per
  // side ran close to Vitest's 5 s limit on a busy machine.
  it('full search never loses against a random player', () => {
    for (let seed = 0; seed < 15; seed++) {
      expect(playOut(9, 9, createRng(seed), 0, 1)).not.toBe('O');
      expect(playOut(9, 9, createRng(seed + 100), 1, 0)).not.toBe('X');
    }
  });

  it('is deterministic per seed', () => {
    const run = (seed: number) => {
      const rng = createRng(seed);
      const moves: number[] = [];
      let s = EMPTY;
      while (ttt.result(s) === null) {
        const m = chooseMove(ttt, s, { depth: 3, rng, randomness: 0.4 })!;
        moves.push(m);
        s = ttt.play(s, m);
      }
      return moves;
    };
    expect(run(11)).toEqual(run(11));
    const distinct = new Set(Array.from({ length: 10 }, (_, i) => run(i).join(',')));
    expect(distinct.size).toBeGreaterThan(1);
  });

  it('returns null when the game is over or there is no move', () => {
    expect(chooseMove(ttt, board('XXX OO. ...', 'O'), { depth: 9, rng: createRng(1) })).toBeNull();
    expect(chooseMove(ttt, board('XOX XOO OXX', 'O'), { depth: 9, rng: createRng(1) })).toBeNull();
  });

  it('uses the estimate when the search stops early', () => {
    // A one-pile counting game with no end in reach: the estimate alone picks the move.
    const counting: TwoPlayerGame<number, number> = {
      moves: () => [1, 2, 3],
      play: (s, m) => s + m,
      result: () => null,
      evaluate: (s) => (s % 2 === 0 ? -0.5 : 0.5), // odd totals look good for the side to move
    };
    for (let seed = 0; seed < 10; seed++)
      expect([1, 3]).not.toContain(chooseMove(counting, 0, { depth: 1, rng: createRng(seed) }));
  });

  it('easy plays randomly some of the time; medium and hard never on purpose', () => {
    expect(BOT_RANDOMNESS.medium).toBe(0);
    expect(BOT_RANDOMNESS.hard).toBe(0);
    expect(BOT_RANDOMNESS.easy).toBeGreaterThan(0);
    const s = board('XX. OO. ...', 'X');
    const picks = Array.from({ length: 60 }, (_, seed) =>
      chooseMove(ttt, s, { depth: 9, rng: createRng(seed), randomness: BOT_RANDOMNESS.easy }),
    );
    expect(picks.filter((m) => m === 2).length).toBeGreaterThan(30);
    expect(picks.some((m) => m !== 2)).toBe(true);
  });

  it('botLevel defaults to medium', () => {
    expect(botLevel({})).toBe('medium');
    expect(botLevel({ difficulty: 'hard' as Difficulty })).toBe('hard');
  });
});
