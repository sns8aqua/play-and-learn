/**
 * Test-only clock speed-up for timed party games (Hot Potato fuse, Charades/Pictionary turn timer).
 * Playwright sets `window.__palTimeScale = 0.02` (via `addInitScript`) so a 20 s fuse lasts 0.4 s.
 * `import.meta.env.MODE` is a build-time constant: outside the e2e build (`vite build --mode e2e`)
 * this always returns 1 and the hook is removed from the bundle (checked by grepping `dist`).
 */
declare global {
  interface Window {
    __palTimeScale?: number;
  }
}

export function e2eTimeScale(): number {
  if (import.meta.env.MODE !== 'e2e') return 1;
  const scale = typeof window === 'undefined' ? undefined : window.__palTimeScale;
  return typeof scale === 'number' && scale > 0 && scale <= 1 ? scale : 1;
}
