# Ultima IV's sound: an audit for plan 11

2026-11-19. For the owner and the writer of plan 11 ("Sound. Music placement and renders, effects, speaker sounds",
`docs/superpowers/specs/2026-11-17-ultima4-port-design.md`, order of work step 11; "Approaches considered → Sound",
"Anti-goals", "Constraints": the Upgrade's music "bundled and credited as Ultima V's is; MIDPAK drivers are not").
What each version played and where, what the port may ship and how, what Ultima V's sound system already gives, every
event that made a sound in 1985 and what the port plays for it now, what is missing, a split, and the owner's
decisions. Rows already settled in earlier audits are cited, not re-opened.

**How places are cited.**
- PC: `reference/u4-decompiled/` (`SRC/U4_SOUND.ASM` is AVATAR.EXE's speaker code; `SRC-TITLE/` is TITLE.EXE's).
  The DOS game is the 1987 port of 1985's game (the decompile's header); "1985" below means the game, as in
  `docs/fixing-1985.md`.
- The Upgrade: its files in `gamedata/ultima4/upgrade/` (GOG, applied) and `gamedata/other/u4upgrad/` (the raw zip,
  the same `LARGE.XMI`). Offsets are file offsets, read here with throwaway scripts (nothing written to the repo).
- Apple II: u4remasteredA2's `documented` branch (`git -C reference/u4remasteredA2 show origin/documented:<path>`),
  `src/patchedgame/program/ULT4.s`, `BOOT.s`, `NEWGAME.s`, `SEL.s`, `SUBS.s`; `britannia/SHRN.s`, `LORD.s`;
  `underworld/END.s`; `src/include/music.i`, `sound.i`. The disks: `gamedata/other/apple2/` (the 4am crack, four sides).
- C64: `reference/u4remastered/` (MagerValp's remaster: its code is changed from 1985's, `Changelog.txt`),
  `files/filemap.txt` for where each file lies on the sides; the disks `gamedata/other/*.d64` (Program and Britannia).
- Port: `web/src/...:line` as of `c1b257a`. **[shared]** marks a change to a file Ultima V also has (ultima5 first, as
  a PR); **[new, shared folder]** a new Ultima IV-only file in a shared folder.

## 0. In short

- **The DOS game has thirteen speaker sounds and no music.** AVATAR.EXE's `sound(n, x)` (U4_SOUND.ASM) picks one of
  thirteen routines; each toggles the speaker in a loop timed by `speed_info`, a count the game takes at start-up, so
  each sound has the same pitch on any machine. **The numbers are the Apple II's** (`src/include/sound.i`: footstep,
  blocked, what, cannon, player attack, foe attack, damage, firewalk, alert, spell effect, cast, drown, twister), and
  the Apple and the C64 call them at the same events with the same arguments: one table of effects serves all three
  machines. Two more speaker noises live in the graphics: the screen shake's clicks and the title's dissolve.
- **The Upgrade's music** is `LARGE.XMI`: nine General MIDI sequences (towns, Britannia, dungeons, castles, Rule
  Britannia, shops, shrines, combat, a fanfare), played through MIDPAK by `ULTIMA.COM`, a small resident program. What
  plays where is decided by the Upgrade's **VGA driver** (`EGA.DRV`), which watches the text the game prints
  ("Enter towne!", "Leaving...", "Lord British", the shopkeepers' first lines, "ancient shrine", "Hole up & Camp",
  "sudden darkness,") and a letter in the frame, and asks for a tune (INT 66h, AH=08). The Upgrade adds no effects.
- **The Apple II played music on a Mockingboard** (five banks, `MUSO`, `MUST`, `MUSD`, `MUSC`, `MUSB`: eight tunes in
  use) and the **C64 on its SID** (five banks, `mus0`-`mus4`, the same bank and tune numbers in the remaster's calls).
  The Upgrade's nine are MIDI arrangements of those tunes, placed much as the Apple places them. All the Apple's music
  files and all five C64 banks are on the disks in hand.
- **The port plays nothing of Ultima IV's yet.** `u4/main.ts:84-88` makes Ultima V's `PcSound` with no words to read;
  no Ultima IV module calls the sound. The only sounds are the engine's menu step and back (`game/menu.ts:802-808`).
- **Ultima V's system carries over almost whole**: the mixer, the four Sound choices, the three effects suites, the cues
  for moments the DOS game left silent, the music player and the render pipeline. What it lacks for Ultima IV is
  small and shared: a game's own tune list (today `game/music.ts TUNE_FILES` is global), a multi-sequence XMI read, a
  way for a game to name its effects and give its own speaker render, and per-game words on the Audio lines.
- **One map file** (`web/src/u4/audio/soundMap.ts`): every place and set piece to a tune, every event to its 1985
  speaker sound and its suite sound. The music renders re-run by one documented command.
- **Decisions:** whether the Apple II's and C64's own music may ship (decision 1, the art's exception does not cover
  it on its own); where the Apple's and the Upgrade's placements differ (decision 2).

## 1. What is in hand

### The DOS files (GOG v1.01; Steam's the same bytes for these)

| File | What | Sound in it |
|---|---|---|
| AVATAR.EXE | the game | the thirteen speaker routines (U4_SOUND.ASM, table `D_06A7`); the shake's clicks are in the drivers |
| CGA.DRV, EGA.DRV, TANDY.DRV | AVATAR.EXE's graphics drivers | `Gra_03`/`Gra_04` (the shake) click the speaker at random as they scroll (CGA_DRV.ASM:219-262) |
| TITLE.EXE | the title, story, gypsy | `sound_1` (BEEP.ASM, the same as AVATAR.EXE's beep); the dissolve (`GR_B_TANDY`, `GR_B_EGA`, GRAPH.ASM:722-805, 870-975) clicks |

No music file, no MIDI, no Ad Lib: the DOS game had none.

### The Upgrade (GOG only: Steam's copy has none)

| File | Size | What |
|---|---|---|
| LARGE.XMI | 21208 | `FORM XDIR` saying 9 sequences, then `CAT XMID` with nine `FORM XMID`, each a `TIMB` and an `EVNT` (section 2.2) |
| ULTIMA.COM | 2167 | the Upgrade's loader (ULTIMA.OLD, 480 bytes, is 1985's): loads `midpak.com`, `.adv`, `.ad` and `large.xmi`, hooks INT 16h for its Alt keys (X quit, R reload, Q title, F frame limit, V sound, - and + volume) and INT 66h for four calls of its own (AH=08 play tune AL, 0 stopping; 09 start the tune again when it ends; 0A, 0B), plays tune 1 before TITLE.EXE, stops it before AVATAR.EXE ("Thanks for using Aridindae Dragon's Ultima 4 Upgrade Patch v1.3") |
| EGA.DRV | 5356 | the Upgrade's VGA driver (EGA.OLD is 1985's): draws the 256-colour look and **chooses the music** (0x0FF8-0x110F the text it watches for, 0x1110-0x1484 the choosing; its function 25, the game's `Gra_putchar`, at 0x0F7C, looks at every character printed; INT 66h at 0x091B, 0x0C58, 0x0DBC, 0x0DC2, 0x0F88, 0x11F1) |
| MIDPAK.COM, `*.ADV`, `*.AD`, `*MIDPAK.COM`, SETM.EXE, SETM.XMI | | The Audio Solution's MIDPAK drivers and setup: not freeware (the Upgrade's `Readme.txt`), not to be shipped (spec "Constraints") |
| avpatch.exe | 39424 | a Win32 program that changes six bytes of AVATAR.OLD (rune picture names at 0xFB85 and 0x17564-0x17580); nothing of the music |

