# Ultima IV's creation and end: an audit for plan 9

2026-11-19. For the owner and the writer of plan 9 ("Creation and the end. The title, the gypsy (as on-screen cards),
the Abyss, the Codex, the ending", `docs/superpowers/specs/2026-11-17-ultima4-port-design.md`, order of work step 9,
"Anti-goals", "Constraints", "What the modes mean", "Quality-of-life mapping", "Learning words"). What 1985 does from
the title to the last page, where the PC and the Apple II differ, what is wrong, what the port has today, how each
prompt becomes a menu, how it looks in Retro PC EGA and Enhanced Remastered, a proposed split, and the decisions the
owner is asked to make. Rows already settled in `docs/fixing-1985.md` or the earlier audits are cited, not re-opened.

**How places are cited.**
- PC: `reference/u4-decompiled/`, `SRC/` for AVATAR.EXE (`U4_END.C:163`) and `SRC-TITLE/` for TITLE.EXE
  (`TITLE_1.C:683`).
- Apple II: u4remasteredA2's `documented` branch, `src/patchedgame/<dir>/<FILE>.s`: `BOOT.s`, `NEWGAME.s`, `ULT4.s`
  (program/), `USE.s` and `END.s` (underworld/). `A2fix:` is the `fixed` branch and its README's list
  (`git -C reference/u4remasteredA2 show origin/fixed:<path>`).
- Data: GOG's v1.01 files in `gamedata/ultima4/` (Steam's TITLE.EXE, AVATAR.EXE, ABYSS.DNG, PARTY.NEW and the pictures
  are the same bytes). TITLE.EXE is not packed: a table at DS:D_xxxx is at file offset 0x4000 + xxxx
  (`web/src/u4/data/titleExe.ts:16`). AVATAR.EXE's D_ addresses are in its unpacked image at `itemText.ts`'s DS, as
  `codexText.ts` reads D_1233.
- Port: `web/src/u4/<dir>/<file>.ts:<line>`; the shared engine `web/src/game/`, `web/src/ui/`.

## 1. What 1985 does

### The title (TITLE.EXE)

TITLE.EXE is a program of its own; it ends by exiting to DOS, and `ULTIMA.COM` then runs AVATAR.EXE.

| Step | PC | Apple II |
|---|---|---|
| Opening | `C_068C` (TITLE_0.C:188-280): Lord British's signature dot by dot (D_346E), "and", a line drawn, "Origin Systems Inc." rising row by row, "present", "Ultima IV" dissolving in (Gra_B, 57 passes), "Quest of the Avatar" opening from its middle, the box below unrolled like a scroll, then the daemon and the dragon rising into the top corners (ANIMATE.EGA, D_3380/D_33F8 frame orders). A key cuts each piece short. | BOOT.s: the same pieces in its own art; music from the start |
| The view | `C_05A4` (TITLE_0.C:163-185): a 19x5 window of Britannia (D_3683, y 104) played by a script (D_36E2, `C_041A` TITLE_0.C:122-160: a moongate opens, a fighter walks to the castle and in, the gate closes, ships sail) over base tiles (D_00C8), the water and fields flowing (`C_034D`), until a key | `attract_loop` (BOOT.s:1174) |
| Menu | `C_0B45` (TITLE_0.C:293-306): "In another world, in a time to come.", then **Return to the view** (R), **Journey Onward** (J), **Initiate New Game** (I); other keys beep (TITLE_0.C:413-442). It waits for ever; only R shows the view again. | BOOT.s:776-847: the same three, plus **Number of drives** and **Activate Mockingboard**, and keys 0-9, T, O, D, B, C for music; no time-out either (`input_char` BOOT.s:1090-1103) |
| Journey Onward | exits to DOS, AVATAR.EXE loads PARTY.SAV | BOOT.s:1109-1118, BRUN ULT4 |

### Character creation (TITLE.EXE `C_3030`, TITLE_1.C:860-901)

1. **Name.** "By what name shalt thou be known / in this world and time?" (D_3169). `C_2656` (TITLE_1.C:488-535)
   takes printable characters, at most 11 (its limit of 12 less one), Backspace or Left to rub out, leading and
   trailing spaces trimmed. An empty name goes back to the title. Apple: BOOT.s:1129-1146.
2. **Sex.** "Art thou Male or Female?" (D_31A2): M or F; Escape, Enter or Space go back to the title (TITLE_1.C:874-886).
   The answer is only the member's sex byte, 0x0B or 0x0C (the Ztats glyph, TITLE_1.C:793). The Apple takes M or F
   and has no way back (BOOT.s:1148-1165). A2fix adds N, a neutral glyph (README "Hidden Features").
