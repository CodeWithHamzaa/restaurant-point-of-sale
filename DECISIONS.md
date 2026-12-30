# Decisions

Choices made where SPEC.md is silent, with the reason. Newest at the bottom.

## Team
- **Agents run through a general agent in the first session.** Claude Code loads `.claude/agents` when a session starts, so files made during a session cannot be called by name. Each role runs with the model and effort from its file, and reads that file first. The model picker takes aliases there, so `opus` and `sonnet` are used.

## Names
- The product is **Tez Counter** (tez means fast). The invented restaurant on the website is **Bijli Burger** (bijli means lightning).

## Counter screen
- **An empty screen means the sale is on disk.** After Enter, the order clears only once the save has finished, which takes a few milliseconds. Keys pressed in that moment are kept for the next order. If the save fails, the order stays on screen.
- **The same letter again grows the last line** (Z Z Z is 3 zingers). Any other entry starts a new line, so Backspace takes back only the latest entry. The receipt combines equal items, so the kitchen reads each item once.
- **Backspace first takes back a typed number**, then the last line.
- **Enter with a number still waiting ("2 Z 3 Enter") does not sell.** The cashier meant to add something, so the screen asks "3 of what?".
- **The largest quantity in one entry is 999.** A further digit is ignored.
- **Reprint is the `/` key.** It is on the main keyboard and the number pad, needs no Shift or Fn on cheap laptops, and can never clash with an item letter.
- **F1 to F4 change screens**, because letters belong to items and the browser keeps Ctrl and Alt numbers. Escape on another screen returns to the counter.
- **A held key counts once.** A wet or stuck key must not add twenty zingers.
- **The number pad works with Num Lock off, and letters work with an Urdu keyboard layout.**

## Sales and days
- **Each sale stores its business day when it is saved.** Changing the day start later never moves old sales.
- **Each order gets an id before it is saved,** so sending it twice stores it once.
- **Cancelled orders keep their number.** Numbers are never reused, so gaps cannot hide anything.
- **A cancelled order's receipt cannot be printed again,** because the kitchen would cook it.
- **Items are hidden, not deleted.** The records need them, and the brief asks only for hide.
- **Reports are worked out from the sales every time.** There are no stored totals that could disagree.

## Receipt
- **A repeat print says REPRINT at the top,** so one order is not cooked twice. The first slip that really comes out has no mark, and every later one has it, whatever failed in between.
- **Items, quantities and the total are double size, and the item's price is small on the same line.** The kitchen needs what and how many. A name too long for that is printed narrower before it takes a second line.
- **The second slip has only its own items.** The total, the waiting line, the picture and the phone are on the first.
- **The width comes from the paper roll** (58 or 80 millimetres, about 2.3 or 3.1 inches). The length grows with the order, so no paper is wasted.
- **The first line is small: the counter on the left, the order number on the right.** The next has the date, and "1 of 2" when there are two slips. Then come the slip's own items.
- **An item without a counter of its own joins the first slip.** Cold drink starts that way, so a drink alone never adds a slip.
- **The counter is looked up when the slip prints,** so a reprint goes where the item is made today.
- **All slips of an order are one print job.** If the paper runs out half way, printing again gives all of them.
- **The Urdu line is printed as a drawing,** because receipt printers have no Urdu letters. `scripts/receipt-art.mjs` draws it once for each waiting time (10 to 60 minutes) in Noto Nastaliq Urdu (open license), so the app needs no Urdu font.
- **The picture is turned into faint dots in Settings,** at most 40 by 40 millimetres, and kept with the settings. The photo itself is never stored or put in the code.
- **With a picture, the whole slip is sent as dots,** because a printer cannot put its own letters over a picture. White is kept around every letter. Without a picture the printer's own letters are used, which is faster on a slow cable.
- **Names use English letters and numbers.** Cheap receipt printers have no Urdu letters, so Settings refuses them with a clear message instead of printing question marks.
- **The receipt shows the calendar date and time,** also after midnight. The business day is used in reports.

## Storage
- **better-sqlite3 13 uses Node-API** and ships a ready Windows binary, so nothing is compiled and the same install works in Node and Electron.

