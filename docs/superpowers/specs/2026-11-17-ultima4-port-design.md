# Ultima IV on the Ultima V engine: design

2026-11-17. Background and findings: [docs/u4-port-analysis.md](../../u4-port-analysis.md).
That document is the reference for file formats, routine names, module
verdicts and licences; this one says what gets built and in what order.

## Intent

The Ultima V port (synthwave-pixel/ultima5) is a modern engine that plays
the player's own copy of the 1988 game: controller-first, an Enhanced and a
Retro interface, a set of period looks plus the Remastered one, music in
several styles, saves that travel, and builds for the web, desktop, Steam
Deck and Android. Its owner wants the same for Ultima IV (1985).

**Why:** someone who enjoys the Ultima V build should be able to pick up
Ultima IV and find the same game around it: the same menus, controls, panels,
journal, looks, sound and saves. Ultima IV's own world, rules and story sit
inside that. The longer aim is the same as Ultima V's: a "giant mod" fit for
a GOG release, since the player supplies the game.

## Goals

- Ultima IV, complete from character creation to the Codex, playable with a
  d-pad, A and B alone, as Ultima V is.
- Every Ultima V quality-of-life feature that has a meaning in Ultima IV
  (analysis §2), carried over or given its Ultima IV equivalent.
- The Enhanced interface with the Remastered look built from Ultima V's
  art, including Ultima V's dungeon in place of Ultima IV's line drawing.
- The Retro interface as the 1985 PC screen.
- Period looks: PC EGA, PC CGA, the Upgrade's VGA, Apple II (Color, //e,
  //c) and C64, each with its own machine's line-drawn dungeon.
- The 1985 game's bugs fixed, with what was meant settled by the Apple II
  original, the way `docs/fixing-1988.md` settled Ultima V's armour.
- The same platforms and release machinery as Ultima V: web/PWA, Windows,
  macOS, Linux AppImage and Flatpak, Steam (app 3067510), Android.

## Non-goals

- A shared engine package. This repo is a downstream fork (below).
- Ultima V content in Ultima IV: no Underworld, Shadowlords, day/night,
  schedules, skiff, carpet, ammo.
- An X68k look (no Ultima IV release for it) or an SMS look (format unknown;
  may come later).
- New quests, places or story.

## Anti-goals (a failure even if it works)

- A U5 player meeting a different control scheme, menu model or save
  system. Divergence from Ultima V's interface needs a reason in Ultima IV's
  rules.
- Free-typed words in play. Word menus (talk, mantras, virtue names, the
  Abyss's answers) offer only words the party has learnt; outside knowledge
  goes through Cheats' Add word, as in Ultima V.
- Shipping Ultima IV's text or data. The game is read from the player's
  files. (Ultima V-derived art baked into sheets, and the Upgrade's music,
  are fine: see Constraints. So are the Apple II's and C64's tiles, fonts and
  frames as sheets the tools make from the developer's disks, the owner's
  exception of 2026-11-19, `docs/u4-looks-audit.md` §8: only the PC DOS
  files are needed to play.)
- A fork that drifts so far that pulling Ultima V's improvements becomes a
  rewrite each time.

## Constraints

- **The player's Ultima IV files are the gate.** Nothing plays without a
  copy the installer accepts (GOG v1.01 and Steam's copy, fingerprinted).
  Text (talk, shops, Lord British, Hawkwind, mantras, the Abyss, the gypsy)
  is read at run time from the player's TLK files, AVATAR.EXE and TITLE.EXE.
- **Small text fixes may ship** (owner, 2026-11-17): a corrected keyword,
  a missing or misspelt line, carried as data patches applied to the
  player's text as it is read, each listed in `docs/fixing-1985.md`. Not
  whole files or conversations.
- **Both copies play the same.** Steam's copy has v1.00 data (five TLKs and
  SERPENT.ULT); GOG's has v1.01. The port applies v1.01's six fixes itself
  (`FIXES.TXT`), so Steam players get them. AVATAR.EXE and TITLE.EXE match,
  so one set of offsets serves both.
- **Art may be baked.** Ultima V-derived art (Remastered actors and
  furniture from TILES.16, the Enhanced corridor from DNG1-3/ITEMS/MON0-7)
  ships in this repo's own sheets: a U4 player need not own U5.
- **Licences of the references** (analysis §9): u4-decompiled and the
  Apple II disassembly are for learning, with tables written as facts; no
  code or assets from xu4 (GPL-3), u4remastered's art, u4decode (GPL-2), or
  u4talk's dialogue JSON. jtauber's MIT code may be used with credit. The
  Upgrade's music is bundled and credited as Ultima V's is; MIDPAK drivers
  are not.
- **Controller-first** (as Ultima V): every prompt is a menu; pad-only tests
  cover each new prompt.
- **Before committing:** in `web/`, `npx tsc --noEmit`, `npm run lint`,
  `npm run format:check`, `npx vitest run`.

## Approaches considered

**How the code relates to Ultima V.**

1. *Downstream fork* (chosen). Changes are made in ultima5 first and pulled
   here, as with ultima3. This repo shares ultima5's history (remote
   `ultima5`), so `git merge ultima5/main` carries most changes; the rest are
   ported by hand.