3. **The story** (`C_2883`, TITLE_1.C:573-627): 24 pages, strings 0x1D-0x34 of D_2EE6 (file 0x6EE6, 67 near pointers),
   each printed in the text rows (19-24) under a picture, a key between. The pictures change after a page is printed:
   TREE.EGA from page 1; the moongate rises from its foot (`C_273E`, frames from TREE.EGA's rows 152-175) on page 4 and
   sinks on page 6 (`C_27E0`); PORTAL on 7; TREE again on 12; OUTSIDE on 16; INSIDE on 18; WAGON on 21; GYPSY on 22;
   ABACUS on 24. The Apple (NEWGAME.s:62-170) prints the same pages at the same places with its own pictures (TREE,
   PRTL, LOOK, FAIR, WAGN, GYPS, TABL, CRDS .SPK) and starts the towne tune once page 0x2B (the fifteenth) is shown.
4. **The gypsy** (`C_2C12`, TITLE_1.C:683-756; Apple NEWGAME.s:175-311). Strength, dexterity and intelligence start at
   15, every virtue at 50. Seven questions in three rounds: four pair off all eight virtues (none asked twice), two pair
   off the four winners, one the last two (`loc_D`: 1 a winner, 0xFF a loser; winners freed again before questions 4
   and 6). Each question: "The gypsy places the first two cards / two more of the cards / the last two cards upon the
   table. They are the cards of <A> and <B>." (strings 0x35-0x38, names 0x39-0x40), the lower virtue's card on the
   left; a key; then the dilemma, string `D_30CA[a] + b` of the 28 (0x01-0x1C: one for each pair, D_30CA at 0x70CA), its
   answer A the left virtue's, B the right's; only A or B is taken (no way back). The chosen virtue gains 5 karma and
   its gifts (D_30B2 str, D_30BA dex, D_30C2 int: Valor str +3, Compassion dex +3, Honesty int +3, the others +1 in two
   of the three); a white bead is drawn on the abacus for it and a black one for the other (`C_2B2A`: ABACUS.EGA's
   bead sprites at row 187, column `16 + virtue` bytes, row D_3012[question]). The cards are pictures: HONCOM, VALJUS,
   SACHONOR, SPIRHUM (two virtues' cards each, 96x124, D_307E), drawn at x 8 (left) and 216 (right), y 12.
5. **The result.** The last winner is the Avatar's virtue: 65 karma (won three times), the round-2 winner lost to it 60,
   the round-1 winners 55, the rest 50. Then two pages (0x42 "So be it! Thy path is chosen!", 0x43 the vertigo and
   "Seek the counsel of thy sovereign"), and `C_2E04` (TITLE_1.C:772-804): PARTY.NEW loaded, the Avatar's x, y from
   D_30DC/D_30E4 by the virtue (beside its town), party of one, the karma, and **the record of the virtue's companion
   swapped into slot 0** and renamed: the Avatar takes that companion's class, hit points, experience, magic, weapon and
   armour from PARTY.NEW; the gypsy's three stats replace theirs; Mariah (slot 0) moves into the class's slot. The
   class's companion is never met (C_3F4A removes them from their town, U4_EXPLO.C:95-99). MONSTERS.SAV is emptied.
   `C_2FB8` writes PARTY.SAV and MONSTERS.SAV over the one save there is (TITLE_1.C:841-856). Apple: NEWGAME.s:313-389,
   the same tables (`start_world_x/y`, `virtue_str/dex/int`, `question_table`).

PARTY.NEW's eight (level is maximum hit points / 100):

| Slot | Virtue | Class | Who | Level | XP | Weapon, armour |
|---|---|---|---|---|---|---|
| 0 | Honesty | Mage | Mariah | 2 | 125 | staff, cloth |
| 1 | Compassion | Bard | Iolo | 3 | 240 | sling, cloth |
| 2 | Valor | Fighter | Geoffrey | 3 | 205 | axe, leather |
| 3 | Justice | Druid | Jaana | 2 | 175 | dagger, cloth |
| 4 | Sacrifice | Tinker | Julia | 2 | 110 | mace, leather |
| 5 | Honor | Paladin | Dupre | 3 | 325 | sword, chain |
| 6 | Spirituality | Ranger | Shamino | 2 | 150 | sword, leather |
| 7 | Humility | Shepherd | Katrina | 1 | 5 | staff, cloth |

So a Fighter or Paladin Avatar starts at level 3, a Shepherd at level 1. Food 300.99, 200 gold, two torches.

### Opening the Abyss

- **The bell, book and candle** at the Abyss's mouth (0xE9, 0xE9) in Britannia, in that order (`C_0487`, `C_04C0`,
  `C_0501`, U4_USE.C:160-206): each sets its "used" bit (ST_USE_BELL 12, BOOK 11, CANDLE 10, U4.H:31-33); the candle
  shakes the screen. The bits are never cleared: once lit, the Abyss stays open. Already ported (`use.ts:118-123`).
- **The skull** cast in at the mouth: every virtue +10, gone for good (decided, `fixing-1985.md` "The skull cast into
  the Abyss"; `use.ts:138-160`). Not required.
- **Enter** on the mouth's square (tile 0x46, a fire field ringed by lava; place 24 of D_0844/D_0864, U4_MAIN2.C:56-57):
  `CMD_Enter` (U4_EXPLO.C:176-183) calls `C_3FB9` (U4_EXPLO.C:104-120): all six bits (the three held and the three
  used) or "Can't!" and nothing; then the place's name and `C_3F03` (on foot only, else "Only on foot!"; Britannia's
  creatures saved to OUTMONST.SAV; in at (1,1) facing east). The Apple (`try_enter_abyss`, ULT4.s:2200-2215) tests the
  same byte against `items_opened_abyss`, and also on foot.
- Nothing else is asked at the door: not the key, the stones, the Word, the party or Avatarhood. Those are the Codex's.

### The Abyss below

- **The levels** (ABYSS.DNG, 16896 bytes: 8 levels, then 64 rooms). Rooms: 16 to each pair of levels
  (`(z >> 1) * 16 + n`, U4_COMBC.C:428-431; ULT4.s:5796); none is an altar room (U4_COMBC.C:437). Already ported
  (`battle.ts:247-257`).
- **What differs below**: only magic weapons strike (weapon 11 and up, U4_COMBA.C:283-287; ported `combat.ts:178`);
  Y-up and Z-down fail (U4_SPELL.C:557, 587; ULT4.s:1951-1958; ported `magic.ts:149-152`); no stone to find
  (U4_SRCH2.C:121-127; ported); X-it and the level-1 ladder lead out to the mouth (dungeon audit's calls). No chests,
  orbs or traps; fountains on levels 1 and 5, fields on 2, 3 and 4.
- **The altars** (tile 0xB0), one question a level:

| Level | Altar(s) | Way down besides | The voice asks: what virtue stems from... | Answer | Stone |
|---|---|---|---|---|---|
| 1 | (5,5) | none | Truth | Honesty | blue |
| 2 | (7,3), (3,7) | a ladder at (1,1), into a closed pocket of level 3 (O4) | Love | Compassion | yellow |
| 3 | (5,5) | none | Courage | Valor | red |
| 4 | (1,1) | none | Truth and Love | Justice | green |
| 5 | (7,3), (3,7) | none | Love and Courage | Sacrifice | orange |
| 6 | (6,6) | none | Courage and Truth | Honor | purple |
| 7 | (1,1) | none | Truth, Love and Courage | Spirituality | white |
| 8 | (7,7) | none | "What Virtue exists independently of Truth, Love and Courage" | Humility | black |

  Use the stones (`C_0311`, U4_USE.C:92-146) on the altar's cell, in the corridor (not in a room): the question
  (D_01D6 + D_0284[z]); the answer typed and compared with the virtue's name (D_1E98[151 + z], whole word, 14
  letters); a wrong word "Hmm...No effect!" (an empty one, nothing). Then "The Voice says: Use thy Stone. Color:": a
  colour not held "You have none!", held but not the level's "Hmm...No effect!". Right: the altar's cell becomes a
  ladder down (0x20) and "The altar changes before thyne eyes!" - in the level held in memory only; the Abyss is read
  afresh on every entry, so every altar asks again (O6). On level 8 the right stone calls `C_31F4`, the Codex. Nothing
  is lost for a wrong answer. Apple: `use_stone_in_abyss` and `ask_virtue` (USE.s:183-245, 539-626), the same, matched
  on four letters.

### The Codex (`C_31F4`, U4_END.C:163-253; Apple END.s:46-240)

1. The party size is put aside and the party shown as one; "There is a sudden darkness, and you find yourself alone in
   an empty chamber." KEY7.EGA (the key) in the view.
2. **The Key of Three Parts** (all three bits, ST_KEY_T/L/C) or "Thou dost not have the Key of Three Parts." and out to
   the mouth. Else "You use your Key of Three Parts."
3. **"What is the Word of Passage?"** (`C_310F`, U4_END.C:107-143): typed, compared whole with D_1233 ("veramocor").
   PC: three tries, "Thy thoughts are not pure. I ask again." between; Apple one (END.s:99-114). Wrong: "Passage is
   not granted." and out to the mouth.
4. **Eight in the party** (the size put aside), or "Thou hast not proved thy leadership in all eight virtues." and out.
   Dead members count.
5. **Every virtue 0** (partial Avatarhood in all eight), or "Thou art not ready." and out. (One Eighth lost anywhere in
   the Abyss lands here: virtue audit D8.)
6. "Passage is granted." The view cleared; then **eleven questions** (D_0BDA, U4_END.C:11-23), each "The voice asks:"
   and a riddle: eight whose answers are the virtues in order (D_1E98[151 + n], whole names), three whose answers are
   truth, love and courage (D_161A). After each right answer a picture is drawn into the view **without clearing it**
   (D_1620's names: HONESTY, COMPASSN, VALOR, JUSTICE, SACRIFIC, HONOR, SPIRIT, HUMILITY, TRUTH, LOVE, COURAGE .EGA):
   each is one stroke of one figure - the eight virtues' lines and points, then the three principles' circles - so the
   eleven build the Codex's symbol (checked by overlaying the eleven files). After the eighth: "Thou art well versed in
   the virtues of the Avatar." A question failed (three tries PC, one Apple): "Thy quest is not yet complete." and out.
7. "The floor rumbles beneath your feet.", two shakes, then the last question (U4_END.C:228-251): if all eight virtues
   come from Truth, Love and Courage, "what is the one thing which encompasses and is the whole of" all three?
   **"infinity"** (D_147B). Failed: "Thou dost not know the true nature of the Universe." and out.
8. Then the ending (`C_3025`).

**Where a failure sends the party** (`C_2F9D`, U4_END.C:38-58; the Apple's `return_to_world`, END.s:426-460): to the
square of D_0BF0/D_0BFE (U4_END.C:32-33) by what failed, on foot, the party size restored, outdoors, the light out.

| Failed at | Sent to |
|---|---|
| The key, the Word, the party of eight, the virtues | the Abyss's mouth (0xE9, 0xE9) |
| Virtue question 1-8 | beside that virtue's town: the new game's start table (D_30DC/D_30E4), but Humility's row is 0xAC, not 0xAB (B2) |
| Truth, Love, Courage | beside the Lycaeum (0xD8, 0x6A), Empath Abbey (0x1D, 0x30), Serpent's Hold (0x91, 0xF3) |
| "infinity" | beside Lord British's castle (0x59, 0x6A) |

Nothing else is taken. The Abyss must be descended again: every altar and room comes back (O6).

### The ending (`C_3025`, U4_END.C:68-105; Apple END.s:241-396)

Four shakes; the infinity symbol (`Gra_17`, RUNE_5.EGA, U4_GRAPH.ASM:27-28) in the view; six pages of the voice
("The boundless knowledge of the Codex of Ultimate Wisdom is revealed unto thee." to "Return now unto thine own
world..."); the view cleared, the vertigo; STONCRCL.EGA (the stone circle) in the view; three pages (the circle, the
Ankh in hand, the gates); then "CONGRATULATIONS! Thou hast completed ULTIMA IV Quest of the AVATAR in <moves> turns!
Report thy feat unto Lord British at Origin Systems!" and **a loop for ever** (`while(1);`; the Apple's `halt: jmp
halt`). Nothing is saved; the game cannot go on; the player reboots, and the last save is where the party last quit.
The PC's pages wait a fixed time or a key (`C_2F7E`: `u_delay(15, 1)`); the Apple's wait for a key and play Rule
Britannia from the first page (END.s:262-263). The Apple opens a door picture (`anim_open_door`) where the PC shows
RUNE_5, and its own picture (`spk_WIN`) for the stone circle. Every line of it is in AVATAR.EXE (D_0C25-D_1087).

## 2. Bugs and oddities

**Bug**: a fault neither version meant - fixed in every mode. **Design**: as 1985 meant it, or a difference of
design - the owner's call (a rules row or a Story/Modern change).

### Bugs

| # | What | Where | Class | Fix |
|---|---|---|---|---|
| B1 | **Thrown out of the Codex, Britannia gets the Abyss's things.** `C_2F9D` sets the party outdoors and redraws the map but never loads OUTMONST.SAV, as leaving a dungeon does (`C_2747`, U4_MAP.C:107-112), nor closes the dungeon's file: the 32 slots of the Abyss's creatures stand for Britannia's, so its creatures and things - the ship the party came in, left at the isle - are gone. The Apple's `return_to_world` reloads ULT4 and calls `j_game_init` (END.s:433-453); what that reloads is to confirm in 9d. | U4_END.C:38-58 | Bug (PC) | Leave as `leaveDungeon` leaves (`g.outMonsters` back), every mode. |
| B2 | **Failing Humility's question lands the party in the sea.** The return table's Humility row is (0xBA, 0xAC), WORLD.MAP tile 0x01 (water) off Magincia, in both versions (U4_END.C:33, END.s:459 `$ac`); the new game's start for Humility is (0xBA, 0xAB), grass (TITLE_1.C:759, NEWGAME.s:405). The party on foot must wade out. | D_0BFE[7] | Bug (both) | 0xAB, every mode. |
| B3 | **"Honesty claim" for "Honestly claim"** in the dilemma of Honesty against Valor (string 0x02, D_0509, TITLE_1.C:60). The Apple prints "Honestly" (NEWGAME.s:1016); a PC slip. | TITLE.EXE file 0x4509, its fourth line | Bug (PC text) | A data patch on TITLE.EXE's text as read (`data/patches.ts`), listed in `fixing-1985.md`. |

### Oddities

| # | What | Where | Class | Proposed |
|---|---|---|---|---|
| O1 | **Tries at the Codex**: the PC three for the Word, each of the eleven and "infinity" (`C_310F`; U4_END.C:233-251); the Apple one (END.s:107-114, 163-174, 229-240). | | Design (differ) | Decision 4 |
| O2 | **How an answer is matched.** PC: the whole word (strnicmp 14-16) at the altars and the Codex. Apple: four letters (USE.s `compare_keywords_all`; END.s `answer_table` "HONE"..."INFI", 559-572), so "HONEYDEW" passes; the Word as its nine letters with anything after. | | Design (differ) | Moot in menus; Keyboard input: my call below |
| O3 | **The Apple's unused answer "SELF"** between COUR and INFI (END.s:228, 571): a twelfth question cut before release. | | Curiosity | Nothing |
| O4 | **Abyss level 2 has a plain ladder down at (1,1)** beside its two altars. Walked by 9c's reach test (corrected 2026-11-19): it leads only into a closed pocket of level 3 - its row 1 and column 1, the ladder back up the one way on - so Love's question cannot be skipped; and the way from the arrival (5,5) to the altars need not pass row 1 (the rooms lead round by (0,7) and column 1). See `fixing-1985.md`, "The Abyss (plan 9c)". | data, both | Design (1985's data) | Keep |
| O5 | **Two altars on levels 2 and 5**; either one, answered, is a way down. | data | Design | Keep |
| O6 | **The Abyss comes back whole**: an altar answered is a ladder only in the level held in memory (U4_USE.C:138; USE.s:227-233); out and in again, or thrown out of the Codex, every altar and room is new. | C_3E94 | Design (both) | Keep (the dungeon audit's decision 4: levels come back) |
| O7 | **The Codex asks the Word before it counts the party and the virtues** (U4_END.C:188-200; END.s:107-150), and the key before all. | | Design (both) | Keep |
| O8 | **The ending hangs** (`while(1)`; `jmp halt`), nothing saved. | U4_END.C:104; END.s:395 | Design (both) | The port's, as Ultima V's: a press after a moment goes back to the title (`story.ts:807-814`). Decision 6. |
| O9 | **The pages' pacing**: the PC's wait a time or a key (`C_2F7E`), the Apple's a key. | | Design (differ) | A key (the Apple's), as Ultima V's pages |
| O10 | **Music**: the Apple's towne tune from the story's page 0x2B and Rule Britannia over the ending; the PC is silent (the Upgrade's LARGE.XMI has both). | NEWGAME.s:110-114; END.s:262 | Design | Plan 11 places them; 9 leaves the cues |
| O11 | **The way back from the questions**: PC Escape at "Male or Female" (and an empty name) returns to the title; the Apple none. No way back in the gypsy's reading in either. | TITLE_1.C:868-885 | Design | The port's B back (askName/askAddress, as now); the reading as 1985 |
| O12 | **Initiate New Game overwrites the save** (PC C_2FB8; the Apple's roster). | | Design | The port keeps characters (Ultima V's title), as now |
| O13 | **The Avatar is their class's companion's record**: hit points, experience, MP, arms from PARTY.NEW; that companion never joins; Mariah moves to the class's slot. | TITLE_1.C:784-788 | Design (both) | Kept (`newGame.ts:82`, `town.ts` C_3F4A) |
| O14 | **A2fix's grammar pass** of the dilemmas (hast, mayst, ye, seeketh, thine, ken) and the Codex's first question ("thine every word"); the Apple's own slips ("THE ALTER", "THYNE"). | A2fix NEWGAME.s, END.s, USE.s | Text | Not taken: 1985's voice; only B3 |
| O15 | **The Apple's stack overflow when thrown out of the Codex** (A2fix "Stack overflow if kicked out of Codex": four `pla`, END.s:49-52) and its picture unpacker's page boundary bug. | | Apple's own | Nothing (not the port's) |
| O16 | **A2fix's third answer to "Male or Female"** (N, a neutral glyph). | README | Enhancement | Not taken: the port's Lady/Sir (`characterQuestions.ts:60`); PARTY.SAV's byte must stay 0x0B/0x0C for DOS |
| O17 | **The Word and "infinity" are never said whole.** The three lords each say one syllable in quotes ('ver' LYCAEUM.TLK, 'amo' EMPATH.TLK, 'cor' SERPENT.TLK); "infinity" is in no TLK - the eight runes of the elevations spell it (RUNE_n by INFINITY's letters, virtue audit section 3). A word menu of learnt words cannot offer either as Ultima V's rule stands. | | Design (the riddles) | Decisions 2 and 3 |

### Already decided (cite, do not re-open)

The bell, book and candle at the mouth, the skull cast in (+10, kept from the Apple's bug) and held aloft
(`fixing-1985.md` "Use", "The skull cast into the Abyss"); the stones outside a dungeon; Z-down's "Failed!" in the Abyss;
saves below ground (the PC's); the levels coming back (dungeon audit decision 4); an Eighth lost and its warnings (virtue
audit decisions 5 and D8); the karma wrap (an Eighth stays 0 under karma_inc).

## 3. Controller-first: each prompt as a menu

The spec: every prompt a menu, pad-only tests for each; word menus offer only words the party has learnt; outside
knowledge through Cheats' Add word. Keyboard input keeps typing, as the port's shrines and talk do (`shrine.ts:13-17`).

| Prompt | 1985 | The port (proposed) |
|---|---|---|
| Title | R, J, I typed | Ultima V's title menu (`game/titleMenu.ts`): Journey Onward, Create New Character, then the game's own line **Return to the view** (R, `TitleContent.line`), then the port's lines. |
| Name | typed, 11 letters | Ultima V's `askName` (`characterQuestions.ts:126`), as now: typed on a keyboard; on a pad "Type a name" (the letter picker, `menu.ts:1517`, or the device's keyboard), "Suggest a name", "Continue"; B on an empty name back to the title. |
| Male or Female | M, F | `askAddress` (`characterQuestions.ts:60`), as now: Lady or Sir by the d-pad, A takes, B back to the name; L/S or F/M typed. |
| The story's pages | a key a page | A or the d-pad's Right a page (a paragraph in Enhanced, `Intro.readPage`'s rule); Left back; B skips to the gypsy (the port's). |
| The gypsy's dilemma | A or B typed | Retro: as Ultima V's PC look (`intro.ts:757-764`): pad A answers A, pad B answers B, the keys A and B. Enhanced: as Ultima V's Standard stage (`intro.ts:777-810`): the d-pad lights a card - its answer white under it (`fx.choice`), the card shimmering (`fx.stage`'s fire on the card's rectangle) - A takes it; A or B typed as ever. No B back. |
| Enter the Abyss | E at the mouth | A's menu: Enter on the mouth's square (grey with "Can't!" as the note where a bit is missing); Use first there while one of the three is still to use (as Search first where something lies, `fixing-1985.md`). |
| An Abyss altar's question | typed virtue | Use, Stones (as now) on an altar of the Abyss; then "What virtue..." as a list of the eight virtues by their names (known from the start: `u4Lexicon.ts:46-48`), as the shrine's; B says nothing (1985's empty answer: no line). Then "Color:" as the altar room's key does: a list of the stones held (`use.ts altarRoomKey`); B nothing. A's menu puts "Use stones" first on an altar of the Abyss. |
| The Word of Passage | typed | Decision 2. |
| The eleven questions | typed | A list of eleven: the eight virtues and Truth, Love, Courage, in that order (the virtues known from the start; the principles are Lord British's topics, D_63B8, and are said aloud at every Abyss altar, so heard by the Codex). The same list for all eleven, so its order gives nothing away. B does nothing: the question stands (1985's empty answer is a wrong try; a pad's B should not throw a party out). |
| "infinity" | typed | Decision 3. |
| The ending's pages | a time or a key | A key a page; after the last, a moment, then a press goes back to the title (decision 6). |

**When a needed word is not learnt.** The virtues are always known; the principles are heard at the altars. The
Word's syllables and the runes are the two that can be missing: a save imported from DOS has no journal, so no
syllables heard (the lords must be asked again); and a party that skipped a lord. The way out is the spec's: Cheats'
Add word. **Ultima IV has no Cheats page yet**: the loose-ends plan's Pause menu leaves Cheats out
(`docs/superpowers/plans/2026-11-19-u4-loose-ends.md`, Task 5); Ultima V's `cheats.ts` is typed to its `Game`. Plan 9
gives Ultima IV a Cheats line on its Pause menu with Add word alone (the shared `letterPicker` and `g.words.learn` are
`GameCore`), and `u4Lexicon` answers to "veramocor" and "infinity" (its `more`, `u4Lexicon.ts:35`), so Add word takes
them: the Word marks its three syllables heard (the journal shows them), "infinity" is offered whole at the last
question. The runes' letters come from the virtues at 0 in PARTY.SAV, not the journal, so an imported save of an Avatar
has them.

## 4. The looks

**Ultima V's precedent** (`ui/standardPictures.ts:15-17`): "the title, the introduction, the gypsy's cards, the ending -
is shown in both looks as the game drew it: its own pixels in its own colours". What Enhanced changes is the words
(`ui/storyText.ts`): story pages set a paragraph at a time in the game's lettering (`fx.prose`), the gypsy's question
and answers set apart (`fx.choice`), the Standard look's stage (`fx.stage`). The chrome is the Standard copper where
the title's menu box is. Ultima V's ending in Enhanced is the same pictures with the words set anew (`story.ts:667-735`).

| Screen | Pictures (the player's files, read at run time) | Retro PC EGA | Enhanced Remastered |
|---|---|---|---|
| Title | TITLE.EGA, ANIMATE.EGA (LZW, read by `pictures.ts`); signature, frame orders, view map in TITLE.EXE (`titleExe.ts`); the view's script D_36E2 and base tiles D_00C8 (to read) | 1985's screen, as now (`titlePicture.ts`) | The same picture; the menu's box in copper, as Ultima V's title; the view's tiles in SHAPES.EGA as 1985 (its 19x5 is TITLE.EXE's map; the mirror already draws it in Remastered's art, `mirror.ts`, which the view could share - my call: 1985's tiles, as the precedent) |
| Story | TREE, PORTAL, OUTSIDE, INSIDE, WAGON, GYPSY, ABACUS (LZW) | the picture, the page in CHARSET at rows 19-24 | the picture; the page by `fx.prose` in the band under it |
| Gypsy | ABACUS, HONCOM, VALJUS, SACHONOR, SPIRHUM (LZW); the beads from ABACUS's own row 187 | 1985's: the cards at x 8 and 216, the dilemma in the text rows | the cards and abacus as 1985; the question and answers by `fx.choice`, each answer under its card; the card lit by `fx.stage`'s shimmer |
| Codex | KEY7, HONESTY ... HUMILITY, TRUTH, LOVE, COURAGE (RLE, AVATAR.EXE's) | in the view, built up, the voice in the message scroll | the same pixels in the view, the voice in Enhanced's log; the panel shows the Avatar alone |
| Ending | RUNE_5, STONCRCL (RLE) | in the view, the pages in the scroll | the same; or Ultima V's way, the pages as story pages over the picture (my call: the scroll, as 1985 puts them in play) |

- **New art: none needed.** Every picture is the player's. The Upgrade's 256-colour versions of AVATAR.EXE's pictures
  (`UPGRADE/KEY7.EGA` etc., GOG only) belong to plan 10's VGA look (`pictures.ts readPicture(.., 'vga')` reads them);
  TITLE.EXE's pictures have no VGA version.
- **The Codex's symbol** is drawn by eleven files over each other (section 1); the port must not clear between them.
- **`fx.choice`'s layout is Ultima V's** (`ui/storyText.ts:295-309`): answers in columns 6-126 and 190-310 at y 150-197
  (close to Ultima IV's cards at 8-104 and 216-312), but the question in a panel at x 106-214, y 4-104 - over the
  abacus and its beads (x 128-191, y 24-135). Ultima IV needs the question elsewhere (the band under the cards, or a
  page of its own before the choice): a small shared seam, the layout handed in by the game (Ultima V passes today's).

## 5. What exists and what is missing

| File | Has | Missing for plan 9 |
|---|---|---|
| `u4/game/title.ts` | The title drawn whole (C_0BCA), the two creatures animated, the tagline, Journey Onward and Initiate New Game (keys J, C), the copyright, the new game called (`title.ts:148-169`). Its own note: "Not yet: the opening (C_068C ...), the view (C_05A4) and the music". | The opening; the view and Return to the view (R); the music cues. |
| `u4/ui/titlePicture.ts` | The title composed from TITLE.EGA's pieces, the signature, the creatures' frames, `asResource`. | The opening's pieces one at a time (the same copies in steps). |
| `u4/data/titleExe.ts` | Signature, creatures' frames, the gypsy's gifts, the start table, the view's map. | D_2EE6's 67 strings (file 0x6EE6), D_30CA (0x70CA), D_3012 bead rows (0x7012), D_307E card files (0x707E), the view's script D_36E2 (0x76E2) and base tiles D_00C8 (0x40C8); the text patch (B3). |
| `u4/data/pictures.ts` | All 13 LZW pictures and AVATAR.EXE's RLE ones; the Upgrade's. | Nothing. |
| `u4/game/newGame.ts` | Name (askName), Lady/Sir, the mirror in Remastered, Thine Adventure; `gypsy()` - C_2C12's rounds and gifts behind a `pick` callback, tested; `readingFor`; `newParty` (C_2E04). **The gypsy stubbed**: a menu of the eight virtues ("Thy Virtue": the virtue, the class, the town) stands in, the chosen virtue winning every question it meets, the rest by chance (`newGame.ts:164-165, 177-187`). | The 24 story pages and the moongate (C_2883); the cards and beads (C_2C12's screen); the farewell pages (0x42, 0x43); decision 1. |
| `u4/game/mirror.ts` | Plan 8g's mirror at the new game (Remastered only), in the title's view. | Nothing; the view's animation could share its square drawing. |
| `u4/data/codexText.ts` | D_1233 (the Word), D_161A (principles), D_147B ("infinity"); `syllables()`, `runeLetter()`. | The rest of the endgame's text: D_0BDA's eleven questions, the Codex's lines D_0C0B-D_15E4, the altars' D_01D6, D_0221, D_024A, D_025C, D_0284, the return table D_0BF0/D_0BFE (with B2), D_1620's picture names. |
| `u4/game/journal.ts`, `journalPages.ts` | The Word's syllables heard by principle (`journal.ts:40-41, 152`), each elevated virtue's rune letter (`journalPages.ts:110, 124`). | Nothing; the Codex reads them (decisions 2, 3). |
| `u4/game/u4Lexicon.ts` | Keywords, topics, mantras, the virtues known from the start, Lord British's topics (truth, love, courage). | "veramocor", "infinity" as answerable (for Add word). |
| `u4/game/town.ts` | `enter`: the mouth says "Enter / Not open yet." (`town.ts:88-93`), never goes in. | C_3FB9: the six bits, "Can't!", the name, `enterDungeon`. |
| `u4/game/use.ts` | Bell, book, candle at the mouth (the bits); the skull; stones in an altar room (the key); on any corridor altar "Hmm...No effect!" (`use.ts:111-114`). | C_0311 at 0x18: the virtue list, the stone list, the altar to a ladder, level 8 to the Codex. |
| `u4/game/dungeon.ts`, `dungeonPlay.ts`, `battle.ts`, `combat.ts`, `magic.ts`, `search.ts`, `levelMap.ts`, `corridorView.ts`, `saves.ts` | The Abyss as a dungeon: ABYSS (0x18) and its file, the 64 rooms' index, no altar rooms, magic weapons only, Y-up/Z-down "Failed!", no stone, the map's record, Doom's corridor in Remastered, saves below. | Nothing for its levels; an Abyss reach test (O4). |
| (none) | - | The Codex (C_31F4, C_310F), the way out (C_2F9D with B1, B2), the ending (C_3025) and back to the title; a dev start below the eighth altar; Ultima IV's Cheats page with Add word. |
| Shared: `game/intro.ts`, `game/story.ts`, `ui/storyText.ts`, `ui/screen.ts` | Ultima V's gypsy (`dilemma`, `chooseBowl`), its pages (`readPage`), its ending (`closingPages`, `proclamation`, the reload), `fx.prose`/`choice`/`stage` (`io.ts:347-380`, `screen.ts:958-1000`). | `setChoice`'s layout as a parameter (section 4). The rest is used as it is. |

## 6. Proposed split

Each ends playable or testable. 9a and 9b can run beside 9c; 9d needs 9c.

1. **9a, the title's opening and the view.** `titleExe.ts` reads D_36E2 and D_00C8; `title.ts` plays C_068C (its
   pieces in steps, a key cutting each short) and the view (C_05A4, C_041A's script, C_034D's flow) as `opening` and
   `attract`; Return to the view as the game's R line. Both interfaces, 1985's pixels. Ends **testable**: the script's
   frames against the decompile's rules, the opening's steps, a pad-only test (title, R, the view, any press back).
   Upstream: none.
2. **9b, the story and the gypsy's cards.** `titleExe.ts` reads the 67 strings and the card and bead tables, with B3's
   patch; `newGame.ts` plays the 24 pages and the moongate (C_2883), the seven dilemmas on the cards with the beads
   (the existing `gypsy()` with a `pick` that asks), the farewell pages; decision 1's choice line; Retro 1985's screen,
   Enhanced `fx.prose`/`fx.choice`/`fx.stage`. Ends **playable**: Initiate New Game to Britannia through the gypsy;
   pad-only tests in both interfaces (A/B in Retro, d-pad and A in Enhanced; B skipping the story).
   Upstream: **[shared]** `setChoice`'s layout handed in by the game (`ui/storyText.ts`, `ui/screen.ts`, `io.ts`
   `choice`), Ultima V passing today's columns and question box, its behaviour unchanged.
3. **9c, the Abyss.** The endgame's text reader (section 5's D_ list) beside `codexText.ts`; Enter at the mouth
   (C_3FB9); the altars (C_0311 at 0x18) with their two lists; A's menu at the mouth and on an altar; level 8's altar
   handing to a Codex stub. A reach test walks the Abyss level by level, each altar opened in turn (and confirms O4).
   Ends **playable**: from the mouth, the three used, down all eight levels to the last altar. Upstream: none.
4. **9d, the Codex and the ending.** C_31F4 and C_310F with decisions 2-4; C_2F9D with B1 and B2; C_3025's pictures and
   pages, then back to the title (decision 6); the Codex's symbol built in the view; Ultima IV's Cheats page with Add
   word on the loose-ends plan's Pause menu, and the two words in `u4Lexicon`; a dev start below the eighth altar with
   everything the Codex asks; `fixing-1985.md`'s "Creation and the end" section. Ends **playable**: the endgame from
   that start; pad-only tests for every question, each failure's square, the ending's return to the title.
   Upstream: none (the Cheats page is Ultima IV's own, as its Pause menu).

## 7. Decisions for the owner

1. **The gypsy, or a choice of virtue.** 1985 never lets the player choose: the cards decide. The port now asks for the
   virtue from a menu. (a) The gypsy's seven questions in every mode, the menu gone; (b) the gypsy in Classic; Story and
   Modern offer, before the reading, "Consult the gypsy" or "Choose thy virtue" (today's menu, the chosen virtue winning
   each of its questions); (c) both offered in every mode. (a) is 1985's; (b) keeps Classic as 1985 and gives a
   player who wants a class the class, as many later Ultimas' fans expect; (c) makes Classic's creation not 1985's.
   *Recommended: (b).*
2. **The Word of Passage in a menu** (O17: never said whole). (a) Built from the syllables heard: three lists in turn,
   first, second, third, each of the syllables the party has heard ('ver', 'amo', 'cor'), the order the player's - the
   riddle 1985 set (three lords, one syllable each); (b) the whole word learnt once all three syllables are heard, and
   offered alone; (c) the whole word only by Add word or typing. (a) keeps the riddle (the order) with only heard
   things on offer; (b) answers it for the player (a list of one); (c) leaves a pad player stuck without a cheat.
   *Recommended: (a).*
3. **The last answer, "infinity"** (O17: no one says it; the eight runes spell it, and a party at the Codex has seen
   all eight). (a) Spelt from the runes: a list of the letters the runes have shown (I, N, F, T, Y), eight picks and
   Done, each pick shown as it is made - the runes' riddle kept, nothing on offer not seen; (b) "infinity" learnt as a
   word when the eighth rune is seen, offered in the eleven's list; (c) Add word only. (a) asks the player to have read
   the runes, as 1985 did; (b) is one new word in a list - the riddle given away; (c) as 2(c). *Recommended: (a)*; Add
   word's "infinity" offered whole at the top of the list.
4. **Tries at the Codex** (O1). (a) Classic the Apple's one try; Story and Modern the PC's three; (b) the PC's three in
   every mode; (c) the Apple's one in every mode. A wrong answer means the whole Abyss again (O6), and a menu adds the
   mis-press 1985's typing did not have. (a) is the spec's rule (Classic the Apple's design); (b) is kinder in Classic.
   *Recommended: (a).*
5. **The title, cards and ending in Enhanced Remastered.** (a) Ultima V's precedent: 1985's own pictures in both looks,
   Enhanced setting the words anew (`fx.prose`, `fx.choice`) and lighting the cards (`fx.stage`); no new art; (b) as
   (a), and the Upgrade's 256-colour Codex and ending pictures in Remastered where the player has them (GOG only); (c)
   new art for the cards, the abacus and the ending, drawn by code. (a) is what Ultima V does and costs nothing; (b)
   mixes 256-colour pictures with TITLE.EXE's EGA ones and differs by store; (c) is a new artwork set for screens seen
   once. *Recommended: (a).*
6. **After the ending.** (a) As Ultima V's port: the last page, a moment, then a press goes back to the title; the
   character's save is as it last was (the autosave on the Abyss's eighth level), so Journey Onward goes back below and
   the ending can be seen again; (b) the character marked complete (the moves and the date in the port's additions
   beside PARTY.SAV, its card saying so), Journey Onward showing the last page again; (c) play goes on in Britannia
   after the ending. (a) is the precedent and needs nothing new; (b) keeps a record of the deed but a finished
   character can no longer be played; (c) contradicts the story (the Avatar goes home). *Recommended: (a).*

**Not decisions (bugs, every mode):** Britannia's things back after the Codex (B1); Humility's return square on land
(B2); the second dilemma's "Honestly" as a text patch (B3).

**My calls** (say if any should be a decision):

- The new game's order: name, Lady or Sir, the mirror (Remastered), Thine Adventure, then the story, the gypsy and the
  farewell pages (Ultima V's order: its appearance and Adventure before its gypsy).
- The story: a key a page (a paragraph in Enhanced), Left back, B skips to the gypsy; no "Introduction" line on the
  title (1985 tells the story only at Initiate).
- The gypsy's answers as Ultima V's per look: Retro pad A answers A and B answers B; Enhanced the d-pad and A. No back
  within the reading (1985's).
- Return to the view as the title's R line; left idle, the title goes to the view (the engine's `idleKey`; 1985 waits).
  The view drawn in SHAPES.EGA's tiles in both looks, as the title's precedent.
- The Abyss comes back whole on each entry (O6, the dungeons' decision 4); the level-2 ladder kept (O4).
- At an Abyss altar B says nothing and nothing happens (1985's empty answer); Use spends its turn as 1985's CMD_Use.
- At the Codex B does nothing; the panel shows the Avatar alone until the party is sent out (the size restored).
- Keyboard input types every answer, as 1985: matched on four letters as the port's shrines and talk (the Apple's),
  the Word whole (both).
- The failure squares as 1985's (B2's row fixed); nothing else taken.
- The pages wait for a key (the Apple's, O9); the ending in the view and the scroll as 1985, in both interfaces.
- The Codex's and the ending's pictures in the view, the eleven built up uncleared; the Upgrade's versions with plan
  10's VGA look; CGA's `.PIC`s with plan 10.
- Only B3 of the text fixes; 1985's grammar kept (O14); Lady and Sir only (O16).
- The music cues left for plan 11 (the towne tune from the story's page 0x2B, Rule Britannia at the end, as the Apple).

## 8. The owner's answers (2026-11-19)

All six recommendations taken, and the "My calls" stand:

1. (b): the gypsy's seven questions in Classic; Story and Modern offer, before the reading, "Consult the gypsy" or
   "Choose thy virtue" (the chosen virtue winning each of its questions).
2. (a): the Word of Passage built from the syllables heard, three lists in turn, the order the player's.
3. (a): "infinity" spelt from the letters the runes have shown, eight picks and Done; Add word offers it whole.
4. (a): at the Codex, Classic the Apple's one try, Story and Modern the PC's three.
5. (a): 1985's own pictures in both looks, Enhanced setting the words anew; no new art.
6. (a): after the ending, back to the title; the save as it last was.

B1-B3 are fixed in every mode.
