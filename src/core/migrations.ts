import { isObject } from './validate';

/**
 * Current persisted schema version for every store and for backup files (key prefix `pal:v1:`
 * is a namespace and does not change). History:
 * - 1: initial schema.
 * - 2: bests can be kept per variant (`bestByGame` key `gameId:variant`, Phase 13).
 */
export const SCHEMA_VERSION = 2;

/**
 * Games whose old (version 1) best mixed variants. Memory Match stored one "fewest moves" best
 * across every board size, which cannot be split afterwards, so it is dropped: the next game of
 * each size starts a clean per-size best. Points, wins and game counts are untouched.
 */
export const MIXED_V1_BESTS: readonly string[] = ['memory-match'];

function dropMixedBests(history: unknown): unknown {
  if (!isObject(history) || !isObject(history.aggregates)) return history;
  const aggregates: Record<string, unknown> = {};
  for (const [id, stats] of Object.entries(history.aggregates)) {
    if (!isObject(stats) || !isObject(stats.bestByGame)) {
      aggregates[id] = stats;
      continue;
    }
    const bestByGame = Object.fromEntries(
      Object.entries(stats.bestByGame).filter(([key]) => !MIXED_V1_BESTS.includes(key)),
    );
    aggregates[id] = { ...stats, bestByGame };
  }
  return { ...history, aggregates };
}

/**
 * Upgrades persisted state (or the matching part of a backup) from `fromVersion`. Pure: the
 * input is never mutated. Unknown (newer) versions are returned untouched and then rejected by
 * the validators, which quarantines them. Every step is covered by a snapshot test.
 */
export function migrateState(store: string, state: unknown, fromVersion: number): unknown {
  if (fromVersion >= SCHEMA_VERSION) return state;
  let next = state;
  if (fromVersion < 2 && store === 'history') next = dropMixedBests(next);
  return next;
}
