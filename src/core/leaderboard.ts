import { naturalValue, type Aggregates } from './history';
import type { GameRecord } from './types';

export type Period = 'all' | 'month' | 'week';

export interface LeaderboardRow {
  profileId: string;
  name: string;
  wins: number;
  games: number;
  /** 0..1 */
  winRate: number;
  points: number;
  /** Best natural value in the selected game (per-game boards only). */
  best?: number;
}

const DAY = 24 * 60 * 60 * 1000;
const PERIOD_MS: Record<Exclude<Period, 'all'>, number> = { week: 7 * DAY, month: 30 * DAY };

export function periodCutoff(period: Period, now: number): number {
  return period === 'all' ? -Infinity : now - PERIOD_MS[period];
}

/** Wins, then win rate, then points, then name (stable and fair for uneven games played). */
export function compareRows(a: LeaderboardRow, b: LeaderboardRow): number {
  return (
    b.wins - a.wins || b.winRate - a.winRate || b.points - a.points || a.name.localeCompare(b.name)
  );
}

interface Input {
  records: readonly GameRecord[];
  aggregates: Aggregates;
  /** Current profile names; fall back to the name stored in records. */
  names: Record<string, string>;
  period: Period;
  now: number;
  gameId?: string;
  /** Per-game boards only: keep just this variant (for example one Memory board size). */
  variant?: string;
}

/** Variants recorded for a game, sorted; empty when the game has none. */
export function variantsOf(records: readonly GameRecord[], gameId: string): string[] {
  const set = new Set<string>();
  for (const r of records) if (r.gameId === gameId && r.variant) set.add(r.variant);
  return [...set].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}

/**
 * Overall all-time board reads the aggregates (so the history cap never loses totals).
 * Filtered or per-game boards are computed from the retained records.
 */
export function buildLeaderboard({
  records,
  aggregates,
  names,
  period,
  now,
  gameId,
  variant,
}: Input): LeaderboardRow[] {
  const rows: LeaderboardRow[] = [];
  if (period === 'all' && !gameId) {
    for (const [profileId, s] of Object.entries(aggregates)) {
      if (s.games === 0) continue;
      rows.push({
        profileId,
        name: names[profileId] ?? profileId,
        wins: s.wins,
        games: s.games,
        winRate: s.wins / s.games,
        points: s.points,
      });
    }
    return rows.sort(compareRows);
  }

  const cutoff = periodCutoff(period, now);
  const acc = new Map<string, LeaderboardRow>();
  for (const r of records) {
    if (r.finishedAt < cutoff || (gameId && r.gameId !== gameId)) continue;
    if (gameId && variant && r.variant !== variant) continue;
    for (const p of r.participants) {
      const row = acc.get(p.profileId) ?? {
        profileId: p.profileId,
        name: names[p.profileId] ?? p.name,
        wins: 0,
        games: 0,
        winRate: 0,
        points: 0,
      };
      row.games += 1;
      row.wins += p.won ? 1 : 0;
      row.points += p.score;
      if (gameId) {
        const lower = r.lowerIsBetter === true;
        const v = naturalValue(p, lower);
        if (v !== undefined && (row.best === undefined || (lower ? v < row.best : v > row.best)))
          row.best = v;
      }
      acc.set(p.profileId, row);
    }
  }
  for (const row of acc.values()) {
    row.winRate = row.wins / row.games;
    rows.push(row);
  }
  return rows.sort(compareRows);
}
