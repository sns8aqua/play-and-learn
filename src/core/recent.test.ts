import { describe, expect, it } from 'vitest';
import { recentlyPlayed } from './recent';
import { dayKey, type UsageData } from './usage';

const NOW = new Date(2026, 11, 31, 15).getTime();
const day = (back: number) => dayKey(new Date(2026, 11, 31 - back, 12).getTime());
const g = (plays: number) => ({ plays, ms: plays * 60_000 });
const all = () => true;

describe('recentlyPlayed', () => {
  it('is empty on a fresh device', () => {
    expect(recentlyPlayed({ days: {} }, NOW, all)).toEqual([]);
  });

  it("puts today's games first, most played first, then earlier days, without repeats", () => {
    const usage: UsageData = {
      days: {
        [day(0)]: { ms: 1, games: { ludo: g(1), 'flag-challenge': g(3) } },
        [day(1)]: { ms: 1, games: { ludo: g(5), 'connect-four': g(2) } },
        [day(2)]: { ms: 1, games: { 'memory-match': g(1), 'tic-tac-toe': g(4) } },
      },
    };
    expect(recentlyPlayed(usage, NOW, all)).toEqual([
      'flag-challenge',
      'ludo',
      'connect-four',
      'tic-tac-toe',
    ]);
    expect(recentlyPlayed(usage, NOW, all, 2)).toEqual(['flag-challenge', 'ludo']);
  });

  it('skips games with time but no plays, and games that are not playable', () => {
    const usage: UsageData = {
      days: { [day(0)]: { ms: 1, games: { gone: g(9), idle: g(0), ludo: g(1) } } },
    };
    expect(recentlyPlayed(usage, NOW, (id) => id !== 'gone')).toEqual(['ludo']);
  });

  it('ignores days older than the kept window', () => {
    const usage: UsageData = { days: { [day(5)]: { ms: 1, games: { ludo: g(1) } } } };
    expect(recentlyPlayed(usage, NOW, all)).toEqual([]);
  });
});
