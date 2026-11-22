# The owner's rulings after 12e Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Four rulings of the owner's after plan 12e: the hull as the party's armour at sea and no ship sunk by its
hull (Story and Modern); no parked craft shot away (Story and Modern); the gremlin stealing only with a blow that
lands, and less (Story and Modern); and the journal's Tips and each dungeon's spells, read from its files.

**Architecture:** Small changes in `web/src/u4/game/`: `wanderers.ts` (harmFor, partyHit, shootAt, fire), `death.ts`
(the ship-lost line), `game.ts` (where the ship was left, moved from the play screen), `foes.ts` (the gremlin), a new
`dungeonReach.ts` (the reach walk, moved out of the tests so the game can run it) and `dungeonSpells.ts` (what each
dungeon calls for), `journalHints.ts` (the hint's sentence) and `journalPages.ts` (the Tips line). Every change starts
as a failing test in `web/tests/u4/`.

**Tech Stack:** TypeScript, Vitest, Playwright MCP (the screenshots).

**Spec:** the owner's four rulings as given for this plan (recorded in `docs/u4-walkthrough-audit.md` section 12,
"After 12e", by Task 6); `docs/fixing-1985.md` for how a ruling is written down; the port's spec
`docs/superpowers/specs/2026-11-17-ultima4-port-design.md`.

## Global Constraints

- Only `web/src/u4`, `web/tests/u4`, `docs`, `web/tools/pilot/u4` and new U4-only files change. A shared engine file
  that must change stops its item, reported. `docs/features.md` is Ultima V's: untouched.
- Never ship Ultima IV's text or art; new lines are the port's own words; game words (spell and creature names) read
  from the player's files at run time. The private walkthroughs are not quoted.
- Every prompt is a controller menu.
- Rules are `g.options.rules`: `'story' | 'modern' | 'classic'`. Classic stays 1985's in everything here.
- Checks from `web/`: `npm run -s lint`, `npm run -s build`, `npx prettier --check src tests tools`, `npm test`,
  `npm run -s test:nodata`, `node --import ./tools/node-ts.mjs tools/sim/u4fuzz.ts fights=2000` ("0 with faults").
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. No push, no merge.

## Rulings made for this plan (each with its cost if wrong)

1. **"Aboard ship" is partyHit's own test**: in Britannia, not in a fight, the transport a ship. Every blow on the
   whole party so aboard takes the new path in Story and Modern - the chest's bomb too, were one ever opened aboard
   (none can be: Get takes a chest underfoot). Modern kills only by a broadside or a sea creature's fire. A party on
   foot carried by a whirlpool (X-it at sea) is struck on foot, as today. Cost if wrong: none in play.
2. **A hull at 0** (only a Classic save brings one) gives the full blow and stays 0: "never below 1" lowers no further,
   and raises nothing. The multiplier reads the hull clamped to 0-100. Cost if wrong: none in play.
3. **The ship-lost line** is "The ship goes down with all hands!", said by `raised()` before "All is Dark" in Story and
   Modern whenever the party dies in Britannia aboard ship: a Modern broadside's or fire's killing blows, or a fight
   lost aboard - that path exists (startFight raises with the transport still the ship; beginBattle never changes it).
   Hunger and poison never kill in Story and Modern, so nothing else reaches it. Classic says only its own "Thy Ship
   Sinks!". Cost if wrong: one line.
4. **The cannon spares parked craft too** (Story and Modern): CMD_Fire clears any thing (slots 8+) it meets, a parked
   ship or horse among them; now it stops there, as an enemy's missile does. Cost if wrong: a craft in the way cannot be
   cleared by cannon.
5. **Where the ship was left moves to U4Game** (`g.shipX`, `g.shipY`; the play screen's fields delegate, as gallop
   does), so a missile can find it. Not saved, as before: after a load no parked ship is the party's, and a shot at one
   just stops. Cost if wrong: a Modern hull not docked once after a reload.
6. **A gremlin's blow "lands"** when it passes Protection and the armour (foes.ts melee reaches blow), whatever its
   damage. The theft follows the blow, its sound after the blow's; only on the turn the gremlin stands and strikes (not
   the fleeing one's last blow, which never stole). Cost if wrong: none.
7. **The Tips line** is the first page's last line, after Clues heard, always readable; each tip a line (its title), its
   note a short summary, A its page. Spell and creature names from the files. Cost if wrong: one scroll.
8. **What a dungeon calls for**, from its .DNG at run time, by the port's reach walk (reach.test's, moved to
   `dungeonReach.ts`): from level 1 at (1,1), Dispel allowed, the Abyss's altars answered; only the rooms the walk
   enters in that dungeon count.
   - Dispel: some goal - a stone's altar, an altar room of level 8 (the Abyss: each altar, and every level) - is reached
     with Dispel and not without.
   - Undead: one of C_636D's undead (ghost, phantom, skeleton, lich) in a room.
   - Negate: a Reaper or a Balron (the two whose sleep Negate stills) in a room.
   - Tremor: a ghost or a zorn (the two that walk into rock) in a room with ground no blow reaches (combat.ts unstruck).
   Corridors' wandering foes are not counted (they come by chance). The files put skeletons nearly everywhere, so
   Undead is in most lists. Cost if wrong: longer lists than the owner wants; one definition to change each.
