# Play & Learn

A family game hub for **1 to 4 people sharing one device**. 26 playable games (quizzes, board, brain, party and arcade games), saved player profiles, a leaderboard, read-aloud, and sound that stays off until you ask for it. It is a **client-only PWA**: no accounts, no backend, no network calls. Everything is stored on the device and the app works offline once it has loaded.

<p>
  <img src="docs/screenshots/home-desktop.png" alt="Home screen with game categories and playable games" width="48%">
  <img src="docs/screenshots/snakes-phone.png" alt="Snakes and Ladders on a phone" width="22%">
</p>

## Features

- **26 playable games** in six categories:
  - **Geography Explorer** (1-4 players): Flag Challenge, Guess the Country, Capital Cities, Map Explorer, Continents Quiz.
  - **General Knowledge** (1-4 players): Trivia Battle, True or False, Science Quiz, Math Sprint, Word Scramble.
  - **Board Games**: Tic-Tac-Toe (2), Snakes and Ladders (1-4), Connect Four (2), Ludo (2-4), Battleship (2).
  - **Brain Games** (1-4 players): Memory Match, Odd One Out, Sliding Puzzle, Pattern Recall.
  - **Party Games**: Rock Paper Scissors (2), Charades (2-4), Pictionary (2-4), Hot Potato (2-4).
  - **Arcade** (1-4 players, one at a time): Reaction Time, Space Dodger, Whack-a-Mole.
- **1 to 4 players** per game. 18 games can be played solo; solo play records points and personal bests, never a win. Timed and real-time games (Math Sprint and the arcade games) are played one player at a time on the shared device.
- **Computer opponent** in Tic-Tac-Toe and Connect Four (easy, medium or hard). Games against the computer record points but never a win.
- **Saved profiles and guests.** Profiles keep stats; guests are never recorded.
- **Education engine**: questions are chosen by age group or a shared difficulty, never repeat within a session until the pool is used up, explain every answer, and give hint-penalised points.
- **Leaderboard**: wins, win rate, points and per-game bests, filtered by all time, month or week.
- **Offline PWA**: installable, precached, with an update prompt.
- **Family friendly**: large touch targets, keyboard play, reduced-motion support, optional read-aloud (Web Speech), WebAudio sound cues generated in code (no audio files). Nothing flashes more than 3 times a second; with reduced motion on, Pattern Recall shows a numbered order instead of flashing.
- **Pictionary is inherently visual**: drawing has no non-visual equivalent. Players using a screen reader can still take the guessing role (guesses are spoken aloud), and every other control in the game is keyboard- and screen-reader-operable.
- **Private by design**: backup and restore as a JSON file, "reset all data" with confirmation, strict CSP, nothing leaves the device. See [SECURITY.md](SECURITY.md).

## Screenshots

Generated with `npm run screenshots` from the production build.

|                                                                         |                                                      |
| ----------------------------------------------------------------------- | ---------------------------------------------------- |
| ![Player setup](docs/screenshots/setup.png)                             | ![Quiz question](docs/screenshots/quiz-question.png) |
| ![Answer feedback with explanation](docs/screenshots/quiz-feedback.png) | ![Result screen](docs/screenshots/result.png)        |
| ![Leaderboard](docs/screenshots/leaderboard.png)                        | ![Memory Match](docs/screenshots/memory.png)         |
| ![Settings](docs/screenshots/settings.png)                              | ![Home on a phone](docs/screenshots/home-phone.png)  |

## Stack

React 19 + TypeScript (strict), Vite 8, Tailwind CSS 4, Zustand (with `persist`), Framer Motion, lucide-react, `flag-icons` (bundled SVG flags), `vite-plugin-pwa`. Tests: Vitest + React Testing Library, Playwright. Game rules are pure TypeScript with an injected seeded RNG. Versions are pinned in `package-lock.json` (Node 25 was used; see `docs/phases/PHASE-1-foundation.md` for the toolchain notes).

## Local development

```bash
npm install
npm run dev                     # http://localhost:5173
npx playwright install chromium # once, for the e2e tests and screenshots
```

## Scripts

