# Needs the owner or a real device

- [ ] Test with a real receipt printer: print a test from Settings, sell an order for both counters, switch the printer off and sell again, take the paper out and sell again.
- [ ] With the real printer, check that the last line is not hidden or torn on 80 mm paper. Only one empty line is fed there to save paper, because most of those printers have a cutter that feeds by itself.
- [ ] Print one slip with the restaurant's picture and check that it is faint but visible. If it is too dark or too light, change `INK` in `src/renderer/settings/pictureDots.ts`.
