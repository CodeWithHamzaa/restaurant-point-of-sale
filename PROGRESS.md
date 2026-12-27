# Progress

Read SPEC.md, then DECISIONS.md, then this file. **Paused by the owner on 27 December 2026. Continue only when the owner asks.**

## Where it stands
There is no working app yet: no screens, no desktop app, no website. The logic below them is done and tested.

Last results: typecheck passes for `src/core` and for storage and tests, and fails for the web part because `src/renderer/startApp` does not exist yet. For the same reason `vite build` fails, and `electron-vite build` fails because it has no config. Lint is clean. Vitest: 48 of 48 pass.

## Done
- SPEC.md, the five agents, DECISIONS.md
- `src/core`: types, order entry, keys, business day, reports, receipt and day end layout, ESC/POS bytes, checks, and `CounterService`, which holds the rules
- `src/storage`: SQLite and IndexedDB behind `SalesStore`, both run by the same tests in `tests/unit/counter.test.ts`
- `src/web`: 60 days of sample sales and the website's `CounterApi` (never run in a browser yet)

## Written but never run
- `.github/workflows`: check, website, windows. They call scripts and files that do not exist yet: `npm run check`, `build:web`, `dist:win`, `vitest.windows.config.ts`
- `playwright.config.ts`, `scripts/e2e.mjs`
- koffi and the two fonts are installed but not used yet

## Left
- [ ] **Phase 1: counter screen in the browser**
  - `src/renderer/startApp.tsx` exporting `startApp(open: () => Promise<CounterApi>)`, the app shell and the counter screen
  - Design: painted, back-lit fast food sign. Pickle green wall #0F3D2E, mustard keys #FFC72C, white paper ticket on a rail that tears off when Enter saves, red only for cancel and errors, Archivo variable type, IBM Plex Mono for the receipt paper
  - Playwright tests in `tests/e2e/web`, the `check` script, review, pull request, merge
- [ ] **Phase 2: receipt, cancelled orders, reports, settings** (screens; their logic is done)
- [ ] **Phase 3: Windows app**
  - `src/main`, `src/preload`, `electron.vite.config.ts`, `electron-builder.yml` (name Tez Counter, per-user NSIS, file `Tez-Counter-Setup-<version>.exe`), icon
  - Printing through koffi and winspool.drv, away from the main thread. Watch the job after writing. If it does not leave the queue, delete it and report the problem. v4 drivers need datatype XPS_PASS instead of RAW
  - `COUNTER_PRINT_DIR` file printer for tests, never possible in the packaged app
  - Daily backup, checked before it replaces a file, and restore, which copies the current data aside first
  - `--smoke-test=<json path>` in the packaged app, `vitest.windows.config.ts` and `tests/windows/spooler.test.ts` (queue "Counter Test", port 9100)
  - Receipt bytes saved in `tests/golden` for both paper widths, and the test that kills the app right after Enter
- [ ] **Phase 4: live website, README, CLAUDE.md, final review**

## Known unknowns
- The GitHub Pages source setting cannot be read from the cloud session. The first deploy will show whether it accepts GitHub Actions.
