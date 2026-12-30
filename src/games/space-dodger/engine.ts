import { createRng } from '@/core/rng';
import { advanceTurn } from '@/core/turns';
import type { GameOutcome, GameSettings, Player, Rng } from '@/core/types';

/**
 * Rules: players take turns flying one run each; asteroids fall on a seeded schedule that gets
 * faster and denser the longer you survive. One touch ends the run. Longest survival wins (solo
 * has no winner). Everyone flies the same asteroid field (one seed per game). Calm mode is
 * slower with fewer asteroids and keeps its own bests (variant "Calm").
 *
 * Two layers, both pure: `stepRun` advances one fixed STEP_MS of a run with the steering input,
 * so the view can simulate locally at frame rate without re-rendering the session; when the run
 * ends the view sends its input log and the session reducer REPLAYS it (`replayRun`), so the
 * engine, not the view, decides how long the player survived.
 */
export const STEP_MS = 1000 / 60;
/** Field coordinates: x in [0, 1] (the width), y in [0, FIELD_H] downwards. */
export const FIELD_H = 4 / 3;
export const SHIP_R = 0.045;
export const SHIP_Y = FIELD_H - 0.12;
/** Field widths per second. */
export const SHIP_SPEED = 0.9;
/** Collisions use 80% of the radii, so a visual near miss is a miss. */
export const HIT_SLACK = 0.8;
export const FIRST_SPAWN_MS = 600;
/** A run ends by itself after 5 minutes (keeps turns fair and replays bounded). */
export const MAX_RUN_STEPS = 5 * 60 * 60;
/** One long frame advances at most this many steps (no spiral after a hitch). */
export const MAX_STEPS_PER_ADVANCE = 240;
export const MAX_LOG_ENTRIES = 20_000;

export type Mode = 'normal' | 'calm';
export type Dir = -1 | 0 | 1;

interface Tuning {
  /** Fall speed in field units per second at the start, gain per second survived, cap. */
  speed: number;
  speedGain: number;
  speedMax: number;
  /** Gap between asteroids (ms) at the start, shrink per second survived, floor. */
  gapMs: number;
  gapGain: number;
  gapMinMs: number;
  rMin: number;
  rMax: number;
}

export const TUNING: Record<Mode, Tuning> = {
  normal: {
    speed: 0.4,
    speedGain: 0.012,
    speedMax: 1.1,
    gapMs: 850,
    gapGain: 9,
    gapMinMs: 260,
    rMin: 0.04,
    rMax: 0.085,
  },
  calm: {
    speed: 0.25,
    speedGain: 0.005,
    speedMax: 0.6,
    gapMs: 1400,
    gapGain: 6,
    gapMinMs: 650,
    rMin: 0.04,
    rMax: 0.07,
  },
};

export interface Rock {
  id: number;
  x: number;
  y: number;
  r: number;
  /** Fall speed, field units per second. */
  v: number;
}

