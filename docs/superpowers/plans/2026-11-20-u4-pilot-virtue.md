# Plan 12c: Virtue (Ultima IV's pilot) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Ultima IV bot (`web/tools/pilot/u4/bot.js`) learns to find the eight runes, raise each virtue to 99 by
what `virtue.ts DEEDS` rewards under the mode's throttles, meditate at the eight shrines (Spirituality's by the full
moons' gate, Humility's past the daemons with the silver horn), and take the companions in as the level gate allows;
then it plays the leg in Modern from 12b's checkpoint with no cheats, with Story and Classic spot checks on the throttles.

**Architecture:** As plan 12b: everything the bot does stays in the one console script, evaluated in the dev server's
page through Playwright's evaluate (served by `serve.mjs` on 5199, so an edit does not reload the game); it presses only
the controller's keys and reads `window.u4` and Ultima IV's modules. Every place, square, rune, mantra and companion is
read from the player's files at run time (`exe.items.search`, `exe.places`, `exe.moongates`, `exe.shrine.mantras`, the
towns' ULTs). Bugs the run finds become headless tests in `web/tests/u4/` and fixes in `web/src/u4/`.

**Tech Stack:** Plain browser JavaScript (the bot), TypeScript and Vitest (fixes and their tests), Playwright MCP tools.

**Spec:** `docs/u4-walkthrough-audit.md` sections 4 (milestones 4-7), 7 (risk 4), 8 ("12c, Virtue"), 11 (binding: the
owner's answers) and 12 (the rulings after 12b); `docs/u4-virtue-audit.md` sections 1-3 and 8 (the deeds and
throttles); plan 12b `docs/superpowers/plans/2026-11-20-u4-pilot-britannia.md` (the bot this extends).

## Global Constraints

- Shared files (anything outside `web/src/u4`, `web/tests/u4`, `docs`, `web/tools/sim`, `web/tools/pilot/u4`, or new
  U4-only files) do not change; one that must is reported, that part stopped.
- Never ship Ultima IV's text or art; no guide text in the repository. Townsfolk's and Hawkwind's words go to the log as
  bands and facts, not quotes.
- The bot presses only controller keys in Controller input and never writes `window.u4`. The one storage write is
  `bot.restore(name)` at the title: a kept save put back as Manage Saves' Import puts a pasted one (Ruling 1).
- The full run takes no cheat; the spot run takes the dev tier. No act that loses an Eighth: no town chest, no attack on
  the innocent (a plain Attack only, and only in a fight), no boast, no short payment, no flee, blood never refused.
- Saves and logs in the git-ignored `screenshots/u4-pilot/`.
- Checks from `web/`: `npm run -s lint`, `npm run -s build`, `npx prettier --check src tests tools`, `npm test`,
  `npm run -s test:nodata`, `node --import ./tools/node-ts.mjs tools/sim/u4fuzz.ts fights=2000` ("0 with faults").
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Facts the leg rests on (read from the files; checked against the code)