2. *Plain fork, no upstream.* Fastest start; every later Ultima V
   improvement ported by hand, forever. Rejected: the owner wants
   improvements to flow from U5.
3. *Shared engine package first.* Cleanest long-term, but it refactors a
   released game before U4 proves what is generic. Rejected for now.

**Where the rules come from.**

1. *The PC version, then fixes* (chosen). Port from u4-decompiled, which
   matches the player's files; then audit against the Apple II disassembly
   (`u4remasteredA2`, branch `documented`) for intent, and work through the
   `fixed` branch's list (which carries MagerValp's C64 fixes). Ultima V's
   experience: the PC code had surprising bugs the Apple did not.
2. *The Apple II as the base.* Closer to the original intent, but its data
   and text differ from the player's PC files. Rejected.

**Dungeon art.** The dungeon follows the look, as in Ultima V
(`portDungeon()` in `ui/skins.ts`): Remastered draws Ultima V's corridor in
the port's stone; every period look draws its own machine's Ultima IV line
dungeon.

## Design

### Merge discipline (the downstream fork)

What keeps `git merge ultima5/main` cheap:

- **U5-only files are deleted**, not emptied (a modify/delete conflict is a
  one-word resolution).
- **Ultima IV's rules go in new files** (`web/src/game/` names are free to
  reuse once the U5 file is deleted, but a U4 rewrite of a U5 file that
  upstream keeps changing should be a new name). Proposed: rules modules
  that are wholly U4 (talk, shops, combat, magic, dungeon, virtue, shrine,
  moongate, balloon, endgame, creation) are new files.
- **Shared files change behind seams.** Where the QoL layer reads U5
  specifics, introduce a small seam (a table, an interface, a tile-name map)
  that U4 fills, and offer the seam upstream to ultima5 when it is
  harmless there, so the two copies converge rather than drift.
- **Branding in one place** where possible (title, ids, storage-key prefix,
  Steam app id), so upstream changes to the same files merge cleanly.
- After each merge from ultima5: the full check list above, and a note in
  the merge commit of what was hand-ported.

### Game state

U5's state is SAVED.GAM's byte block (`g.s.*`). U4's is PARTY.SAV (502
bytes) plus MONSTERS.SAV/OUTMONST.SAV (256 each) and DNGMAP.SAV (512).
The port keeps a U4 state with PARTY.SAV's fields as its core and the
port's own additions beside it (as U5 keeps its own extras beside
SAVED.GAM): learnt words, the journal, settings per character, the
seen-map, cooldown bookkeeping. Saves use Ultima V's save system unchanged
(8 per character, several characters, export/import, verified writes);
the storage-key prefix becomes `ultima4.` so the two games never collide on
a shared origin.

### Data layer

