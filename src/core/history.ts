import type { GameOutcome, GameRecord, Player, ProfileStats } from './types';

export const HISTORY_CAP = 300;

export type Aggregates = Record<string, ProfileStats>;

export const emptyStats = (): ProfileStats => ({ wins: 0, games: 0, points: 0, bestByGame: {} });

/** Natural comparable value for a participant: metric when the game defines one, else score. */
const natural = (p: { score: number; metric?: number }) => p.metric ?? p.score;

function better(lowerIsBetter: boolean | undefined, a: number, b: number | undefined): boolean {
  if (b === undefined) return true;
  return lowerIsBetter ? a < b : a > b;
}

/**
 * Builds a record from a finished game. Guests are excluded.
 * Returns null when no saved profile took part (nothing to record).
 */
export function buildRecord(
  gameId: string,
  players: readonly Player[],
  outcome: GameOutcome,
  id: string,
  finishedAt: number,
): GameRecord | null {
  // Solo play has nobody to beat: never a win (ARCHITECTURE 9b). Single source of this rule.
  const solo = players.length === 1;
  const participants = players
    .filter((p) => p.profileId !== undefined)
    .map((p) => ({
      profileId: p.profileId!,
      name: p.name,
      score: outcome.scores[p.id] ?? 0,
      won: !solo && outcome.winnerIds.includes(p.id),
      ...(outcome.metrics?.[p.id] !== undefined ? { metric: outcome.metrics[p.id]! } : {}),
    }));
  if (participants.length === 0) return null;
  return {
    id,
    gameId,
    finishedAt,
    participants,
    ...(outcome.metricLabel ? { metricLabel: outcome.metricLabel } : {}),
    ...(outcome.lowerIsBetter ? { lowerIsBetter: true } : {}),
  };
}

/** True when this record's value for a profile beats their stored best for the game. */
export function isPersonalBest(
  aggregates: Aggregates,
  gameId: string,
  profileId: string,
  value: number,
  lowerIsBetter?: boolean,
): boolean {
  const best = aggregates[profileId]?.bestByGame[gameId];
  return best !== undefined && better(lowerIsBetter, value, best);
}

/** Applies a record to aggregates (pure). Aggregates are never trimmed by the history cap. */
export function applyRecord(aggregates: Aggregates, record: GameRecord): Aggregates {
  const next: Aggregates = { ...aggregates };
  for (const p of record.participants) {
    const prev = next[p.profileId] ?? emptyStats();
    const value = natural(p);
    const best = prev.bestByGame[record.gameId];
    next[p.profileId] = {
      wins: prev.wins + (p.won ? 1 : 0),
      games: prev.games + 1,
      points: prev.points + p.score,
      bestByGame: better(record.lowerIsBetter, value, best)
        ? { ...prev.bestByGame, [record.gameId]: value }
        : prev.bestByGame,
    };
  }
  return next;
}

/** Appends a record, keeping only the newest HISTORY_CAP. */
export function appendCapped(records: readonly GameRecord[], record: GameRecord): GameRecord[] {
  const all = [...records, record];
  return all.length > HISTORY_CAP ? all.slice(all.length - HISTORY_CAP) : all;
}

/** Removes everything about a profile (used when a profile is deleted). */
export function removeProfileData(
  records: readonly GameRecord[],
  aggregates: Aggregates,
  profileId: string,
): { records: GameRecord[]; aggregates: Aggregates } {
  const rest = { ...aggregates };
  delete rest[profileId];
  return {
    aggregates: rest,
    records: records
      .map((r) => ({ ...r, participants: r.participants.filter((p) => p.profileId !== profileId) }))
      .filter((r) => r.participants.length > 0),
  };
}
