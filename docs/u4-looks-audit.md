# Ultima IV's period looks: an audit for plan 10

2026-11-19. For the owner and the writer of plan 10 ("Period looks. CGA, the Upgrade's VGA, Apple II, C64: tiles and
line dungeons", `docs/superpowers/specs/2026-11-17-ultima4-port-design.md`, order of work step 10; "Approaches
considered → Dungeon art", "Tiles and art", "Looks", "Anti-goals", "Constraints", "Left to the builder"). Where each
machine's tiles, lettering and pictures come from and whether the port can read them from the player's files, how each
machine drew its line dungeon, what each screen looks like, what moves, what is missing, a split, and the owner's
decisions.

**How places are cited.**
- PC: `reference/u4-decompiled/` (`SRC/U4_3D.C:529`; `SRC-DRV/CGA_DRV.ASM` is the CGA driver, the only one decompiled;
  `SRC-TITLE/GRAPH.ASM` is TITLE.EXE's own drivers).
- Apple II: u4remasteredA2's `documented` branch (`git -C reference/u4remasteredA2 show origin/documented:<path>`),
  `src/patchedgame/program/SUBS.s`, `underworld/DNGD.s`, `britannia/SHRN.s`, its `tools/*.py`.
- C64: `reference/u4remastered/` (MagerValp's C64 Ultima IV Remastered: Apache-2 code, its new art (c) Vanja Utne, no
  original data in the repo). `files/filemap.txt` gives every file's place on the four original disks;
  `src/patchedgame/dungeon.s` and `subs.s` are the **remaster's** code, changed from 1985's (its `Changelog.txt`).
- Game files: `gamedata/ultima4/` (GOG v1.01; its `upgrade/` the Upgrade 1.3 applied), `gamedata/steam-ultima4/`,
  `gamedata/other/` (the Apple 4am crack's four sides, the two C64 `.d64`s, the raw Upgrade `u4upgrad/`, `u4decode/`,
  the SMS ROMs). Checked here with throwaway scripts (catalogues read, tiles rendered); nothing written to the repo.
- Port: `web/src/...:line` as of `a954944`. **[shared]** marks a change to a file Ultima V also has (ultima5 first, as
  a PR); **[new, shared folder]** a new Ultima IV-only file in a shared folder.

Reference sources found in the checkout: `reference/` (ignored by git) holds `u4-decompiled`, `u4remasteredA2` (all
three branches; the checkout is `main`, `documented` and `fixed` are remote branches), `u4remastered` (C64), `xu4`,
`jtauber-ultima4`, `u4talk`, `UltimaTileEditor`. No C64 disassembly of 1985's own code is in hand (see 6).

## 0. In short

- **All four machines number their tiles as the PC does** (the Apple's `include/tiles.i`, the C64's tile colour table
  and both sheets rendered here): one art map serves every period look, the identity. The view, the dungeon and the
  map draw Ultima IV's numbers in any look; only the art behind them changes.
- **PC CGA and the Upgrade's VGA are the player's own files**, read at run time, as PC EGA is: SHAPES.CGA, CHARSET.CGA
  and 33 `.PIC` pictures (GOG and Steam both; the installer already requires them), and the Upgrade's `shapes.vga`,
  `charset.vga`, `u4vga.pal` and 20 256-colour pictures (GOG only; Steam's copy has no Upgrade). Readers exist for the
  tiles, lettering and VGA pictures (`u4/data/shapes.ts`, `pictures.ts`); the CGA pictures need two decoders.
- **The Apple II's and the C64's art is on disks the player does not get from GOG or Steam.** Ultima V's port ships
  its Apple, C64, CGA and X68k art as sheets made by tools from the developer's disks
  (`docs/superpowers/specs/2026-11-13-machine-skins-design.md` "Anti-goals"). Doing that for Ultima IV breaks the
  standing rule "never ship Ultima IV's art", and the spec says both ("Anti-goals" and the "Looks" table): decision 1.
- **The 1985 screen is the same on all three machines**, cell for cell: the map in columns 1-22, the party in columns
  24-38 of rows 1-8, food and gold on row 10, the messages in rows 12-23, the moons at row 0 columns 11-12, the wind on
  row 23. The PC draws its frame as a picture (START); the Apple and the C64 draw theirs from border glyphs in their
  fonts.
- **The line dungeons differ by machine** (not just ink): the PC fills each face with one of two colours by facing;
  the Apple lights every other column (two hi-res colours by facing), with its own geometry for a 154-pixel view and
  fields of random dots; the C64 the same column striping in one colour with its own 176-pixel geometry. Things and
  creatures are each machine's own tiles, scaled, on all three. The port's renderer (`u4/game/dungeonView.ts`) is
  PC-only today; it needs a per-machine table of geometry, wall style, field style and inks.
- **The C64 copy in hand is two of four disk sides** (Program and Britannia; disk ids 1 and 2 at byte 0). The C64's
  dungeon code and its ending pictures are on the missing Underworld side: decision 4.
- **Shared (ultima5) changes:** a Look value for the Upgrade's VGA and per-game Look notes; possibly a seam for a game
  that draws its own Retro frame (decision 3) and one for coloured glyphs (decision 5). Everything else is Ultima
  IV-only files.

## 1. What is in hand

### The PC files (GOG v1.01, `gamedata/ultima4/`; Steam's the same bytes for these)

| File | Size | What | Port reads it today |
|---|---|---|---|
| SHAPES.EGA | 32768 | 256 tiles 16x16, 4 bits a pixel | yes (`u4/ui/tiles.ts`, `u4/data/shapes.ts:68`) |
| SHAPES.CGA | 16384 | the same 256, 2 bits a pixel, even rows then odd | reader only (`shapes.ts:70`) |
| CHARSET.EGA, CHARSET.CGA | 8192, 2048 | 128 glyphs 8x8 | EGA yes (`u4/ui/fonts.ts`), CGA reader only |
| SHAPES.EGZ | 12258 | a packed copy of SHAPES.EGA | no |
| `*.EGA` pictures | 387-12786 | 13 TITLE.EXE pictures (LZW): TITLE, ANIMATE, TREE, PORTAL, OUTSIDE, INSIDE, WAGON, GYPSY, ABACUS, HONCOM, VALJUS, SACHONOR, SPIRHUM; 20 AVATAR.EXE pictures (RLE): START, RUNE_0-5, HONESTY ... HUMILITY, TRUTH, LOVE, COURAGE, KEY7, STONCRCL | yes (`pictures.ts`) |
| `*.PIC` pictures | 57-11244 | the same 33, for the CGA: TITLE.EXE's are its LZW inflating to 16391 bytes (a 7-byte BSAVE header and the CGA's 16384 bytes of screen, interlaced); AVATAR.EXE's start `34 12 40 01 c8 00` with video mode `'A'` and two 8192-byte run-length blocks (the CGA's two banks: a PC Paint/Pictor-style file, checked on START.PIC's header) | no |
| CGA.DRV, EGA.DRV, TANDY.DRV | 3313, 4730, 3484 | AVATAR.EXE's drivers (only CGA.DRV decompiled) | no |
| MAP.BMP | 158638 | a 404x390 8-bit picture of the cloth map (GOG only; Steam has a PDF in `Extras/`) | no |

### The Upgrade (GOG only: `gamedata/ultima4/upgrade/`, raw in `gamedata/other/u4upgrad/`)

| File | Size | What |
|---|---|---|
| shapes.vga | 65536 | the 256 tiles, a byte a pixel, same order (rendered here) |
| charset.vga | 8192 | 128 glyphs, a byte a pixel: white letters shaded grey, coloured moons and frame pieces (rendered here) |
| u4vga.pal | 768 | 256 colours, 6 bits each; its first 16 are the EGA's at VGA levels (0x81, 0xc2) |
| 8bpp pictures | 6847-32988 | 20: START (6847), RUNE_0-5, COMPASSN, COURAGE, HONESTY, HONOR, HUMILITY, JUSTICE, KEY7, LOVE, SACRIFIC, SPIRIT, STONCRCL, TRUTH, VALOR: every AVATAR.EXE picture, RLE as before (`switch.bat` swaps them with the `.OLD` originals) |
| rune_6.ega, rune_7.ega, rune_8.ega | 21825, 28024, 21569 | three more runes; no file names them (searched every Upgrade file), so with the original AVATAR.EXE's D_8362 names they go unused |
| EGA.DRV | 5356 | the VGA driver in EGA.DRV's place ("EGA drivers 100% decoded, VGA drivers 100% written", `Readme.txt`) |

The Upgrade leaves TITLE.EXE and its 13 pictures alone (`docs/u4-port-analysis.md` §3): under the Upgrade the title,
story, gypsy and cards show in EGA. Its readme's own words on the dungeon: "Upgrading the dungeons graphics (unless you
like the black, blue, white and green)" is listed as future work, so its dungeon is EGA.DRV's. The installer keeps the
Upgrade's `.EGA`, `.VGA`, `.PAL` and `.XMI` as `UPGRADE/<NAME>` (`u4/install/spec.ts:161`).

### The Apple II (the 4am crack, `gamedata/other/apple2/`, four DOS 3.3 sides of 143360 bytes)

Catalogues read here (file names carry a control character, as the remaster's `extract_files.py` strips; sizes are
the files as read, a 4-byte address and length first):

| Side | Art files |
|---|---|
| A Program | SHP0, SHP1 (4352 each: the tiles, left and right halves); HTXT (1280: the font, 128 glyphs of 7x8); BGND (8192: the title's hi-res page); ANIM (8448: the title's creature frames); TREE, PRTL, LOOK, FAIR, WAGN, GYPS, TABL `.SPK` (512-3840: the story and abacus, packed); CRDS (9216: the eight cards, 70x112 each, `tools/cards.py`); SUBS (the moons' eight 8-line pictures, `moon_gfx`, are in its code) |
| B Towne | maps and shops only |
| C Britannia | SHRN (3840: the shrine, its rune visions packed inside, `draw_rune` SHRN.s:676) |
| D Underworld | DNGD (3584: the dungeon view's code and tables); CSTRING (6400: the Codex's "opening door" picture, eleven layers that build one picture, the win and the key, `tools/end_screens.py`); END |

The tiles, rendered here from SHP0/SHP1 (byte `line*256 + tile`, low bit leftmost, as `tools/tile_sheet.py`): all 256,
the PC's order, 14x16.

### The C64 (`gamedata/other/*.d64`, two sides of 174848 bytes)

The disks have no usable directory (one boot file; the game loads by track and sector). `u4remastered/files/filemap.txt`
gives every file's byte offset on each side. Byte 0 of each image is its disk number: **Disk 1 is side 1 (Program),
Disk 2 is side 2 (Britannia)**. Towne (3) and Underworld (4) are not here, nor in the owner's Dropbox
(`Ultima4/DOS Version/` holds the same two; `c64 Version/` is empty).

| Program side, offset | Size | What |
|---|---|---|
| 0x16700 | 0x2000 | the 256 tiles, one bit a pixel: each tile's top half (8 bytes left, 8 right) at `tile*16`, its bottom half 0x1000 on (rendered here: the PC's order) |
| 0x12F00 + 0x1B0 | 256 | each tile's colour, high nibble on black: water blue (6, 0xE, 3), grass and swamp green (5), fields green, blue, orange, purple (5, 6, 8, 4), most figures white (1) - one colour a tile |
| 0x0F600 | 0x400 | the font |
| 0x18700, 0x1A500 | 0x1E00 each | the title's graphics (`mnu0`, `mnu1`); its colours at 0x11E00 (`col0`) |
| 0x1C300 ... 0x25400, 0x10100 | 0x1D00 each | the story: hills and tree, circle of stones, the fair from afar, the fair up close, the wagon, the gypsy, the abacus (`int0`-`int6`) |
| 0x0B500 | 0x2300 | the eight cards (`card`); colours at 0x12300 (`col1`) |
| Underworld side (missing) | | the dungeon's code (`dung`, 0x0CB00) and the end game's graphics (`infi`, 0x0FF00) |

### What Ultima V's port does with its machines' art

Every period look's art is **shipped**: `npm run cga|c64|apple2|x68k` and `*-dungeon` (`web/tools/art/cga.ts`, `c64.ts`,
`apple2.ts`, `*Dungeon.ts`) read the developer's own copy given on the command line and write sheets committed to
`web/public/graphics/` (15-192 KB each: `apple2-u5-tiles.png`, `c64-u5-tiles.png`, `cga-u5-tiles.png`, the dungeons),
fetched at run time (`ui/loadArt.ts loadSheet`). The machine-skins spec's anti-goal: "Players must not need any file
beyond what they have today: every machine's art ships pre-rendered", even the PC CGA's (TILES.4 is in Ultima V's
PC files, but the sheet ships). The spec for this port permits only **Ultima V's** art baked (its "Constraints → Art
may be baked"; `u4/ui/fonts.ts` bakes Ultima V's IBM.CH "as the owner allows for Ultima V's art") and forbids
"Shipping Ultima IV's text or data" ("Anti-goals") - yet its "Looks" table says the Apple and C64 tiles are "shipped
as sheets (as U5's are)". The two cannot both hold for Ultima IV's own Apple and C64 art: decision 1.

## 2. Each look's sources

| | PC EGA (now) | PC CGA | Upgrade VGA | Apple Color, //e, //c | C64 |
|---|---|---|---|---|---|
| Tiles | SHAPES.EGA | SHAPES.CGA | UPGRADE/SHAPES.VGA + U4VGA.PAL | SHP0 + SHP1 (Program) | 0x16700 + colours 0x12F00+0x1B0 (Program) |
| Font (Retro) | CHARSET.EGA + Ultima V's baked symbols (`fonts.ts`) | CHARSET.CGA | CHARSET.VGA (shaded, coloured: decision 5) | HTXT (7-pixel glyphs) | 0x0F600 |
| Frame (Retro) | START.EGA | START.PIC | UPGRADE/START.EGA (blue tubes, rendered here) | border glyphs 0x00-0x14 of HTXT (`drawhoriz`/`drawvert`, SUBS.s:2168-2196) | the same glyph border (remaster `subs.s:2427-2450`) |
| Moons | CHARSET 0x14-0x1B | CHARSET.CGA's | CHARSET.VGA's (in colour) | `moon_gfx` in SUBS, 8 rows, columns 11-12 (`include/moons.i`) | font glyphs (not checked) |
| Title | TITLE, ANIMATE (+ the view in tiles) | TITLE.PIC, ANIMATE.PIC | the EGA's (the Upgrade leaves them) | BGND, ANIM (+ the view, `draw_map_window` BOOT.s:613) | `mnu0`, `mnu1`, `col0` |
| Story | TREE ... ABACUS | the `.PIC`s | the EGA's | TREE, PRTL, LOOK, FAIR, WAGN, GYPS, TABL `.SPK` | `int0`-`int6` |
| Cards | HONCOM, VALJUS, SACHONOR, SPIRHUM (two to a file, 96x124) | the `.PIC`s | the EGA's | CRDS (one each, 70x112) | `card`, `col1` (80x112, from the remaster's `gen_cards.py`) |
| Shrine visions | RUNE_0-5 | RUNE_*.PIC | UPGRADE/RUNE_0-5 | inside SHRN | inside `shri` (Britannia side; not checked) |
| Codex, ending | KEY7, the eight virtues', TRUTH, LOVE, COURAGE, RUNE_5, STONCRCL; Gra_17's infinity drawn | the `.PIC`s | UPGRADE/ (all of them) | CSTRING (Underworld) | `infi` (**Underworld: missing**) |
| Read at run time? | yes | yes | yes, where the Upgrade is installed | only from the player's own disk images (decision 1) | the same |

