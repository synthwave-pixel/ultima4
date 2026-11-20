# Upstream PR #41: a look for a game's VGA upgrade, and the Look line in a game's own words — working notes

2026-11-19. For ultima5, off `origin/main` (`3023424`, #39 merged): worktree `ultima5/.worktrees/u4-looks-pc`, branch
`u4-looks-pc`, commit `b6e1505`, PR #41 (base `main`, https://github.com/synthwave-pixel/ultima5/pull/41). Plan 10a,
task 0 (`docs/superpowers/plans/2026-11-19-u4-looks-pc.md`). No behaviour change for Ultima V.

## The problem

Plan 10a (`docs/u4-looks-audit.md` §7 item 1) adds two of Ultima IV's period looks drawn from the player's own PC
files: PC CGA, whose Look value Ultima V already has, and the Upgrade's VGA, which no Look value named. And Ultima V's
Look line notes (`menu.ts TILES_NOTES`) are Ultima V's words for every game: Ultima IV's PC EGA was called "the 1988 PC
game's own tiles".

## The design

- `settings.ts`: `Tiles` gains `'pc-vga'`, named "Upgrade VGA" in `TILES_NAMES`. It is not in Ultima V's `TILES` (the
  eight it offers) nor `PC_TILES` (its Retro seven, which its dev pages walk), so Ultima V never offers it. `ALL_TILES`
  (the eight and `'pc-vga'`) is what `normaliseOptions` keeps a saved look against: a game offering Upgrade VGA keeps it
  across loads; a look not offered still loads as the game's first (`lookOffered`, unchanged).
- `useLooks(looks, ownNotes = {})`: a game's own words for the Look line, `lookNote(t)`; `menu.ts` says them over
  `TILES_NOTES` where given. `useLooks(null)` puts back Ultima V's looks and words.
- `menu.ts TILES_NOTES` gains the `'pc-vga'` row (a `Record<Tiles, string>`).
- `main.ts`: Ultima V's `makeTiles` gives no art for `'pc-vga'`, as for `'modern-pc'` (for the type only).
- Not changed: `skins.ts frameFor` already gives a skin's frame in Retro as in Enhanced, so Ultima IV's Retro frame in a
  look's colours needs no seam (owner's answer 3(b)); `PcTiles` takes `'pc-vga'` by its type.

## Log

- Test first (`tests/looksOffered.test.ts`): Upgrade VGA never Ultima V's, kept for a game that offers it in either
  interface (and its first, Retro's, when no longer offered), the Look line saying a game's own note. tsc flagged
  `main.ts`'s `loadSheetArt(kind)`, its kinds not taking `'pc-vga'`: answered there.
- The worktree's `web/node_modules`, `desktop/node_modules` and `gamedata/` links to the ultima5 checkout's.
- Suites: lint, build, `prettier --check src tests tools` clean; `npm test` 298 files, 2397 passed, 5 skipped;
  `test:nodata` 67 files, 554 passed.
- Pushed with the default credential (the session refused the `-c credential.helper` form); PR #41 opened, not merged.
- Merged into ultima4's plan 10a branch (`7094324`).
