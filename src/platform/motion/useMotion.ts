import { useReducedMotion } from 'framer-motion';
import { useSettingsStore } from '@/platform/stores/settingsStore';

/**
 * Motion helper: true when animation should be reduced.
 * The in-app setting ('on'/'off') overrides the OS preference ('system').
 */
export function useReduceMotion(): boolean {
  const os = useReducedMotion() ?? false;
  const pref = useSettingsStore((s) => s.settings.reducedMotion);
  return pref === 'system' ? os : pref === 'on';
}

/** Spread onto a motion element: collapses transitions when motion is reduced. */
export function useMotionProps() {
  const reduce = useReduceMotion();
  return reduce
    ? { transition: { duration: 0 } }
    : { transition: { type: 'spring' as const, stiffness: 300, damping: 24 } };
}
