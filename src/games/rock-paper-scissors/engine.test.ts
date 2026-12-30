import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/rng';
import type { Player } from '@/core/types';
import {
  HANDS,
  compareHands,
  createInitialState,
  lastRound,
  reducer,
  selectCurrentPlayerId,
  selectResult,
  selectScores,
  type Hand,
  type RpsState,
} from './engine';

const p = (id: string): Player => ({
  id,
  name: id,
  avatar: 'x',
  colour: 'red',
  ageGroup: '7-9',
  score: 0,
});
const settings = { difficultyMode: 'individual', sharedDifficulty: 'easy' } as const;
const fresh = (bestOf = 3) =>
  reducer(createInitialState({ players: [p('a'), p('b')], settings, rng: createRng(1) }), {
    type: 'chooseLength',
    bestOf,
  });
/** Plays one round: reveal, then continue. */
const round = (s: RpsState, a: Hand, b: Hand) =>
  reducer(reducer(s, { type: 'reveal', picks: { a, b } }), { type: 'next' });

describe('rock paper scissors outcome table', () => {
  const expected: Record<Hand, Record<Hand, 1 | 0 | -1>> = {
    rock: { rock: 0, paper: -1, scissors: 1 },
    paper: { rock: 1, paper: 0, scissors: -1 },
    scissors: { rock: -1, paper: 1, scissors: 0 },
  };
  for (const a of HANDS) {
    for (const b of HANDS) {
      it(`${a} vs ${b}`, () => {
        expect(compareHands(a, b)).toBe(expected[a][b]);
        const s = reducer(fresh(), { type: 'reveal', picks: { a, b } });
        const winner = expected[a][b] === 0 ? null : expected[a][b] > 0 ? 'a' : 'b';
        expect(lastRound(s)).toEqual({ picks: { a, b }, winnerId: winner });
      });
    }
  }
});

describe('rock paper scissors engine', () => {
  it('needs exactly two players and starts by asking for the match length', () => {
    expect(() => createInitialState({ players: [p('a')], settings, rng: createRng(1) })).toThrow(
      RangeError,
    );
    const s = createInitialState({ players: [p('a'), p('b')], settings, rng: createRng(1) });
    expect(s.phase).toBe('length');
    expect(reducer(s, { type: 'chooseLength', bestOf: 4 })).toBe(s);
    expect(reducer(s, { type: 'reveal', picks: { a: 'rock', b: 'paper' } })).toBe(s);
    expect(selectCurrentPlayerId()).toBeNull();
  });

  it('rejects missing or invalid picks', () => {
    const s = fresh();
    expect(reducer(s, { type: 'reveal', picks: { a: 'rock' } })).toBe(s);
    expect(reducer(s, { type: 'reveal', picks: { a: 'rock', b: 'lizard' } })).toBe(s);
    expect(reducer(s, { type: 'next' })).toBe(s);
  });

  it('ties replay and do not count', () => {
    let s = round(fresh(), 'rock', 'rock');
    expect(selectScores(s)).toEqual({ a: 0, b: 0 });
    expect(s.phase).toBe('choose');
    expect(s.rounds).toHaveLength(1);
    s = round(s, 'paper', 'paper');
    s = round(s, 'paper', 'rock');
    s = round(s, 'scissors', 'scissors');
    expect(selectScores(s)).toEqual({ a: 1, b: 0 });
    expect(selectResult(s)).toBeNull();
  });

  it('best of 3 ends at two wins and keeps the final reveal on show first', () => {
    let s = round(fresh(3), 'rock', 'scissors');
    s = round(s, 'rock', 'paper');
    s = reducer(s, { type: 'reveal', picks: { a: 'scissors', b: 'paper' } });
    expect(s.phase).toBe('reveal');
    expect(selectResult(s)).toBeNull();
    s = reducer(s, { type: 'next' });
    expect(selectResult(s)).toEqual({
      winnerIds: ['a'],
      scores: { a: 2, b: 1 },
      variant: 'best-of-3',
    });
    expect(reducer(s, { type: 'reveal', picks: { a: 'rock', b: 'paper' } })).toBe(s);
  });

  it('best of 5 needs three wins', () => {
    let s = fresh(5);
    for (let i = 0; i < 2; i++) s = round(s, 'paper', 'rock');
    expect(selectResult(s)).toBeNull();
    for (let i = 0; i < 3; i++) s = round(s, 'paper', 'scissors');
    expect(selectResult(s)).toMatchObject({
      winnerIds: ['b'],
      scores: { a: 2, b: 3 },
      variant: 'best-of-5',
    });
  });

  it('is deterministic: the same picks give the same state', () => {
    const play = () => round(round(fresh(), 'rock', 'paper'), 'scissors', 'paper');
    expect(play()).toEqual(play());
  });
});
