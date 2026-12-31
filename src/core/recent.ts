import { recentDayKeys, type UsageData } from './usage';

/**
 * Games started on this device in the kept days, for "Play again": today's first, then
 * yesterday's, and so on; within a day the most played first. `now` is injected (pure).
 */
export function recentlyPlayed(
  usage: UsageData,
  now: number,
  isPlayable: (gameId: string) => boolean,
  max = 4,
): string[] {
  const out: string[] = [];
  for (const day of recentDayKeys(now)) {
    const ranked = Object.entries(usage.days[day]?.games ?? {})
      .filter(([, g]) => g.plays > 0)
      .sort(([a, ga], [b, gb]) => gb.plays - ga.plays || a.localeCompare(b))
      .map(([id]) => id);
    for (const id of ranked) {
      if (out.includes(id) || !isPlayable(id)) continue;
      out.push(id);
      if (out.length === max) return out;
    }
  }
  return out;
}
