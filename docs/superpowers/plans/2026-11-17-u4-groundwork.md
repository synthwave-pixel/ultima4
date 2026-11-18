# Ultima IV Groundwork Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Read every Ultima IV file the port needs (maps, talk, combat maps, dungeons, tiles, pictures, the executables' tables, the saves), patch Steam's v1.00 data to v1.01, and teach the installer Ultima IV's files, all tested against the developer's copies, while the app keeps running Ultima V.

**Architecture:** Everything new lives under `web/src/u4/` (data readers, save formats, install spec), with tests under `web/tests/u4/` run by a new `npm run test:u4` against `gamedata/ultima4` and `gamedata/steam-ultima4`. The one shared file changed is `web/src/install/gameFiles.ts`, which gains a `GameSpec` seam (Ultima V's spec the default) so the same installer can identify either game. Nothing in the running app changes; the cut-over is the next plan.

**Tech Stack:** TypeScript 5.6, Vitest 5, Node 26, Vite 7. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-11-17-ultima4-port-design.md` (order of work, step 1); file formats and offsets in `docs/u4-port-analysis.md` §3.

## Global Constraints

- Nothing of the game ships: readers take the player's bytes; tests read `gamedata/`, which is git-ignored. Fingerprints (size:crc32) are fine to commit, as `src/install/known.ts` does.
- Small data patches may ship (the owner's decision, 2026-11-17): a few bytes, each listed with what it fixes.
- No code or data copied from xu4 (GPL-3), u4decode (GPL-2) or u4-decompiled; offsets and layouts are facts, verified against the player's files in tests.
- Every new module starts with a header comment in the house style: file name, what it does, which original routine or file it reads (e.g. `C_A4B4`, `U4.H struct tParty`).
- All multi-byte values little-endian; use `u16`/`s16`/`u32` from `web/src/data/files.ts`.
- Before each commit, in `web/`: `npx tsc --noEmit`, `npm run lint`, `npm run format:check`, `npx vitest run --mode u4`. The Ultima V suite (`npm test`) must stay green too; it needs `gamedata/ultima5/` locally (Task 1).
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Commit, never push, unless the owner says.

## Review Focus

1. **A name in another case or folder.** GOG's files are upper case; the Upgrade's are mixed (`shapes.vga`, `rune_6.ega`), and a zip nests them two folders deep. The installer must find `upgrade/shapes.vga` as `UPGRADE/SHAPES.VGA` and never let an Upgrade `START.EGA` replace the base game's. Test in Task 10.
2. **Steam's v1.00 copy.** Five TLKs and SERPENT.ULT differ from GOG's. Readers must work on both, and the installer must accept both without calling Steam's "changed". Tests in Tasks 9 and 10.
3. **A truncated or wrong-size file.** Readers check sizes and throw a named error (`WORLD.MAP: 65535 bytes, expected 65536`) rather than reading garbage. A test per reader with a short buffer.
4. **An unknown AVATAR.EXE** (a patched or packed one). The table reader refuses any AVATAR.EXE whose fingerprint is not known, since its offsets would be wrong. Test in Task 7.
5. **The world's chunk order.** xu4's docs have it wrong; a transposed reader still "works". The places' coordinates from AVATAR.EXE landing on the right tiles is the check (Task 7).

---

### Task 1: Ultima IV test harness and CI

**Files:**
- Create: `web/tests/u4/helpers.ts`, `web/tests/u4/files.test.ts`
- Modify: `web/vite.config.ts` (the `tests(mode)` function, lines ~60-82), `web/package.json` (scripts), `.github/workflows/ci.yml` (the gamedata steps, lines ~37-64), `gamedata/README.md`

**Interfaces:**
- Produces: `u4Files(): GameFiles` (every file in `gamedata/ultima4`, top level only), `steamFiles(): GameFiles` (`gamedata/steam-ultima4`, top level), `upgradeFiles(): GameFiles` (`gamedata/ultima4/upgrade`, each named `UPGRADE/<NAME>` upper case, as the installer stores them in Task 10), `U4_GAMEDATA: string` (absolute path of `gamedata/ultima4`), all from `web/tests/u4/helpers.ts`. `GameFiles` is `web/src/data/files.ts`'s.

- [ ] **Step 1: Copy the Ultima V files in for the local suite.** `cp -R ../ultima5/gamedata/ultima5 gamedata/ && cp ../ultima5/gamedata/*.zip gamedata/` from the repo root (ignored by git). Run `cd web && npm ci && npx vitest run`. Expected: the whole Ultima V suite passes, as on ultima5.
- [ ] **Step 2: Write the failing smoke test** `web/tests/u4/files.test.ts`:

```ts
describe('Ultima IV copies', () => {
  it('has GOG and Steam copies whose executables match', () => {
    expect(u4Files().get('AVATAR.EXE').length).toBe(98208);
    expect(steamFiles().get('AVATAR.EXE')).toEqual(u4Files().get('AVATAR.EXE'));
    expect(upgradeFiles().has('UPGRADE/LARGE.XMI')).toBe(true);
  });
});
```

- [ ] **Step 3: Add the `u4` mode.** In `vite.config.ts`, `tests('u4')` returns `['tests/u4/**/*.test.ts']`, and when `gamedata/ultima4/AVATAR.EXE` is missing it exits with a message naming `gamedata/ultima4` (as the Ultima V message does). The default mode still includes `tests/**/*.test.ts` (so `npm test` runs both games' tests); `nodata` already reads the top level only, so it never picks up `tests/u4/`. Add `"test:u4": "vitest run --mode u4"` to `package.json`.
- [ ] **Step 4: Write `tests/u4/helpers.ts`** and run `npx vitest run --mode u4`. Expected: 1 test passes.
- [ ] **Step 5: CI.** In `ci.yml`, beside the Ultima V fetch, fetch `synthwave-pixel/ultima4-gamedata` with the same `GAMEDATA_TOKEN` into `gamedata-u4` and copy `ultima4/`, `steam-ultima4/` and the zip into `gamedata/`. The test step becomes: Ultima V's line unchanged, then `if [ -f ../gamedata/ultima4/AVATAR.EXE ]; then npm run test:u4; fi`. The cleanup before the build removes both. Keep the comment's rule: never print the files. The repository needs a `GAMEDATA_TOKEN` secret that can read `ultima4-gamedata` (the owner makes it); until then CI runs the no-data tests only, as a fork's pull request does.
- [ ] **Step 6: `gamedata/README.md`** gains the Ultima IV layout: `ultima4/` (GOG, with `upgrade/`), `steam-ultima4/` (Steam's game files), `Ultima_IV_-_Quest_of_the_Avatar_1985.zip`, `other/` (C64, Apple II, SMS, the raw Upgrade; tools only), and that CI's copy comes from the private `ultima4-gamedata`.
- [ ] **Step 7: Commit** `Ultima IV's files for the tests: npm run test:u4, and CI fetches them`.

### Task 2: RLE and LZW decoders

**Files:**
- Create: `web/src/u4/data/rle.ts`, `web/src/u4/data/lzw.ts`, `web/tests/u4/decode.test.ts`

**Interfaces:**
- Produces: `unRle(data: Uint8Array, length: number): Uint8Array` (0x02 = run marker: `02 count value`; a literal 0x02 only ever appears as a run); `lzwInflate(data: Uint8Array): Uint8Array` (TITLE.EXE's scheme: fixed 12-bit codes, hashed dictionary).
- Both throw `Error('<what>: ...')` when the input runs out before `length` bytes, or overruns.

- [ ] **Step 1: Write the failing tests:**

```ts
it('inflates SHAPES.EGZ to SHAPES.EGA, byte for byte', () => {
  expect(lzwInflate(u4Files().get('SHAPES.EGZ'))).toEqual(u4Files().get('SHAPES.EGA'));
});
it('inflates every LZW picture to 32000 bytes', () => {
  for (const n of ['TITLE', 'ANIMATE', 'TREE', 'PORTAL', 'OUTSIDE', 'INSIDE', 'WAGON', 'GYPSY', 'ABACUS', 'HONCOM', 'VALJUS', 'SACHONOR', 'SPIRHUM'])
    expect(lzwInflate(u4Files().get(`${n}.EGA`)).length, n).toBe(32000);
});
it('unpacks the RLE pictures: 4bpp in the game, 8bpp in the Upgrade', () => {
  expect(unRle(u4Files().get('START.EGA'), 32000).length).toBe(32000);
  expect(unRle(upgradeFiles().get('UPGRADE/START.EGA'), 64000).length).toBe(64000);
});
it('unRle expands a run and refuses short input', () => {
  // 02 03 07 is three 7s; 02 01 02 is a literal 2.
  expect([...unRle(Uint8Array.of(1, 2, 3, 7, 2, 1, 2, 9), 6)]).toEqual([1, 7, 7, 7, 2, 9]);
  expect(() => unRle(Uint8Array.of(2, 9, 7), 10)).toThrow(/RLE/);
});
```

- [ ] **Step 2: Run** `npx vitest run --mode u4 tests/u4/decode.test.ts`. Expected: FAIL (modules missing).
- [ ] **Step 3: Implement `unRle`.**
- [ ] **Step 4: Implement `lzwInflate`.** The scheme, from u4-decompiled `SRC-TITLE/INFLATE.ASM` (read it for the facts; copy nothing, and do not read u4decode's GPL `lzw.c` while writing): 12-bit codes packed MSB-first, a dictionary of 0x1000 entries addressed by a hash of (prefix code, next byte) with probe step 0x1FD on collision, reset when 0xCCC entries are used. The SHAPES.EGZ test is the oracle: it must match SHAPES.EGA exactly.
- [ ] **Step 5: Run** the tests. Expected: PASS.
- [ ] **Step 6: Commit** `Ultima IV's picture packing: RLE and TITLE.EXE's LZW`.

### Task 3: Tiles, lettering and pictures

**Files:**
- Create: `web/src/u4/data/shapes.ts`, `web/src/u4/data/pictures.ts`, `web/tests/u4/shapes.test.ts`

**Interfaces:**
- Consumes: `unRle`, `lzwInflate` (Task 2).
- Produces, in `shapes.ts`: `type Indexed = { width: number; height: number; pixels: Uint8Array; palette: readonly number[] }` (pixels are palette indices; palette entries 0xRRGGBB); `EGA_PALETTE: readonly number[]` (re-export of `web/src/data/tiles.ts`'s); `readShapes(files: GameFiles, kind: 'ega' | 'cga' | 'vga'): Indexed[]` (256 tiles of 16x16; `ega` from SHAPES.EGA 4bpp high nibble left, `cga` from SHAPES.CGA 2bpp, `vga` from `UPGRADE/SHAPES.VGA` 8bpp with `UPGRADE/U4VGA.PAL`, 6-bit RGB scaled by `v * 255 / 63` rounded); `readCharset(files: GameFiles, kind: 'ega' | 'cga' | 'vga'): Indexed[]` (128 glyphs of 8x8).
- Produces, in `pictures.ts`: `readPicture(files: GameFiles, name: string, kind: 'ega' | 'cga' | 'vga'): Indexed` (320x200; `ega` from `<NAME>.EGA`, LZW for the 13 TITLE.EXE names, RLE otherwise; `cga` from `<NAME>.PIC`, 2bpp, same packing rule; `vga` from `UPGRADE/<NAME>.EGA` 8bpp RLE with the VGA palette).
- `GameFiles` names for the Upgrade's files are `UPGRADE/<NAME>` upper case (Task 10's installer stores them so; the test helper `upgradeFiles()` maps `gamedata/ultima4/upgrade/*` to those names).

- [ ] **Step 1: Write the failing tests:** `readShapes(u4Files(), 'ega')` has 256 tiles, each 16x16; tile 0 (deep water) uses exactly the colour indices `[0, 9]` (sorted set), tile 4 (grass) `[0, 2, 10]`; the Avatar (0x1F) has a black top row (16 zeros). For the VGA kind, the tests pass a `GameFiles` merging `u4Files()` and `upgradeFiles()`: `readShapes(.., 'vga')` has 256 tiles and a 256-entry palette. `readCharset(u4Files(), 'ega')` has 128 glyphs. `readPicture(u4Files(), 'TITLE', 'ega')` and `('START', 'ega')` are 320x200 with every pixel < 16; `('START', 'vga')` 320x200. A 32767-byte SHAPES.EGA throws `/SHAPES.EGA: 32767 bytes, expected 32768/`.
- [ ] **Step 2: Run** them. Expected: FAIL.
- [ ] **Step 3: Implement** `shapes.ts` and `pictures.ts` (the EGA's high nibble is the left pixel; tile 4's colour set pins it).
- [ ] **Step 4: Run** them. Expected: PASS.
- [ ] **Step 5: Commit** `Ultima IV's tiles, lettering and pictures: EGA, CGA and the Upgrade's VGA`.

### Task 4: The world and the towns

**Files:**
- Create: `web/src/u4/data/maps.ts`, `web/tests/u4/maps.test.ts`

**Interfaces:**
- Produces: `readWorld(data: Uint8Array): Uint8Array` (65536 tiles, row-major 256x256, from WORLD.MAP's 8x8 chunks of 32x32, chunk offset `(cy * 8 + cx) * 1024`); `worldTile(world: Uint8Array, x: number, y: number): number`; `type Npcs = { baseTile: Uint8Array; x: Uint8Array; y: Uint8Array; tile: Uint8Array; prevX: Uint8Array; prevY: Uint8Array; movement: Uint8Array; talk: Uint8Array }` (each 32 long; `U4.H struct tNPC`: 0x00, 0x20, 0x40, 0x60, 0x80, 0xA0, 0xC0, 0xE0); `readNpcs(data: Uint8Array, offset = 0): Npcs`; `writeNpcs(n: Npcs): Uint8Array` (256 bytes); `readTown(data: Uint8Array): { map: Uint8Array; npcs: Npcs }` (ULT: 1024-byte 32x32 map, then the NPC table at 0x400).

- [ ] **Step 1: Write the failing tests:** Castle Britannia at (86,107) is tile 0x0E; Britain (82,106) 0x0A; Deceit's entrance (240,73) 0x09; the Shrine of Honesty (233,66) 0x1E; the moongate at (224,133) is grass, 0x04. BRITAIN.ULT's first NPC: base tile 0x23 at (1,21), movement 0, talk 14; its talk column is `[14,13,10,10,10,16,11,15,9,12,9,9,7,6,7,0,8,7,5,4,4,2,3,3,0,0,0,0,0,3,0,1]`. `writeNpcs(readNpcs(ult, 0x400))` equals `ult.subarray(0x400)` for every `.ULT` in the copy. `readWorld` on 65535 bytes throws `/WORLD.MAP/`; `readTown` on 1279 bytes throws.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** `maps.ts`.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `Ultima IV's world and towns`.

### Task 5: Conversations

**Files:**
- Create: `web/src/u4/data/talk.ts`, `web/tests/u4/talk.test.ts`

**Interfaces:**
- Produces: `type Topic = 'job' | 'health' | 'keyword1' | 'keyword2'`; `type TalkRecord = { questionAfter: Topic | null; humility: boolean; turnAway: number; name: string; pronoun: string; look: string; job: string; health: string; answer1: string; answer2: string; question: string; yes: string; no: string; keyword1: string; keyword2: string }`; `readTalk(data: Uint8Array): (TalkRecord | null)[]` (16 records of 0x120; byte 0 trigger: 3 job, 4 health, 5 keyword 1, 6 keyword 2, else null; byte 1 non-zero = humility test; byte 2 turn-away chance; then 12 NUL-terminated strings in the order above; an all-zero record is `null`). Text keeps its `\n`. Read by `C_A4B4` (`U4_TALK.C`), which seeks to `(idx - 1) * 0x120`: an NPC's `talk` value n is record n-1.

- [ ] **Step 1: Write the failing tests:** BRITAIN.TLK record 0 is Iolo: `questionAfter 'keyword1'`, `humility false`, `turnAway 0`, `name 'Iolo'`, `pronoun 'He'`, `look 'Charming bard'`, `job 'I play for\nthe people.'`, `health 'Good.'`, `question 'Do you like\nmy music?'`, `yes 'I would\njoin thee!'`, `no 'A shame.'`, `keyword1 'PLAY'`, `keyword2 'COMP'`. Every `.TLK` in both copies reads 16 entries without throwing. A 4607-byte TLK throws `/TLK/`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** `talk.ts`.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `Ultima IV's conversations`.

### Task 6: Combat maps and dungeons

**Files:**
- Create: `web/src/u4/data/combatMaps.ts`, `web/src/u4/data/dungeons.ts`, `web/tests/u4/dungeons.test.ts`

**Interfaces:**
- Produces, `combatMaps.ts`: `type CombatMap = { foeX: Uint8Array; foeY: Uint8Array; partyX: Uint8Array; partyY: Uint8Array; map: Uint8Array }` (16, 16, 8, 8, 121 long; `struct tCombat`: 0x00, 0x10, 0x20, 0x28, map at 0x40); `readCombatMap(data: Uint8Array): CombatMap` (192 bytes); `readShrineMap(data: Uint8Array): Uint8Array` (SHRINE.CON: 121 bytes at offset 0).
- Produces, `dungeons.ts`: `enum Cell { Corridor = 0, LadderUp, LadderDown, LadderBoth, Chest, HoleUp, HoleDown, Orb, Trap, Fountain, Field, Altar, Door, Room, SecretDoor, Wall }` (the high nibble); `type Trigger = { tile: number; at: [number, number]; to1: [number, number]; to2: [number, number] }`; `type Room = { triggers: Trigger[]; foeTile: Uint8Array; foeX: Uint8Array; foeY: Uint8Array; partyX: Uint8Array[]; partyY: Uint8Array[]; map: Uint8Array }` (4 triggers of 4 bytes, positions packed `x << 4 | y`; 16 foes; party X/Y as 4 entry directions of 8; 11x11 map at 0x80); `type Dungeon = { levels: Uint8Array[]; rooms: Room[] }`; `readDungeon(data: Uint8Array): Dungeon` (4608 bytes: 8 levels of 64 then 16 rooms of 256; ABYSS.DNG 16896: 64 rooms); `cellAt(d: Dungeon, z: number, x: number, y: number): { cell: Cell; low: number }`.

- [ ] **Step 1: Write the failing tests:** GRASS.CON's party X is `[5,4,6,3,5,7,4,6]`, Y `[7,8,8,9,9,9,10,10]`, map row 0 `[4,4,4,4,4,4,4,4,4,5,5]`. `readShrineMap` of SHRINE.CON is 121 long. DECEIT.DNG level 0: `cellAt(d,0,1,1)` is `LadderUp`, `cellAt(d,0,4,1)` is `Door`, `cellAt(d,0,0,0)` is `Wall`; the first up-ladders per level are at (1,1), (5,5), (3,1), (1,1), (5,1), (3,5), (1,1), (1,3). DECEIT has 16 rooms, ABYSS 64. A 192-byte CON round-trips its fields; a 4607-byte DNG throws `/DNG/`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** both files. Room layout per `C_7FFD` (`U4_COMBC.C`).
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `Ultima IV's combat maps and dungeons`.

### Task 7: AVATAR.EXE's tables and text

**Files:**
- Create: `web/src/u4/data/avatarExe.ts`, `web/tests/u4/avatarExe.test.ts`

**Interfaces:**
- Consumes: `readWorld`, `worldTile` (Task 4); `fingerprint` (`web/src/install/gameFiles.ts`).
- Produces: `KNOWN_AVATAR_EXE: readonly string[]` (`['98208:<crc>']`, the GOG/Steam fingerprint, computed once with `fingerprint`); `type AvatarTables = { placeNames: string[]; places: [number, number][]; moongates: [number, number][]; spellNames: string[]; spellMp: number[]; reagentNames: string[]; classNames: string[]; monsterNames: string[]; weaponNames: string[]; armourNames: string[]; weaponValues: number[]; armourValues: number[]; monsterHp: number[] }`; `readAvatarExe(exe: Uint8Array): AvatarTables` (throws `Error('AVATAR.EXE: not a known copy')` for an unknown fingerprint).
- Offsets (file offsets in AVATAR.EXE, NUL-terminated strings read in order): place names 0x1101E x32; places X 0xFB01, Y 0xFB21 (32 bytes each); moongates X 0xFAD1, Y 0xFAD9 (8 each); spell names 0x10F6C x26; spell MP 0x1133F (26 bytes); reagent names 0x10F1B x8; class names 0x10EAA x8; monster names 0x10CA6 x36; weapon names 0x10D9C x16; armour names 0x10E1D x8; weapon values 0x11703 (16); armour values 0x11713 (8); monster HP 0x11685 (52). Other tables (shops, Hawkwind, Lord British, the Abyss, Search) and TITLE.EXE's text (the intro, the gypsy's questions) are read by the plans that need them, each executable behind this same kind of fingerprint guard.

- [ ] **Step 1: Write the failing tests:** `placeNames[0]` is `'Britannia'`, `[5]` `'Britain'`, `[23]` `'The Great Stygian Abyss!'`, `[31]` `'Humility'`; `places[0]` is `[86, 107]`; `spellNames.slice(0,3)` `['Awaken','Blink','Cure']`; `spellMp` `[5,15,5,20,10,15,40,10,20,30,25,5,5,20,5,15,20,45,15,30,15,15,10,15,10,5]`; `reagentNames[0]` `'Sulfur Ash'`; `classNames` `['Mage','Bard','Fighter','Druid','Tinker','Paladin','Ranger','Shepherd']`; `weaponNames[0]` `'Hands'`; `armourNames[1]` `'Cloth'`; `weaponValues` `[8,16,24,32,40,48,64,40,56,64,96,96,128,80,160,255]`; `armourValues` `[96,128,144,160,176,192,208,248]`. **The cross-check** (Review Focus 5): for places 1-15 the world tile is a town, castle or village tile (0x0A-0x0E or 0x1D, Magincia's ruin), places 16-22 are 0x09, places 24-30 are 0x1E, and every moongate stands on 0x04. An AVATAR.EXE with one byte changed throws `/not a known copy/`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** `avatarExe.ts`.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `Ultima IV's tables and names from AVATAR.EXE`.

### Task 8: The saves

**Files:**
- Create: `web/src/u4/state/party.ts`, `web/src/u4/state/objects.ts`, `web/tests/u4/party.test.ts`

**Interfaces:**
- Consumes: `readNpcs`, `writeNpcs` (Task 4).
- Produces, `party.ts`: `type Member = { hp: number; maxHp: number; xp: number; str: number; dex: number; int: number; mp: number; spare: number; weapon: number; armour: number; name: string; sex: string; cls: number; status: string }` (39 bytes, `struct tChara`); `type Party = { raw: Uint8Array; counter: number; moves: number; members: Member[]; food: number; gold: number; karma: number[]; torches: number; gems: number; keys: number; sextants: number; armours: number[]; weapons: number[]; reagents: number[]; mixtures: number[]; items: number; x: number; y: number; stones: number; runes: number; size: number; transport: number; flying: number; trammel: number; felucca: number; hull: number; metLordBritish: number; lastCamp: number; lastFound: number; lastMeditation: number; lastKarmaTalk: number; outX: number; outY: number; facing: number; z: number; location: number }` (offsets from `U4.H struct tParty`, size 0x1F6 = 502); `readParty(data: Uint8Array): Party` (keeps a copy of the 502 bytes as `raw`); `writeParty(p: Party): Uint8Array` (starts from a copy of `p.raw`, or 502 zeros for a new party, and writes every field over it; a name is written followed by a NUL, the rest of its 16 bytes left as `raw` had them, so unchanged saves round-trip exactly).
- Produces, `objects.ts`: `readObjects(data: Uint8Array): Npcs` and `writeObjects(n: Npcs): Uint8Array` for MONSTERS.SAV/OUTMONST.SAV (256 bytes); `readDungeonState(data: Uint8Array): Uint8Array[]` and `writeDungeonState(levels: Uint8Array[]): Uint8Array` for DNGMAP.SAV (512 bytes: 8 levels of 64).

- [ ] **Step 1: Write the failing tests:** PARTY.NEW reads as moves 0, member 0 `Mariah`, HP 200/200, XP 125, Str 9, Dex 12, Int 20, MP 20, weapon 1, armour 1, status `'G'`, food 30099, gold 200, karma eight 50s, at (86,108), size 0, transport 0x1F, location 0. `writeParty(readParty(x))` equals `x` for PARTY.NEW and both copies' PARTY.SAV; likewise MONSTERS.SAV, OUTMONST.SAV, DNGMAP.SAV. A 501-byte party throws `/PARTY/`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** both files.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `Ultima IV's saves: PARTY.SAV, the creatures and the dungeon`.

### Task 9: v1.01's fixes for Steam's v1.00 data

**Files:**
- Create: `web/src/u4/data/patches.ts`, `web/tests/u4/patches.test.ts`

**Interfaces:**
- Produces: `type Patch = { file: string; offset: number; from: number; to: number; why: string }`; `V101: readonly Patch[]` (seven entries: one byte each in COVE, YEW, MINOC, SKARA, LCB `.TLK`, two in SERPENT.ULT); `applyPatches(files: GameFiles, patches?: readonly Patch[]): string[]` (applies each patch whose `from` byte matches, to a copy of that file in `files`; returns the names patched; a byte already `to` is left; a byte that is neither throws `Error('<file> at <offset>: neither v1.00 nor v1.01')`).
- `why` strings from GOG's FIXES.TXT: Charm in Cove asks her question; Water in Lord British's castle asks its question; Alkerion in Minoc asks his question; Shamino in Skara Brae asks his question; the prisoner in Yew's keyword is spelt right; Serpent's Hold's guards' indices.

- [ ] **Step 1: Find the bytes.** `cmp -l gamedata/steam-ultima4/<F> gamedata/ultima4/<F>` for the six files gives offset (1-based, octal values) and the from/to bytes; write them into `V101` as decimal offset (0-based) and hex bytes, with each `why`.
- [ ] **Step 2: Write the failing tests:** after `applyPatches(steamFiles())`, each of the six files equals GOG's byte for byte, and the returned names are those six; `applyPatches(u4Files())` returns `[]` and changes nothing; a TLK with the patched byte set to 0xEE throws `/neither v1.00 nor v1.01/`.
- [ ] **Step 3: Run.** Expected: FAIL.
- [ ] **Step 4: Implement** `patches.ts`.
- [ ] **Step 5: Run.** Expected: PASS.
- [ ] **Step 6: Commit** `Steam's Ultima IV gets GOG's v1.01 fixes: four questions, a keyword and Serpent's Hold's guards`.

### Task 10: The installer knows Ultima IV

**Files:**
- Modify: `web/src/install/gameFiles.ts` (the `REQUIRED`/`EXACT_SIZE`/`unknownFiles`/`identify` section, lines ~22-152)
- Create: `web/src/u4/install/spec.ts`, `web/src/u4/install/known.ts` (generated), `web/tools/install/known4.ts`, `web/tests/u4/install.test.ts`
- Modify: `web/package.json` (`"known4"` script)

**Interfaces:**
- Produces, in `gameFiles.ts`: `interface GameSpec { required: readonly string[]; exactSize: Record<string, number>; known: Record<string, string[]>; keep(path: string, base: string): string | null }` (`keep` names an extra file to store, or null; `base` is the upper-case base name); `ULTIMA5: GameSpec` (today's `REQUIRED`, `EXACT_SIZE`, `KNOWN`, and `keep` = the `.XMI` rule); `identify(candidates: Candidate[], spec: GameSpec = ULTIMA5): Identified` and `unknownFiles(files: GameFiles, spec: GameSpec = ULTIMA5): string[]`. Every existing caller and test keeps working unchanged, since the default is Ultima V's.
- Produces, in `u4/install/spec.ts`: `ULTIMA4: GameSpec`, whose `required` is the 140 data files present in both the GOG and Steam copies with extensions MAP, ULT, TLK, CON, DNG, EGA, EGZ, CGA, PIC, EXE, NEW (a literal sorted list; `ABACUS.EGA` ... `YEW.ULT`); `exactSize` `{ 'AVATAR.EXE': 98208 }`; `known` from `u4/install/known.ts`; `keep`: a file whose path has a folder named `upgrade` (any case) and extension EGA, VGA, PAL or XMI is kept as `UPGRADE/<BASE>`; anything else extra, null.
- `tools/install/known4.ts` writes `u4/install/known.ts` from `gamedata/ultima4` and `gamedata/steam-ultima4`: each required file's fingerprints, both where they differ (the six v1.00/v1.01 files get two). Same output shape and header style as `tools/install/known.ts`.

- [ ] **Step 1: Write the failing tests** in `tests/u4/install.test.ts`: the GOG zip (`readZip`) identifies complete with `ULTIMA4`, nothing changed, and keeps `UPGRADE/SHAPES.VGA`, `UPGRADE/U4VGA.PAL`, `UPGRADE/LARGE.XMI` and `UPGRADE/START.EGA`, while `START.EGA` is the base game's (equal to `u4Files().get('START.EGA')`); the Steam folder's files (as candidates `steam-ultima4/<name>`) identify complete with `changed` empty; GOG's folder with one byte of WORLD.MAP changed reports `changed: ['WORLD.MAP']`; an AVATAR.EXE of 98207 bytes is `wrong`. Ultima V's own `tests/install.test.ts` still passes untouched.
- [ ] **Step 2: Run** `npx vitest run --mode u4 tests/u4/install.test.ts`. Expected: FAIL.
- [ ] **Step 3: Add the seam** to `gameFiles.ts`: `GameSpec`, `ULTIMA5`, and `spec` parameters on `identify` and `unknownFiles`; the body reads `spec.*` where it read the constants, and `spec.keep(c.path, name)` decides extras (a kept name goes into `files` under the returned name; depth rule unchanged for required names). Keep `REQUIRED` exported as today.
- [ ] **Step 4: Run Ultima V's** `npx vitest run tests/install.test.ts`. Expected: PASS, unchanged.
- [ ] **Step 5: Write** `u4/install/spec.ts` and `tools/install/known4.ts`; add `"known4": "node --import ./tools/node-ts.mjs tools/install/known4.ts"`; run `npm run known4`. Expected: `140 files written`.
- [ ] **Step 6: Run** the U4 install tests. Expected: PASS.
- [ ] **Step 7: Commit** `The installer knows Ultima IV's files: GOG's and Steam's, and the Upgrade's beside them`. Note in the commit body that the `GameSpec` seam is a candidate to offer upstream to ultima5.

### Task 11: The foundation's map, and a full check

**Files:**
- Create: `web/src/u4/README.md`
- Modify: `docs/developer-notes.md` ("Where things are" table and "Tests"), `docs/u4-port-analysis.md` (§3 notes any layout the tasks corrected)

- [ ] **Step 1: Write `web/src/u4/README.md`:** one line per module (what it reads, the original routine or struct), and that the app does not use them until the cut-over plan.
- [ ] **Step 2: Developer notes:** add `web/src/u4/` to "Where things are", and `npm run test:u4` / `npm run known4` to "Tests" and "Tools".
- [ ] **Step 3: Full check** in `web/`: `npx tsc --noEmit && npm run lint && npm run format:check && npx vitest run && npm run test:u4 && npm run test:nodata && npm run build`. Expected: all pass; `git status` shows no game file.
- [ ] **Step 4: Commit** `Where Ultima IV's foundation is, and how to test it`.

---

## Roadmap: the plans after this one

Each is its own plan, written when its predecessor is done, from the design's "Order of work". Each starts with a short design proposal to the owner where the spec says one is due.

| Plan | Delivers | Proposal to the owner first |
|---|---|---|
| 2. Cut-over and the world | U4 `Game` on `Party`; title, new game (a dev party until creation exists), saves (`ultima4.` prefix); installer on `ULTIMA4`; rebrand (titles, ids, Steam 3067510, desktop scan, Android id); U5 rules and tests deleted, QoL modules not yet ported parked; the world in PC EGA, both interfaces; foot, horse, ship; moons and moongates; cloth map | Which QoL modules come across at the cut-over and which are parked |
| 3. Towns and talk | ULT towns, NPC movement, talk as word menus, JOIN, humility questions, Lord British | |
| 4. Combat | CON fights, wandering monsters, snap attacks, solo, auto combat, loot and leave, the fight simulator | |
| 5. Shops, items, magic | ten shop kinds, Hawkwind, mixing, 26 spells, Search, Peer, Hole up, the balloon | |
| 6. Virtue | eight karmas, shrines, visions, Avatarhood | The journal's U4 design; Modern karma |
| 7. Dungeons | levels and rooms, the PC line dungeon, dungeon map, orbs, fountains, altars, stones; the Remastered corridor | |
| 8. Remastered | U4-to-art map, baked U5 pieces, new art | |
| 9. Creation and the end | title, gypsy cards, the Abyss, the Codex, the ending | The Abyss as word menus |
| 10. Period looks | CGA, VGA, Apple II, C64 tiles and line dungeons | |
| 11. Sound | music placement and renders, effects, speaker | Whether the Apple's Mockingboard score is a style |
| 12. Walkthrough | pilot plays start to Codex; fix list's final sweep; `docs/fixing-1985.md` | Each fix that changes the game as played |
| 13. Release | desktop, Android, Steam, Flatpak, Pages | Public or private, and when |

Each rules plan (3-9) ends with that system's fix pass: the PC port checked against the Apple II's `documented` source and the `fixed` branch's list for that system.
