# Upstream PR I: the Looks a game offers, the small map's slot — working notes

2026-11-19. For ultima5, stacked on PR #34 (`dungeon-map-core`, `6f2ec97`, open): worktree
`ultima5/.worktrees/u4-enhanced-seams`, branch `u4-enhanced-seams`, commit `4750802`, PR #35 (base `dungeon-map-core`).
Plan 8a, task 1. Two seams, no behaviour change for Ultima V.

## The problem

Ultima IV's Enhanced screen (plan 8a, `docs/u4-remastered-audit.md` §4, §6 item 1) is turned on in PC EGA before its
Remastered art exists:
- Appearance's Look offered Ultima V's eight sets (`settings.ts TILES`/`PC_TILES`, `menu.ts` Look line), and a fresh
  player's settings are Remastered (`DEFAULTS.tiles 'modern-pc'`) - which Ultima IV cannot draw yet.
- The Standard look's small dungeon map sat over the log's rows 9-17 (`dungeonMap.ts LOG_COVER`, `SLOT.y` 75): under
  Ultima V's six-line panel. Ultima IV's panel is eight members, food and gold, and the band: its log begins at row 11.

## The design

- `useLooks(looks | null)`: module state set by a game's entry (as `useSaves`, `useGameSpec`); `looksOffered(tileSet)`
  the list (Retro without Remastered). `loadOptions` puts a look not offered to the first offered. Ultima V sets none:
  its eight; every saved combination loads as before (tested). menu.ts's Look line and devStarts.ts's `?tiles=` read it.
- `DungeonMapSource.slotRow?`: the log's first row the small map (or the whole map's small view) covers, nine rows;
  unset 9. `SLOT`/`LOG_COVER` became `slotOf(src)`/`logCover(src)`.
- Stacked on #34 (ruling): the slot seam extends #34's source, not on `main` yet.

## Log

- The worktree needed `npm ci` in `web/` and `desktop/`, and the `gamedata/` symlinks.
- Suites: #34 295 files, 2378 passed, 5 skipped; branch 296 files, 2383 passed, 5 skipped (+4 looks, +1 slot). nodata
  547. tsc, lint, build, prettier clean.
