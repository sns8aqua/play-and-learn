import { createJSONStorage, type PersistOptions } from 'zustand/middleware';
import { migrateState, SCHEMA_VERSION } from '@/core/migrations';
import { createBrowserAdapter, readValidated, requestPersistence } from '@/core/storage';
import { useNoticeStore } from './notices';

export const adapter = createBrowserAdapter(() =>
  typeof window === 'undefined' ? undefined : window.localStorage,
);

if (!adapter.persistent) {
  useNoticeStore
    .getState()
    .push(
      'Saving is turned off in this browser (private mode?). Scores will be lost when you close the page.',
    );
}

/**
 * Builds persist options with validated reads: corrupt or schema-invalid data is
 * quarantined and the store starts fresh, with a visible (non-blocking) notice.
 * `pick`/`merge` let a store validate and restore only its data fields.
 */
export function persistOptions<T, P>(
  store: string,
  isValid: (state: unknown) => state is P,
  partialize: (s: T) => P,
): Pick<PersistOptions<T, P>, 'name' | 'version' | 'storage' | 'partialize' | 'migrate'> {
  const name = `pal:v1:${store}`;
  return {
    name,
    version: SCHEMA_VERSION,
    partialize,
    migrate: (state, version) => migrateState(store, state, version) as P,
    storage: createJSONStorage<P>(() => ({
      getItem: (key) => {
        const raw = adapter.getItem(key);
        if (raw === null) return null;
        // Validate here so bad data never reaches the store; keep the envelope for persist.
        const res = readValidated(
          adapter,
          key,
          (s, v) => migrateState(store, s, v),
          isValid,
          Date.now(),
        );
        if (res.status === 'corrupt') {
          useNoticeStore
            .getState()
            .push(
              'Some saved data was damaged, so we started fresh. A copy was kept for recovery.',
            );
          return null;
        }
        return raw;
      },
      setItem: (key, value) => {
        try {
          adapter.setItem(key, value);
        } catch {
          useNoticeStore
            .getState()
            .push('Could not save your progress (storage is full or blocked).');
        }
      },
      removeItem: (key) => adapter.removeItem(key),
    })),
  };
}

let persistRequested = false;
/** Called after the first saved game. */
export function requestPersistenceOnce(): void {
  if (persistRequested || typeof navigator === 'undefined') return;
  persistRequested = true;
  void requestPersistence(navigator.storage);
}
