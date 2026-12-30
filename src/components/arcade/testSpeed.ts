/**
 * Test-only clock hook for the arcade games (Phase 15), e2e build mode only (ARCHITECTURE 10b).
 * A Playwright test sets `window.__palArcadeSpeed = 20` (via `addInitScript` or `evaluate`) and
 * game time then runs 20x faster: shorter waits, shorter rounds. Measured reaction times stay in
 * real milliseconds. `import.meta.env.MODE` is a build-time constant, so outside the e2e build the
 * reader is the constant `() => 1` and the hook is absent from the bundle (checked by grepping dist).
 */
declare global {
  interface Window {
    __palArcadeSpeed?: number;
  }
}

export const MAX_TEST_SPEED = 50;

function readTestSpeed(): number {
  const v = window.__palArcadeSpeed;
  return typeof v === 'number' && Number.isFinite(v) && v >= 1 && v <= MAX_TEST_SPEED ? v : 1;
}

/** Multiplier applied to elapsed game time. Always 1 outside the e2e build. */
export const arcadeSpeed: () => number = import.meta.env.MODE === 'e2e' ? readTestSpeed : () => 1;
