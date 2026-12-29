# SPEC: the owner's brief

The owner's request, word for word, with the owner's later decisions worked in and marked **(changed)**. This file is the source of truth. Choices made where it is silent are in DECISIONS.md.

Build an offline point of sale app for a very busy fast food counter, from an empty repository to a finished product. I built one for a real client and lost the code. This is a fresh rebuild, for restaurants like his and for my portfolio.

## WORK ON YOUR OWN
- I am on my phone. Do not stop for approval, questions or a plan review. You have my approval for everything inside this repository: installing packages, committing, pushing, opening and merging your own pull requests, and publishing the website on GitHub Pages.
- When something is unclear, conflicting or missing, research it in official documentation, choose the best option for a busy counter, write the choice and the reason in DECISIONS.md, and continue.
- When something fails, find the cause and fix it. After three failed attempts, try a different approach.
- When something truly needs me or a real device, write it in NEEDS-OWNER.md and continue with everything else.
- After each phase, send me screenshots and two or three lines about what works, then start the next phase at once.
- First save this whole brief as SPEC.md. Keep PROGRESS.md current, so the work can continue correctly after an interruption.

## LIMITS
- No paid services. No secrets in the code. Do not touch any other repository. No force push.
- Never fake a result, skip a failing test or weaken a check to make it pass.

## THE TEAM
You are the architect and lead, on Claude Opus 5.6 at medium effort. You own SPEC.md, the structure, the shared types and the final decision. Create these agents in .claude/agents, with exactly this model and effort in each file's frontmatter:

- backend-engineer | model: claude-opus-5-6 | effort: high
  Order logic, storage, reports, printing, backup, Electron main process.
- frontend-designer | model: claude-opus-5-6 | effort: medium
  Screens, design, keyboard and mouse use, the website. Checks its own screenshots.
- tester | model: claude-sonnet-5-6 | effort: high
  Writes and runs the tests, uses the app like a hurried cashier, and tries to break it. Changes only test files and reports bugs to you.
- reviewer | model: claude-opus-5-6 | effort: high | read-only tools
  Starts fresh, without the builder's explanation. Compares the code with SPEC.md and reports only missing requirements, real bugs and security problems, each with proof.
- researcher | model: claude-sonnet-5-6 | effort: medium | read-only and web tools
  Checks official documentation and current versions before a technical choice. Returns a short answer with links.

How to use them:
- Settle the shared types first, then run agents in parallel only when they work on different files.
- Give each agent the goal, the files it owns, the relevant part of SPEC.md and how its work will be checked.
- Delegate only when it helps. Do small tasks yourself, because every agent uses my plan's limit.
- Confirm a reviewer or tester finding before fixing it, since some will be false alarms.
- Only if one hard bug survives three attempts, set backend-engineer to xhigh for that bug, then back to high. Never use max.
- If a model name is refused, use the alias opus or sonnet and note it in DECISIONS.md.

## LOOP FOR EVERY PHASE
Design, build, test, look at the screenshots, review, fix, and repeat until the checks pass and the reviewer finds no missing requirement or real bug. Then merge and continue. Split slow test suites into parts that run at the same time, without skipping any.

## PHASES
1. Order logic, storage and the counter screen, working in the browser
2. Receipt, cancelled orders, reports and settings
3. Windows desktop app, receipt printer, backup and installer
4. Live website, documents and the final review

## HOW THE COUNTER WORKS
The customer says the order. The cashier enters it, presses Enter, and a small receipt prints. The customer hands the receipt to the kitchen counter and collects the food. There is one cashier, one Windows laptop, one receipt printer, no internet and always a queue. Speed matters more than features.

## STACK
- Electron (latest stable), electron-vite, React, TypeScript in strict mode, Tailwind CSS
- SQLite through better-sqlite3, with journal_mode WAL and synchronous FULL, so a finished sale survives a power cut
- Receipts as raw ESC/POS bytes sent to the Windows printer queue. Avoid Electron's silent page printing, which has page size bugs on Windows.
- Vitest for logic, Playwright for the screens and the Electron app
- electron-builder for a Windows 10 and 11 installer, built on a GitHub Actions Windows runner, because this session runs on Linux
- Keep other dependencies few. Draw the charts without a chart library.

## STRUCTURE THAT MATTERS
- Order, totals and report logic is plain TypeScript with no Electron or React in it.
- Sales are stored behind one interface with two versions: SQLite for the desktop app and IndexedDB for the live website. The same test suite runs against both.
- Money is whole rupees, stored as integers.

## SCREEN SIZE (changed)
- Laptop only. Design for 1366x768 and 1920x1080. There are no phone or tablet layouts.
- On a small screen, show only a note: "Open this on a laptop."

