import { motion } from 'framer-motion';
import { Heart, Star } from 'lucide-react';
import { useReduceMotion } from '@/platform/motion/useMotion';

/** First player's discs carry a star, the second player's a heart: never colour alone. */
export type DiscMark = 'star' | 'heart';

export function DiscFace({
  mark,
  colour,
  small,
}: {
  mark: DiscMark;
  colour: string;
  small?: boolean;
}) {
  const Icon = mark === 'star' ? Star : Heart;
  return (
    <span
      className="flex size-full items-center justify-center rounded-full ring-2 ring-slate-900/60"
      style={{ backgroundColor: colour }}
    >
      <Icon aria-hidden size={small ? 14 : 20} fill="#fff" stroke="#0f172a" strokeWidth={1.5} />
    </span>
  );
}

/** Fraction of a slot (disc plus gap) a falling disc travels per row. */
const SLOT_TRAVEL = 1.12;
const FALL_SECONDS_PER_ROW = 0.07;

/**
 * A disc in its slot. The disc just dropped falls in from above the board (gravity-like ease-in);
 * under reduced motion it simply appears.
 */
export function SlotDisc({
  mark,
  colour,
  fallRows,
}: {
  mark: DiscMark;
  colour: string;
  /** Rows to fall from above the board, 0 for discs that are already resting. */
  fallRows: number;
}) {
  const reduce = useReduceMotion();
  const falling = fallRows > 0 && !reduce;
  return (
    <motion.span
      className="block size-full"
      data-motion={reduce ? 'reduced' : 'full'}
      initial={falling ? { y: `${-fallRows * SLOT_TRAVEL * 100}%` } : false}
      animate={{ y: '0%' }}
      transition={
        falling
          ? { duration: FALL_SECONDS_PER_ROW * fallRows + 0.1, ease: 'easeIn' }
          : { duration: 0 }
      }
    >
      <DiscFace mark={mark} colour={colour} />
    </motion.span>
  );
}
