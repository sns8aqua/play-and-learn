import { useRef, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react';

/** A click this soon after a pointer/key press is the same press and is swallowed. */
const SAME_PRESS_MS = 1000;

/**
 * Fast-reacting press handlers for arcade buttons. A normal `click` fires on pointer-up (and on
 * key-up for Space), which adds lag a reaction game would measure, so presses are taken on
 * pointer-down and key-down. The click that follows is swallowed; a click without a preceding
 * press (screen reader activation) still counts. `onTap` receives the event time stamp, which
 * shares its origin with `performance.now()`.
 */
export function useTapHandlers(onTap: (timeStamp: number) => void) {
  const lastPress = useRef<number | null>(null);
  return {
    onPointerDown(e: PointerEvent<HTMLElement>) {
      if (e.button !== 0) return;
      lastPress.current = e.timeStamp;
      onTap(e.timeStamp);
    },
    onKeyDown(e: KeyboardEvent<HTMLElement>) {
      if (e.key !== ' ' && e.key !== 'Enter') return;
      e.preventDefault();
      if (e.repeat) return;
      lastPress.current = e.timeStamp;
      onTap(e.timeStamp);
    },
    onClick(e: MouseEvent<HTMLElement>) {
      const prev = lastPress.current;
      lastPress.current = null;
      if (prev !== null && e.timeStamp - prev < SAME_PRESS_MS) return;
      onTap(e.timeStamp);
    },
  };
}
