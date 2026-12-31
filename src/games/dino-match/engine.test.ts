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

/** Flips every matching pair of the current round. */
function solveRound(s: e.MatchState): e.MatchState {
  const byFace = new Map<string, number[]>();
  for (const c of s.cards) byFace.set(c.face, [...(byFace.get(c.face) ?? []), c.id]);
  for (const [a, b] of byFace.values()) {
    s = e.reducer(s, { type: 'flip', id: a! });
    s = e.reducer(s, { type: 'flip', id: b! });
  }
  return s;
}

describe('dino match', () => {
  it('deals 3 pairs then 4, every face exactly twice, seeded', () => {
    const s = start(3);
    expect(s.cards).toHaveLength(6);
    const counts = new Map<string, number>();
    for (const c of s.cards) counts.set(c.face, (counts.get(c.face) ?? 0) + 1);
    expect([...counts.values()].every((n) => n === 2)).toBe(true);
    expect(start(3).cards).toEqual(s.cards);
  });

  it('a match stays up, a mismatch is turned back by hide or by the next tap, no penalty', () => {
    let s = start(2);
    const first = s.cards[0]!;
    const other = s.cards.find((c) => c.face !== first.face)!;
    const twin = s.cards.find((c) => c.face === first.face && c.id !== first.id)!;
    s = e.reducer(s, { type: 'flip', id: first.id });
    s = e.reducer(s, { type: 'flip', id: other.id });
    expect(s.last?.kind).toBe('miss');
    expect(s.up).toHaveLength(2);
    expect(e.reducer(s, { type: 'hide' }).up).toEqual([]);
    const next = e.reducer(s, { type: 'flip', id: twin.id });
    expect(next.up).toEqual([twin.id]);
    expect(next.pairs).toBe(0);
  });

  it('ignores flipping the same or a matched card', () => {
    let s = start();
    s = e.reducer(s, { type: 'flip', id: 0 });
    expect(e.reducer(s, { type: 'flip', id: 0 })).toBe(s);
    expect(e.reducer(s, { type: 'flip', id: 99 })).toBe(s);
  });

  it('plays two rounds to a happy end with 7 pairs and no winner', () => {
    let s = start(4);
    s = solveRound(s);
    expect(s.round).toBe(1);
    expect(s.cards).toHaveLength(8);
    expect(s.matched).toEqual([]);
    s = solveRound(s);
    expect(s.finished).toBe(true);
    expect(e.selectResult(s)).toEqual({ winnerIds: [], scores: { p: 7 } });
  });
});
