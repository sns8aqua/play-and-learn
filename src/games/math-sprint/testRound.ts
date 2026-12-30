import type { MathState } from './engine';

/**
 * Test-only round length, used by Playwright in the e2e build mode only (see index.tsx).
 * A test sets `window.__palRoundSeconds = 3` before the game starts; every round then lasts that
 * long. Values outside 1-600 whole seconds are ignored.
 */
declare global {
  interface Window {
    __palRoundSeconds?: number;
  }
}

const MAX_TEST_SECONDS = 600;

export function withTestRoundSeconds(state: MathState): MathState {
  const seconds = window.__palRoundSeconds;
  if (typeof seconds !== 'number' || !Number.isInteger(seconds)) return state;
  if (seconds < 1 || seconds > MAX_TEST_SECONDS) return state;
  return {
    ...state,
    roundSeconds: Object.fromEntries(state.order.map((id) => [id, seconds])),
  };
}
