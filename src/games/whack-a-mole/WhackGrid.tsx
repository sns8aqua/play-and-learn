import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { motion } from 'framer-motion';
import { useTapHandlers } from '@/components/arcade/useTapHandlers';
import { useReduceMotion } from '@/platform/motion/useMotion';
import { DecoyArt, MoleArt } from './art';
import { GRID_COLS, HOLES, type Popup } from './engine';

const MOVES: Record<string, [number, number]> = {
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
};

const labelFor = (i: number, pop: Popup | null) =>
  `Hole ${i + 1}: ${pop ? (pop.kind === 'mole' ? 'mole, whack it!' : 'flower, leave it') : 'empty'}`;

/**
 * 3x3 grid of real buttons (each well over 48 px). Pointer: press a hole. Keyboard: number keys
 * 1-9 (handled by the view), arrow keys move between holes, Space/Enter whacks the focused hole.
 * Reduced motion removes the pop-up animation; timing is unchanged.
 */
export function WhackGrid({
  holes,
  onWhack,
}: {
  holes: (Popup | null)[];
  onWhack: (hole: number) => void;
}) {
  const [focus, setFocus] = useState(Math.floor(HOLES / 2));
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const grid = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Whole grid on screen (phones), focus on the middle hole for keyboard play.
    refs.current[Math.floor(HOLES / 2)]?.focus({ preventScroll: true });
    grid.current?.scrollIntoView?.({ block: 'center' });
  }, []);

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const move = MOVES[e.key];
    if (!move) return;
    e.preventDefault();
    const row = Math.min(GRID_COLS - 1, Math.max(0, Math.floor(focus / GRID_COLS) + move[0]));
    const col = Math.min(GRID_COLS - 1, Math.max(0, (focus % GRID_COLS) + move[1]));
    const next = row * GRID_COLS + col;
    setFocus(next);
    refs.current[next]?.focus();
  }

  return (
    <div
      ref={grid}
      role="group"
      aria-label="Mole holes"
      onKeyDown={onKeyDown}
      className="mx-auto grid w-full max-w-md grid-cols-3 gap-3"
    >
      {holes.map((pop, i) => (
        <Hole
          key={i}
          index={i}
          pop={pop}
          focused={focus === i}
          onFocus={() => setFocus(i)}
          buttonRef={(el) => {
            refs.current[i] = el;
          }}
          onWhack={() => onWhack(i)}
        />
      ))}
    </div>
  );
}

interface HoleProps {
  index: number;
  pop: Popup | null;
  focused: boolean;
  onFocus: () => void;
  buttonRef: (el: HTMLButtonElement | null) => void;
  onWhack: () => void;
}

function Hole({ index, pop, focused, onFocus, buttonRef, onWhack }: HoleProps) {
  const reduce = useReduceMotion();
  const handlers = useTapHandlers(onWhack);
  return (
    <button
      ref={buttonRef}
      type="button"
      tabIndex={focused ? 0 : -1}
      aria-label={labelFor(index, pop)}
      data-pop={pop?.kind ?? 'empty'}
      onFocus={onFocus}
      {...handlers}
      className="relative flex aspect-square min-h-touch min-w-touch touch-manipulation select-none flex-col items-center justify-end overflow-hidden rounded-card bg-lime-200 p-1 shadow-card"
    >
      <span
        className="absolute left-2 top-1 font-display text-lg font-bold text-lime-900"
        aria-hidden
      >
        {index + 1}
      </span>
      <span
        className="absolute bottom-[8%] h-[28%] w-[80%] rounded-[50%] bg-stone-800"
        aria-hidden
      />
      {pop && (
        <motion.span
          key={pop.id}
          aria-hidden
          data-motion={reduce ? 'reduced' : 'full'}
          initial={reduce ? false : { y: '60%' }}
          animate={{ y: 0 }}
          transition={{ duration: reduce ? 0 : 0.12, ease: 'easeOut' }}
          className="relative flex h-[85%] w-full flex-col items-center"
        >
          <span className="h-[70%] w-[70%]">
            {pop.kind === 'mole' ? <MoleArt /> : <DecoyArt />}
          </span>
          <span className="rounded-lg bg-surface px-1.5 text-sm font-bold leading-tight text-ink">
            {pop.kind === 'mole' ? 'Mole!' : 'Flower'}
          </span>
        </motion.span>
      )}
    </button>
  );
}
