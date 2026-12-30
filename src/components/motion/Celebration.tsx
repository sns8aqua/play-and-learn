import { motion } from 'framer-motion';
import { useReduceMotion } from '@/platform/motion/useMotion';

const PIECES = 24;
const COLOURS = ['#f59e0b', '#ef4444', '#10b981', '#6366f1', '#ec4899', '#06b6d4'];
// Fixed layout (no randomness): pieces differ by shape as well as colour.
const SHAPES = ['rounded-full', 'rounded-none', 'rounded-sm rotate-45'];

/** One-off confetti burst for the winner. Renders nothing at all when motion is reduced. */
export function Celebration() {
  const reduce = useReduceMotion();
  if (reduce) return null;
  return (
    <div
      aria-hidden
      data-testid="celebration"
      className="pointer-events-none fixed inset-0 z-50 overflow-hidden"
    >
      {Array.from({ length: PIECES }, (_, i) => (
        <motion.span
          key={i}
          className={`absolute top-0 size-3 ${SHAPES[i % SHAPES.length]}`}
          style={{
            left: `${(i * 100) / PIECES + 2}%`,
            backgroundColor: COLOURS[i % COLOURS.length],
          }}
          initial={{ y: -20, opacity: 1, rotate: 0 }}
          animate={{ y: '105vh', opacity: [1, 1, 0], rotate: 360 + i * 20 }}
          transition={{ duration: 1.8 + (i % 5) * 0.25, delay: (i % 6) * 0.08, ease: 'easeIn' }}
        />
      ))}
    </div>
  );
}
