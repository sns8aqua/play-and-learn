import { useEffect } from 'react';
import { useSessionStore } from './stores/sessionStore';
import { useUsageStore } from './stores/usageStore';

/** One save a minute while the app is open: cheap on the battery and on storage. */
export const FLUSH_MS = 60_000;
/** A flush never credits more than this, so a frozen or throttled timer cannot invent hours. */
const MAX_CREDIT_MS = 2 * FLUSH_MS;

/**
 * Counts the time the app is open and visible (and which game was on screen). Nothing runs
 * while the tab is hidden, so it adds no background work.
 */
export function useUsageTracker(): void {
  useEffect(() => {
    let since: number | null = null;
    let timer: number | undefined;

    const flush = () => {
      if (since === null) return;
      const now = Date.now();
      const ms = Math.min(Math.max(now - since, 0), MAX_CREDIT_MS);
      since = now;
      const gameId = useSessionStore.getState().session?.game.id ?? null;
      useUsageStore.getState().addTime(now, ms, gameId);
    };
    const start = () => {
      if (since !== null) return;
      since = Date.now();
      timer = window.setInterval(flush, FLUSH_MS);
    };
    const stop = () => {
      flush();
      since = null;
      window.clearInterval(timer);
    };
    const onVisibility = () => (document.visibilityState === 'hidden' ? stop() : start());

    if (document.visibilityState !== 'hidden') start();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', stop);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', stop);
      stop();
    };
  }, []);
}
