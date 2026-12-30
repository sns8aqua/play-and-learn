import { useState, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { useReduceMotion } from '@/platform/motion/useMotion';

/**
 * Slides its content up a few pixels when `routeKey` changes. Static when motion is reduced.
 * Deliberately no opacity fade: text stays at full contrast during the transition (contrast
 * checkers, including Lighthouse, otherwise sample half-faded text and report failures).
 */
export function PageTransition({ routeKey, children }: { routeKey: string; children: ReactNode }) {
  const reduce = useReduceMotion();
  // The first page of a visit appears at once; only later navigations slide in.
  const [firstKey] = useState(routeKey);
  return (
    <motion.div
      key={routeKey}
      data-motion={reduce ? 'reduced' : 'full'}
      initial={reduce || routeKey === firstKey ? false : { y: 10 }}
      animate={{ y: 0 }}
      transition={{ duration: reduce ? 0 : 0.2, ease: 'easeOut' }}
    >
      {children}
    </motion.div>
  );
}
