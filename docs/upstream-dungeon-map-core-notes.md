# Upstream PR H: the dungeon map for any game — working notes

2026-11-19. For ultima5, on `origin/main` (8777239, after #32): worktree `ultima5/.worktrees/dungeon-map-core`, branch
`dungeon-map-core`, commit `6f2ec97`, PR #34. Plan 7b, task 1. A refactor: no behaviour change for Ultima V.

## The problem

Ultima IV's dungeon map (plan 7b, decision 7) wants Ultima V's map as it is: 'small' a corner, 'full' the whole view,
the Standard look's small and whole-level maps, the felt cells in the dark. `dungeonMap.ts` read Ultima V:
- the cells from the save (`kindOf` of DUNGEON.DAT's bytes, `joins` its hidden doors 0xD0);
- the look (`cellLook`: Ultima V's tile numbers and dungeon tints; `DUNGEON_CREATURES`; `world.ts partyFigures`);
- what was seen (`g.fog.placeSeen`, `fog.ts creatureSeen`, `inTheDark`: d58a6/d58a7);
- the screen (Ultima V's view box 0x10-0xAF by 0x0E-0xB2, `frame.ts compactPanel`, `Win.messages`).

## The design

- `dungeonMap.ts` takes a `GameCore` and reads `DungeonMapSource { view, standard(), compact(), leader(), level() }`,
  set per game by `useDungeonMap(g, s)` (a WeakMap, as `useSpeaker`). `level()` is a `MapLevel { scene, x, y, facing,
  kind, detail, joins, known, dark, creatures, look }`, or null outside a dungeon.
- `ultima5DungeonMap.ts`: `kindOf`, `cellLook`, `DUNGEON_CREATURES` and the tile tables moved unchanged; Ultima V's
  source holds exactly the reads the map made. `Game` sets it beside its speaker.
- `Kind` gains `orb`, `altar`, `trap` (Ultima IV's; drawn in the EGA look's shapes). A look with no tiles draws the
  shapes (ruling: Ultima IV's Retro PC EGA has no Standard tiles; Ultima V's `cellLook` always gives one).
- `feltCells` moved from fog.ts (it reads only the party's cell).
- Not moved (ruling): `fog.ts` stays Ultima V's - its worlds, settlements, gates and names are Ultima V's, and the map
  reads a level's record through `known()`, the per-game seam for the fog's store. Ultima IV keeps its own record
  (seen, and a trap's or secret door's finding, decision 7) beside its save. `byCompass` stays Ultima V's rule (the
  Standard look's whole map); Ultima IV has its own (`u4/game/levelMap.ts`).

## Log

- tsc mapped the importers: `dungeon.ts` (kindOf), `ui/interiorMap.ts` (cellLook, kindOf), `dev/dungeon.ts`
  (DUNGEON_CREATURES), `dev/mapcells.ts` (kindOf), `tests/dungeonmap.test.ts`, `tests/interiormark.test.ts` - import
  paths only.
- The worktree needed `npm ci` in `web/` and `desktop/`, and `gamedata/` symlinks to the main checkout's files.
- Suites: main 294 files, 2373 passed, 5 skipped; branch 295 files, 2378 passed, 5 skipped (+4 source, +1 fence).
  nodata 547 (main 546). tsc, lint, format, build clean.
- Browser: the desktop app's pane was hidden (its page ran in the background and took no keys), so the check ran in a
  headless Playwright browser against the worktree's dev server (`?play&new&peek&at=dungeon:1`; the canvas focused, a
  torch's light set by script). Standard look: the small map (ladder, cobbles, the leader and pointer; felt cells in
  the dark), the whole-level map with the small view beside it, a compass step south. EGA look: the corner map and the
  whole-view map, the level's creature a red mark. No console errors. (Keys reached the game only once the canvas had
  focus - the same on main.)

## Follow-ups for the PR (from ultima4's review of plan 7b)

- `dungeonMap.ts`'s `const LOG = 2` (the text window the Standard look's small map covers) duplicates Ultima V's
  `frame.ts Win.messages`: it should come from the source (a `log` window number beside `view`), or carry a comment that
  it must match `Win.messages`. Not changed in #34 as opened.

