import { act } from '@testing-library/react';
import { vi } from 'vitest';

/**
 * Manual requestAnimationFrame for tests of real-time views: nothing runs until `advance(ms)`,
 * which delivers frames of `step` ms (time stamps grow by `step` each frame).
 */
export function installFrames() {
  let now = 0;
  let nextId = 1;
  let queue = new Map<number, FrameRequestCallback>();
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    const id = nextId++;
    queue.set(id, cb);
    return id;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => {
    queue.delete(id);
  });
  return {
    /** Runs frames covering `ms` of time (16 ms each by default). */
    advance(ms: number, step = 16) {
      for (let t = 0; t < ms; t += step) {
        now += step;
        const due = queue;
        queue = new Map();
        act(() => {
          for (const cb of due.values()) cb(now);
        });
      }
    },
    pending: () => queue.size,
    restore: () => vi.unstubAllGlobals(),
  };
}

/** Pretends the tab was hidden (or shown again) and tells listeners. */
export function setHidden(hidden: boolean) {
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => (hidden ? 'hidden' : 'visible'),
  });
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
}
