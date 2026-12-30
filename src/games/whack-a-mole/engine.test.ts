import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/rng';
import type { GameSettings, Player } from '@/core/types';
import {
  DECOY_CHANCE,
  FIRST_POP_MS,
  HOLES,
  TURN_MS,
  UP_MS,
  createInitialState,
  nextEventIn,
  planPop,
  reducer,
  secondsLeft,
  selectCurrentPlayerId,
  selectResult,
  selectScores,
  type WhackAction,
  type WhackState,
} from './engine';

const player = (id: string): Player => ({
  id,
  name: id,
  avatar: 'x',
  colour: 'red',
  ageGroup: '10-12',
  score: 0,
});
const settings: GameSettings = { difficultyMode: 'shared', sharedDifficulty: 'easy' };

const start = (ids: string[], seed = 3) =>
  createInitialState({ players: ids.map(player), settings, rng: createRng(seed) });

const run = (s: WhackState, actions: WhackAction[]) =>
  actions.reduce((acc, a) => reducer(acc, a), s);

/** Ticks in fixed steps of `dt` for `ms`. */
function tickFor(s: WhackState, ms: number, dt = 16): WhackState {
  let out = s;
  for (let t = 0; t < ms; t += dt) out = reducer(out, { type: 'tick', dt });
  return out;
}

/** Ticks until a pop of `kind` is up, returning the state and its hole. */
function untilPop(s: WhackState, kind: 'mole' | 'decoy'): [WhackState, number] {
  let out = s;
  for (let i = 0; i < 5000; i++) {
    const hole = out.holes.findIndex((h) => h?.kind === kind);
    if (hole >= 0) return [out, hole];
    out = reducer(out, { type: 'tick', dt: 16 });
  }
  throw new Error(`no ${kind} appeared`);
}

/** Whacks every mole the moment it appears for a whole turn. */
function perfectTurn(s: WhackState): WhackState {
  let out = s;
  const turn = out.turn;
  while (!out.finished && out.turn === turn) {
    out = reducer(out, { type: 'tick', dt: 16 });
    out.holes.forEach((h, i) => {
      if (h?.kind === 'mole') out = reducer(out, { type: 'whack', hole: i });
    });
  }
  return out;
}

describe('Whack-a-Mole schedule', () => {
  it('is deterministic per seed and differs between seeds', () => {
    const plan = (seed: number) => {
      const pops = [planPop(seed, 0, 0)];
      while (pops.at(-1)!.at < TURN_MS) pops.push(planPop(seed, pops.length, pops.at(-1)!.at));
      return pops;
    };
    expect(plan(11)).toEqual(plan(11));
    expect(plan(11)).not.toEqual(plan(12));
    const pops = plan(11);
    expect(pops[0]!.at).toBe(FIRST_POP_MS);
    for (const p of pops) {
      expect(p.hole).toBeGreaterThanOrEqual(0);
      expect(p.hole).toBeLessThan(HOLES);
      expect(p.upMs).toBeGreaterThanOrEqual(UP_MS.end * 0.85 - 1);
      expect(p.upMs).toBeLessThanOrEqual(UP_MS.start * 1.15 + 1);
    }
    for (let i = 1; i < pops.length; i++) expect(pops[i]!.at).toBeGreaterThan(pops[i - 1]!.at);
    const decoys = pops.filter((p) => p.kind === 'decoy').length / pops.length;
    expect(decoys).toBeGreaterThan(DECOY_CHANCE / 3);
    expect(decoys).toBeLessThan(DECOY_CHANCE * 2.5);
  });

  it('speeds up during a turn (shorter gaps and pops at the end)', () => {
    const early = Array.from({ length: 200 }, (_, i) => planPop(i, 1, 1000));
    const late = Array.from({ length: 200 }, (_, i) => planPop(i, 1, TURN_MS - 1000));
    const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    expect(mean(late.map((p) => p.upMs))).toBeLessThan(mean(early.map((p) => p.upMs)));
    expect(mean(late.map((p) => p.at - (TURN_MS - 1000)))).toBeLessThan(
      mean(early.map((p) => p.at - 1000)),
    );
  });

  it('the same game replays identically whatever the tick size', () => {
    const a = tickFor(run(start(['a']), [{ type: 'start' }]), 10_000, 16);
    const b = tickFor(run(start(['a']), [{ type: 'start' }]), 10_000, 100);
    expect(b.holes).toEqual(a.holes);
    expect(b.next).toEqual(a.next);
  });
});