## COUNTER SCREEN
- **(changed)** Speed first: cashiers with a queue must punch orders by keyboard or mouse without thinking. Add no new options.
- **(changed)** Each item button shows a picture of the food, its name, price and a small keyboard letter. The pictures are original, consistent SVG drawings, never downloaded images. Replacing one with a real photo later must be easy.
- Items: special burger (S), egg burger (E), plain burger (P), zinger (Z), roll (R), broast (B), chips (F), cold drink (C). Use sample prices.
- A letter adds one item. A number before it sets the quantity, so "2 Z C Enter" sells two zingers and a cold drink.
- Every action also works by mouse, with large buttons. Keys are shown on the buttons.
- Backspace removes the last line. Escape clears the order. One key reprints the last receipt.
- After Enter: save the sale, print, and show an empty order at once. Printing never blocks the next order.
- **(changed)** The receipt is never shown on screen, on the desktop app or the website. After Enter there is only a small "Order saved" line, Reprint, and the printer error message.

## RECEIPT
- 58 or 80 millimetre paper, chosen in settings.
- Order number (restarts each business day), date and time, items with quantity and price, total, then the restaurant's name, phone and a short thank you line at the bottom.
- **(changed)** Paper is saved: each item and its price share one line, and the second slip has only its own items. Made for the rush: black and white, small (about 3 to 4 inches long for a usual order), and the kitchen reads the order at one look without asking. Quantity and item are printed large, and the total is large below them. The counter and order number are small, on one line at the top. The restaurant's own picture, chosen in Settings, lies faintly behind the order and never touches a letter.
- **(changed)** There are two counters, Counter 1 and Counter 2. An order for both prints a slip for each, and an order for one prints one slip. The cut between slips is partial, so they hang together until pulled apart. Which counter makes an item is set with the item in Settings.
- **(changed)** A small line in Urdu at the foot of the first slip asks customers to wait, 25 minutes by default, so nobody argues at the counter. The time is chosen in Settings. Item names and numbers stay in English.
- If the printer is off or out of paper, the sale stays saved, a clear message shows, and the receipt can be reprinted.

## CANCELLED ORDERS
- An order can be cancelled after printing, with a confirmation. It stays in the records marked cancelled and never counts in sales.

## REPORTS
- Day end: items sold with quantities, cancelled orders, total sales. Printable on the receipt printer.
- Business day start time is a setting, 5 in the morning by default, so sales after midnight count for the night before.
- Month view: sales for each day, for this month and any earlier month.
- Dashboard: top items, slow items (including items with no sales), and sales by day.

## SETTINGS
- Add, edit, hide and reprice items. Old sales keep their old names and prices.
- Restaurant name, phone, paper width, printer, business day start.
- Automatic daily backup of the database to a chosen folder, and a restore that is tested.

## LEAVE OUT
Tables, delivery, customer credit, stock, user accounts, online payment, tax.

## LIVE WEBSITE
- The same screens on GitHub Pages, with 60 days of sample sales and data kept in the visitor's browser. **(changed)** No receipt preview: the website saves the order and does not print.
- Use an invented restaurant name and logo. Never mention my real client.
- **(changed)** It is for laptops, like the app. A phone shows only the note "Open this on a laptop."
- **(changed)** The website says "Sample data. Your orders stay in this browser." Do not use the word "demo".

## DESIGN
Give it its own look, suited to a hot, noisy fast food counter: large type, strong contrast, readable at arm's length. Avoid the generic dashboard template look. Make visuals look better.
- **(changed)** Calm: a neutral background and one accent color, no striped awning. The current order and its total are large and clear. Red is kept for errors.

## GIT AND GITHUB
- The repository owner must be CodeWithHamzaa, my personal account, never Abdul-Hameed-ISSM. A wrong owner is the one reason to stop.
- Commit after each working part as Abdul Hameed <132392699+CodeWithHamzaa@users.noreply.github.com>, with no co-author or "generated by" lines.
- If merging or pushing to main is refused, keep working on your branch and leave one final pull request for me.

## DOCUMENTS
- CLAUDE.md under 40 lines: commands, and only the rules that the code does not show.
- README: what it does, live link, screenshots, installing on Windows, connecting a receipt printer, and how the website differs from the desktop app.

## DONE MEANS
- "npm run check" runs typecheck, lint, Vitest and Playwright, and passes, here and on GitHub Actions.
- Tests cover: totals and quantities, a price change not altering old sales, cancelled orders left out of every report, a sale at 1 in the morning, month boundaries, printer failure then reprint, the app killed right after Enter with the sale still there, backup then restore, and a full order using only the keyboard.
- Receipt bytes are checked against saved samples for both paper widths.
- The Windows installer builds on GitHub Actions, the installed app starts there, and it can be downloaded from a GitHub release.
- The live website opens and a full order works on it at laptop size. **(changed)**
- You have looked at screenshots of every screen at 1366x768 and 1920x1080 **(changed)** and fixed what looked wrong.
- The reviewer's final report has no open missing requirement or real bug.

Be ambitious within this scope: empty states, error messages and keyboard focus finished properly, not extra features. At the end, give me the live link, the download link, the check output, screenshots, two honest resume lines, what you could not test, and a short checklist for a real laptop with a real receipt printer.
