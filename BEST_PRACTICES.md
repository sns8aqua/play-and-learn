# Best practices for Play & Learn

Rules and conventions for a client-only, multi-game, multiplayer-on-one-device hub. Rules marked **[lint]** or **[security]** are enforced by `npm run lint` / `npm run security`; the rest are enforced by review and tests. Architecture decisions live in `docs/ARCHITECTURE.md`; security rules in `SECURITY.md`.

## 1. Architecture

1. **Engine / UI separation.** Game rules are pure TypeScript: `state' = reducer(state, action, { rng })`. UI renders state and dispatches actions, nothing more.
2. **Pure means pure** **[lint]**. In `src/core`, `src/games/*/engine.ts`, `src/games/*/data` and `src/games/content`: no React (types only), no UI libraries, no `window`/`document`/storage/`fetch`, no `Math.random`, no `Date.now`/`new Date()`. Inject time and randomness.
3. **Dependency direction.** `components` and `platform` depend on `core`; `games` depend on `core` and `components`; `core` depends on nothing in the app **[lint]**. Games meet only in `src/games/registry.ts`.
4. **Games are isolated** **[lint]**. A game never imports another game, platform stores, or the session; it receives everything through `GameViewProps` and reports through `selectScores` / `selectResult`. Games never navigate.
5. **The platform owns cross-cutting concerns**: turn guard, restart, exit confirmation, result screen, stats recording, persistence, settings. A game must not reimplement them.
6. **Data-driven registry.** A game is a `GameDefinition` plus a lazy `load()`. Planned games are registry data with **no Play button**.
7. **Content is data**, not code: `content/<game-id>/*.json` with review metadata, validated at build and in tests. No runtime fetching.
8. **Lazy-load each game** so its engine, data and view only ship in its own chunk.

## 2. State and persistence

1. One source of truth per concern: persisted stores (profiles, settings, history), a non-persisted session store, a non-persisted notices store.
2. State is serialisable plain data: no classes, functions, Maps/Sets or `Date` objects in game state or stores.
3. Persisted data is **versioned** (`pal:v1:` keys) with an explicit `migrate`; migrations are tested with a snapshot.
4. **Never trust stored or imported data** **[security]**: parse, validate every field with a type guard, quarantine anything corrupt, show a non-blocking notice.
5. Storage sits behind `StorageAdapter`; fall back to memory when unavailable and warn the user.
6. History is capped, aggregates are kept separately so a cap never loses totals.
7. Selectors derive; do not store derived values (scores, winners, current player) twice.

## 3. Determinism and fairness

1. All randomness comes from the injected seeded `Rng` **[lint]**. Same seed + same actions = same game. Tests rely on this.
2. The engine decides outcomes; the UI animates them. Engines return **steps** (e.g. token path) rather than just a final state when animation is needed.
3. The turn guard rejects actions from the wrong player; engines also ignore actions after the game has ended.
4. A solo game ends with `winnerIds: []`: it records points and bests, never a win.
5. Quiz pickers never repeat a question in a session until the pool is exhausted; difficulty follows age group unless manually overridden.
6. Shared-screen cheating: simultaneous/hidden-choice games use a hand-off screen.

## 4. Code conventions

1. Strict TypeScript. No `any` **[lint]**; a justified `eslint-disable-next-line` with a comment is the only exception (see `AnyGameModule`).
2. `===` only, `const` over `let`, no `var`, no `console.log` (only `warn`/`error`) **[lint]**.
3. Model state and actions as **discriminated unions**; switch exhaustively, with a `never` check in the default branch.
4. Prefer small pure functions and early returns; no hidden mutation. Reducers return new objects.
5. Components stay under about 150 lines **[lint warning]**; extract hooks and subcomponents. Hooks start with `use`.
6. Files: `engine.ts` (pure), `<Name>View.tsx`, `index.tsx` (module wiring), `data/` (accessors), tests next to the code (`*.test.ts[x]`). Components `PascalCase.tsx`, everything else `camelCase.ts`, game ids `kebab-case`.
7. Use the `@/` alias for cross-folder imports; relative imports only within the same folder.
8. No magic numbers in rules: name constants (`BOARD_SIZE`, `POINTS_BY_DIFFICULTY`) and keep them in the engine or `core`.
9. Comments explain **why**, not what. Remove dead code rather than commenting it out.

## 5. UI, accessibility and kids

1. Touch targets at least 48px; large readable type; icon **and** text on every control.
2. Keyboard reachable, visible focus, semantic elements (`button`, not clickable `div`). Meaningful `aria-label` for icon-only controls, live regions for turn and score changes.
3. Never rely on colour alone (shapes/labels too); keep contrast at WCAG AA.
4. Honour `prefers-reduced-motion` and the in-app setting through the shared motion helper. Sound is opt-in, global mute, **no autoplay audio**.
5. No fake buttons: unfinished features are hidden or labelled "Coming soon", never clickable.
6. Every data-driven view handles loading, empty and error states. Games sit inside the `ErrorBoundary`.
7. Destructive actions (exit mid-game, reset data, delete profile) require confirmation.
8. Child-appropriate content only; English, plain language, no personal data beyond a nickname and avatar **[security]**.

## 6. Performance and offline

1. Client-only, static, installable PWA; everything the game needs is precached (fonts, flags, game chunks). No network calls **[security]**.
2. Keep initial bundle small: lazy games, icons imported by name, no heavy libraries for simple games. Watch `maximumFileSizeToCacheInBytes`.
3. Avoid re-renders on every tick: select narrow slices of the store, memoise derived lists.
4. Animations use `transform`/`opacity`; never block input while animating without disabling the control visibly.
5. A new service worker waits for the user to tap "Update" so a game is never interrupted.

## 7. Testing

1. Every engine has unit tests with a seeded RNG: initial state, each action, illegal actions, end conditions, determinism (same seed twice).
2. Cover edge cases explicitly: 1 player, max players, turn wrap, ties, exhausted question pool.
3. RTL for setup flow, turn indicator, result screen, confirmations. Query by role/label like a user would.
4. Playwright for journeys: create profiles, play, finish, leaderboard persists after reload, offline run, no console errors.
5. Content validators run as tests; `npm run validate:questions -- --release` gates a release.
6. Fix the failing test or the bug, never delete or skip a test to go green.

## 8. Workflow

1. Read `docs/ARCHITECTURE.md` and only your phase file; stay within the phase scope.
2. Before finishing: `npm run lint`, `npm run typecheck`, relevant tests, then `npm run build && npm run security`.
3. One logical commit per task, message `phase-N: summary`. Commits only: never push, reset or force.
4. When a phase is done, fill its **Handoff notes**. If you change a decision, update `docs/ARCHITECTURE.md` in the same commit.
5. Pin dependency versions through the lockfile and add new dependencies sparingly.

## 9. Checklist: adding a new game

- [ ] `GameDefinition` added to the registry as `planned`, then `playable` with `load()` once finished.
- [ ] `engine.ts` pure: `createInitialState`, `reducer`, `selectCurrentPlayerId`, `selectScores`, `selectResult`; seeded RNG only.
- [ ] Discriminated-union actions, illegal actions ignored, solo rule respected (`minPlayers`, empty `winnerIds`).
- [ ] View receives only `GameViewProps`; no store, router or other-game imports.
- [ ] Engine tests (incl. determinism) and at least one RTL or e2e test.
- [ ] Accessible, reduced-motion safe, touch targets 48px+.
- [ ] Quiz content in `content/<id>/` and `npm run validate:questions` passes.
- [ ] `npm run lint && npm run typecheck && npm test && npm run build && npm run security` all pass.