- **Runes** (`exe.items.search.finds` rows `rune`, bits `exe.items.search.runes`; search.ts C_90C5, +5 honor, +100
  experience): Moonglow (5), Britain (6), Jhelom (7), Yew (8), Minoc (9), Trinsic (10), Lord British's castle (1, its
  first floor: the row has no floor, the square walkable on both) and Paws (13, Humility's). All in towns the 12b router
  reaches; Minoc's square is a fire field (the walk takes the burn).
- **Shrines** (`exe.places[24..31]`): Compassion, Justice, Sacrifice, Honor on the mainland; Honesty's, Valor's and
  Humility's on islands with no gate (a ship); Spirituality's has no square: a gate entered with both moons full
  (phase 4: move.ts), which is gate 4's moons. Humility's isle: a step south within 0xE5-0xE9 x 0xD4-0xD8 calls the
  daemons unless the horn sounds (Use, ten turns: use.ts, wanderers.ts afterStep). The horn: Search at (45, 173), an
  islet (a ship), +400 experience.
- **What raises what in Modern** (`virtue.ts DEEDS`, the sites' throttles): honesty only by reagents bought and paid in
  full, once a shop visit - a visit is one talk across the counter (provisions.ts `honoured`); justice by reagents too
  (and an innocent foe fleeing); honor by reagents and every find (the runes +40); compassion by alms, each beggar once in
  a hundred moves; sacrifice by blood (any healer, once in a hundred moves, the Avatar at 400 hit points or more, 100 of
  them given) and the last gold; spirituality by Hawkwind's farewell (his own hundred moves) and meditation (3 a cycle,
  the shrine's hundred moves; none at the elevation); humility by a humble No (each asker once a game). Valor and
  humility were 99 at 12b's checkpoint.
- **Shops**: reagents in Moonglow, Skara Brae, Paws and Buccaneer's Den; healers in Lord British's castle, the Lycaeum,
  Empath Abbey, Serpent's Hold, Moonglow, Britain, Jhelom, Yew, Skara Brae and Cove; Hawkwind in the castle.
- **Companions** (talk.ts TLK_join): each town's record 1, slot 31 in every town's ULT, location 5-12 for virtue 0-7;
  the Avatar's own town's (Trinsic for a paladin) cannot join; their virtue 40 or more (or 0) and `100 * size + 100` no
  more than the Avatar's maximum hit points: a party of n needs the Avatar at level n. Level by Lord British
  (lordBritish.ts levelFor: 100, 200, 400 ... 6400). In Story and Modern a kill's experience is shared among the living
  (blows.ts giveXp): companions slow the Avatar's level; finds (runes 100, horn 400) are the Avatar's alone.
- **Lord British's raising** in Story and Modern no longer empties the arms (death.ts, after 12b): the log's death
  watch must not test for it.

## Rulings (recorded here and in the report)

1. **`bot.restore(name)`** puts a kept save back at the title by the save system's `put` (what Manage Saves' Import does
   with a pasted save), then Journey Onward. Cost if wrong: the run is put back by hand through Manage Saves.
2. **Honesty's recipe** is one reagent bought (the cheapest), paid in full, a talk across the counter at a time, the
   party leaving the counter between (the code's "visit"). Cost if wrong: if a visit is meant to be a town's, the
   recipe needs the town left and entered again each time (a proposal for the owner, not a change).
3. **The hub**: the later rounds of karma are played from Lord British's castle and Britain - a round each hundred
   moves: blood at the castle's healer, Hawkwind's farewell, Lord British's healing (free), alms to Britain's beggar,
   a meditation at Compassion's shrine where the hundred allows. Cost if wrong: more moves than another hub.
4. **Experience for the level gate**: the runes and the horn are taken as this leg's; other things of Search's table
   (bell, book, wheel) are taken only if the level gate cannot otherwise be met in the session, and said so. Cost if
   wrong: 12d finds them held already.
5. **Companions join as the gate allows**, the strongest virtue first not needed (all are 40 or more at the
   checkpoint): nearest first on the way. Cost if wrong: a slower climb in levels (the experience shared).

## Review Focus

1. A meditation must never elevate the wrong virtue or chant a wrong mantra: the bot chooses the shrine's own virtue
   and its mantra by the game's own list (Humility's own word, never the turned one, which is a wrong mantra).
2. Blood must never be refused (an Eighth at 0 sacrifice lost): the healer's blood question always Yes.
3. Search in a town only on a rune's square, never Get chest; the Moonglow and castle rune squares lie on chest tiles.
4. The death watch: a raising detected by the jump to Lord British's side, not by the arms (Modern keeps them).
5. A gate to Spirituality's shrine waited for both moons full and the gate open, never stepped in otherwise (another
   gate's ride).

---

### Task 1: Restore, the death watch, the karma log

**Files:** Modify `web/tools/pilot/u4/bot.js`

- [ ] **Step 1:** `bot.restore(name)` (Ruling 1); `raisedHere` by the jump to (0x13, 0x08) on the castle's second floor
  from anywhere else; `B.log.karmaLog` `[moves, virtue, from, to]` for every change seen by `observe`, and
  `bot.virtueMoves()` (each virtue's first change and the move it reached 99, and when elevated).
- [ ] **Step 2:** `npx eslint tools/pilot/u4`, prettier. Commit.

### Task 2: Runes, shrines, companions, the horn

**Files:** Modify `web/tools/pilot/u4/bot.js`

**Interfaces:**
- `bot.search()` Search at the prompt; `bot.use(label)` Use and the thing's line.
- `bot.runeRows()` `[{ place, x, y, bit, virtue, held }]`; `bot.findRune(place)` travelled to, entered, walked to its
  square, searched: whether held; `bot.runes()` every one not held, nearest first.
- `bot.meditate(v, cycles = 3)` at a shrine's prompt: the virtue's line, the cycles' line, the virtue's own mantra each
  cycle, pages turned: `'elevated' | 'meditated' | 'weary' | 'out'`.
- `bot.shrine(v)` to the shrine (Spirituality's by `bot.fullMoons()`, Humility's by `bot.humility()`: the horn sounded
  north of the daemons' rows) and `bot.meditate(v)`.
- `bot.join(loc)` to the town, slot 31 talked to, Join: whether the party grew; `bot.joinAll()` each town whose
  companion the gate allows now, nearest first.
- `bot.fetchHorn()` to (45, 173) by ship, Search.

- [ ] **Step 1:** Write them; lint, prettier.
- [ ] **Step 2:** Cheat spot run (dev tier: Go to, A ship, Raise a virtue, Raise every level) proving a rune found,
  a meditation and an elevation, a join, Spirituality's gate and Humility's horn. Shots. Commit.

### Task 3: The karma recipes

**Files:** Modify `web/tools/pilot/u4/bot.js`

**Interfaces:**
- `bot.reagentVisits({ until })` at a reagent shop: talks across the counter, one reagent each paid in full, till
  `until()` or the purse; `bot.almsAll()` every beggar on the floor given a gold piece (Give alone, Take leave);
  `bot.bloodAt()` the healer with the blood alone; `bot.round()` Ruling 3's round; `bot.raise({ want })` rounds till the
  virtues `want` are 99.

- [ ] **Step 1:** Write them; lint, prettier; proved in the spot run. Commit.

### Task 4: The full run (Modern, no cheats) and the spot checks

- [ ] **Step 1:** From 12b's checkpoint: Lord British (level), the runes, companions as the gate allows, the karma to
  99, the shrines, the horn; a save kept after each milestone. Measure time, moves, fights, deaths, karma, moves per
  virtue to 99. Stop at a clean save if the session runs long.
- [ ] **Step 2:** Story and Classic spot checks from cheat-run saves: the throttles (reagents per purchase vs per visit,
  alms' tier, blood per visit vs per hundred, Hawkwind's timer shared with the shrine), moves per virtue where measured.
- [ ] **Step 3:** Every bug: a headless test, the fix in every mode, a `fixing-1985.md` row if 1985's. Commit each.

### Task 5: The record, the checks, the review

- [ ] **Step 1:** README: the new calls; this plan's run record.
- [ ] **Step 2:** All the checks; the whole-branch review by a fresh opus reviewer; fixes with tests; checks again; commit.

---

## Run record (2026-11-20)

**Rulings made in the run** (beside 1-5 above): the bot's own faults it found were fixed in the bot (a castle's middle
left and entered from the south alone; a step that never goes made a wall; chests opened by the first awake; the hunt
attacks pirates alone); a rune behind fields is dispelled (spells mixed and cast by the menus, reagents bought for
them) and a locked door opened with the guild's keys; the full run stops
at a clean save when the ship hunts fail (12b's risk 1).

**Found in the port:** the moons' counters begun at their saved phases moved Felucca's offset from Trammel's, so after a
reload gate 4 could open onto 6, 7 and 0 only and the Shrine of Spirituality never came round (the checkpoint's own
moons): fixed in every mode (`world.test`, `fixing-1985.md`).

**The full run (Modern, no cheats)** from 12b's checkpoint (23970 moves, level 4 alone): about 110 minutes of
wall-clock to the last clean save (`v-join-12`, 52542 moves), 124 to the stop (56135): every rune (Jhelom's through
its locked door and three fields), the horn, the six companions the gate and the run allowed (Iolo, Mariah, Julia,
Jaana, Shamino, Katrina: a party of seven; Geoffrey's door was locked when the gate allowed him; Dupre is the paladin
Avatar's own), level 7 (3894 experience), every virtue to 99 and six Eighths - Compassion (lost once and taken again:
a Nixie's fight the hunt began brought Seahorses), Spirituality (by the full moons' gate), Sacrifice, Justice, Honor,
Valor. Honesty's and Humility's shrines wanted a ship: the first was lost at sea (a party death on the horn's voyage),
the second carried by a whirlpool onto Lock Lake, and two hunts of 3000 turns (the north coast, Verity Isle) met no
pirate that came to the shore. 240 fights, 6 deaths (all of the party: a Cyclops, an Ettin, two with the party
poisoned to 1 hit point, one at a gate, a Serpent at sea), chests about 300 (the log's count inflated by a dead
Avatar's tries, since fixed).

**Moves per virtue to 99 (Modern)**, from the recipe's start (36883 moves, after the runes): Honesty 59 to 99 and
Justice 57 to 99 by 21 visits across Skara Brae's counter, two moves each (1246 moves with the ride there); Sacrifice
65 to 99 by blood, once a hundred moves (5280); Spirituality 53 to 99 by Hawkwind and three cycles at Compassion's
shrine a round (4951); Compassion 73 to 99 by alms, Britain's beggar once a hundred (7105); Honor 67 to 99 by the runes
(3483 moves of the tour); Valor and Humility were 99 already (12b's fights and humble answers).

**Spot checks** (from the cheat run's save): Classic - blood given at the next goodbye in the same hundred (+5, +5),
Hawkwind's farewell sets the shrine's hundred (spirituality +3, the meditation's timer spent), a boast with Humility an
Eighth lost it with no question (0 to 94); Story - its throttles are Modern's (`easedKarma`), its question before an
Eighth is lost already pinned by `virtue.test`. At Classic's pace (every purchase, every goodbye, alms every sixteen
moves, valor a coin) the same climbs are a few hundred moves each.

**After the final review:** the moons' fix put Trammel's counter on an odd step for a third of saved pairs (it steps by
two, so the gate never moved again): the search now steps by two, and `world.test` asks that the gate stands at every
gate in turn through its four tiles and at gate 4 at the full moons. The run's waits for a gate's moons in a nearby town
were dropped from the bot: the moons stand still in a town (play.ts steps them in Britannia alone), so those waits only
put the gate further off; the run's gate rides that used them came round late, and the numbers above include it.
