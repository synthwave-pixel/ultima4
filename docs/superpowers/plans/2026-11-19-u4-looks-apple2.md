# Ultima IV's period looks, 10b: the Apple II (Apple Color, //e, //c) - Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Apple II's three looks - Apple Color and the //e's and //c's monochrome monitors - in every copy of the
port: the Apple's own tiles from shipped sheets, moving as the Apple moved them, and the Apple's own line dungeon.

**Architecture:** A tool (`npm run u4apple2`) reads the developer's 4am-crack disk images (DOS 3.3), decodes SHP0/SHP1
and writes two sheets to `web/public/graphics/` as Ultima V's Apple tool does: the tiles in the Apple's colours (the
hi-res colour rule) and their lit bits alone, white on black (tinted green or white at run time for the //e and //c).
At run time the three rows of `PERIOD_LOOKS` fetch the sheets, draw each tile through `cellArt`, and move them with an
`AppleEffects` that does what SUBS.s's `scroll_tiles`, `animate_fields` and `animate_flags` did to the tiles' bytes.
The line dungeon is a `LineLook` built from DNGD.s's tables laid into the 176-pixel view at 8/7.

**Tech Stack:** TypeScript, Vite, Vitest; the engine's StandardArt/Screen (shared with ultima5, untouched).

**Spec:** `docs/u4-looks-audit.md` (§1 "The Apple II", §3 "The Apple II (DNGD.s)" and "What the renderer needs per
machine", §5, §6, §7 item 2, §8 "The owner's answers", which override its recommendations) and the contract in
`docs/superpowers/plans/2026-11-19-u4-looks-pc.md` "Interfaces". Reference: u4remasteredA2 `documented`
(`underworld/DNGD.s`, `program/SUBS.s`, `include/tiles.i`).

## Global Constraints

- Owner's answer 1(a): the Apple's art ships as sheets made by the tool from the developer's disks
  (`gamedata/other/apple2/Ultima IV (4am crack)/`); the looks need nothing from the player and are offered in every
  copy (no `installed`).
- Owner's answer 2(c): pictures stay EGA in every look. 3(b): Retro's frame and lettering are START.EGA and
  CHARSET.EGA recoloured (10a does it for any look with a skin) - no Apple font or glyph border.
- Enhanced: the port's lettering and panel, the frame flat in the look's colours (`SKIN_SPECS.apple2/apple2e/apple2c`
  colours through `colourSkin`).
- The dark draws nothing; Ultima IV's rules unchanged; a look never spends the game's dice (the art's and the view's
  own generators).
- Stay inside the 10a contract: one block of rows in `PERIOD_LOOKS`, own new files; edits to files 10c may touch
  (`package.json` scripts, `lineLooks.ts`, `dungeonView.ts`, docs, shared tests) a few added lines each.
- Art mapping tweakable: one readable map (`web/src/u4/ui/apple2Map.ts`); a change is one edit and `npm run u4apple2`.
- Tests that need the disk images skip cleanly without `gamedata/other`; `npm run -s test:nodata` unaffected.
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. No push, no merge into main.

## Rulings (made in planning)

1. **Sheets as Ultima V's**: `apple2-u4-tiles.png` (colour, 448x128: 256 tiles of 14x16, 32 to a row) and
   `apple2-u4-mono.png` (the same, lit bits white on black); the //e and //c are the mono sheet tinted
   (`APPLE_GREEN`, `APPLE_WHITE` of `skins.ts`), as Ultima V's.
2. **The colour rule is Ultima V's** (`tools/art/apple2.ts row()`), one runtime copy (`hiresRow`) the tool and the
   animation share, tested equal to Ultima V's for every byte pair.
3. **Apple Color's walls solid, the //e's and //c's in columns.** DNGD.s lights every other column with the palette bit
   set; a colour monitor shows that as a solid blue or orange face (the same colour rule as the tiles: a dark pixel
   between two lone lit ones takes their colour), a monochrome one as stripes. Columns by the port's own parity
   (`lit` default): ink 1 (blue, the Apple's even columns) on the port's odd ones, as Apple column 7 is port column 8
   - an 8/7 remap of every column would beat every 8 pixels.
4. **Inks** (EGA numbers through `inkOf(APPLE_PALETTE)`): faces 9 (blue) and 12 (orange), doors/ladders/holes 15
   (white); fields poison 10 (green), energy 9 (blue), fire 12 (orange), sleep 13 (violet) - `rand_field_byte`'s masks
   and palette bit read through the colour rule (0x55 odd columns, 0xAA even; the palette bit for energy and fire).
   Pattern a/b: ink 1 is pattern b's colour facing north/south (blue, `set_wall_pattern_b`), as the PC's ink 1 is its
   face ahead then.
5. **Geometry** `APPLE_LINES` from DNGD.s's tables, x laid in at `port = round(8 + (a - 7) * 8 / 7)` (right edges of
   a byte box at the next pixel's left less one); y as they are. Things: DNGD's four sprites - 28 Apple pixels
   (32 port) by 64 rows at 0x70 (each source row four times), 32 by 32 at 0x68, 16 by 16 and 16 by 8 at 0x60.
6. **One painter change** (`dungeonView.ts quad`, a few lines; `LineLook.edges?: 'together' | 'apart'`): the Apple's
   `draw_wall` steps a face's top and bottom each on its own error, so a side door's top edge reaches its own end
   (0x34 to 0x3D) rather than following the bottom's sixteen rows as the PC's Gra_18 does. The contract cannot say this
   in data. Default `'together'` (the PC's), so no other look changes.
7. **Not drawn as the Apple**: the PC's tiny wall at depth 4 (the Apple's loop stops at depth 3; the port's painter
   draws a 2-pixel face at the vanishing point) - kept, a deferred minor.
8. **Animation as SUBS.s**: water (0x00-0x02) and lava (0x4C) a row down a tick; the fields (0x44-0x47) new random
   bytes each tick, masked and paletted as `animate_fields`; the campfire (0x4B) random bits under the altar's (0x4A)
   bits on the 0x55/0x2A columns xored in, palette bit set; the flags swapped at random (towne 0x0A rows 3-4 left
   half, castle 0x0B rows 1-2 right half, the ships 0x10 and 0x12 rows 2-3 both halves, Lord British's 0x0E rows 1-2
   left half). Figures' frames are the game's (unchanged). The campfire and flags drawn anew each tick (`always`).
9. **No sheet, no tiles**: a sheet not to be had makes `make` fail (as Remastered's): the tiles drawn before are kept
   (the EGA's in Retro), the look's colours and line dungeon its own meanwhile (made at once, from data), and the tiles
   tried again when the look is next chosen.
10. **The map**: `APPLE_TILE_OF` (port tile -> Apple tile, identity but where listed: all four machines number tiles
    as the PC) and the animation tables live in `apple2Map.ts`; the sheet names too.

## Review Focus

1. A look switched to Apple in a dungeon in Retro: the view at once in the Apple's inks (9/12/15), no EGA 1/2 - Task 5.
2. The Apple's sheets missing (offline): `make` rejects, nothing half-made added to the animator - Task 3.
3. The game's dice untouched by the art's animation and the view's dots - Tasks 3 and 4.
4. A figure (0x100+) clear on its ground, a tile (0x00-0xFF) whole on black, in all three - Task 3.
5. The committed sheets out of date with the map or the decoder: the test rebuilds them from the disk and compares -
   Task 2 (skipped without the disks).

---

### Task 1: The Apple's map and colour rule

**Files:** Create `web/src/u4/ui/apple2Map.ts`; Test `web/tests/u4/apple2Map.test.ts`.

**Interfaces - Produces:**
- `APPLE2_TILES_FILE = 'apple2-u4-tiles.png'`, `APPLE2_MONO_FILE = 'apple2-u4-mono.png'`, `APPLE_W = 14`,
  `APPLE_H = 16`, `APPLE_COLUMNS = 32`.
- `APPLE_TILE_OF: (t: number) => number` (0-255 -> the Apple tile drawn there; identity but `TILE_OVERRIDES`).
- `hiresRow(b0: number, b1: number): number[]` - fourteen 0xRRGGBB, Ultima V's rule (a tile from an odd screen byte).
- `bitsOf(b0: number, b1: number): number[]` (fourteen 0/1, the low bit of each byte leftmost).
- Animation tables: `SCROLLS = [0x00, 0x01, 0x02, 0x4c]`, `FIELDS = [0x44, 0x45, 0x46, 0x47]`, `CAMPFIRE = 0x4b`,
  `ALTAR = 0x4a`, `FLAGS: readonly { tile: number; rows: [number, number]; halves: 0 | 1 | 'both' }[]`.

- [ ] Test: `hiresRow` equals `tools/art/apple2.ts row` for every (b0, b1); `bitsOf(0x81, 0x40)` is a 1 at 0 and 13
  only; `APPLE_TILE_OF(t) === t` for every t not in the overrides; the flag rows as ruling 8.
- [ ] Run (fail), implement, run (pass), commit.

### Task 2: The tool, its DOS 3.3 reader and the sheets

**Files:** Create `web/tools/art/u4apple2.ts`; Modify `web/package.json` (one script line `"u4apple2"`); Create
`web/public/graphics/apple2-u4-tiles.png`, `apple2-u4-mono.png` (by running it); Test
`web/tests/u4/u4apple2.test.ts`.

**Interfaces - Produces:**
- `dos33Catalog(image: Uint8Array): { name: string; type: number; data: Uint8Array }[]` (names with control
  characters stripped; `data` the file's sectors as read).
- `dos33Binary(image: Uint8Array, name: string): Uint8Array | null` (a binary file's bytes past its address and length,
  `length` long).
- `diskSides(path: string): Map<'A' | 'B' | 'C' | 'D', Uint8Array>` - a folder of the four `.dsk` sides, or the 4am
  crack's `.zip`, by the side letter in each name.
- `appleTileBytes(shp0, shp1, t): [number, number][]` (16 rows of the left and right byte: `shp[line * 256 + t]`).
- `colourSheet(shp0, shp1)`, `monoSheet(shp0, shp1)` -> `Image` (tools/png.ts), through `APPLE_TILE_OF`.
- Header: inputs (the disks, default `gamedata/other/apple2/Ultima IV (4am crack)`), steps, outputs, how to change
  the map; `npm run u4apple2 [-- <folder or .zip>]`.

- [ ] Tests (skipped without the disks): side A's catalogue has SHP0 and SHP1 at 0xD000, 4096 bytes; side D's DNGD at
  0x5000, 3360 bytes; a few known tiles' pixels (to read off the decoded sheet: deep water blue, grass green, the
  avatar's white); the sheets 448x128; the committed PNGs decode to exactly what the tool makes now.
- [ ] Without the disks: the committed sheets decode, 448x128, opaque, the colour sheet only the Apple's six colours,
  the mono only black and white.
- [ ] Run (fail), implement, run the tool, run (pass), commit.

### Task 3: The art and its animation

**Files:** Create `web/src/u4/ui/apple2Look.ts`; Test `web/tests/u4/apple2Look.test.ts`.

**Interfaces:**
- Consumes: `cellArt` (pcLooks.ts), `fetchSheet` (remastered.ts), `LookMade`/`LookSources` (periodLooks.ts), Task 1.
- Produces: `class AppleTiles` (`colour: Uint32Array` and `bits: Uint8Array`, 256 tiles of 14x16, from the sheets'
  RGBA: `AppleTiles.from(colour: Uint8Array, mono: Uint8Array, width: number)`);
  `class AppleEffects implements TileEffects` (`constructor(tiles: AppleTiles, seed?: number)`, ruling 8);
  `appleCell(tiles: AppleTiles, t: number, tint: number | null): Uint32Array` (CELL x CELL RGBA; a figure's black
  joined to its edge clear); `appleMade(tint: number | null): (src: LookSources) => Promise<LookMade>`;
  `APPLE_ALWAYS: number[]` (the campfire and flags, and their figures' 0x100+).
- [ ] Tests: through stubbed fetch (as newArtLoad.test.ts): Apple Color's tile 0x1f only the Apple's colours; the //e's
  only black and green, the //c's black and its white; figure 0x11f's corner clear, tile 0x1f's black; ticks: the
  fields new each tick in their kind's colour alone and on their kind's columns, the campfire changed only under the
  altar's bits, a flag's two rows swapped or not, the water a row down and round in 16; `make` rejects with a sheet
  missing; the game's `random` never called.
- [ ] Run (fail), implement, run (pass), commit.

### Task 4: The Apple's line dungeon

**Files:** Create `web/src/u4/game/apple2Lines.ts`; Modify `web/src/u4/game/lineLooks.ts` (`edges?`, a few lines),
`web/src/u4/game/dungeonView.ts` (`quad`, a few lines); Test `web/tests/u4/apple2Lines.test.ts`.

**Interfaces - Produces:** `DNGD_TABLES` (DNGD.s's names, Apple pixels/bytes), `appleX(a: number): number`,
`APPLE_LINES: LineGeometry`, `APPLE_COLOUR: LineLook` (`walls 'solid'`, `inks [0, 9, 12, 15]`, `field 'dots'`,
`fieldInks [10, 9, 12, 13]`, `fieldBox` from `field_x1/x2/y1/y2`, `edges 'apart'`),
`APPLE_MONO: LineLook` (as colour but `walls 'columns'`).

- [ ] Tests: `appleX(0x07) === 8`, `appleX(0xa0) === 0xb7`; the walls laid in are the PC's; things[0] 32x64 at
  (0x50, 0x70); every cell kind at every depth drawn in both looks, pens only their inks and field inks, the skin's ink
  on then off; mono faces by column, colour faces whole; a side door's top edge in 'apart' ends at the table's own
  `door_top_end_y` (and PC_EGA's unchanged); the dots spend none of the game's dice; dark draws nothing.
- [ ] With the disks: `DNGD_TABLES` are DNGD's own bytes (each table found in side D's DNGD in order).
- [ ] Run (fail), implement, run (pass), commit.

### Task 5: The rows, the Looks offered, the switch by pad

**Files:** Modify `web/src/u4/ui/periodLooks.ts` (one block: apple2, apple2e, apple2c); Modify tests whose lists
of offered looks name every look (`looks.test.ts`, `enhanced.test.ts`: as few lines as possible); Test
`web/tests/u4/apple2Rows.test.ts`.

- Rows: `apple2` (note "Apple Color: the 1985 Apple II game's own tiles, in colour.", `make appleMade(null)`, skin
  `colourSkin('apple2', SKIN_SPECS.apple2.colours)`, `line APPLE_COLOUR`); `apple2e` ("Apple //e: the Apple II's tiles
  on the //e's green monitor.", tint `APPLE_GREEN`, `APPLE_MONO`); `apple2c` ("Apple //c: the Apple II's tiles on the
  //c's white monitor.", `APPLE_WHITE`, `APPLE_MONO`).
- [ ] Tests: the three offered in GOG's copy, Steam's and with the Upgrade, after PC CGA/Upgrade VGA in LOOK_ORDER;
  notes ≤ 3 rows; skins' frames (0x15cffd/white; green half/green; white half/white) and inks 9/12/15; `lineLook(g)`
  each in either interface; by pad alone in Retro PC EGA -> PC CGA -> Apple Color -> Apple //e -> Apple //c -> PC EGA,
  and in Enhanced Remastered -> ... -> Remastered; in a dungeon in Retro the switch to Apple Color draws the view in
  9/12/15 at once, none of 1/2.
- [ ] Run (fail), implement, run (pass), commit.

### Task 6: Docs, checks, browser, review

- [ ] The audit's "Since plan 10a" paragraph gains a line for 10b; `u4/README.md` if it lists the looks' files.
- [ ] Checks: lint, build, prettier, `npm test`, `test:nodata`, u4fuzz fights=2000 (0 with faults); browser on port
  5211: u4looks.html, u4title.html?play&tiles=apple2 (Retro and &ux=standard), a dungeon (&start=abyss&level=2).
- [ ] Whole-branch review by a fresh opus reviewer; fix Critical/Important with tests; record the plan's contract as
  built.

## As built (for the merge with 10c and later plans)

- Rows `apple2`, `apple2e`, `apple2c` in `PERIOD_LOOKS` (no `installed`: every copy), `make: appleMade(tint)`
  (`u4/ui/apple2Look.ts`), skins `colourSkin(t, SKIN_SPECS[t].colours)`, lines `APPLE_COLOUR` / `APPLE_MONO`
  (`u4/game/apple2Lines.ts`).
- Shared with 10c: `LineLook.edges?: 'together' | 'apart'` (lineLooks.ts) and its few lines in `dungeonView.ts quad`
  ('apart': each edge interpolated to its own end at the last column drawn); `package.json` gains `u4apple2` beside
  `apple2`; 10a's tests that listed every offered look now filter to the PC's (`looks`, `enhanced`, `pause`).
- Sheets: `public/graphics/apple2-u4-tiles.png` (7964 bytes) and `apple2-u4-mono.png` (7274 bytes), 448x128 each.
- Ink ruling as built: `inks [0, 12, 9, 15]` (the port's ink 2 is the face ahead facing north; DNGD's pattern b is
  blue then), not ruling 4's order.
