# PLAY & LEARN

Family multiplayer educational game hub (React + TS + Vite PWA, client-only).

- Read `docs/ARCHITECTURE.md` first, then only the phase file you were asked to execute (`docs/phases/`).
- Game rules are pure TS in `src/core` / `src/games/<id>/engine.ts`; no React, no `Math.random` (use injected seeded RNG).
- Stay within the current phase's scope. Planned games are registry data only and never show a Play button.
- Follow `BEST_PRACTICES.md` (architecture boundaries are enforced by ESLint).
- Read `SECURITY.md`. Never add secrets, env vars, network calls or HTML-injection APIs; unvalidated input never reaches state.
- Before finishing a task: run lint, typecheck, relevant tests and `npm run security` (after a build); commit with `phase-N: summary`.
- When a phase is done, fill its "Handoff notes" section.
- Never push, reset, or force anything. Commits only.
