import { useEffect, useRef } from 'react';
import { useAnimate } from 'framer-motion';
import { useReduceMotion } from '@/platform/motion/useMotion';

/** A number that pops briefly whenever it changes (not on first render). */
export function ScorePop({ value, label }: { value: number; label: string }) {
  const reduce = useReduceMotion();
  const [scope, animate] = useAnimate<HTMLSpanElement>();
  const previous = useRef(value);
  useEffect(() => {
    if (previous.current === value) return;
    previous.current = value;
    if (!reduce && scope.current) {
      void animate(scope.current, { scale: [1.5, 1] }, { duration: 0.35, ease: 'easeOut' });
    }
  }, [value, reduce, animate, scope]);
  return (
    <span
      ref={scope}
      data-motion={reduce ? 'reduced' : 'full'}
      aria-live="polite"
      className="inline-block font-display text-xl font-bold sm:text-2xl"
    >
      <span aria-hidden>{value}</span>
      {/* Announced politely when the score changes; a bare number would be meaningless. */}
      <span className="sr-only">
        {label}: {value}
      </span>
    </span>
  );
}