describe('Whack-a-Mole engine', () => {
  it('starts ready; ticks and whacks are ignored until the turn starts', () => {
    const s = start(['a', 'b']);
    expect(s.phase).toBe('ready');
    expect(selectCurrentPlayerId(s)).toBe('a');
    expect(
      run(s, [
        { type: 'tick', dt: 1000 },
        { type: 'whack', hole: 0 },
      ]),
    ).toEqual(s);
    expect(nextEventIn(s)).toBe(Number.POSITIVE_INFINITY);
  });

  it('rejects invalid ticks', () => {
    const s = run(start(['a']), [{ type: 'start' }]);
    for (const dt of [0, -5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(reducer(s, { type: 'tick', dt })).toBe(s);
    }
  });

  it('pops appear on schedule and expire after their time', () => {
    let s = run(start(['a']), [{ type: 'start' }]);
    s = reducer(s, { type: 'tick', dt: FIRST_POP_MS - 1 });
    expect(s.holes.every((h) => h === null)).toBe(true);
    expect(nextEventIn(s)).toBe(1);
    expect(nextEventIn(reducer(s, { type: 'tick', dt: 1 }))).toBeLessThanOrEqual(
      1000 - FIRST_POP_MS,
    );
    s = reducer(s, { type: 'tick', dt: 1 });
    const up = s.holes.find((h) => h !== null)!;
    const first = planPop(s.seed, 0, 0);
    expect(s.holes[first.hole]).toEqual({ id: 0, kind: first.kind, until: first.at + first.upMs });
    s = reducer(s, { type: 'tick', dt: up.until - s.elapsedMs });
    expect(s.holes.some((h) => h?.id === up.id)).toBe(false);
  });

  it('hit-testing: a mole scores, a flower costs, an empty hole only counts a miss', () => {
    const [first, mole] = untilPop(run(start(['a']), [{ type: 'start' }]), 'mole');
    let s = reducer(first, { type: 'whack', hole: mole });
    expect(s.tally.a).toEqual({ hits: 1, decoys: 0, misses: 0 });
    expect(s.holes[mole]).toBeNull();
    expect(s.last).toMatchObject({ kind: 'hit', hole: mole });
    s = reducer(s, { type: 'whack', hole: mole }); // already gone
    expect(s.tally.a).toEqual({ hits: 1, decoys: 0, misses: 1 });
    const [withDecoy, decoy] = untilPop(s, 'decoy');
    s = reducer(withDecoy, { type: 'whack', hole: decoy });
    expect(s.tally.a).toEqual({ hits: 1, decoys: 1, misses: 1 });
    expect(selectScores(s)).toEqual({ a: 0 });
  });

  it('ignores whacks outside the grid', () => {
    const s = run(start(['a']), [{ type: 'start' }]);
    for (const hole of [-1, HOLES, 1.5, Number.NaN]) {
      expect(reducer(s, { type: 'whack', hole })).toBe(s);
    }
  });

  it('a pop expired by a tick can no longer be hit', () => {
    const [up, mole] = untilPop(run(start(['a']), [{ type: 'start' }]), 'mole');
    let s = reducer(up, { type: 'tick', dt: up.holes[mole]!.until - up.elapsedMs });
    s = reducer(s, { type: 'whack', hole: mole });
    expect(s.tally.a!.hits).toBe(0);
  });

  it('never shows two pops in one hole', () => {
    let s = run(start(['a'], 9), [{ type: 'start' }]);
    const ids = new Set<number>();
    for (let t = 0; t < TURN_MS - 100; t += 50) {
      s = reducer(s, { type: 'tick', dt: 50 });
      for (const h of s.holes) if (h) ids.add(h.id);
      expect(s.holes).toHaveLength(HOLES);
    }
    expect(ids.size).toBeGreaterThan(20);
  });

  it('a turn lasts TURN_MS; the countdown, then the next player, then the result', () => {
    let s = run(start(['a', 'b']), [{ type: 'start' }]);
    expect(secondsLeft(s)).toBe(TURN_MS / 1000);
    s = tickFor(s, TURN_MS - 1000, 100);
    expect(secondsLeft(s)).toBe(1);
    s = reducer(s, { type: 'tick', dt: 1000 });
    expect(selectCurrentPlayerId(s)).toBe('b');
    expect(s.phase).toBe('ready');
    expect(s.elapsedMs).toBe(0);
    expect(s.last).toMatchObject({ kind: 'timeup', playerId: 'a' });
    s = run(s, [{ type: 'start' }, { type: 'tick', dt: TURN_MS * 2 }]);
    expect(s.finished).toBe(true);
    expect(selectCurrentPlayerId(s)).toBeNull();
    expect(reducer(s, { type: 'start' })).toBe(s);
  });

  it('pause/resume: the engine only moves on ticks, so a paused turn resumes where it was', () => {
    const before = tickFor(run(start(['a']), [{ type: 'start' }]), 5000, 20);
    expect(secondsLeft(before)).toBe(25);
    // The view sends no ticks while paused; resuming continues from the same moment.
    const resumed = tickFor(before, 5000, 20);
    expect(resumed).toEqual(tickFor(run(start(['a']), [{ type: 'start' }]), 10_000, 20));
  });

  it('highest score wins, ties share, score never below zero, solo has no winner', () => {
    let s = run(start(['a', 'b']), [{ type: 'start' }]);
    s = perfectTurn(s);
    s = run(s, [{ type: 'start' }, { type: 'tick', dt: TURN_MS }]);
    const result = selectResult(s)!;
    expect(result.scores.a).toBeGreaterThan(20);
    expect(result.scores.b).toBe(0);
    expect(result.winnerIds).toEqual(['a']);

    let tie = run(start(['a', 'b']), [{ type: 'start' }]);
    tie = perfectTurn(run(perfectTurn(tie), [{ type: 'start' }]));
    expect(selectResult(tie)!.winnerIds).toEqual(['a', 'b']); // same schedule for everyone

    const [soloUp, decoy] = untilPop(run(start(['a']), [{ type: 'start' }]), 'decoy');
    const solo = run(soloUp, [
      { type: 'whack', hole: decoy },
      { type: 'tick', dt: TURN_MS },
    ]);
    expect(selectResult(solo)).toEqual({ winnerIds: [], scores: { a: 0 } });
  });
});