| Script                                                         | What it does                                                                                                        |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `npm run dev` / `build` / `preview`                            | Dev server, production build (`tsc -b` then Vite), serve `dist/`                                                    |
| `npm run lint` / `typecheck` / `format`                        | ESLint (also enforces architecture boundaries), `tsc`, Prettier                                                     |
| `npm test`                                                     | Vitest unit and component tests (also content and deploy-config checks)                                             |
| `npm run test:e2e`                                             | Playwright journeys on a build in `--mode e2e` (adds the dummy game and the e2e-only test hooks)                    |
| `npm run test:devices`                                         | The same journeys on emulated iPhone, iPad, Pixel and desktop Chrome/Safari (needs `npx playwright install webkit`) |
| `npm run security`                                             | Secret scan, forbidden APIs and network use, CSP and source-map checks, `npm audit` (run after a build)             |
| `npm run pwa:audit`                                            | Checks `dist/` precache, manifest, icons and the SPA fallback (after a build)                                       |
| `npm run offline:check`                                        | Proves the production build works offline (after a build)                                                           |
| `npm run validate:questions`                                   | Validates `content/` (add `-- --release` to reject drafts)                                                          |
| `npm run content:report` / `content:export` / `content:import` | Review report, CSV export, CSV import for questions                                                                 |
| `npm run screenshots`                                          | Regenerates `docs/screenshots` (after a build)                                                                      |
| `npm run shots`                                                | Overflow check with screenshots at several widths (needs `npm run dev`)                                             |
| `node scripts/build-world-map.mjs <geojson> [version]`         | Rebuilds the Map Explorer world map from a Natural Earth GeoJSON file                                               |

Before committing: `npm run lint && npm run typecheck && npm test`, and before a release also `npm run build && npm run security && npm run pwa:audit`.

## Testing

- **Unit and component (Vitest, 741 tests):** `src/core` and every `engine.ts` with seeded RNGs, stores, setup flow, session shell, content validators, deploy config.
- **End to end (Playwright, 158 tests):** journeys for every game (each asserts a clean console), leaderboard persistence, backup/restore, reset with confirmation, corrupted-storage recovery, offline use for every game, accessibility and a width x orientation layout matrix. Playwright builds with `vite build --mode e2e` and serves it on port 4173. Stop any other `vite preview` on 4173 first, because Playwright reuses it.
- **Devices (120 tests):** the main journeys on five emulated devices, including WebKit.
- The QA log, coverage map and every defect found are in [docs/qa-log.md](docs/qa-log.md).

## Project structure

```
src/
  core/         pure TS: rng, players, turns, scoring, history, leaderboard, storage, backup, questions engine,
                computer-opponent search (ai/), shared acting-game engine (party/)
  platform/     React platform: stores, routing, setup flow, session shell, leaderboard, settings, PWA, sound, speech, timers
  games/
    registry.ts   every game (playable and planned)
    <game-id>/    engine.ts (pure), view components, tests
    content/      loaders that turn content/*.json into question banks
  components/   design system (GameCard, Dice, Modal, quiz UI, motion helpers, arcade frame loop, party turn UI)
content/        question content as reviewable JSON
scripts/        content tooling, world-map converter, security check, PWA audit, screenshots
tests/e2e/      Playwright journeys     tests/devices/  device emulation
docs/           ARCHITECTURE.md, CONTENT.md, phase files, qa-log.md, content review
```

Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) first; [BEST_PRACTICES.md](BEST_PRACTICES.md) lists the conventions ESLint enforces.

## How to add a game

1. **Engine** in `src/games/<id>/engine.ts`: pure functions, no React, no `Math.random` (use the injected `rng`). Quiz games can use `createQuizEngine` from `src/core/questions/quizGame.ts`.
2. **Module** in `src/games/<id>/index.tsx` implementing `GameModule` (`src/core/types.ts`):
   ```ts
   interface GameModule<S, A> {
     createInitialState(ctx: { players; settings; rng }): S;
     reducer(state: S, action: A, ctx: { rng }): S; // pure
     selectCurrentPlayerId(state: S): string | null; // null = simultaneous
     selectScores(state: S): Record<string, number>;
     selectResult(state: S): GameOutcome | null; // null while playing
     Component: React.ComponentType<GameViewProps<S, A>>;
   }
   ```
   The view only renders state and calls `dispatch(playerId, action)`; the session shell supplies the turn guard, restart, exit confirmation, result screen and history.
