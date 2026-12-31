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

describe('colour the dino', () => {
  it('paints a part with the picked colour, and repainting is allowed', () => {
    let s = e.reducer(start(), { type: 'pick', colour: 'blue' });
    s = e.reducer(s, { type: 'paint', region: 'body' });
    expect(s.painted.body).toBe('blue');
    s = e.reducer(e.reducer(s, { type: 'pick', colour: 'pink' }), {
      type: 'paint',
      region: 'body',
    });
    expect(s.painted.body).toBe('pink');
    expect(e.paintedCount(s)).toBe(1);
  });

  it('finishes when every part is painted', () => {
    let s = start();
    for (const r of e.REGIONS) {
      expect(e.selectResult(s)).toBeNull();
      s = e.reducer(s, { type: 'paint', region: r.id });
    }
    expect(s.finished).toBe(true);
    expect(e.selectResult(s)).toEqual({ winnerIds: [], scores: { p: e.REGIONS.length } });
  });

  it('Done needs at least one painted part, then ends the picture', () => {
    const s = start();
    expect(e.reducer(s, { type: 'done' }).finished).toBe(false);
    const painted = e.reducer(s, { type: 'paint', region: 'sun' });
    expect(e.reducer(painted, { type: 'done' }).finished).toBe(true);
  });

  it('ignores unknown colours and parts', () => {
    const s = start();
    expect(e.reducer(s, { type: 'pick', colour: 'black' as never })).toBe(s);
    expect(e.reducer(s, { type: 'paint', region: 'moon' as never })).toBe(s);
  });
});
