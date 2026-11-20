# Plan 12b: Britannia and the places (Ultima IV's pilot) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Ultima IV bot (`web/tools/pilot/u4/bot.js`) learns to cross Britannia (foot, horse, moongates by the
moons, ship once one is taken, waits), to play a castle, town or village through (every floor, everyone talked to,
every word the menu offers, shops by the dial, Lord British, Hawkwind), and plays the Britannia leg in Modern: a cheat
spot run to prove it, then the full run with no cheats from the title, with Story and Classic spot checks.

**Architecture:** Everything the bot does stays in the one console script, evaluated in the dev server's page and
driven through Playwright's evaluate; it presses only the controller's keys and reads `window.u4` and Ultima IV's
modules. One read-only hook is added to `window.u4`: the play screen (`play`), for the moons' gate and the wind, which
live on `U4Play` and nowhere on `U4Game`. A small server beside it (`serve.mjs`) serves the bot outside Vite's module
graph (an edit to it must not reload the game mid-run) and keeps the run's saves and logs in the git-ignored
`screenshots/u4-pilot/`. Bugs the run finds become headless tests in `web/tests/u4/` and fixes in `web/src/u4/`.

**Tech Stack:** Plain browser JavaScript (the bot), Node (the serve script), TypeScript and Vitest (fixes and their
tests), Playwright MCP tools (driving the page).

**Spec:** `docs/u4-walkthrough-audit.md` sections 4, 7, 8 ("12b, Britannia and the places") and 11 (binding: the
owner's answers, the revised split); plan 12a `docs/superpowers/plans/2026-11-20-u4-pilot-frame.md` (the frame).

## Global Constraints

- Shared files (anything outside `web/src/u4`, `web/tests/u4`, `docs`, `web/tools/sim`, `web/tools/pilot/u4`) do not
  change; one that must is reported for an upstream PR. Ultima V's `web/tools/pilot/*` is left alone.
- Never ship Ultima IV's text or art: the route is the port's facts (places, squares, record numbers) and every word,
  name and line is read from the player's files at run time; no guide's text in the repository. The run log may hold
  the game's words (it is local, in the page's storage and the git-ignored `screenshots/`).
- The bot presses only controller keys (arrows, Z, X, Escape; Enter at the name) in Controller input and never writes
  `window.u4`.
- The full run takes no cheat; a spot run takes either tier; no act that loses an Eighth (a town's chest, an attack on
  the innocent, a boast, a short payment, a costly flee).
- Saves and logs of the run in a git-ignored place (`screenshots/u4-pilot/`, the scratchpad).
- Checks from `web/`: `npm run -s lint`, `npm run -s build`, `npx prettier --check src tests tools`, `npm test`,
  `npm run -s test:nodata`, `node --import ./tools/node-ts.mjs tools/sim/u4fuzz.ts fights=2000` ("0 with faults").
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Facts the route rests on (read from the files: `exe.places`, `exe.moongates`, WORLD.MAP by `walkable`)

- On foot from the mainland: Lord British's castle, Britain, Empath Abbey, Yew, Minoc, Trinsic, Paws, Vesper; gates 1,
  3, 4, 5 (Britain's, Yew's, Minoc's, Trinsic's).
- By moongate only (an island with its own gate): Verity Isle (Moonglow, the Lycaeum; gate 0), Jhelom (gate 2), Skara
  Brae (gate 6), Magincia (gate 7).
- By ship only (12b, once one is taken): Serpent's Hold, Buccaneer's Den. Cove lies on Lock Lake, reached by the
  whirlpool's ship or the balloon (12d's).
