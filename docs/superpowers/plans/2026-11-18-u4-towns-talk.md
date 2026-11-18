# Ultima IV Towns and Talk Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (the owner chose inline execution for plans 1 and 2) to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The party enters Britannia's sixteen castles, towns and villages, walks among townsfolk who move as the 1985 game moves them, opens and jimmies doors, climbs Lord British's castle, talks to anyone with word menus of what it has learnt, takes companions into the party (JOIN), gives to beggars, answers the humility questions, and is levelled and healed by Lord British.

**Architecture:** Ultima IV's rules go in new files under `web/src/u4/game/` (towns, townsfolk, talk, Lord British), ported routine by routine from u4-decompiled (each function's comment naming its routine). The engine's word learning (`game/words.ts`) and speech box (`game/speech.ts`) are Ultima V's today; one upstream PR (G) makes them every game's, behind a lexicon and a speaker port, so Ultima IV's talk reads and learns as Ultima V's does. `U4Play` gains a building mode beside the world.

**Tech Stack:** TypeScript 5.6, Vitest 5, Vite 7.

**Spec:** `docs/superpowers/specs/2026-11-17-ultima4-port-design.md` (order of work step 3; Rules; Learning words; Quality-of-life mapping). Built on plan 2 (`docs/superpowers/plans/2026-11-18-u4-cutover.md`, done). Routine map: this plan's "Sources" section.

## Global Constraints

