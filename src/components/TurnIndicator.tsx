import { motion } from 'framer-motion';
import type { Player } from '@/core/types';
import { useReduceMotion } from '@/platform/motion/useMotion';

export function TurnIndicator({ player }: { player: Player | null }) {
  const reduce = useReduceMotion();
  if (!player) return null;
  return (
    <motion.div
      // Re-keyed per player so the banner slides in when the turn changes.
      key={player.id}
      role="status"
      aria-live="polite"
      data-motion={reduce ? 'reduced' : 'full'}
      initial={reduce ? false : { opacity: 0, x: -24 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: reduce ? 0 : 0.25, ease: 'easeOut' }}
      className="flex items-center justify-center gap-3 rounded-card px-4 py-3 text-xl font-bold text-white shadow-card"
      style={{ backgroundColor: player.colour }}
    >
      <span className="text-3xl" aria-hidden>
        {player.avatar}
      </span>
      <span className="[text-shadow:0_1px_2px_rgb(0_0_0/0.5)]">{player.name}'s turn</span>
    </motion.div>
  );
}
