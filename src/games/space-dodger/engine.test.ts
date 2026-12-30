import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/rng';
import type { GameSettings, Player } from '@/core/types';
import {
  FIRST_SPAWN_MS,
  MAX_RUN_STEPS,
  MAX_STEPS_PER_ADVANCE,
  SHIP_R,
  SHIP_SPEED,
  SHIP_Y,
  STEP_MS,
  advanceRun,
  createInitialState,
  createRun,
  parseLog,
  reducer,
  replayRun,
  selectCurrentPlayerId,
  selectResult,
  selectScores,
  spawnRock,
  stepRun,
  type Dir,
  type DodgerState,
  type Mode,
  type Run,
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

/** Flies a run with seeded random steering in 60 Hz frames until it ends (like the view). */
function fly(seed: number, mode: Mode, frameMs = 1000 / 60, inputSeed = 5): Run {
  const steer = createRng(inputSeed);
  let run = createRun(seed, mode);
  let carry = 0;
  let dir: Dir = 0;
  for (let frame = 0; !run.over; frame++) {
    if (frame % 20 === 0) dir = ([-1, 0, 1] as const)[steer.int(3)]!;
    ({ run, carryMs: carry } = advanceRun(run, carry, frameMs, dir));
  }
  return run;
}

describe('Space Dodger run (fixed-step)', () => {
  it('starts centred with no asteroids; the first spawns on schedule', () => {
    let run = createRun(1, 'normal');
    expect(run).toMatchObject({ steps: 0, shipX: 0.5, rocks: [], over: false });
    const first = Math.round(FIRST_SPAWN_MS / STEP_MS);
    for (let i = 0; i < first; i++) run = stepRun(run, 0);
    expect(run.rocks).toHaveLength(0);
    run = stepRun(run, 0);
    expect(run.rocks).toHaveLength(1);
    expect(run.rocks[0]!.y).toBeLessThan(0); // enters from above
  });

  it('steers at SHIP_SPEED and stops at the edges', () => {
    const run = stepRun(createRun(1, 'normal'), 1);
    expect(run.shipX).toBeCloseTo(0.5 + (SHIP_SPEED * STEP_MS) / 1000, 10);
    let left = createRun(1, 'normal');
    for (let i = 0; i < 120; i++) left = stepRun({ ...left, rocks: [] }, -1);
    expect(left.shipX).toBe(SHIP_R);
  });

  it('a touching asteroid ends the run; a near miss does not', () => {
    const base = createRun(1, 'normal');
    const rock = { id: 99, x: 0.5, y: SHIP_Y - 0.05, r: 0.05, v: 0.5 };
    expect(stepRun({ ...base, rocks: [rock] }, 0).over).toBe(true);
    const wide = { ...rock, x: 0.5 + SHIP_R + rock.r + 0.01 };
    expect(stepRun({ ...base, rocks: [wide] }, 0).over).toBe(false);
  });

  it('counts asteroids that fall past the bottom as dodged', () => {
    const base = createRun(1, 'normal');
    const gone = { id: 1, x: 0.1, y: 10, r: 0.05, v: 0.5 };
    const run = stepRun({ ...base, rocks: [gone] }, 0);
    expect(run.rocks).toHaveLength(0);
    expect(run.dodged).toBe(1);
  });

  it('is deterministic per seed, and different seeds give different fields', () => {
    expect(fly(7, 'normal')).toEqual(fly(7, 'normal'));
    expect(fly(7, 'normal').rocks).not.toEqual(fly(8, 'normal').rocks);
  });

  it('frame rate does not change the outcome (30, 60 and 144 Hz, same steering)', () => {
    const still = (frameMs: number) => {
      let run = createRun(3, 'normal');
      let carry = 0;
      while (!run.over) ({ run, carryMs: carry } = advanceRun(run, carry, frameMs, 0));
      return run;
    };
    const at60 = still(1000 / 60);
    expect(still(1000 / 30)).toEqual(at60);
    expect(still(1000 / 144)).toEqual(at60);
  });

  it('difficulty rises with time, and calm mode is slower and sparser', () => {
    const avg = (mode: Mode, seconds: number) => {
      const xs = Array.from({ length: 300 }, (_, i) => spawnRock(i, 0, mode, seconds));
      return {
        v: xs.reduce((s, x) => s + x.rock.v, 0) / xs.length,
        gap: xs.reduce((s, x) => s + x.gapSteps, 0) / xs.length,
      };
    };
    expect(avg('normal', 60).v).toBeGreaterThan(avg('normal', 0).v);
    expect(avg('normal', 60).gap).toBeLessThan(avg('normal', 0).gap);
    expect(avg('calm', 30).v).toBeLessThan(avg('normal', 30).v);
    expect(avg('calm', 30).gap).toBeGreaterThan(avg('normal', 30).gap);
  });

  it('accumulates frame time and runs whole steps only', () => {
    const run = createRun(1, 'normal');
    const a = advanceRun(run, 0, 10, 0);
    expect(a.run.steps).toBe(0);
    const b = advanceRun(a.run, a.carryMs, 10, 0);
    expect(b.run.steps).toBe(1);
    expect(b.carryMs).toBeCloseTo(20 - STEP_MS, 10);
    const huge = advanceRun(run, 0, 60_000, 0);
    expect(huge.run.steps).toBeLessThanOrEqual(MAX_STEPS_PER_ADVANCE);
    expect(huge.carryMs).toBe(0);
  });

  it('pause/resume: no time, no steps; resuming continues the same run', () => {
    const mid = advanceRun(createRun(4, 'calm'), 0, 2000, 0);
    expect(advanceRun(mid.run, mid.carryMs, 0, 0).run).toBe(mid.run);
    const resumed = advanceRun(mid.run, mid.carryMs, 1000, 0);
    const straight = advanceRun(createRun(4, 'calm'), 0, 3000, 0);
    expect(Math.abs(resumed.run.steps - straight.run.steps)).toBeLessThanOrEqual(1);
  });

  it('records steering changes and a replay of the log reproduces the run exactly', () => {
    const run = fly(11, 'normal');
    expect(run.log.length).toBeGreaterThan(2);
    expect(replayRun(11, 'normal', run.log)).toEqual(run);
    expect(replayRun(11, 'calm', fly(11, 'calm').log)).toEqual(fly(11, 'calm'));
  });

  it('a run always ends, at the latest after MAX_RUN_STEPS', () => {
    const almost = { ...createRun(1, 'calm'), steps: MAX_RUN_STEPS - 1, nextSpawnStep: 1e9 };
    expect(stepRun(almost, 0).over).toBe(true);
  });

  it('validates the input log', () => {
    expect(parseLog([])).toEqual([]);
    expect(
      parseLog([
        [0, 1],
        [5, -1],
        [9, 0],
      ]),
    ).toEqual([
      [0, 1],
      [5, -1],
      [9, 0],
    ]);
    for (const bad of [
      null,
      'x',
      [[1]],
      [[1, 2]],
      [[-1, 1]],
      [[1.5, 1]],
      [
        [3, 1],
        [3, 0],
      ],
      [
        [5, 1],
        [2, 0],
      ],
      [[MAX_RUN_STEPS, 1]],
      [{ 0: 1, 1: 1 }],
      Array.from({ length: 20_001 }, (_, i) => [i, 0]),
    ]) {
      expect(parseLog(bad)).toBeNull();
    }
  });
});

describe('Space Dodger session', () => {
  const start = (ids: string[], seed = 2) =>
    createInitialState({ players: ids.map(player), settings, rng: createRng(seed) });
  const chooseCalm = (s: DodgerState) => reducer(s, { type: 'chooseMode', mode: 'calm' });

  it('the first player picks the mode for everyone; nothing else happens before', () => {
    const s = start(['a', 'b']);
    expect(s.phase).toBe('mode');
    expect(reducer(s, { type: 'finishRun', log: [] })).toBe(s);
    expect(reducer(s, { type: 'chooseMode', mode: 'fast' as Mode })).toBe(s);
    const picked = chooseCalm(s);
    expect(picked).toMatchObject({ phase: 'play', mode: 'calm' });
    expect(chooseCalm(picked)).toBe(picked);
  });

  it('replays the reported log: the engine, not the view, decides the survival time', () => {
    const s = chooseCalm(start(['a', 'b']));
    const local = fly(s.seed, 'calm');
    const next = reducer(s, { type: 'finishRun', log: local.log });
    expect(next.survived.a).toBe(local.steps);
    expect(selectCurrentPlayerId(next)).toBe('b');
    expect(next.last).toMatchObject({ playerId: 'a', steps: local.steps });
    expect(reducer(s, { type: 'finishRun', log: 'nonsense' })).toBe(s);
  });

  it('longest flight wins; calm keeps its own bests; solo has no winner', () => {
    let s = chooseCalm(start(['a', 'b']));
    s = reducer(s, { type: 'finishRun', log: [] }); // a sits still
    const b = fly(s.seed, 'calm', 1000 / 60, 77);
    s = reducer(s, { type: 'finishRun', log: b.log });
    expect(s.finished).toBe(true);
    expect(reducer(s, { type: 'finishRun', log: [] })).toBe(s);
    const result = selectResult(s)!;
    const aSteps = s.survived.a!;
    const bSteps = s.survived.b!;
    expect(result.winnerIds).toEqual(
      aSteps >= bSteps ? (aSteps === bSteps ? ['a', 'b'] : ['a']) : ['b'],
    );
    expect(result.metricLabel).toBe('Seconds survived');
    expect(result.lowerIsBetter).toBeUndefined();
    expect(result.variant).toBe('Calm');
    expect(result.metrics!.a).toBeCloseTo((aSteps * STEP_MS) / 1000, 1);
    expect(selectScores(s).a).toBe(Math.floor((aSteps * STEP_MS) / 1000));

    let solo = reducer(start(['a']), { type: 'chooseMode', mode: 'normal' });
    solo = reducer(solo, { type: 'finishRun', log: [] });
    const soloResult = selectResult(solo)!;
    expect(soloResult.winnerIds).toEqual([]);
    expect(soloResult.variant).toBeUndefined();
  });
});
