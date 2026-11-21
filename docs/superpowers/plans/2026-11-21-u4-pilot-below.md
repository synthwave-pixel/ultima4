# Plan 12d: Things and below (Ultima IV's pilot) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Ultima IV bot (`web/tools/pilot/u4/bot.js`) learns to keep a ship and hunt pirates where they come, to
finish 12c's two shrines and the eighth companion, to fetch Search's things by their moons (the locked doors' keys,
the skull cast at the Abyss's mouth), to fly the balloon by the wind to the white stone and Cove, and to play the six
dungeons in the first person for their stones and the key's three parts; then it plays the leg in Modern with no cheats
from 12c's last clean save, with Story and Classic spot checks where their rules differ.

**Architecture:** As plans 12b and 12c: one console script, evaluated in the dev server's page through Playwright's
evaluate (served by `serve.mjs` on 5199), pressing only the controller's keys and reading `window.u4` and the game's
modules. Every square, thing, stone, room and moon is read from the player's files at run time (`exe.items.search`,
`exe.places`, the dungeons' files). Below ground the bot plans as the headless walker does (`web/tests/u4/dungeonWalk.ts`,
imported through the dev server): the level as it stands for corridors, the dungeon's file for the rooms' sides - now
the sides a whole party of `size` can leave by. Bugs the run finds become headless tests in `web/tests/u4/` and fixes in
`web/src/u4/`.

**Tech Stack:** Plain browser JavaScript (the bot), TypeScript and Vitest (fixes, the walker, the journal), Playwright
MCP tools.

**Spec:** `docs/u4-walkthrough-audit.md` sections 4 (milestones 8-10, 12), 8 item 4 ("12d, Things and below"), 9-11
(the owner's answers) and 12 with its "After 12c" (the rulings since); plans 12b and 12c
(`docs/superpowers/plans/2026-11-20-u4-pilot-britannia.md`, `...-virtue.md`) and their run records;
`docs/u4-dungeon-audit.md`.

## Global Constraints

- Shared files (anything outside `web/src/u4`, `web/tests/u4`, `docs`, `web/tools/sim`, `web/tools/pilot/u4`, or new
  U4-only files) do not change; one that must is reported, that part stopped.
- Never ship Ultima IV's text or art; no guide text in the repository. Game words go to the log as facts, not quotes.
- The bot presses only controller keys in Controller input and never writes `window.u4` (`bot.restore` at the title
  aside, plan 12c's Ruling 1).
- The full run takes no cheat; the spot run takes the dev tier. No act that loses an Eighth: no town chest, no attack on
  the innocent, no boast, no short payment, no flee from an evil foe unhurt in a corridor, blood never refused, the
  skull never held aloft (Use skull only on the Abyss's mouth's square, where it is cast in).
- Saves and logs in the git-ignored `screenshots/u4-pilot/`; screenshots in `screenshots/`.
- Checks from `web/`: `npm run -s lint`, `npm run -s build`, `npx prettier --check src tests tools`, `npm test`,
  `npm run -s test:nodata`, `node --import ./tools/node-ts.mjs tools/sim/u4fuzz.ts fights=2000` ("0 with faults").
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Facts the leg rests on (read from the files; checked against the code)

- **The checkpoint** (`save-v-join-12`, 52542 moves): Magincia's gate (187, 169) on foot, a party of seven (Cedric the
  paladin, level 7, 3946 experience; Iolo, Mariah, Julia, Jaana, Shamino, Katrina), the party's experience in all 10013,
  every virtue 0 but Honesty and Humility (99), every rune, the horn, no stone, 382 gold, no food, 8 keys, 2 torches.
  Three ships lie in Britannia's table: (132, 188), (135, 248) at sea, (124, 82) on Lock Lake.
- **Search's things** (`exe.items.search.finds`, search.ts): in Britannia - mandrake (182, 54), (100, 165) and
  nightshade (46, 149), (205, 44) at the new moons, once a sixteen of moves; the bell (176, 208), the wheel (96, 215) and
  the skull (197, 245, new moons) on water (Search from the ship); the black stone (224, 133: gate 0's square, new
  moons); the white stone (64, 80: grass amid mountains, reached aloft). In places - the book (Lycaeum 6, 6), the
  telescope (Lycaeum 22, 3), the candle (Cove 22, 1), the mystic armour (Empath Abbey 22, 4), the mystic weapons
  (Serpent's Hold 8, 15); the arms only for an Avatar of all eight. Things give 400 experience, a stone 200.
- **The skull** (use.ts): held aloft anywhere but the Abyss's mouth (233, 233) it lowers every virtue 5 (an Eighth
  lost); Use there casts it in (every virtue up 10, ITEM.castSkull). The bot uses it only there.
- **The balloon** (town.ts leave): out of Hythloth by its mouth (0xEF, 0xF0) a balloon waits at (0xE9, 0xF2). Lord
  British's castle's ladder on its second row leads into Hythloth's first level at (5, 5) (dungeon.ts intoHythloth).
  Aloft (Klimb) it drifts a square a turn with the wind (move.ts drift: wind 0 east, 1 south, 2 west, 3 north); the wind
  turns a quarter one turn in 64 (windTurn); it lands only on grass (0x04: Descend); X-it off it landed. Search works
  aloft (fixing-1985.md). Cove's land (five squares) is walled by mountains from the mainland and lies on Lock Lake,
  which no sea reaches: a whirlpool's ship lands there and stays.
- **The stones and the key** (search.ts, use.ts C_01E1, battle.ts ALTAR_LINKS): each of the six dungeons' altar (cell
  0xB0) searched gives its stone; an altar room (room 15 on level 8: x 3 Love, less Truth, more Courage) gives its part
  for the four stones of KEY_COLOURS (Truth 0x69, Love 0x5A, Courage 0x74: each needs the white stone), Used by the member
  on its middle (5, 5) during the room's fight. Hythloth's eighth level opens on all three.
