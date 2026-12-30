import { useId, type KeyboardEvent } from 'react';
import { motion } from 'framer-motion';
import { useMotionProps } from '@/platform/motion/useMotion';
import { GAP, neighbours, solvedBoard, type Direction } from './engine';

const KEYS: Record<string, Direction> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
};

interface Props {
  board: readonly number[];
  n: number;
  disabled: boolean;
  onTap: (index: number) => void;
  onSlide: (dir: Direction) => void;
}

/**
 * The puzzle. Tiles are keyed by their number, so a moved tile keeps keyboard focus and slides
 * (framer-motion layout; instant under reduced motion). Arrow keys move the gap.
 */
export function SlideBoard({ board, n, disabled, onTap, onSlide }: Props) {
  const motionProps = useMotionProps();
  const hintId = useId();
  const movable = new Set(neighbours(board.indexOf(GAP), n));
  const onKeyDown = (e: KeyboardEvent) => {
    const dir = KEYS[e.key];
    if (!dir) return;
    e.preventDefault();
    if (!disabled) onSlide(dir);
  };
  return (
    <div className="flex flex-col gap-2">
      <p id={hintId} className="text-center text-sm text-muted">
        Tap a tile next to the gap, or use the arrow keys to move the gap.
      </p>
      <div
        role="group"
        aria-label="Puzzle board"
        aria-describedby={hintId}
        tabIndex={0}
        onKeyDown={onKeyDown}
        className="grid aspect-square w-full gap-1.5 rounded-2xl bg-brain-100 p-1.5 sm:gap-2 sm:p-2"
        style={{
          gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${n}, minmax(0, 1fr))`,
        }}
      >
        {board.map((tile, i) => {
          if (tile === GAP) return null;
          const row = Math.floor(i / n);
          const col = i % n;
          const home = tile === i + 1;
          const canMove = movable.has(i);
          return (
            <motion.button
              key={tile}
              type="button"
              layout
              {...motionProps}
              aria-label={`Tile ${tile}, row ${row + 1}, column ${col + 1}${home ? ', in place' : ''}${canMove ? ', can slide' : ''}`}
              onClick={() => !disabled && onTap(i)}
              className={`flex min-h-12 min-w-12 items-center justify-center rounded-xl font-display text-3xl font-bold shadow-card ring-2 sm:text-4xl ${
                home
                  ? 'bg-brain-700 text-white ring-brain-700'
                  : 'bg-surface text-ink ring-brain-500'
              }`}
              style={{ gridRow: row + 1, gridColumn: col + 1 }}
            >
              {tile}
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}

/** Small picture of the finished puzzle. */
export function GoalPreview({ n }: { n: number }) {
  return (
    <div
      role="img"
      aria-label={`Goal: tiles 1 to ${n * n - 1} in order, left to right and top to bottom, with the gap in the bottom right corner`}
      className="mx-auto grid w-32 gap-1 rounded-xl bg-brain-100 p-1"
      style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}
    >
      {solvedBoard(n).map((tile) => (
        <span
          key={tile}
          aria-hidden
          className={`flex aspect-square items-center justify-center rounded-md text-sm font-bold ${
            tile === GAP ? '' : 'bg-surface text-ink'
          }`}
        >
          {tile === GAP ? '' : tile}
        </span>
      ))}
    </div>
  );
}
