# Ultima IV's Remastered look and Enhanced interface: an audit for plan 8

2026-11-19. For the owner and the writer of plan 8 ("The Remastered look. The U4-to-art map, baked U5 pieces, new
art", `docs/superpowers/specs/2026-11-17-ultima4-port-design.md`, order of work step 8; "Tiles and art", "Looks",
"Interfaces", "Approaches considered → Dungeon art"), with step 7's last piece folded in: the Remastered corridor
(Ultima V's dungeon corridor in the port's stone, in place of Ultima IV's line dungeon, in the Enhanced interface).
What Ultima V's looks are and how they are made, what each of Ultima IV's 256 tiles can be drawn from, what a bake
from the developer's Ultima V files would produce, what the Enhanced interface needs for eight, what the corridor
needs beyond Ultima V's, a split, and the owner's decisions.

**How places are cited.** `web/src/...:line` as of `ed775ff`. Ultima V's modules are `web/src/game/`, `web/src/ui/`;
Ultima IV's `web/src/u4/`. **[shared]** marks a change to a file Ultima V also has (it goes to ultima5 first, as a PR,
then is merged here); **[new, shared folder]** marks a new Ultima IV-only file in a folder Ultima V also has (no
upstream change: the precedent is `web/tools/art/u4fonts.ts`, `web/public/graphics/u4-fonts.json`,
`web/src/dev/u4world.ts`, which exist only here).

## 0. In short

