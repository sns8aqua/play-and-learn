import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/rng';
import type { Player, Rng } from '@/core/types';
import {
  FUSE_MAX_TICKS,
  FUSE_MIN_TICKS,
  LIVES,
  alivePlayers,
  createInitialState,
  reducer,
  selectCurrentPlayerId,
  selectResult,
  selectScores,
  type HotPotatoAction,
  type HotPotatoState,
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
const IDS = ['a', 'b', 'c', 'd'];

function setup(n: number, seed = 1) {
  const rng = createRng(seed);
  const state = createInitialState({ players: IDS.slice(0, n).map(p), settings, rng });
  return { rng, state };
}
const step = (s: HotPotatoState, rng: Rng, ...actions: HotPotatoAction['type'][]) =>
  actions.reduce((st, type) => reducer(st, { type } as HotPotatoAction, { rng }), s);
/** Ticks until the fuse goes off. */
function burn(s: HotPotatoState, rng: Rng): HotPotatoState {
  let out = s;
  while (out.phase === 'burning') out = step(out, rng, 'tick');
  return out;
}

describe('hot potato engine', () => {
  it('needs 2 to 4 players and gives everyone three lives', () => {
    expect(() => setup(1)).toThrow(RangeError);
    const { state } = setup(3);
    expect(selectScores(state)).toEqual({ a: LIVES, b: LIVES, c: LIVES });
    expect(state.phase).toBe('ready');
    expect(selectCurrentPlayerId(state)).toBe('a');
  });

  it('stores a fuse in range that is deterministic per seed', () => {
    const fuses = (seed: number) => {
      const { rng, state } = setup(2, seed);
      const out = [state.fuse];
      let s = state;
      for (let i = 0; i < 4; i++) {
        s = step(burn(step(s, rng, 'light'), rng), rng, 'next');
        out.push(s.fuse);
      }
      return out;
    };
    expect(fuses(42)).toEqual(fuses(42));
    expect(fuses(42)).not.toEqual(fuses(43));
    for (let seed = 0; seed < 50; seed++) {
      const { fuse } = setup(2, seed).state;
      expect(fuse).toBeGreaterThanOrEqual(FUSE_MIN_TICKS);
      expect(fuse).toBeLessThanOrEqual(FUSE_MAX_TICKS);
    }
  });

  it('ignores ticks and passes until the fuse is lit, and goes off exactly at the fuse', () => {
    const { rng, state } = setup(2);
    expect(step(state, rng, 'tick', 'pass')).toEqual(state);
    let s = step(state, rng, 'light');
    for (let i = 1; i < s.fuse; i++) s = step(s, rng, 'tick');
    expect(s.phase).toBe('burning');
    s = step(s, rng, 'tick');
    expect(s.phase).toBe('exploded');
    expect(step(s, rng, 'tick', 'pass')).toEqual(s);
  });

  it('whoever holds it when it goes off loses a life', () => {
    const { rng, state } = setup(3);
    let s = step(state, rng, 'light', 'pass');
    expect(selectCurrentPlayerId(s)).toBe('b');
    s = burn(s, rng);
    expect(s.lastLoser).toBe('b');
    expect(selectScores(s)).toEqual({ a: 3, b: 2, c: 3 });
    s = step(s, rng, 'next');
    expect(s).toMatchObject({ phase: 'ready', round: 2, elapsed: 0, passes: 0 });
    expect(selectCurrentPlayerId(s)).toBe('c');
  });

  it('players with no lives are skipped when passing', () => {
    const { rng, state } = setup(3);
    let s = state;
    for (let i = 0; i < LIVES; i++) {
      // a lights, passes to b, b holds it until it goes off.
      while (selectCurrentPlayerId(s) !== 'a') s = { ...s, holder: (s.holder + 1) % 3 };
      s = step(burn(step(s, rng, 'light', 'pass'), rng), rng, 'next');
    }
    expect(alivePlayers(s)).toEqual(['a', 'c']);
    s = step(s, rng, 'light');
    const holder = selectCurrentPlayerId(s);
    s = step(s, rng, 'pass');
    expect(selectCurrentPlayerId(s)).toBe(holder === 'a' ? 'c' : 'a');
  });

  for (const n of [2, 3, 4]) {
    it(`${n} players: the last player standing wins`, () => {
      const { rng, state } = setup(n, n);
      let s = state;
      for (let guard = 0; guard < 50 && s.phase !== 'finished'; guard++) {
        s = step(burn(step(s, rng, 'light'), rng), rng, 'next');
      }
      const result = selectResult(s)!;
      expect(result.winnerIds).toHaveLength(1);
      expect(alivePlayers(s)).toEqual(result.winnerIds);
      expect(Object.values(result.scores).filter((l) => l === 0)).toHaveLength(n - 1);
      expect(selectCurrentPlayerId(s)).toBeNull();
      expect(step(s, rng, 'light', 'next')).toEqual(s);
    });
  }

  it('is deterministic: same seed and actions give the same game', () => {
    const play = () => {
      const { rng, state } = setup(4, 9);
      return step(burn(step(state, rng, 'light', 'pass', 'pass'), rng), rng, 'next', 'light');
    };
    expect(play()).toEqual(play());
  });
});