- Downstream of ultima5: a change to a file ultima4 shares with ultima5 goes upstream first as its own PR (behaviour-preserving, U5's suite green), merged here with `git merge ultima5/main` (or its branch ahead of review, as with #30, #31). Ultima IV's own code is new files under `web/src/u4/`.
- Nothing of the game ships: talk, names and replies are read from the player's TLK files and AVATAR.EXE at run time; tables written into the port are facts, each cross-checked against the player's AVATAR.EXE in a test.
- Controller-first: every prompt is a menu; a pad-only test for each new prompt. Word menus offer only words the party has learnt (spec anti-goal: no free-typed words in play; a keyboard player types as in Ultima V's keyboard input).
- Each routine ported names its source routine in its comment (`C_A4B4`, `CMD_Talk`).
- A fault neither version meant is fixed in every mode and listed in `docs/fixing-1985.md`; a difference of design (PC vs Apple II) that changes how the game plays is brought to the owner before it lands.
- Before each commit, in `web/`: `npx tsc --noEmit`, `npm run lint`, `npm run format:check`, `npx vitest run`, `npm run test:u4`.
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; PR bodies with `🤖 Generated with [Claude Code](https://claude.com/claude-code)`.

## For the owner first: two decisions

**1. Conversation (the spec asks for this proposal before the step is built).** Talk works as Ultima V's does, with Ultima IV's fixed topics:

- Talking opens with "You meet <look>." (and, half the time, "<He> says: I am <name>." as C_A4B4 does), then the **Your interest?** menu, in the speech box beside the townsman with the Dialog setting on Play, in the log on Classic, exactly as Ultima V.
- Its lines: **Name, Look, Job, Health** (Ultima IV's standard topics, always offered: the manual tells every player of them), then **the townsman's own two words, once the party has learnt them** (labelled with the whole word as heard - "Virtue" for the file's `VIRT` - matched on four letters as the 1985 game matches), then **Join** and **Give** (fixed topics, always offered), and **Take leave** last. Lines whose answer has been heard are dimmed, as Ultima V dims them. B takes leave.
- A question (the TLK's) is a **Yes / No** menu; the humility questions' karma follows C_A163, including its once-per-16-moves rule.
- **Give** asks "How much?" with the engine's number dial (0-99, as the original's two digits).
- **Learning words**: what a townsman says is scanned for the words Ultima IV answers to (every TLK's two keywords, the standard topics, the virtues, Lord British's topics), as Ultima V scans its replies; a keyboard player types as Ultima V's keyboard input does.
- **Lord British** has his own menu: **Help, Health**, and the topics of his list (D_6FF0: name, look, job, truth, love, courage, the virtues...) the party has learnt, and Take leave.

**2. Ultima V's files in this repository.** The spec's merge discipline says Ultima V-only files are deleted (a modify/delete conflict is a one-word resolution). Plan 2's task 8 ruled the other way - kept unreached, no conflicts at all - and that ruling is recorded but not yet yours. This plan does not touch them; tell me which you want and I will follow it from here.

## Review Focus

1. A hostile townsman (`movement` 0xff: one who cried "On guard! Fool!") before combat exists (plan 4): reaching the party must not crash or hang the loop - it says "Attacked by <name>!" once and stays put.
2. Leaving a town by any edge, including from the castle's second floor and on horseback: the party is back at the place's square in Britannia with Britannia's creatures as they were (OUTMONST), never inside the town's map.
3. A save made or autosaved while in a town: Journey Onward must not strand the party in a town whose map was not saved; the 1985 game puts a loaded party outdoors (main forces `_loc = 0`) and so does the port.
4. Talking to a square with no one, a counter, or a merchant (shops are plan 5): "Funny, no response!" or "Not yet" - never an exception.
5. A JOIN with eight in the party already, or of a companion already in it: refused as the original refuses (its slot-31 and class checks), never a ninth member.

---

## Sources (routine map)

Under `reference/u4-decompiled/SRC/`.

- **Entering**: `CMD_Enter` (U4_EXPLO.C:122, places D_0844/D_0864 = AVATAR.EXE's `places`), `C_3F4A` (towne: party at 1,15; companion in slot 31 cleared if already in the party), castle branch (party at 15,30, `_z = 0`), `C_3E30` (OUTMONST.SAV saved, the ULT's 0x500 bytes loaded, the TLK opened). Location numbers U4_LOC.H: 1-4 castles (1 Lord British's), 5-12 towns, 13-16 villages.
- **Leaving**: `C_2747` (U4_MAP.C:107: OUTMONST back, party at out_x/out_y, raycast on; the Hythloth exit's balloon at 0xE9,0xF2) when a step takes x or y outside 0-31 (C_2B19 and fellows).
- **Town view**: `C_3B83` (U4_ANIM.C:309: 11x11 of the 32x32 map, 0x04 outside it; the wind shown; the moons not stepped).
- **Doors and floors**: `CMD_Open` (U4_EXPLO.C:305: east/west only; 0x3B to 0x3E, closed again by `C_431D` after 5 turns), `CMD_Jimmy` (:339: 0x3A to 0x3B, a key used), `CMD_Klimb`/`CMD_Descend` (:366/:393: Lord British's castle, LCB_1.ULT/LCB_2.ULT on 0x1B/0x1C; Descend at y 2 into Hythloth - the dungeons' plan).
- **Townsfolk**: `C_5834` → `C_5293` (U4_NPC.C:167: per slot by `_var`: 0 stays, 1-0x7f wanders, 0x80-0xfe follows, 0xff attacks), `C_51A7` (:129), `C_4E94` (:12: bounds, other people, the party, 25% not back to where it was, C_2999 for tiles under 0x80). They move after the party's turn (U4_MAIN.C C_1C53).
- **Talk**: `CMD_Talk` (U4_TALK.C:393), `C_A4B4` (:248: the record, turn-away / "On guard! Fool!", the topics D_2A90 matched on 4 letters, the question), `C_A163` (:57: Yes/No, humility), `TLK_join` (:159), `TLK_give` (:199: beggars, 0x58), karma helpers U4_UTIL.C:55/67.
- **Lord British**: `C_E59B` (U4_LB.C:227), `C_E4C3` (:202: levels), `C_E37E` (:134: his topics D_6FF0 and answers D_7028), `C_E21E` (:78: help), death's return `C_0EB1` (U4_UTIL.C:310).
- **Merchants**: talking across a counter (0x60-0x7E) to a 0x52 beyond is a shop (U4_TALK.C:412) - plan 5.

---

### Task 1: Upstream PR G - words and the speech box for any game

**Files (ultima5 worktree `.worktrees/words-core`, then merged here):**
- Modify: `web/src/game/words.ts` (`Vocabulary`, `answerable`, `learn`), `web/src/game/cmds.ts` (`saysWord` moved out), `web/src/game/speech.ts`, `web/src/game/merchantSpeech.ts`, `web/src/game/game.ts` (sets Ultima V's lexicon and speaker), `web/src/game/gameCore.ts`
- Create: `web/src/game/lexicon.ts` (the seam), `web/src/game/saysWord.ts`, `web/src/game/ultima5Lexicon.ts` (Ultima V's answer set, its starting words)
- Test: `web/tests/lexicon.test.ts`; the fence in `gameCore.test.ts` gains `words.ts`, `speech.ts`, `saysWord.ts`

**Interfaces:**
- Produces: `interface Lexicon { answerable(): Set<string>; startingWords: readonly string[] }`; `useLexicon(l: Lexicon): void`; `lexicon(): Lexicon`; `Vocabulary.learn(g: GameCore, text: string): number` reading `lexicon().answerable()`; `saysWord(word: string, typed: string): boolean` in `saysWord.ts`; `interface Speaker { at(): { dx: number; dy: number }; redraw(): void; animate(): () => void }`, `useSpeaker(s: Speaker | null)`, and speech.ts's exports taking `GameCore`. Ultima V's `Game` sets `useLexicon(ultima5Lexicon(g.data))` and its speaker, with exactly the calls it makes today.

- [ ] **Step 1:** Map with the compiler as PRs D and F did: retype `Vocabulary.learn`, speech.ts's exports to `GameCore`; list each error.
- [ ] **Step 2:** Write `lexicon.test.ts`: `it('learns only what the game in use answers to')` - a test lexicon `{ answerable: () => new Set(['VIRTUE']), startingWords: [] }`, `learn(g, 'Virtue and honour')` returns 1, `knows('VIRTUE')` true, `knows('HONOUR')` false; `it('begins with the game’s starting words')`; `it('Ultima V’s answers are as before')` - `ultima5Lexicon(data).answerable()` equals today's `answerable(g)` set for the test game. Run: FAIL (no `lexicon.ts`).
- [ ] **Step 3:** Implement the seam; move `KNOWN_FROM_THE_START`, `answerable`'s DATA.OVL tables and `townsfolkSaying` into `ultima5Lexicon.ts`; `saysWord` into its own module (cmds.ts re-imports it).
- [ ] **Step 4:** speech.ts: `speaker()`, `putAway`'s `updateFrame` and `waitHere`'s `animating` through the `Speaker`; Ultima V's filled in `playHooks.ts`'s neighbour (its own module) with today's calls.
- [ ] **Step 5:** Full U5 suite, nodata, tsc, lint, format, build; browser: a talk with Dialog on Play and on Classic, a word learnt, the speech box paged. Expected: the same counts as main plus the new tests.
- [ ] **Step 6:** Notes (`docs/upstream-words-core-notes.md`), PR to ultima5 with the details the U5 session needs, merge the branch here, commit.

### Task 2: Entering and leaving a place; the town view

**Files:**
- Create: `web/src/u4/game/town.ts`, `web/tests/u4/town.test.ts`
- Modify: `web/src/u4/game/play.ts` (a building mode), `web/src/u4/game/view.ts` (`townWindow`), `web/src/u4/game/game.ts` (`town: TownState | null`)

**Interfaces:**
- Consumes: `readTown(data): { map: Uint8Array; npcs: Npcs }` (u4/data/maps.ts), `readTalk` (u4/data/talk.ts), `exe.places`, `exe.placeNames`.
- Produces: `PLACE_FILES: readonly string[]` (16 base names by location 1-16: LCB, LYCAEUM, EMPATH, SERPENT, MOONGLOW, BRITAIN, JHELOM, YEW, MINOC, TRINSIC, SKARA, MAGINCIA, PAWS, DEN, VESPER, COVE); `interface TownState { map: Uint8Array; talk: (TalkRecord | null)[]; floor: 1 | 2; door: { x: number; y: number; turns: number } | null }`; `placeAt(exe, x, y): number` (1-32, 0 none); `enter(g: U4Game, say): boolean` (CMD_Enter for locations 1-16; dungeons and shrines say they are not open yet); `leave(g: U4Game, say): void` (C_2747); `townWindow(map, cx, cy): Uint8Array` (C_3B83, 0x04 outside).

- [ ] **Step 1: Tests** `it('enters Britain from its square: on its west edge at 1,15, Britannia’s creatures kept')`, `it('enters Lord British’s castle at 15,30 on its first floor')`, `it('leaves by any edge back to the place’s square, Britannia’s creatures as they were')`, `it('clears the companion’s place in a town whose companion is in the party already')`, `it('shows grass beyond the town’s edge')`, `it('names every place file and finds it in both copies')`, `it('says the dungeons and shrines are not open yet')`, `it('takes up a save made in a town outside the place, as the 1985 game does')` (Review Focus 3). Run: FAIL.
- [ ] **Step 2:** Implement `town.ts` and `townWindow`; `U4Play` draws the town (no moons stepped, the wind shown), offers **Enter** where the party stands on a place (A menu, and the keyboard's E), and leaves at the edge. Saves: `canAutosave` stays outdoors-only; Journey Onward into a save made in a town puts the party at the place's square outside (Review Focus 3: the original's own rule).
- [ ] **Step 3:** Run the tests: PASS; browser: enter Britain, walk, leave by each edge.
- [ ] **Step 4:** Commit `Ultima IV's towns: entering, leaving, the town view (plan 3, task 2)`.

### Task 3: Doors, keys and the castle's floors

**Files:** Modify `web/src/u4/game/town.ts`, `play.ts`; Test `web/tests/u4/doors.test.ts`

**Interfaces:**
- Produces: `open(g, dir: Dir, say): void` (CMD_Open), `jimmy(g, dir: Dir, say): void` (CMD_Jimmy), `closeDoor(t: TownState): void` (C_431D, called at each turn's end), `klimb(g, say)`, `descend(g, say)` (CMD_Klimb/CMD_Descend; into Hythloth: not open yet).

- [ ] **Step 1: Tests** `it('opens a door east or west, and it shuts again after five turns')`, `it('says Not Here! north and south, as the PC did')` (see Step 3), `it('jimmies a locked door with a key, and says No keys left! without')`, `it('climbs to the second floor on the ladder up, and down again')`, `it('keeps the party’s square on a change of floor')`. Run: FAIL.
- [ ] **Step 2:** Implement; the A menu offers Open / Jimmy (with the direction of the door beside) and Klimb / Descend on a ladder; the keyboard's O, J, K, D ask a direction as Ultima V's do.
- [ ] **Step 3: Fix pass for doors.** Read the Apple II's `documented` source and the remaster's `fixed` list for Open: if the Apple opens north and south too, that is a difference of design - bring it to the owner (rules table row or fix); record the finding in `docs/fixing-1985.md` either way.
- [ ] **Step 4:** PASS; commit `Ultima IV's doors and the castle's floors (plan 3, task 3)`.

### Task 4: The townsfolk's moves

**Files:** Create `web/src/u4/game/townsfolk.ts`; Test `web/tests/u4/townsfolk.test.ts`; Modify `play.ts` (after the party's turn)

**Interfaces:**
- Produces: `moveTownsfolk(t: TownState, npcs: Npcs, party: { x: number; y: number }, rand: (mask: number) => number): { attacker: number | null }` (C_5293 with C_51A7 and C_4E94).

- [ ] **Step 1: Tests** `it('leaves those who stand (movement 0) where they are')`, `it('wanders within the town, never onto a wall, another, or the party')`, `it('follows the party when its movement is 0x80 or more, stopping beside it')`, `it('says who attacks, once, for a hostile beside the party')` (Review Focus 1), `it('steps back where it came from only one time in four')`, `it('keeps every move inside 0-31, whatever the random numbers')`. Run: FAIL.
- [ ] **Step 2:** Implement; the play loop runs it after `endTurn` in a building, the attacker said ("Attacked by <name>!") and left standing until plan 4.
- [ ] **Step 3:** PASS; browser: Britain's people walking; commit `Ultima IV's townsfolk move (plan 3, task 4)`.

### Task 5: Talk

**Files:** Create `web/src/u4/game/talk.ts`, `web/src/u4/game/u4Lexicon.ts`; Modify `game.ts` (`words: Vocabulary`), `saves.ts` (`words`), `play.ts` (Talk offer, T key); Test `web/tests/u4/talk.test.ts`, `web/tests/u4/talkpad.test.ts`

**Interfaces:**
- Consumes: `Vocabulary`, `useLexicon`, `Speaker` (Task 1); `choose`, `amount` (menu.ts); `readTalk` records.
- Produces: `talkTo(g: U4Game, dir: Dir): Promise<void>` (CMD_Talk, C_A4B4); `interestMenu(g, rec, heard): Promise<Topic | 'join' | 'give' | 'bye'>`; `question(g, rec): Promise<void>` (C_A163); `u4Lexicon(data: U4Data): Lexicon` (every TLK's two keywords, NAME LOOK JOB HEALTH JOIN GIVE BYE, the virtues, Lord British's topics); `karmaUp(p, v, n)`, `karmaDown(p, v, n, say)` (U4_UTIL.C:55/67: 0 stays 0 going up, 99 at most; down from 0 is 99 and "Thou hast lost an Eighth!", 1 at least).

- [ ] **Step 1: Tests** (`talk.test.ts`): `it('meets the townsman: You meet <look>, and half the time his name')`, `it('answers Name, Look, Job and Health as C_A4B4 prints them')`, `it('offers his own two words only once learnt, matched on four letters, labelled as heard')`, `it('asks the question after its topic, and Yes or No answers it')`, `it('lowers humility by 5 for a boast, raises it by 10 for modesty once in 16 moves')`, `it('turns away, or cries On guard! Fool! and turns hostile, by the record’s chance')`, `it('learns the words the game answers to from what is said')`, `it('says Funny, no response! where no one with a conversation stands')` (Review Focus 4), `it('keeps the karma helpers’ rules: an Eighth lost from 0, 99 at most')`. `talkpad.test.ts`: `it('talks by controller alone: Talk, a direction, Job, a learnt word, the question, Take leave')`. Run: FAIL.
- [ ] **Step 2:** Implement per the conversation proposal (owner's decision 1); words saved with the game (`saves.ts` gains `words?: WordData`, the version stays 1: older saves have none).
- [ ] **Step 3: Fix pass for talk** against the Apple II source and the fixed list (keyword matching, the question's trigger, turn-away); record in `docs/fixing-1985.md`, owner for design differences.
- [ ] **Step 4:** PASS; browser: a talk in Britain, a word learnt and asked; commit `Ultima IV's talk as word menus (plan 3, task 5)`.

### Task 6: JOIN and GIVE

**Files:** Modify `web/src/u4/game/talk.ts`; Test `web/tests/u4/join.test.ts`

**Interfaces:**
- Produces: `join(g, rec, slot): string` (TLK_join: the companion of the town's class, not the Avatar's; the virtue's karma 40 or more, or 0 for an Eighth; 100 x (party + 1) hit points at least; the party member from PARTY.SAV's characters swapped in at `size`, slot 31 cleared); `give(g): Promise<void>` (TLK_give: beggars only, 0-99 gold, compassion +2 once in 16 moves).

- [ ] **Step 1: Tests** `it('lets the town’s companion join an Avatar honest enough and strong enough')`, `it('refuses: I cannot join thee / not <virtue> enough / not experienced enough, as the original orders them')`, `it('never takes a ninth, nor one already in the party')` (Review Focus 5), `it('shows the new member in the party’s panel')`, `it('gives a beggar gold, once a compassion gain in 16 moves')`, `it('says Thou hast not that much gold! and takes none')`, `it('keeps his gold from anyone not a beggar')`. Run: FAIL.
- [ ] **Step 2:** Implement; Give's amount by the engine's dial; the party's panel shows up to eight (task 7 of plan 2).
- [ ] **Step 3:** PASS; commit `Ultima IV's JOIN and GIVE (plan 3, task 6)`.

### Task 7: Lord British

**Files:** Create `web/src/u4/game/lordBritish.ts`; Modify `web/src/u4/data/avatarExe.ts` (his topics and answers, D_6FF0/D_7028, at their offsets in AVATAR.EXE, found and pinned by test), `talk.ts` (tile 0x5E with a conversation goes to him); Test `web/tests/u4/lordBritish.test.ts`

**Interfaces:**
- Produces: `lordBritish(g: U4Game): Promise<void>` (C_E59B); `levelFor(xp: number): number` and `levelUp(p): string[]` (C_E4C3: 100 x (1 + doublings of 100 within XP), at most 8; str/dex/int up 1-8, 50 at most); `helpFor(p): number` (C_E21E's rule, first that holds, the index of his advice); `AvatarTables.lbTopics: string[]`, `lbAnswers: string[]`.

- [ ] **Step 1: Tests** `it('meets the Avatar the first time with his welcome, and levels no one then')`, `it('levels each member whose experience has doubled, to eight at most')`, `it('heals the party on Health, the dead staying dead')`, `it('raises a dead Avatar: Thou shalt live again!')`, `it('gives the help C_E21E’s first holding rule names')`, `it('answers his topics from AVATAR.EXE, offering those the party has learnt')`, `it('reads his topics at their place in both copies')`; pad test: `it('asks Lord British for help and health by controller alone')`. Run: FAIL.
- [ ] **Step 2:** Implement; his menu as the proposal says; the long answers paged (C_E3D2's pauses become the speech box's pages).
- [ ] **Step 3: Fix pass** (C_E21E's AND/OR of the karmas: the Apple II's intent) - record, owner for a design difference.
- [ ] **Step 4:** PASS; browser: climb to the second floor, meet him; commit `Lord British: levels, healing, help (plan 3, task 7)`.

### Task 8: The plan's checks and the record

- [ ] **Step 1:** Full checks (both games' suites, test:u4, nodata, tsc, lint, format, build); a browser playthrough: a new game, Britain entered, a word learnt from a townsman and asked of another, Iolo joined in his town (or refused for good reason), Lord British met, levelled, healed; Journey Onward after a reload.
- [ ] **Step 2:** `docs/fixing-1985.md` holds every fix-pass finding of tasks 3, 5 and 7 with its decision; plan 3's Progress section records rulings; commit and push.

---

## Progress (2026-11-18)

- **Task 1 done** (upstream PR G, ultima5 #32, open; merged here ahead of review, `416c034`): the words and the speech
  box every game's - `game/lexicon.ts` (`Lexicon`, `useLexicon`), Ultima V's in `ultima5Lexicon.ts`, `speech.ts` on
  `GameCore` behind a `Speaker`. Notes in `docs/upstream-words-core-notes.md`.
- **Task 2 done** (`a8318db`): `u4/game/town.ts` - entering the sixteen places (C_3F4A, the castle at 15,30), leaving
  by any edge, a save made in a place taken up outside it.
- **Task 3 done** (`16e8c1a`): doors (Open, Jimmy: east and west, as the PC), Klimb and Descend in Lord British's
  castle, the balloon's climb and landing.
- **Task 4 done** (`24199ce`): `townsfolk.ts` - the townsfolk move as C_4E94 moves them; an attacker named once a
  place until combat (plan 4).
- **Task 5 done** (`4c340ea`): `talk.ts` - CMD_Talk and C_A4B4 with word menus of what the party has learnt (the
  owner's proposal), the humility question, turning away and anger, JOIN and GIVE; `u4Lexicon.ts`; the words saved.
- **Task 6 done** (`357884f`): JOIN and GIVE tested to the original's order of refusals; the new member in the panel.
- **Task 7 done** (`f6ad506` and the level line after it): `lordBritish.ts` - the welcome, a dead Avatar raised,
  levels (C_E4C3), help (C_E21E), health, his topics from AVATAR.EXE (`avatarExe.ts` `lbTopics`, `lbAnswers`, `lbHelp`,
  `lbSays`, read where they lie: text at DS 0xF272, his tables' pointers one byte on).
- **Task 8**: both games' suites (2526), test:u4 (160), nodata, tsc, lint, format and build pass. In the browser: a
  new Avatar entered Britain, learnt "playing" from Cricket and asked Iolo of it, Iolo joined; Castle Britannia
  entered from the south, the ladder climbed, Lord British met, the Avatar levelled to 4 and healed; Journey Onward
  after a reload (the main page's save: the dev page keeps its saves in memory).
- **Rulings** (the ledger's, in brief): Ultima V's starting words stay the default (a game's lexicon gives its own);
  `merchantSpeech.ts` stays Ultima V's until shops (plan 5); Open and Jimmy east and west only as the PC (no play
  difference); `moveTownsfolk` takes the map; the TLK's 1985 breaks reflowed; karma's unsigned wrap fixed; the
  angered townsman's margin settled by the owner (Classic the PC's 0x40, Story and Modern the Apple II's 0x80, Brigant
  the PC's in all, Vorpal in Modern too); JOIN and GIVE written with
  talk; the Abyss's answer read past the PC's broken bytes; help's fourth rule the Apple II's; his healing and
  levelling silent until Ultima IV's sound effects; Name, Look and Job always on his menu; levels capped at 8.
  Every fix-pass finding is in `docs/fixing-1985.md`.

## Roadmap after this plan

Plan 4, combat (CON maps, wandering monsters, the townsfolk's attack, guards); plan 5, shops (the counters left by task 5), Hawkwind, magic; the Pause menu for Ultima IV (Ultima V's is typed to its Game: an upstream split) where a plan first needs it; the cloth map (its own plan, plan 2's ruling); the desktop app's Steam setup (release, spec step 13, or sooner at the owner's word).