export interface Run {
  seed: number;
  mode: Mode;
  steps: number;
  shipX: number;
  rocks: Rock[];
  spawned: number;
  nextSpawnStep: number;
  dodged: number;
  /** Steering during the last step. */
  dir: Dir;
  /** [step, dir] whenever the steering changed: all the input a replay needs. */
  log: [number, Dir][];
  over: boolean;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
/** Independent seed per asteroid: the schedule is a pure function of (seed, index, time). */
const mix = (seed: number, index: number) => (seed ^ Math.imul(index + 1, 0x9e3779b1)) >>> 0;

export function createRun(seed: number, mode: Mode): Run {
  return {
    seed,
    mode,
    steps: 0,
    shipX: 0.5,
    rocks: [],
    spawned: 0,
    nextSpawnStep: Math.round(FIRST_SPAWN_MS / STEP_MS),
    dodged: 0,
    dir: 0,
    log: [],
    over: false,
  };
}

/** Asteroid `index`, spawned after `seconds` of survival, and the steps until the next one. */
export function spawnRock(seed: number, index: number, mode: Mode, seconds: number) {
  const t = TUNING[mode];
  const rng = createRng(mix(seed, index));
  const r = lerp(t.rMin, t.rMax, rng.next());
  const rock: Rock = {
    id: index,
    r,
    x: r + rng.next() * (1 - 2 * r),
    y: -r,
    v: Math.min(t.speedMax, t.speed + t.speedGain * seconds) * (0.85 + 0.3 * rng.next()),
  };
  const gap = Math.max(t.gapMinMs, t.gapMs - t.gapGain * seconds) * (0.6 + 0.8 * rng.next());
  return { rock, gapSteps: Math.max(1, Math.round(gap / STEP_MS)) };
}

const touches = (rock: Rock, shipX: number) =>
  Math.hypot(rock.x - shipX, rock.y - SHIP_Y) < (rock.r + SHIP_R) * HIT_SLACK;

/** One fixed step of STEP_MS with steering `dir`. Pure. */
export function stepRun(run: Run, dir: Dir): Run {
  if (run.over) return run;
  const dt = STEP_MS / 1000;
  const log: [number, Dir][] = dir !== run.dir ? [...run.log, [run.steps, dir]] : run.log;
  const shipX = clamp(run.shipX + dir * SHIP_SPEED * dt, SHIP_R, 1 - SHIP_R);
  let dodged = run.dodged;
  const rocks: Rock[] = [];
  for (const rock of run.rocks) {
    const y = rock.y + rock.v * dt;
    if (y - rock.r > FIELD_H) dodged++;
    else rocks.push({ ...rock, y });
  }
  let { spawned, nextSpawnStep } = run;
  if (run.steps >= nextSpawnStep) {
    const { rock, gapSteps } = spawnRock(run.seed, spawned, run.mode, (run.steps * STEP_MS) / 1000);
    rocks.push(rock);
    spawned++;
    nextSpawnStep = run.steps + gapSteps;
  }
  const steps = run.steps + 1;
  const over = rocks.some((rock) => touches(rock, shipX)) || steps >= MAX_RUN_STEPS;
  return { ...run, steps, shipX, rocks, spawned, nextSpawnStep, dodged, dir, log, over };
}

/**
 * Fixed-timestep accumulator: adds a frame's `dtMs` to the carried time and runs whole steps.
 * Returns the new run and the time left over for the next frame.
 */
export function advanceRun(run: Run, carryMs: number, dtMs: number, dir: Dir) {
  let carry = carryMs + Math.max(0, dtMs);
  let out = run;
  let n = 0;
  while (carry >= STEP_MS && !out.over && n < MAX_STEPS_PER_ADVANCE) {
    out = stepRun(out, dir);
    carry -= STEP_MS;
    n++;
  }
  if (out.over || n === MAX_STEPS_PER_ADVANCE) carry = 0;
  return { run: out, carryMs: carry };
}

/** Validates an input log from the view: [step, dir] pairs with strictly increasing steps. */
export function parseLog(value: unknown): [number, Dir][] | null {
  if (!Array.isArray(value) || value.length > MAX_LOG_ENTRIES) return null;
  const out: [number, Dir][] = [];
  let prev = -1;
  for (const entry of value) {
    if (!Array.isArray(entry) || entry.length !== 2) return null;
    const [step, dir] = entry as unknown[];
    if (!Number.isInteger(step) || (step as number) <= prev || (step as number) >= MAX_RUN_STEPS) {
      return null;
    }
    if (dir !== -1 && dir !== 0 && dir !== 1) return null;
    prev = step as number;
    out.push([prev, dir]);
  }
  return out;
}

/** Re-runs a whole run from its seed and input log until it ends. */
export function replayRun(seed: number, mode: Mode, log: readonly [number, Dir][]): Run {
  let run = createRun(seed, mode);
  let dir: Dir = 0;
  let i = 0;
  while (!run.over) {
    if (i < log.length && log[i]![0] === run.steps) dir = log[i++]![1];
    run = stepRun(run, dir);
  }
  return run;
}

export const secondsOf = (steps: number) => (steps * STEP_MS) / 1000;
/** One decimal, for display and the metric. */
export const tenthsOf = (steps: number) => Math.round(secondsOf(steps) * 10) / 10;

// ---- Session layer --------------------------------------------------------------------------

export interface DodgerState {
  order: string[];
  turn: number;
  /** 'mode': the first player picks Normal or Calm for everyone. */
  phase: 'mode' | 'play';
  mode: Mode | null;
  seed: number;
  /** Steps survived per player; null until they have flown. */
  survived: Record<string, number | null>;
  last: { playerId: string; steps: number; n: number } | null;
  finished: boolean;
}

export type DodgerAction = { type: 'chooseMode'; mode: Mode } | { type: 'finishRun'; log: unknown };

export function createInitialState(ctx: {
  players: Player[];
  settings: GameSettings;
  rng: Rng;
}): DodgerState {
  if (ctx.players.length < 1) throw new RangeError('Space Dodger needs at least 1 player');
  const ids = ctx.players.map((p) => p.id);
  return {
    order: ids,
    turn: 0,
    phase: 'mode',
    mode: null,
    seed: ctx.rng.int(2 ** 31),
    survived: Object.fromEntries(ids.map((id) => [id, null])),
    last: null,
    finished: false,
  };
}

export function reducer(state: DodgerState, action: DodgerAction): DodgerState {
  if (state.finished) return state;
  switch (action.type) {
    case 'chooseMode':
      if (state.phase !== 'mode' || (action.mode !== 'normal' && action.mode !== 'calm')) {
        return state;
      }
      return { ...state, phase: 'play', mode: action.mode };
    case 'finishRun': {
      if (state.phase !== 'play' || !state.mode) return state;
      const log = parseLog(action.log);
      if (!log) return state;
      const steps = replayRun(state.seed, state.mode, log).steps;
      const player = state.order[state.turn]!;
      const lastPlayer = state.turn === state.order.length - 1;
      return {
        ...state,
        survived: { ...state.survived, [player]: steps },
        turn: lastPlayer ? state.turn : advanceTurn(state.turn, state.order.length),
        last: { playerId: player, steps, n: (state.last?.n ?? 0) + 1 },
        finished: lastPlayer,
      };
    }
    default:
      return assertNever(action);
  }
}

function assertNever(x: never): never {
  throw new Error(`Unhandled action ${JSON.stringify(x)}`);
}

export const selectCurrentPlayerId = (s: DodgerState): string | null =>
  s.finished ? null : s.order[s.turn]!;

/** Points: whole seconds survived. */
export const selectScores = (s: DodgerState): Record<string, number> =>
  Object.fromEntries(s.order.map((id) => [id, Math.floor(secondsOf(s.survived[id] ?? 0))]));

export function selectResult(s: DodgerState): GameOutcome | null {
  if (!s.finished) return null;
  const steps = s.order.map((id) => s.survived[id] ?? 0);
  const best = Math.max(...steps);
  return {
    winnerIds: s.order.length === 1 ? [] : s.order.filter((_, i) => steps[i] === best),
    scores: selectScores(s),
    metricLabel: 'Seconds survived',
    metrics: Object.fromEntries(s.order.map((id, i) => [id, tenthsOf(steps[i]!)])),
    // Calm runs are slower and sparser: they keep their own personal bests.
    ...(s.mode === 'calm' ? { variant: 'Calm' } : {}),
  };
}
