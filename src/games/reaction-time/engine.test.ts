import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/rng';
import type { GameSettings, Player } from '@/core/types';
import {
  ATTEMPTS_PER_PLAYER,
  FALSE_START_PENALTY_MS,
  MAX_WAIT_MS,
  MIN_PLAUSIBLE_MS,
  MIN_WAIT_MS,
  RESULT_HOLD_MS,
  SLOW_MS,
  createInitialState,
  drawWait,
  judgeReaction,
  reducer,
  selectCurrentPlayerId,
  selectResult,
  selectScores,
  toneFor,
  type ReactionAction,
  type ReactionState,
  type Tone,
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

function start(ids: string[], seed = 1) {
  const rng = createRng(seed);
  const state = createInitialState({ players: ids.map(player), settings, rng });
  return { rng, state };
}

const run = (s: ReactionState, actions: ReactionAction[], rng = createRng(9)) =>
  actions.reduce((acc, a) => reducer(acc, a, { rng }), s);

/** One complete try with a valid reaction of `ms`. */
const hit = (ms: number): ReactionAction[] => [
  { type: 'arm' },
  { type: 'signal' },
  { type: 'tap', ms },
];

describe('Reaction Time engine', () => {
  it('starts ready with the first player and no tries', () => {
    const { state } = start(['a', 'b']);
    expect(state.phase).toBe('ready');
    expect(selectCurrentPlayerId(state)).toBe('a');
    expect(selectScores(state)).toEqual({ a: 0, b: 0 });
    expect(selectResult(state)).toBeNull();
  });

  it('a try goes ready -> waiting -> signal -> ready and records the reaction', () => {
    const { state, rng } = start(['a']);
    const armed = reducer(state, { type: 'arm' }, { rng });
    expect(armed.phase).toBe('waiting');
    expect(armed.waitMs).toBeGreaterThanOrEqual(MIN_WAIT_MS);
    const shown = reducer(armed, { type: 'signal' }, { rng });
    expect(shown.phase).toBe('signal');
    const done = reducer(shown, { type: 'tap', ms: 287.6 }, { rng });
    expect(done.phase).toBe('ready');
    expect(done.attempts.a).toEqual([{ kind: 'hit', ms: 288 }]);
    expect(done.last).toMatchObject({ playerId: 'a', attempt: { kind: 'hit', ms: 288 }, n: 1 });
  });

  it('pressing while waiting is a false start with a penalty', () => {
    const { state } = start(['a']);
    const s = run(state, [{ type: 'arm' }, { type: 'early' }]);
    expect(s.attempts.a).toEqual([{ kind: 'early' }]);
    expect(s.phase).toBe('ready');
  });

  it('validates plausible reaction bounds', () => {
    expect(judgeReaction(MIN_PLAUSIBLE_MS - 1)).toEqual({ kind: 'early' });
    expect(judgeReaction(0)).toEqual({ kind: 'early' });
    expect(judgeReaction(MIN_PLAUSIBLE_MS)).toEqual({ kind: 'hit', ms: MIN_PLAUSIBLE_MS });
    expect(judgeReaction(SLOW_MS - 1)).toEqual({ kind: 'hit', ms: SLOW_MS - 1 });
    expect(judgeReaction(SLOW_MS)).toEqual({ kind: 'slow' });
    expect(judgeReaction(99_999)).toEqual({ kind: 'slow' });
    for (const bad of [-1, Number.NaN, Number.POSITIVE_INFINITY, '200' as unknown as number]) {
      expect(judgeReaction(bad)).toBeNull();
    }
  });

  it('ignores invalid reactions and out-of-phase actions', () => {
    const { state } = start(['a']);
    expect(run(state, [{ type: 'signal' }])).toEqual(state);
    expect(run(state, [{ type: 'tap', ms: 200 }])).toEqual(state);
    expect(run(state, [{ type: 'early' }])).toEqual(state);
    const shown = run(state, [{ type: 'arm' }, { type: 'signal' }]);
    expect(run(shown, [{ type: 'tap', ms: Number.NaN }])).toEqual(shown);
    expect(run(shown, [{ type: 'arm' }])).toEqual(shown);
    expect(run(shown, [{ type: 'early' }])).toEqual(shown);
  });

  it('cancel (pause) voids the try without recording it', () => {
    const { state } = start(['a']);
    const s = run(state, [{ type: 'arm' }, { type: 'signal' }, { type: 'cancel' }]);
    expect(s.phase).toBe('ready');
    expect(s.attempts.a).toEqual([]);
    expect(s.last).toMatchObject({ playerId: 'a', attempt: null });
    expect(run(state, [{ type: 'cancel' }])).toEqual(state);
  });

  it('passes the turn after five tries and finishes after the last player', () => {
    const { state } = start(['a', 'b']);
    let s = state;
    for (let i = 0; i < ATTEMPTS_PER_PLAYER; i++) s = run(s, hit(200));
    expect(selectCurrentPlayerId(s)).toBe('b');
    expect(s.finished).toBe(false);
    for (let i = 0; i < ATTEMPTS_PER_PLAYER; i++) s = run(s, hit(300));
    expect(s.finished).toBe(true);
    expect(selectCurrentPlayerId(s)).toBeNull();
    expect(run(s, [{ type: 'arm' }])).toBe(s);
  });

  it('lowest average wins; false starts and slow tries count as penalty times', () => {
    const { state } = start(['a', 'b']);
    let s = state;
    for (const ms of [200, 220, 240, 260, 280]) s = run(s, hit(ms));
    s = run(s, [{ type: 'arm' }, { type: 'early' }]);
    s = run(s, [{ type: 'arm' }, { type: 'signal' }, { type: 'tap', ms: SLOW_MS }]);
    for (const ms of [150, 150, 150]) s = run(s, hit(ms));
    const result = selectResult(s)!;
    const bAvg = Math.round((FALSE_START_PENALTY_MS + SLOW_MS + 450) / 5);
    expect(result.metrics).toEqual({ a: 240, b: bAvg });
    expect(result.metricLabel).toBe('Average ms');
    expect(result.lowerIsBetter).toBe(true);
    expect(result.winnerIds).toEqual(['a']);
    expect(result.scores).toEqual({ a: 76, b: 31 });
  });

  it('equal averages share the win; solo play has no winner', () => {
    const { state } = start(['a', 'b']);
    let s = state;
    for (let i = 0; i < 2 * ATTEMPTS_PER_PLAYER; i++) s = run(s, hit(250));
    expect(selectResult(s)!.winnerIds).toEqual(['a', 'b']);
    let solo = start(['a']).state;
    for (let i = 0; i < ATTEMPTS_PER_PLAYER; i++) solo = run(solo, hit(250));
    expect(selectResult(solo)).toMatchObject({ winnerIds: [], metrics: { a: 250 } });
  });

  it('waits are seeded and deterministic per seed, within bounds', () => {
    const a = createRng(42);
    const b = createRng(42);
    const waits = Array.from({ length: 500 }, () => drawWait(a));
    expect(Array.from({ length: 500 }, () => drawWait(b))).toEqual(waits);
    expect(Math.min(...waits)).toBeGreaterThanOrEqual(MIN_WAIT_MS);
    expect(Math.max(...waits)).toBeLessThanOrEqual(MAX_WAIT_MS);
    expect(new Set(waits).size).toBeGreaterThan(100); // not predictable
  });
});

/**
 * Photosensitivity (WCAG 2.3.1): nothing may flash more than 3 times in any second. The pad's
 * tone changes only on these events; this replays the fastest possible player (react at the
 * plausible minimum, start again the moment the hold ends) and the worst masher (false start
 * immediately after every Start) and counts tone changes in every 1-second window.
 */
describe('Reaction Time signal flash rate', () => {
  function timeline(seed: number, style: 'fastest' | 'masher'): [number, Tone][] {
    const rng = createRng(seed);
    let s = createInitialState({ players: [player('a'), player('b')], settings, rng });
    let t = 0;
    const out: [number, Tone][] = [[0, toneFor(s.phase)]];
    const apply = (a: ReactionAction, at: number) => {
      const before = toneFor(s.phase);
      s = reducer(s, a, { rng });
      t = at;
      if (toneFor(s.phase) !== before) out.push([t, toneFor(s.phase)]);
    };
    while (!s.finished) {
      apply({ type: 'arm' }, t);
      if (style === 'masher') {
        apply({ type: 'early' }, t + 1);
      } else {
        apply({ type: 'signal' }, t + s.waitMs);
        apply({ type: 'tap', ms: MIN_PLAUSIBLE_MS }, t + MIN_PLAUSIBLE_MS);
      }
      t += RESULT_HOLD_MS; // the pad ignores Start until the hold has passed
    }
    return out;
  }

  const maxChangesPerSecond = (events: [number, Tone][]) => {
    const times = events.slice(1).map(([at]) => at);
    let max = 0;
    for (let i = 0; i < times.length; i++) {
      const inWindow = times.filter((x) => x >= times[i]! && x < times[i]! + 1000).length;
      max = Math.max(max, inWindow);
    }
    return max;
  };

  it.each([1, 2, 3, 99])('stays well under 3 flashes per second (seed %i)', (seed) => {
    for (const style of ['fastest', 'masher'] as const) {
      const changes = maxChangesPerSecond(timeline(seed, style));
      // 3 flashes = 6 opposing changes; the pad never exceeds 2 changes in any second.
      expect(changes).toBeLessThanOrEqual(2);
    }
  });

  it('the signal waits and hold are long enough by construction', () => {
    expect(MIN_WAIT_MS).toBeGreaterThanOrEqual(1000);
    expect(RESULT_HOLD_MS).toBeGreaterThanOrEqual(1000);
  });
});
