import { motion } from 'framer-motion';
import { Heart } from 'lucide-react';
import type { Player } from '@/core/types';
import { useReduceMotion } from '@/platform/motion/useMotion';
import { LIVES } from './engine';

/**
 * The potato. Deliberately calm: one slow, constant "breathing" loop (well under 3 changes a
 * second) that never speeds up, so it cannot give the fuse away. Static under reduced motion.
 */
export function PotatoIndicator() {
  const reduce = useReduceMotion();
  return (
    <div
      role="img"
      aria-label="The potato is warm. Keep it moving!"
      data-motion={reduce ? 'reduced' : 'full'}
      className="flex justify-center"
    >
      <motion.span
        aria-hidden
        className="flex h-32 w-32 items-center justify-center rounded-full bg-amber-100 text-7xl ring-4 ring-amber-400"
        animate={reduce ? undefined : { scale: [1, 1.05, 1] }}
        transition={reduce ? undefined : { duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
      >
        🥔
      </motion.span>
    </div>
  );
}

export function LivesList({
  players,
  lives,
}: {
  players: Player[];
  lives: Record<string, number>;
}) {
  return (
    <ul aria-label="Lives" className="flex flex-wrap justify-center gap-x-6 gap-y-2">
      {players.map((p) => {
        const left = lives[p.id] ?? 0;
        return (
          <li key={p.id} className="flex items-center gap-2 font-bold">
            <span className="[overflow-wrap:anywhere]">{p.name}</span>
            <span className="flex" aria-hidden>
              {Array.from({ length: LIVES }, (_, i) => (
                <Heart
                  key={i}
                  size={20}
                  className={i < left ? 'fill-red-500 text-red-600' : 'text-slate-400'}
                />
              ))}
            </span>
            <span className="text-sm text-muted">
              {left === 0 ? 'out' : `${left} ${left === 1 ? 'life' : 'lives'}`}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
