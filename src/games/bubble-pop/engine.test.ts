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

describe('bubble pop rules', () => {
  it('asks for distinct colours, seeded', () => {
    const s = start(7);
    expect(new Set(s.targets).size).toBe(e.ROUNDS);
    expect(start(7).targets).toEqual(s.targets);
  });

  it('is one player only', () => {
    expect(() => e.createInitialState({ players: [], settings, rng: createRng(1) })).toThrow();
  });

  it('counts right pops and finishes after all rounds', () => {
    let s = start();
    for (let i = 0; i < e.ROUNDS * e.PER_ROUND; i++) {
      expect(e.selectResult(s)).toBeNull();
      s = e.reducer(s, { type: 'pop', colour: s.targets[s.round]! });
    }
    expect(s.finished).toBe(true);
    expect(e.selectResult(s)).toEqual({ winnerIds: [], scores: { p: e.ROUNDS * e.PER_ROUND } });
    expect(e.reducer(s, { type: 'pop', colour: 'red' })).toBe(s);
  });

  it('a wrong colour never costs anything', () => {
    const s = start();
    const wrong = e.COLOURS.find((c) => c !== s.targets[0])!;
    const next = e.reducer(s, { type: 'pop', colour: wrong });
    expect(next.total).toBe(0);
    expect(next.popped).toBe(0);
    expect(next.last?.kind).toBe('oops');
  });

  it('moves on to the next colour after a round', () => {
    let s = start();
    for (let i = 0; i < e.PER_ROUND; i++) s = e.reducer(s, { type: 'pop', colour: s.targets[0]! });
    expect(s.round).toBe(1);
    expect(s.popped).toBe(0);
  });
});

describe('bubble simulation', () => {
  it('is deterministic and keeps enough target bubbles on screen', () => {
    const run = () => {
      let b = e.initialBubbles(5, 'red');
      for (let i = 0; i < 400; i++) {
        b = e.stepBubbles(b, 16, 5, 'red');
        expect(b.bubbles.filter((x) => x.colour === 'red').length).toBeGreaterThanOrEqual(
          e.MIN_TARGETS,
        );
      }
      return b;
    };
    expect(run()).toEqual(run());
  });

  it('bubbles are big and stay inside the field', () => {
    let b = e.initialBubbles(9, 'blue');
    for (let i = 0; i < 300; i++) b = e.stepBubbles(b, 33, 9, 'blue');
    for (const x of b.bubbles) {
      expect(x.r).toBeGreaterThanOrEqual(0.1);
      expect(x.x - x.r).toBeGreaterThanOrEqual(0);
      expect(x.x + x.r).toBeLessThanOrEqual(1);
    }
  });

  it('a popped bubble is replaced from below', () => {
    const b = e.initialBubbles(3, 'green');
    const first = b.bubbles[0]!;
    const after = e.popBubble(b, first.id, 3, 'green');
    expect(after.bubbles).toHaveLength(e.BUBBLE_COUNT);
    expect(after.bubbles.some((x) => x.id === first.id)).toBe(false);
    expect(after.nextId).toBe(b.nextId + 1);
  });
});
