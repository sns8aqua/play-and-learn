import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { useReduceMotion } from '@/platform/motion/useMotion';

/** Fades and lifts its content in when `routeKey` changes. Static when motion is reduced. */
export function PageTransition({ routeKey, children }: { routeKey: string; children: ReactNode }) {
  const reduce = useReduceMotion();
  return (
    <motion.div
      key={routeKey}
      data-motion={reduce ? 'reduced' : 'full'}
      initial={reduce ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduce ? 0 : 0.2, ease: 'easeOut' }}
    >
      {children}
    </motion.div>
  );
}
