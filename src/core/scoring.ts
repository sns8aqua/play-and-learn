import type { Difficulty } from './types';

export const BASE_POINTS: Record<Difficulty, number> = { easy: 10, medium: 20, hard: 30 };
export const HINT_PENALTY = 5;

/** points = base(difficulty) - hintPenalty * hintsUsed, never below 1. */
export function scoreAnswer(difficulty: Difficulty, hintsUsed = 0): number {
  const hints = Math.max(0, Math.floor(hintsUsed));
  return Math.max(1, BASE_POINTS[difficulty] - HINT_PENALTY * hints);
}
