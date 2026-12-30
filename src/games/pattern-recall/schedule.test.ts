import { describe, expect, it } from 'vitest';
import type { AgeGroup } from '@/core/types';
import { MAX_SEQUENCE } from './data/tiles';
import {
  MAX_FLASHES_PER_SECOND,
  MIN_FLASH_PERIOD_MS,
  SPEED_BY_AGE,
  maxFlashesInAnySecond,
  playbackSchedule,
} from './schedule';

const AGES = Object.keys(SPEED_BY_AGE) as AgeGroup[];
const sequenceOf = (n: number) => Array.from({ length: n }, (_, i) => i % 6);

describe('Pattern Recall playback schedule', () => {
  it('has a speed for every age group, slower for younger players', () => {
    expect(AGES).toEqual(['4-6', '7-9', '10-12', '13+', 'adult']);
    const periods = AGES.map((a) => SPEED_BY_AGE[a].onMs + SPEED_BY_AGE[a].gapMs);
    expect([...periods].sort((x, y) => y - x)).toEqual(periods);
  });

  it.each(AGES)('never flashes more than 3 times per second (WCAG 2.3.1) at %s speed', (age) => {
    const speed = SPEED_BY_AGE[age];
    expect(speed.onMs + speed.gapMs).toBeGreaterThanOrEqual(MIN_FLASH_PERIOD_MS);
    for (let n = 1; n <= MAX_SEQUENCE; n++) {
      const { flashes } = playbackSchedule(sequenceOf(n), speed);
      expect(maxFlashesInAnySecond(flashes)).toBeLessThanOrEqual(MAX_FLASHES_PER_SECOND);
      // Same tile twice in a row still has a dark pause between the two flashes.
      for (let i = 1; i < flashes.length; i++) {
        expect(flashes[i]!.at).toBeGreaterThan(flashes[i - 1]!.until);
      }
    }
  });

  it('clamps a speed that would be too fast', () => {
    const { flashes } = playbackSchedule(sequenceOf(20), { leadInMs: 0, onMs: 50, gapMs: 50 });
    expect(maxFlashesInAnySecond(flashes)).toBe(MAX_FLASHES_PER_SECOND);
    expect(flashes[1]!.at - flashes[0]!.at).toBe(MIN_FLASH_PERIOD_MS);
    const long = playbackSchedule(sequenceOf(5), { leadInMs: 0, onMs: 900, gapMs: 0 });
    for (let i = 1; i < long.flashes.length; i++) {
      expect(long.flashes[i]!.at).toBeGreaterThan(long.flashes[i - 1]!.until);
    }
  });

  it('lists every step in order with its tile and ends after the last flash', () => {
    const speed = SPEED_BY_AGE['7-9'];
    const p = playbackSchedule([2, 2, 0], speed);
    expect(p.flashes.map((f) => [f.step, f.tile])).toEqual([
      [0, 2],
      [1, 2],
      [2, 0],
    ]);
    expect(p.flashes[0]!.at).toBe(speed.leadInMs);
    expect(p.flashes[0]!.until - p.flashes[0]!.at).toBe(speed.onMs);
    expect(p.totalMs).toBe(p.flashes[2]!.until + speed.gapMs);
    expect(playbackSchedule([], speed)).toEqual({
      flashes: [],
      totalMs: speed.leadInMs + speed.gapMs,
    });
  });

  it('counts flashes in a window correctly', () => {
    const at = (ms: number) => ({ step: 0, tile: 0, at: ms, until: ms + 10 });
    expect(maxFlashesInAnySecond([])).toBe(0);
    expect(maxFlashesInAnySecond([at(0), at(300), at(600), at(900)])).toBe(4);
    expect(maxFlashesInAnySecond([at(0), at(334), at(668), at(1002)])).toBe(3);
  });
});