- **Rooms** (combat.ts): a room ends only when every member has left it, all by the same side; leaving a room costs no
  virtue (fleeCosts: not in a room). Auto combat passes when no foe is left, and hands back after its idle turns.
- **Pirates** (wanderers.ts spawn): one turn in 16 each empty slot of the first four may take a creature six squares
  or more off the party both ways: on deep or medium water one time in eight a sea creature, a pirate two times in
  eight; on land always one of the orcs and their betters. A creature that cannot reach the party keeps its slot while
  the party stays in its window.
- **Modern's join** (talk.ts): `100 * size + 100` no more than the Avatar's hit points, or the level the party's
  experience in all gives (`levelFor(total)`, 6400 for level 8): the checkpoint's 10013 lets the eighth in now.

## Rulings (recorded here and in the report)

1. **The ship is guarded**: the bot plans at sea round whirlpools and twisters (two squares off), boards before a sea
   creature comes at it on a shore beside the ship, sails off from a hostile at sea where the hull is under 30, and
   tracks its ship (`bot.log.ship`): lost, it hunts again. The wheel is taken first (the hull 99). Cost if wrong: a
   ship lost costs a hunt.
2. **The hunt moves on** when the four slots stand full of creatures that never come (sea creatures parked offshore) for
   a hundred turns: to the next shore spot of the land at least 40 squares off, and back. Cost if wrong: hunts as long
   as 12c's.