- The words the end needs, as the game checks them: the eight mantras (the shrine's list: heard whole, Humility's
  turned about or its own, `shrine.ts heardMantras`), the Word's three syllables (`g.journal.syllables`, the Codex's
  lists), the virtues (known from the start) and the principles (learnt at the Abyss's altars from its own question).
  So the leg's word list: mantras (8) and syllables (3), checked from the game's own lists at run time.
- The moons (moons.ts): the gate stands at `moongates[trammel]`, open (tile 0x43) for most of Trammel's phase; it
  leads to `moongates[felucca]`; both full (4, 4) is the Shrine of Spirituality. A phase of Felucca is about 21 turns,
  Trammel's 64.

## Rulings (recorded here and in the report)

1. **`window.u4.play`**: the play screen, read-only, added in `src/u4/main.ts` (a getter: null on the title). Cost if
   wrong: the bot infers the gate by trying the step (it still works, slower), and the hook is removed.
2. **Join is not said** by the walker (an action, not a word; the companions are 12c's, and a join changes the party
   the leg's fights were measured with). **Give** is said to beggars only, one gold piece (compassion, honestly paid),
   and never with less than 2 gold (the last gold is sacrifice's deed, kept for 12c). Cost if wrong: one menu line.
3. **Questions**: a humility question (`TalkRecord.humility`) answered No always; any other answered Yes, then the topic
   asked again and answered No, so both answers are heard. Cost if wrong: a few presses a townsman.
4. **Revisits**: a townsman whose own keyword is not yet offered (nothing heard fits it) is noted, and the place
   played again once a word that fits has been heard elsewhere; the leg's sweep plays each place, then the revisits.
   Cost if wrong: a word heard late or a wasted visit.
5. **Hawkwind's readings** go to the run log as each virtue's band (`counselBand`'s 0-4) and karma, not his words.
6. **Story and Classic spot checks** cover the deltas this leg meets: humility's and alms' throttles (once an asker / a
   beggar per hundred moves vs Classic's sixteen-move tier), reagents' honesty once a visit vs every purchase, the
   anger margin (Classic's 0x40 with townsfolk), hunger and poison eased. Each a short run from the cheat run's save,
   the rules switched on the title's Thine Adventure where a new game is needed, or by a saved game of that mode.

## Review Focus

1. A walk through a door: the planner must route through a door east or west only (Open sideways; a north or south
   door is a wall to the party), and a locked one only with a key (Jimmy).
2. Lord British's castle's second ladder down on row 2 is Hythloth: the walker must never Descend it.
3. A townsman who turns away or is angered mid-talk: the walker goes on (a fight is fought, the talk tried again once).
4. A moongate step when the gate is not open (opening or closing) is a plain step: the router steps off and waits.
5. Text pages in the speech box (Dialog on Play) and the log: the walker presses A only when no menu is up, and never
   leaves a page under a menu.

---

### Task 1: The hook and the serve script

**Files:**
- Modify: `web/src/u4/main.ts` (the play screen kept and exposed read-only on `window.u4.play`)
- Create: `web/tools/pilot/u4/serve.mjs`

- [ ] **Step 1:** `main.ts`: `const play = new U4Play(g)` made after the title, `window.u4` given a `play` getter
  returning it (null before), `await play.run()`.
- [ ] **Step 2:** `serve.mjs` (port 5199, CORS): `GET /bot.js` the worktree's `bot.js` read fresh each time; `POST
  /keep?name=` writes the body to `screenshots/u4-pilot/<name>.json`; `GET /keep?name=` reads it back.
- [ ] **Step 3:** `npm run -s build`, `npx eslint tools/pilot/u4`. Commit.

### Task 2: The world router

**Files:** Modify `web/tools/pilot/u4/bot.js`

**Interfaces (the console's `bot`):**
- `bot.pass(n)` B at the prompt n times (a turn each: the moons, the clock); `bot.waitUntil(pred, max)` passes till
  `pred()` (a fight fought on the way).
- `bot.land(x, y)` the land region a square is in (flood of `walkable` over Britannia, cached), `bot.gates()` the gates
  and their regions.
- `bot.gate(to)` from where the party stands: walk to the gate of Trammel's phase in this region (or wait for it),
  stand beside it, wait for Felucca's phase `to`, step in; true when the party stands at gate `to`.
- `bot.travel(x, y)` the route by region: walk if the same region; else by moongates (a breadth-first search over
  regions joined by gates) - the gate's walk, the ride, the walk on; else by ship if one is held or found.
- `bot.mount()` / `bot.gallop(on)`: Board a horse underfoot, Yell; `bot.walk` keeps the horse.
- `bot.sail(x, y)` aboard: the way over water (C_2A38), a turn first where she faces another way, a press again where
  the wind holds her ("Slow progress"); `bot.ship()` the nearest ship in Britannia's table; `bot.toShip()`; `bot.landAt
  (x, y)` sail to the water beside a square of the target's region, X-it, walk.
- `bot.huntShip(max)` at a shore beside open water: passes, fights what comes, until a pirate's ship is left; boards.

- [ ] **Step 1:** Write them; `npx eslint tools/pilot/u4`, prettier.
- [ ] **Step 2:** Prove on a cheat spot run (dev tier: Go to, A ship): foot across the mainland, a gate ride to Verity
  Isle and back, a horse ridden, a ship sailed to Serpent's Hold. Shots.
- [ ] **Step 3:** Commit.

### Task 3: The town walker and talk

**Files:** Modify `web/tools/pilot/u4/bot.js`

**Interfaces:**
- `bot.people()` the townsfolk with a conversation on this floor: `[slot, x, y, record]`.
- `bot.talkTo(slot)` walk beside them (doors opened east or west, locked ones jimmied with a key), Talk, then
  `bot.converse(record)`: each line of Your Interest not dimmed but Join (Give to a beggar by Ruling 2), questions by
  Ruling 3, pages turned with A, Take leave; the townsman's keywords not offered noted for a revisit (Ruling 4).
- `bot.doPlace({ shops })` Enter, every floor (Klimb, Descend - never on row 2 of the castle), everyone talked to, the
  shops asked for done, out by the nearest edge; returns `{ place, talked, words, missed }`.
- `bot.lordBritish()` (Help, Health with No when hurt, every topic offered), `bot.hawkwind()` (every virtue asked,
  bands logged).
- `bot.shop(kind, want)` across the counter of kind (`shopAt`'s row): food (`want.food` rations), reagents (each of
  `want.reagents`, paid the price), weapons and armour (`want.weapon`, `want.armour`, readied by the shop's own
  prompt), the horse in Paws, the healer (cure, heal, blood offered: Yes), the inn.
- `bot.wordsNeeded()` `{ mantras: [have, of 8], syllables: [have, of 3], missing: [...] }` from the game's lists.

- [ ] **Step 1:** Write them; lint and prettier.
- [ ] **Step 2:** Prove on the spot run: Britain played through, Lord British's castle both floors, Hawkwind, a food and
  a reagent shop, a weapon bought. Shots.
- [ ] **Step 3:** Commit.

### Task 4: The full run (Modern, no cheats) and the spot checks

- [ ] **Step 1:** New game in Modern from the title; the leg: the mainland places, gold and levels by fights met and
  Lord British, food and reagents bought honestly, a horse from Paws when the gold allows, the gates to Verity Isle,
  Jhelom, Skara Brae and Magincia, a ship hunted and Serpent's Hold and Buccaneer's Den sailed to, revisits; a save kept
  after each place (`bot.keep` to `serve.mjs`). Stop at a clean checkpoint if the wall-clock runs long; measure each part.
- [ ] **Step 2:** Story and Classic spot checks from the cheat run's saves (Ruling 6).
- [ ] **Step 3:** Every bug: a headless test in `web/tests/u4/`, the fix in every mode, a `fixing-1985.md` row if it is
  1985's. Journal: wrong facts fixed with a test; thin or missing hints listed for the owner. Commit each.

### Task 5: The record, the checks, the review

- [ ] **Step 1:** `web/tools/pilot/u4/README.md`: the new calls, the serve script, the run log's new fields.
- [ ] **Step 2:** All the checks of Global Constraints, long output to files.
- [ ] **Step 3:** Whole-branch review by a fresh opus reviewer; its fixes; checks again; commit.

---

## Run record (2026-11-20)

**Rulings made in the run** (beside 1-6 above): the gates link fixed sets - Felucca's counter is three times
Trammel's plus a constant, so each gate opens onto the same three gates every time round, and travel plans the rides
breadth first; the healer is paid only for the poisoned or dead or from a full purse (a hurt Avatar rests outside or
sees Lord British); the full run's Avatar is chosen by Modern's own reading (Honor: a paladin; a mage alone died too
often in the spot run); the full run stops at a clean checkpoint once every word the end needs is heard.

**The full run (Modern, no cheats)**, from the title, about 42 minutes of wall-clock: 14 of the 16 places played
(Buccaneer's Den unvisited, Cove not reachable before 12d), 105 fights, 67 chests, 6 deaths (Lord British's raising
each time: the gold back to 200), level 4 (935 xp), 23890 moves. Every word the end needs heard: the eight mantras
(Humility's turned about) and the Word's three syllables - the courage syllable after a pirate's ship was taken in 46 s
at the shore `bot.huntShip` chose. Valor and Humility at 99, Compassion 71, Honor 67, Honesty 57, Justice 53,
Spirituality 53, Sacrifice 50. A place took 26-67 s to play; a gate ride waited 81-523 turns.

**Spot checks** (from the cheat run's character): Classic - three reagents bought in one visit paid honesty, justice
and honor three times, and a second gold piece to the same beggar 17 moves later paid compassion again (the 16-move
tier); Britain talked through with no townsman angered. Story - the same purchase paid once, the second alms nothing
(the hundred moves). Hunger and poison left to the headless tests.

**Found:** Britain's child's second keyword ("HO E", a space within it) was never offered by controller: fixed in
every mode (`tests/u4/keywords.test.ts`). For the owner: the castle's nameless prisoner's "Yes" (a humility question)
is counted among its clues, so a humble player never completes the castle's Places line; clues behind locked doors
need keys the hints do not mention; keepers whose topic is a word heard elsewhere first.