Ztats, the panel and the messages are text in every machine; the words are the PC's, from the player's AVATAR.EXE, in
every look (the Apple's and C64's own strings are Ultima IV's text, not to be shipped). The mirror is Remastered's
alone (`u4/game/mirror.ts:8-9`), as in Ultima V. The world map is Ultima V's (`ui/worldMapView.ts showWorldMap`), given
Ultima IV's Britannia by `u4/ui/worldMap.ts`: it paints each square seen in the look's own colours (`tileQuads` over the
look's figures - Remastered's through its `tileOf`, a period look's as they are; Ultima IV's EGA tiles where the screen
draws them), so it follows the look with no per-look work. The cloth map is the box's, not a machine's, and is never
used: neither 1985's nor GOG's MAP.BMP is offered as a page of the map.

**What the port has now.** `U4Looks.make` (`u4/ui/looks.ts:61`) makes 'pc-ega' (`ui/egaTiles.ts egaTileArt` over the
player's tiles, the port's lettering) and 'modern-pc'; any other kind returns null. `U4_LOOKS` offers those two
(`u4/game/enhanced.ts:26`, `useLooks`, `u4/main.ts:56`). `u4/ui/animate.ts U4TileEffects` flows water, the fields and
lava a row a tick in the EGA buffer. No CGA, VGA, Apple or C64 art is drawn anywhere; `readPicture` takes 'ega' or
'vga' (`pictures.ts:49`), and every caller passes 'ega'. Ultima IV sets no `screen.makeSkin`, so no look has a skin.

**Since plan 10a** (`docs/superpowers/plans/2026-11-19-u4-looks-pc.md`): every look is a row of
`u4/ui/periodLooks.ts PERIOD_LOOKS` (its maker, colour-only skin, line view, note, `installed`); PC CGA and Upgrade
VGA are made (`u4/ui/pcLooks.ts`), the line view is a per-machine table (`u4/game/lineLooks.ts`), Retro's START is
recoloured per look (`u4/ui/retroFrame.ts`), and `u4looks.html` shows them side by side. The paragraph above is as
it stood before.

**Since plan 10b** (`docs/superpowers/plans/2026-11-19-u4-looks-apple2.md`): Apple Color, Apple //e and Apple //c are
rows, offered in every copy: `npm run u4apple2` (`tools/art/u4apple2.ts`) writes `apple2-u4-tiles.png` and
`apple2-u4-mono.png` from the 4am crack's Program side (its map `u4/ui/apple2Map.ts`), `u4/ui/apple2Look.ts` draws and
moves them as SUBS.s did, and `u4/game/apple2Lines.ts` is DNGD's line dungeon.

**A bug to fix with the CGA look (not a decision):** `u4/data/shapes.ts:31` gives the CGA's palette 1 at high
intensity (0x55ffff, 0xff55ff, 0xffffff). Both AVATAR.EXE's driver and TITLE.EXE set mode 4, the border black with the
intensity bit clear, then palette 1 (`CGA_DRV.ASM:1234-1245`, `SRC-TITLE/GRAPH.ASM:1383-1395`): black, cyan
(0x00aaaa), magenta (0xaa00aa), light grey (0xaaaaaa), as Ultima V's `tools/art/cga.ts` and `ui/skins.ts:255` have it.

## 3. The line dungeon per machine

### The PC (EGA, CGA, the Upgrade's VGA): what the port draws now

`u4/game/dungeonView.ts`: four cells and a wall beyond (`walls`), the PC's geometry (`PC_LINES`, :59, U4_3D.C:9-38),
each face filled a column at a time (`quad`, :147, Gra_18) in ink 1 or 2 by the facing's parity, doors, ladders and
holes in ink 3 (`line`), a field's face filled with its tile (`field`, :253), the first thing or creature down the
corridor as the look's tile scaled to 48, 32, 16 or 8 rows (`thing`, :266, C_AC23), nothing in the dark. `LineLook`
(:102) is `{ geometry, inks }`; `lineLook(g)` (:115) always gives `PC_EGA` (:108: green, blue, light grey, EGA.DRV's
table at 0x1F3).

| | EGA | CGA | VGA |
|---|---|---|---|
| Geometry | PC_LINES | PC_LINES (same AVATAR.EXE) | PC_LINES |
| Inks 1, 2, 3 | green, blue, light grey | cyan, magenta, light grey: Gra_18 takes colours 1-3 straight to the CGA's pixel values (`CGA_DRV.ASM:68` `C_01E2 db 00h,40h,80h,0C0h`, :1055-1060) | the EGA's three in the VGA palette's first 16 (0x008100, 0x000081, 0xc2c2c2) - "black, blue, white and green" (readme); the driver's table not read (to confirm by screenshot) |
| Things, creatures, fields | SHAPES.EGA scaled | SHAPES.CGA scaled (Gra_01 reads `pShapes`) | shapes.vga scaled |

The port draws inks as EGA colour numbers on the EGA page. Ultima V's skins already map those sixteen to a machine's
colours while the view is drawn (`fx.viewInk`, `ui/screen.ts:942`, `Framebuffer.lineInk`, `framebuffer.ts:292, 565`;
`Skin.ink`); Ultima IV's view does not call it yet. CGA: inks EGA 3, 5, 7 through `SKIN_SPECS['pc-cga'].colours.ink`
(`skins.ts:371`) come out cyan, magenta, light grey with no new table.

### The Apple II (DNGD.s)

- **Geometry its own**, for a view 154 pixels across (columns 1-22 of 7 pixels): walls x 0x07, 0x23, 0x3F, 0x4D, 0x53
  (left) and 0xA0, 0x84, 0x68, 0x5A, 0x54 (right), y as the PC's (0x08 ... 0x5F); doors, holes and ladders their own
  tables (DNGD.s:1671-1726).
- **Walls by column**: `set_with_color` (DNGD.s:867) lights every other column, the hi-res byte's high bit set, so a
  face is solid blue or solid orange; pattern a (sides) and b (ahead) swap parity with the facing
  (`set_wall_pattern_a/b`, :748-761) - the PC's two inks as the Apple's two colours. Doors are every column lit (white,
  mode 0xFF); a doorway underfoot is cleared (mode 0); ladders and holes are white lines and columns.
- **Fields**: a box per depth (`field_x1/x2/y1/y2`, :1261) filled with random hi-res bytes masked by kind (poison,
  lightning, fire, sleep: 0x55, 0xAA, 0x55, 0xAA, the high bit for lightning and fire), new dots each draw
  (`render_field`, :1204-1255) - not the field's tile.
- **Things and creatures**: the Apple's own tiles at four sizes (`draw_sprite_0-3`, widths doubled by
  `double_sprite_width`); chest 0x3C, orb 0x4E (`tile_attack_blue`), fountain 0x02, altar 0x4A, creature 0x90 + mark
  and a random frame (`get_item_sprite` :1115, `get_monster_sprite` :1104): the PC's tiles by number.