New readers in `web/src/data/` (formats in analysis §3): WORLD.MAP, ULT,
TLK, CON (and SHRINE.CON's bare map), DNG (and ABYSS's 64 rooms),
SHAPES.EGA/CGA/VGA, CHARSET, RLE pictures (4bpp and the Upgrade's 8bpp),
TITLE.EXE's hashed-dictionary LZW, and the text and tables at fingerprinted
offsets in AVATAR.EXE and TITLE.EXE. Numeric tables (monster stats,
weapons, armour, spell costs, moongates, prices) are written into the port
as facts from the decompile, cross-checked against the player's
AVATAR.EXE in tests.

### Tiles and art

- U4 has 256 tiles; U5 has 512. A **U4-to-art map** names each U4 tile and
  points it at its Standard/Remastered art (most U4 terrain, buildings and
  creatures have a U5 counterpart; ultima3's figure atlases in
  `web/art/standard/u3/` cover others). New art where none fits (the
  balloon, some creatures, U4-only furniture), drawn in `web/tools/art/` in
  the existing style.
- The U5-derived Remastered pieces are baked into a U4 sheet by a tool that
  reads the developer's U5 copy (`gamedata/ultima5/`), so the build needs
  no U5 files at run time.
- **Animation:** U4 creatures are 2- or 4-frame; the art map carries frames.

### Looks

| Look | Tiles | Dungeon |
|---|---|---|
| Remastered (Enhanced only) | U4-to-art map onto Standard/Remastered art, U5-derived pieces baked | U5's corridor in the port's stone, baked |
| PC EGA | player's SHAPES.EGA | PC line dungeon, EGA colours |
| PC CGA | player's SHAPES.CGA | PC line dungeon, CGA colours |
| Upgrade VGA (new) | player's `upgrade/shapes.vga` + `u4vga.pal` | PC line dungeon, VGA |
| Apple Color, //e, //c | read off the Apple Program/Britannia disks by a tool, shipped as sheets (as U5's are) | Apple line dungeon |
| C64 | read off the C64 disk by a tool (tiles at 0x16700), shipped as sheets | C64 line dungeon |

(Settled in `docs/u4-looks-audit.md` §8: the sheets ship; the pictures are
the EGA's in every look, and Retro's frame and lettering 1985's PC ones
recoloured per machine, for now.)

Each period look's frame, ink and colours follow U5's machine skins
(`skins.ts`). The line dungeon is one renderer with per-machine ink and
palette; its things (ladders, chests, fountains, orbs, fields, altars) and
creatures are drawn from the look's tiles, as each machine did.

### Interfaces

- **Enhanced**: Ultima V's, unchanged in layout. The party panel and Z-stats
  widen to 8 members (the hardcoded 6s in `frame.ts`, `zstats.ts`).
  Readouts U4 needs and U5 lacks: the two moons' phases, the wind
  (sailing, balloon), the eight virtues where U5 showed karma.
- **Retro**: the 1985 PC screen (map, 8-member list, wind and moons line,
  message scroll), drawn by the framebuffer as U5's Retro draws 1988's.

### Rules

Ported routine by routine from u4-decompiled, each function's comment
naming its routine (`C_7FFD` and so on), as U5 names u5d's. Systems (analysis
§4): movement and transport (foot, horse, ship, balloon), moons and
moongates (tied to turns, not the animation timer), wandering monsters,
towns and NPC movement, talk (fixed fields, JOIN, GIVE, the humility
questions), shops (ten kinds, Hawkwind, Lord British and levels), combat on
CON maps and dungeon rooms, magic and mixing (26 spells), items and Search,
Peer, Hole up, the eight karmas and Avatarhood, shrines and visions, the
dungeons (orbs, fountains, traps, altars, stones), the endgame (the Abyss,
the Codex), character creation (the gypsy), and the ending.

**Fix passes, per system** (my call): each system is ported from the PC,
then audited against the Apple II's `documented` source and the `fixed`
branch's list for that system before it is called done, so each system is
settled once. A final sweep checks every item on the list was decided.
Each fix is recorded as U5 records its 1988 fixes (`docs/fixing-1988.md`
for U4: `docs/fixing-1985.md`), and where U5 offers a fix as a choice
(Thine Adventure's rules table), U4 follows the same pattern.

**What the modes mean** (my call, from U5's precedent in `settings.ts`
Rules): Classic is "1985's game as the Apple II has it": where the PC and
the Apple differ in design, Classic takes the Apple's. Story and Modern ease
it, as in U5. A bug (a fault neither version meant) is fixed in every mode;
a difference of design is a rules-table row. Each fix that changes how the
game plays as players have known it for forty years (U5's armour was one)
is brought to the owner before it lands.

### Sound

- Music: the Upgrade's `LARGE.XMI` (9 sequences; the XMI player gains
  multi-sequence support), placed by U4's places (world, towns, castles,
  shrines, shops, dungeons, combat, fanfare, Rule Britannia), rendered in
  Ultima V's soundtrack styles through the existing pipeline. The Apple
  II's Mockingboard score is a candidate extra style.
- Effects: Ultima V's sfx suites, remapped to U4's events; the PC speaker
  sounds from AVATAR.EXE's routines (a new `speaker.ts`).

### Learning words

