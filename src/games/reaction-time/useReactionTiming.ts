import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useAutoPause } from '@/components/arcade/useAutoPause';
import { useFrameLoop } from '@/components/arcade/useFrameLoop';
import { RESULT_HOLD_MS, SLOW_MS, type ReactionAction, type ReactionState } from './engine';

/** Event time stamps share `performance.now()`'s origin in browsers; fall back if one does not. */
function pressTime(timeStamp: number): number {
  const now = performance.now();
  return timeStamp > 0 && timeStamp <= now + 1000 ? timeStamp : now;
}

/**
 * The clock side of Reaction Time: counts the (pausable) wait with the frame loop and reports
 * `signal` when it has elapsed, records when the signal was painted, measures the press, reports
 * a slow try after SLOW_MS, voids a try when the game is paused (hidden tab or a session dialog)
 * and holds the pad for RESULT_HOLD_MS after each try.
 */
export function useReactionTiming(state: ReactionState, act: (a: ReactionAction) => void) {
  const paused = useAutoPause();
  const waited = useRef(0);
  const shownAt = useRef<number | null>(null);
  const lastN = state.last?.n ?? 0;
  const [releasedN, setReleasedN] = useState(0);
  const holding = lastN !== 0 && lastN !== releasedN;
  const { phase, waitMs } = state;

  useEffect(() => {
    if (lastN === 0) return;
    const timer = setTimeout(() => setReleasedN(lastN), RESULT_HOLD_MS);
    return () => clearTimeout(timer);
  }, [lastN]);

  useFrameLoop(phase === 'waiting' && !paused, (dt) => {
    waited.current += dt;
    if (waited.current >= waitMs) act({ type: 'signal' });
  });

  useEffect(() => {
    if (paused && phase !== 'ready') act({ type: 'cancel' });
  }, [paused, phase, act]);

  useLayoutEffect(() => {
    if (phase !== 'signal') {
      shownAt.current = null;
      return;
    }
    // A frame callback scheduled from the commit runs just before the paint that shows the signal.
    const frame = requestAnimationFrame(() => {
      shownAt.current = performance.now();
    });
    const slow = setTimeout(() => act({ type: 'tap', ms: SLOW_MS }), SLOW_MS);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(slow);
    };
  }, [phase, act]);

  function press(timeStamp: number) {
    if (phase === 'ready') {
      if (holding || paused) return;
      waited.current = 0;
      act({ type: 'arm' });
    } else if (phase === 'waiting') {
      act({ type: 'early' });
    } else {
      const start = shownAt.current;
      // Pressed before the signal was even painted: that is anticipation (0 ms => false start).
      act({ type: 'tap', ms: start === null ? 0 : Math.max(0, pressTime(timeStamp) - start) });
    }
  }

  return { holding, press };
}
