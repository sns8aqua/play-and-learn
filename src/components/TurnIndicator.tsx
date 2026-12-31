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
      className="flex items-center justify-center gap-3 rounded-card px-3 py-1 text-base font-bold shadow-card sm:px-4 sm:py-3 sm:text-xl"
      style={{ backgroundColor: player.colour }}
    >
      <span className="shrink-0 text-2xl sm:text-3xl" aria-hidden>
        {player.avatar}
      </span>
      {/* Dark pill: white text on the player colour fails WCAG AA for several palette colours. */}
      <span className="min-w-0 rounded-xl bg-slate-900 px-3 py-1 text-white [overflow-wrap:anywhere]">
        {player.name}'s turn
      </span>
    </motion.div>
  );
}
