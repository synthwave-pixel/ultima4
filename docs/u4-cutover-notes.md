# The cut-over: findings (2026-11-17)

Research for plan 2 (the design's "cut-over and the world"). Two read-only passes over `web/src/`: one on the
quality-of-life modules, one on the drawing path. Paths are under `web/src/`.

## The drawing path

- **SHAPES.EGA goes into `Screen` as it is.** Its packing (4 bits a pixel, high nibble left, 128 bytes a tile) is
  U5's unpacked TILES.16's. Pad 0x8000 to 0x10000 (optionally mirror tiles 0-255 into 256-511, so `0x100 + n` actor
  draws still give U4 tile n) and pass it to `new Screen(...)` in place of `lzwDecompress(TILES.16)`.
- **Retro PC EGA** (`setTileArt('original','pc-ega')`, `EgaArt`) has no tile-id logic. **Enhanced PC EGA** is
  `egaTileArt(tiles, modern)` (`ui/egaTiles.ts`), a StandardArt with `squares=true`: the procedural land (shore,
  woods, ranges, soils, wear) never runs. Its "figure" test `t >= 0x100` needs U4's creature/person ranges.
- **The one shared seam needed: the tile animator.** `TileAnimator` (`ui/animate.ts:88`) is made privately in the
  Screen constructor (`screen.ts:236`) with U5 byte offsets (tiles 1-3, 0x8f, noise at 0xf400, the clock at tile
  0xfa). Let Screen take any `{ tick(): void; setClock(h, m): void }`. U4's: flow on 0, 1, 2, 0x4C, 0x44-0x47; flicker
  on the campfire 0x4B; flag row swaps (0x0A rows 3/4 px 0-7, 0x0B 1/2 px 8-15, 0x0E 1/2 px 0-7, ships 0x10/0x12
  rows 2/3; from the CGA driver, to check against EGA).
- **`TileCycles`** (`g.cycles`, U5 waterfalls and fountains on 0xd4-0xdb, 0x80-0x83, 0xec-0xef, 0xfa-0xfd): U4
  creatures there. Leave unstepped or an identity table.
- **Bypass, don't edit, `world.ts`'s `buildView`/`overlayActors`/`drawView`.** They assume view 0 = "an actor here"
  (U4's deep water is 0), skip actor 0x16, U5 moongates 0xdc/0xdd, DATA.OVL sight tables, the light map, and
  `placeOf` (BRIT.DAT). A U4 view module ports `C_3B35`/`C_39BA`/`C_38BB` (U4_ANIM.C): the window, NPC tiles, the
  moongate tile `0x40 + phase`, the raycast (opaque 0x06, 0x08, 0x49, 0x7E, 0x7F; unreached stays 0x7E). It calls
  `Draw.viewBegin`, `tile`, `viewDrawn` (Smooth motion) and writes `g.view` with 0xff for unseen so `Fog` works.
  Creature frames are flipped by the game (`C_3605`): 0x20-0x2E, 0x50-0x5E, 0x84-0x8E `^1`; 0x90 up `+1 & 3`.
- **Lettering.** Default `font: 'sixtyfour'` sets letters in a CSS face in both looks; IBM.CH supplies symbols,
  frame corners 0x7b-0x7d, caps, arrows. Keep IBM.CH-shaped symbols for the U5 frame for now (U4's codes differ:
  0x10 prompt, 0x14-0x1b moons). Enhanced uses the port's own `standard-font.png`/`runes`/`caps`.
- **The cloth map** (`ui/mapView.ts`): needs `readWorld`, no Underworld page, a sea test parameter (U4 0-2; U5 1-3 in
  `parchment.ts`), marks from AVATAR.EXE's places, U4 place kinds and names, and a U4 cloth picture (`U5map.jpg`
  today). `Fog` carries over.

## The modules

- **Data types live in files on the deletion list.** `data/{font,tiles,images}.ts` are imported by kept ui modules
  (framebuffer, screen, skins, dosLetter, egaTiles, originals, standardPictures, mapView) and by `u4/data/shapes.ts`.
  Move the font reader, palette and picture types before deleting.
- **Shared machinery inside rules files:** `run.ts` has `drawFrame`, `gameWindows`, `journeyOnward`; `cheats.ts` has
  `Relocate` (storage and the main loop use it); `intro.ts` has the whole title menu; `menu.ts` mixes the generic menu
  UI (`choose`, `box`, `confirm`, `amount`, `showPages`, `pauseMenu`, settings) with U5's command lists
  (`contextual`, `everything`).
- **Keep** (seams in brackets): io, rng, konami, cues, waitMark, macSync, help, tips; keyStore, characters,
  settings, cloudCopy, cloudSwitch, transfer, steamMenu, crash, notice, updates, platform [a `brand.ts`: `ultima5.`
  keys, export name, "Ultima V", issues URL; settings offers only `pc-ega` for now]; otherWindows, appearance
  [`sex` 0x0b/0x0c]; fog [U4 sizes, keyed by location]; effects, layout [place getters]; the ui input/text/glide
  modules; framebuffer, screen, dosLetter [data types; an `Indexed` 320x200 blit]; sound [`TUNE_FILES` to audio/,
  a stub word source]; pageHooks. Remastered art stays in the build, unreached.
- **Re-host now:** main.ts, boot.ts [`ULTIMA4` spec], game.ts, storage.ts, frame.ts [`drawVitals` loops `s.size`;
  moons from the party; no clock/date/lighthouses], input.ts, menu.ts [offers behind a provider the U4 rules fill],
  characterMenu.ts, chromeTone.ts [tone by place], placeNames/mapMarks/mapView, egaTiles, animate, devStarts
  [`lookAsked`].
- **Park:** combat QoL (autocombat, loot, solo, turn, switchWeapon: plan 4), talk (bumpAct, speech, words' stubs:
  plan 3), shop/magic cards (plan 5), journal/placeClues/modernKarma (plan 6), dungeonMap/interiorMap (7),
  companions (8), cheats (hide; move `Relocate`), targets (remove), U5 dev pages (remove from `vite.config.ts`).

## The U4 game object

Split `game.ts` into a `GameCore` both games share (I/O, printing, options, hooks, menus' memory, fog, words, notes,
appearance, redraw flags) and the game's own state: `s: Party` used directly (renames: `partySize` → `size`,
`partyTile` → `transport`, `level` → `z`, `gender` → `sex`), `monsters`/`outMonsters: Npcs`, place getters
(`outdoors` = location 0, `inTown` 0x01-0x10, `inDungeon` 0x11-0x18, `inCombat`), `data: U4Data { files, exe:
AvatarTables, world, shapes }`, a string table for `say`, the world view, `wind`, moons by turns, a command
provider, `run()`.

