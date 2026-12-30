import type { GameOutcome, GameParticipant, GameRecord, Player, ProfileStats } from './types';

export const HISTORY_CAP = 300;

export type Aggregates = Record<string, ProfileStats>;

export const emptyStats = (): ProfileStats => ({ wins: 0, games: 0, points: 0, bestByGame: {} });

/** `bestByGame` key: the game id, or `gameId:variant` so variants never share a best. */
export const bestKey = (gameId: string, variant?: string): string =>
  variant ? `${gameId}:${variant}` : gameId;

/**
 * Natural comparable value for a participant: the metric when the game defines one, else the
 * score. For a lower-is-better metric a missing value means "not measured" (for example a player
 * who did not finish), so there is no value at all rather than a score that would read as a best.
 */
export function naturalValue(
  p: { score: number; metric?: number },
  lowerIsBetter?: boolean,
): number | undefined {
  if (p.metric !== undefined) return p.metric;
  return lowerIsBetter ? undefined : p.score;
}

function better(lowerIsBetter: boolean | undefined, a: number, b: number | undefined): boolean {
  if (b === undefined) return true;
  return lowerIsBetter ? a < b : a > b;
}

/**
 * Builds a record from a finished game. Guests and computer players are excluded.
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
  // Playing only against the computer counts as solo too, so an easy bot cannot farm wins.
  const humans = players.filter((p) => !p.bot);
  const solo = humans.length <= 1;
  const participants = humans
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
    ...(outcome.variant ? { variant: outcome.variant } : {}),
  };
}

/** True when a participant's value in this record beats their stored best (same game and variant). */
export function isPersonalBest(
  aggregates: Aggregates,
  record: Pick<GameRecord, 'gameId' | 'variant' | 'lowerIsBetter'>,
  participant: Pick<GameParticipant, 'profileId' | 'score' | 'metric'>,
): boolean {
  const value = naturalValue(participant, record.lowerIsBetter);
  const best =
    aggregates[participant.profileId]?.bestByGame[bestKey(record.gameId, record.variant)];
  return value !== undefined && best !== undefined && better(record.lowerIsBetter, value, best);
}

/** Applies a record to aggregates (pure). Aggregates are never trimmed by the history cap. */
export function applyRecord(aggregates: Aggregates, record: GameRecord): Aggregates {
  const next: Aggregates = { ...aggregates };
  const key = bestKey(record.gameId, record.variant);
  for (const p of record.participants) {
    const prev = next[p.profileId] ?? emptyStats();
    const value = naturalValue(p, record.lowerIsBetter);
    const best = prev.bestByGame[key];
    next[p.profileId] = {
      wins: prev.wins + (p.won ? 1 : 0),
      games: prev.games + 1,
      points: prev.points + p.score,
      bestByGame:
        value !== undefined && better(record.lowerIsBetter, value, best)
          ? { ...prev.bestByGame, [key]: value }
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
