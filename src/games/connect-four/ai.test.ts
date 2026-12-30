import { describe, expect, it } from 'vitest';
import { createBotPlayer } from '@/core/players';
import { createRng } from '@/core/rng';
import type { Difficulty, Player, Rng } from '@/core/types';
import { C4_DEPTH, CENTRE_FIRST, c4Game, selectBotAction, toPosition } from './ai';
import {
  COLUMNS,
  createInitialState,
  isColumnFull,
  reducer,
  selectCurrentPlayerId,
  type C4State,
} from './engine';

const human: Player = { id: 'h', name: 'H', avatar: 'x', colour: 'red', ageGroup: '13+', score: 0 };
const bot = (level: Difficulty): Player => createBotPlayer(level, ['red']);
const settings = { difficultyMode: 'individual', sharedDifficulty: 'easy' } as const;
const LEVELS = ['easy', 'medium', 'hard'] as const;

/** Plays `columns` from a fresh round where the computer moves first (or second). */
function after(columns: number[], botFirst = true): C4State {
  const s = createInitialState({
    players: botFirst ? [bot('hard'), human] : [human, bot('hard')],
    settings,
    rng: createRng(1),
  });
  return columns.reduce((st, column) => reducer(st, { type: 'drop', column }), s);
}

/** The computer at `level` against a random human, one round. */
function playRound(level: Difficulty, rng: Rng, botFirst: boolean): string | null {
  const b = bot(level);
  let s = createInitialState({ players: botFirst ? [b, human] : [human, b], settings, rng });
  while (!s.roundResult) {
    if (selectCurrentPlayerId(s) === b.id) {
      const a = selectBotAction(s, { player: b, rng });
      expect(a?.type).toBe('drop');
      expect(isColumnFull(s.board, (a as { column: number }).column)).toBe(false);
      s = reducer(s, a!);
    } else {
      const free = Array.from({ length: COLUMNS }, (_, c) => c).filter(
        (c) => !isColumnFull(s.board, c),
      );
      s = reducer(s, { type: 'drop', column: rng.pick(free) });
    }
  }
  return s.roundResult.winnerId;
}

describe('Connect Four computer opponent', () => {
  it('searches deeper on each level and orders moves centre-first', () => {
    expect(C4_DEPTH.easy).toBeLessThan(C4_DEPTH.medium);
    expect(C4_DEPTH.medium).toBeLessThan(C4_DEPTH.hard);
    expect(CENTRE_FIRST[0]).toBe(3);
    expect(c4Game.moves(toPosition(after([])))).toEqual([3, 2, 4, 1, 5, 0, 6]);
    // A full column is never offered.
    expect(c4Game.moves(toPosition(after([0, 0, 0, 0, 0, 0])))).not.toContain(0);
  });

  it('never makes an illegal move at any level', () => {
    for (const level of LEVELS)
      for (let seed = 0; seed < (level === 'hard' ? 2 : 4); seed++)
        playRound(level, createRng(seed), seed % 2 === 0);
  });

  it('always takes a winning move (medium and hard)', () => {
    // Computer has three on the bottom row (columns 1-3); the human stacks on column 6.
    const s = after([1, 6, 2, 6, 3, 5]);
    for (const level of ['medium', 'hard'] as const)
      for (let seed = 0; seed < 8; seed++) {
        const a = selectBotAction(s, { player: bot(level), rng: createRng(seed) });
        expect([0, 4]).toContain((a as { column: number }).column);
      }
  });

  it('always takes a vertical win', () => {
    const s = after([5, 0, 5, 1, 5, 6]);
    for (const level of ['medium', 'hard'] as const)
      expect(selectBotAction(s, { player: bot(level), rng: createRng(2) })).toEqual({
        type: 'drop',
        column: 5,
      });
  });

  it('always blocks a loss (medium and hard)', () => {
    // Human (moving first) has three in column 2; the computer must cover it.
    const s = after([2, 6, 2, 0, 2], false);
    expect(selectCurrentPlayerId(s)).toBe('computer');
    for (const level of ['medium', 'hard'] as const)
      for (let seed = 0; seed < 8; seed++)
        expect(selectBotAction(s, { player: bot(level), rng: createRng(seed) })).toEqual({
          type: 'drop',
          column: 2,
        });
  });

  it('blocks an open three on the bottom row before it becomes unstoppable (hard)', () => {
    // Human has columns 2 and 3; after 4 it would threaten both ends.
    const s = after([2, 6, 3], false);
    const a = selectBotAction(s, { player: bot('hard'), rng: createRng(5) }) as { column: number };
    expect([1, 4]).toContain(a.column);
  });

  it('hard beats a random player', () => {
    for (let seed = 0; seed < 2; seed++) {
      expect(playRound('hard', createRng(seed), true)).toBe('computer');
      expect(playRound('hard', createRng(seed + 10), false)).toBe('computer');
    }
  });

  it('is deterministic per seed', () => {
    const moves = (seed: number) => {
      const rng = createRng(seed);
      return Array.from({ length: 6 }, () =>
        selectBotAction(after([3]), { player: bot('easy'), rng }),
      );
    };
    expect(moves(4)).toEqual(moves(4));
  });

  it('does nothing when it is not its turn or the round is over', () => {
    const notMine = after([3], true); // human to move
    expect(selectBotAction(notMine, { player: bot('hard'), rng: createRng(1) })).toBeNull();
    const won = after([0, 6, 1, 6, 2, 6, 3]);
    expect(won.roundResult?.winnerId).toBe('computer');
    expect(selectBotAction(won, { player: bot('hard'), rng: createRng(1) })).toBeNull();
  });

  it('the estimate stays strictly between -1 and 1', () => {
    const e = c4Game.evaluate!;
    for (const cols of [[], [3, 3, 3, 2, 4], [0, 1, 2, 4, 5, 6, 0, 1, 2]]) {
      const v = e(toPosition(after(cols)));
      expect(v).toBeGreaterThan(-1);
      expect(v).toBeLessThan(1);
    }
  });
});
