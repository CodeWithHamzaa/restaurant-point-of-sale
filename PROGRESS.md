# Progress

Read SPEC.md, then DECISIONS.md, then this file. **Start the next phase only when the owner asks.**

## Where it stands
All four screens work in the browser with sample sales (`npm run dev:web`) and as a desktop app (`npm run dev`). Counter (F1), Orders (F2), Reports (F3) and Settings (F4). `npm run check` runs typecheck, lint, the logic tests and the browser tests (1366x768, 1920x1080, a test page with a pretend printer, and the desktop app itself, which needs a screen: `xvfb-run -a npm run check`).

`windows.yml` prints through the real Windows spooler, builds the installer, installs it and starts the installed app. There is no live website yet. The reviewer has checked phase 1 (order logic, storage and the counter screen) and phase 2 (receipt, cancelled orders, reports and settings). Its six findings are fixed and tested.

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

- **Phase 3: Windows desktop app, receipt printer, backup and installer**
  - `src/main`: window, `records.ts` (open, back up, restore), `backup.ts`, `printer/` (`spooler.ts` talks to winspool.drv through koffi, `worker.ts` is its own process, `filePrinter.ts` is for tests)
  - `src/preload` and `src/desktop`: the only way from the screens to the records
  - `tests/windows/spooler.test.ts`, `tests/e2e/desktop`, `tests/unit/backup.test.ts`
  - Every push to main releases the version in `package.json` once

## Written but never run
- `website.yml` starts by hand only until phase 4

## Left
- [ ] **Phase 4: live website, README, CLAUDE.md, final review of everything**

## Known unknowns
- The GitHub Pages source setting cannot be read from the cloud session. The first deploy will show whether it accepts GitHub Actions.