9. **The Abyss's spells sentence** is the computed list, with Heal added (the owner's "many Heal", after 12e, which no
   file shows); its fleet and lagoon sentences kept. Cost if wrong: one sentence.

## Review Focus

1. A Modern party aboard at hull 1 under four broadsides: hull stays 1, blows near full, members may die, and the death
   says the ship-lost line before the raising, the party on foot at the castle (Task 1).
2. Story at hull 1, members at 1 hit point, a twister's four blows aboard: no one dies, the hull stays 1 (Task 1).
3. A ship left at shipX/shipY with the party on foot beside it: a pirate's broadside stops at the ship (Modern: hull -10,
   never under 1; Story: nothing), the party unharmed by that shot (Task 2).
4. A gremlin turned by Protection in Modern: no food taken, no 'stolen' sound (Task 3).
5. The Dungeons page in Retro's narrow log: a hint with spells goes to its own page, not cut off (Task 5, browser).

---

### Task 1: The hull as the party's armour at sea (ruling 1 of the owner's)

**Files:**
- Modify: `web/src/u4/game/wanderers.ts` (Harm, harmFor, partyHit), `web/src/u4/game/death.ts` (raised)
- Test: `web/tests/u4/wanderers.test.ts`, `web/tests/u4/death.test.ts`

**Interfaces:**
- Produces: `Harm.armour: boolean` - the hull as armour (Story and Modern aboard ship); `SHIP_LOST` (death.ts) the line.

- [ ] **Step 1: Failing tests.** wanderers.test "takes the hull as armour aboard ship in Story and Modern": every roll
  24 (struck, 24): hull 99 -> members unhurt, hull 89; hull 89 -> 24 * 11 / 100 = 2 off each, hull 79; hull 5 -> 22
  off, hull 1; hull 1 -> 23 off, hull 1; never sunk; whirlpool and twister aboard (four blows, hull 50 -> 10); Modern's
  broadside at hull 1 and 5 hit points kills, Story's leaves 1; Modern's whirlpool and twister leave 1. Classic as
  today (hull 5 sinks). The existing "harms ship and crew" test re-pinned to the new rules. death.test: a Modern
  party killed aboard (partyHit) and a fight lost aboard (raised with transport a ship) say SHIP_LOST before the
  death's lines, on foot at the castle after; Classic and a party on foot say nothing of a ship.
- [ ] **Step 2: Run, see them fail.** `npx vitest run tests/u4/wanderers.test.ts tests/u4/death.test.ts`
- [ ] **Step 3: Implement.** harmFor: aboard and not Classic, `{ hull: true, sink: false, kill: modern && broadside,
  armour: true }`; partyHit: with `armour`, read the hull, lower it by 10 to no less than 1 (ruling 2), scale each
  blow by `floor(n * (100 - hull) / 100)`. raised: the line first (ruling 3). Doc comments.
