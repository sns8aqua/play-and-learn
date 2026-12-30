import { useEffect, useRef, useState } from 'react';
import { useAutoPause } from '@/components/arcade/useAutoPause';
import { useFrameLoop } from '@/components/arcade/useFrameLoop';
import { advanceRun, createRun, type Mode, type Run } from './engine';
import { useDodgerInput } from './useDodgerInput';

export type RunStatus = 'ready' | 'running' | 'over';

/**
 * Local simulation of one run: the pure fixed-step engine at frame rate, kept in this component
 * so only the field re-renders per frame (never the session shell). Paused by the in-game Pause
 * (button or P), by any open session dialog and by a hidden tab; a hidden tab also latches the
 * in-game pause, so coming back never resumes before the player is ready.
 */
export function useDodgerRun(seed: number, mode: Mode) {
  const [run, setRun] = useState<Run>(() => createRun(seed, mode));
  const [started, setStarted] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const autoPaused = useAutoPause();
  const live = useRef(run);
  const carry = useRef(0);
  const status: RunStatus = run.over ? 'over' : started ? 'running' : 'ready';
  const paused = status === 'running' && (userPaused || autoPaused);
  const togglePause = () => setUserPaused((p) => !p);
  const input = useDodgerInput(status === 'running', togglePause);

  useFrameLoop(status === 'running' && !paused, (dt) => {
    const next = advanceRun(live.current, carry.current, dt, input.dirFor(live.current.shipX));
    carry.current = next.carryMs;
    if (next.run !== live.current) {
      live.current = next.run;
      setRun(next.run);
    }
  });

  useEffect(() => {
    if (status !== 'running') return;
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') setUserPaused(true);
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [status]);

  return {
    run,
    status,
    paused,
    start: () => setStarted(true),
    input,
    togglePause,
    resume: () => setUserPaused(false),
  };
}
