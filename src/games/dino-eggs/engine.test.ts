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

describe('dino eggs', () => {
  it('has four eggs with different dinos, seeded', () => {
    const s = start(5);
    expect(s.eggs).toHaveLength(e.EGGS);
    expect(new Set(s.eggs.map((x) => x.species)).size).toBe(e.EGGS);
    expect(start(5).eggs.map((x) => x.species)).toEqual(s.eggs.map((x) => x.species));
  });

  it('hatches after the right number of taps', () => {
    let s = start();
    for (let i = 0; i < e.TAPS_TO_HATCH - 1; i++) s = e.reducer(s, { type: 'tap', egg: 0 });
    expect(s.eggs[0]!.hatched).toBe(false);
    s = e.reducer(s, { type: 'tap', egg: 0 });
    expect(s.eggs[0]!.hatched).toBe(true);
    expect(s.last?.kind).toBe('hatch');
    expect(e.reducer(s, { type: 'tap', egg: 0 })).toBe(s);
  });

  it('finishes when every egg has hatched, with no winner', () => {
    let s = start();
    for (let egg = 0; egg < e.EGGS; egg++)
      for (let i = 0; i < e.TAPS_TO_HATCH; i++) s = e.reducer(s, { type: 'tap', egg });
    expect(e.selectResult(s)).toEqual({ winnerIds: [], scores: { p: e.EGGS } });
  });

  it('ignores a bad egg number', () => {
    const s = start();
    expect(e.reducer(s, { type: 'tap', egg: 9 })).toBe(s);
    expect(e.reducer(s, { type: 'tap', egg: -1 })).toBe(s);
  });
});
