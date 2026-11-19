# Ultima IV's virtue: an audit for plan 6

2026-11-18. For the owner and the writer of plan 6 ("Virtue: the eight karmas, shrines and visions, Avatarhood; the
journal's U4 design", `docs/superpowers/specs/2026-11-17-ultima4-port-design.md`, order of work step 6 and "Quality-of-life
mapping"). What 1985 does with karma, where the PC and the Apple II differ, what is wrong or farmable, and the decisions
the owner is asked to make. Nothing here is decided yet; rows already settled in `docs/fixing-1985.md` are cited, not
re-opened.

**How places are cited.**
- PC: `reference/u4-decompiled/SRC/`, written `U4_TALK.C:76`.
- Apple II: u4remasteredA2's `documented` branch, `src/patchedgame/<dir>/<FILE>.s`, written `TALK.s:633` (towne/),
  `ULT4.s` (program/), `SHRN.s`, `HELP.s` (britannia/), `END.s` (underworld/), `SEAR.s` with its dir where it matters.
  `A2fix:` is the `fixed` branch (`git -C reference/u4remasteredA2 show origin/fixed:<path>`).
- Port: `web/src/u4/game/<file>.ts:<line>`; Ultima V's modules `web/src/game/<file>.ts`.

## 1. Every karma change in 1985

The virtues in their order (`pKarmas`, U4_MAIN2.C:12-21): Honesty, Compassion, Valor, Justice, Sacrifice, Honor,
Spirituality, Humility. "Up" is `karma_inc` (U4_UTIL.C:55-64), "down" `karma_dec` (U4_UTIL.C:67-80); their rules are
section 2.

### Talk

| Deed | Virtue | Amount | Throttle | PC | Apple II | Port | PC vs Apple |
|---|---|---|---|---|---|---|---|
| Humility question: Yes (a boast) | Humility | -5 | none | U4_TALK.C:76-79 (C_A163) | TALK.s:633-644 | talk.ts:121 | Apple's TALK.s has its own, broken `dec_virtue` (bug A3) |
| Humility question: No (modest) | Humility | +10 | f_1ec, 16-move tier | U4_TALK.C:80-82, 85 | TALK.s:646-659 | talk.ts:124, 127 | PC sets the timer after *any* question's answer; Apple only after a humility answer (D9) |
| Gold to a beggar (1-99, any amount) | Compassion | +2 | f_1ec, shared with humility | U4_TALK.C:208-219 (TLK_give) | TALK.s:553-570 | talk.ts:272-273 | same |
| The party's *last* gold to a beggar | PC: none. Apple: Honor | +3 | none | - | TALK.s:554-559 | not done | differ (bug A1) |

21 records ask a humility question (`humility_question` in `reference/u4talk/talk_DOS1.0.1.json`; the same 21 in the
Apple's and the remaster's): Shawn, Mentor, Katrina, Faultless, Heywood and Virtuebane ("Art thou proud?"), Patric
("Art thou totally humble?"), Slim, Estro, Talfourd, Flamis, Diane, Sir Hrothgar, White, Julio, X ("Art thou an
avatar?"), Silver John and a prisoner ("pirate?"), and three guards. Any of them may be asked again and again.

### Combat

`C_0AFE` (U4_UTIL.C:126-139) is "not evil": any tile under 0x80 (every townsman and guard), the seahorse, rat, bat,
spider, insects and python. The Apple's `is_evil` (ULT4.s:9162-9182) is the same set.

| Deed | Virtue | Amount | Throttle | PC | Apple II | Port | PC vs Apple |
|---|---|---|---|---|---|---|---|
| Attack anyone in a town, or a creature not evil, on the map | Compassion, Justice, Honor | PC 5/5/5, Apple 5/3/3 | none | U4_COMBA.C:434-438 | ULT4.s:1015-1032 | attack.ts:62-66 | decided: Apple's (fixing-1985.md:77-78) |
| Take a town's own chest | Honesty, Justice, Honor | -1 each | none | U4_GET.C:79-85 | ULT4.s:2560-2570 | chest.ts:46-50 | same |
| A member steps off the field at full hit points, the foe evil | Valor, Sacrifice | -2 each | none | U4_COMBB.C:96-104 (only `MOD_COMBAT`: wandering fights) | ULT4.s:7310-7325 (only `mode_combat_wandering`) | combat.ts:221-231 (every fight: bug P1) | Apple compares the hundreds only; PC's kept (fixing-1985.md:102-105) |
| All fled, the foe evil: "Battle is lost!" | Valor | -2 | none | U4_COMBC.C:585-595 | ULT4.s:6780-6793 | combat.ts:530-537 | same (not in a dungeon room, either) |
| All fled, the foe not evil | Compassion, Justice | +2 each | none | U4_COMBC.C:586-589 | ULT4.s:6796-6802 | combat.ts:531-533 | same |
| A foe not evil flees | Compassion, Justice | +1 each | none | U4_AI.C:368-379 (C_9C56) | ULT4.s:6638-6656 | foes.ts:155-161 | same |
| "Victory!" over an evil foe | Valor | 0 or 1 (`rand & 1`) | none | U4_COMBC.C:627-630 | ULT4.s:6880-6890 | combat.ts:541 | same |
| Victory over a foe not evil, or killing one | - | nothing | - | - | - | - | same (Justice's vision says otherwise: D6) |
| A member is killed | Sacrifice | +1 | none | U4_AI.C:134-136 (C_96B9) | ULT4.s:7073-7079 | foes.ts:105-106 | same |

### Shops

| Deed | Virtue | Amount | Throttle | PC | Apple II | Port | PC vs Apple |
|---|---|---|---|---|---|---|---|
| Reagents bought, paid in full (or over: the excess is kept) | Honesty, Justice, Honor | +2 each | **none** | U4_SHOPS.C:217-220 | SHP4.s:189-198 | provisions.ts:227 | same |
| Reagents paid short | Honesty, Justice, Honor | PC: 4 under 12gp short, else a third of it; Apple: 4. **Then +2 each all the same** | none | U4_SHOPS.C:206-214 | SHP4.s:152-176 | provisions.ts:226 | decided: Apple's 4 (fixing-1985.md:196-200) |
| Blood given (asked at a healer's goodbye, Avatar at 400+ hit points) | Sacrifice | +5 | **none** (once a visit) | U4_SHOPS.C:1157-1166, 1207-1208 | SHP5.s:281-300 | care.ts:89-100 | same (fixing-1985.md:209-212) |
| Blood refused | Sacrifice | -5 | none | U4_SHOPS.C:1167-1170 | SHP5.s:288-295 | care.ts:100 | Apple's "lost an Eighth" cut short (fixing-1985.md:210-211) |
| Hawkwind's farewell (asked anything or not) | Spirituality | +3 | f_1ea, the shrines' hundred moves | U4_SHOPS.C:129-134 | SHP9.s:116-131 (reads the units: A2fix `+2`) | hawkwind.ts:77-82 | decided: PC's (fixing-1985.md:228-232) |

The weaponsmith, armourer, grocer, pub, inn, guild and stables move no karma in either version.

### Search, items

| Deed | Virtue | Amount | Throttle | PC | Apple II | Port | PC vs Apple |
|---|---|---|---|---|---|---|---|
| "You find..." - bell, horn, wheel, skull, book, candle, a rune, the white or black stone, the mystic arms, mandrake, nightshade | Honor | +5 | each thing once; a reagent once a 16-move tier, both moons new | U4_SRCH.C:16-22 (C_8D4B) | britannia SEAR.s:47-64; towne SEAR.s:229-241 | search.ts:69-73 | Apple set the reagents' timer on any find (decided, fixing-1985.md:328-331) |
| A dungeon's stone found | Honor | +5 | once each | U4_SRCH2.C:119-134 (C_B93F) | underworld SEAR.s:215-226 | plan 7 (search.ts dungeonSearch) | same |
| The skull held aloft | all eight | -5 each | none | U4_USE.C:271-278 | britannia USE.s:270-278; towne USE.s:175-182; underworld USE.s:319-326 | use.ts:147 | same |
| The skull cast into the Abyss | all eight | +10 each | once | U4_USE.C:280-290 | britannia USE.s:282-298 (`ldy #$ea`: nothing) | use.ts:138 | decided: PC's (fixing-1985.md:357-359) |

### Shrines (not yet ported)

| Deed | Virtue | Amount | Throttle | PC | Apple II | Port |
|---|---|---|---|---|---|---|
| Meditation: the shrine's virtue named, n cycles (1-3), the mantra right each cycle | Spirituality | +3n | f_1ea, once in a hundred moves | U4_SHRIN.C:111-142 | SHRN.s:102-197 | stub: town.ts:79, move.ts:113 |
| A wrong mantra | Spirituality | -3 | f_1ea already spent | U4_SHRIN.C:130-134 | SHRN.s:149-161 | - |
| 3 cycles with the shrine's virtue at 99: partial Avatarhood | that virtue | set to 0 (no spirituality for it) | f_1ea | U4_SHRIN.C:136, 143-155 | SHRN.s:163-171, 300-333 | - |
| Naming another virtue, or 0 cycles | - | nothing, no time spent | - | U4_SHRIN.C:111-114 | SHRN.s:94-107 | - |

### Elsewhere

- **Character creation**: every virtue 50, the one chosen in each of the gypsy's seven questions +5 (newGame.ts:41-58,
  after TITLE.EXE C_2C12; the Apple's NEWGAME.s:375-380). The Avatar's virtue ends at 65.
- **Nothing else moves karma**: not death or Lord British's raising, not the inn, not the dungeons' fountains, orbs or
  altars, not the Abyss's altars (they ask a virtue's *name*, U4_USE.C:96-140), not spells.

### Raising and lowering, by virtue

What 1985 offers each virtue - the shipped `HINTS.TXT` ("How to raise virtues", lines 80-124) lists the same:

| Virtue | Raised by | Lowered by |
|---|---|---|
| Honesty | reagents paid (+2), the skull cast (+10) | a town chest, reagents paid short, the skull |
| Compassion | alms (+2), fleeing a foe not evil (+2), such a foe fleeing (+1) | attacking the innocent, the skull |
| Valor | victory over evil (0-1) | "Battle is lost!", fleeing unhurt, the skull |
| Justice | reagents (+2), fleeing a foe not evil (+2), such a foe fleeing (+1) | a town chest, attacking the innocent, reagents short, the skull |
| Sacrifice | blood (+5), a member killed (+1); *last gold to a beggar per HINTS.TXT* | blood refused, fleeing unhurt, the skull |
| Honor | every find (+5), reagents (+2) | a town chest, attacking the innocent, reagents short, the skull |
| Spirituality | meditation (+3 a cycle), Hawkwind (+3) | a wrong mantra, the skull |
| Humility | a humble answer (+10) | a boast, the skull |

Honesty has one repeatable source: buying reagents.

## 2. The rules around karma

- **Range.** 0-99. The PC holds each as an unsigned 16-bit word (`struct tParty` +0x146, U4.H:106-115); the Apple as
  one BCD byte. A new game is 50 (+5s, above).
- **Up** (`karma_inc`, U4_UTIL.C:55-64; ULT4.s:8827-8839 and a copy in each overlay): nothing at 0; else add and cap at
  99. Every virtue can therefore reach exactly 99.
- **Down** (`karma_dec`, U4_UTIL.C:67-80; ULT4.s:8841-8866): at 0, "Thou hast lost an Eighth!", the virtue is set to
  99 and the decrement taken from that (a lost Eighth leaves 94 after a -5). Otherwise subtract, 1 at least. The PC's
  test is `<= 0` on an unsigned word, so 3 - 5 wraps to 65534 (PC bug, fixed in the port: fixing-1985.md:18-21,
  talk.ts:61-67). The Apple's ULT4.s and every overlay but TALK.s clamp correctly.
- **0 means an Eighth.** A virtue is 0 only by elevation at its shrine (U4_SHRIN.C:148; SHRN.s:319-321). "Partial
  Avatarhood" in all eight is every virtue 0.
- **Lost an Eighth** happens on any decrement of a 0: fleeing unhurt, "Battle is lost!", attacking the innocent, a town
  chest, reagents paid short, blood refused, a wrong mantra, a boast, the skull. The PC prints it in the status area
  (txt 31,10, U4_UTIL.C:72-76); the Apple in the log; the port in the log (talk.ts:62-65).

### The timers

| Field (PC / Apple) | Throttles | PC | Apple II | Port |
|---|---|---|---|---|
| f_1ec (+0x1ec) / `last_humility_check` ($17) | a humble answer's +10, alms' +2 (shared) | `moves >> 4` compared; set after *every* yes/no answer (humility or not) and every gift (U4_TALK.C:81-85, 217-219) | `(moves' low BCD byte) & $F0`, the tens digit; set by a boast (TALK.s:640-642), and by a humble answer or gift that pays (TALK.s:650-654, 561-565) | PC's (talk.ts:124-127, 272-273; tier kept: fixing-1985.md:31-32) |
| f_1ea (+0x1ea) / `last_meditated` ($19) | meditation, Hawkwind's +3 (shared) | `moves / 100`; the shrine sets it once the virtue and cycles pass, *before* the mantras (U4_SHRIN.C:115-119); Hawkwind when it pays (U4_SHOPS.C:131-133) | shrine: `move_counter+2`, the hundreds (SHRN.s:110-116); Hawkwind read `+3`, the units (A2fix: `+2`) | Hawkwind PC's (hawkwind.ts:77-82); shrine to come |
| f_1e8 (+0x1e8) / `last_found_reagent` ($1a) | mandrake and nightshade, and so their honor +5 | `moves & 0xF0` (U4_SRCH.C:21, 38, 49) | tens digit (britannia SEAR.s:51-53, 72-77) | search.ts:85-86 (only a reagent sets it) |
| f_1e6 / `last_sleep` ($16) | Hole up (no karma) | `moves / 100` (U4_HOLE.C:59-62) | | camp.ts |

Nothing else is throttled: reagents, blood, every combat deed, finds, chests, attacks and the skull count every time.

All three tiers alias: `moves & 0xF0` repeats every 256 moves, the Apple's tens digit every 100, its hundreds every
10,000. The PC compares a 32-bit `moves >> 4` with a 16-bit field, so past 1,048,576 moves the 16-move throttle never
holds (and `moves / 100` past 6,553,600). The port stores masked and compares unmasked as the PC does. None of this
is met in play.

### What reads karma

| Reader | Test | PC | Apple II | Port |
|---|---|---|---|---|
| A companion joins | their virtue 40+ or 0 ("Thou art not <adjective> enough") | U4_TALK.C:172-177 | TALK.s:418-422 (HUMBLE lacks its `rts`: "HUMBLEEXPERIENCED", TALK.s:621-626; the port prints the PC's) | talk.ts:238-241 |
| Hawkwind's counsel | 0: "partial Avatar"; under 20, 40, 60, 99, and 99 ("Go to the Shrine and meditate for three Cycles!") | U4_SHOPS.C:106-127 | SHP9.s:132-150 on | hawkwind.ts:27-28, 65-74 |
| Elevation | 3 cycles and the shrine's virtue exactly 99 | U4_SHRIN.C:136 | SHRN.s:163-171 | - |
| Lord British's help | rule 3: no virtue at 0 (PC's bitwise AND: bug, fixed); rule 5: any not 0 | U4_LB.C:95-116 | HELP.s:37-57 | lordBritish.ts:66-75 |
| The mystic arms | all eight 0, and none of them in stock | U4_SRCH.C:178-209 | towne SEAR.s:173-224 | search.ts:47, 104-110 |
| The Codex chamber | the three-part key, the Word of Passage, a party of eight, then all eight 0 ("Thou art not ready.") | U4_END.C:177-200 | END.s:76-140 | plan 9 |
| A debug readout | PC: Alt-Z then Ctrl-S prints the eight; Apple: Ctrl-S, which also ends the turn | U4_MAIN.C:78-81, 102-110 | ULT4.s:210-224 | - |

Nothing in 1985 shows the player a number: Hawkwind's five bands are the only readout.

## 3. Shrines and Avatarhood

**Getting in.** Enter on a shrine square (tile 0x1E) says "the Shrine of <virtue>" and calls C_E72C (U4_EXPLO.C:184-188;
the Apple's `print_shrine`, ULT4.s:2351-2370). Spirituality's has no square: a moongate entered with both moons at phase
4 (full; phase 0 is new, search.ts:45) goes there (U4_MAP.C:303-311; ULT4.s:9125-9139, which labels location $1F
"sacrifice": it is 0x19 + 6, Spirituality). `docs/u4-port-analysis.md:157` says "both at new moon": wrong, the code is
4. The port already returns 'shrine' there (move.ts:113). Humility's shrine, on the Isle of the Avatar, is ringed by
daemons the horn keeps off (fixing-1985.md:319-321).

**The rune.** Location 0x19-0x20 less 0x19 is the virtue; without its rune's bit (`Party.mRunes`, found by Search in
the towns) "Thou dost not bear the rune of entry! A strange force keeps you out!" and back outside (U4_SHRIN.C:91-98;
SHRN.s:42-58). The PC keeps the bit as `1 << v`, the Apple as `$80 >> v`.

**The flow** (PC U4_SHRIN.C:99-158; Apple SHRN.s:60-206). SHRINE.CON drawn (the Apple's SHRI), the shrine's music on
the Apple.
1. "Upon what virtue dost thou meditate?" - typed. PC: the whole name (`strnicmp(.., 16)`); Apple: four letters.
2. "For how many Cycles (0-3)?" - PC a key 0-3, Escape leaves; Apple a digit, 4-9 asked again.
3. 0 cycles, or another virtue: "Thou art unable to focus thy thoughts on this subject!" Nothing spent.
4. The same hundred moves as the last meditation or Hawkwind's reward: "Thy mind is still weary from thy last
   Meditation!" Else the hundred is spent now.
5. Each cycle: sixteen slow dots, "Mantra:" typed. Wrong: "Thou art not able to focus thy thoughts with that Mantra!",
   spirituality -3, out. (The Apple's prompt times out and submits what was typed, SHRN.s:399-402; the PC's waits.)
6. 3 cycles at 99: "Thou hast achieved partial Avatarhood in the Virtue of <virtue>", the screen flashed, the virtue
   0, "Thou art granted a vision!" and the rune's picture. Else "Thy thoughts are pure. Thou art granted a vision!",
   spirituality +3 a cycle, and the vision's text for that number of cycles.

**The mantras** (U4_SHRIN.C:13-22; SHRN.s:449-456): ahm, mu, ra, beh, cah, summ, om, lum.

**The visions** (D_8332, U4_SHRIN.C:24-58; SHRN.s's `string_table` from 494): three a virtue, by cycles. One and two counsel
the virtue's deeds; three is a quest clue - Valor "First, ring the Bell of Courage", Honesty "Second, read the Book of
Truth", Compassion "Third, light the Candle of Love" (at the Abyss's mouth), Sacrifice the blood, Honor the quests,
Justice the beast that attacks in hunger, Spirituality the white stone ("not under the ground, but in Serpent's
Spine"), Humility the black stone ("the Time and Place of the Gate on the darkest of all nights"). **On the original
Apple II every meditation shows the first vision** (bug A2): the bell, book and candle's order and the two stones are
never seen there.

**The elevation's vision** (C_E6DF, U4_SHRIN.C:60-82): the picture `RUNE_n.EGA` (`.PIC` in CGA) for the virtue's
letter of INFINITY, in the virtues' order - RUNE_1 I (Honesty, Justice, Honor), RUNE_2 N (Compassion, Sacrifice),
RUNE_0 F (Valor), RUNE_3 T (Spirituality), RUNE_4 Y (Humility). RUNE_5 is the infinity symbol of the ending
(U4_GRAPH.ASM:27, U4_END.C:77). All are in the player's files (`gamedata/ultima4/`), with VGA versions in the
Upgrade's (`upgrade/RUNE_*.EGA`, and `rune_6`-`rune_8`). The Apple draws its own runes (SHRN.s:852-854).

**After elevation.** The virtue stays 0 until any decrement (an Eighth lost, back to 99 - n). karma_inc ignores it.
Meditating there again still gives a vision and spirituality.

**The stones and the Abyss.** Elevation is a gate, not a key: the Abyss's altars ask a virtue's name and its stone,
not karma.
- Stones: one in each dungeon's altar but Hythloth's (U4_SRCH2.C:119-134; D_0884: blue Deceit, yellow Despise, red
  Destard, green Wrong, orange Covetous, purple Shame), the white and black by Search in Britannia (the visions above).
- The Key of Three Parts: at a dungeon altar room of Truth, Love or Courage, four stones in its holes (D_010E: Truth
  blue, green, purple, white; Love yellow, green, orange, white; Courage red, orange, purple, white), each part once
  (U4_USE.C:19-76).
- The Abyss's eight altars: level z asks "What virtue dost stem from <Truth, Love, Courage, ...>?" and wants the
  virtue z and its stone; the eighth, "What Virtue exists independently of Truth, Love and Courage" (humility) and the
  black stone, opens the Codex's chamber (U4_USE.C:80-140).
- The Codex (C_31F4, U4_END.C:163-253; END.s:76-160): the key, the Word of Passage ("veramocor": PC three tries, Apple
  one), eight in the party, every virtue 0 - else "Passage is not granted" and back to the Abyss's mouth (0xE9, 0xE9).
  Then the eight virtues' questions and Truth, Love, Courage, and "infinity". One Eighth lost anywhere in the Abyss
  (a member fleeing unhurt, say) sends the party out at the very end.

## 4. Bugs and oddities

**Bug**: a fault neither version meant - fixed in every mode. **Design**: as 1985 meant it, or a difference of design -
the owner's call (a rules row or a Modern change).

### Not yet recorded

| # | What | Where | Class | Proposed |
|---|---|---|---|---|
| A1 | **The last gold to a beggar.** The Sacrifice vision ("To give thy last gold piece unto the needy shows good measure of self-sacrifice!", U4_SHRIN.C:42) and the shipped HINTS.TXT:91 promise Sacrifice. The PC gives nothing (TLK_give, U4_TALK.C:199-223); the Apple gives +3 *Honor*, unthrottled, before the compassion check (TALK.s:553-559: "BUG: awarded HONOR (5)... SACRIFICE (4)"); neither remaster changes it. xu4 leaves it out (party.cpp:544-547). | talk.ts:257-274 | Bug (both) | +3 Sacrifice when a gift leaves no gold, every mode. Decision 3. |
| A2 | **The Apple's shrine always shows the first vision.** `shrine_msg_per_cycle` is `$18,0,0,0,...` (SHRN.s:362, "BUG: always msg 0"); A2fix makes it `0,1,2`; the C64 remaster's 2.0 lists the same fix ("different hints for 1, 2, and 3 cycles"). The PC indexes by cycles (U4_SHRIN.C:142). | plan 6 | Bug (Apple) | The PC's, every mode. Record in fixing-1985. |
| A3 | **The Apple's talk overlay has its own `dec_virtue` with the tests in the wrong order** (`bcs` before `bne`, TALK.s:699-724): a boast at humility 5 makes it 0 - partial Avatarhood with no shrine - and at 1-4 wraps to 96-99, a step from elevation. Not in A2fix. The PC's unsigned wrap is the same family. | talk.ts:61-67 already clamps | Bug (both) | Nothing to do; add the Apple's half to fixing-1985.md:18-21. |
| P1 | **The port takes valor and sacrifice from a healthy member fleeing a camp or inn ambush.** 1985 does so only in a wandering creature's fight (PC `CurMode == MOD_COMBAT`, U4_COMBB.C:101; Apple `mode_combat_wandering`, ULT4.s:7308-7310). The port's `flee` has no such test (combat.ts:227). The fight's end (C_837A) does count in a camp in both. | combat.ts:221-231 | Bug (port) | Test the fight's kind; every mode. |
| A4 | **The shared talk timer.** The PC resets f_1ec after any answer to any townsman's question (U4_TALK.C:85), so a plain question answered blocks the next alms' or humble answer's reward for that tier; the Apple resets it only for humility answers and gifts. | talk.ts:127 | Design (differ) | The Apple's, every mode (Classic is the Apple's design). Decision 9. |
| A5 | **The Apple's mantra prompt times out** and submits what was typed (SHRN.s:399-402): a slow typist loses 3 spirituality. | plan 6 | Bug (Apple) | Moot with menus; record. |
| A6 | **Elevation's virtue and mantra matched on four letters (Apple) or the whole word (PC).** | plan 6 | Design (differ) | Moot: menus of learnt words (spec "Anti-goals"). |
| A7 | **The mystic arms come again.** Search needs none *in stock* (U4_SRCH.C:180, 198; towne SEAR.s:186, 211), and readied arms are not stock: ready the eight robes and search again for eight more and 400 experience each time. | search.ts:104-110 | Bug (both; items, not karma) | Note for the items record: once each (a flag), or count readied ones. |
| A8 | **A dungeon room's victory judges valor on a stale tile.** C_837A reads D_96F8 (U4_COMBC.C:629), set by the last map fight (C_7DFE, U4_COMBC.C:339), not by the room. | plan 7 | Bug (to confirm) | Check the Apple's `foe_type_encountered` in rooms when plan 7 ports them. |
| A9 | **Timers alias** (section 2): 256, 100 and 10,000 moves; the PC's unbounded after a million moves. | talk.ts, hawkwind.ts | Bug (harmless) | Nothing, or compare the masked values both sides. |

### Farms and oddities (Design: Classic keeps them)

| # | What | Proposed for Story and Modern |
|---|---|---|
| D1 | **Reagents** pay +2 honesty, justice and honor for every purchase, unthrottled: one ash for 2gp, again and again - 50 to 99 in 25 purchases, about 50gp. The +2 is paid even after a short payment (net -2). It is honesty's only repeatable source. | +2 once a shop visit, and none on a short payment |
| D2 | **Blood**: +5 sacrifice per visit while the Avatar has 400; leave and come back. A refusal, offered unasked at every goodbye, costs 5 - and an Eighth. | Once in a hundred moves; the No marked as costing (D8) |
| D3 | **Alms**: +2 compassion for 1gp, once in 16 moves, the same beggar again. | Each beggar once in a hundred moves (Ultima V: once a game day) |
| D4 | **Humility**: +10 for a No, once in 16 moves, the same townsman again: 50 to 99 in five answers. | Each asker's No counted once a game (Ultima V's "a choice counted once") |
| D5 | **Fleeing a creature not evil**: +2 compassion and justice per fight, unthrottled; rats, bats, spiders, insects, pythons and seahorses come to the party, and the camp's ambush brings insects and pythons. | Paid only where no such foe was harmed, once in a hundred moves |
| D6 | **Killing a creature not evil costs nothing** once it has attacked: victory over it simply pays nothing (U4_COMBC.C:629). Justice's third vision: "Kill not a non-evil beast for they deserve not death, even if in hunger they attack thee!" (U4_SHRIN.C:40). Killing townsfolk in a fight costs nothing beyond the Attack. | A kill of the innocent costs (decision 6) |
| D7 | **Valor** rises only by "Victory!" over evil, 0 or 1 at random: about a hundred fights from 50 to 99. **Sacrifice** rises when a member is killed (+1; HINTS.TXT:93 says so). | Valor +1 a victory; no sacrifice for a companion's death |
| D8 | **An Eighth is lost silently and easily**: a companion stepping off the field unhurt costs valor and sacrifice; one slip in the Abyss means "Thou art not ready" at the Codex and the whole descent again. | Mark the acts that cost (as the port's Attack!, Steal chest, Skull!): the flee step of a full-health member against evil, blood's No; Story confirms one that would lose an Eighth |
| D9 | **Hawkwind and the shrines share one timer** (f_1ea): his farewell - paid whether or not anything was asked - spends the hundred moves, so a party sent by him to the Shrine of Spirituality through Britain's moongate is "still weary". A2fix made the two match on purpose. | Separate timers |
| D10 | **The meditation is spent before the mantras**: a wrong mantra costs 3 and the hundred moves. | With menus a wrong mantra is a learnt word chosen wrongly: keep the -3, refund the time |
| D11 | **"Art thou an avatar?"** (X) and **"Art thou a pirate?"**: Yes is a boast even when true. | Keep (the vision: "Claim not to be that which thou art not") |
| D12 | **Attacking anyone in a town costs**, a hostile guard included; fleeing a town fight then pays +2/+2 (townsfolk are "not evil"). | Keep |

### Already decided (fixing-1985.md; cite, do not re-open)

PC karma wrap (18-21); the humility tier kept as the PC's (31-32); Lord British's AND (37-41); attacking the innocent
5/3/3 (77-78); fleeing judged on whole hit points (102-105); the town chest's 1 each (144-145); reagents short 4 (196-200);
blood and the Apple's cut-short Eighth (209-212); Hawkwind's timer (228-232); the reagents' search timer (328-331); the
skull's -5, kept, and +10 at the Abyss (321-322, 350-359).

## 5. A Modern karma for Ultima IV

### What Ultima V's did, and why

`docs/superpowers/specs/2026-10-17-modern-karma-design.md`, built in `web/src/game/modernKarma.ts` (parked for U4,
`docs/u4-cutover-notes.md:54`). 1988 kept one hidden number read by three gates (Gruman 50, Annon 75, a healer's 98),
fed by a few deeds, some free to repeat (Ava's +5 for five gold, Fenelon's +5 a question). The Modern karma:

- **Kept beside 1988's, always.** Both run under every rules; the rules choose which one the gates, Lord British, The
  Path and Ctrl-K read (`karmaInUse`, modernKarma.ts:106-108: Story and Modern read the Modern one). The file's header
  comment (lines 6-8, 11-12) still says only Modern reads it, and weights 30/30/25/15; the code follows the spec.
- **No farming**: four pools (Words, Deeds, Battle, Quest); a conversation's choice counted once, beggars once a game
  day, families capped.
- **No invisible gains**: The Path in the journal (tier words, never numbers); a deed's own line tinted blue or red.
- **Harm to the innocent felt**: attacking, killing and murdering townsfolk cost Deeds and Battle heavily.
- Modern-only cheats cost Deeds.

### What Ultima IV already has

Eight virtues, each with its own deeds, already the quest's spine: each is a gate (elevation at 99, the companions at
40, the Codex at 0). Hawkwind already reads them aloud in bands. What 1985 lacks is what Ultima V's Modern karma fixed:
the farms (D1-D5), silence (no gain is ever said; losses are said only as an Eighth), and harm to the innocent (D6).

### Options (Classic stays 1985: the Apple's design, its bugs and the PC's fixed)

1. **Guard rails on the one karma.** PARTY.SAV's eight stay the only karma. Story and Modern change only how
   repeatable deeds count (D1-D5's throttles, each named in a rules table), mark the acts that cost (D8), tint the
   deed's line as Ultima V does, and show the virtues as bands. No new deeds.
   *For:* smallest; nothing to keep in step; switching rules mid-game is safe (one number). *Against:* harm to the
   innocent stays free; valor stays a coin toss.
2. **A Modern deed table on the one karma** (option 1, and): a table of every deed with its Classic and Modern amount
   and throttle, adding what 1985's own visions and hint sheet promise but the code never does - killing the innocent
   costs (compassion and justice), the last gold is sacrifice (A1, every mode), valor +1 a victory over evil, no
   sacrifice for a companion's death. Same tint and bands.
   *For:* fixes all three of Ultima V's complaints in Ultima IV's own terms; the eight gates read one number, so
   elevation, the companions and the Codex never disagree. *Against:* the rules change the karma's history as it is
   earned (a game switched from Modern to Classic keeps what Modern gave), which Ultima V avoided.
3. **Two karmas side by side** (Ultima V's model): 1985's eight kept always; a Modern eight beside them, fed by a deed
   table, read by Story and Modern. *For:* the same model as Ultima V; switching rules switches the reader cleanly.
   *Against:* elevation sets a virtue to 0, the companions and the Codex read it - each must say which karma it means,
   and a rules switch could un-elevate a virtue or empty the party's way to the Codex; twice the state in the save.
   Ultima V's one number read by three gates was the case for two karmas; Ultima IV's eight gates are the case against.

**Recommendation: option 2.** One karma - PARTY.SAV's, so a save carried to DOS still plays - a rules table of deeds
(Classic's column the Apple's), Story and Modern sharing the Modern column as Ultima V's Story reads Ultima V's Modern
karma, and the visible layer of option 1. The amounts for decision 6 are proposals; the simulator (`web/tools/sim/`)
can check how many fights or visits each virtue takes from 50 to 99 under each column.

## 6. The journal

### What Ultima V's is (in this repo, parked for Ultima IV)

- `web/src/game/journal.ts`: the quest's state as lines, each with a count at its right, A to open or read, Y for a
  hint (the port's own words), B back: Shrines (each: found, its mantra once heard, the quest's state), Ordained,
  Dungeons unsealed (each: found, its Word once heard), Places (by kind, each its clues heard of all), Shards,
  Shadowlords (named once the name is heard), Passwords (the word only once heard), Equipment (gated things a
  mystery until heard of or held), The Path (Modern: its four pools as tier words), Companions (by calling until met),
  Clues heard (by topic, greyed when done with). Notes come from conversation (`noteConversation`: whole answers that
  hold a clue word, with who, where and the date) and from sleepers' hours.
- `journalScreen.ts`: the Pause menu's Journal; card titles fitted to the border; long text in a reader.
- `journalHints.ts`: per shrine, dungeon, Shadowlord and password, where and who knows - never the word itself.
- `placeClues.ts`: every clue line a place's townsfolk can say (by `CLUES`' words, read from the player's TLKs) and
  which have been heard (`Fog.named` "clue:<id>").

### A proposal for Ultima IV's

The same screen and machinery; the lines become Ultima IV's quest. Ultima IV has no calendar: a note's date is the
move count.

| Line | Right | A | Y (hint) |
|---|---|---|---|
| **Virtues** | elevated of 8 | the eight, each with a band word (decision 4) or "Elevated" | how each virtue is raised (section 1's last table, in the port's words) |
| - a virtue | band / "Ready" at 99 / ankh | its shrine found, its rune held, its mantra once heard, the visions seen (read in full), "Elevated" | where the shrine is and who knows the mantra; where the rune lies, by town |
| **Runes** | held of 8 | each by virtue: held, or a mystery | the town to search in, not the square |
| **Stones** | held of 8 | each colour: held, or a mystery | its dungeon; the white and black only once their vision is seen or a clue heard |
| **Bell, book and candle** | held of 3 | held; used at the Abyss's mouth (bits 10-12); the order only once its visions are seen | who speaks of each |
| **Key of Three Parts** | parts of 3 | Truth, Love, Courage: held or not | "An altar room of its principle, with the stones it asks" - never the colours |
| **Word of Passage** | syllables heard of 3 | each syllable once heard, under its principle | who keeps each (the Lycaeum, Empath Abbey, Serpent's Hold) |
| **Other things** | | horn, wheel, skull (held, cast), sextant, telescope, the mystic arms | where, as Ultima V's equipment |
| **Places** | done of 16 | towns, castles, villages, each its clues heard of all | where, by the nearest town |
| **Dungeons** | entered of 8 + Abyss | found, entered, its stone held, its altar room's part | where |
| **Companions** | joined of 7 | each by town; "not yet <virtue> enough" once refused | their town and virtue |
| **Clues heard** | count | by topic: Mantras, Runes, Stones, The Abyss, Word of Passage, Visions, Lord British, Other | - |

New clue words for `CLUES`: MANTRA, RUNE, STONE, SHRINE, ABYSS, CODEX, BELL, BOOK, CANDLE, SKULL, HORN, WHEEL, KEY,
SYLLABLE, PASSAGE, AVATAR, MOONGATE, MANDRAKE, NIGHTSHADE. Visions and Hawkwind's counsel are kept as notes too
(where: the shrine; who: the vision; Hawkwind).

**What it must not give away** (until the party has heard or seen it): a mantra; a syllable or the Word of Passage;
the virtue or stone each Abyss altar wants, or the Codex's questions and "infinity"; the stones a key part takes; a
rune's, stone's or reagent's square; the moons' rule for Spirituality's gate and the black stone; Hawkwind's numbers.
The elevation's rune letter may sit on its virtue's card - the party has earned it - but the journal never sets the
eight in a row.

*As built (plan 6b, `docs/superpowers/plans/2026-11-18-u4-journal.md`):* the lines above, with the owner's answer 10;
Other things counted of 6 (the telescope never held), Dungeons of 8 (the Abyss among them); the clue words above with
the sextant, telescope, mystic arms and moon gate; the builder's rulings in that plan's Progress.

## 7. Decisions for the owner

1. **The Modern karma's model.** (a) Guard rails on the one karma; (b) a Modern deed table on the one karma; (c) two
   karmas side by side, as Ultima V. *Recommended: (b)* - Ultima IV's karma is eight gates (elevation, companions, the
   Codex); one number keeps them from disagreeing, and PARTY.SAV stays the DOS game's.
2. **The farms under Story and Modern** (D1-D5): (a) the throttles proposed - reagents once a shop visit and nothing
   for a short payment, blood once in a hundred moves, each beggar once in a hundred moves, each humility asker once a
   game, fleeing the innocent paid only if none was harmed; (b) a single "once in a hundred moves" for every
   repeatable deed; (c) leave 1985's. *Recommended: (a).*
3. **The last gold to a beggar** (A1): (a) +3 Sacrifice in every mode (the vision's and hint sheet's meaning); (b)
   Classic the Apple's +3 Honor, Story and Modern Sacrifice; (c) Classic the PC's nothing. *Recommended: (a)*, as a
   bug.
4. **Showing the virtues** (the spec's "eight virtues where U5 showed karma"): (a) a band word for each, Hawkwind's
   five (under 20, 40, 60, 99; "Ready" at 99) and an ankh for an Eighth, in every mode; (b) numbers; (c) Classic shows
   nothing but Hawkwind, as 1985. *Recommended: (a)*, with the numbers for the dev cheats only.
5. **Warning before an Eighth is lost** (D8): (a) Story and Modern mark the acts that cost (a full-health member's
   flee step against evil, blood's No, as Attack! and Skull! are marked), Story asks before an act that would lose an
   Eighth; (b) marks only; (c) none, as 1985. *Recommended: (a).*
6. **Harm to the innocent in Modern** (D6): (a) a creature not evil killed in a fight costs compassion 2, a townsman
   killed compassion 5 and justice 5; (b) only townsfolk; (c) nothing, as 1985. *Recommended: (a)*, the amounts
   checked with the simulator.
7. **The shrines under Story and Modern** (D9, D10): (a) Hawkwind on a timer of his own, and a wrong mantra costs its
   3 but not the hundred moves; (b) the timer only; (c) 1985's. *Recommended: (a).*
8. **Valor and sacrifice under Modern** (D7): (a) valor +1 a victory over evil; a companion's death pays no
   sacrifice; (b) valor only; (c) 1985's. *Recommended: (a).*
9. **The talk timer** (A4): (a) the Apple's - only a humility answer or a gift resets it - in every mode; (b) the
   PC's, as now. *Recommended: (a)*, Classic being the Apple's design; small.
10. **The journal** (section 6): (a) as proposed, the syllables shown once heard and each rune letter on its virtue's
    card; (b) the same without the runes' letters; (c) Ultima V's lines with the minimum renamed. *Recommended: (a).*

Not decisions (bugs, every mode): the camp and inn flee penalty (P1); the PC's vision per cycle over the Apple's (A2);
the Apple's talk `dec_virtue` (A3, already covered by the port's clamp); the mystic arms' refind (A7) for the items
record; the room's stale tile (A8) for plan 7.

## 8. The owner's answers (2026-11-18)

Every recommendation in section 7 was taken:

1. The Modern karma: **(b)** one karma (the eight virtues), a Modern deed table on it; PARTY.SAV stays the DOS game's.
2. The farms under Story and Modern: **(a)** the targeted throttles - reagents once a shop visit and nothing for a
   short payment; blood once in a hundred moves; each beggar once in a hundred moves; each humility asker once a game;
   fleeing the innocent paid only if none was harmed.
3. The last gold to a beggar: **(a)** +3 Sacrifice in every mode (a bug).
4. Showing the virtues: **(a)** a band word for each (Hawkwind's five, "Ready" at 99) and an ankh for an Eighth, in
   every mode; numbers in the dev cheats only.
5. Warning before an Eighth is lost: **(a)** Story and Modern mark the acts that cost; Story asks before an act that
   would lose an Eighth.
6. Harm to the innocent in Modern: **(a)** a creature not evil killed costs compassion 2, a townsman killed compassion
   5 and justice 5 (the amounts checked with the simulator).
7. The shrines under Story and Modern: **(a)** Hawkwind on a timer of his own; a wrong mantra costs its 3 but not the
   hundred moves.
8. Valor and sacrifice under Modern: **(a)** valor +1 a victory over evil; a companion's death pays no sacrifice.
9. The talk timer: **(a)** the Apple's, in every mode.
10. The journal: **(a)** as proposed, the syllables shown once heard and each rune's letter on its virtue's card.
