import type { Rng } from '@/core/types';

/**
 * Test-only dice hook, used by Playwright in the e2e build mode only (see index.tsx). Same
 * contract as the Snakes and Ladders hook (games may not import each other): a test sets
 * `window.__palDice = [6, 3, ...]` before the game starts; each die roll takes the next value,
 * and the real seeded rng is used once the queue is empty.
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
