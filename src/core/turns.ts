import type { Rng } from './types';

/** Next index in a ring of `count`, wrapping around. */
export function advanceTurn(current: number, count: number): number {
  if (count <= 0) throw new RangeError('count must be positive');
  return (current + 1) % count;
}

/**
 * Next index skipping players for whom `isSkipped` is true.
 * Returns null when every player is skipped.
 */
export function nextActiveTurn(
  current: number,
  count: number,
  isSkipped: (index: number) => boolean,
): number | null {
  let idx = current;
  for (let i = 0; i < count; i++) {
    idx = advanceTurn(idx, count);
    if (!isSkipped(idx)) return idx;
  }
  return null;
}

/** Random start order; deterministic for a given seeded rng. */
export function randomOrder<T>(items: readonly T[], rng: Rng): T[] {
  return rng.shuffle(items);
}
