import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/rng';
import type { Player } from '@/core/types';
import {
  WIN_LINES,
  createInitialState,
  reducer,
  selectCurrentPlayerId,
  selectResult,
  selectScores,
  type TttAction,
  type TttState,
} from './engine';

const p = (id: string): Player => ({
  id,
  name: id,
  avatar: 'x',
  colour: 'red',
  ageGroup: '13+',
  score: 0,
});
const settings = { difficultyMode: 'individual', sharedDifficulty: 'easy' } as const;
const fresh = () => createInitialState({ players: [p('a'), p('b')], settings, rng: createRng(1) });
const run = (s: TttState, ...cells: number[]) =>
  cells.reduce((st, cell) => reducer(st, { type: 'place', cell } as TttAction), s);
const next = (s: TttState) => reducer(s, { type: 'nextRound' });

/** Player a wins a round by taking `line`, b plays three harmless cells. */
function aWins(s: TttState, line: readonly number[]): TttState {
  const filler = [0, 1, 2, 3, 4, 5, 6, 7, 8].filter((c) => !line.includes(c));
  return run(s, line[0]!, filler[0]!, line[1]!, filler[1]!, line[2]!);
}

describe('Tic-Tac-Toe engine', () => {
  it('requires exactly two players', () => {
    expect(() => createInitialState({ players: [p('a')], settings, rng: createRng(1) })).toThrow();
    expect(() =>
      createInitialState({ players: [p('a'), p('b'), p('c')], settings, rng: createRng(1) }),
    ).toThrow();
  });

  it.each(WIN_LINES.map((l) => [l]))('detects win line %j', (line) => {
    const s = aWins(fresh(), line);
    expect(s.roundResult).toEqual({ winnerId: 'a', line });
    expect(s.wins).toEqual({ a: 1, b: 0 });
  });

  it('switches turns after each move', () => {
    let s = fresh();
    expect(selectCurrentPlayerId(s)).toBe('a');
    s = run(s, 4);
    expect(selectCurrentPlayerId(s)).toBe('b');
    expect(s.board[4]).toBe('a');
  });

  it('detects a draw', () => {
    // a b a / a b b / b a a  -> no line
    const s = run(fresh(), 0, 1, 2, 4, 3, 5, 7, 6, 8);
    expect(s.roundResult).toEqual({ winnerId: null, line: null });
    expect(s.wins).toEqual({ a: 0, b: 0 });
  });

  it('rejects a move on a taken cell and out-of-range cells, without switching turn', () => {
    const s = run(fresh(), 4);
    expect(reducer(s, { type: 'place', cell: 4 })).toBe(s);
    expect(reducer(s, { type: 'place', cell: 9 })).toBe(s);
    expect(reducer(s, { type: 'place', cell: -1 })).toBe(s);
    expect(selectCurrentPlayerId(s)).toBe('b');
  });

  it('rejects moves after the round has ended', () => {
    const s = aWins(fresh(), [0, 1, 2]);
    expect(reducer(s, { type: 'place', cell: 8 })).toBe(s);
  });

  it('nextRound is ignored mid-round; starter alternates', () => {
    let s = fresh();
    expect(next(s)).toBe(s);
    s = next(aWins(s, [0, 1, 2]));
    expect(s.round).toBe(2);
    expect(s.board.every((c) => c === null)).toBe(true);
    expect(selectCurrentPlayerId(s)).toBe('b');
  });

  it('first to two round wins ends the game and no moves are accepted afterwards', () => {
    let s = next(aWins(fresh(), [0, 1, 2]));
    // round 2 starts with b; make a win it: b plays filler, a takes the line
    s = run(s, 3, 0, 4, 1, 8, 2);
    expect(s.roundResult?.winnerId).toBe('a');
    expect(selectResult(s)).toBeNull();
    s = next(s);
    expect(s.finished).toBe(true);
    expect(selectCurrentPlayerId(s)).toBeNull();
    expect(selectResult(s)).toEqual({ winnerIds: ['a'], scores: { a: 2, b: 0 } });
    expect(reducer(s, { type: 'place', cell: 0 })).toBe(s);
    expect(reducer(s, { type: 'nextRound' })).toBe(s);
  });

  it('three drawn rounds give a drawn game; live scores are round wins', () => {
    const draw = (s: TttState) => run(s, 0, 1, 2, 4, 3, 5, 7, 6, 8);
    let s = next(draw(fresh()));
    // round 2 starts with b, who plays the mirrored draw sequence
    s = next(draw(s));
    s = next(draw(s));
    expect(s.finished).toBe(true);
    expect(selectResult(s)!.winnerIds).toEqual([]);
    expect(selectScores(s)).toEqual({ a: 0, b: 0 });
  });
});