- **Dark**: cleared (`clear_view` :351). //e and //c: the same picture, lit pixels in the monitor's tint.

### The C64 (from the remaster's `dungeon.s`; 1985's own code is on the missing side)

- **Geometry its own**, a view 176 wide: walls x 0, 32, 64, 80, 87 and 175, 143, 111, 95, 88; y 8, 40, 72, 88, 95 and
  183, 151, 119, 103, 96; its own door, hole and ladder tables (`dungeon.s:2038-2093`).
- **Walls by column** as the Apple's (`set_or_clear_column`, :992; the same pattern a/b): on the C64's hi-res, every
  other column lit in one colour, the two faces told apart by which columns, not by colour.
- **Things and creatures**: its tiles at 3x, 2x, 1x and half (48, 32, 16, 8 rows: the PC's sizes); the same numbers
  (`get_item_tile_num`, :1309). **Fields**: the face's character cells filled with the field tile's colour
  (`render_field`, :1398, the colour from the tile colour table).
- **What is the remaster's, not 1985's** (`Changelog.txt`): "The dungeon renderer has been sped up, and items and
  monsters are drawn in color" and "Dungeons get darker when a torch is close to burning out" (`light_color`,
  :402: dark grey, grey, light grey). So 1985's C64 drew things in the view's one colour and did not fade; the tables
  and the column drawing are likely 1985's but cannot be checked without the Underworld side.

