# Ultima IV on the Ultima V engine: analysis

Written 2026-11-17, at the start of the port. It covers what the Ultima V
engine (synthwave-pixel/ultima5, merged here at `f0766f2`) carries over,
what Ultima IV's files and rules are, and where the work and risk are.

## Setup as it stands

| Path | What |
|---|---|
| repo | `synthwave-pixel/ultima4` (private), with `synthwave-pixel/ultima5`'s `main` merged in locally (remote `ultima5`). Not pushed. |
| `gamedata/ultima4/` | The GOG DOS game (v1.01), 162 files; `upgrade/` is the Ultima IV Upgrade 1.3 applied (VGA tiles, `LARGE.XMI` music). Ignored. |
| `gamedata/other/` | The two C64 `.d64` disks, the SMS ROMs, the raw Upgrade zip (`u4upgrad/`), `u4decode/` (C LZW source). Ignored. |
| `gamedata/other/apple2/` | The Apple II 4am crack, four sides (Program, Towne, Britannia, Underworld). Ignored. |
| `reference/` | `u4-decompiled` (ergonomy_joe), `u4remasteredA2` (Sean Gugler's Apple II disassembly; branches `documented` = the 1985 binary, `fixed` = ~60 fixes), `xu4`, `jtauber-ultima4`, `u4talk`, `u4remastered`, `UltimaTileEditor`. Ignored. |
| Steam | Ultima IV is app 3067510, depot 3067511 (49 MB, Windows, DOSBox, `*.SAV` in Steam Cloud). The U5 trick (`desktop/steamSetup.cjs`: write `appmanifest_<id>.acf` with Steam closed) fetches it on a Mac. |
| `gamedata/steam-ultima4/` | Steam's copy (build 25400345), downloaded 2026-11-17. AVATAR.EXE, TITLE.EXE and 140 files are byte-identical to GOG's, but its data is **v1.00**: COVE/YEW/MINOC/SKARA/LCB.TLK and SERPENT.ULT lack GOG's v1.01 fixes (`FIXES.TXT`: four questions that never fire, Yew's prisoner's misspelt keyword, Serpent's Hold's guard indices). The port applies those six fixes itself so Steam players get them. `Extras/` has the manual, map, cluebook, spellbook, reference card and History PDFs. |
| Walkthroughs | GameFAQs' Apple II FAQs, for the pilot bot's playthrough tests, as U5's used its GameFAQs walkthrough. |

`u4-decompiled` plays the part u5d played for Ultima V: the rules get ported
routine by routine from it, comments naming the routine (`C_7FFD` etc.).

## Decisions so far (2026-11-17)

- **A U5 player finds the same game.** Same interfaces, controls, menus and
  Remastered look; U5's dungeon art in place of U4's line drawing.
- **The dungeon follows the look**, as U5's `portDungeon()`: Remastered
  draws U5's corridor; every period look its own machine's U4 line dungeon.
- **The look is baked in.** U5-derived art (Remastered's actors and
  furniture, the Enhanced corridor, the creatures) ships in U4's own sheets.
  The player's U4 files are still the gate: nothing plays without them.
- **Rules: the PC version first, then two fix passes.** Port from
  u4-decompiled (it matches the player's files). Then audit it against the
  Apple II disassembly (`u4remasteredA2`, branch `documented`) for what was
  meant, as U5's armour bug was settled by the Apple II (`fixing-1988.md`),
  and work through the `fixed` branch's list (and MagerValp's C64 fixes it
  carries).
- **Downstream of ultima5**, as below.

## How this repo relates to ultima5

A downstream fork, as ultima3 is: changes are made in ultima5 and pulled
in here. Unlike ultima3, this repo shares ultima5's history (remote
`ultima5`), so `git merge ultima5/main` can carry most of them. To keep
those merges cheap: U5-only files are deleted, not emptied; U4's rules go in
new files rather than being written over U5's; shared files are edited as
little as possible, behind small seams (game data tables, tile maps,
branding) that U4 fills.

## 1. The engine, module by module

`web/src` is 66,430 lines.

