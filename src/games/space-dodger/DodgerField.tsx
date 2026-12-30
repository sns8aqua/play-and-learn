import { memo, type PointerEvent } from 'react';
import { Rocket } from 'lucide-react';
import { SHIP_R, SHIP_Y, type Rock } from './engine';

/** Fixed decorative stars (they never move: no extra motion). */
const STARS = [
  [0.12, 0.1],
  [0.8, 0.18],
  [0.35, 0.42],
  [0.9, 0.6],
  [0.22, 0.78],
  [0.6, 0.95],
  [0.48, 0.2],
  [0.7, 1.15],
] as const;

/** Field units -> CSS length. The field is a size container, so 100cqw is its width. */
const u = (v: number) => `${v * 100}cqw`;

interface Props {
  rocks: Rock[];
  shipX: number;
  crashed: boolean;
  handlers: {
    onPointerDown: (e: PointerEvent<HTMLElement>) => void;
    onPointerMove: (e: PointerEvent<HTMLElement>) => void;
    onPointerUp: () => void;
    onPointerCancel: () => void;
  };
}

/**
 * DOM/CSS renderer. Everything is absolutely positioned and moved with `transform` only, so a
 * frame is composite-only: no layout reads or writes per frame (no layout thrash).
 */
export function DodgerField({ rocks, shipX, crashed, handlers }: Props) {
  return (
    <div
      role="img"
      aria-label="Space field: your rocket at the bottom, asteroids falling from the top"
      data-ship-x={shipX.toFixed(3)}
      {...handlers}
      className="relative mx-auto aspect-[3/4] w-[min(100%,46dvh)] touch-none select-none overflow-hidden rounded-card bg-indigo-950 shadow-card [container-type:size]"
    >
      <Stars />
      {rocks.map((r) => (
        <div
          key={r.id}
          className="absolute left-0 top-0 rounded-full border-2 border-stone-300 bg-stone-500 will-change-transform"
          style={{
            width: u(2 * r.r),
            height: u(2 * r.r),
            transform: `translate3d(${u(r.x - r.r)}, ${u(r.y - r.r)}, 0)`,
          }}
        />
      ))}
      <div
        className="absolute left-0 top-0 flex items-center justify-center will-change-transform"
        style={{
          width: u(2 * SHIP_R * 1.4),
          height: u(2 * SHIP_R * 1.4),
          transform: `translate3d(${u(shipX - SHIP_R * 1.4)}, ${u(SHIP_Y - SHIP_R * 1.4)}, 0)`,
        }}
      >
        <Rocket
          aria-hidden
          className={`h-full w-full -rotate-45 ${crashed ? 'text-red-400' : 'text-amber-300'}`}
          strokeWidth={2.4}
        />
      </div>
    </div>
  );
}

const Stars = memo(function Stars() {
  return (
    <>
      {STARS.map(([x, y]) => (
        <span
          key={`${x}-${y}`}
          className="absolute left-0 top-0 h-1 w-1 rounded-full bg-white/70"
          style={{ transform: `translate(${u(x)}, ${u(y)})` }}
        />
      ))}
    </>
  );
});
