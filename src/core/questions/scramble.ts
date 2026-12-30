import type { Rng } from '../types';

/** Sorted letters: two words are anagrams when their keys are equal. */
export const letterKey = (word: string): string => [...word].sort().join('');

const factorial = (n: number): number => (n <= 1 ? 1 : n * factorial(n - 1));

/** Number of different orders of the letters of `word` (n! over the repeats). */
export function arrangements(word: string): number {
  const counts = new Map<string, number>();
  for (const ch of word) counts.set(ch, (counts.get(ch) ?? 0) + 1);
  let n = factorial(word.length);
  for (const c of counts.values()) n /= factorial(c);
  return n;
}

/** Next lexicographic order of `letters`, or null after the last one. */
function nextOrder(letters: string[]): string[] | null {
  const a = [...letters];
  let i = a.length - 2;
  while (i >= 0 && a[i]! >= a[i + 1]!) i--;
  if (i < 0) return null;
  let j = a.length - 1;
  while (a[j]! <= a[i]!) j--;
  [a[i], a[j]] = [a[j]!, a[i]!];
  return [...a.slice(0, i + 1), ...a.slice(i + 1).reverse()];
}

/** Random tries before the deterministic fallback; with 3+ letters the first try almost always works. */
const SHUFFLE_TRIES = 20;

/**
 * Seeded scramble of `word`: the same letters in an order that is never the word itself and never
 * one of `avoid` (its other accepted answers, which would give the puzzle away). Deterministic for a
 * given rng state. Throws only when no such order exists; the content validator rejects those words.
 */
export function scrambleWord(word: string, rng: Rng, avoid: readonly string[] = []): string {
  const banned = new Set([word, ...avoid].map((w) => w.toLowerCase()));
  const letters = [...word.toLowerCase()];
  for (let i = 0; i < SHUFFLE_TRIES; i++) {
    const candidate = rng.shuffle(letters).join('');
    if (!banned.has(candidate)) return candidate;
  }
  for (let order: string[] | null = letters.sort(); order; order = nextOrder(order)) {
    const candidate = order.join('');
    if (!banned.has(candidate)) return candidate;
  }
  throw new RangeError(`"${word}" cannot be scrambled`);
}
