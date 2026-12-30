import { useReducedMotion } from 'framer-motion';

/**
 * Motion helper: returns true when animation should be reduced.
 * Phase 2 adds the in-app settings override; for now it follows the OS preference.
 */
export function useReduceMotion(): boolean {
  return useReducedMotion() ?? false;
}

/** Spread onto a motion element: collapses transitions when motion is reduced. */
export function useMotionProps() {
  const reduce = useReduceMotion();
  return reduce
    ? { transition: { duration: 0 } }
    : { transition: { type: 'spring' as const, stiffness: 300, damping: 24 } };
}
