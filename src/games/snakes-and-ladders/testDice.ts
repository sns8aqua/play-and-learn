import type { Rng } from '@/core/types';

/**
 * Test-only dice hook, used by Playwright in the e2e build mode only (see index.tsx).
 * A test sets `window.__palDice = [3, 6, ...]` before the game starts; each die roll then takes the
 * next value. When the queue is empty the real seeded rng is used.
 */
declare global {
  interface Window {
    __palDice?: number[];
  }
}

export function withTestDice(rng: Rng): Rng {
  return {
    ...rng,
    int(maxExclusive: number): number {
      const queue = window.__palDice;
      if (maxExclusive === 6 && queue && queue.length > 0) {
        const value = queue.shift()!;
        if (Number.isInteger(value) && value >= 1 && value <= 6) return value - 1;
      }
      return rng.int(maxExclusive);
    },
  };
}
