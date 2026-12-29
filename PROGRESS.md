# Progress

Read SPEC.md, then DECISIONS.md, then this file. **Start the next phase only when the owner asks.**

## Where it stands
All four screens work in the browser with sample sales: `npm run dev:web`. Counter (F1), Orders (F2), Reports (F3) and Settings (F4). `npm run check` runs typecheck, lint, the logic tests and the browser tests (1366x768, 1920x1080, and a desktop test page with a pretend printer).

There is no desktop app and no live website yet. The reviewer has checked phase 1 (order logic, storage and the counter screen) and phase 2 (receipt, cancelled orders, reports and settings). Its six findings are fixed and tested.

## Done
- SPEC.md, the five agents, DECISIONS.md
- **Phase 1: order logic, storage and the counter screen**
  - `src/core`: types, order entry, keys, business day, reports, receipt and day end layout, ESC/POS bytes, checks, and `CounterService`, which holds the rules
  - `src/storage`: SQLite and IndexedDB behind `SalesStore`, both run by the same tests in `tests/unit/counter.test.ts`
  - `src/web`: 60 days of sample sales and the website's `CounterApi`
  - `src/renderer/counter`, where `session.ts` holds what each key does, without React
- **Phase 2: receipt, cancelled orders, reports and settings**
  - `src/renderer/App.tsx` (navigation), `orders/`, `reports/`, `settings/`, with shared `Dialog`, `Stepper` and `useData`
  - The receipt in large type, and one slip for each of the two counters (`slipsOf` in `src/core/receipt.ts`)
  - Receipt bytes saved in `tests/golden` for both paper widths
  - Printer choice and test print show when `api.desktop` exists. Only the test page provides it so far

## Written but never run
- `website.yml` and `windows.yml` start by hand only for now. Phase 3 and phase 4 give them back their automatic triggers. `windows.yml` needs `dist:win` and `vitest.windows.config.ts`, which do not exist yet
- koffi is installed for phase 3 but not used yet

## Left
- [ ] **Phase 3: Windows app**
  - `src/main`, `src/preload`, `electron.vite.config.ts`, `electron-builder.yml` (name Tez Counter, per-user NSIS, file `Tez-Counter-Setup-<version>.exe`), icon
  - Printing through koffi and winspool.drv, away from the main thread. Watch the job after writing. If it does not leave the queue, delete it and report the problem. v4 drivers need datatype XPS_PASS instead of RAW
  - `COUNTER_PRINT_DIR` file printer for tests, never possible in the packaged app
  - Daily backup, checked before it replaces a file, and restore, which copies the current data aside first
  - `--smoke-test=<json path>` in the packaged app, `vitest.windows.config.ts` and `tests/windows/spooler.test.ts` (queue "Counter Test", port 9100)
  - Settings: backup folder, back up now, last backup, restore (the `DesktopApi` type has the calls, the screen does not show them yet)
  - The test that kills the app right after Enter
- [ ] **Phase 4: live website, README, CLAUDE.md, final review of everything**

## Known unknowns
- The GitHub Pages source setting cannot be read from the cloud session. The first deploy will show whether it accepts GitHub Actions.
