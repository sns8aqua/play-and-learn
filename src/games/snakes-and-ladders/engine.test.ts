import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/rng';
import type { GameSettings, Player, Rng } from '@/core/types';
import { BOARD_COLUMNS, BOARD_SIZE, LADDERS, SNAKES, squareCell } from './data/board';
import {
  createInitialState,
  planMove,
  reducer,
  selectCurrentPlayerId,
  selectResult,
  selectScores,
  type SnlAction,
  type SnlState,
} from './engine';

const player = (id: string): Player => ({
  id,
  name: id,
  avatar: 'x',
  colour: 'red',
  ageGroup: '10-12',
  score: 0,
});
const settings = (exact = false): GameSettings => ({
  difficultyMode: 'individual',
  sharedDifficulty: 'easy',
  snakesExactRoll: exact,
});
const start = (n: number, exact = false, seed = 1) => {
  const rng = createRng(seed);
  const players = Array.from({ length: n }, (_, i) => player(`p${i}`));
  return { rng, state: createInitialState({ players, settings: settings(exact), rng }) };
};
/** An Rng whose dice come from a list (roll value 1-6). */
const fixedDice = (...rolls: number[]): Rng => {
  const queue = [...rolls];
  const real = createRng(0);
  return { ...real, int: (max) => (max === 6 ? queue.shift()! - 1 : real.int(max)) };
};
const act = (s: SnlState, a: SnlAction, rng: Rng) => reducer(s, a, { rng });
const roll = (s: SnlState, rng: Rng) => act(act(s, { type: 'roll' }, rng), { type: 'settle' }, rng);
const place = (s: SnlState, id: string, square: number): SnlState => ({
  ...s,
  positions: { ...s.positions, [id]: square },
});

describe('board map', () => {
  const heads = [...Object.keys(LADDERS), ...Object.keys(SNAKES)].map(Number);
  const tails = [...Object.values(LADDERS), ...Object.values(SNAKES)];

  it('is fair: ladders go up, snakes go down, totals are balanced', () => {
    for (const [a, b] of Object.entries(LADDERS)) expect(b).toBeGreaterThan(Number(a));
    for (const [a, b] of Object.entries(SNAKES)) expect(b).toBeLessThan(Number(a));
    const climb = Object.entries(LADDERS).reduce((n, [a, b]) => n + b - Number(a), 0);
    const drop = Object.entries(SNAKES).reduce((n, [a, b]) => n + Number(a) - b, 0);
    expect(Math.abs(climb - drop)).toBeLessThanOrEqual(10);
  });

  it('has no snake on 100 or 1, no overlaps and no chains', () => {
    expect(heads).not.toContain(BOARD_SIZE);
    expect(heads).not.toContain(1);
    expect(new Set([...heads, ...tails]).size).toBe(heads.length + tails.length);
    for (const sq of [...heads, ...tails]) {
      expect(sq).toBeGreaterThanOrEqual(1);
      expect(sq).toBeLessThanOrEqual(BOARD_SIZE);
    }
  });

  it('lays squares out in a snake pattern', () => {
    expect(squareCell(1)).toEqual({ row: 0, col: 0 });
    expect(squareCell(10)).toEqual({ row: 0, col: BOARD_COLUMNS - 1 });
    expect(squareCell(11)).toEqual({ row: 1, col: BOARD_COLUMNS - 1 });
    expect(squareCell(100)).toEqual({ row: 9, col: 0 });
  });
});

describe('dice', () => {
  it('only produces 1-6 and every value appears over many seeded rolls', () => {
    const rng = createRng(42);
    const seen = new Set<number>();
    let s = start(1, false, 42).state;
    for (let i = 0; i < 600 && !s.finished; i++) {
      s = act(s, { type: 'roll' }, rng);
      seen.add(s.moving!.roll);
      s = act(s, { type: 'settle' }, rng);
    }
    expect([...seen].sort()).toEqual([1, 2, 3, 4, 5, 6]);
  });
});

