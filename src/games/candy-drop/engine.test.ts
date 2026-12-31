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
const start = () => e.createInitialState({ players: [player], settings, rng: createRng(1) });

/** A level time at which the candy at `x` lands in the dino's mouth. */
function goodTime(level: number, x: number): number {
  for (let t = 0; t < 20_000; t += 50) {
    if (Math.abs(x - e.dinoX(level, t + e.FALL_MS)) <= e.MOUTH_HALF * 0.8) return t;
  }
  throw new Error('no good time');
}
function badTime(level: number, x: number): number {
  for (let t = 0; t < 20_000; t += 50) {
    if (Math.abs(x - e.dinoX(level, t + e.FALL_MS)) > e.MOUTH_HALF * 1.3) return t;
  }
  throw new Error('no bad time');
}

describe('candy drop', () => {
  it('level 1: the dino stands still, any cut feeds it', () => {
    const s = e.reducer(start(), { type: 'cut', candy: 0, t: 123 });
    expect(s.level).toBe(1);
    expect(s.last?.kind).toBe('level');
  });

  it('a miss costs nothing and the rope stays, so the child tries again', () => {
    let s = e.reducer(start(), { type: 'cut', candy: 0, t: 0 });
    const t = badTime(1, 0.5);
    const missed = e.reducer(s, { type: 'cut', candy: 0, t });
    expect(missed.last?.kind).toBe('miss');
    expect(missed.eaten).toEqual([false]);
    expect(missed.fed).toBe(s.fed);
    expect(missed.tries).toBe(s.tries + 1);
    s = e.reducer(missed, { type: 'cut', candy: 0, t: goodTime(1, 0.5) });
    expect(s.level).toBe(2);
  });

  it('level 3 needs both candies; each is fed on its own', () => {
    let s = start();
    s = e.reducer(s, { type: 'cut', candy: 0, t: 0 });
    s = e.reducer(s, { type: 'cut', candy: 0, t: goodTime(1, 0.5) });
    s = e.reducer(s, { type: 'cut', candy: 0, t: goodTime(2, 0.3) });
    expect(s.level).toBe(2);
    expect(s.eaten).toEqual([true, false]);
    expect(s.finished).toBe(false);
    s = e.reducer(s, { type: 'cut', candy: 1, t: goodTime(2, 0.7) });
    expect(s.finished).toBe(true);
    expect(e.selectResult(s)).toEqual({ winnerIds: [], scores: { p: 4 } });
  });

  it('cutting an eaten candy, or a bad candy number, does nothing', () => {
    let s = start();
    s = e.reducer(s, { type: 'cut', candy: 0, t: 0 });
    s = e.reducer(s, { type: 'cut', candy: 0, t: goodTime(1, 0.5) });
    s = e.reducer(s, { type: 'cut', candy: 0, t: goodTime(2, 0.3) });
    expect(e.reducer(s, { type: 'cut', candy: 0, t: 0 })).toBe(s);
    expect(e.reducer(s, { type: 'cut', candy: 7, t: 0 })).toBe(s);
    expect(e.reducer(s, { type: 'cut', candy: 1, t: NaN })).toBe(s);
  });

  it('the swaying dino is a pure function of time and stays on screen', () => {
    for (let t = 0; t < 30_000; t += 100) {
      const x = e.dinoX(1, t);
      expect(x - e.MOUTH_HALF).toBeGreaterThanOrEqual(0);
      expect(x + e.MOUTH_HALF).toBeLessThanOrEqual(1);
      expect(e.dinoX(1, t)).toBe(x);
    }
  });
});
