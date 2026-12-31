import { describe, expect, it } from 'vitest';
import {
  addPlay,
  addTime,
  dayKey,
  EMPTY_USAGE,
  formatDuration,
  recentDayKeys,
  summarizeUsage,
} from './usage';
import { isUsageData } from './validate';

const at = (d: number, h = 12) => new Date(2026, 11, d, h).getTime();
const MIN = 60_000;

describe('usage', () => {
  it('adds time to today and to the game being played', () => {
    let u = addTime(EMPTY_USAGE, at(30), 5 * MIN, null);
    u = addTime(u, at(30), 2 * MIN, 'chess');
    expect(u.days['2026-12-30']).toEqual({
      ms: 7 * MIN,
      games: { chess: { plays: 0, ms: 2 * MIN } },
    });
  });

  it('ignores zero, negative and non-finite time', () => {
    expect(addTime(EMPTY_USAGE, at(30), 0, null)).toBe(EMPTY_USAGE);
    expect(addTime(EMPTY_USAGE, at(30), -5, null)).toBe(EMPTY_USAGE);
    expect(addTime(EMPTY_USAGE, at(30), NaN, null)).toBe(EMPTY_USAGE);
  });

  it('stores at most the newest three days', () => {
    let u = addPlay(EMPTY_USAGE, at(26), 'a');
    u = addPlay(u, at(28), 'a');
    u = addPlay(u, at(30), 'a');
    expect(Object.keys(u.days).sort()).toEqual(['2026-12-26', '2026-12-28', '2026-12-30']);
    u = addPlay(u, at(31), 'a');
    expect(Object.keys(u.days).sort()).toEqual(['2026-12-28', '2026-12-30', '2026-12-31']);
  });

  it('never deletes newer days when the clock goes backwards', () => {
    let u = addPlay(EMPTY_USAGE, at(31), 'a');
    u = addPlay(u, at(20), 'a');
    expect(Object.keys(u.days).sort()).toEqual(['2026-12-20', '2026-12-31']);
  });

  it('lists recent days across a month and year boundary', () => {
    expect(recentDayKeys(new Date(2027, 0, 1, 9).getTime())).toEqual([
      '2027-01-01',
      '2026-12-31',
      '2026-12-30',
    ]);
    expect(dayKey(new Date(2026, 1, 5).getTime())).toBe('2026-02-05');
  });

  it('summarises days (with empty days) and ranks games by plays then time', () => {
    let u = addPlay(EMPTY_USAGE, at(31), 'b');
    u = addPlay(u, at(31), 'a');
    u = addPlay(u, at(30), 'a');
    u = addTime(u, at(31), 3 * MIN, 'b');
    const s = summarizeUsage(u, at(31));
    expect(s.days.map((d) => [d.key, d.ms, d.plays])).toEqual([
      ['2026-12-31', 3 * MIN, 2],
      ['2026-12-30', 0, 1],
      ['2026-12-29', 0, 0],
    ]);
    expect(s.games.map((g) => g.gameId)).toEqual(['a', 'b']);
    expect(s.totalMs).toBe(3 * MIN);
  });

  it('formats durations', () => {
    expect(formatDuration(0)).toBe('0 min');
    expect(formatDuration(20_000)).toBe('<1 min');
    expect(formatDuration(12 * MIN)).toBe('12 min');
    expect(formatDuration(65 * MIN)).toBe('1 h 5 min');
    expect(formatDuration(120 * MIN)).toBe('2 h');
  });

  it('validates stored usage and rejects bad shapes', () => {
    const good = addPlay(EMPTY_USAGE, at(31), 'a');
    expect(isUsageData(good)).toBe(true);
    expect(isUsageData({ days: { today: { ms: 1, games: {} } } })).toBe(false);
    expect(isUsageData({ days: { '2026-12-31': { ms: -1, games: {} } } })).toBe(false);
    expect(
      isUsageData({ days: { '2026-12-31': { ms: 1, games: { a: { plays: 'x', ms: 1 } } } } }),
    ).toBe(false);
    expect(isUsageData({ days: { '2026-12-31': { ms: 1e12, games: {} } } })).toBe(false);
    expect(isUsageData(null)).toBe(false);
  });
});