## Printing on Windows
- **koffi calls the Windows spooler directly.** It ships a ready Windows binary. A PowerShell helper starts slowly and antivirus tools distrust it.
- **Windows accepts a job even when the printer is off.** So the app watches the job. If it does not leave the queue, the app removes it and says so. Otherwise it would come out later, next to the reprint, and be cooked twice.

- **The printer runs in a process of its own.** A driver that hangs or crashes is stopped after 40 seconds, and the counter never waits for it.
- **A slip that does not leave the Windows queue is taken back:** after 2.5 seconds of trouble that Windows reports, or 20 seconds in any case, longer on a serial cable. When the app closes it gets 2 seconds.

## Records, backup and restore
- **The records are in the Windows user's own app folder** and survive an uninstall and every update.
- **The backup runs when the app opens, every hour, and when it closes.** All of a day goes to one file, so there is one file for each business day, and the newest 60 are kept. Each file is checked before it replaces the one before. A file there with orders this laptop does not have, as after a change of laptop, is kept as `...-kept-....db`.
- **The backup runs in a thread of its own,** because a slow USB stick would hold up the counter for seconds.
- **When a backup fails, a red "No backup" mark shows beside Settings on every screen** until one works.
- **A restore keeps the present records** (`before-restore-...db`) and never deletes them. The printer and backup folder of the laptop stay as they are.
- **When the records file is damaged, the app opens to "Restore a backup".**

## Desktop app
- **The installer is for one Windows user and needs no administrator.** It is not signed, because a certificate costs money, so Windows shows a warning the first time.
- **The page runs in Chromium's sandbox** and can call only the named requests in `src/main/bridge.ts`.
- **The installed app can test itself** with `--smoke-test=<file>`, on empty records of its own. GitHub does this after every build.

## Look
The owner replaced the first design (green wall, awning, phone layout, receipt on screen) with a calmer one for laptops only.
- **Grey floor, white buttons, one amber accent.** Amber means "this is it": the newest line, a waiting number, and Finish order. Red is only for errors. The colors of the food are the only other colors.
- **The picture is what the eye finds first,** the letter is a small key cap in the corner.
- **A photo replaces a drawing by its file name:** `src/renderer/pictures/photos/zinger.jpg`. No code changes. An item the owner adds later shows a paper bag until it has a photo.
- **The number keys are one row in keyboard order,** and Remove last, Clear and Finish order sit under the order they change.
- **Trouble with the printer has its own fixed place** and shows one receipt at a time, so the item buttons never move under a hand.
- **The counter needs a window at least 1024 pixels wide.** Below that only "Open this on a laptop." shows and keys do nothing, but an order already started is kept.
- **Everything scales with the window,** so 1366x768 and 1920x1080 show the same screen in two sizes. It also fits a browser window with its bars showing.
- **Reprint on the website says that it has no printer,** because pretending to print would be false.

## Orders, reports and settings
- **Orders opens on today with the newest order chosen,** because an order is nearly always cancelled a minute after it was sold. Typing its number finds an older one.
- **The cancel question starts on "Keep order",** so a hurried Enter never cancels a sale. Cancelling cannot be undone.
- **An order cancelled while its receipt still waits for the printer is not printed.**
- **The month is a wall calendar.** Every day's figure can be read, weekends line up, and pressing a day opens its day end. It also serves as the table behind the dashboard's chart.
- **The dashboard covers 7 or 30 days.** Top items are the best five by number sold. Every other item on the menu is in slow items, with "Not sold" where that is true.
- **Settings save when a field is left or Enter is pressed.** There is no Save button to forget. A refused value stays in its field with the reason, and the first F1 to F4 press after it does not leave the screen.
- **Printing the day end again carries no mark,** because nothing is cooked from it.
- **The website can start again with new sample data,** so a visitor who changed the menu can get it back.

## Tests
- **Receipt samples are saved twice in `tests/golden`:** the exact bytes, and a text version a person can read. After a wanted change, `UPDATE_GOLDEN=1 npx vitest run receipt` writes them again.
- **Printer trouble is tested on a small test page** (`tests/e2e/harness`) that shows the counter as the desktop app does, with a printer the test controls. It is never part of a build.