The Upgrade's readme: "Upgrades Ultima IV to 256 color graphics with MIDI support", music v3.15; "Sound FX for U4 ...
haven't found the time" (so its effects are 1985's speaker); "this software is Freeware ... may be distributed to
anyone, anytime, with no restrictions", MIDPAK excepted; thanks to SpiritWind ("some music") and Minstrel ("more and
better music"). The installer already keeps `LARGE.XMI` as `UPGRADE/LARGE.XMI` (`u4/install/spec.ts:161`).

### The Apple II (all four sides in hand)

Catalogues read here: Program side `M^AUST`, `M^AUSO`, `M^AUSD`, `M^AUSC`, `M^AUSB` (the hidden names, `SEL.s:63-79`)
and the Mockingboard driver `M^ABSM`, `M^ABSI`; Towne side `MUST`, `MUSC`; Britannia side `MUSO`, `MUSB`; Underworld
side `MUSB`, `MUSD`. Each bank is loaded to $F000 by letter (`SEL.s load_music`) and played by `MBSM`
(`program/MBSM.s`, documented: two AY-3-8913 chips, six channels). The effects are speaker clicks (`SUBS.s playsfx`,
`sfxtab`), thirteen, in the PC's order.

### The C64 (two of four sides in hand)

`filemap.txt`: the music driver `musc` (0x13300, 0x800) and control `muss` (0x0FC00), and five banks `mus0`-`mus4`
(0x27200-0x29A00, 0x600-0xB00 each) on every side. Checked here: all five banks are on both sides in hand, the same
bytes. The effects are clicks of the SID's volume (`subs.s playsfx`, the same thirteen `sfxtab` names as the Apple).
The remaster's calls use the Apple's numbers (`lord_british_talk.s:194` tune 1 of its bank, `shrine.s:207` tune 3).
Which `musN` is which letter is not checked.

## 2. What each version played, and where

### 2.1 The thirteen speaker sounds (all three machines)

How each sounds, from the loop counts (U4_SOUND.ASM) at DOSBox's default speed, as `web/src/audio/speaker.ts` times
Ultima V's: 3000 instructions a millisecond, `speed_info` 16 (LOW.ASM:110-161: the calibration loop's ten
instructions counted through one timer tick, divided by 1000; one more under CGA, U4_INIT.C:123-124). Approximate: the
sub-plan's tests measure them.

| # | Apple's name | Routine | What it is (DOSBox) |
|---|---|---|---|
| 0 | footstep | C_1D69 | one click, 50 loops (33 us; not scaled by `speed_info`) |
| 1 | blocked | sound_1 | a 77 Hz buzz, 16 half-waves, 0.1 s (TITLE.EXE's beep is the same) |
| 2 | what | C_1DA8 | a 209 Hz buzz for 0.12 s, then #1: 0.22 s |
| 3 | cannon | C_1EB3 | a sweep down from about 9 kHz to 184 Hz, 0.35 s |
| 4 | player attack | C_1EFD | a held click (its first half-wave is 65536 loops, 87 ms: the count starts at 0), then a sweep up 184 to 366 Hz, 0.35 s in all |
| 5 | foe attack | C_1F4A | a sweep down 244 to 122 Hz, 0.39 s |
| 6 | damage | C_1E7F | 255 random half-waves, a hiss about 2 kHz, 0.07 s |
| 7 | firewalk (a member hurt) | C_1E53 | 255 random half-waves, a rougher noise about 360-730 Hz, 0.26 s |
| 8 | alert | C_1F22 | a chirp up from 366 Hz past hearing, 0.09 s |
| 9 | spell effect (x) | C_1DCD | a steady tone of 3000/(16x+24) kHz whose width sweeps narrow to wide and back, 2544 waves: x=0x60-0x79 (a spell) 1.9-1.5 kHz, 1.3-1.7 s; 0x80 1.45 kHz 1.8 s; 0xA0 1.16 kHz 2.2 s; 0xC0 970 Hz 2.6 s; 0xFF 730 Hz 3.5 s |
| 10 | cast (x) | C_1F73 | x short notes at random between 184 and 366 Hz, about 80 ms each (0.4 s for 5, 3.7 s for 45) |
| 11 | drown | C_1FA3 | a slow sweep down 487 to 163 Hz, 5.2 s |
| 12 | twister | C_1FCC | the same, up, 5.2 s |
| - | the shake | Gra_03/Gra_04 | a click at random as each line scrolls, four times up and down (`shakefx`, U4_UTIL.C:13-19) |
| - | the dissolve | GR_B_* (TITLE.EXE) | clicks at random as "Ultima IV" dissolves in (GRAPH.ASM:779, 923) |

The game stands still while the speaker sounds: a Resurrect holds play 3.7 s for its notes and 1.6 s more for its
warble; a whirlpool 5.2 s. `SoundFlag` (the V command, "Volume On!" / "Off!", U4_Q_N_V.C:82-86) turns them all off. Where each is called is section 5.

### 2.2 The Upgrade's nine tunes

Read here from `LARGE.XMI` with the port's own reader (`audio/xmi.ts`), each `FORM XMID` in turn. Which is which comes
from the driver (2.3): the driver's tune number less one is the sequence (ULTIMA.COM's INT 66h handler, file 0x79C-
0x7D4: `MIDPAK` PlaySequence of AL-1; AL=0 stops).

