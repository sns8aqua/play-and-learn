/**
 * Device usage for the last few days: time in the app and plays per game. Pure functions; the
 * caller passes timestamps (never reads a clock) so everything here is deterministic.
 * Only DAYS_KEPT local days are ever stored, so the saved data stays tiny.
 */

export const DAYS_KEPT = 3;
/** Sanity limits so a damaged or hand-edited file can never grow without bound. */
export const MAX_DAY_MS = 24 * 60 * 60 * 1000;
export const MAX_GAMES_PER_DAY = 100;
export const MAX_PLAYS = 100_000;

export interface GameUsage {
  plays: number;
  ms: number;
}
export interface DayUsage {
  /** Time the app was open and visible. */
  ms: number;
  games: Record<string, GameUsage>;
}
export interface UsageData {
  /** Keyed by local date, `YYYY-MM-DD`. */
  days: Record<string, DayUsage>;
}

export const EMPTY_USAGE: UsageData = { days: {} };

const pad = (n: number) => String(n).padStart(2, '0');

/** Local calendar date of a timestamp, `YYYY-MM-DD`. */
export function dayKey(at: number): string {
  const d = new Date(at);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** The kept day keys, newest first: today, yesterday, the day before. */
export function recentDayKeys(now: number, count = DAYS_KEPT): string[] {
  const base = new Date(now);
  return Array.from({ length: count }, (_, i) =>
    dayKey(new Date(base.getFullYear(), base.getMonth(), base.getDate() - i, 12).getTime()),
  );
}

/**
 * Keeps the newest DAYS_KEPT stored days. Going by the newest keys (not by "now") means a device
 * clock that jumps backwards can never delete newer data.
 */
function prune(data: UsageData): UsageData {
  const keep = Object.keys(data.days).sort().reverse().slice(0, DAYS_KEPT);
  return { days: Object.fromEntries(keep.map((k) => [k, data.days[k]!])) };
}

function update(data: UsageData, now: number, change: (day: DayUsage) => DayUsage): UsageData {
  const key = dayKey(now);
  const day = data.days[key] ?? { ms: 0, games: {} };
  return prune({ days: { ...data.days, [key]: change(day) } });
}

/** Adds `ms` of open-app time to today, and to `gameId` when a game was being played. */
export function addTime(
  data: UsageData,
  now: number,
  ms: number,
  gameId: string | null,
): UsageData {
  if (!(ms > 0)) return data;
  return update(data, now, (day) => {
    const games = { ...day.games };
    if (gameId && (gameId in games || Object.keys(games).length < MAX_GAMES_PER_DAY)) {
      const g = games[gameId] ?? { plays: 0, ms: 0 };
      games[gameId] = { ...g, ms: Math.min(g.ms + ms, MAX_DAY_MS) };
    }
    return { ms: Math.min(day.ms + ms, MAX_DAY_MS), games };
  });
}

/** Counts one started game. */
export function addPlay(data: UsageData, now: number, gameId: string): UsageData {
  return update(data, now, (day) => {
    if (!(gameId in day.games) && Object.keys(day.games).length >= MAX_GAMES_PER_DAY) return day;
    const g = day.games[gameId] ?? { plays: 0, ms: 0 };
    return {
      ...day,
      games: { ...day.games, [gameId]: { ...g, plays: Math.min(g.plays + 1, MAX_PLAYS) } },
    };
  });
}

export interface DaySummary {
  key: string;
  ms: number;
  plays: number;
}
export interface GameSummary {
  gameId: string;
  plays: number;
  ms: number;
}
export interface UsageSummary {
  /** One entry per kept day, newest first, including days with no use. */
  days: DaySummary[];
  totalMs: number;
  /** Most played first (ties: more time, then id). */
  games: GameSummary[];
}

export function summarizeUsage(data: UsageData, now: number): UsageSummary {
  const keys = recentDayKeys(now);
  const days = keys.map((key) => {
    const d = data.days[key];
    const plays = d ? Object.values(d.games).reduce((n, g) => n + g.plays, 0) : 0;
    return { key, ms: d?.ms ?? 0, plays };
  });
  const byGame = new Map<string, GameSummary>();
  for (const key of keys) {
    for (const [gameId, g] of Object.entries(data.days[key]?.games ?? {})) {
      const prev = byGame.get(gameId) ?? { gameId, plays: 0, ms: 0 };
      byGame.set(gameId, { gameId, plays: prev.plays + g.plays, ms: prev.ms + g.ms });
    }
  }
  const games = [...byGame.values()].sort(
    (a, b) => b.plays - a.plays || b.ms - a.ms || a.gameId.localeCompare(b.gameId),
  );
  return { days, totalMs: days.reduce((n, d) => n + d.ms, 0), games };
}

/** "<1 min", "12 min", "1 h 5 min". */
export function formatDuration(ms: number): string {
  const min = Math.round(ms / 60_000);
  if (ms > 0 && min < 1) return '<1 min';
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}