- Ultima V's Remastered look is mostly **Ultima V's own EGA tiles, lifted off their ground and toned at run time**
  from the player's TILES.16 (`ui/originals.ts`), laid over a sheet the port draws in code (`standard-tiles.png`). Its
  corridor is **Ultima V's own DNG1-3/ITEMS/MON0-7 pictures, recoloured at run time** (`ui/standardPictures.ts
  restyle`). A Ultima IV player has none of those files, so both must be baked; the rest of the machinery can be
  used as it is.
- Of Ultima IV's 256 tiles, **172 have Ultima V art** (170 from TILES.16, 2 from the port's own sheet), **18 could
  come from the u3 atlases**, **36 need new art** (or a stand-in, decision 1), and **30 (the sign letters and
  counters) can be generated** from the port's own lettering.
- **The Ultima IV app has no Enhanced interface yet.** It draws 1985's screen (`u4/game/play.ts`), never uses
  `game/frame.ts` or `game/zstats.ts`, and has no Ztats at all. The "hardcoded 6s" are in Ultima V's modules; the
  work for Ultima IV is its own Enhanced panel for eight, not widening Ultima V's.
- **The corridor** can be drawn through the engine's existing path without a shared change: rebuild the baked pieces
  into picture resources (as `u4/ui/titlePicture.ts asResource` already does for START.EGA) and draw them as Ultima V
  does; `portDungeon` and `restyle` then give the port's stone. Missing: the orb, the altar and 7 of Ultima IV's 15
  corridor creatures.
- **Upstream (ultima5) changes needed: two small seams** (the Looks a game offers; where the small dungeon map sits
  under a taller panel), and one optional (the companions' dressing out of the Ultima V-typed module).

## 1. What Ultima V has

### The interfaces and looks, as named

| Setting (menu) | Code (`game/settings.ts`) | Values (shown / stored) |
|---|---|---|
| Gameplay → **Interface** (`game/menu.ts:1293`) | `Options.tileSet: TileSet` (:36, :226) | **Enhanced** = `'standard'`, **Retro** = `'original'` (the looks' old names, kept for saved settings) |
| Appearance → **Look** (`game/menu.ts:1183-1189`) | `Options.tiles: Tiles` (:41, :239) | **Remastered** = `'modern-pc'`, **PC EGA** `'pc-ega'`, **PC CGA** `'pc-cga'`, **Apple Color** `'apple2'`, **Apple //e** `'apple2e'`, **Apple //c** `'apple2c'`, **Sharp X68k** `'x68k'`, **C64** `'c64'` (`TILES_NAMES`, :245) |

Remastered is Enhanced's alone (`PC_TILES`, :243: Retro offers the rest; a Retro player's Remastered becomes PC EGA,
:354-356). The code's comments still call Remastered "Modern PC" and Enhanced "the Standard look" or "the Modern look";
the art behind both is "Standard" (`StandardArt`, `standard-tiles.png`). This audit uses the menu names.

Defaults (`settings.ts:273-274`): Enhanced and Remastered. Ultima IV today forces Retro and PC EGA whatever is saved
(`u4/main.ts:42-46` `retro()`, applied at :69 and on every change at :79).

### How a look's tiles are made

| Look | Its tiles | Made by | Shipped |
|---|---|---|---|
| Remastered | `StandardArt` from `standard-tiles.png` (64-pixel cells, Ultima V's 512 tiles in their order, 32 a row, then extra frames; manifest `standard-tiles.json`), then `useOriginals(TILES.16)` (`ui/standardArt.ts:414-419`) puts Ultima V's own tile, lifted and toned, in place of the sheet's for every tile in `ORIGINALS` (`ui/originals.ts:627`: all actors 0x100-0x1FF but the key, `KEPT` :562; and the map tiles listed at :566-625: places, furniture, doors, ladders, fountains, moongate...), `OUTDOORS` (:636: the waters, swamp, grass, scrub, forest, hills, mountains, roads, lava) and `STRUCTURE` (:657: wood floor, planks, walls, crenellations, fireplace). The sheet's own drawing stays for the cobbles, hex floor, roofs, white stone and the key. Shores, worn earth and soils' edges are painted from the map round each square (`shore.ts`, `wear.ts`, `soils.ts`). | `npm run tiles` (`tools/art/build.ts`: drawn in code, the u3 atlases where Ultima III has the same thing, "with the EGA tiles only as a guide") for the sheet; `original()` (`originals.ts:1003`) at run time for the rest | the sheet (373 KB) and manifest; **no Ultima V tile** (`docs/standard-originals.md`) |
| PC EGA | `egaTileArt(tiles, lettering)` (`ui/egaTiles.ts:39`): the player's tiles whole on black at 4x, in a `StandardArt` (so the Enhanced lettering works) | run time | nothing |
| PC CGA, Apple //e, //c, C64, Sharp X68k | `sheetArt` from a sheet (`ui/sheetArt.ts`, `ui/loadArt.ts:68-90`) | `npm run cga`, `c64`, `x68k`, `apple2` (`tools/art/*.ts`, each reading that machine's own copy given as an argument) | `public/graphics/*-u5-tiles.png` (15-100 KB each) |
| Apple Color | `appleArt` (`ui/appleArt.ts`) from `apple2-u5-tiles.png`, or the player's tiles recoloured | as above | as above |

`main.ts:63-103` (Ultima V's) wires it: `loadStandardArt` at start, `modern.useOriginals(tiles)`,
`screen.addTiles('modern-pc', modern)`, `screen.makeTiles` making the other sets when first chosen,
`screen.makeSkin = loadSkin`. `Screen.setTileArt(set, tiles)` (`ui/screen.ts:1393`) takes one up; Retro with PC EGA
(or Remastered) draws the raw EGA tiles (`EgaArt`).

**Animation.** U5's EGA animator (`ui/animate.ts:97 TileAnimator`) changes the packed TILES.16 buffer each tick
(water, lava, bridges, flags, the clock, ladders by the hour); `StandardArt.tick` re-derives any original whose bytes
changed (`standardArt.ts:360`, `useDerived` :535). The sheet's own tiles move by the manifest (`scroll`,
`frames`).

### How a look's frame is made

- **Remastered:** the game draws Ultima V's frame in EGA blue and white lines (`game/frame.ts drawColumn` :416,
  borders); the screen's chrome turns that blue into bevelled copper (`ui/framebuffer.ts:243-276`, `paintCopper`
  :2029), toned by place (`Screen.toneOf`, `game/chromeTone.ts`), with the u3 port's caps (`standard-caps.png`).
  `frameFor('modern-pc')` is null (copper) (`ui/skins.ts:429`).
- **PC EGA in Enhanced:** flat EGA blue and white (`EGA_FRAME`); **a machine's skin:** its own two colours
  (`SKIN_SPECS`, `skins.ts`). Retro PC EGA: the game's own frame.
- The Enhanced party panel (`frame.ts:404-783`): the compact panel (`compactPanel` :413: Enhanced and no full-height
  screen up) - six member lines (`frame.ts:738`), each the name in its state's colour and HP now/max (`standardLine`
  :616), the active arrow and state letter set on the frame (`Draw.mark`); food and gold (or Ship) straight under; the
  band (the lasting spell and its turns, :452); the party box's top border naming the regalia, Mana or XP
  (`partyTitle` :385); the date (and wind, aboard a frigate) on the map's bottom border (`drawBottomLine` :488); the
  sun and two moons along the top border by the hour (`drawMoons` :240). Screens needing nine rows take the 1988
  height as an overlay (`game/layout.ts`).

### How the dungeon is drawn

`portDungeon(look, tiles)` (`skins.ts:467`) is true for Enhanced + Remastered alone: then the corridor's pictures are
**Ultima V's own, restyled**. Otherwise PC EGA draws the 1988 pictures as they are, and a machine's skin draws its own
over each piece's place (`skins.ts PIECES` :50, `SkinOvers`).

The corridor (`game/dungeon.ts`, u5d `dnglook.c`):

- `drawDungeon` (:416) walks four cells ahead (depth 0-3): `wallAhead` (:267) draws the face ahead and says whether the
  view goes on; `sideWall` (:308) each side; then `contents` (:383) far to near. Pieces by `piece()` (:113) through
  `fx.image(res, i, x, y, flags, style, name)` with positions from DATA.OVL tables (wall x 0x2E62; thing x 0x2E72, y
  0x2E7A; the face ahead by cell kind 0x2E8A; ceiling and floor things by kind 0x2F16, 0x2F1E; creature x/y 0x2E2A,
  0x2E32; field and fountain tables 0x2E42-0x2F10).
- **DNG1-3.16** (one per dungeon "look": DNG1 earth with stalactites, DNG2 red rock caved in, DNG3 grey stone with
  skeletons; `dungeon.ts:1398-1407`: Deceit, Wrong, Covetous DNG3; Shame, Hythloth DNG2; Despise, Destard, Doom DNG1),
  28 pieces each: 0-3 side wall by depth, 4-7 side door, 9-11 wall ahead (depth 1-3), 12 the doorway the party stands
  in, 13-15 door ahead, 16-19 a side passage's far face, 20-23 and 25-27 the look's "special" wall (stalactite, rubble,
  skeleton), 8 and 24 narrow doorway halves.
- **ITEMS.16**, 20 things at four depths: 0-3 ladder (ceiling for up, floor for down), 4-7 fountain, 8-11 a hole (floor:
  a pit; ceiling: a hole above), 12-15 chest, 16-19 Ultima V's 0x70 cell (unused for Ultima IV).
- **MON0-7.16**: rat, bat, spider, ghost, slime, gremlin, gazer, reaper (`ultima5DungeonMap.ts:100`), each six halves
  (two frames x depths 1-3), the left drawn and mirrored (`drawMonster` :131).
- Drawn in lines: a field's crackle coloured by kind (`field` :168), a fountain's sparkle (:343), drips, a skeleton's
  eyes.
- **Enhanced:** the view built on page 1 is grown into the 176-pixel map square (`showView` :497); the port's stone is
  `restyle` (`ui/standardPictures.ts:230`, palette `DUNGEON_EGA` :35), a wall in its dungeon's light
  (`ui/colours.ts:38 DUNGEON_TINTS`, Hythloth its own rock), creatures in Remastered's toned colours, each pixel a
  square block. In the dark only what has its own light is left (`fx.darkenUnlit`). The slide (`fx.viewSlide`). The
  restyled pieces are made in `Screen.styled` (`screen.ts:1512`), which needs the piece's resource buffer (and the
  plain wall beside it, `wallOf` :1679).
- The dungeon map (`game/dungeonMap.ts`, generic since plan 7b's upstream PR): in Enhanced, the small map round the
  party in a slot over the log under the compact panel (`LOG_COVER` :41, `SLOT` :44: rows 9-17, y 75), or the whole
  level in the view's place (`dungeonView` 'mini' / 'full', the Map command); cells in the look's tiles
  (`MapLevel.look`), the leader's figure (`DungeonMapSource.leader`).

### What is keyed to Ultima V's tile numbers

- The whole Remastered set: the sheet's cells are Ultima V's 512; `ORIGINALS`, `OUTDOORS`, `STRUCTURE`, `RECOLOUR`,
  `PEOPLE_RULES`, `REDRAWN`, `EDITS`, `WET_EDGES`, `MOONGATE`, `FALLS` (`originals.ts`); `SHARED`, `LAND`, `CASTLE`,
  `PALACE_GATE`, `LAVA`, `BRIDGES`, `MIRROR`, `ACTORS = 0x100` (`standardArt.ts:57-170`); the shore, woods, ranges,
  wear and soils painters' tile tests; the manifest's keys.
- The Avatar's and companions' dressing (`ui/avatarRegions.ts`, `game/companions.ts`, `game/appearance.ts FIGURES`
  :26), the classes' figures (DATA.OVL 0x1ADE: A 0x4C, M 0x40, B 0x44, F 0x48, and D T P R S all 0x4C).
- The corridor: piece numbers and DATA.OVL's tables; `DUNGEON_CREATURES`; `cellLook`.
- `animate.ts`'s byte offsets into TILES.16.

## 2. The Ultima IV-to-art map

Ultima IV's tiles by SHAPES.EGA's order (the names are the port's, from the player's sheet and `creatureName`,
`u4/data/avatarExe.ts:214`; a few marked *check* are to be confirmed on the dev page of 8c). "U5 n" is a tile of
Ultima V's 512 in Remastered (an original lifted from TILES.16, unless marked *sheet*: the port's own drawing in
`standard-tiles.png`). Frames: Ultima IV keeps a figure's frame in its tile number (`u4/game/view.ts:110-125`:
classes, townsfolk and sea creatures flip between two, the 0x90-0xFF creatures turn through four), so the map is per
tile; where Ultima V has four frames and Ultima IV two, two of the four are chosen (my call: on the dev page).

### 2.1 Britannia's land and places, 0x00-0x0F (16 tiles)

| U4 | What | Remastered from |
|---|---|---|
| 00, 01, 02 | deep water, water, shallows | U5 0x01, 0x02, 0x03 (shores painted from the map); *as built (the owner, 2026-11-22):* 02 new art in 0x03's place |
| 03, 04 | swamp, grass | U5 0x04, 0x05 |
| 05 | brush | U5 0x08 brush (0x06 scrub the alternative) |
| 06, 07, 08 | forest, hills, mountains | U5 0x0A, 0x0B, 0x0C |
| 09 | dungeon entrance | U5 0x18 |
| 0A, 0B, 0C | towne, castle, village | U5 0x14, 0x15, 0x13 |
| 0D, 0E, 0F | Lord British's castle, west, gate, east | U5 0x3D, 0x3E, 0x3F: the lower row of Ultima V's 3x2 castle (`standardArt.ts CASTLE`); Ultima IV's castle is one row, so its towers' tops are cut (*check*) |

16 from Ultima V.

*The shallows (the owner's ruling, 2026-11-22):* no ship sails Ultima IV's shallows (`move.ts sailable`, `t < 0x02`),
but Ultima V's 0x03 is its water's blue waves on black but for a few light cyan specks, so they looked sailable. 02 is
new art (`tools/art/u4newTiles.ts` SHALLOWS: light blue water, a blue shadow under each ripple, light cyan on its
crest) drawn *in Ultima V's 0x03's place* - the map's `new at 03` source, `remasteredArt` laying it over 0x03's bytes
before `useOriginals` - so with no shared change Ultima V's animator rolls it (`animate.ts shiftDown(t, 0x0180)`),
`original()` tones it as its shallows (`WATERS`) and the shore painter blends it as the sea's shallow depth
(`shore.ts wet(3, ...)`). An own cell would not do: `aroundOf` gives the painters an own cell's ground, not water,
and Ultima V's animator rolls only its own numbers. Without the new sheet, Ultima V's 0x03 as before.

### 2.2 Transport and the world's furniture, 0x10-0x1F (16)

| U4 | What | Remastered from |
|---|---|---|
| 10-13 | ship W, N, E, S | U5 frigate 0x123, 0x120, 0x121, 0x122 (Ultima V's order is n e s w) |
| 14, 15 | horse W, E | U5 rider 0x113, 0x112 (its west- and east-facing riders) |
| 16 | tiled floor (rooms, fights) | U5 0x45 hex floor (*sheet*) |
| 17; 19, 1A | bridge; its north and south pieces in towns | U5 0x6A, 0x6B (*check* the pieces) |
| 18 | balloon | **new** |
| 1B, 1C | ladder up, down | U5 0xC8, 0xC9 |
| 1D, 1E | ruins, shrine | U5 0x1A, 0x19 |
| 1F | the Avatar | U5 0x11C (the Avatar's own look, `avatarRegions.ts`) |

15 from Ultima V, 1 new.

### 2.3 The eight classes, 0x20-0x2F (16: two frames each)

| U4 | Class | Remastered from (see decision 2) |
|---|---|---|
| 20 | mage | U5 0x140 mage |
| 22 | bard | U5 0x144 bard |
| 24 | fighter | U5 0x148 fighter |
| 26 | druid | u3 `classes` 'druid' |
| 28 | tinker | **new** |
| 2A | paladin | u3 `classes` 'paladin' |
| 2C | ranger | u3 `classes` 'ranger' |
| 2E | shepherd | U5 0x150 (Ultima V's own "Shepherd" Avatar look, `appearance.ts:31`) |

8 tiles from Ultima V, 6 from u3, 2 new.

### 2.4 Towns, ships and things, 0x30-0x3F (16)

| U4 | What | Remastered from |
|---|---|---|
| 30 | pillar | U5 0x46 |
| 31-34 | a ship's hull ends, white over water (SHIP*.CON, LCB_1) | **new** (could be cut by the tool from U5's rail 0x43 with its shore-corner masks 0xE4-0xE7); ashore (LCB_1, JHELOM, the Abyss's rooms) since 2026-11-23: U5 0xE4-0xE7 themselves (artMap.ts ASHORE). |
| 35 | mast | U5 0x42 |
| 36 | ship's wheel | **new** |
| 37 | boulders | U5 0x4C pile of rocks |
| 38 | a sleeper | U5 0x11A |
| 39 | stone wall (Paws, Vesper, Magincia) | U5 0x4D |
| 3A, 3B | locked door, door | U5 0xB9, 0xB8 |
| 3C | chest | U5 0x101 |
| 3D | ankh | **new** |
| 3E | brick floor | U5 0x44 cobbles (*sheet*) |
| 3F | wooden floor | U5 0x40 |

10 from Ultima V, 6 new.

### 2.5 Gates, fields, walls and flashes, 0x40-0x4F (16)

| U4 | What | Remastered from |
|---|---|---|
| 40-43 | moongate rising | U5 0xDC, risen by `StandardArt.rising` (the frames are its rows) |
| 44-47 | poison, energy, fire, sleep fields | U5 0x1E8, 0x1EB, 0x1EA, 0x1E9 |
| 48 | a ship's hull side | U5 0x43 rail (*check*); ashore since 2026-11-23 U5 0xFE's own tile, white (artMap.ts ASHORE) |
| 49 | secret door (walkable, looks a wall) | U5 0x4E hidden door |
| 4A | altar | **new** |
| 4B | campfire on a spit | U5 0xB3 meat on a spit |
| 4C | lava | U5 0x8F |
| 4D | missile | U5 0x1D7 small ball |
| 4E | magic flash (the PC draws the orb below with it) | U5 0x1D6 magic ball; the orb below U5 0x116 |
| 4F | hit flash | U5 0x1D5 fire ball (*check*; 0x100 sparkle the alternative) |

15 from Ultima V, 1 new.

### 2.6 Townsfolk, 0x50-0x5F (16: two frames each)

| U4 | Who | Remastered from |
|---|---|---|
| 50 | guard | U5 0x170 |
| 52 | townsman | U5 0x154 merchant (0x150 townsman the alternative) |
| 54 | bard | U5 0x15C minstrel |
| 56 | jester | U5 0x158 |
| 58 | beggar | U5 0x16C |
| 5A | child | U5 0x168 |
| 5C | bull | **new** |
| 5E | Lord British | U5 0x17C |

14 from Ultima V, 2 new.

### 2.7 Letters and counters, 0x60-0x7F (32)

| U4 | What | Remastered from |
|---|---|---|
| 60-79 | the sign letters A-Z (shop counters and signs in the towns) | **generated** at load from the port's lettering (`standard-font.png`) on a plate |
| 7A-7D | the counters' plates and ends | **generated** with them |
| 7E | black (what the party cannot see) | U5 0xFF |
| 7F | brick wall (towns, the dungeons' fight maps) | U5 0x4F wall |

2 from Ultima V, 30 generated (nothing of Ultima IV's lettering shipped).

### 2.8 The sea, 0x80-0x8F (16: the pirate ship by facing, the rest two frames)

| U4 | What | Remastered from |
|---|---|---|
| 80-83 | pirate ship W, N, E, S | U5 0x12F, 0x12C, 0x12D, 0x12E |
| 84 | nixie | **new** |
| 86 | squid | U5 0x184 |
| 88 | sea serpent | U5 0x188 |
| 8A | seahorse | U5 0x180 |
| 8C | whirlpool | U5 0x1EC |
| 8E | twister | **new** |

12 from Ultima V, 4 new.

### 2.9 The creatures, 0x90-0xFF (112: four frames each)

| U4 | Creature | Remastered from | | U4 | Creature | Remastered from |
|---|---|---|---|---|---|---|
| 90 | rat | U5 0x190 | | C8 | rogue | u3 'brigand' |
| 94 | bat | U5 0x194 | | CC | python | U5 0x1C8 |
| 98 | spider | U5 0x198 | | D0 | ettin | U5 0x1CC |
| 9C | ghost | U5 0x19C | | D4 | headless | U5 0x1D0 |
| A0 | slime | U5 0x1A0 | | D8 | cyclops | u3 'giant' |
| A4 | troll | U5 0x1E4 | | DC | wisp | **new** |
| A8 | gremlin | U5 0x1A4 | | E0 | mage | U5 0x140 |
| AC | mimic | U5 0x1A8 | | E4 | liche | **new** |
| B0 | reaper | U5 0x1AC | | E8 | lava lizard | **new** |
| B4 | insects | U5 0x1BC | | EC | zorn | **new** |
| B8 | gazer | U5 0x1B0 | | F0 | daemon | U5 0x1D8 |
| BC | phantom | U5 0x174 (Ultima V's other ghost) as a stand-in, recoloured | | F4 | hydra | **new** |
| C0 | orc | U5 0x1C0 | | F8 | dragon | U5 0x1DC |
| C4 | skeleton | U5 0x1C4 | | FC | balron | u3 'balron' |

20 kinds from Ultima V (80 tiles, the phantom's a stand-in), 3 from u3 (12), 5 new (20). Rat to slime, orc and
skeleton sit at Ultima V's own numbers less 0x100.

### 2.10 Counts

| Source | Tiles | Kinds |
|---|---|---|
| Ultima V's TILES.16 (baked) | 170 | |
| The port's own sheet (`standard-tiles.png`) | 2 | tiled floor, brick floor |
| u3 atlases (`web/art/standard/u3/`) | 18 | druid, paladin, ranger; rogue, cyclops, balron |
| New art | 36 | balloon; tinker; 4 hull ends, wheel, ankh; altar; bull; nixie, twister; wisp, liche, lava lizard, zorn, hydra |
| Generated from the port's lettering | 30 | the sign letters and counters |
| **All** | **256** | |

The spec's "new art where none fits (the balloon, some creatures, U4-only furniture)" is this list. The u3 atlases'
figures are drawn two pixels a square in their 32-pixel cells (measured: 95% of `figures.png`'s 2x2 blocks are one
colour), the same grain as a 16-pixel original at 4x, so they
sit beside Remastered's originals, but in brighter flat colours: they would be toned and rimmed by the tool, as
`tools/art/figures.ts` does for the Standard sheet.

*As built (plans 8c-8f):* the classes went to Ultima V's figures dressed (decision 2(a)); the u3 atlases were not
used; plan 8f drew new art (`tools/art/u4newTiles.ts`) for the 53 rows 8c left as stand-ins, Lord British's castle
(0x0D-0x0F) and the board (0x7A-0x7D) - 60 tiles - and the corridor's orb, altar and seven creatures
(`tools/art/u4newCorridor.ts`), the owner's later answer to decision 1 (section 8); and the shallows (0x02, 61 tiles),
the owner's ruling of 2026-11-22 (2.1).

**A stand-in that needs no art** (decision 1): every one of the 54 u3 and new tiles has the player's own Ultima IV
tile, and Remastered *is* original EGA tiles lifted off their ground and toned (`original()`); fed Ultima IV's tile,
it gives 1985's drawing in Remastered's light and grain, nothing shipped.

### 2.11 Where the map is applied

The map is Ultima IV's own (`u4/ui/artMap.ts`, proposed): it rewrites a tile at Ultima IV's few drawing points when
the look is Remastered, so `StandardArt` and its painters see Ultima V's numbers and work as they are. Those points are
all in `u4/`: the view (`play.ts drawView` :323, `battleView`), the corridor's things and creatures
(`dungeonView.ts thing` :252), the dungeon map's `look()` and `leader()` (`levelMap.ts`), the camp, shrine and peer
views. Two things the views must start doing, Ultima IV's code alone: keep **the ground under a figure** (today
`layThings`, `view.ts:40`, writes the creature over the square; Remastered draws a lifted figure over its ground,
`Draw.tile(tile, x, y, ground, place)`), and give **the place** (`Place.around`, the 5x5 round the square, mapped too)
so shores are painted.

New art and stand-ins need slots in Ultima V's numbering: tiles Ultima IV never maps to (the Shadowlord, the
harpsichord, Blackthorn...), chosen clear of `RECOLOUR`, `EDITS`, `REDRAWN` and `PEOPLE_RULES`. `useDerived`
(`standardArt.ts:535`) is public but keeps one source buffer, so the bake's tiles, Ultima IV's stand-ins and the new
art go into one 512-tile buffer and one derive (my call), with no shared change.

## 3. The bake

### What it reads and writes

A tool **[new, shared folder]** `web/tools/art/u4bake.ts` (`npm run u4bake`), reading
`../gamedata/ultima5/` as `tools/art/u4fonts.ts` does, writing to `web/public/graphics/` **[new, shared folder]**:

| Output | What | Size (estimate) |
|---|---|---|
| `u4-u5-tiles.png` | The ~180 Ultima V tiles the map points at, plus the grounds and inputs `original()` reads (grass 0x05, brick 0x44, mountains 0x0C, wood 0x40, hex 0x45, wall 0x4F, the waters), **at their Ultima V slots**, as EGA indices (an indexed PNG, 512 x 256), the rest blank. At load it becomes a packed 64 KB buffer shaped as TILES.16, so `useOriginals`, `original()` and `TileAnimator` run on it unchanged. | 10-15 KB (all of TILES.16: 22 KB deflated, measured) |
| `u4-u5-dungeon.png` | DNG1-3.16, ITEMS.16, MON0-7.16 laid out as `skins.ts PIECES` (152 pieces), EGA colours, alpha where each piece's mask is clear. At load each file is rebuilt as a picture resource (`asResource`, `u4/ui/titlePicture.ts:86`, given masks), so `fx.image(res, i, ..., 'DNG2.16')` and `Screen.styled`/`restyle`/`wallOf` work as for Ultima V. | 40-90 KB (the pieces deflate to 36 KB, measured) |
| `u4-u5-dungeon.json` | The corridor's DATA.OVL tables (0x2E26-0x2F2C: positions, the face ahead by kind, ceiling and floor things, creature halves' frames, the field and fountain tables), as numbers | under 2 KB |

And, as built in plan 8f, **[new, shared folder]** `web/tools/art/u4art.ts` (`npm run u4art`, no game file read)
for what is drawn - every row the map calls `new`, drawn by code in `tools/art/u4newTiles.ts` (sixteen by sixteen EGA
tiles in the manner of Ultima V's own, derived by Remastered as a stand-in is) and the corridor's nine in
`tools/art/u4newCorridor.ts`; no u3 figure used:

| Output | What | Size |
|---|---|---|
| `u4-new-tiles.png` | The 60 new tiles (the 53 former stand-ins, Lord British's castle 0x0D-0x0F, the board 0x7A-0x7D) at their Ultima IV numbers, 16 to a row (256 x 256), indexed EGA, the rest clear. Read at load (`u4/ui/newArt.ts newTilesFrom`) into the art's own cells; where it cannot be had, each row its stand-in. | 3.3 KB |
| `u4-new-dungeon.png` | The corridor's new pieces (`newArt.ts NEW_PIECES`): the troll, mimic, insects, phantom, orc, skeleton and rogue as six MON halves each at Ultima V's sizes (made whole per frame at load, `creatureFrames`), the orb and the altar at C_AC23's four boxes - the source of the corridor's lacking files (`corridorArt.ts lackingPieces`); where it cannot be had, 8e's Remastered tiles scaled. | 5.4 KB |

Ultima IV's own SHAPES.EGA is never read by either tool: the new art is drawn from code alone (a test with the player's
files checks no new tile is 1985's, by pixels and by silhouette), the letters come from the port's font, and a
stand-in is lifted at run time from the player's file. The new art is compared with what it replaces on
`u4newart.html`.

### How Ultima V's sheets are made and shipped (for comparison)

- `npm run tiles` (`tools/art/build.ts`): the Standard sheet, drawn in code, no game file read; writes
  `standard-tiles.png` (373 KB) and `.json`, and contact sheets in `web/art/standard/`.
- `npm run cga|c64|x68k|apple2` and `*-dungeon` (`tools/art/cga.ts`, `cgaDungeon.ts`, ...): each reads a machine's own
  copy given on the command line and writes a sheet (`*-u5-tiles.png` 15-100 KB, `*-u5-dungeon.png` 37-192 KB, the
  dungeons laid out as `PIECES`).
- `npm run u4fonts` (`tools/art/u4fonts.ts`): the one bake from `gamedata/ultima5` for Ultima IV so far (IBM.CH's
  symbols and RUNES.CH, 4 KB of JSON).
- All are committed to `web/public/graphics/` and fetched at run time (`ui/loadArt.ts loadSheet`); a missing sheet
  fails soft (the set before is kept).

### Shipped, and the tests

Added to the build (estimated before the bake): about 100-150 KB with new art, 60-110 KB without; as built, the bake's three files 48 KB and the new art's two 9 KB. The Ultima IV build already carries
`standard-tiles.png`, the fonts and caps (shared `public/graphics`). Tests: a data test that re-runs the bake against
`gamedata/ultima5` and compares (as `known4`'s); a no-data test that makes Remastered with no Ultima V file present
(only `gamedata/ultima4` and `public/graphics`); every one of the 256 tiles mapped, each frame count right.

## 4. The Enhanced interface for Ultima IV

### Where things stand

- `u4/game/play.ts` draws 1985's screen: START.EGA as the frame (`play.ts:225, 256-268`), the party in rows 1-8
  (`panel` :338, looping `s.size`, so eight already), food and gold (or SHP) at row 10, the moons' two phase glyphs in
  the top border (`Moons.glyphs`, CHARSET 0x14-0x1B, font `U4_OWN`), "Wind" and its way in the bottom one, "L" and
  "DIR:" below ground.
- It uses neither `game/frame.ts` nor `game/zstats.ts`. **The 6s the spec names are Ultima V's:** `frame.ts:738`
  (six member lines), `zstats.ts:328` (the party page as member 6), :345, :354 (page 0xC = 6 x 2), :307-312 and :359
  (keys 1-6). `zstats.ts:411, 582, 648` are Ultima V's six equipment slots, not members. Both modules are Ultima V's
  rules (DATA.OVL strings, its `Save`): Ultima IV draws its own Enhanced panel rather than widening them.
- **Ultima IV has no Ztats** in either interface (`u4/game/combat.ts:70, 394`: "Ztats not yet").
- START.EGA's frame is light blue (9) and light grey (7) (measured); the chrome turns EGA blue (1) to copper, so the
  Enhanced frame must be drawn in lines in blue and white as Ultima V's is (`frame.ts drawColumn`).
- The shared menus already branch on Enhanced (`menu.ts:1186-1232`: the Look list, Status letters, Smooth motion, the
  Retro-only Dungeon map line). `menu.ts:15` and `input.ts:13` import Ultima V's `frame.ts`; the paths that reach it
  from a Ultima IV game (`menu.ts:1491` is the cheats' redraw) are to be checked when Enhanced is turned on.

### The panel for eight

Ultima V's compact panel is six lines, food and gold under them, the band: rows 1-8, the log from row 9. For eight:

| Row | Enhanced, Ultima IV |
|---|---|
| 0 | top border: the two moons' phases (my call, below); the party box's title (Mana, XP, a chosen member) |
| 1-8 | the members: name in its state's colour, HP now/max (yellow low, red nearly gone), the turn's bar; the active arrow and state letter on the frame (`Draw.mark`) |
| 9 | F:food and G:gold, or SHP:hull aboard ship (`play.ts:362-365`) |
| 10 | the band: the spell at work by name and turns (`u4/game/aura.ts`: Jinx, Negate, Protection, Quickness, the horn) |
| 11-23 | the log (13 rows; Ultima V's Enhanced has 15, 1985's 12) |
| bottom border | the wind (Britannia), or the facing and level (below) |

It is 1988's full height already, so Ultima IV needs no compact/full switch (`layout.ts`'s overlay): screens that
want the whole panel (Ztats, shops' wares, mixing) have it. Ultima IV's member line fits as Ultima V's: an
eight-letter name and "800/800" are 15 cells.

**Ztats for eight** (needed in both interfaces): a page per member (class, sex, level, STR, DEX, INT, MP, HP, XP,
weapon, armour), then the party's weapons, armour, equipment (torches, gems, keys, sextants), items (stones, runes,
bell, book, candle, key parts, horn, wheel, skull), reagents and mixtures, paged by the d-pad as Ultima V's are, with
pad-only tests; on the shared list and menu machinery, in `u4/` (decision 4).

**The small dungeon map's slot** (`dungeonMap.ts:41, 44`: under a six-line panel, rows 9-17, y 75) sits two rows
lower under eight: a seam (the source gives its top row) **[shared]**. In Ultima V, Enhanced draws the Standard map in
any look (`ultima5DungeonMap.ts:139`), so this lands with the Enhanced screen, not with Remastered.

### Readouts Ultima IV needs and Ultima V lacks

| Readout | Ultima V's Enhanced | Ultima IV |
|---|---|---|
| The two moons | the sun and both moons placed along the top border by the hour (`drawMoons`) | no hour: both phases, side by side, as 1985 (my call). Ultima V's phase glyphs are in RUNES.CH, which `u4-fonts.json` already carries |
| The wind | only aboard a frigate, "Wind:" and an arrow on the bottom border (`drawBottomLine`) | always in Britannia, as 1985, in Ultima V's arrow form (my call); the balloon drifts with it |
| The eight virtues | karma only in the journal ("The Path") | the eight already in the journal (plan 6, `u4/game/journalPages.ts`) and the Virtues command; whether anything goes on the screen is decision 5 |

### What Ultima V shows that has no Ultima IV meaning

The date on the bottom border; the sun's and moons' places by the hour; the regalia on the party box's title; the
time of day in the tiles (clocks, ladders by the hour); the lighthouses' beams; "Calm" (Ultima IV's wind always
blows); the charmed state letter C; the six equipment slots; the Shadowlords' tone of a town.

## 5. The corridor

### What Ultima IV's cells need, against Ultima V's pieces

Ultima IV's cell kinds (`u4/data/dungeons.ts`; the line view `u4/game/dungeonView.ts walls` :263-310, `things`
:316-330):

| U4 cell | 1985 draws | From Ultima V's corridor |
|---|---|---|
| 0 corridor | sides | side walls and openings (DNG 0-3, 16-19) |
| 1, 2, 3 ladder up, down, both | ladder lines and holes | ITEMS 0-3, ceiling and/or floor |
| 4 chest | tile 0x3C scaled | ITEMS 12-15 |
| 5 hole above (in no file) | hole lines | ITEMS 8-11 at the ceiling |
| 6 hole below | hole lines | ITEMS 8-11 at the floor |
| 7 orb | tile 0x4E scaled | **none** |
| 8 trap | nothing; a glint (a hole) one draw in 64 | ITEMS 8-11 for the glint |
| 9 fountain | tile 0x02 scaled | ITEMS 4-7 and the sparkle in lines |
| A field (poison, energy, fire, sleep) | its tile filling the face; the walk stops | the crackle in lines, coloured green, blue, red, magenta (as `levelMap.ts FIELD_COLOUR`); Ultima V's field does not stop the view, Ultima IV's does (my call: Ultima IV's rule) |
| B altar | tile 0x4A scaled | **none** |
| C door | a door outline; underfoot not a stop | doors (DNG 4-7 beside, 13-15 ahead, 12 underfoot: Ultima V clips to it too) |
| D room | as a door | the same pieces: Ultima V's room doors (0xA0, 0xF0) use them too (`dungeon.ts:326-329`, table 0x2E8A) |
| E secret door, F wall | the wall | walls (DNG 0-3, 9-11) |
| a creature's mark (1-15) | tile 0x90 + (mark-1) x 4 + frame, scaled | MON0-7 for **8 of 15**: rat, bat, spider, ghost, slime, gremlin, reaper, gazer. **None for 7**: troll, mimic, insects, phantom, orc, skeleton, rogue |

The depth-4 far wall (a 2-pixel face at the vanishing point) has no piece; Ultima V leaves it dark (my call: as Ultima
V). Ultima V's special walls (20-27), drips and skeleton's eyes have no Ultima IV cell.

### What else the corridor carries

- **Which wall set and light:** Ultima IV's dungeons are Ultima V's first seven by name and order (Deceit, Despise,
  Destard, Wrong, Covetous, Shame, Hythloth), then the Abyss where Ultima V has Doom. My call: each takes its
  namesake's set (`dungeon.ts:1398-1407`) and light (`DUNGEON_TINTS`), the Abyss Doom's; `fx.dungeonTint` set on entry,
  the rooms' walls (0x7E, 0x7F on DNG0-6.CON) in the same light.
- **The dark:** 1985 draws nothing; Ultima V's Remastered draws what has its own light (a field's crackle). My call:
  Ultima V's; the map keeps nothing seen in the dark either way (`levelMap.ts` `dark`).
- **What is drawn:** 1985 draws only the first thing or creature down the corridor; Ultima V each cell's, far to near.
  My call: Ultima V's, and the creature the dungeon map records (`sightedCreature`, `dungeonView.ts`) follows what the
  Remastered view shows.
- **The missing pieces** (decision 8 of the dungeon audit, taken): the orb, the altar and the 7 creatures drawn as
  their Remastered tiles scaled into the things' boxes (U4's `C_AC23` sizes, at Ultima V's thing positions); new pieces
  later (decision 1).
- **The dungeon map over it:** already drawn after the view (`play.ts:293-294`). Enhanced gives it the Standard
  modes: `standard()` true, `look()` each kind in the look's tiles (Remastered: cobbles, ladders 0xC8/0xC9, chest
  0x101, fountain 0xD8, orb, altar, door 0xB8, wall 0x4F in the dungeon's light, a trap once found, a field's box),
  `leader()` the party's first figure, `compact()` true (`levelMap.ts:118, 128-132` return false, empty and null today).
- **The slide** as a step is taken (`fx.viewSlide`), and the view grown into the square (`fx.transfer`, as `showView`).

### No shared change, if the rebuild holds

Ultima IV's corridor module (`u4/game/remasteredView.ts`, proposed; `lineLook` in `dungeonView.ts:106` is the hook)
calls `fx.image` with the rebuilt resources and names ('DNG2.16'...), so `Screen.styled` restyles them as it does
Ultima V's: `portDungeon` is already true for Enhanced + Remastered. `wallOf` (`screen.ts:1679`) finds a door's plain
wall by piece number within the same resource, which the rebuild keeps. Should that fail, the fallback is a piece
source seam in `screen.ts` **[shared]**.

## 6. Proposed split

Each ends playable or testable. 8c can run beside 8a and 8b.

1. **8a, the Enhanced screen, in PC EGA.** The Interface setting honoured (`retro()` gone, `u4/main.ts:42-79`); Look
   offers PC EGA only for now; `egaTileArt` over Ultima IV's tiles, lettered by the Standard art (`loadStandardArt`).
   Ultima IV's Enhanced layout in `u4/`: the frame in blue and white lines (the copper chrome), the panel for eight
   (section 4), the band, the moons and wind in the borders, the dungeon's level and facing; the dungeon in the line
   view (the dungeon follows the look) with the Standard map modes (`standard()` true, PC EGA tiles in `look()`, the
   Map command). Ends **playable**: start to anywhere in Enhanced PC EGA; tests: the panel's rows for 1-8 members, the
   Interface switch by pad, the map's slot.
   Upstream: **[shared]** the Looks a game offers (`settings.ts` `TILES`/`PC_TILES`, `menu.ts:1183-1189`: a
   per-game list, Ultima V passing its eight; plan 10 later adds the Upgrade's VGA, which needs a `Tiles` value);
   **[shared]** the small dungeon map's slot from the source (`dungeonMap.ts:41-44`).
2. **8b, Ztats for eight** (decision 4), both interfaces, in `u4/`: the members' pages and the party's lists, pad-only
   tests. No upstream change.
3. **8c, the bake and the art map.** `tools/art/u4bake.ts` and its three outputs **[new, shared folder]**;
   `u4/ui/artMap.ts` (all 256, frames, stand-ins); a dev page `u4tiles.html` / `src/dev/u4tiles.ts` **[new, shared
   folder]**, as `u4world`, showing each Ultima IV tile in PC EGA beside Remastered on its ground, and the corridor's
   pieces. Ends **testable**: the data and no-data tests of section 3; the page for the *check* rows and decision 1.
4. **8d, Remastered above ground.** Look: Remastered (Enhanced only): `screen.makeTiles` for `'modern-pc'` in
   `u4/main.ts` (the sheet, `useOriginals` on the baked buffer, the stand-ins, the map), Ultima V's `TileAnimator` on
   the baked buffer beside `U4TileEffects`; the views keep the ground under figures and give the place (shores); the
   party on foot as Ultima V draws it (`StandardArt.party`); smooth motion (`Draw.viewDrawn` with the movers); the
   frame's tone by place (`Screen.toneOf`, Ultima IV's own); the party's figures (decision 2). Ends **playable**:
   Britannia, the towns and fights in Remastered; screenshot tests per place.
   Upstream: **[shared]**, only with decision 2(a): the companions' presets and dressing moved out of the Ultima
   V-typed `companions.ts` (it imports `Game`, `zstats.ts CLASSES`, DATA.OVL) so Ultima IV can dress its eight.
5. **8e, the Remastered corridor.** `lineLook` → the corridor module: cell to piece (section 5), the rebuilt resources,
   wall sets and lights, the dark, fields and fountains in lines, the missing pieces as scaled tiles, the slide; the
   dungeon map's Remastered `look()` and `leader()`; rooms in the dungeon's light. Ends **playable**: all eight
   dungeons and the Abyss's levels in Remastered; screenshot tests for each cell kind, each creature, the dark.
   Upstream: none expected (the fallback in section 5 if not).
6. **8f, new art** (as decision 1 settles): `tools/art/u4art.ts` **[new, shared folder]**, the chosen tiles and
   corridor pieces replacing their stand-ins. Ends **testable** on the dev page, playable as 8d/8e.
7. **8g, the mirror** (the Avatar's and the companions' looks, analysis §2 "D"): Ultima V's appearance menu and
   companions' mirror for Ultima IV, Remastered's alone as in Ultima V. Upstream: **[shared]** `appearanceMenu.ts`
   reads Ultima V's Britannia and title scene (`readBritannia`, `intro.ts drawScene`) and its `Game`: a seam for the
   scene a game shows its mirror in. *Done (plan 8g, `docs/superpowers/plans/2026-11-19-u4-mirror.md`): ultima5 PR
   #37's `MirrorScene`/`chooseLook`; Ultima IV's scene the title's view of Britannia (TITLE.EXE `D_3683`) under the
   menu and the player's Britannia behind it (`u4/game/mirror.ts`); offered at the new game and on A's menu in a
   town.*

## 7. Decisions for the owner

1. **Where Ultima V has no art** (36 tiles, the 18 the u3 atlases could fill, the orb, the altar and 7 corridor
   creatures). (a) The player's own Ultima IV tile, lifted and toned at run time as Remastered treats Ultima V's
   originals: nothing shipped, nothing to draw, 1985's own creatures in Remastered's light; new art only where the
   owner marks one on the dev page. (b) New art for all, as the spec has it, in the `beasts.ts`/`fittings.ts` manner,
   (a) standing in until each is drawn. (c) The u3 atlases where they fit (rogue, cyclops, balron, druid, paladin,
   ranger), new art for the rest. (a) is cheapest and keeps one grain and palette, but Ultima IV's 1985 drawings sit
   beside Ultima V's finer ones; (b) is the most even look and the most work (36 tiles, ~50 corridor pieces); (c)
   halves (b) with art that needs recolouring to match. *Recommended: (a), then (b) for those the dev page shows
   wrong* (likely the balloon and the hull pieces).
2. **The party's figures in Remastered** (the eight classes in fights and on foot). (a) As Ultima V draws a companion:
   the trade's Ultima V figure dressed in their virtue's colours (`companions.ts PRESETS` already names Ultima IV's
   eight); the trades Ultima V lacks as Ultima V draws them (the Avatar's figure, DATA.OVL 0x1ADE), the shepherd as
   0x150. (b) A figure per class: Ultima V's four, u3's druid, paladin and ranger, a new tinker. (c) Ultima IV's own
   class tiles lifted (decision 1(a)). (a) is what a Ultima V player sees and costs no art, but a druid walks as the
   Avatar does; (b) tells classes apart at a glance; (c) is 1985's. *Recommended: (a)*: in Ultima IV each class is one
   companion, so dressed by person is dressed by class.
3. **How much of Ultima V's TILES.16 the bake ships.** (a) Only the tiles the map points at and what deriving them
   reads (~180 of 512, 10-15 KB); (b) the whole file (22 KB). (a) ships least of another game's art and a test pins
   it; (b) lets the map change without a re-bake. *Recommended: (a).*
4. **Ztats in plan 8.** Ultima IV has none. (a) Plan 8 builds it (8b), both interfaces; (b) a plan of its own after 8.
   (a) completes the spec's "Interfaces" with the panel it shares; (b) keeps plan 8 to art. *Recommended: (a).*
5. **The eight virtues on the Enhanced screen.** They are in the journal and the Virtues command (plan 6), where Ultima
   V shows karma. (a) Nothing more; (b) the eighths earned as eight marks on the party box's top border, where Ultima V
   names the regalia Ultima IV has not. (a) keeps Ultima V's screen; (b) shows partial Avatarhood at a glance in a slot
   otherwise empty. *Recommended: (a).*

**My calls** (say if any should be a decision):

- The order: the Enhanced screen first in PC EGA (8a), so Enhanced is playable before any art; then the bake.
- Enhanced and Remastered the defaults, as Ultima V's: with 8a a Ultima IV player's saved defaults become Enhanced PC
  EGA, Remastered from 8d.
- The moons: both phases in the top border as 1985, no sky; Ultima V's phase glyphs. The wind: always in Britannia, as
  1985, in Ultima V's arrow form.
- The art map is Ultima IV's, applied at Ultima IV's drawing points: Ultima V's numbers inside `StandardArt`, so its
  painters work unchanged; new art and stand-ins in Ultima V slots Ultima IV never uses, one buffer, one derive.
- Two of Ultima V's four frames for Ultima IV's two-frame figures, chosen on the dev page; Ultima IV's own frame order
  (`view.ts animateCreatures`) kept.
- The sign letters and counters generated from the port's lettering on a plate; nothing of CHARSET or SHAPES shipped.
- The corridor: Ultima V's composition at four depths (no far wall), Ultima IV's rule that a field ends the view,
  Ultima V's dark drawing, every cell's contents drawn and the map's sighted creature following the view, each
  dungeon its Ultima V namesake's wall set and light (the Abyss Doom's), the slide.
- The baked corridor rebuilt into resources so the engine's restyling path is used unchanged; a shared seam only if
  that fails.
- The party on foot as Ultima V's Enhanced draws it; the frame's tone by Ultima IV's places.

## 8. The owner's answers (2026-11-19)

All five recommendations taken, and the calls above stand:

1. (a): the player's own Ultima IV tile, lifted and toned, where Ultima V has no art; new art only where the owner
   marks one on the dev page (likely the balloon and the hull pieces).
2. (a): the party dressed as Ultima V dresses a companion, by person (so by class).
3. (a): the bake ships only the TILES.16 tiles the map points at, pinned by a test - since plan 8g the map's tiles and
   the mirror's figures (every frame of the walking figures the Appearance screen walks: 10 more, 170 of 512).
4. (a): Ztats in plan 8 (8b), both interfaces.
5. (a): nothing more for the virtues on the Enhanced screen.

**Keep the mappings and the art's making tweakable** (the owner): the Ultima IV-to-art map is one readable data file,
each row naming the Ultima IV tile, its source (Ultima V tile and frames, the player's own tile, the lettering, or
new art) and a note on why; the bake is a re-runnable tool with its inputs, steps and outputs written down beside it
(how to change a row, re-bake, and check the result on the dev page); new art is drawn by code in `web/tools/art/`,
never hand-painted pixels with no source. A change of mind about any tile is one edit and one re-bake.

**The owner's later answer to decision 1 (2026-11-19, verbatim):** "Let's generate new art for anything missing. Be
sure to include that on a preview test page so I can compare later - highlight that new/missing art. Just go ahead and
include those pieces in a preview test page." This supersedes 1(a) for the final look: every tile and corridor piece
Ultima V has no art for gets new art drawn by code (plan 8f, `docs/superpowers/plans/2026-11-19-u4-new-art.md`) - the
53 stand-ins, Lord British's castle (0x0D-0x0F, Ultima V's cut lower row), the board the signs, tables and throne are
made of (0x7A-0x7D), and the corridor's orb, altar and seven creatures. The stand-in (the player's own tile, lifted and
toned) stays as the fallback where the new sheet cannot be had and on the preview page (`u4newart.html`) for comparison.
