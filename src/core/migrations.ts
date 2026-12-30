/** Current persisted schema version for every store (key prefix `pal:v1:`). */
export const SCHEMA_VERSION = 1;

/**
 * Migration stub. Each future schema bump adds a `from < N` step here that upgrades the
 * persisted state in place. Unknown (newer) versions are returned untouched and then
 * rejected by the validators, which quarantines them.
 */
export function migrateState(_store: string, state: unknown, fromVersion: number): unknown {
  if (fromVersion >= SCHEMA_VERSION) return state;
  // from < 1: no earlier schemas exist; nothing to upgrade yet.
  return state;
}
