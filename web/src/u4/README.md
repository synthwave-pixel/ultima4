# web/src/u4: Ultima IV's foundation

Readers and formats for MS-DOS Ultima IV, built beside the Ultima V engine (the design's step 1,
`docs/superpowers/specs/2026-11-17-ultima4-port-design.md`). **The app does not use them yet**: the cut-over plan
(step 2) puts a U4 game on them. Tested by `npm run test:u4` (`web/tests/u4/`) against `gamedata/ultima4` and
`gamedata/steam-ultima4`.

| Module               | Reads                                                                         | From the original                                    |
| -------------------- | ----------------------------------------------------------------------------- | ---------------------------------------------------- |
| `data/rle.ts`        | AVATAR.EXE's pictures, the Upgrade's 256-colour ones                          | `Gra_16` (0x02 count value)                          |
| `data/lzw.ts`        | TITLE.EXE's pictures, SHAPES.EGZ                                              | `C_22D5`, `C_2290`, `C_21E5` (SRC-TITLE/INFLATE.ASM) |
| `data/shapes.ts`     | SHAPES and CHARSET: EGA, CGA (interlaced rows), the Upgrade's VGA and palette | `U4_INIT.C`                                          |
| `data/pictures.ts`   | the 320x200 pictures, EGA and the Upgrade's VGA (CGA's .PIC: step 10)         |                                                      |
| `data/maps.ts`       | WORLD.MAP (chunks across, then down), .ULT towns and their people             | `C_2399`, `C_26B6`, `struct tNPC`                    |
| `data/talk.ts`       | .TLK conversations                                                            | `C_A4B4`                                             |
| `data/combatMaps.ts` | .CON battlefields, SHRINE.CON                                                 | `struct tCombat`, `C_E72C`                           |
| `data/dungeons.ts`   | .DNG levels and rooms (the Abyss's 64)                                        | `C_7FFD`                                             |
| `data/avatarExe.ts`  | AVATAR.EXE's names and tables, only from the known copy                       |                                                      |
| `data/patches.ts`    | v1.01's fixes for Steam's v1.00 data (seven bytes)                            | GOG's `FIXES.TXT`                                    |
| `state/party.ts`     | PARTY.SAV and PARTY.NEW                                                       | `struct tParty`, `struct tChara`                     |
| `state/objects.ts`   | MONSTERS.SAV, OUTMONST.SAV, DNGMAP.SAV                                        |                                                      |
| `install/spec.ts`    | the installer's Ultima IV: 140 files, the Upgrade's kept as `UPGRADE/<NAME>`  |                                                      |
| `install/known.ts`   | the known copies' fingerprints (written by `npm run known4`)                  |                                                      |