describe('movement', () => {
  it('walks square by square', () => {
    const rng = fixedDice(3);
    let s = start(2).state;
    s = act(s, { type: 'roll' }, rng);
    expect(s.moving).toMatchObject({ roll: 3, from: 0, to: 3, bounced: false });
    expect(s.moving!.steps).toEqual([
      { kind: 'walk', from: 0, to: 1 },
      { kind: 'walk', from: 1, to: 2 },
      { kind: 'walk', from: 2, to: 3 },
    ]);
    expect(s.positions.p0).toBe(3);
  });

  it('climbs a ladder after walking to its foot', () => {
    const m = planMove('p0', 1, 3, false); // lands on 4 -> 14
    expect(m.steps.at(-1)).toEqual({ kind: 'ladder', from: 4, to: 14 });
    expect(m.to).toBe(14);
  });

  it('slides down a snake', () => {
    const m = planMove('p0', 15, 2, false); // lands on 17 -> 7
    expect(m.steps.at(-1)).toEqual({ kind: 'snake', from: 17, to: 7 });
    expect(m.to).toBe(7);
  });

  it('exact roll: an overshoot stays put and passes the turn', () => {
    const rng = fixedDice(5);
    let s = place(start(2, true).state, 'p0', 97);
    s = act(s, { type: 'roll' }, rng);
    expect(s.moving).toMatchObject({ bounced: true, to: 97, steps: [] });
    s = act(s, { type: 'settle' }, rng);
    expect(s.positions.p0).toBe(97);
    expect(selectCurrentPlayerId(s)).toBe('p1');
    expect(s.finished).toBe(false);
  });

  it('exact roll: landing exactly on 100 wins', () => {
    const rng = fixedDice(3);
    const s = roll(place(start(2, true).state, 'p0', 97), rng);
    expect(s.finished).toBe(true);
    expect(s.winnerId).toBe('p0');
  });

  it('non-exact mode: an overshoot finishes on 100', () => {
    const rng = fixedDice(6);
    const s = roll(place(start(2, false).state, 'p0', 97), rng);
    expect(s.positions.p0).toBe(BOARD_SIZE);
    expect(s.winnerId).toBe('p0');
  });
});

describe('turns and invalid actions', () => {
  it('switches turns on settle and wraps', () => {
    const { state, rng } = start(3);
    let s = state;
    const seen: (string | null)[] = [];
    for (let i = 0; i < 4; i++) {
      seen.push(selectCurrentPlayerId(s));
      s = roll(s, rng);
    }
    expect(seen).toEqual(['p0', 'p1', 'p2', 'p0']);
  });

  it('ignores a roll while the previous move is animating', () => {
    const { state, rng } = start(2);
    const rolled = act(state, { type: 'roll' }, rng);
    expect(act(rolled, { type: 'roll' }, rng)).toBe(rolled);
    expect(selectCurrentPlayerId(rolled)).toBe('p0');
  });

  it('ignores settle with nothing to settle and any action after the game ended', () => {
    const { state, rng } = start(2);
    expect(act(state, { type: 'settle' }, rng)).toBe(state);
    const done = roll(place(state, 'p0', 99), fixedDice(1));
    expect(done.finished).toBe(true);
    expect(act(done, { type: 'roll' }, rng)).toBe(done);
    expect(act(done, { type: 'settle' }, rng)).toBe(done);
    expect(selectCurrentPlayerId(done)).toBeNull();
  });

  it('is deterministic for a seed', () => {
    const run = () => {
      const { state, rng } = start(3, false, 99);
      let s = state;
      for (let i = 0; i < 40 && !s.finished; i++) s = roll(s, rng);
      return s;
    };
    expect(run()).toEqual(run());
  });

  it('a full seeded game always ends with a winner on 100', () => {
    for (const n of [1, 2, 3, 4]) {
      const { state, rng } = start(n, true, n);
      let s = state;
      for (let i = 0; i < 5000 && !s.finished; i++) s = roll(s, rng);
      expect(s.finished).toBe(true);
      expect(s.positions[s.winnerId!]).toBe(BOARD_SIZE);
    }
  });
});

describe('result', () => {
  it('multiplayer: the winner and "fewest turns" metrics, projected for the others', () => {
    let s = start(2).state;
    s = place(s, 'p1', 50);
    s = { ...s, turns: { p0: 7, p1: 7 } };
    s = roll(place(s, 'p0', 99), fixedDice(1));
    const r = selectResult(s)!;
    expect(r.winnerIds).toEqual(['p0']);
    expect(r.lowerIsBetter).toBe(true);
    expect(r.metricLabel).toBe('Turns');
    expect(r.metrics!.p0).toBe(8);
    expect(r.metrics!.p1).toBeGreaterThan(8 + 10);
    expect(selectScores(s)).toEqual({ p0: 100, p1: 50 });
  });

  it('solo: ends with no winner and the turn count as the metric', () => {
    const rng = fixedDice(2, 2);
    let s = start(1).state;
    s = roll(s, rng);
    s = roll(place(s, 'p0', 98), rng);
    expect(s.finished).toBe(true);
    expect(selectResult(s)).toMatchObject({
      winnerIds: [],
      metrics: { p0: 2 },
      lowerIsBetter: true,
    });
  });

  it('is null while playing', () => {
    expect(selectResult(start(2).state)).toBeNull();
  });
});