### What the renderer needs per machine

One renderer, a table per machine (the dungeon audit's plan, `docs/u4-dungeon-audit.md` §3): `LineLook` grows from
`{ geometry, inks }` to:

| Field | PC (EGA, CGA, VGA) | Apple | C64 |
|---|---|---|---|
| `geometry` | PC_LINES | Apple's tables (x on a 154 grid, laid into the 176 view at 8/7, as Ultima V lays the Apple's pieces on the finer grid) | C64's tables |
| `walls` | solid faces, ink 1 / 2 | every other column, colour a / b | every other column, one colour |
| `inks` (EGA numbers, shown through the look's `Skin.ink`) | per look, above | blue, orange, white | the view's colour (light grey: the remaster's full-light value), white |
| `field` | the field tile filling the face | random dots per kind in a box | the kind's colour filling the cells |
| `things` | 48/32/16/8 rows, the tile scaled | the four Apple sizes | 48/32/16/8 |

The look's tiles for things come through `artTile`/`fx.tilePx` as now, so a period look's art draws them with no change.

## 4. The screen per look, both interfaces

### Retro: the 1985 screen, measured

| | PC (START, `u4/game/play.ts:318-328, 480-535`) | Apple (SUBS.s) | C64 (remaster `subs.s`) |
|---|---|---|---|
| Screen | 320x200, 40x25 cells of 8 | 280x192, 40x24 cells of 7x8 | 320x200, 40x25 |
| Map | (8, 8)-(183, 183), 11x11 of 16 | columns 1-22, rows 1-22: 154x176, tiles 14x16 | columns 1-22: 176x176 |
| Party | columns 24-39, rows 1-8: `n-NAME`, hit points at column 35, the status letter | the same (`update_status` SUBS.s:1384: column 0x18, hit points at 0x23) | the same |
| Food, gold | row 10 `F:nnnn <aura> G:nnnn` (or `SHP:`) | row 10, the same | the same |
| Messages | columns 24-39, rows 12-23 | the same (`console_newline` :1223, scroll from y 0x60) | the same |
| Moons | row 0, columns 11-12, two CHARSET glyphs | row 0, columns 11-12, 8-row pictures (`moons.i`) between `>` `<` glyphs | row 0, the same border slot |
| Wind | row 23 from column 7, `Wind  West` | row 23 from column 6, `>WIND  WEST<` (`update_wind` SUBS.s:1485) | the same as the Apple |
| Below | `L1` at row 0 column 11, `DIR: ` at row 23 | the same (`print_direction` :1530) | the same |
| Frame | a picture (START.EGA/PIC; VGA its own) | border glyphs from the font, junctions at rows 9 and 11 on columns 23 and 39 | the same glyphs and places |

So no machine needs another layout: the three are the same in cells. Each look in Retro needs its frame (a picture on
the PC kinds, border glyphs on the Apple and C64), its lettering, its moons, its tiles; the Apple's 7-pixel cells drawn
in the port's 8-pixel cells as Ultima V draws the Apple's 14-pixel tiles in its 16-pixel squares (`ui/sheetArt.ts`).
Today Retro draws START.EGA whatever the look (`play.ts:287, 324`).

### Enhanced

Ultima IV's Enhanced screen (`u4/game/enhanced.ts drawEnhancedFrame`, :90) draws the frame in EGA blue and white
lines; the framebuffer recolours those flat in a look's two frame colours (`Framebuffer.flatFrame`,
`framebuffer.ts:1991, 2059`; `skins.ts frameFor` :429). What Ultima V's skins give, usable as they are:

| Look | Frame blue, white (`SKIN_SPECS`, `skins.ts:333`) | Line ink |
|---|---|---|
| PC CGA | cyan 0x00aaaa, light grey 0xaaaaaa | the CGA's four |
| Apple Color | 0x15cffd, white | the Apple's six |
| Apple //e, //c | `monoSkin` (:241): the tint at half, the tint | every line lit |
| C64 | 0x352879, white | the C64's sixteen less its light blue |
| Upgrade VGA | **none**: a new pair (my call: START's own blues, 0x4040ff and 0xc2c2ff, measured) | the VGA palette's first 16 |

A Ultima V skin is loaded with its dungeon sheet (`loadSkin`, `loadArt.ts`, fetches `*-u5-dungeon.png`); Ultima IV
wants the colours alone, so it sets `screen.makeSkin` to its own (a `Skin` whose `piece()` gives none, the colours
from `SKIN_SPECS`): no shared change. The port's lettering, panel for eight, band and borders stay as they are in
every look. But `frameFor` gives a skin's frame in Retro too (`skins.ts:429-433`), which would recolour a Retro frame
Ultima IV draws as a machine's own picture or glyphs: a small seam **[shared]** if decision 3 is (a).

## 5. Animation

| | PC (all three) | Apple | C64 |
|---|---|---|---|
| Water, lava | flow down a row a tick (C_34EA, the driver's animFlow; `u4/ui/animate.ts`) | the same (`scroll_tiles` SUBS.s:1789: deep, coast, shallow, lava) | the same (`subs.s` `@scroll`) |
| Fields (map tiles 0x44-0x47) | flow down a row, as water | random dots each tick (`animate_fields` :1841) | random bytes each tick (`fillrand`) |
| Campfire 0x4B | the driver's animSpit (not yet in the port) | flickers: random bits under the altar tile's mask, xored in (:1853-1882) | the same (`randfire`) |
| Flags | the driver's animFlag (not yet in the port) | towne, castle, Lord British's centre, the ships east and west: two rows swapped at random (`animate_flags` :1902) | the same (`animate_flags`) |
| Figures | classes, townsfolk, sea creatures two frames; 0x90 on four (`u4/game/view.ts`) | two-frame flip, four-frame step, each 3 ticks in 4; the pirate ship still (`animate_tiles` :1117) | the same code (Program side's SUBS) |
| Dungeon | a field's face its flowing tile; a creature's frame at random each draw | a field's dots anew each draw; frame at random | the field's colour; frame at random |

The CGA and VGA tiles flow as the EGA's do, each in its own packing (2 bits, a byte), so `U4TileEffects` needs a
version per packing. The C64's SUBS is on the Program side, so its animation can be checked against 1985's bytes.

## 6. What a machine lacks, and what the port should do

| Machine | Lacks | The port |
|---|---|---|
| Upgrade VGA | TITLE.EXE's 13 pictures (title, story, gypsy, cards, abacus) | the EGA's, as the Upgrade itself shows them |
| Upgrade VGA | its own dungeon | the PC's line view in its palette's EGA colours, as the Upgrade |
| Upgrade VGA | Steam's copy has no Upgrade | the Look offered only where `UPGRADE/SHAPES.VGA`, `CHARSET.VGA` and `U4VGA.PAL` are installed |
| Upgrade VGA | single-bit letters: its glyphs are shaded colour | decision 5 |
| PC CGA | nothing: every picture has a `.PIC` | two decoders (BSAVE-in-LZW, the Pictor-style run-length) |
| Apple II | a picture frame (its frame is glyphs); a separate gypsy question picture per pair (one card each) | its glyph border; its cards laid where the PC's go (decision 2) |
| Apple II | a fourth disk side is not needed for art; all four are in hand | - |
| C64 | **Towne and Underworld sides missing**: the dungeon's code (geometry checkable only there) and the ending pictures | decision 4 |
| C64 | colour per tile only (one colour on black); 1985's dungeon things in one colour | as it drew them |
| All period looks | the mirror, Remastered's corridor | as Ultima V: Remastered's alone |
| Apple, C64 | any picture the port shows that the machine never had (Ztats is text on all; the Enhanced panel is the port's) | the port's lettering and panel, as Ultima V's machine looks |

Not in the spec and not proposed: a Tandy look (TANDY.DRV draws SHAPES.EGA in 16 colours, the EGA look already),
the SMS (a non-goal), X68k (no Ultima IV).

## 7. Proposed split

Each part ends playable or testable. Parts 10b and 10c run in parallel worktrees once 10a's first half has landed.

1. **10a, the seams and the player's PC files (PC CGA and the Upgrade's VGA).**
   - Upstream first **[shared]**, one PR: `game/settings.ts` gains a Look value for the Upgrade (`'pc-vga'`, named
     "Upgrade VGA"; in `PC_TILES`, not in Ultima V's `TILES`); `game/menu.ts:1149 TILES_NOTES` becomes the game's
     (today Ultima IV's Look line calls PC EGA "the 1988 PC game's own tiles": a per-game notes table beside
     `useLooks`). With decision 3(a), `ui/skins.ts frameFor`'s Retro case behind a seam.
   - Ultima IV only: `LineLook` grown to the machine table (section 3) in `dungeonView.ts`, the PC's filled in; the
     view calling `fx.viewInk`; `U4Looks.make` dispatching each Look to a maker; `screen.makeSkin` with colour-only
     skins; a per-look Retro frame, lettering and moons in `play.ts` (behind one hook the later parts fill); the
     Looks offered by what is installed.
   - PC CGA: art from SHAPES.CGA (as `egaTileArt` from SHAPES.EGA), CHARSET.CGA, the CGA palette fixed, the `.PIC`
     decoders **[new]** `u4/data/cgaPictures.ts`, `readPicture(.., 'cga')`, START.PIC framing Retro, inks.
   - Upgrade VGA: art from shapes.vga, the 256-colour AVATAR.EXE pictures in the Codex, visions, ending and Retro
     frame, the EGA's for TITLE.EXE's.
   - Animation per packing. A dev page **[new, shared folder]** `u4looks.html` / `src/dev/u4looks.ts`: every look's
     tiles, frame, font and every dungeon cell kind at each depth, side by side.
   - Tests: the decoders against the player's files (sizes, a few pixels), every look drawing every cell kind,
     the Look switch by pad in both interfaces, the VGA Look absent without the Upgrade.
   - Size: medium-large; most of it the seams the next two reuse.
2. **10b, the Apple II.** A DOS 3.3 reader and decoders (SHP0/SHP1, HTXT, `moon_gfx`, the border glyphs) and the
   Apple's hi-res colours (Ultima V's `tools/art/apple2.ts row()` rule: a lit pixel beside a lit one white, alone its
   column's colour); a tool `npm run u4apple2` **[new, shared folder]** `web/tools/art/u4apple2.ts` with its inputs,
   steps and outputs written in its header (re-runnable, one map file); the Apple's line dungeon table (geometry,
   column walls, dotted fields, four sizes); its animation (dotted fields, campfire, flags); //e and //c by tint.
   Where the art goes and how it is had is decision 1. Shared: none expected (imports of `skins.ts` colours and helpers).
   If decision 1 is (b), the installer's `keep` (`install/gameFiles.ts:108`) keeps `.dsk` images under `APPLE2/`, and
   adding disks to an installed copy may want an "add files" path in the installer **[shared]** (to check). Size:
   medium.
3. **10c, the C64.** Decoders at the filemap's offsets (tiles, colours, font, border glyphs); `npm run u4c64`
   **[new, shared folder]** `web/tools/art/u4c64.ts`; the C64's dungeon table (decision 4); its animation. Shared: as
   10b. Size: medium, less if decision 4 is (c).
4. **10d (only if decision 2 asks for it), the Apple's and C64's own pictures**: the SPK packing, the hi-res pages
   (BGND, ANIM, CRDS, CSTRING, SHRN's runes), the C64's bitmaps; each screen fitted (the Apple's cards one to a
   picture at 70x112, the PC's two to a file at 96x124). Size: large for what is seen once.

Files 10b and 10c both touch: one row each in `U4Looks.make`'s dispatch and `U4_LOOKS` (merges are one line), and
their own new files: `u4/ui/appleLook.ts`, `u4/data/apple2Disk.ts`, `u4/ui/c64Look.ts`, `u4/data/c64Disk.ts`, tests
under `web/tests/u4/`.

## 8. Decisions for the owner

1. **Where the Apple II's and C64's art comes from.** Ultima V ships its machines' art as sheets made from the
   developer's disks; the spec's "Looks" table says the same for Ultima IV, but its "Anti-goals" and the standing rule
   forbid shipping Ultima IV's art. (a) As Ultima V: the tools read the developer's disks and the sheets
   (`apple2-u4-*.png`, `c64-u4-*.png`) ship in `web/public/graphics/` - Ultima IV's own art in the build, against the
   rule; (b) the player's own disk images, read at run time: the installer keeps `.dsk`/`.d64` images (or their zip)
   found with the game or added later, the decoders run in the app, the Looks appear once the disks are given; the
   tools write the same sheets to an ignored folder for the dev page and tests; (c) no Apple or C64 looks. (a) is
   Ultima V's way and every player gets the looks; (b) keeps the rule and costs the same decoding, but few players own
   the disk images; (c) drops two machines the spec names. *Recommended: (b)*, and the spec's "Looks" table corrected
   either way.
2. **The pictures in each look** (title, story, cards, shrine visions, Codex, ending). (a) Each look its machine's
   own: CGA's `.PIC`s, the Upgrade's 256-colour AVATAR.EXE pictures (TITLE.EXE's in EGA, as the Upgrade), the Apple's
   and C64's own (10d); (b) the CGA's and the Upgrade's own (the player's PC files, free), the Apple and C64 showing
   the PC EGA pictures, as Ultima V's machine looks show its PC pictures ("Story, title, character creation and ending
   pictures stay as they are", machine-skins spec "Non-goals"); (c) the EGA pictures in every look. (a) is most
   faithful and adds 10d, the C64's ending still missing; (b) costs little; (c) leaves the player's own CGA and VGA
   pictures unused. *Recommended: (b)*, 10d later if wanted.
3. **The Retro frame and lettering per look.** The three machines' screens match cell for cell. (a) Each look its
   machine's own: CGA's START.PIC and CHARSET.CGA, the Upgrade's START.EGA and CHARSET.VGA, the Apple's and C64's
   glyph borders and fonts (by decision 1's source); (b) Ultima V's way: 1985's PC frame (START.EGA) and CHARSET.EGA in
   every look, the frame recoloured in the machine's two colours as `flatFrame` does Ultima V's. (a) is what each
   machine showed and needs one small shared seam (`frameFor` in Retro); (b) needs none, but START.EGA's light blue
   and grey are not the blue and white `flatFrame` recolours (`docs/u4-remastered-audit.md` §4), so it needs
   Ultima IV's own recolouring of START. *Recommended: (a).*
4. **The C64's missing disk sides** (Towne, Underworld). (a) The owner finds the other two sides before 10c's dungeon,
   and the C64 dungeon is checked against 1985's code; (b) the C64 dungeon from the remaster's tables and drawing,
   less the changes its changelog lists (things in colour, darkening), checked later if the sides turn up; the ending
   in the PC's pictures; (c) the C64 look draws the PC's line view in C64 colours. (a) is sure but waits on a find;
   (b) is likely right (the Apple's code, which we have whole, draws the same way) but unchecked; (c) is not the C64's
   dungeon. *Recommended: (b)*, (a) if the sides are found.
5. **The Upgrade's lettering.** CHARSET.VGA's letters are white shaded with grey, its moons and frame pieces in
   colour; the engine's fonts are one bit a pixel (`data/font.ts`). (a) Its glyphs reduced to one bit, drawn in the
   text's colour (the shading and the moons' colours lost); (b) a coloured-glyph path in the framebuffer
   **[shared]**, upstream first; (c) CHARSET.EGA in the VGA look. (a) costs nothing shared; (b) shows it as the
   Upgrade did, for one look; (c) is not the Upgrade's. *Recommended: (a).*

**My calls** (say if any should be a decision):

- One art map for every period look, the identity: all four machines number their 256 tiles alike.
- The Upgrade's VGA a Look of its own, "Upgrade VGA", offered only where its files are installed; in Enhanced its
  frame START's blues.
- Each machine's dungeon as it drew it (column walls, dotted fields, its geometry and sizes), its things and creatures
  in its own tiles; the dark draws nothing in every look; Ultima IV's rules (a field ends the view) in all.
- Each machine's animation as it drew it (the Apple's and C64's dotted fields and flickering campfire; the PC's
  flowing fields); the C64 remaster's darkening as the torch burns not taken.
- The words the PC's (the player's AVATAR.EXE) in every look; the Apple's and C64's strings never read.
- The CGA palette at low intensity, as both of 1985's drivers set it (a bug in `shapes.ts:31`, fixed for every mode).
- Enhanced: the port's lettering and panel in every look, the frame flat in the look's two colours (Ultima V's for
  CGA, Apple and C64); Ultima IV's own colour-only skins, not Ultima V's dungeon sheets.
- The rune_6-8 pictures unused (nothing names them); the cloth map not a look's.
- The order: 10a's seams first, then CGA and VGA, 10b and 10c in parallel.

### The owner's answers (2026-11-19)

1. **(a) Ship the Apple II's and C64's art as ready-made sheets**, made by the tools from the developer's disks, as
   Ultima V's are. Only the PC DOS files are needed to play; the Apple and C64 looks need no disks from the player.
   This is the owner's exception to "never ship Ultima IV's art" for these two machines' tiles, fonts and frames; the
   spec's Anti-goals and Looks table are corrected to say so.
2. **(c) The EGA pictures in every look** for now (title, story, cards, visions, Codex, ending): the CGA's `.PIC`s
   and the Upgrade's 256-colour pictures are not used. 10d is dropped. The title's view of Britannia is tiles, not a
   picture: since 2026-11-23 it is drawn in the look's own tiles (Remastered's art, or a period look's), 1985's EGA
   picture kept for PC EGA (`docs/fixing-1985.md`, "Art fixes").
3. **(b) 1985's PC frame (START.EGA) and CHARSET.EGA in every look's Retro**, the frame recoloured in the machine's
   two colours (Ultima IV's own recolouring of START, as `flatFrame` does Ultima V's). No `frameFor` seam upstream.
4. **(b) The C64's dungeon from the remaster's tables and column drawing**, less the remaster's own changes (things in
   colour, the darkening as the torch burns); checked against 1985's code if the Towne and Underworld sides turn up.
   The C64's ending pictures are moot under 2.
5. **Not the Upgrade's lettering**: CHARSET.EGA in the VGA look, as every look under 3. No coloured-glyph path.

### Kept for a later review (the owner's "revisit later")

- Each look its machine's own pictures (decision 2(a)/(b): the CGA's `.PIC`s, the Upgrade's 256-colour pictures, the
  Apple's and C64's own; the old 10d).
- Each look its machine's own Retro frame and lettering (decision 3(a): START.PIC and CHARSET.CGA, the Apple's and
  C64's glyph borders and fonts; a `frameFor` seam upstream).
- The Upgrade's shaded letters and coloured moons (decision 5(a) one bit, or (b) a coloured-glyph path upstream).
- The C64's dungeon checked against 1985's own code, should the Towne and Underworld sides be found (decision 4(a)).