- [ ] **Step 4: Run, see them pass.** Then `npx vitest run tests/u4`.
- [ ] **Step 5: Docs and commit.** fixing-1985.md Combat: the "Harm to ship and crew by mode" row rewritten (the
  owner's).

### Task 2: Parked craft never shot away (ruling 2)

**Files:**
- Modify: `web/src/u4/game/game.ts` (shipX, shipY), `web/src/u4/game/play.ts` (delegate), `web/src/u4/game/wanderers.ts`
  (shootAt, fire)
- Test: `web/tests/u4/wanderers.test.ts`

**Interfaces:**
- Produces: `U4Game.shipX`, `U4Game.shipY` (numbers, 0 at start).

- [ ] **Step 1: Failing tests.** A pirate three squares off, lined up, a ship parked between at (shipX, shipY), the
  party on foot: Modern - the ship stands, hull 50 -> 40, and at 5 -> 1, at 1 stays 1; Story - the ship stands, hull as
  it was; Classic - the ship cleared, hull as it was. A horse between: stands in Story and Modern. A parked ship not at
  (shipX, shipY): stands, hull untouched. The cannon at a parked ship: stands in Story and Modern, cleared in Classic.
- [ ] **Step 2: Run, see them fail.**
- [ ] **Step 3: Implement** ruling 2's and 4's. MoveWorld keeps `shipX`/`shipY`; U4Play's become getters/setters on g.
- [ ] **Step 4: Run, see them pass.**
- [ ] **Step 5: Docs and commit.** fixing-1985.md Combat row (the owner's), with what else could clear a parked craft
  (found: the cannon, ruled; the fleet writes slots 0-7 only, where no craft is ever put; the window lets go of 0-7
  only; freeSlot and X-it already spare craft; the swallow spares them in Story and Modern).

### Task 3: The gremlin (ruling 3)

**Files:**
- Modify: `web/src/u4/game/foes.ts` (melee returns whether it landed; foeTurn)
- Test: `web/tests/u4/foes.test.ts`

**Interfaces:**
- Produces: `gremlinTakes(rules: Rules): number` - 2500 Classic, 1500 Modern, 500 Story (hundredths).

- [ ] **Step 1: Failing tests.** A gremlin beside the member, food 3000: Classic - 500 left, struck or turned (armour
  turns it: still 500); Modern - landed 1500 left, turned (armour, Protection) 3000; Story - landed 2500, turned 3000;
  'stolen' sounded only with a theft (fightSounds' calls).
- [ ] **Step 2: Run, see them fail.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run, see them pass.**
- [ ] **Step 5: Docs and commit.** fixing-1985.md: a Combat row (the owner's); the "same in both" line's gremlin.

### Task 4: What each dungeon calls for (ruling 4's second half)

**Files:**
- Create: `web/src/u4/game/dungeonReach.ts` (roomSides, partySides, roomExits from tests/u4/dungeonWalk.ts; walkDungeon
  from reach.test), `web/src/u4/game/dungeonSpells.ts`
- Modify: `web/tests/u4/dungeonWalk.ts`, `web/tests/u4/reach.test.ts` (import them), `web/src/u4/game/journalHints.ts`
- Test: `web/tests/u4/dungeonSpells.test.ts`, `web/tests/u4/journalPages.test.ts`

**Interfaces:**
- Produces: `walkDungeon(dungeons: Map<number, Dungeon>, from: [loc, z, x, y], answered?: readonly number[], dispel =
  true): { cells: Set<string>; rooms: Set<string> }`; `type CalledSpell = 'dispel' | 'negate' | 'tremor' | 'undead'`;
  `dungeonSpells(data: U4Data, place: number): CalledSpell[]` (17-24, memoised); `spellsHint(g, place): string`.

- [ ] **Step 1: Failing tests.** dungeonSpells.test: each dungeon's list as the files give it (pinned literals,
  checked by hand against the walk); the check bites - Deceit with its energy fields made floor loses Dispel, a room
  given a zorn gains Tremor, every room's undead made orcs loses Undead; the Dungeons page's hints name exactly the
  computed spells, by the files' names; the Abyss's keeps the fleet, the lagoon and Heal.
- [ ] **Step 2: Run, see them fail.**
- [ ] **Step 3: Implement** ruling 8 and 9; the dungeon line's hint `placeHint(...) + spellsHint(...)`.
- [ ] **Step 4: Run, see them pass,** reach.test and dungeonPlay.test unchanged in what they pin.
- [ ] **Step 5: Commit.**

### Task 5: The journal's Tips (ruling 4's first half)

**Files:**
- Modify: `web/src/u4/game/journalPages.ts` (journalTop), `web/src/u4/game/journalHints.ts` (tips)
- Test: `web/tests/u4/journalPages.test.ts`, `web/tests/u4/fightMagic.test.ts`, `web/tests/u4/foes.test.ts`

**Interfaces:**
- Produces: `tips(g: U4Game): { title: string; detail: string }[]` (journalHints.ts).

- [ ] **Step 1: Failing tests.** journalPages.test: Tips on a new game's first page, opening onto at least Tremor,
  Undead, Dispel, Negate, Poison and sleep, Leaving a room, Gremlins (each mode's words), The Abyss; each title within
  the menu's 21; the gremlin's tip in Classic says 25, Modern 15, Story 5. The claims pinned: fightMagic.test "Tremor
  strikes a zorn in rock no blow reaches" (field 0x08 under it); foes.test "a poisoned member is not slept by the
  Balron's or the Reaper's spell, nor a gazer's missile; a sleep field in a fight still takes one" (combat afterTurn);
  Negate stills the Reaper's spell too; Undead frightens a ghost; rooms.test's "Fleeing a room costs nothing" already
  pins leaving a room.
- [ ] **Step 2: Run, see them fail.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run, see them pass.** Then the browser (Playwright): the dev server, a new game, the journal's Tips and
  a tip's page, the Dungeons page and a dungeon's hint, in Retro and Enhanced; `screenshots/u4-tips-*.png`.
- [ ] **Step 5: Commit.**

### Task 6: The record and the checks

- [ ] `docs/u4-walkthrough-audit.md` section 12, "After 12e": the three awaiting items replaced by the rulings as built.
- [ ] Every check of the Global Constraints, the output's tails read.
- [ ] One fresh opus review of the whole branch; Critical and Important fixed by TDD; commit.
