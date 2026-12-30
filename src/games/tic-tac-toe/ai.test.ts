import { describe, expect, it } from 'vitest';
import { createBotPlayer } from '@/core/players';
import { createRng } from '@/core/rng';
import type { Difficulty, Player, Rng } from '@/core/types';
import { selectBotAction, TTT_DEPTH } from './ai';
import {
  createInitialState,
  findWinner,
  reducer,
  selectCurrentPlayerId,
  type TttState,
} from './engine';

const human: Player = { id: 'h', name: 'H', avatar: 'x', colour: 'red', ageGroup: '13+', score: 0 };
const bot = (level: Difficulty): Player => createBotPlayer(level, ['red']);
const settings = { difficultyMode: 'individual', sharedDifficulty: 'easy' } as const;

/** A position from a 3x3 picture: H = human, C = computer, . = empty. Computer to move. */
function position(rows: string, botFirst = true): TttState {
  const s = createInitialState({
    players: botFirst ? [bot('hard'), human] : [human, bot('hard')],
    settings,
    rng: createRng(1),
  });
  const board = [...rows.replace(/\s/g, '')].map((ch) =>
    ch === 'H' ? 'h' : ch === 'C' ? 'computer' : null,
  );
  return { ...s, board, turn: botFirst ? 0 : 1 };
}

/** Plays a whole round between the computer (at `level`) and a random human. */
function playRound(level: Difficulty, rng: Rng, botFirst: boolean): string | null {
  const b = bot(level);
  let s = createInitialState({ players: botFirst ? [b, human] : [human, b], settings, rng });
  while (!s.roundResult) {
    const id = selectCurrentPlayerId(s)!;
    if (id === b.id) {
      const a = selectBotAction(s, { player: b, rng });
      expect(a).not.toBeNull();
      expect(s.board[(a as { cell: number }).cell]).toBeNull();
      s = reducer(s, a!);
    } else {
      const free = s.board.flatMap((c, i) => (c ? [] : [i]));
      s = reducer(s, { type: 'place', cell: rng.pick(free) });
    }
  }
  return s.roundResult.winnerId;
}

describe('Tic-Tac-Toe computer opponent', () => {
  it('searches the whole game on hard and less on medium', () => {
    expect(TTT_DEPTH.hard).toBe(9);
    expect(TTT_DEPTH.medium).toBeLessThan(TTT_DEPTH.hard);
  });

  it('never makes an illegal move at any level', () => {
    for (const level of ['easy', 'medium', 'hard'] as const)
      for (let seed = 0; seed < 15; seed++) playRound(level, createRng(seed), seed % 2 === 0);
  });

  it('always takes a winning move (medium and hard)', () => {
    for (const level of ['medium', 'hard'] as const)
      for (let seed = 0; seed < 20; seed++) {
        const a = selectBotAction(position('CC. HH. H..'), {
          player: bot(level),
          rng: createRng(seed),
        });
        expect(a).toEqual({ type: 'place', cell: 2 });
      }
  });

  it('always blocks a loss (medium and hard)', () => {
    for (const level of ['medium', 'hard'] as const)
      for (let seed = 0; seed < 20; seed++) {
        const a = selectBotAction(position('HH. C.. ...'), {
          player: bot(level),
          rng: createRng(seed),
        });
        expect(a).toEqual({ type: 'place', cell: 2 });
      }
  });

  it('hard never loses to a random player, moving first or second', () => {
    for (let seed = 0; seed < 30; seed++) {
      expect(playRound('hard', createRng(seed), true)).not.toBe('h');
      expect(playRound('hard', createRng(seed + 50), false)).not.toBe('h');
    }
  });

  it('easy can be beaten: a random player wins some rounds', () => {
    const results = Array.from({ length: 60 }, (_, seed) =>
      playRound('easy', createRng(seed), seed % 2 === 0),
    );
    expect(results).toContain('h');
  });

  it('is deterministic per seed', () => {
    const moves = (seed: number) => {
      const rng = createRng(seed);
      const s = position('... ... ...');
      return Array.from({ length: 5 }, () => selectBotAction(s, { player: bot('easy'), rng }));
    };
    expect(moves(7)).toEqual(moves(7));
  });

  it('does nothing when it is not its turn or the round is over', () => {
    const notMine = { ...position('... ... ...'), turn: 1 as const };
    expect(selectBotAction(notMine, { player: bot('hard'), rng: createRng(1) })).toBeNull();
    let s = position('CC. HH. ...');
    s = reducer(s, { type: 'place', cell: 2 });
    expect(findWinner(s.board)?.winnerId).toBe('computer');
    expect(selectCurrentPlayerId(s)).toBeNull(); // nobody is on turn while the result shows
    expect(selectBotAction(s, { player: bot('hard'), rng: createRng(1) })).toBeNull();
  });
});