3. **Cove by the balloon**, not a whirlpool (a whirlpool's ship stays on Lock Lake). Cost if wrong: the balloon's wind
   wait; the whirlpool is the fallback, said so.
4. **Order**: the shrines, Geoffrey and the mystic arms first (the party strongest below), then the things, the six
   dungeons, the balloon (through Hythloth from the castle), the black stone, the key's parts at Hythloth's eighth
   level. Cost if wrong: harder dungeons.
5. **Rooms fought** with auto combat while foes stand, then the members walked out by the planned side; a party badly
   hurt (a member awake under a quarter) walks out at once (no virtue lost in a room). Corridor fights fought out.
   Cost if wrong: more deaths or fewer clears.
6. **The skull** fetched at the new moons from the ship and cast in at once at the mouth (233, 233), the square
   stepped onto from the isle. Cost if wrong: the skull kept to 12e.
7. **Mandrake and nightshade**: one square of each searched at the new moons, the nearest on the way. Cost if wrong:
   none for the quest (they are spells' reagents).

## Review Focus

1. Use skull anywhere but (233, 233) loses an Eighth: `bot.castSkull()` refuses unless the party stands there.
2. An altar room's Use stones must put exactly the room's four (KEY_COLOURS) in, by the menus' colours, and only by the
   member on (5, 5); else nothing and the bot moves the right member there first.
3. A room's exit side must be one every member can reach (the party of `size`): `roomExits(..., size)` tested.
4. The balloon must never be left aloft over water with no grass ahead in the wind (it cannot land): the planner lands
   on grass whenever the wind is wrong, and Search is pressed only on the stone's own square.
5. A search at sea (bell, wheel, skull) is pressed with the ship on the square itself, not beside it.

---

### Task 1: The locked doors in the thing hints (the owner's approval)

**Files:** Modify `web/src/u4/game/journalHints.ts`, `web/src/u4/game/journalPages.ts`; Test
`web/tests/u4/journalPages.test.ts`

**Interfaces:** Produces `THINGS_BARRED: Readonly<Partial<Record<string, Barred>>>` (by Search's `what`: book,
mysticArmour as the maps say) and `thingHint(g, t, barred?)`.

- [ ] **Step 1:** Extend the map-walking test: every Search find in a place (place > 0, not a rune) gets
  `barred(place)(x, y)` equal to `THINGS_BARRED[what]`; the book's hint and the mystic armour's end "A locked door stands
  in the way: bring a key."; the telescope's has no "locked". Run: fails (no export).
- [ ] **Step 2:** Add `THINGS_BARRED` and the optional barred argument; journalPages passes `THINGS_BARRED[what]` for
  the items' and the things' lines. Run the test: passes. Commit.

### Task 2: The room sides for a party of `size`

**Files:** Modify `web/tests/u4/dungeonWalk.ts`; Test `web/tests/u4/reach.test.ts` (or `dungeonPlay.test.ts`)

**Interfaces:** `roomExits(dungeons, loc, z, x, y, facing, size = 1)`: the sides every one of the first `size` places
of the entry block reaches (triggers any member fires open for all); `pilot(g, goals, met)` uses `g.s.size`.

- [ ] **Step 1:** Test: for every room of the six dungeons and every entry facing, `roomExits(..., 8)`'s sides are a
  subset of `roomExits(..., 1)`'s, and for at least one room smaller; a room's sides for 8 are each reached from every
  member's place by `roomSides`. Fails (no size).
- [ ] **Step 2:** Implement; the walker's own walk tests still pass. Commit.

### Task 3: Means, the join gate, Geoffrey

**Files:** Modify `web/tools/pilot/u4/bot.js`

**Interfaces:** `bot.roomForOne()` reads Modern's party experience (`levelFor` of the total); `bot.provision({ food,
torches, keys })` the nearest food shop and guild (paid in full); `bot.readyAll(kind, index)` Ready weapon / Wear
armour for every member by the menus.

- [ ] **Step 1:** Write them; lint and prettier (`npx eslint tools/pilot/u4`, `npx prettier --check tools`).

### Task 4: The ship kept, pirates hunted where they come

**Files:** Modify `web/tools/pilot/u4/bot.js`; Test `web/tests/u4/wanderers.test.ts` (a stood shore's pirates)

**Interfaces:** `bot.path` at sea keeps two squares off whirlpools and twisters; `bot.huntShip({ max })` (Ruling 2);
`bot.guardShip()` (Ruling 1) called from `walk`'s steps aboard and ashore beside it; `bot.log.ship`.

- [ ] **Step 1:** Headless check (wanderers.test): a party standing at 12b's and 12c's hunt squares for 3000 turns with
  the spawn and creatures' turns as play.ts runs them - pirates spawned, and how many slots stand full of sea
  creatures. A port bug (pirates never spawned or never able to come beside) is fixed in every mode with the test.
- [ ] **Step 2:** The bot's hunt and guard; lint, prettier. Commit.

### Task 5: Below ground in the first person

**Files:** Modify `web/tools/pilot/u4/bot.js`

**Interfaces:** `bot.dungeon(goals, { budget })`: goals as `dungeonWalk.ts Goal` plus `{ key: altar }` (a part at an
altar room) and `{ out: true }` (the way out, Klimb on level 1's up ladder); planned by `dungeonWalk.ts`'s exports
(imported through the dev server: `roomExits`, `node`), pressed by the d-pad and A's menus; torches lit when dark; a
room fought by auto combat, then each member's turn stepped to the side (`toward`, fields dispelled, foes in the way
struck by Attack), the key's part Used by the member walked to (5, 5) first. `bot.stoneAt(loc)` the dungeon entered,
its altar searched, out again; `bot.keyParts()` into Hythloth from the castle, level 8's three altar rooms, out by its
mouth.

- [ ] **Step 1:** Write them; lint, prettier.
- [ ] **Step 2:** Cheat spot run: a dungeon's stone and one key part with the dev tier (The companions, Raise every level,
  The quest's items, Go to). Shots. Commit.

### Task 6: The things, the balloon, the black stone, the skull

**Files:** Modify `web/tools/pilot/u4/bot.js`

**Interfaces:** `bot.thingRows()` Search's table with held; `bot.newMoons()` turns passed in Britannia till both moons
new (`moonsAhead`); `bot.searchAt(what)` (travelled, the ship on the square for one at sea, the moons waited where they
matter, a locked door's keys); `bot.castSkull()` (Ruling 6); `bot.balloon()` through Hythloth to its mouth, boarded;
`bot.fly(x, y, { land })` the wind planner; `bot.whiteStone()`, `bot.cove()` (candle), `bot.blackStone()`.

- [ ] **Step 1:** Write them; lint, prettier; proved in the spot run. Commit.

### Task 7: The full run (Modern, no cheats) and the spot checks

- [ ] **Step 1:** From `save-v-join-12` (Ruling 4's order), a save kept after each milestone; measure time, moves,
  fights, deaths, Eighths, party, level, things, stones, parts, dungeons. Stop at a clean save if the session runs long.
- [ ] **Step 2:** Story and Classic spot checks from cheat-run saves: a dungeon's fights (Classic kills at an orb or a
  trap; Story's softer harm), experience and the join (Classic's killer's experience, Story's Avatar whole).
- [ ] **Step 3:** Every bug: a headless test, the fix in every mode, a `fixing-1985.md` row if 1985's. Commit each.

### Task 8: The record, the checks, the review

- [ ] **Step 1:** README: the new calls; this plan's run record.
- [ ] **Step 2:** All the checks; the whole-branch review by a fresh opus reviewer; fixes with tests; checks again;
  commit.

---

## Run record (2026-11-21)

**Rulings made in the run** (beside 1-7 above): the plan's "fewer sides for eight in some room" is false of the files -
every room's sides are shared by all eight places (the test pins it; the walker plans by the party's size anyway); the
hunt's spot is a Monte Carlo of 1985's pirate chase (below); the balloon is had by crossing Hythloth from the castle -
its mouth lies in a valley no ship reaches; the candle came by Lock Lake in the full run (a whirlpool carried the
ship there: Ruling 3's fallback taken as it came, the party ferried off Cove by the same ship); rooms are fought by auto
combat till the party on the field has a third of its hit points, then walked out of; a walk below goes out only by a
dungeon whose way up is on the castle's land or a gate's (Shame's isle of four squares left the party with no ship);
the key's parts are had from the dungeon the party's own land has a way into, else Hythloth from the castle; in a fight
with no foe in reach the stock's ranged weapons are readied (a class's own), a foe on ground no blow reaches is drawn
off it, and the mystic swords readied again after. The bot was fixed and evaluated again several times in the run (its
own faults: no cheat, the game state carried on).

**Found in the port:** no port bug. Faithful to 1985 and worth the owner's eye (design questions in the report): a
pirate chases in a straight line only (C_5443, C_5500), so land between leaves it turning - why 12c's hunts behind
Verity's and the north coast's land met none (pinned by `wanderers.test`); the things' 24 slots fill with the chests
fights leave and a new thing then takes a random slot (C_8228) - the balloon was lost so in the spot run; a foe on
ground no blow reaches (COM_CheckHitable: a zorn on a mountain, a serpent off a ship's rail) stalemates a fight whose
only way out costs an Eighth (fleeing an evil foe unhurt, "Battle is lost!"); the moons come round new every 512
moves for 24 (checked by the moons' own stepping), while a reagent's tier is the moves' sixteens, so one reagent found
at a window's start can bar the other's at the next window's start; a whirlpool's ship is kept on Lock Lake.

**The full run (Modern, no cheats)** from `save-v-join-12` (52542 moves): 289 minutes of wall-clock (with the bot's
fixes and reloads), 47198 moves (to 99740), 96568 keys, 622 fights, 11 deaths (the party raised each time; most at sea
or on the long hunts with the party poisoned or starving), 410 chests. At the end: a party of eight (Geoffrey joined by
Modern's gate on the party's experience, 10013 of it, no level of the Avatar's needed), the Avatar level 8 (9999
experience; the party's 35182 in all), every virtue an Eighth (Honesty's and Humility's shrines, the horn sounded again
on the way down), all eight stones (the six dungeons' played in the first person: Deceit 998 s, Despise 669 s, Destard
117 s, Wrong 780 s, Covetous 685 s, Shame 338 s - Shame's reached by Covetous's altar rooms), the white stone by the
balloon (Hythloth crossed, 1197 s), the black stone at gate 0's square at the new moons, the key's three parts at
Shame's eighth level's altar rooms (in 50 moves), the bell, book (the Lycaeum's locked door), candle (Cove), horn,
wheel (the hull 99), the skull at the new moons and cast in at the Abyss's mouth (every virtue still an Eighth), the
mystic arms by Search (eight of each, readied by all), the telescope, nightshade. Not had: mandrake (two tries at the
new moons said nothing: the reagent's sixteens, above; the bot now tries the window's next sixteen). Saves: `b-*` in
`screenshots/u4-pilot/` (the last clean ones `b-eight-stones`, `b-skull-cast` at the Abyss's mouth).

**Spot checks** (from cheat-run saves and `v-join-12` with its rules changed): the join - Story and Classic refuse
Geoffrey to the party of seven (the Avatar's 700 hit points, 800 wanted), Modern takes him on the party's experience;
a dungeon fight's experience - Classic to each killer (18, 12, 8, 19), Story the Avatar's whole (18) and three to each
companion, Modern shared among the living (a small kill's odd points to its killer: 15, 5, 5). The cheat spot run
proved the stone of Deceit, Hythloth crossed to the balloon, the white stone, Cove's candle, the wheel, the bell, the
skull found and cast, both shrines, the book, the telescope, the black stone, nightshade and mandrake.