3. **Registry**: in `src/games/registry.ts` add `playable({ id, name, category, icon, description, minPlayers, maxPlayers, ... }, () => import('./<id>'))`. A game with no `load` stays "Coming soon" and gets no Play button. New icon names go into `src/components/GameIcon.tsx`.
4. **Tests**: engine tests with a seeded RNG, plus a Playwright journey that ends with `expect(errors).toEqual([])`.

## How to add questions

Questions are data in `content/<game-id>/*.json` (never in TypeScript), each with review metadata. Add an item, then run `npm run validate:questions`; it checks the schema, duplicate ids, answer-in-options, per-difficulty counts and rule sets per bank. `npm run content:import` loads questions from a CSV as drafts. Do not edit generated files by hand. The full guide, including a new bank or a whole new quiz game, is [docs/CONTENT.md](docs/CONTENT.md). **All 938 content items (questions, words and party words) are still `draft`**; `npm run validate:questions -- --release` fails until a person reviews them (see [docs/content-review.md](docs/content-review.md)).

## Deployment

The app is a static site: `npm run build` produces `dist/`. Configuration for both hosts is in the repo and covers the SPA fallback, security headers from [SECURITY.md](SECURITY.md) and cache rules (hashed `/assets/*` are immutable; `index.html`, `sw.js` and the manifest always revalidate, so updates reach installed apps).

- **Vercel**: import the repo. [vercel.json](vercel.json) sets the build command (`npm run build`), output directory (`dist`), rewrites and headers. No environment variables are needed.
- **Netlify**: import the repo. [netlify.toml](netlify.toml) sets the build command, publish directory (`dist`), the SPA redirect and headers.
- **Any other static host**: serve `dist/`, rewrite unknown paths without a file extension to `/index.html`, send the headers from `SECURITY.md`, and never long-cache `sw.js` or `index.html`. HTTPS is required (service worker and install).

After deploying, open the site once, then check offline by going offline and reloading. Run `npm run security` before every release.

## Installing as an app (PWA)

- **Chrome, Edge, Android:** use the in-app "Install" hint when it appears, or the browser's install button in the address bar or menu.
- **iPhone and iPad (Safari):** Share, then **Add to Home Screen**. iOS has no install prompt, so the in-app hint does not appear there. Installing also makes iOS keep the saved data longer.
- Once "Ready to play offline" appears, the app needs no connection. When a new version is available a prompt offers to reload.
- Keep a backup (Settings, **Export backup**): browsers can evict site data, especially for sites that are not installed.

## Definition of done

Each item was checked by running the command or test shown on the build at the commit that added this section (details and defects in [docs/qa-log.md](docs/qa-log.md)).