## Title, new game, saves

- Title: J C S M T ! Q (and L); U, A, R wait for plan 9. Drawn over TITLE.EGA. **C becomes `newGame`**, after
  TITLE.EXE `C_2E04` (SRC-TITLE/TITLE_1.C:772): `readParty(PARTY.NEW)` (all eight companions, Mariah first); name
  and Lady/Sir; Thine Adventure; a virtue by menu standing in for the gypsy; swap that companion to slot 0; x, y from
  TITLE.EXE `D_30DC`/`D_30E4`; `size = 1`; karma default; empty monster tables.
- Saves: JSON `{ game: 'ultima4', version: 1, written, save (PARTY.SAV), monsters, outmonst, dngmap?, notes, fog,
  words, tipsShown, appearance, companions, wind? }`, `z1:` deflate, `ultima4.` prefix, the same 8-save rotation and
  verified writes. Drop regalia, oldManDay, ammo, path, migrate.

## Risks

game.ts, menu.ts, intro.ts and run.ts are what ultima5 changes most: split them upstream first or every merge
conflicts. Art keyed to 512 tiles: force `pc-ega` until plans 8/10. The 1988 panel holds 6, not 8 (fine until
JOIN, plan 3). DATA.OVL `g.say(addr)` text throughout frame, input, storage. The pad-only tests need the new title.
No U4 cloth image. Music waits for plan 11. Moons by turns.