U5's rule carries over unchanged (`game/words.ts`): a word is learnt by
being said or read where the party could hear or see it, and only words the
game answers to are kept, matched against the files' stubs as the original
matches typed words. For U4 the words the game answers to are every TLK's
two keywords, the standard topics, the virtues, mantras, Word of Passage,
and the Abyss's answers; replies are scanned for them as they are shown.

### Quality-of-life mapping

Analysis §2 lists each feature as direct, U4-equivalent or U5-only. The
U4 equivalents that need design work of their own are each brought to the
owner as a short proposal when their step is reached: the journal (virtues, stones, runes, the three-part key, the
Word of Passage, places and clues), Thine Adventure's rules table, Modern
karma (U4 has eight virtues natively), conversation as word menus with U4's
fixed topics, and the shrine and Abyss flows as menus.

### Testing

- Data tests against `gamedata/ultima4/` (as U5's against
  `gamedata/ultima5/`); the 64 no-data tests carry over.
- Pad-only tests for every new prompt (`tests/padplay.test.ts`).
- The pilot bot plays start to Codex in a walkthrough's order, using only
  the controller's keys, as U5's pilot played its walkthrough: its route the
  port's own facts read from the player's files, the guides private reading
  aids, nothing of them in the repository (the owner's decision 4,
  `docs/u4-walkthrough-audit.md` section 11; `web/tools/pilot/u4/README.md`).
- The fight simulator adapted to U4's combat.
- CI's game files from the private `synthwave-pixel/ultima4-gamedata`
  (created 2026-11-17: `ultima4/` GOG with `upgrade/`, the GOG zip, and
  `steam-ultima4/`). The workflows fetch it as U5's do; the repo needs a
  `GAMEDATA_TOKEN` secret, a read-only token the owner makes.

## Order of work

Each step ends playable or testable; the order puts the most-shared
machinery first so later steps reuse it.

1. **Groundwork: the U4 foundation, built alongside.** Ultima IV's readers
   (maps, talk, pictures, tiles, the executables' tables and text), its save
   formats, the v1.01 patches for Steam's v1.00 data, the installer's U4 file
   list and fingerprints, and the U4 data tests in CI. All new files under
   `web/src/u4/`; the app still runs Ultima V meanwhile. (Found while
   planning: half the non-rule modules, the title menu and the saves import
   U5's rules and `Game`/`Save` directly, so cutting U5 away cannot come
   before there is a U4 game to boot.)
2. **The cut-over and the world.** A U4 `Game` on PARTY.SAV's state, the
   title, new game and saves on it; the installer switched to U4; the
   rebrand (titles, ids, `ultima4.` storage prefix, Steam 3067510, the
   desktop scan); U5's rules and their tests deleted, the QoL modules not
   yet ported parked. Then WORLD.MAP and SHAPES.EGA in the PC EGA look in
   both interfaces, foot, horse and ship, the moons and moongates, the cloth
   map, a dev start on the world.
3. **Towns and talk.** ULT maps, NPC movement, talk as word menus, JOIN,
   the humility questions; Lord British (levels, healing).
4. **Combat.** CON maps, wandering monsters, the U5 combat QoL (snap
   attacks, solo, auto combat, loot and leave), the fight simulator.
5. **Shops, items, magic.** The ten shop kinds, Hawkwind, mixing and the 26
   spells, Search, Peer, Hole up, the balloon.
6. **Virtue.** The eight karmas, shrines and visions, Avatarhood; the
   journal's U4 design.
7. **Dungeons.** DNG levels and rooms, the PC line dungeon, the dungeon
   map, orbs, fountains, altars, stones; then the Remastered corridor.
8. **The Remastered look.** The U4-to-art map, baked U5 pieces, new art.
9. **Creation and the end.** The title, the gypsy (as on-screen cards), the
   Abyss, the Codex, the ending.
10. **Period looks.** CGA, the Upgrade's VGA, Apple II, C64: tiles and line
    dungeons.
11. **Sound.** Music placement and renders, effects, speaker sounds.
12. **The walkthrough.** The pilot plays start to Codex; the fix list's
    final sweep; `docs/fixing-1985.md`.
13. **Release.** Desktop, Android (new app id), Steam (app 3067510 and
    its Mac launch, Cloud on `*.SAV`), Flatpak, Pages.

## Left to the builder

- Module names and file layout within the merge discipline above.
- Exact seams in shared files, and which go upstream to ultima5.
- The exact Retro screen, measured from the 1985 game.
- Tool design for the Apple II and C64 extractors.
- The order inside each step.
