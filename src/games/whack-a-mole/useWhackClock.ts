import { useEffect, useRef } from 'react';
import { useAutoPause } from '@/components/arcade/useAutoPause';
import { useFrameLoop } from '@/components/arcade/useFrameLoop';
import { useSound } from '@/platform/sound/useSound';
import { HOLES, nextEventIn, type WhackAction, type WhackState } from './engine';

/** Longest gap between ticks, so the countdown stays smooth even when nothing pops. */
const MAX_TICK_GAP_MS = 250;

/**
 * Drives a turn: accumulates frame time and sends one `tick` when the next on-screen change is
 * due (the engine says when), so the session re-renders at event rate, not 60 times a second.
 * Stops while paused (hidden tab, session dialog). Also maps number keys 1-9 to holes.
 */
export function useWhackClock(state: WhackState, act: (a: WhackAction) => void): boolean {
  const paused = useAutoPause();
  const playing = state.phase === 'playing' && !state.finished;
  const pending = useRef(0);
  const turnKey = `${state.turn}:${state.seed}`;
  // The latest `act` for the key listener, which only re-subscribes when play starts or stops.
  const actRef = useRef(act);
  useEffect(() => {
    actRef.current = act;
  });

  useEffect(() => {
    pending.current = 0;
  }, [turnKey]);

  useFrameLoop(playing && !paused, (dt) => {
    pending.current += dt;
    if (pending.current >= Math.min(nextEventIn(state), MAX_TICK_GAP_MS)) {
      const step = pending.current;
      pending.current = 0;
      act({ type: 'tick', dt: step });
    }
  });

  useEffect(() => {
    if (!playing || paused) return;
    function onKey(e: KeyboardEvent) {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target instanceof Element && e.target.closest('input, textarea, select')) return;
      const n = Number(e.key);
      if (Number.isInteger(n) && n >= 1 && n <= HOLES) {
        e.preventDefault();
        actRef.current({ type: 'whack', hole: n - 1 });
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [playing, paused]);

  useWhackSounds(state);
  return paused;
}

function useWhackSounds(state: WhackState) {
  const { play } = useSound();
  const seen = useRef(state.last?.n ?? 0);
  useEffect(() => {
    const n = state.last?.n ?? 0;
    if (n === seen.current) return;
    seen.current = n;
    if (state.last?.kind === 'hit') play('correct');
    else if (state.last?.kind === 'decoy') play('incorrect');
  }, [state.last, play]);
}
