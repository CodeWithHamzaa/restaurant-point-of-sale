# Progress

Read SPEC.md, then DECISIONS.md, then this file. **Stopped after the counter screen, as the owner asked. Start the next part only when the owner asks.**

## Where it stands
The counter screen works in the browser with sample sales: `npm run dev:web`. It is for laptops only, with food pictures and no receipt on screen, as the owner decided after the first version. `npm run check` passes: typecheck, lint, 56 logic tests and 25 browser tests (1366x768, 1920x1080, and printer trouble).

There are no other screens, no desktop app and no live website yet. No independent review has been done, because the owner asked for no agents in this part.

## Done
- SPEC.md, the five agents, DECISIONS.md
- `src/core`: types, order entry, keys, business day, reports, receipt and day end layout, ESC/POS bytes, checks, and `CounterService`, which holds the rules
- `src/storage`: SQLite and IndexedDB behind `SalesStore`, both run by the same tests in `tests/unit/counter.test.ts`
- `src/web`: 60 days of sample sales and the website's `CounterApi`
- `src/renderer`: `startApp`, the header, the counter screen and the food pictures. `counter/session.ts` holds what each key does, without React
- `npm run check`, run on GitHub by `check.yml`

## Written but never run
- `website.yml` and `windows.yml` start by hand only for now. Phase 3 and phase 4 give them back their automatic triggers. `windows.yml` needs `dist:win` and `vitest.windows.config.ts`, which do not exist yet
- koffi is installed for phase 3 but not used yet

## Left
- [ ] **Phase 2: receipt, cancelled orders, reports, settings** (screens; their logic is done). Add navigation (F1 to F4) to `startApp.tsx`, and load the menu and settings again after they change
- [ ] **Phase 3: Windows app**
  - `src/main`, `src/preload`, `electron.vite.config.ts`, `electron-builder.yml` (name Tez Counter, per-user NSIS, file `Tez-Counter-Setup-<version>.exe`), icon
  - Printing through koffi and winspool.drv, away from the main thread. Watch the job after writing. If it does not leave the queue, delete it and report the problem. v4 drivers need datatype XPS_PASS instead of RAW
  - `COUNTER_PRINT_DIR` file printer for tests, never possible in the packaged app
  - Daily backup, checked before it replaces a file, and restore, which copies the current data aside first
  - `--smoke-test=<json path>` in the packaged app, `vitest.windows.config.ts` and `tests/windows/spooler.test.ts` (queue "Counter Test", port 9100)
  - Receipt bytes saved in `tests/golden` for both paper widths, and the test that kills the app right after Enter
- [ ] **Phase 4: live website, README, CLAUDE.md, final review of everything, including phase 1**

## Known unknowns
- The GitHub Pages source setting cannot be read from the cloud session. The first deploy will show whether it accepts GitHub Actions.
