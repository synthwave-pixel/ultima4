# Ultima IV Loose Ends Implementation Plan (Ready on purchase, plain names, the Pause menu, words as C_A4B4 hears them)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (inline, as plans 1-8g) to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Four pieces of in-game functionality Ultima V's port has and Ultima IV's lacks or has wrong, each checked
against the code first: (1) a weapon or armour just bought readied on the spot, as Ultima V's shops offer it; (2)
Ultima V's plain controller names for Jimmy and X-it on A's menu; (3) a Pause menu in play (Start, Select, Escape),
with Settings (Interface and Look among them) that lay the screen out again as they change, and Save; (4) the words
the party learns matched as 1985's C_A4B4 matches typed words - a keyword of three letters or fewer by itself, any
other by its first four - not by Ultima V's rule (a word beginning with the stub).

**Architecture:** (1), (2) and (3) are Ultima IV's own (`web/src/u4/`): the shop's offer in `shops.ts` on Ultima IV's
class table (D_2334, as CMD_Ready and the shop's weigh read it); the names in `plainName.ts`; a new `pause.ts` built
from the shared settings menus (`gameplayMenu`, `appearanceMenu`, `audioMenu`, `settingsMenu`, `confirm`, all
`GameCore`-typed since PR D) - Ultima V's `pauseMenu` stays its own, typed to its `Game` - opened from the three
prompts (Britannia and places in `play.ts`, below ground in `dungeonPlay.ts`, a member's turn in `combat.ts`), and
`U4Play.relayout` laying the screen out again (the log kept, as Ultima V's `layout.ts relayout` keeps it). (4) needs
one shared seam: `Lexicon.says`, the game's own rule for whether a word heard says one it answers to, used by
`words.ts` where it now calls `saysWord` or tries three-letter prefixes; Ultima V gives none and is unchanged. Ultima
IV's lexicon gives C_A4B4's (`talk.ts matches`, moved beside the lexicon).

**Tech Stack:** TypeScript 5.6, Vitest 5, Vite 7.

**Spec:** `docs/superpowers/specs/2026-11-17-ultima4-port-design.md` - Learning words ("matched against the files'
stubs as the original matches typed words"); Anti-goals ("A U5 player meeting a different control scheme, menu model
... Divergence from Ultima V's interface needs a reason in Ultima IV's rules"; "Shipping Ultima IV's text or data").
Earlier rulings this plan closes: 8a's ledger ("no mid-game switch of interface ... cost if wrong: a later Pause menu
must relayout"), 8b's ("plainName covers Klimb and Ztats alone ... Jimmy/X-it ... cost if wrong: two more words"),
plan 4b's ("When U4's Pause menu comes, the line goes there too"), plan 6a's note in `fixing-1985.md` ("the vocabulary
also keeps words that begin with a three-letter mantra - behind, summon, lumber - as plan 3's stub rule keeps any").

## Global Constraints

- Ultima IV's files alone in `web/src/u4`, `web/tests/u4`, `docs`, `web/tools/sim`; the one shared change (Task 2) is
  made in ultima5 first (worktree `.worktrees/lexicon-says`, branch `lexicon-says` off `origin/main`, PR, never
  merged by us), merged here, with `docs/upstream-lexicon-says-notes.md`. Ultima V's behaviour unchanged, its checks
  green. `docs/u4-endgame-audit.md` (another agent's, uncommitted) is not touched or committed.
- Nothing of the game ships: labels are the port's English or read from AVATAR.EXE (`weaponNames`, `armourNames`).
- Controller-first: each new prompt is a menu with a pad-only test (Start, d-pad, A, B). The tests' line picking counts
  only enabled lines (a local `steps` where greyed lines lie above, as 8b's).
- Tests: Modern rules the default; Classic tests set them; tests of 1985's screen set `tileSet: 'original'`. A constant
  fake `g.random` can loop: cycle. No party of size 0.
- `docs/fixing-1985.md`: a row for each change to how the game plays against 1985.
- Before each commit, in ultima4's `web/`: `npx vitest run tests/u4/`; at the end `npm run -s lint`, `npm run -s
  build`, `npx prettier --check src tests tools`, `npm test`, `npm run -s test:nodata`, the fuzzer
  (`node --import ./tools/node-ts.mjs tools/sim/u4fuzz.ts fights=2000`, "0 with faults"). Long output to the
  scratchpad's `le-*.txt`.
- Commits end `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; on main, not pushed.

## Review Focus

1. A Pause opened in a fight, below ground or in a town, an interface changed there: the screen right for where the
   party is (the field and its members, the line view and its map, the town) and the game going on from the same
   member's turn or the same prompt - no turn spent, no doubled prompt, the log's last lines still there.
2. Save where 1985 cannot (a town, a fight): greyed, the bar resting on it with why, never a save of a fight.
3. Ready offered where no one may ready the ware (a mage at the swords), or to a dead member: no menu or a grey line;
   readying never loses a piece (the old one back in stock, the count right after buying several).
4. A three-letter keyword (BEG, USE, IT) offered only once its own word is heard, labelled so; four-letter keywords
   and the mantras (whole, as before) unchanged; Lord British's long topics heard by four letters.
5. Classic input: the plain names stay 1985's (Jimmy, X-it); Escape in a fight still passes; the shop's ready takes a
   digit.

Each has its test in the owning task (1: Tasks 5, 6; 2: Task 5; 3: Task 4; 4: Task 3; 5: Tasks 1, 4, 5).

---

### Task 1: Ultima V's plain names for Jimmy and X-it

**Files:** Modify `web/src/u4/game/plainName.ts`, `web/src/u4/game/play.ts` (the Jimmy and X-it lines through it).
Test: `web/tests/u4/ztats.test.ts` (the plain-names test beside Climb and Stats).

**Interfaces (produced):** `plainName(g, label)` maps, by controller only, `Klimb`->`Climb`, `Ztats`->`Stats`,
`Jimmy`->`Pick lock`, `X-it`->`Disembark` (Ultima V's offers.ts plainName; Ultima IV has no chest lock to pick). The
Jimmy line's verb goes through it: `Pick lock (west)`.

- [ ] **Step 1: Failing test** "names Jimmy and X-it plainly by controller, as Ultima V's menu": in a town beside a
      locked door (0x3A) east, a key held, A's labels contain `Pick lock (east)` by controller and `Jimmy (east)` with
      letters; aboard a ship (transport 0x10) `Disembark` / `X-it`; on a landed balloon (0x18, not flying)
      `Disembark` / `X-it`. Pick lock chosen by pad unlocks the door (the map's 0x3A becomes 0x3B) with a key spent.
- [ ] **Step 2: Run, it fails.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx vitest run tests/u4/`, pass. Commit.

### Task 2: Upstream - a game's own rule for a word heard (ultima5 `lexicon-says`)

**Files (ultima5 worktree `.worktrees/lexicon-says`, off `origin/main`):** Modify `web/src/game/lexicon.ts`,
`web/src/game/words.ts`. Test: `web/tests/lexicon.test.ts`. Notes: ultima4's `docs/upstream-lexicon-says-notes.md`.

**Interfaces (produced):**

```ts
// lexicon.ts, Lexicon:
/**
 * Whether `heard` (a word as Vocabulary keys it) says `word` (one the game answers to, or a keyword's stub), as the
 * game matches what a player types. Where a game gives none, Ultima V's (saysWord, ULTIMA_6f1e): the word heard
 * begins with the game's, which may be a stub of three letters or more.
 */
says?(word: string, heard: string): boolean;
```

`words.ts`: `fitsStub` and `forStub`'s backwards search call the game's rule (`saysWord` where none); `learn` keeps a
word heard when some answer says it under the game's rule, and only where the game gives none tries the word and its
three-letter-and-longer stubs as now; `answersTo` likewise.

- [ ] **Step 1: Failing tests** in `lexicon.test.ts`: with a lexicon answering `BEG`, `SHAD`, `HEALTH` and
      `says = (w, h) => exact-or-first-four`, `learn(g, 'beggars begone, shadows, heal')` learns `shadows` and
      `heal`, not `beggars`/`begone`; `forStub('BEG')` null, then `beg` learnt, `'beg'`; `forStub('HEALTH')` is
      `heal`. With no `says` (Ultima V's), `beggars` is learnt and `forStub('BEG')` is `beggars` (unchanged).
- [ ] **Step 2: Run, they fail.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Every check in the worktree**: `npx vitest run`, `npm run test:nodata`, `npx tsc --noEmit`, `npm run -s
      lint`, `npm run -s build`, `npx prettier --check src tests tools`.
- [ ] **Step 5: Commit, push, PR** (base `main`; the body: Why, The change, Tests, Verified, Notes; ends with the
      Claude Code line). Then here: `git fetch ultima5 && git merge ultima5/lexicon-says`, the notes file, `npm test`.

### Task 3: Ultima IV's words heard as C_A4B4 hears them

**Files:** Modify `web/src/u4/game/u4Lexicon.ts` (`matches` moved here; `says`), `web/src/u4/game/talk.ts`
(re-exports `matches`), `docs/fixing-1985.md` (Talk). Test: `web/tests/u4/words.test.ts` (new).

**Interfaces:** Consumes `Lexicon.says` (Task 2). Produces `u4Lexicon(...).says = matches` (strnicmp(word, heard, 4):
the first four letters, a shorter word the whole of it); `talk.ts` keeps exporting `matches` for its importers
(hawkwind, shrine, lordBritish).

- [ ] **Step 1: Failing tests** (the GOG files' lexicon): hearing "Beggars, begone!" learns neither; Sprite of
      Britain's `BEG` topic not on his menu by pad (`talkTo`, his labels) till "beg" is heard, then labelled `beg`;
      Brigant of the Den's `IT` labelled `it`, never `items`; a four-letter keyword unchanged (a TLK keyword of four
      letters labelled as the longer word heard, e.g. `shadowlords` for `SHAD` if present, else the first found);
      "heal" heard says Lord British's `HEALTH`; the mantras still whole (`behind`, `summon` heard: `forStub('BEH',
      true)` and `forStub('SUMM', true)` null).
- [ ] **Step 2: Run, they fail.**
- [ ] **Step 3: Implement**, and the Talk row in `fixing-1985.md`.
- [ ] **Step 4: Run** `npx vitest run tests/u4/`, pass. Commit.

### Task 4: Ready on purchase

**Files:** Modify `web/src/u4/game/shops.ts` (`Arms.wear`, `offerReady`, called from `buyArms` after "fine"),
`docs/fixing-1985.md` (Shops). Test: `web/tests/u4/arms.test.ts`; the existing buying tests answer the new menu.

**Interfaces (produced):** `Arms.wear(member: number, ware: number): void` (sets `members[m].weapon` / `.armour`).
`offerReady(g, view, a, ware)`: after a purchase, where some living member's class may ready the ware (`a.classes`,
`0x80 >> cls`), `ask(g, 'Ready it?', lines)` - `Keep it packed` first (the bar on it), then a line a member
`<name to 8> (<what they have readied>)` (the file's name for it, `Hands`/`Skin` for none, cut to the line's 16 less
the name), key `1`+member, greyed for a dead member or one whose class may not; the panel weighed for the ware while
it is up (`weigh`). Chosen: the old one back in stock (to 99), the ware out of it, readied; logged `<name> readies
it.` B or Keep it packed: as bought. Every rules mode and both inputs (Ultima V's offers it in all).

- [ ] **Step 1: Failing tests** "readies a ware just bought, by pad": a fighter with a staff buys two daggers, `Ready
      it?` lines `[Keep it packed, <name> (Staff)]`, chosen: weapon 2, daggers 1, staff back 1; a party of a mage and a
      fighter buying a sword: the mage's line greyed (the bar steps to the fighter); armour: leather bought and worn,
      `Skin` before; B keeps it packed; nobody able (a mage alone, swords): no menu; a dead member greyed; letters
      input: `2` readies the second member. The existing buys answer `Keep it packed`.
- [ ] **Step 2: Run, they fail.**
- [ ] **Step 3: Implement**, the Shops row in `fixing-1985.md`.
- [ ] **Step 4: Run** `npx vitest run tests/u4/`, pass. Commit.

### Task 5: The Pause menu

**Files:** Create `web/src/u4/game/pause.ts`. Modify `play.ts` (the prompt: Start, Select, Escape, a lost focus; the
views' `pause`), `dungeonPlay.ts` (`DungeonScreen.pause?`, the prompt), `combat.ts` (`CombatView.pause?`, the
member's key; Auto combat's comment), `docs/fixing-1985.md` (Combat's Auto combat line; the dungeons' "no Pause menu's
Save yet"). Test: `web/tests/u4/pause.test.ts` (new).

**Interfaces (produced):**

```ts
/** What the Pause menu needs of the play screen: drawn again under it, or laid out again for a new interface or look. */
export interface PauseView { redraw(): void; relayout(): Promise<void> }
/** Whether a key opens the Pause menu at a prompt: Start, Select, a lost focus; Escape but in a fight with letters. */
export function opensPause(g: U4Game, key: number, inFight: boolean): boolean;
/** The Pause menu (Ultima V's menu.ts pauseMenu, Ultima IV's lines): the game held while it is up; no turn. */
export async function pauseMenu(g: U4Game, view: PauseView): Promise<void>;
```

Lines: `Resume`; `Auto combat: <Off|Allies|All>` (its note; a press goes round, saved: `setAutoCombat`); `Audio`;
`Gameplay` (laid out again on closing where the interface changed); `Appearance` (laid out again where the look,
interface or font changed); `Settings`; `Save game` (where `saveCodec().canAutosave(g)`: `autosave(g)`, "(saved)");
`Save and quit` (the same; `confirm`, `localSave.write`, `location.reload()`). A saving line greyed rests the bar with
why: "Not in a fight." / "Not in a town: the game is saved in Britannia or below ground, as 1985's Q." Not offered:
Party order (Ultima IV's port has no New Order), Help, Cheats and Tips (Ultima V's own pages), Update (the title's),
Load a save (play cannot take a save up in place: the title's Journey Onward does). `U4Play.pause()` builds the view;
`CombatView.pause` and `DungeonScreen.pause` are optional (the tests' fakes have none). At each prompt
`g.awaitingCommand` is set while the key is waited for (Auto Pause's lost focus). The prompt after: Britannia and
places no turn, the clock held, the prompt standing (`clockStill`, `prompted`); below ground `'held'`; a fight the
same member again (false).

- [ ] **Step 1: Failing tests** (pad only): Start at Britannia's prompt opens `Paused` with exactly the lines above;
      Resume: no move counted, no clock turned (prompt.test's states), one prompt on its line; Select and Escape open
      it; a lost focus with Auto Pause on opens it, off does not; Auto combat goes Off -> Allies -> All, saved; Save
      game in Britannia writes a save ("(saved)"); in a town both saving lines greyed with the note; below ground
      Start opens it, Save enabled, `'held'`; in a fight (`startFight` through `U4Play`'s combat view) Start opens it,
      saving greyed "Not in a fight.", the same member's turn after; Escape by controller opens it, with letters
      passes.
- [ ] **Step 2: Run, they fail.**
- [ ] **Step 3: Implement** (`relayout` a stub calling `redraw` till Task 6), the `fixing-1985.md` lines.
- [ ] **Step 4: Run** `npx vitest run tests/u4/`, pass. Commit.

### Task 6: An interface or look changed in play, the screen laid out again

**Files:** Modify `web/src/u4/game/play.ts` (`relayout`, `g.play.relayout`, `g.play.settingChanged`). Test:
`web/tests/u4/pause.test.ts`.

**Interfaces:** `U4Play.relayout(): Promise<void>` - the dungeon's small map lifted (`liftDungeonMap`); the log's
cells kept (`Text.keep` over columns 0x18-0x27, rows 0x0C-0x17, the rows both layouts' logs share) and its cursor's
screen row; the text record cleared (columns 0-0x27, rows 0-0x18); `layout()`; the log put back, its cursor on the
same screen row; `refresh()`, `panel()`. `g.play.relayout` is it; `g.play.settingChanged` (a look made after it was
chosen: `Screen.onTilesReady`) redraws the view and panel unless the game is held or a menu is up.

- [ ] **Step 1: Failing tests** (pad only, Remastered Enhanced to start): Pause -> Gameplay -> Interface (the confirm's
      Yes: Remastered becomes PC EGA) -> B -> Resume: the chrome off (`draw.chrome(false)` last), the log's window
      Retro's (top 0x0C), the panel Retro's (`1-` at column 0x18 row 1), the log's last line still on the screen
      (`screenText`), the moons' glyphs on the top border; and back: chrome on, the log's top 11, the panel's
      Enhanced name line. The same in a town (the view's squares drawn again), below ground (the line view drawn
      again: `fx.transfer`/the corridor called after), and in a fight (the members' squares drawn again, the same
      member's turn). Appearance -> Look PC EGA: the party's square drawn in Ultima IV's tile (no Remastered art), and
      back to Remastered in its art.
- [ ] **Step 2: Run, they fail.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx vitest run tests/u4/`, pass. Commit.

### Task 7: The record and the checks

**Files:** `docs/features.md` (the Pause menu's Ultima IV lines, if the file speaks of Ultima IV's play; else none),
`docs/fixing-1985.md` (a "Loose ends" note listing the rows above if not already in their sections), the ledger.

- [ ] **Step 1:** Every check (Global Constraints), counts in the ledger.
- [ ] **Step 2 (optional):** the dev page (`u4title.html?play&ux=standard`, headless Playwright): the Pause menu in
      Britannia, Retro after Interface, a shop's Ready it? - shots `le-shot-*.png` in the scratchpad.
- [ ] **Step 3:** Commit the record.

### Task 8: Ready, Wear and New Order out of a fight (added at the coordinator's word)

1985's CMD_Ready (C_7631), CMD_Wear (C_7732) and CMD_NewOrder (C_7034) - the keys R, W and N in U4_MAIN.C and
U4_DNG.C (in a fight R alone, the port's already) - are missing from play. Both 1985 versions (the PC's main loop, the
Apple's `cmd_done`) spend the turn on each, a refusal or an abort too; New Order refuses the Avatar (D_21F4 ", You
must lead!"; the Apple "YOU MUST LEAD!").

**Files:** Create `web/src/u4/data/armsText.ts` (the commands' words at DS + D_: 0x235B "Ready a weapon", 0x236B
"for:", 0x237E "Wear Armour", 0x2322 "A ", 0x2326 " may NOT use ", 0x2206 "New Order!", 0x2212 "Exchange #", 0x2220
"    with #", 0x21F4 ", You must lead!"), `web/src/u4/game/arms.ts`. Modify `avatarExe.ts` (`arms`), `shops.ts` (its
offer through `arms.ts`), `combat.ts` (its Ready through `arms.ts`, behaviour unchanged), `play.ts` and
`dungeonPlay.ts` (A's lines, R, W, N). Test: `web/tests/u4/arms.test.ts` (words), `web/tests/u4/ready.test.ts` (new).

**Interfaces (produced):**

```ts
export type ArmKind = 'weapon' | 'armour';
/** D_2334: whether member `m`'s class may ready ware `w` of `kind` (CMD_Ready's, CMD_Wear's, the shop's one rule). */
export function classMay(g: U4Game, kind: ArmKind, m: number, w: number): boolean;
/** Ware `w` readied by member `m`: the one put away back in the pack (to 99), `w` out of it. */
export function readyArm(g: U4Game, kind: ArmKind, m: number, w: number): void;
/** CMD_Ready / CMD_Wear out of a fight: who (a member menu, a party of one straight to the Avatar), then what. */
export async function readyCommand(g: U4Game, view: ArmsView, kind: ArmKind): Promise<true | 'held'>;
/** CMD_NewOrder: two members swapped, the Avatar never. */
export async function newOrder(g: U4Game, view: ArmsView): Promise<true | 'held'>;
```

What: Hands/Skin always, then each ware in stock "<name> (<count>)", key its 1985 letter ('A' + ware); a ware the
member's class may not ready greyed with the bar resting on it, its note 1985's "A <class> may NOT use a <ware>". Said
in the log: the command's line, "for: <name>", the ware's name (1985's). New Order: "Exchange #" and "with #" menus of
members 2 to the party's size; fewer than two companions, "<Avatar>, You must lead!" (no menu). A's lines Ready weapon,
Wear armour (Britannia, places, below ground) and New order (a party of three or more). A completed command spends the
turn; B at any of its menus none (the port's menus' rule).

- [ ] **Step 1: Failing tests**: the words read from GOG's and Steam's files; by pad in Britannia: a fighter readies a
      sword from stock (the staff back in, the sword out, the turn spent, the log "Ready a weapon", "for: ...",
      "Sword"); a mage's sword line greyed with its note; a party of one asks no member; Wear leather the same; B spends
      no turn; New order swaps members 2 and 3 (their class, name and looks with them), refuses with fewer than two
      companions; below ground by pad; the keys R, W and N with letters (letters and digits).
- [ ] **Step 2: Run, they fail.**
- [ ] **Step 3: Implement**; the shop's and the fight's Ready through `classMay` and `readyArm`.
- [ ] **Step 4: Every check.** Commit.