- [x] **All 26 games are playable end to end** with their player ranges (see Features). `npm run test:e2e`: 158 passed; every journey asserts no console or page errors.
- [x] **Planned games are data only and show no Play button.** No game is planned since Release 2; the rule is still tested. `registry.test.ts` (planned games have no `load`), `GameCard.test.tsx` and `HomePage.test.tsx` (Coming soon, no Play).
- [x] **Setup validation.** 2, 3 and 4 players accepted; 0, 5, duplicate names or colours, empty or over-long names rejected with a reason. `core.test.ts`, `PlayerSetup.test.tsx`.
- [x] **Turns, scores and restart behave** for 2, 3 and 4 players. `stores.test.ts`, `SessionShell.test.tsx`, e2e per game.
- [x] **Solo play never records a win** but records points and personal bests. `core.test.ts`, `stores.test.ts`, e2e solo journeys.
- [x] **Computer opponent** in Tic-Tac-Toe and Connect Four; games against it record no win and the computer gets no stats. `ai.test.ts`, `bot.test.tsx`, `phase12.test.tsx`, `phase12.spec.ts`.
- [x] **Personal bests per variant** (board size, grid, fleet, best-of, Calm mode) never mix. `variants.test.ts`, `brainGames.test.ts`, `phase13.spec.ts`.
- [x] **Education engine**: difficulty by age, shared mode and manual override; validation and typed answers; hint-penalised scoring; every question explained; no repeats in a session. `questions.test.ts`, `quizGame.test.ts`, `text.test.ts`, `quizGames.test.tsx`.
- [x] **Snakes and Ladders and Memory Match rules.** 18 and 14 engine tests, seeded e2e journeys for 2, 3 and 4 players.
- [x] **Rules of the Release 2 games.** Engine tests with seeded RNGs for every new game and e2e journeys per phase (`phase9.spec.ts` to `phase15.spec.ts`, Phase 11 as `phase11-*.spec.ts`).
- [x] **Leaderboard persists across reloads and excludes guests.** `platform.spec.ts`, `phase3.spec.ts`.
- [x] **Backup, restore, reset and corrupted storage.** `phase7.spec.ts`: export, reset, import and reload; invalid file rejected; reset cancel and confirm; corrupted storage is quarantined with a notice and the app keeps working. Hostile files (`__proto__`, HTML in names, empty, array, 3 MB) were probed and rejected.
- [x] **Works offline from the production build.** `npm run build && npm run offline:check` (load once, go offline, reload, play Flag Challenge, clean console); `offline.spec.ts` and the `offline-phase-*.spec.ts` files start every game offline; `npm run pwa:audit`: 253 precached files, 3 icons, SPA fallback.
- [x] **Responsive and accessible.** `responsive-matrix.spec.ts` (four widths x two orientations: no overflow, tap targets at least 44 px), `a11y.spec.ts` (names, focus, keyboard-only play), `npm run test:devices` (120 passed on iPhone, iPad, Pixel, desktop Chrome and Safari). Lighthouse 13.9 on the production preview: desktop 100 for performance, accessibility, best practices and SEO; mobile accessibility, best practices and SEO 100, performance 90 (layout shift 0.21 on first load, which predates Release 2).
- [x] **Reduced motion honoured; sound off by default and gesture-gated.** `motion.test.tsx`, `sound.test.tsx` (nothing plays before a user gesture or when off).
- [x] **No fast flashing.** Pattern Recall playback is clamped to at most 3 flashes a second (`schedule.test.ts`, plus a browser check in `phase13.spec.ts`); the Reaction Time signal changes at most twice a second (`reaction-time/engine.test.ts`).
- [x] **Security gate.** `npm run build && npm run security`: no secrets, no env vars, no network APIs, no injection sinks, CSP present, no source maps, `npm audit` clean. The e2e-only hooks (`__palDice`, `__palRoundSeconds`, `__palTimeScale`, `__palArcadeSpeed`), the Sliding Puzzle test solver and the dummy game are absent from `dist` (grep finds none).
- [x] **Content valid.** `npm run validate:questions`: 938 items, 0 errors.
- [x] **Static deployment config** for Vercel and Netlify matches `SECURITY.md` (`scripts/deploy-config.test.ts`: 15 checks on headers, SPA rewrite, immutable assets, uncached `sw.js`).
- [x] **Build, lint and types.** `npm run build` succeeds; `npm run lint` 0 errors, 0 warnings; `npm run typecheck` clean; `npm test` 741 passed.
- [ ] **Human content review.** Not done: all 938 content items are `draft` (the 110 party words need a careful child-safety read), so `validate:questions -- --release` fails by design. A person must review and mark them `reviewed`.
- [ ] **Real devices.** Not done: emulation only (WebKit, Chromium). The iOS install flow, speech voices, a screen-reader pass, the Pictionary drawing board on touch and arcade frame rates on a mid-range phone still need a real device.
- [ ] **Live deployment.** Not done: the Vercel and Netlify files are consistency-tested but have not been run on those hosts (no accounts or deploys were made).

## Licence and credits

Private family project. Flags come from the MIT-licensed `flag-icons` package, the display font is Baloo 2 (SIL OFL, bundled via `@fontsource`), icons are from `lucide-react`. Sounds are synthesised in code.

Map data: Made with Natural Earth (naturalearthdata.com), public domain; simplified and projected by `scripts/build-world-map.mjs`. Disputed areas are drawn neutral and are never asked about.
