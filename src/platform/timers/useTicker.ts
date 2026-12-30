import { useEffect, useRef } from 'react';
import { e2eTimeScale } from './testClock';

/**
 * Calls `onTick` every `intervalMs` while `running`. Game engines never read a clock: views use
 * this to send `tick` actions, and the engine counts them. Stopping (pause, phase change) clears
 * the interval; at most one partial tick is lost on resume.
 */
export function useTicker(onTick: () => void, intervalMs: number, running: boolean): void {
  const callback = useRef(onTick);
  useEffect(() => {
    callback.current = onTick;
  });
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => callback.current(), intervalMs * e2eTimeScale());
    return () => window.clearInterval(id);
  }, [running, intervalMs]);
}
