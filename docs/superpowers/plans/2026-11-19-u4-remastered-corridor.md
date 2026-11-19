# Ultima IV Remastered Corridor Implementation Plan (plan 8e: the dungeons in Ultima V's corridor)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (inline, as plans 1-8d) to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The fifth part of the spec's step 8, as `docs/u4-remastered-audit.md` section 6 item 5 scopes it: in the
Enhanced interface with the Remastered look, Ultima IV's dungeons drawn as Ultima V's first-person corridor in the
port's stone (the spec's "Dungeon art": the dungeon follows the look, as Ultima V's `portDungeon()` in `ui/skins.ts`),
in place of the PC line view - from 8c's baked pieces and tables, rebuilt into picture resources so the engine's own
restyling (`Screen.styled`, `restyle`, `wallOf`) is used unchanged. Each dungeon its Ultima V namesake's wall set and
light (the Abyss Doom's); Ultima V's composition at four depths; Ultima IV's rule that a field ends the view; Ultima
V's dark; every cell's contents drawn, the dungeon map's sighted creatures following the view; the orb, the altar and
seven creatures Ultima V has no piece for drawn as their Remastered tiles scaled into C_AC23's boxes; the dungeon
map's cells in Ultima V's Remastered look; a room's fight in the dungeon's light; the slide. PC EGA (Enhanced or
Retro) keeps the PC line view unchanged.

**Architecture:** All under `web/src/u4/` (no shared change, the audit's "No shared change, if the rebuild holds"):
`u4/ui/corridorArt.ts` grows `CorridorArt` - the twelve rebuilt files, DATA.OVL's corridor tables, and one more
picture file made at run time, the lacking pieces (Remastered's own tiles, `StandardArt.figure`, scaled into C_AC23's
boxes and quantised to the toned palette, so `restyle(…, 'creature')` gives them back) - loaded beside the art by
`U4Looks` (`U4Remastered.corridor`, null where its sheet cannot be had: the line view then, as 8d). A new
`u4/game/corridorView.ts` draws the view with `fx.image` as Ultima V's `game/dungeon.ts` `drawDungeon` does (its
`wallAhead`, `sideWall`, `contents`, `drawMonster`, `field`, `fountain`, `fall` in Ultima IV's cells), called from
`dungeonView.ts drawDungeon` where `corridorOf(g)` gives the art. `dungeonView.ts` keeps what the view shows
(`shownCells`, `shownCreatures`) for both; `levelMap.ts` draws the map's cells as Ultima V's `cellLook` in Remastered;
`viewArt.ts` lights a fight's walls below ground; `dungeonPlay.ts` slides the view on a pit.

**Tech Stack:** TypeScript 5.6, Vitest 5, Vite 7.

**Spec + audit:** `docs/superpowers/specs/2026-11-17-ultima4-port-design.md` ("Tiles and art", "Looks", "Approaches
considered → Dungeon art", Anti-goals: "Shipping Ultima IV's text or data") and `docs/u4-remastered-audit.md` - section
1 ("How the dungeon is drawn"), section 5 (the corridor: Ultima IV's cells against Ultima V's pieces, what else it
carries, no shared change), section 6 item 5 (this plan's scope), section 7 "My calls" (the corridor's six) and section
8 (the owner's answers: 1(a) the player's own tile, lifted and toned, where Ultima V has no art). `docs/u4-dungeon-audit.md`
section 3 and section 7 decision 8 (the missing pieces as the Remastered tiles scaled). 8c's plan
(`2026-11-19-u4-art-map.md`: `corridorFiles`, `corridorTables`; its note that `drawMonster` reads DATA.OVL 0x1744,
outside the baked span) and 8d's (`2026-11-19-u4-remastered-above.md`: `remastered(g)`, `artTile`, the interim below
ground, the dungeon map in Remastered, the Avatar's figure, the tone by level).

## Global Constraints

- No file outside `web/src/u4`, `web/tests/u4`, `docs` and `web/tools/sim` changes; should the rebuilt resources fail
  the engine's path, the fallback (a piece source seam in `screen.ts`) goes upstream first, stacked on ultima5's
  `u4-remastered-seams` (PR #36), as the house's rules say.
- Nothing of Ultima IV ships: the lacking pieces are made at run time from the art (the player's SHAPES.EGA for the
  stand-ins, the baked Ultima V tiles for the rest); the bake grows only if a piece Ultima IV's cells draw is missing
  (`npm run u4bake`, the pin tests green, what grew said).
- The corridor is drawn only where Remastered is: `remastered(g)` (Enhanced, Look Remastered, the art made) and its
  `corridor` made. Otherwise - PC EGA in either interface, Retro, Remastered whose corridor sheet was not to be had -
  the PC line view exactly as before (8d's Remastered things in it where the art is made).
- Ultima IV's rules unchanged (`docs/fixing-1985.md` untouched): what the party can do, what a trap does; the view and
  the map only. The view's own dice (a field's crackle) are not the game's: drawing more often in Remastered changes no
  roll of the game's but the glint's, as the line view's.
- Tests: Modern the default rules; tests of 1985's screen set `tileSet 'original'`; Remastered tests set Enhanced,
  `tiles 'modern-pc'`, `g.remastered` from the committed sheets and the player's files (`testArt()`) and its corridor
  (`testCorridor()`), no Ultima V file read. Pixel tests on a real `Framebuffer` (as 8d's `remasteredPlaces.test.ts`).
- Comments in the surrounding prose style, naming the routine leaned on (Ultima V's `wallAhead`, `sideWall`,
  `contents`, `drawMonster`, `field`, `fountain`, `fall`, `cellLook`; 1985's C_AC23, C_B4DF, C_ADEF).
- Before each commit, in ultima4's `web/`: `npx vitest run tests/u4/`; at the end `npm run -s lint`,
  `npm run -s build`, `npx prettier --check src tests tools`, `npm test`, `npm run -s test:nodata`, the fuzzer
  (`node --import ./tools/node-ts.mjs tools/sim/u4fuzz.ts fights=2000`, "0 with faults").
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. ultima4 committed locally on
  main, not pushed.

## Review Focus

1. Remastered chosen but the corridor's sheet not to be had (offline, a 404): the line view with 8d's Remastered
   things, never a corridor half drawn or a throw at every draw.
2. More than one creature down the corridor, a creature on a thing (a chest, a ladder, a door underfoot): each drawn,
   far to near, the thing under it first; the map shows every one the view does, and the compass step stops short of
   each.
3. The light gone with a field and a creature ahead: the view black but the field's crackle (its own light), the map
   keeping nothing seen.
4. Standing in a doorway: a door underfoot - the view goes on through it, the sides of the party's cell not drawn (as
   Ultima V's); a secret door or a room's cell underfoot - the doorway alone, the view ending there (Ultima IV's rule,
   `shownCells` agreeing).
5. The look changed below ground (Remastered, PC EGA, Remastered again; Retro): the line view in PC EGA and Retro, the
   corridor back in Remastered in the dungeon's own wall set and light; the Abyss in Doom's.

Each has its test in the owning task (1: Task 1; 2: Tasks 2 and 3; 3: Tasks 2 and 3; 4: Tasks 2 and 3; 5: Task 2).

---

### Task 1: The corridor's art made beside Remastered's

**Files:** Modify `web/src/u4/ui/corridorArt.ts` (`CorridorArt`, `lackingPieces`, `lackingIndex`, `makeCorridor`,
`loadCorridor`), `web/src/u4/ui/remastered.ts` (`U4Remastered.corridor`), `web/src/u4/ui/looks.ts` (the default
loader). Test: `web/tests/u4/remasteredHelpers.ts` (`testCorridor()`), `web/tests/u4/corridorArt.test.ts` (new).

**Interfaces (produced):**

```ts
// corridorArt.ts
/** C_AC23's boxes by depth 0-3 (dungeonView.ts PC_LINES.things' w and h): 32x48, 32x32, 16x16, 16x8. */
export const THING_BOXES: readonly { w: number; h: number }[];
/** What Ultima V's corridor has no piece for: the orb (magic flash 0x4E), the altar (0x4A); seven creatures' first frames. */
export const LACKING_THINGS: readonly number[]; // [0x4e, 0x4a]
export const LACKING_CREATURES: readonly number[]; // troll A4, mimic AC, insects B4, phantom BC, orc C0, skeleton C4, rogue C8
/** Picture number of Ultima IV tile `tile` at `depth` in `lacking`: a thing at 0-3, a creature's frame tile at 1-3; -1 for none. */
export function lackingIndex(tile: number, depth: number): number;
/**
 * The lacking pieces as one picture file: each Ultima IV tile's Remastered square (r.art.figure(r.tileOf[t])) scaled
 * (nearest) into its depth's box, clear where the square is (alpha < 128), each pixel the toned colour (TONED) nearest
 * it - so restyle's 'creature' draws Remastered's own colours back.
 */
export function lackingPieces(r: U4Remastered): Uint8Array;
export interface CorridorArt {
  files: Record<PieceFile, Uint8Array>; // corridorFiles'
  tables: DataOvl; // corridorTables'
  lacking: Uint8Array; // lackingPieces'
}
export function makeCorridor(r: U4Remastered, rgba: Uint8Array, width: number, tables: CorridorTables): CorridorArt;
/** The corridor fetched (u4-u5-dungeon.png, .json) and made for `r`; null where either cannot be had. */
export async function loadCorridor(r: U4Remastered): Promise<CorridorArt | null>;
// remastered.ts (U4Remastered)
/** Ultima V's corridor for the dungeons (corridorArt.ts); null or absent where its sheet was not to be had. */
corridor?: CorridorArt | null;
// looks.ts: U4Looks' default `load` is loadRemastered, then its corridor (loadCorridor) - the art made either way.
```

Picture numbers: orb `depth` (0-3), altar `4 + depth`, creature k (`LACKING_CREATURES` order) frame f at depth d (1-3)
`8 + (k * 4 + f) * 3 + d - 1` - 92 pictures, under `asResource`'s 64 KB.

- [ ] **Step 1: Failing tests** (`corridorArt.test.ts`, the art `testArt()`): `THING_BOXES` equals `PC_LINES.things`'
      `w`/`h`; `lackingIndex(0x4e, 0)` 0, `(0x4a, 3)` 7, `(0xc1, 1)` the orc's frame 1 at depth 1 (8 + (4 * 4 + 1) * 3),
      `(0x90, 1)` -1 (the rat has its MON0), `(0xc0, 0)` -1 (no creature at depth 0); `picture(lacking, lackingIndex(t, d))`
      is `THING_BOXES[d]`'s size for each; the orc at depth 1 has a mask, clear at its top left corner (the art's square
      clear there) and opaque at its foot's middle; an opaque pixel's EGA index is the TONED colour nearest the art's
      pixel it samples; the orc's frames 0 and 1 differ; the phantom (a stand-in, an own cell) is not all clear.
      `makeCorridor` of the committed sheet and JSON: twelve files as `corridorFiles` gives, `tables.bytes(0x2e8a, 6)`
      `[0xc, 8, 0x18, 8, 0xc, 0xc]`, `lacking` 92 pictures. `loadCorridor` with `fetch` failing: null.
      `remasteredHelpers.ts testCorridor()`: `testArt().corridor` set from the committed files, made once.
- [ ] **Step 2: Run, fail. Step 3: Implement. Step 4: `npx vitest run tests/u4/`, pass. Step 5: Commit.**

### Task 2: The corridor drawn

**Files:** Create `web/src/u4/game/corridorView.ts`; modify `web/src/u4/game/dungeonView.ts` (`drawDungeon` hands
the view to the corridor; `lineLook`'s note), `web/src/u4/game/dungeon.ts` (`atDepth` moved here from dungeonView,
exported). Test: `web/tests/u4/corridorView.test.ts` (new).

**Interfaces (produced):**

```ts
// dungeon.ts
/** C_AF36: the cell at depth `e` ahead of the party, `side` cells to the right (-1 left). */
export function atDepth(g: U4Game, e: number, side: number): [number, number];
// corridorView.ts
/** The corridor's art where the view is drawn as Ultima V's corridor: Remastered's, made. Null: the line view. */
export function corridorOf(g: U4Game): CorridorArt | null;
/** Ultima IV's dungeon as Ultima V's namesake (1 Deceit ... 7 Hythloth, 8 the Abyss as Doom). */
export function dungeonNumber(g: U4Game): number; // location - 0x10
/** Ultima V's wall set by dungeon (dungeon.ts dungeonLoop): Deceit, Wrong, Covetous DNG3; Shame, Hythloth DNG2; the rest DNG1. */
export function wallSet(n: number): 'DNG1' | 'DNG2' | 'DNG3';
/**
 * Ultima V's drawDungeon in Ultima IV's cells: the dungeon's light told (fx.dungeonTint), the walls out to three
 * cells (wallAhead, sideWall), then what is in them far to near (contents) - drawn as if lit in the dark, and all
 * but what gives its own light put out (fx.darkenUnlit). `frame` the creatures' (0-3), `roll` the glint's dice.
 */
export function drawCorridor(g: U4Game, art: CorridorArt, frame: number, roll: (mask: number) => number): void;
```

Ultima IV's cells against Ultima V's routines (the audit's section 5 table), positions from `art.tables` as Ultima V's
`piece` reads them (walls x 0x2E62, y 0xE; things x 0x2E72, y 0x2E7A; creatures x 0x2E2A, y 0x2E32; the face ahead
by 0x2E8A: a wall 8 + depth, a door 0xC + depth, underfoot 12; ceiling and floor things 0x2F16, 0x2F1E):

- **wallAhead** at depth d: an open cell (0-9, B) goes on; a field (A) its crackle at d (Ultima V's `field`, its
  kind's colour `[magenta, green, red, blue][FIELD_COLOUR[kind]] + 8`, lit by `fx.emit`, the view's own dice) and the
  view ends (Ultima IV's rule); a door (C) at 0 the doorway underfoot (piece 12) and on, the sides of the party's
  cell not drawn and the sparkle's dots clipped to the doorway (Ultima V's 0xE0); at 1-3 the door ahead; a room (D)
  as a door, but underfoot the doorway and the end; a secret door or wall (E, F) the wall ahead, underfoot the doorway
  and the end. No far wall at depth 4 (Ultima V's).
- **sideWall**: an open cell or a field (0-B) the passage's far face (0x10 + depth); a door or room (C, D) the side door
  (4 + depth); a secret door or wall (E, F) the wall (depth).
- **contents**, far to near: ladders (1 up the ceiling's, 2 down the floor's, 3 both), the chest (4), the hole above
  (5, the hole piece at the ceiling) and below (6, at the floor), the orb (7) and the altar (B) from `lacking`, a
  trap's glint (8: one draw in 64 by `roll(0x3f)`, the hole piece at the ceiling for falling rocks 0x81-0x87, at the
  floor for a pit 0x88 up, none for the winds), the fountain (9) and its sparkle (Ultima V's `fountain`, its frame
  stepped each draw); then a creature's mark at depths 1-3: rat, bat, spider, ghost, slime, gremlin, gazer, reaper as
  MON0-7 by Ultima V's `drawMonster` (halves: `frame >> 1` the left's, `frame & 1` the right's - Ultima IV's own
  frame for 0x1744's bits, which the bake has not), the seven others from `lacking` at their frame.
- A lacking piece: centred on the view's middle (0x60), its foot where Ultima V's chest stands at its depth (0x2E7A's
  floor y + ITEMS 12-15's height: 176, 152, 120, 104), style 'creature'.

- [ ] **Step 1: Failing tests** (`corridorView.test.ts`: a party at (3,3) of Deceit's level 1, all wall but what each
      test opens, facing north, lit; Enhanced, Remastered, `testCorridor()`; each `fx.image` recorded by file name,
      picture, x, y, flags, style): a corridor two cells long - DNG3 0 at (16, 14) and (152, 14) flags 2, DNG3 1, DNG3 2
      at their x, the wall ahead DNG3 11 at (88, 14) and (96, 14) flags 2, nothing else, `dungeonTint(1)`; facing a
      door at depth 1 - DNG3 13, no sides at 1; a side door at 0 - DNG3 4; an opening beside 0 - DNG3 16; a ladder up
      at depth 1 - ITEMS 1 at (72, 39) flags 1 and (96, 39) flags 3; down - ITEMS 1 at (72, 96); a chest at 1 - ITEMS 13
      at (72, 120); a fountain at 1 - ITEMS 5 and the sparkle's dots in blue; the hole above and below; a rat at 1,
      frame 0 - MON0 0 at (72, 86) and (96, 86) flags 2, frame 3 MON0 3; an orc at 1 - `lacking` 8 + 16 * 3 at (80, 120);
      the orb at 0 - `lacking` 0 at (80, 128); the altar at 2 - `lacking` 6 at (88, 104); a rat on a chest - the chest
      then the rat; two creatures down the corridor - both, the far first; an energy field at 2 - lines in pen 9 within
      x 80-111, `emit` on round them, no wall piece and no side beyond depth 1; the glint - `roll` 0: a pit's ITEMS 9
      at the floor, falling rocks' at the ceiling, the winds none; `roll` 1: none; a door underfoot - DNG3 12 at (16, 14)
      and (96, 14) flags 2, no DNG3 0-7 at depth 0's x, the corridor beyond drawn; a secret door underfoot - DNG3 12
      and nothing more; the dark (no light) with a field ahead - the field's lines, then `darkenUnlit(0x10, 0xe, 0xaf,
      0xb2)`; each dungeon's set and light - Deceit, Wrong, Covetous DNG3; Shame, Hythloth DNG2; Despise, Destard, the
      Abyss DNG1; `dungeonTint` 1-8; PC EGA Enhanced and Retro - no `fx.image`, the line view's lines; Remastered then
      PC EGA then Remastered - the corridor, the lines, the corridor; Remastered with `corridor` null - the line view.
- [ ] **Step 2: Run, fail. Step 3: Implement. Step 4: `npx vitest run tests/u4/`, pass. Step 5: Commit.**

### Task 3: What the view shows, kept by the map

**Files:** Modify `web/src/u4/game/dungeonView.ts` (`shownCells`, `shownCreatures`, `sightedCreature`),
`web/src/u4/game/levelMap.ts` (`creatures`), `web/src/u4/game/dungeonPlay.ts` (`worthALook`). Test:
`dungeonView.test.ts`, `levelMap.test.ts`.

**Interfaces:**

```ts
/**
 * The creatures the view shows, the nearest first: in the corridor every mark in the cells straight ahead at depths
 * 1-3 as far as the walk goes (Ultima V's contents draws each cell's); in the line view C_ADEF's first, behind no thing.
 */
export function shownCreatures(g: U4Game): { x: number; y: number; tile: number }[];
/** The nearest of them (shownCreatures[0]), or null. */
export function sightedCreature(g: U4Game): { x: number; y: number; tile: number } | null;
```

`shownCells` in the corridor: as the line view's, but no wall beyond at depth 4 (the corridor draws none). The map's
`creatures()`: each shown creature in the art's tile, its mover the creature's slot (`a<slot>`, as above ground) where
one stands there, else `c<k>`. `worthALook`: any shown creature at the cell.

- [ ] **Step 1: Failing tests:** in Remastered with the corridor - a chest at depth 1 and a rat at 2: `shownCreatures`
      the rat (the line view: none, as before); two creatures at 1 and 3: both, nearest first; a creature at depth 0
      none; a field at 2 and a creature behind it at 3: none; the dark: none; `shownCells` in the corridor with a wall at
      depth 4 not containing it, in the line view containing it; the map's `creatures()` both, art tiles, movers by
      slot; PC EGA's `sightedCreature` and `shownCells` as before (the existing tests unchanged).
- [ ] **Step 2: Run, fail. Step 3: Implement. Step 4: `npx vitest run tests/u4/`, pass. Step 5: Commit.**

### Task 4: The map's cells and a fight's walls in the dungeon's light

**Files:** Modify `web/src/u4/game/corridorView.ts` (`dungeonLight`), `web/src/u4/game/levelMap.ts` (`look` in
Remastered), `web/src/u4/game/viewArt.ts` (a wall below ground lit). Test: `levelMap.test.ts`, `viewArt.test.ts`.

**Interfaces:**

```ts
// corridorView.ts
/** The dungeon's light (0xRRGGBB) as Remastered's walls show it (Ultima V's cellLook): DUNGEON_TINTS by dungeonNumber, Hythloth its own rock's (OWN_ROCK_LIGHT); 0 above ground. */
export function dungeonLight(g: U4Game): number;
```

The map's cells in Remastered, Ultima V's `cellLook` in Ultima IV's tiles through the art: the rock and rubble the
brick wall (0x7F) in the dungeon's light; a passage the cobbles (0x3E); a ladder up, down, both (0x1B, 0x1C) alone; a
chest, the fountain's water, the orb, the altar over the cobbles (0x3C, 0x02, 0x4E, 0x4A); a door and a room's door
(0x3B) alone; a pit the cobbles and a black box, a trap found a red one, a field the cobbles and its colour's box
(`FIELD_COLOURS[detail] + 8`). PC EGA's as before (`pcEgaLook`). A fight below ground in Remastered: a square of 0x7E
or 0x7F drawn with `dungeonLight` as its tint (the audit's call: the rooms' walls in the same light).

- [ ] **Step 1: Failing tests:** `levelMap.test.ts` (8d's Remastered expectations replaced): Deceit, Remastered -
      `look('rock')` `[{ tile: art(0x7f), tint: DUNGEON_TINTS[1] }]`, `look('floor')` `[art(0x3e)]`, `look('chest')`
      `[art(0x3e), art(0x3c)]`, `look('updown')` `[art(0x1c), art(0x1b)]`, `look('door')` `[art(0x3b)]`, `look('field',
      2)` cobbles and box `FIELD_COLOURS[2] + 8`, `look('pit')` cobbles and box 0; Hythloth's rock `OWN_ROCK_LIGHT`; the
      Abyss's `DUNGEON_TINTS[8]`; PC EGA unchanged. `viewArt.test.ts`: a room's fight in Shame, Remastered - a 0x7F
      square's tile call has tint `DUNGEON_TINTS[6]`, a floor's 0; the same field above ground no tint; PC EGA none.
- [ ] **Step 2: Run, fail. Step 3: Implement. Step 4: `npx vitest run tests/u4/`, pass. Step 5: Commit.**

### Task 5: The slide

**Files:** Modify `web/src/u4/game/corridorView.ts` (`slide`), `web/src/u4/game/dungeonPlay.ts` (a pit sprung).
Test: `corridorView.test.ts`.

**Interfaces:** `export async function slide(g: U4Game): Promise<void>` - Ultima V's `fall`: the view's box (the
map's square, or with the whole level's map up the small view's inside its frame, `smallView`) slid up over half a
second, faster as it goes (`fx.viewSlide(…, t * t)` till 1, at least 30 frames, `g.p.sleep` between), then let go
(`viewSlide(…, null)`); nothing without the corridor or `viewSlide`. `playDungeon`: a pit trap (0x88 and up) sprung
by `cellEffect` in the corridor - the view drawn where the party fell, slid, and drawn again.

- [ ] **Step 1: Failing tests:** `slide` with the corridor: `viewSlide` called with (8, 8, 0xb7, 0xb7) and k rising to 1,
      then null; with the whole map up the small view's box; in PC EGA none. Played: a party stepping onto a pit in
      Remastered - "Pit!" said and `viewSlide` called; onto falling rocks - none; in PC EGA - none.
- [ ] **Step 2: Run, fail. Step 3: Implement. Step 4: `npx vitest run tests/u4/`, pass. Step 5: Commit.**

### Task 6: The corridor drawn on a colour page, walked, the record, the checks

**Files:** Create `web/tests/u4/corridorDrawn.test.ts`; modify `web/tests/u4/remasteredHelpers.ts`
(`corridorFramed`: the view's Draw and Effects routed to a real Framebuffer, a picture restyled as `Screen.styled`
does), `web/tests/u4/dungeonPlay.test.ts` (the pilot in Remastered); this plan's Progress.

- [ ] **Step 1: Tests** (each its own): a plain corridor - the left wall at depth 0 drawn (not black) and not the same
      in Deceit's light as in Despise's (both their sets); a door ahead differs from the wall ahead there; a rat (MON0)
      and an orc (lacking) each change their box against the empty corridor, the orc's pixels Remastered's toned colours
      or the outline's; the orb and the altar drawn; the dark - every pixel of the view black but a field's crackle in
      its colour; PC EGA - the line view's inks.
- [ ] **Step 2: The pilot in Remastered** (`dungeonPlay.test.ts`): the walk of all seven dungeons again with Enhanced,
      Remastered and the corridor - the stone and the altar rooms reached.
- [ ] **Step 3: Browser** (the dev title page `u4title.html?play&ux=standard`, headless Playwright): a plain corridor, a
      door, ladders up and down, a fountain, an orb, an altar room's altar, a field, a Ultima V creature and a lacking
      one, the dark, a few dungeons' wall sets, a room's fight - each to `scratchpad/8e-shot-*.png`; no console error.
- [ ] **Step 4: The checks** (Global Constraints), this plan's Progress, `docs/fixing-1985.md` unchanged. Commit.

## Progress (2026-11-19)

Tasks 1-6 done; the ledger is `.superpowers/sdd/2026-11-19-u4-remastered-corridor/progress.md`. No shared change: the
rebuilt resources took the engine's restyling path as they are (`Screen.styled`, `restyle`, `wallOf`), and the pieces
Ultima V has not went through it too, as a picture file made at run time. The bake did not grow (8c's 121 pieces are
every one Ultima IV's cells draw). `docs/fixing-1985.md` unchanged: 8e changes no rule of the game (the view and the
map only).

- Checks: `npm test` 385 files, 3185 passed; `test:nodata` 67 files, 552; lint, build, prettier clean; the fuzzer 2000
  fights, 0 with faults. The dungeon pilot walks all seven dungeons to their stones and altar rooms in PC EGA and again
  in Remastered's corridor.
- Browser (headless Playwright against the dev server, `u4title.html?play&ux=standard`, Deceit entered from its square,
  the level's cells set through `window.u4`): a corridor with an opening and a side door, a door ahead, ladders up and
  down, a fountain, an orb, the corridor's altar, an energy field and a fire field, Ultima V's rat and reaper, the
  lacking orc and troll, the dark with a poison field, Despise, Shame, Hythloth, the Abyss and Wrong's wall sets, the
  altar room of Truth's fight (its walls in Deceit's light), PC EGA's line view - `8e-shot-*.png` in the scratchpad; no
  console error but the dev page's favicon.
- Found on the way: a flaky 8d test (a town's sleeper woke one run in four on the game's dice), fixed.

Review fixes (2026-11-19): the lacking creatures in Ultima V's creature's box and place (the orb and the altar keep
C_AC23's), a picture file each (`lackingPieces` now gives a `Map` by tile: `lackingFile`, `lackingIndex`,
`creatureBox`); the corridor fetched beside the art and attached when it comes (`loadRemasteredWhole`'s loaders
injectable, `attachCorridor`), tried again at the next dungeon entered, the line view meanwhile; a field's own cell
drawn (its sides, the stone past it) behind its crackle; the slide on the step onto a pit alone; the compass step's
stop by the cell's own mark, the same in every look (`worthALook`); the glint on the view's own dice; the tables read
once; the dead doorway clip and a dead clause dropped; tests that kill the easing, the sparkle's step, the near
fountain's ink and the map's rubble. A fix to PC EGA too: the dungeon map's creature now glides as its slot (`a<slot>`,
else `c<k>`) where 8d's single creature was `c` - several are shown at once in the corridor.
