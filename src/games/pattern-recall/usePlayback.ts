import { useEffect, useRef, useState } from 'react';
import { playbackSchedule, type Flash, type PlaybackSpeed } from './schedule';

interface Options {
  /** True while the engine is in the 'watch' phase and motion is allowed. */
  active: boolean;
  /** Changes on every new playback (the engine's `round`). */
  round: number;
  sequence: readonly number[];
  speed: PlaybackSpeed;
  onFlash: (flash: Flash) => void;
  onDone: () => void;
}

/**
 * Runs the pure playback schedule with timers and returns the flash that is lit now. Timers are
 * cleared when the round changes or the view unmounts.
 */
export function usePlayback({ active, round, sequence, speed, onFlash, onDone }: Options) {
  const [lit, setLit] = useState<{ round: number; flash: Flash } | null>(null);
  const callbacks = useRef({ onFlash, onDone, sequence, speed });
  useEffect(() => {
    callbacks.current = { onFlash, onDone, sequence, speed };
  });

  useEffect(() => {
    if (!active) return;
    const { flashes, totalMs } = playbackSchedule(
      callbacks.current.sequence,
      callbacks.current.speed,
    );
    const timers = flashes.flatMap((flash) => [
      setTimeout(() => {
        setLit({ round, flash });
        callbacks.current.onFlash(flash);
      }, flash.at),
      setTimeout(() => setLit(null), flash.until),
    ]);
    timers.push(setTimeout(() => callbacks.current.onDone(), totalMs));
    return () => timers.forEach(clearTimeout);
  }, [active, round]);

  return active && lit?.round === round ? lit.flash : null;
}
