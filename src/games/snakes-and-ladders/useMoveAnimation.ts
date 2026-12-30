import { useEffect, useRef, useState } from 'react';
import type { Move } from './engine';

const STEP_MS = 110;
const JUMP_MS = 450;
const PAUSE_MS = 350;

/**
 * Plays the engine's move back one step at a time and calls `onDone` when it has finished.
 * Returns the square to draw the moving token on (null when nothing is moving).
 */
export function useMoveAnimation(
  moving: Move | null,
  reduceMotion: boolean,
  onDone: () => void,
  /** Wait this long before the token starts moving (the die is still tumbling). */
  startDelay = 0,
): number | null {
  const [anim, setAnim] = useState<{ move: Move | null; index: number }>({ move: null, index: 0 });
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });

  useEffect(() => {
    if (!moving) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const total = moving.steps.length;
    if (reduceMotion || total === 0) {
      timers.push(setTimeout(() => done.current(), reduceMotion ? 0 : startDelay + PAUSE_MS));
    } else {
      const play = (index: number) => {
        setAnim({ move: moving, index });
        if (index >= total) {
          timers.push(setTimeout(() => done.current(), PAUSE_MS));
          return;
        }
        const wait = moving.steps[index]!.kind === 'walk' ? STEP_MS : JUMP_MS;
        timers.push(setTimeout(() => play(index + 1), wait));
      };
      timers.push(setTimeout(() => play(1), startDelay + STEP_MS));
    }
    return () => timers.forEach(clearTimeout);
  }, [moving, reduceMotion, startDelay]);

  if (!moving) return null;
  if (reduceMotion) return moving.to;
  const index = anim.move === moving ? anim.index : 0;
  return index === 0 ? moving.from : moving.steps[index - 1]!.to;
}