| Verdict | Share | Lines | What |
|---|---|---|---|
| Reuse as-is | ~15% | ~11k | Platform (io, settings, characters, keyStore, transfer, cloud, Steam, macSync, konami, rng), generic ui (gamepad, touch, glide, overlays, text, crash, updates, scanlines), `install/` (with U4's file lists), most of `audio/`. `desktop/` and `mobile/` with rebranding. |
| Adapt | ~45% | ~29k | The QoL layer in `game/` (menu, input, storage, words, targets, bumpAct, autocombat, solo, loot, cards, magicPanel, dungeonMap, journal, cheats, frame, rest...) and the drawing in `ui/` (framebuffer, screen, standardArt, skins, mapView, shore/woods/ranges/soils). Generic in shape, but reading U5 save fields, tile numbers and DATA.OVL strings. |
| Rewrite | ~40% | ~26k | `data/` (all but `files.ts`) and the rules in `game/` (combat, magic, shops, dungeon, intro, talk, outdoors, zstats, story, town, items, npc, save, shrine, time, moongate...). `ui/originals.ts`. |

How it's coupled:

- **ui/game boundary is clean.** `game/io.ts` defines `Platform`, `Draw`,
  `Effects`, `Sound`; ui imports little else from game.
- **No data layer.** The rules read ~478 DATA.OVL strings/tables by u5d
  address (shops 77, story 51, dungeon 34, combat 33, magic 29).
- **All state is SAVED.GAM's byte block** (`save.ts`, `g.s.*` everywhere).
  U4's PARTY.SAV needs a new model, and that ripples into the adapt layer.
- **Tile numbers are U5's 512** (actor = 256 + n), ~100 places in 13 files.
  The Standard art manifest and recolour tables are keyed to them.
- **What happens to match:** the world is 256x256 in both, the view 11x11,
  combat 11x11, dungeons 8 levels of 8x8, 8 reagents, gypsy creation.
- **Hardcoded 6-member party** in the panels (`frame.ts:738`, `zstats.ts`); U4 has 8.
- **U5-only, to remove:** day/night and schedules (`time.ts`, `npc.ts`), the
  Underworld (27 files), Shadowlords, sandalwood box, passwords, skiff,
  carpet, harpsichord, ammo, Lord British's rescue.

## 2. The quality-of-life features, for U4

D = carries over directly; E = needs a U4 equivalent; X = U5-only.

- D: Installer (scan, drop, zip, fingerprints). U4 is free on GOG, which helps the "no copy yet?" path.
- D: Two interfaces, Enhanced and Retro; Retro must become the 1985 screen (8-member list, wind, moons).
- D: Controller/touch play (d-pad + A + B), context menu, bump-to-act, folded log, Max input.
- D/E: Combat by walking into foes, Snap attacks, Loot and Leave, Solo, Auto combat, Switch Weapon (no ammo in U4).
- D: Dialled rations/reagents, wares weighed, the cleverest member trading.
- D: Party panel (state colours, HP, turn marker, XP), widened to 8 rows.
- D: Saving: autosave, 8 saves per character, export/import, verified writes, earlier saves.
- D: Gameplay/Appearance/Settings menus, fonts, scanlines, smooth motion, battery saver.
- D: Steam, Flatpak updates, macOS sync, crash box, updates.
- D: Name, Lady/Sir, custom Avatar and companions' looks (8 companions).
- E: Gypsy questions on screen (U4's tarot creation: TITLE.EXE).
- E: Conversation as a menu of heard words: NAME/JOB/HEALTH/LOOK + two keywords + one yes/no question, JOIN, GIVE. Mantras, Hawkwind, the Abyss questions as word menus (no free typing: only words learnt).
- E: Magic at a glance and the mixing spinner (26 lettered spells, 8 reagents).
- E: Dungeon map (8x8x8 fits) and "the menu names what's ahead"; corridor art is new (U4 draws walls as lines).
- E: Journal: the eight virtues, stones, runes, bell/book/candle, three-part key, Word of Passage, places and clues, hints.
- E: Thine Adventure rules table: rows redone for U4; Modern karma redesigned around U4's eight virtues.
- E: Cloth map (WORLD.MAP; no Underworld).
- E: Lord British's aid on death (U4 resurrects at Castle Britannia natively).
- E: Help, Tips, Cheats, dev cheats: machinery reused, text rewritten.
- E: Sound: the mixer, sfx suites, the soundtrack styles; U4's speaker sounds from AVATAR.EXE.
- X: Fixes to 1988's bugs (U4 needs its own audit; the RNG fix carries).
- X: Thrud's sword, harpsichord, Wait-hours, ammo cap, Shadowlord-town tone.

## 3. Ultima IV's files

Little-endian throughout. Loader: `Load`/`Save` in `U4_FILE.C` (whole file, exact size).

| File | Size | Layout | Read by |
|---|---|---|---|
| WORLD.MAP | 65536 | 256x256, 64 chunks of 32x32, chunks row-major: (cy*8+cx)*1024. (xu4's doc is wrong on chunk order.) | `C_2399`, `C_26B6` (`U4_MAP.C`) |
| *.ULT | 1280 | 32x32 map, then a 256-byte NPC table (tNPC: tile, x, y, current tile at 0x460, prev x/y, movement 0x4C0, TLK index 0x4E0). LCB has two floors. | `D_0824` (`U4_MAIN2.C`) |
| *.TLK | 4608 | 16 records of 0x120: question trigger, humility flag, turn-away chance, then 12 NUL strings (name, pronoun, look, job, health, answer 1, answer 2, question, yes, no, keyword 1, keyword 2). Keywords match on 4 letters. | `C_A4B4` (`U4_TALK.C`) |
| *.CON | 192 | 16 foe X/Y, 8 party X/Y, 16 junk, 11x11 map at 0x40. SHRINE.CON is a bare 11x11 map. | `C_7D50` (`U4_COMBC.C`) |
| *.DNG | 4608 (ABYSS 16896) | 8 levels of 8x8 (high nibble = type: corridor, ladders, chest, holes, orb, trap, fountain, field, altar, door, room, secret door, wall), then 16 rooms of 256 bytes (triggers, 16 foes, party entry by direction, 11x11 map). Abyss has 64 rooms. | `C_7FFD` |
| SHAPES.EGA | 32768 | 256 tiles 16x16, linear 4bpp (high nibble left). SHAPES.CGA 2bpp. | `U4_INIT.C` |
| CHARSET.EGA | 8192 | 128 glyphs 8x8 4bpp used. | |
| AVATAR.EXE pictures | | 320x200, RLE (0x02 count value). | `Gra_16` |
| TITLE.EXE pictures | | 320x200, LZW: fixed 12-bit codes, hashed dictionary (probe 0x1FD), reset at 0xCCC. Not U5's LZW. | `Gra_inflate` (`SRC-TITLE/INFLATE.ASM`) |
| PARTY.SAV | 502 | counter, moves, 8 x 39-byte members, food, gold, 8 karma, torches/gems/keys/sextants, armour[8], weapons[16], reagents[8], mixtures[26], items, x/y, stones, runes, party size, transport, balloon, moons, hull, cooldowns, dungeon x/y/z/facing, location. | `U4.H` |
| MONSTERS.SAV / OUTMONST.SAV | 256 | tNPC table; outdoors 0-7 monsters, 8-31 objects. | |
| DNGMAP.SAV | 512 | the live dungeon level set. | |

**Corrected while building the readers (2026-11-17):**

- SHAPES.CGA and CHARSET.CGA store each tile's rows interlaced, the even rows and then the odd, as the CGA's screen
  memory is laid out (checked by rendering, and against the EGA letters).
- The CGA pictures (.PIC) are not packed as the EGA ones: the LZW ones inflate to 16391 bytes and the others are not
  0x02 RLE. Left for the CGA look.
- The Upgrade leaves TITLE.EXE's 13 LZW pictures byte-identical; only AVATAR.EXE's are 256-colour.
- Steam's v1.00 data differs from v1.01 by seven bytes: four question triggers (Charm, Water, Alkerion, Shamino), the
  Yew beggar's keyword (SINE to SINN), and two of Serpent's Hold's conversation numbers.
- AVATAR.EXE's fingerprint (GOG's and Steam's): `98208:c8ff0061`.

**Tables and text in AVATAR.EXE only:** moongates and place coordinates,
monster names/HP/groups, weapons and armour, spell costs and reagents, every
shop's wares, prices and lines, Hawkwind, Lord British, mantras and visions,
the Abyss and Codex questions, Search locations, the string tables.
TITLE.EXE holds the gypsy's 28 questions and the intro. The plan is the U5
one: numbers written as facts from the decompile, text read at run time from
the player's fingerprinted AVATAR.EXE/TITLE.EXE, nothing of the game shipped.

## 4. The rules, against U5's

**Same shape as U5:** party up to 8 (U5 6), 11x11 combat, 8x8x8 dungeons
with rooms, reagent mixing, gypsy creation, moongates.

**Different:**

- No clock, no day/night, no schedules. Town NPCs only fixed / wander / follow / attack. Light matters only in dungeons.
- Talk is fixed fields, not U5's scripts. Join rules: the companion is TLK 1 in a virtue town not the Avatar's own, karma there ≥40, Avatar's max HP > 100 x (party + 1).
- Levels only from Lord British.

**No U5 analog:**

- Eight karma values and partial Avatarhood ("Thou hast lost an Eighth"), increases throttled by cooldowns.
- Shrines: rune, virtue name, 0-3 cycles of meditation, the mantra; visions.
- Moongates by Trammel/Felucca phase; both at new moon go to Spirituality. Phases ran on the animation timer in 1985: tie them to turns.
- The balloon (Klimb/Descend, drifts with the wind), bridge trolls, whirlpools and twisters, Hawkwind, Peer with a gem.
- Dungeon orbs, fountains, altar rooms and stones, the three-part key.
- The Abyss: bell, book, candle, the skull, a stone at each altar, the Word of Passage, eight virtue and three principle questions, "infinity".
- Mandrake and nightshade only when both moons are new.

**1985 bugs found so far:** wrong HP for townspeople and party-class foes
(`C_7C25`), every slot filled in dungeon rooms (`C_7FFD`), flaming oil at
range 0, a precedence bug in `C_8228`, ship hull repairing on reload, and
the dialogue bugs `u4talk` lists.

## 5. Art and looks

| Look | Source | Status |
|---|---|---|
| Enhanced Standard / Remastered | Drawn in code (`web/tools/art/`), recoloured at run time | Keyed to U5's 512 tiles; needs a U4 index map (most U4 tiles have U5 or ultima3 counterparts; the balloon and 4-frame monsters are new). The ultima3 port's atlases (`web/art/standard/u3/`) fit U4's figures well. |
| PC EGA | Player's SHAPES.EGA | Reader new, simple. |
| PC CGA | Player's SHAPES.CGA | Read at run time; no shipped sheet needed. |
| Upgrade VGA | Player's `upgrade/shapes.vga` + `u4vga.pal` | New look U5 didn't have. |
| C64 | `.d64` disk 1: tiles at 0x16700, 1bpp hires (verified); colours probably at 0x12F00 | Extractor to write. |
| Apple II | The 4am crack in `gamedata/other/apple2/` (Program, Towne, Britannia, Underworld) | Extractor to write. |
| SMS | ROMs here, graphics format unknown | Investigate. |
| X68k | No known U4 release | Probably drop. |

**Dungeons:** U4's own dungeon is drawn as vector lines. The direction is
to use U5's dungeon art instead, so a U5 player finds the same game.

**The catch: much of U5's Enhanced art is the player's U5 files.**
Remastered's actors and furniture (`ui/originals.ts`) are lifted at run time
from U5's TILES.16, and the Enhanced corridor (`ui/standardPictures.ts`)
is U5's DNG1-3/ITEMS/MON0-7 recoloured. A U4 player may not own U5 (Steam
sells them separately). So the U5-derived pieces get baked into U4's own
shipped sheets, as ultima3 ships its Ultima V look. The Standard tiles drawn
in code (`web/tools/art/`) carry over as they are.

## 6. Audio

- Reusable: XMI player (needs multi-sequence support: `LARGE.XMI` holds 9),
  remaster, chip, the render pipeline, sfx tools, mixer.
- New: `speaker.ts` from AVATAR.EXE's routines, the sfx key map, where music
  plays (towns, shrines, shops, castles, dungeons, combat, the world,
  fanfare, Rule Britannia), and a full re-render of every soundtrack style.

## 7. Tests and tools

- 228 of 292 test files read `gamedata/ultima5`: rewritten as the rules
  arrive. The 64 no-data tests carry over.
- The pilot bot, the talk audit and the showcase saves are rewrites; the
  fight simulator adapts; `npm run known` carries over.

## 8. Branding

`ultima5` 423 lines/91 files, `Ultima V` 489/109, `u5` 330/106,
`com.synthwavepixel.ultima5` 41/17 (incl. the Android Java package), the
Steam app id 69 times, localStorage keys `ultima5.*` (must change, or saves
collide on a shared origin), the workflows, `desktop/scan.cjs`'s folder
match, the key art.

## 9. Licences of the references

| Repo | Licence | Use |
|---|---|---|
| u4-decompiled | none; derived from Origin's code | learn; write tables as facts |
| xu4 | GPL-3 | learn; copy no code, configs or assets |
| jtauber-ultima4 | MIT | reusable with credit |
| u4talk | Apache-2 tools; dialogue JSON © Origin | don't ship the JSON |
| u4remastered | Apache-2 code; art unlicensed | learn; no art |
| UltimaTileEditor | none | learn |
| u4decode | GPL-2 | reimplement LZW from the description |
| Upgrade | freeware, no restrictions; MIDPAK commercial | music on the U5 Upgrade's footing; no drivers |

## 10. Risks

1. Losing the test net until U4's data tests are rebuilt.
2. The save model: PARTY.SAV replaces SAVED.GAM under every module.
3. The art keyed to U5's tile numbers, and new dungeon art for every look.
4. The Retro screen rebuilt for 1985's layout.
5. Designs to rethink: rules table, Modern karma, journal.
6. The music: a different tune set, hand-tuned arrangements, a full render.
7. Text inside AVATAR.EXE at version-specific offsets: fingerprint the exe.
