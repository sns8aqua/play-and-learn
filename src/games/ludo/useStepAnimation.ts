import { useEffect, useRef, useState } from 'react';
import type { LudoMove } from './engine';

const STEP_MS = 140;
const PAUSE_MS = 300;

/**
 * Plays the engine's move back one step at a time, then calls `onDone`. Returns the progress to
 * draw the moving token at (null when nothing moves). Under reduced motion the token jumps
 * straight to its square and the move settles at once.
 */
export function useStepAnimation(
  moving: LudoMove | null,
  reduceMotion: boolean,
  onDone: () => void,
  /** Wait this long before the token starts moving (the die is still tumbling). */
  startDelay: number,
): number | null {
  const [anim, setAnim] = useState<{ move: LudoMove | null; index: number }>({
    move: null,
    index: 0,
  });
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });

  useEffect(() => {
    if (!moving) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    if (reduceMotion) {
      timers.push(setTimeout(() => done.current(), 0));
    } else {
      const play = (index: number) => {
        setAnim({ move: moving, index });
        if (index >= moving.steps.length) {
          timers.push(setTimeout(() => done.current(), PAUSE_MS));
          return;
        }
        timers.push(setTimeout(() => play(index + 1), STEP_MS));
      };
      timers.push(setTimeout(() => play(1), startDelay));
    }
    return () => timers.forEach(clearTimeout);
  }, [moving, reduceMotion, startDelay]);

  if (!moving) return null;
  if (reduceMotion) return moving.to;
  const index = anim.move === moving ? anim.index : 0;
  return index === 0 ? moving.from : moving.steps[index - 1]!.to;
}
