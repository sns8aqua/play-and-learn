import { useEffect, useRef } from 'react';
import { arcadeSpeed } from './testSpeed';

/**
 * Longest real frame we pass on. A hitch (or a backgrounded tab that still got a frame) must
 * never turn into one giant jump in game time.
 */
export const MAX_FRAME_MS = 100;

/**
 * Calls `onFrame(dtMs)` once per animation frame while `running`. The first frame after starting
 * (or resuming) only takes a timestamp, so time spent paused never counts. Engines receive `dt`
 * as data; this hook is the only place that reads the animation clock.
 */
export function useFrameLoop(running: boolean, onFrame: (dtMs: number) => void): void {
  const callback = useRef(onFrame);
  useEffect(() => {
    callback.current = onFrame;
  });

  useEffect(() => {
    if (!running) return;
    let last: number | null = null;
    let id = 0;
    const loop = (now: number) => {
      if (last !== null) {
        const dt = Math.min(Math.max(now - last, 0), MAX_FRAME_MS) * arcadeSpeed();
        if (dt > 0) callback.current(dt);
      }
      last = now;
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, [running]);
}
