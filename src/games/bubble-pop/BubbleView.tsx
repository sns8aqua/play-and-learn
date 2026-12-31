import { useEffect, useMemo, useRef, useState } from 'react';
import { Star } from 'lucide-react';
import { useAutoPause } from '@/components/arcade/useAutoPause';
import { useFrameLoop } from '@/components/arcade/useFrameLoop';
import type { GameViewProps } from '@/core/types';
import { useReduceMotion } from '@/platform/motion/useMotion';
import {
  ensureTargets,
  initialBubbles,
  popBubble,
  stepBubbles,
  PER_ROUND,
  ROUNDS,
  type BubbleAction,
  type BubbleState,
  type Bubbles,
  type Colour,
} from './engine';

const HEX: Record<Colour, string> = {
  red: '#ef4444',
  blue: '#3b82f6',
  yellow: '#facc15',
  green: '#22c55e',
  pink: '#ec4899',
};
const NAME: Record<Colour, string> = {
  red: 'red',
  blue: 'blue',
  yellow: 'yellow',
  green: 'green',
  pink: 'pink',
};
/** Field units -> CSS length. The field is a size container, so 100cqw is its width. */
const u = (v: number) => `${v * 100}cqw`;

interface Burst {
  key: number;
  x: number;
  y: number;
  r: number;
  colour: Colour;
}

export function BubbleView({ state, dispatch, paused }: GameViewProps<BubbleState, BubbleAction>) {
  const target = state.targets[Math.min(state.round, ROUNDS - 1)]!;
  const reduce = useReduceMotion();
  const autoPaused = useAutoPause();
  const [field, setField] = useState<Bubbles>(() => initialBubbles(state.seed, target));
  const [bursts, setBursts] = useState<Burst[]>([]);
  const [wobble, setWobble] = useState<number | null>(null);
  const burstKey = useRef(0);
  // A new round asks for a new colour: show enough bubbles of it right away (pure, no effect).
  const bubbles = useMemo(() => ensureTargets(field.bubbles, target), [field.bubbles, target]);

  useFrameLoop(!paused && !autoPaused && !state.finished, (dt) => {
    // Slower with reduced motion: still playable, much calmer.
    setField((f) => stepBubbles(f, reduce ? dt * 0.35 : dt, state.seed, target));
  });

  const burstTimer = useRef<number[]>([]);
  useEffect(() => {
    const timers = burstTimer.current;
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, []);

  function pop(id: number) {
    const b = bubbles.find((x) => x.id === id);
    if (!b) return;
    dispatch(state.playerId, { type: 'pop', colour: b.colour });
    if (b.colour !== target) {
      setWobble(id);
      burstTimer.current.push(window.setTimeout(() => setWobble(null), 400));
      return;
    }
    const key = (burstKey.current += 1);
    setBursts((bs) => [...bs, { key, x: b.x, y: b.y, r: b.r, colour: b.colour }]);
    burstTimer.current.push(
      window.setTimeout(() => setBursts((bs) => bs.filter((x) => x.key !== key)), 350),
    );
    setField((f) => popBubble(f, id, state.seed, target));
  }

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-3">
      <div
        role="status"
        className="flex items-center justify-center gap-3 rounded-card bg-surface p-3 text-center text-xl font-bold shadow-card"
      >
        <span
          aria-hidden
          className="inline-block size-9 shrink-0 rounded-full ring-4 ring-white"
          style={{ background: HEX[target] }}
        />
        Pop the {NAME[target]} bubbles!
      </div>
      <div className="flex items-center justify-center gap-1.5" aria-label="Progress">
        {Array.from({ length: PER_ROUND }, (_, i) => (
          <Star
            key={i}
            size={28}
            aria-hidden
            className={i < state.popped ? 'fill-amber-400 text-amber-500' : 'text-slate-300'}
          />
        ))}
        <span className="ml-2 text-sm font-bold text-muted">
          {Math.min(state.round + 1, ROUNDS)} of {ROUNDS}
        </span>
      </div>
      <div
        data-testid="bubble-field"
        className="relative mx-auto aspect-[3/4] w-[min(100%,60dvh)] touch-manipulation select-none overflow-hidden rounded-card bg-sky-100 shadow-card [container-type:size]"
      >
        {bubbles.map((b) => (
          <button
            key={b.id}
            type="button"
            aria-label={`${NAME[b.colour]} bubble`}
            onClick={() => pop(b.id)}
            className={`absolute top-0 left-0 rounded-full border-0 p-0 ring-2 ring-white/70 ${wobble === b.id ? 'pal-wobble' : ''}`}
            style={{
              width: u(2 * b.r),
              height: u(2 * b.r),
              transform: `translate3d(${u(b.x - b.r)}, ${u(b.y - b.r)}, 0)`,
              background: `radial-gradient(circle at 32% 28%, #fff 0, ${HEX[b.colour]} 38%, ${HEX[b.colour]} 100%)`,
              opacity: 0.92,
            }}
          />
        ))}
        {bursts.map((b) => (
          <span
            key={b.key}
            aria-hidden
            className="pal-burst pointer-events-none absolute top-0 left-0 rounded-full border-4"
            style={{
              width: u(2 * b.r),
              height: u(2 * b.r),
              borderColor: HEX[b.colour],
              transform: `translate3d(${u(b.x - b.r)}, ${u(b.y - b.r)}, 0)`,
            }}
          />
        ))}
      </div>
    </div>
  );
}
