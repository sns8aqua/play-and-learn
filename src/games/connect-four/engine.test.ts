import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/rng';
import type { Player } from '@/core/types';
import {
  CELLS,
  COLUMNS,
  ROWS,
  cellIndex,
  createInitialState,
  isColumnFull,
  landingRow,
  reducer,
  selectCurrentPlayerId,
  selectResult,
  selectScores,
  type C4State,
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
const drops = (s: C4State, ...columns: number[]) =>
  columns.reduce((st, column) => reducer(st, { type: 'drop', column }), s);
const next = (s: C4State) => reducer(s, { type: 'nextRound' });

/** A column sequence that fills the whole board with no four in a line anywhere. */
// prettier-ignore
const DRAW_SEQUENCE = [
  1, 0, 0, 0, 0, 1, 0, 1, 0, 3, 1, 1, 1, 4, 2, 2, 3, 2, 3, 2, 2,
  2, 3, 3, 4, 4, 6, 4, 4, 5, 4, 6, 5, 6, 5, 5, 5, 6, 6, 3, 6, 5,
];

describe('Connect Four engine', () => {
  it('requires exactly two players and starts empty', () => {
    expect(() => createInitialState({ players: [p('a')], settings, rng: createRng(1) })).toThrow();
    const s = fresh();
    expect(s.board).toHaveLength(CELLS);
    expect(s.board.every((c) => c === null)).toBe(true);
    expect(selectCurrentPlayerId(s)).toBe('a');
  });

  it('discs fall to the lowest free row and turns alternate', () => {
    let s = drops(fresh(), 3);
    expect(s.board[cellIndex(ROWS - 1, 3)]).toBe('a');
    expect(s.last).toEqual({ column: 3, row: ROWS - 1, playerId: 'a' });
    expect(selectCurrentPlayerId(s)).toBe('b');
    s = drops(s, 3);
    expect(s.board[cellIndex(ROWS - 2, 3)]).toBe('b');
    expect(landingRow(s.board, 3)).toBe(ROWS - 3);
  });

  it('a full column is rejected and the same player is still to move', () => {
    const s = drops(fresh(), 0, 0, 0, 0, 0, 0);
    expect(isColumnFull(s.board, 0)).toBe(true);
    expect(reducer(s, { type: 'drop', column: 0 })).toBe(s);
    expect(selectCurrentPlayerId(s)).toBe('a');
  });

  it('ignores columns outside the board', () => {
    const s = fresh();
    for (const column of [-1, COLUMNS, 2.5, Number.NaN])
      expect(reducer(s, { type: 'drop', column })).toBe(s);
  });

  it('wins horizontally', () => {
    const s = drops(fresh(), 0, 0, 1, 1, 2, 2, 3);
    expect(s.roundResult?.winnerId).toBe('a');
    expect(s.roundResult?.line).toEqual([0, 1, 2, 3].map((c) => cellIndex(ROWS - 1, c)));
    expect(s.wins).toEqual({ a: 1, b: 0 });
  });

  it('wins vertically', () => {
    const s = drops(fresh(), 4, 5, 4, 5, 4, 5, 4);
    expect(s.roundResult?.winnerId).toBe('a');
    expect(s.roundResult?.line).toEqual([2, 3, 4, 5].map((r) => cellIndex(r, 4)));
  });

  it('wins on the rising diagonal', () => {
    // a: (5,0) (4,1) (3,2) (2,3)
    const s = drops(fresh(), 0, 1, 1, 2, 2, 3, 2, 3, 3, 6, 3);
    expect(s.roundResult?.winnerId).toBe('a');
    expect(s.roundResult?.line).toEqual(
      [
        [2, 3],
        [3, 2],
        [4, 1],
        [5, 0],
      ].map(([r, c]) => cellIndex(r!, c!)),
    );
  });

  it('wins on the falling diagonal', () => {
    // a: (5,6) (4,5) (3,4) (2,3)
    const s = drops(fresh(), 6, 5, 5, 4, 4, 3, 4, 3, 3, 0, 3);
    expect(s.roundResult?.winnerId).toBe('a');
    expect(s.roundResult?.line).toHaveLength(4);
    expect(s.roundResult?.line).toContain(cellIndex(2, 3));
    expect(s.roundResult?.line).toContain(cellIndex(5, 6));
  });

  it('a line of five is reported whole', () => {
    // a takes columns 0,1,3,4 on the bottom row, then 2 joins them into five.
    const s = drops(fresh(), 0, 0, 1, 1, 3, 3, 4, 4, 2);
    expect(s.roundResult?.line).toHaveLength(5);
  });

  it('a full board with no line is a draw', () => {
    const s = drops(fresh(), ...DRAW_SEQUENCE);
    expect(s.board.every((c) => c !== null)).toBe(true);
    expect(s.roundResult).toEqual({ winnerId: null, line: null });
    expect(s.wins).toEqual({ a: 0, b: 0 });
  });

  it('nobody is on turn between rounds; drops are ignored until the next round', () => {
    const s = drops(fresh(), 0, 0, 1, 1, 2, 2, 3);
    expect(selectCurrentPlayerId(s)).toBeNull();
    expect(reducer(s, { type: 'drop', column: 5 })).toBe(s);
    expect(next(fresh())).toEqual(fresh()); // nextRound mid-round is ignored
  });

  it('the starter alternates and first to two round wins ends the game', () => {
    let s = next(drops(fresh(), 0, 0, 1, 1, 2, 2, 3)); // a wins round 1
    expect(s.round).toBe(2);
    expect(selectCurrentPlayerId(s)).toBe('b');
    s = drops(s, 6, 0, 6, 1, 5, 2, 5, 3); // b starts; a wins along the bottom again
    expect(s.roundResult?.winnerId).toBe('a');
    expect(selectResult(s)).toBeNull();
    s = next(s);
    expect(s.finished).toBe(true);
    expect(selectCurrentPlayerId(s)).toBeNull();
    expect(selectResult(s)).toEqual({ winnerIds: ['a'], scores: { a: 2, b: 0 } });
    expect(reducer(s, { type: 'drop', column: 0 })).toBe(s);
    expect(reducer(s, { type: 'nextRound' })).toBe(s);
  });

  it('three drawn rounds are a drawn game', () => {
    let s = next(drops(fresh(), ...DRAW_SEQUENCE));
    s = next(drops(s, ...DRAW_SEQUENCE));
    s = next(drops(s, ...DRAW_SEQUENCE));
    expect(s.finished).toBe(true);
    expect(selectResult(s)!.winnerIds).toEqual([]);
    expect(selectScores(s)).toEqual({ a: 0, b: 0 });
  });
});