| Seq | Driver's tune | What | Length | Instruments (GM) |
|---|---|---|---|---|
| 0 | 1 | **Towns** (towns, villages, Magincia; the title) | 116 s | strings, pan flute; A minor |
| 1 | 2 | **Britannia** (the world) | 88 s | brass, strings, violin, horn, a lead |
| 2 | 3 | **Dungeons** | 64 s | nylon and steel guitars, piano, vibes, bass; G minor |
| 3 | 4 | **Castles** | 45 s | strings, nylon guitar, bass; B flat minor |
| 4 | 5 | **Rule Britannia** (with Lord British) | 42 s | horn, strings, brass; F major, "When Britain first" |
| 5 | 6 | **Shops** (shops, inns, healers, Hawkwind) | 68 s | pan flute, choir, guitar, brass, harpsichord; A minor |
| 6 | 7 | **Shrines** | 72 s | harpsichord, guitar, bass, pan flute, choir; C minor |
| 7 | 8 | **Combat** | 41 s | pan flute, guitars, choir, bass; C minor, quick |
| 8 | 9 | **Fanfare** (the end) | 43 s | trumpet, trombone, tuba, flute, oboe, horn; C major |

Every tune loops (the driver's INT 66h AH=09 at 0x0F88, on each draw, starts it again when it ends), the fanfare too.
No Apple tune is named for the fanfare (the Apple's B bank holds Rule Britannia and three "test" tunes, `music.i`);
where it comes from is not checked.

### 2.3 How the Upgrade places them

The VGA driver keeps the tune playing as a state (0x0FDC) and the one before it (0x0FDD), records what is drawn at
two places of the screen (0x1110-0x115A: a letter in the frame, 'W' on the surface and 'D' below; and the party's
status letters, all 'D' meaning all dead), and on each piece of text the game prints compares it with its list
(Pascal strings at 0x0FF8-0x110F; the driver sees each character as `Gra_putchar` prints it) by the state's handler (the
table at 0x146F). "The next prompt" is the command prompt's glyph, 0x10 (U4_MAIN.C:37, U4_COMBA.C:79, U4_DNG.C:27),
that is, back to giving commands:

| Playing | What changes it |
|---|---|
| none (start) | the frame's 'W': Britannia; 'D': Dungeons |
| Britannia | 'D': Dungeons; "Enter towne!", "Enter ruin!", "Enter village!": Towns; "Enter castle!": Castles; "ancient shrine": Shrines; a fight: Combat; "Hole up & Camp": silence; all dead: silence |
| Towns | "Leaving...": Britannia; a fight: Combat; "The Inkeeper": Shops, then Towns at the next prompt; "Art thou here to", "Want to Buy or", "Are you in need", "you in need of", "Food er Ale?", "May I interest", "Can I interest", "Like to see my": Shops; all dead: silence |
| Castles | "Leaving...": Britannia; a fight: Combat; "I am Hawkwind", "Are you in need": Shops; "Lord British": Rule Britannia; 'D': Dungeons (Hythloth is below Lord British's castle); all dead: silence |
| Rule Britannia | the next prompt: Castles |
| Shops | the next prompt: the tune before |
| Shrines | the next prompt: Britannia |
| Combat | the fight over: the tune before; all dead: silence |
| Dungeons | 'W': Britannia; a fight: Combat; "Hole up & Camp": silence; "sudden darkness," (the Codex's chamber, U4_END.C:174): silence, and no change after |
| silence (camp) | a fight: Combat, then silence again; the next prompt: the tune before |
| silence (dead) | the next prompt: Castles (raised in Lord British's castle) |
| (the end) | the infinity drawn (the driver's function 17, the game's `Gra_17`, U4_END.C:77; INT 66h AH=08 AL=9 at 0x0918): Fanfare |

The title: ULTIMA.COM plays tune 1 (Towns) before running TITLE.EXE (file 0x21C-0x226) and stops it before AVATAR.EXE,
so the title, the story and the gypsy all play Towns.

Quirks of watching text, which the port need not copy (it knows where the party is): in a castle any line containing
"Lord British" starts Rule Britannia, and any "Are you in need" the shop tune; nothing changes for a ship, the balloon, a moongate, Peer or the Abyss's chamber
questions; the fight test (0x11AB) is a glyph printed at one place of the screen, not the game's state.

### 2.4 The Apple II's music

`music.i` names the banks and tunes; `BOOT.s:1029-1036` lists the eight used, in the title's order:

| Bank (file) | Tune 1 | 2 | 3 | 4 |
|---|---|---|---|---|
| O, Overworld (MUSO) | adventure (the world) | combat | peer (the shrines) | an Ultima III castle tune, unused |
| T, Towne (MUST) | explore (towns, villages) | combat | peer | shop |
| D, Dungeon (MUSD) | dungeon | combat | peer | |
| C, Castles (MUSC) | castle | combat | peer | shop |
| B, Lord British (MUSB) | Hail Britannia (Rule Britannia) | three tests | | |

Combat and peer are in every bank (the same tunes, so no disk swap): eight tunes in all, against the Upgrade's nine.
Where each plays (`ULT4.s` by routine):

| Moment | Apple II | Upgrade |
|---|---|---|
| The title | a demo playing the eight in turn (`BOOT.s attract_loop`, `update_music`); a menu line to activate the Mockingboard | Towns |
| The story | silent until the scene 0x2C, then Towne (`NEWGAME.s:118-122`) | Towns throughout |
| Britannia, a ship, the balloon | adventure (`game_start`, `leave_to_world`) | Britannia |
| Towns, villages, Magincia | explore (`enter_towne`) | Towns |
| Lord British's castle, the Lycaeum, Empath Abbey, Serpent's Hold | castle (`print_castle`, `cmd_klimb`, `cmd_descend`) | Castles |
| Talking to Lord British | Hail Britannia (`no_response`, `LORD.s:182`), castle after | Rule Britannia, Castles after |
| Talking to anyone else | silence while the talk is loaded and shown, then the place's tune (`no_response`: the disk) | the place's tune |
| Any shop, the inn, the healer | shop (`load_shop`) | Shops |
| Hawkwind | shop (he is shop 9, `shop_hawkwind`) | Shops |
| A shrine | adventure on entering, the shrine tune as the meditation opens (`load_shrine`, `SHRN.s:73`) | Shrines on "ancient shrine" (U4_SHRIN.C:102), Britannia back outside |
| Peer at a gem | the peer (shrine) tune while the map shows (`do_view`) | the place's tune |
| Dungeons, the Abyss | dungeon (`begin_dng_load`, `do_exit_room`) | Dungeons |
| A fight, a dungeon room | combat (`begin_combat`, `cmd_use_item`) | Combat |
| Hole up and camp | silence, then the bank's main tune (`cmd_hole_up`) | silence, Combat if attacked |
| Search, Mix, Use | a moment's silence (a disk load), then the main tune | the place's tune |
| Death | silence, then the main tune (`run_file_dead`) | silence, Castles when raised |
| The Codex | Hail Britannia from "The boundless knowledge ..." (`END.s:262`) | silence from "sudden darkness,", the Fanfare as the infinity is drawn |

Most of the Apple's silences are its disk: the Mockingboard plays on an interrupt and is stopped for every load
(`SEL.s load_music`, `ULT4.s no_response`). The C64's remaster calls the same numbers at the same places as far as its
patched files show (`lord_british_talk.s:194`, `lord_british_help.s:40`, `shrine.s:207`); 1985's own C64 placement is
on its code side, in hand but not read here.

## 3. What the port may ship, and how

| What | May ship? | How |
|---|---|---|
| The Upgrade's `LARGE.XMI` | yes: the spec's "Constraints" (bundled and credited as Ultima V's is); its readme makes it freeware "with no restrictions" | as Ultima V's: the XMI kept as the renders' source, the renders (Opus) shipped, a README with the credits beside them. Steam players, who have no Upgrade, get the music too |
| MIDPAK and its drivers | no (not freeware; the spec) | not needed: the port plays its own renders |
| The thirteen speaker sounds, the shake, the dissolve | yes: rendered by the port's own code from the routines' loop counts (facts, not shipped audio), as `audio/speaker.ts` does Ultima V's four | a U4 speaker module; nothing read from the player's files at run time |
| The Apple II's Mockingboard score, the C64's SID music | **not decided**: they are Origin's own data on the developer's disks, as the art was. The owner's exception of 2026-11-19 (`docs/u4-looks-audit.md` §8, answer 1) names "tiles, fonts and frames"; it says nothing of music | decision 1 |

## 4. What Ultima V's sound system gives, and what Ultima IV needs on top

### What there is

| Piece | Where | What it does | Ultima IV can use it |
|---|---|---|---|
| The Sound setting | `game/settings.ts:199-221`, `game/menu.ts:1065-1120, 1396` | four choices: Classical, Electronic, Ambient (2026), each a soundtrack and its effects suite; Upgrade (2001), the Upgrade's MIDI and the DOS game's speaker; Music level and Sound FX level, 0-100%. The Audio list is in the Pause menu and the title's Settings | yes, as it is. The speaker comes with the Sound choice, not with Classic rules or the Retro interface |
| The mixer | `ui/sound.ts:166-580` | effects start at once, the game waits 0.1 s at most unless the sound is the timing (`TIMED`, :92); long sounds lower the music (`ducks`, :137) unless heard often (`UNDUCKED`, :118); the same effect not restarted within 70 ms | yes; Ultima IV names its own timed and unducked effects |
| The speaker | `audio/speaker.ts` | Ultima V's four routines (pulse, noise, tone, sweep) rendered as DOSBox ran them | no: Ultima IV's routines are other ones (2.1). The method carries over |
| Effects by arguments | `audio/effects.ts:26-140` (`RULES`, `identify`) | names a call of Ultima V's routines by its numbers, so a suite can voice it | no: Ultima IV calls by number and one argument; it can name its effects outright |
| The effects suites | `audio/sfxKeys.ts`, `ui/sfxBank.ts`, `public/sfx/*.ogg`, `tools/sfx/` (`npm run sfx`) | about ninety named sounds per suite (step, blocked, denyhi/lo, cannon, foefire, attack, damage, shiphit, status, shock, moongate, whirl, shake, trapfall, failure, vanish, spell1-8, raise, revive, shrine1/2, dunstep0-3, ...), each a slice of one file | yes: most of Ultima IV's events have a sound there by name (section 5) |
| The cues | `game/cues.ts` | the port's sounds where the DOS game had none: TorchIgnite, Upwards, Downwards, MountHorse, HorseWalk, DeathMale/Female, BigDeath, CombatStart, Ouch, Immolate, DoorOpen/Close, Alarm, ForceField, Invocation, MonsterSpell, Attack, Graze, Withdraw, Dissolve, Back ...; silence in Upgrade (2001) | yes, as they are |
| The music player | `ui/music.ts` | a rendered tune looped without a seam, crossfaded, paused under menus, heard on the Music line | yes |
| The soundtracks | `audio/soundtracks.ts` | per tune, Classical's and Electronic's chosen arrangements, and an occasion's own (title, shrine, introduction, closing, night) | the machinery yes; its table is Ultima V's sixteen |
| Where tunes play | `game/music.ts` | Ultima V's tune list (`TUNE_FILES`, :43) and placement (`mapTune`, :69) | no: Ultima V's |
| The XMI reader | `audio/xmi.ts:76` | **the first sequence** of a file | needs the nth (LARGE.XMI has nine) |
| The renders | `tools/music/` (`npm run music`, its README) | each tune in each arrangement a soundtrack plays: Original (General MIDI through MuseScore General), Remastered (`audio/remaster.ts`'s synthesized voices), the styles (`styles/`: celtic, consort, orchestra, piano, strings; grid, newwave, upsidedown, juno), looped, levelled, Opus, hash-named, a manifest (`audio/musicManifest.json`) | the pipeline yes; it reads `TUNE_FILES`, `public/music/*.XMI` and per-tune tables (`rewrites.ts`, `styles/arrange.ts`) that name Ultima V's tunes |
| The sound test page | `sounds.html`, `src/dev/sounds.ts`, `sfxCatalogue.ts` | every effect and tune to hear | a U4 page beside it |

### What the port has for Ultima IV today

Nothing of its own. `u4/main.ts:84-88` makes Ultima V's `PcSound` with a word source of zeros ("Ultima IV's speaker
effects and music have their plan"); `u4/game/title.ts:10` and `u4/game/storyPages.ts:11` leave their music to this
plan; no module under `web/src/u4` calls `g.sound`. What sounds now is the engine's: a step as a menu's bar moves and
the Back tap (`game/menu.ts:802-808`), in Ultima V's names. The Audio list says "The Upgrade's music" and "1988's PC
speaker" (`game/menu.ts:1070, 1088`), Ultima V's words. `public/music/` holds Ultima V's sixteen tunes and their
renders (58 MB) and is in Ultima IV's build (`vite.config.ts:154-192`), unplayed.

### What Ultima IV needs on top

Shared, upstream first (one ultima5 PR; Ultima V plays the same after it):
- **A game's own tunes [shared]**: `ui/sound.ts` (:44, :481-) and `tools/music/render.ts` take the tune list, the
  heard-once list, the picks and the manifest from the game (a `useTunes` set by each entry, as `useLooks`), not from
  `game/music.ts` and `soundtracks.ts PICKS` directly; the music folder and the manifest's path per game.
- **The nth sequence [shared]**: `audio/xmi.ts` reads any sequence of a multi-sequence file (a dozen lines).
- **Effects by name [shared]**: `Sound` (`game/io.ts:422`) gains a call that plays a named suite sound and, in Upgrade
  (2001), the game's own speaker render; the game says which of its names are timed or unducked. `PcSound` falls back
  to the speaker render, softened, where a suite has no sound of that name (as it does today with the chip's voice).
- **Per-game words on the Audio lines [shared]**: the Sound and Music level notes from the game, as `lookNote` does
  for the Look line (`game/settings.ts:252-267`).

Ultima IV's own:
- **`web/src/u4/audio/speaker.ts`**: the thirteen routines, the shake and the dissolve, rendered as at DOSBox's
  default speed (2.1), each documented with its routine.
- **`web/src/u4/audio/soundMap.ts`, the one map file**: places and set pieces to tunes (and occasions); events to
  their 1985 routine and argument, their suite sound or cue, timed or not. Readable, commented, the only place to tweak.
- **`web/src/u4/audio/tunes.ts`**: the nine tunes, their names and files, heard-once (the fanfare), Classical's and
  Electronic's picks, and a manifest (`u4MusicManifest.json`).
- **The renders**: `LARGE.XMI` in a folder of its own with a README of credits (as `public/music/README.txt`), each
  tune rendered in every arrangement a soundtrack plays, by one command (`npm run u4music`, documented in its header
  and the music README), re-runnable.
- **The calls** in Ultima IV's modules (section 5), and the music's state (the place's tune, a set piece's own tune
  until the next prompt, as `game/music.ts` does Ultima V's).

## 5. Effects: every event, 1985 and now

Every `sound()` call in AVATAR.EXE (`grep -n "sound(" SRC/*.C`), with the Apple's routine where its name says more
(`ULT4.s` unless named). **Port now: silent for every row** (no Ultima IV module calls the sound). The last column is
the proposed suite sound (Ultima V's names; `cue:` a cue), for Classical, Electronic and Ambient; Upgrade (2001) plays
the 1985 column as it sounded.

| Event | 1985 | Where (PC; Apple) | Suites |
|---|---|---|---|
| A step on foot or horse, Britannia and places | 0 | U4_MAP.C:339, 393, 452, 508 and the commands' :372-376 (the horse's second step clicks again); `try_move`, `cmd_direction_*` | step0/step1; on a horse cue:HorseWalk |
| A step in a fight | 0, twice (tried, then moved) | U4_COMBB.C:178, 195 | step0 |
| A step in a dungeon, sailing, the balloon | none | U4_DNG.C has no `sound(0)` | dunstep0-3 below; none afloat |
| Blocked! | 1 | U4_MAP.C:256-259 | blocked |
| A refused key at a prompt (Y/N, direction, letter, number, name, member) | 1 | U4_UTIL.C:478, 556, 616, 626, 713; U4_Z.C:326; U4_SHOPS.C:206, 361, 377, 418, 478, 599, 714, 1283, 1333, 1362, 1415 | menus refuse nothing; a refused typed key: denyhi |
| Bad command; a key not used below ground | 2 | U4_MAIN.C:85; U4_COMBA.C:129; U4_DNG.C:69, 77 | denylo |
| "All must use same exit!" | 1 | U4_COMBB.C:92 | blocked |
| A class may NOT use it (Ready) | 1 | U4_LOCAT.C:57 | denyhi |
| Reagents over 99: "Dropped some!" | 1 | U4_SRCH.C:32 | denyhi |
| The balloon cannot land here | 1 | U4_EXPLO.C:398 | blocked |
| The ship's cannon: fired; from the wrong side; a hit | 3; 2; 6 | U4_GET.C:170; :161, 166; :186 (`cmd_fire`) | cannon; denylo; shiphit |
| A pirate ship's broadside; a foe's missile | 3 (6 on a hit) | U4_NPC.C:296, 301; U4_AI.C:165 (`fire_world_missile`, `do_foe_range_attack`) | foefire |
| The party's blow or shot | 4 | U4_COMBA.C:338 (shot), 385 (blow), 265 (a miss at no range) | attack |
| The party's hit on a foe | 6 | U4_COMBA.C:303 (`target_hit`) | damage |
| A foe's blow | 5 | U4_AI.C:358 (`do_foe_melee_attack`) | cue:Attack |
| A member hurt by a foe; poisoned or slept by a missile | 7 | U4_AI.C:124; :148 (`player_injured`, `hilight_damaged_plr`) | cue:Ouch; status |
| A foe in fire, poison or sleep | 6 | U4_AI.C:544, 550 | damage |
| Jinx turning a foe's blow | 6 | U4_AI.C:319 (`do_jinx`) | damage |
| A foe flees; a member leaves the field | 8 | U4_AI.C:378; U4_COMBB.C:100 (`fleeing`, `do_flee`) | cue:Withdraw |
| Food or gold stolen | 8 | U4_AI.C:333, 345 (`steal_food`, `try_steal_gold`) | vanish |
| A balron or reaper's sleep | flash, 9 (0x80) | U4_AI.C:419 (`no_range_attack`) | cue:MonsterSpell |
| A spell cast | 10 (its MP), flash, 9 (0x60 + the spell) | U4_SPELL.C:64-66 (`spell_effect`) | spell1-8 by its cost (5, 10, 15, 20, 25, 30, 40, 45) |
| Failed! (or Negate) | 8 | U4_SPELL.C:51-54 (`failed`) | failure |
| A spell's missile hits; each foe Tremor hurts | 6 | U4_SPELL.C:135, 487 (`launch_attack_spell`, `spell_tremor`) | damage; shake |
| Poison's hurt each turn; starving | 6 | U4_MAIN.C:128, 141; U4_DNG.C:139, 151 (`update_player_health`, `starving`) | status; damage |
| Poison and sleep fields, swamp; a member on one in a fight | 7 | U4_EVT.C:16, 29, 58, 66 (`effect_poison_sleep`) | status |
| A member on fire or lava in a fight | 7 | U4_EVT.C:71 | cue:Immolate, after the step (the owner's, 2026-12-14) |
| Fire and lava in Britannia; a dungeon's falling-rocks, pit or fire trap | 6, the shake (everyone hurt) | U4_EVT.C:98, 82, 91 via C_1584 (U4_UTIL.C:679; `damage_party`) | cue:Immolate, once a step, after it (`groundBurn`, the owner's, 2026-12-14); trapfall |
| A chest's trap; evaded | 7; 8 | U4_GET.C:12, 55, 59; :48 (`trap_evaded`) | status; failure |
| A moongate: leaving, arriving; to the Shrine of Spirituality | flash, 9 (0xA0), twice; once | U4_MAP.C:300-321 (`gate_to_gate`, `check_enter_moongate`) | moongate |
| A whirlpool takes the ship | 11, then everyone hurt and the shake | U4_COMBB.C:45-46 (`enter_whirlpool`) | whirl |
| A twister | 12, then four times hurt and shaken | U4_COMBB.C:60-64 (`enter_twister`) | air (or the speaker softened) |
| A whirlpool or twister swallows a creature | 11, 12 | U4_COMBB.C:29 | whirl |
| Lord British heals | 10 (10), flash, 9 (0xC0) | U4_LB.C:188-189 (`LORD.s answer_heal`) | raise |
| A new level from Lord British | flash, 9 (0xC0) | U4_LB.C:219 (`check_xp`) | revive |
| Lord British raises the dead | 10 (20), flash, 9 (0xC0) | U4_LB.C:251-252 | revive |
| A healer's cure, heal or raising | flash, 9 (0xC0) | U4_SHOPS.C:1074 (`SHP5.s special_fx`) | raise |
| Partial Avatarhood | flash, 9 (0xFF) | U4_SHRIN.C:146 (`SHRN.s partial_avatar`) | shrine1 |
| An orb touched; a fountain's foul water | 7 three times | U4_SRCH2.C:20-22, 56, 96, 112 (`SEAR.s damage_player`) | shock; status |
| The candle lit at the Abyss | 6, the shake | U4_USE.C:204 | shake |
| The Skull raised, or cast in | 6 and the shake, three times, flashes | U4_USE.C:249-295 (`USE.s shake_screen`) | shake |
| The Codex: "The floor rumbles beneath your feet." | the shake twice | U4_END.C:224-226 | shake |
| The Codex opens | the shake four times | U4_END.C:71-74 | shake |
| "No party formed!" | 8 | U4_INIT.C:151 | (not reached: the port's title) |
| TITLE.EXE: a wrong key at the menu; the dissolve | beep (1); clicks | TITLE_0.C:439; GRAPH.ASM GR_B_* | (menus); the speaker softened |

No sound in 1985: entering or leaving a place, talk, joining, buying, a door, a torch, a ladder, Board and Exit (a horse,
a ship, the balloon), a fight beginning or won, a death, the party's death, the horn, the wheel, the bell and book,
Peer, the telescope, Mix, a search's find (runes, stones, items), fountains' good water, altars, the Abyss's questions
and the Word of Passage, mantras, Hawkwind, the gypsy, the shrines' visions. Ultima V's cues already cover the ones
that matter (6).

## 6. What is missing, and what to do

| Gap | What to do |
|---|---|
| **Places with no tune of their own**: a ship (Ultima V's Upgrade had Hornpipe; Ultima IV's has none), the balloon, a moongate, the Abyss (a dungeon), its chamber, camp, death | as both 1985 versions: a ship and the balloon Britannia's; the Abyss Dungeons; camp and death silence; the chamber silent until the end's tune (decision 2) |
| **Peer at a gem**: the Apple plays the shrine tune, the Upgrade nothing | decision 2 |
| **The title and the story**: the Apple's demo of all eight against the Upgrade's Towns; the story's Towne from the fair already settled (`docs/u4-endgame-audit.md` O10, its "My calls", taken 2026-11-19) | decision 2 |
| **The end**: Rule Britannia already settled (as above); the Upgrade's fanfare has no other place | decision 2 |
| **Events 1985 left silent** that Ultima V's cues cover: ladders (Klimb, Descend: cue:Upwards, Downwards), a torch (TorchIgnite), a horse boarded (MountHorse), a door opened and swinging shut (DoorOpen, DoorClose, `u4/game/town.ts` doors), the guards turned on the party (Alarm), a fight begun (CombatStart), a member's death and the party's (DeathMale/Female, BigDeath), energy fields (ForceField), Dispel (Dissolve), the Codex's voice (Invocation), dungeon steps (dunstep0-3), and the menus' step and back | the suites play them, Upgrade (2001) keeps 1985's silence, as Ultima V |
| **Events neither 1985 nor Ultima V's suites voice**: a twister's own sound, the shake's clicks as such, the dissolve | the 1985 speaker sound softened, in every suite (`PcSound`'s fallback); new suite sounds only if they jar (my calls) |
| **Typed-key beeps**: menus replace most typed prompts (controller-first), so most of 1985's beeps cannot happen | the beep kept for a refused key where keys are typed (talk words on a keyboard, names); none in menus |
| **Ultima V's music in Ultima IV's build** (58 MB, unplayed) | out of Ultima IV's build (my calls) |
| **Words on the Audio lines** ("1988's PC speaker", "The Upgrade's music") | Ultima IV's own: "Upgrade (2001): the Upgrade's MIDI and 1985's PC speaker", "The Upgrade's music" kept (it is the U4 Upgrade's now) |

## 7. Proposed split

Each part ends playable or testable. **11b and 11c run in parallel worktrees once 11a has landed** (upstream and
merged). Both fill `web/src/u4/audio/soundMap.ts`, which 11a creates with an effects section and a music section, so
each touches only its own; both add rows to the U4 sound page 11a creates.

1. **11a, the seams (upstream first) and the frame.**
   - Upstream **[shared]**, one ultima5 PR: a game's own tune set (`ui/sound.ts`, `ui/music.ts`,
     `audio/soundtracks.ts`, `tools/music/render.ts`: the list, heard-once, picks, manifest and folder from the game;
     Ultima V's `game/music.ts` sets its own); `audio/xmi.ts` reads the nth sequence; `game/io.ts Sound` and
     `ui/sound.ts` play a named effect with the game's own speaker render and the game's timed and unducked names;
     the Audio lines' notes from the game (`game/menu.ts`, `game/settings.ts`). Tests: Ultima V plays and renders the
     same (the music, sfx and sound tests as they are), a second tune set and a named effect play.
   - Ultima IV only: `u4/audio/soundMap.ts` (both sections, empty), `u4/audio/tunes.ts` (the nine named),
     `u4/main.ts` setting them; a sound page **[new, shared folder]** `u4sounds.html`, `src/dev/u4sounds.ts`.
   - Size: small-medium.
2. **11b, the effects.**
   - `u4/audio/speaker.ts`: the thirteen routines, the shake, the dissolve and the beep, as at DOSBox's default
     speed, each with its U4_SOUND.ASM routine; the effects section of the map (section 5's table); the calls in
     `u4/game/` (move, moons, wanderers, combat, attack, blows, foes, magic, lordBritish, shops, shrine, use, chest,
     search, dungeonPlay, camp, codex, title and `u4/ui/opening.ts` for the dissolve); timed: the moongate, a spell's
     and a blessing's warble, the whirlpool and twister, the shakes (the picture follows them); the rest paced as
     Ultima V's.
   - Tests (no data): each routine's length and pitch within a few per cent of the table in 2.1; every map entry has
     a suite sound, a cue or the fallback; each event plays its entry (a recording `Sound`); pad tests unchanged (no
     new prompt).
   - Shared: none beyond 11a. Size: medium.
3. **11c, the music.**
   - `LARGE.XMI` in `web/public/u4music/` **[new, shared folder]** with a README of credits (the Upgrade, Aridindae
     Dragon, v1.3; SpiritWind and Minstrel as its readme thanks them; the tunes composed for Origin's Apple II and C64
     versions; MuseScore General's notice); the music section of the map (decision 2) and Ultima IV's music state (a
     place's tune; Lord British, a shop, a shrine, a fight, camp, death and the end as set pieces until the next
     prompt or their end); the story's and the end's cues (the endgame audit's).
   - The renders: `npm run u4music` **[new, shared folder]** `web/tools/music/u4render.ts` (the shared render with
     Ultima IV's set), every tune in Original, Remastered and each style; Classical's and Electronic's picks first
     taken from the Ultima V tune of the same role (Britannia's from BRITLAND, Towns from TRNTLLA, Dungeons from HALLS,
     Castles from MONARCH, Combat from ENGGMNT, Shrines from STONES, Rule Britannia from RULEBRIT; Shops and the Fanfare
     have no Ultima V match), then chosen by ear on the sound page; occasions title, shrine, introduction, closing (no night: Ultima IV has none); the fanfare
     heard once.
   - `vite.config.ts` (already Ultima IV's in this fork): the new folder's runtime caching; Ultima V's `public/music/`
     left out of the build.
   - Tests: the nine sequences read; each place and set piece plays its tune (a recording `Sound`); the manifest names
     every arrangement a soundtrack plays.
   - Size: medium-large (most of it rendering and listening).
4. **11d, only if decision 1 asks for it: the Apple II's own soundtrack.** A tool reading `MUSO`, `MUST`, `MUSD`,
   `MUSC`, `MUSB` from the developer's disks (the DOS 3.3 reader of plan 10b), decoding `MBSM`'s format
   (`program/MBSM.s`), rendering the two AY chips; a Sound choice "Apple II (1985)" with the speaker's effects. The
   C64's SID would need its 6502 driver run and the SID modelled: larger, not proposed. Size: medium-large.

## 8. Decisions for the owner

1. **The Apple II's and C64's own music.** The Upgrade's MIDI is allowed (the spec); the Apple's Mockingboard score and
   the C64's SID music are Origin's own data on the developer's disks, and the exception of 2026-11-19 names the art
   ("tiles, fonts and frames"), not music. (a) The Upgrade's nine only, in the four Sound choices as they are; no
   Apple or C64 music; (b) the exception extended to the Apple II's music: a fifth Sound choice "Apple II (1985)",
   its eight tunes rendered by a tool from the developer's disks and shipped, with the 1985 speaker effects (11d); (c)
   as (b), and the C64's too. (a) costs nothing more and every tune is already there in the Upgrade's arrangements;
   (b) gives the score as 1985 played it, the version Classic follows, for a medium plan of its own; (c) adds a 6502
   and SID model for the same tunes again. *Recommended: (a)* for this step, (b) kept for a later review.
2. **Where the Apple and the Upgrade place music differently.** Settled already: the story silent until the fair,
   then Towns; Rule Britannia at the Codex (the endgame audit's calls). Left: the title, Peer, and the Upgrade's
   fanfare. (a) The Apple's throughout: the title a demo of every tune in turn (the music player gains a playlist
   **[shared]**), Peer the shrine tune, the fanfare unused; (b) the Apple's where it has music, the Upgrade's where it
   has none: the title Towns (the Apple demo's first and the Upgrade's), Peer the shrine tune, the fanfare played through once as
   the infinity is shown, then Rule Britannia over the voice's pages; (c) the Upgrade's throughout (but for the two
   settled cues): the title Towns, Peer the place's tune, the fanfare at the end. (a) is the Apple's design whole and
   needs a playlist upstream; (b) needs nothing new and loses no tune; (c) is what GOG players with the Upgrade heard.
   *Recommended: (b).*

**My calls** (say if any should be a decision):

- The effects are 1985's at the same events on every machine (the PC's numbers are the Apple's), so Classic needs no
  rules row for sound. The speaker comes with the Sound choice Upgrade (2001), as Ultima V's: not with Classic or
  Retro.
- The speaker rendered as DOSBox runs it at its default speed (what GOG and Steam players hear), as Ultima V's; the
  player's attack keeps its held click at the start (1985's counter starting at 0) and a fight's step its two clicks.
- The suites voice Ultima IV's events by Ultima V's names (section 5), Ultima V's cues where 1985 was silent, and the
  speaker softened where no name fits. No new suite sounds and no re-render of `public/sfx` unless one jars by ear.
- Pace as Ultima V's: a sound starts and play goes on; only those the picture follows are waited out (the moongate,
  a warble, the whirlpool, the twister, the shakes). Long ones lower the music, but not steps, blows or hits.
- Music by where the party is and what is happening, not by watching text: the Upgrade's misfires (any "Lord British"
  in a castle) are not copied. The place's tune goes on through talk, Search and Mix (the Apple's silences there are
  its disk, not its design).
- Castles' tune for all four castles (both versions); a ship and the balloon Britannia's; the Abyss Dungeons'; camp and
  death silent (both versions); raised by Lord British, his castle's.
- `LARGE.XMI` and its renders in their own folder with the Upgrade's credits; Ultima V's sixteen tunes and renders left
  in the tree (clean merges) but out of Ultima IV's build.
- The first Classical and Electronic picks borrowed from Ultima V's tune of the same role, then settled by ear.
- The spec's "a new `speaker.ts`" is `web/src/u4/audio/speaker.ts`, beside Ultima V's `audio/speaker.ts`.
- The order: 11a upstream first, then 11b and 11c in parallel; 11d only on decision 1(b).

### The owner's answers (2026-11-19)

1. **(a) The Upgrade's nine only**, in the four Sound choices as they are; no Apple II or C64 music for now.
2. **(b) The Apple's placement where it has music, the Upgrade's where it has none**: the title Towns, Peer the shrine
   tune, the fanfare played through once as the infinity is shown, then Rule Britannia over the voice's pages.

The "My calls" above taken as written. The owner: build the effects and the music on Ultima V's strategy and design
notes (`docs/superpowers/specs/2026-10-27-unified-sound-design.md` and Ultima V's sound plans, `web/tools/music/README.md`)
as the baseline; the whole is to be reviewed later.

### Kept for a later review (the owner's "revisit later")

- The Apple II's own score as a Sound choice of its own, "Apple II (1985)" (decision 1(b); the old 11d), and the C64's
  (1(c)): either needs the owner's exception extended from the art to the music.
- The Apple's title demo of every tune in turn (decision 2(a): a playlist upstream).
- The whole of plan 11's sounds and music, by ear (the owner, after 11b and 11c).
