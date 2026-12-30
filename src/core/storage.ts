/** Storage seam: swap for IndexedDB/cloud later without touching stores. */
export interface StorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  /** False when data will not survive a reload (in-memory fallback). */
  readonly persistent: boolean;
}

export const KEY_PREFIX = 'pal:v1:';
export const CORRUPT_PREFIX = 'pal:corrupt:';

export function createMemoryAdapter(): StorageAdapter {
  const map = new Map<string, string>();
  return {
    persistent: false,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
}

/** Wraps localStorage; falls back to memory when unavailable (private mode, blocked, quota 0). */
export function createBrowserAdapter(getStorage: () => Storage | undefined): StorageAdapter {
  try {
    const ls = getStorage();
    if (!ls) return createMemoryAdapter();
    const probe = `${KEY_PREFIX}probe`;
    ls.setItem(probe, '1');
    ls.removeItem(probe);
    return {
      persistent: true,
      getItem: (k) => ls.getItem(k),
      setItem: (k, v) => ls.setItem(k, v),
      removeItem: (k) => ls.removeItem(k),
    };
  } catch {
    return createMemoryAdapter();
  }
}

/** Moves unreadable data aside as `pal:corrupt:<ts>` so it can be recovered by hand. */
export function quarantine(adapter: StorageAdapter, key: string, raw: string, now: number): string {
  let id = `${CORRUPT_PREFIX}${now}`;
  let n = 1;
  while (adapter.getItem(id) !== null) id = `${CORRUPT_PREFIX}${now}-${n++}`;
  try {
    adapter.setItem(id, JSON.stringify({ key, raw }));
  } catch {
    /* quota or blocked: dropping the bad data is still better than crashing */
  }
  try {
    adapter.removeItem(key);
  } catch {
    /* ignore */
  }
  return id;
}

export type ReadResult<T> =
  { status: 'missing' } | { status: 'ok'; value: T } | { status: 'corrupt'; quarantinedAs: string };

/**
 * Reads a persisted envelope `{ state, version }`, migrates and validates the state.
 * Anything unreadable is quarantined.
 */
export function readValidated<T>(
  adapter: StorageAdapter,
  key: string,
  migrate: (state: unknown, version: number) => unknown,
  isValid: (state: unknown) => state is T,
  now: number,
): ReadResult<T> {
  let raw: string | null;
  try {
    raw = adapter.getItem(key);
  } catch {
    return { status: 'missing' };
  }
  if (raw === null) return { status: 'missing' };
  try {
    const env: unknown = JSON.parse(raw);
    if (
      typeof env === 'object' &&
      env !== null &&
      'state' in env &&
      'version' in env &&
      typeof env.version === 'number'
    ) {
      const state = migrate(env.state, env.version);
      if (isValid(state)) return { status: 'ok', value: state };
    }
  } catch {
    /* fall through to quarantine */
  }
  return { status: 'corrupt', quarantinedAs: quarantine(adapter, key, raw, now) };
}

/** Asks the browser not to evict our data. Safe to call repeatedly; never throws. */
export async function requestPersistence(
  storage: Pick<StorageManager, 'persist'> | undefined,
): Promise<boolean> {
  try {
    return (await storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}
