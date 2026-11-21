# The owner's rulings after 12d Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Four rulings of the owner's after plan 12d: a thing a fight leaves never erases the party's craft; no Eighth
lost fleeing foes that nothing can strike (Story and Modern); stocks of consumables to 999 in one storage for every
mode, Classic's 99 a soft cap; and three journal hints on how four dungeons are reached, each pinned by the world map.

**Architecture:** Small changes in `web/src/u4/game/`: a new `slots.ts` (which of Britannia's things' slots may be
written over) and `stock.ts` (the caps and the one addition every stock goes through); a ground test factored out of
`combat.ts` nextStep; per-reagent search tiers in `virtue.ts`'s VirtueState; the Ztats pages fitted to three figures;
`journalHints.ts` gaining a dungeon's way in. Every change starts as a failing test in `web/tests/u4/`.

**Tech Stack:** TypeScript, Vitest, Playwright MCP (the screenshots).

**Spec:** the owner's four rulings as given for this plan (recorded in `docs/u4-walkthrough-audit.md` section 12,
"After 12d", by Task 6); `docs/fixing-1985.md` for how a ruling is written down; the port's spec
`docs/superpowers/specs/2026-11-17-ultima4-port-design.md`.

## Global Constraints

- Only `web/src/u4`, `web/tests/u4`, `docs`, `web/tools/pilot/u4` and new U4-only files change. A shared engine file
  that must change stops its item, reported.
- Never ship Ultima IV's text or art; new lines are the port's own words. The private walkthroughs are not quoted.
- Every prompt is a controller menu.
- Rules are `g.options.rules`: `'story' | 'modern' | 'classic'`; `easedKarma(rules)` is `rules !== 'classic'`.
- Checks from `web/`: `npm run -s lint`, `npm run -s build`, `npx prettier --check src tests tools`, `npm test`,
  `npm run -s test:nodata`, `node --import ./tools/node-ts.mjs tools/sim/u4fuzz.ts fights=2000` ("0 with faults").
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. No push, no merge.

## Rulings made for this plan (each with its cost if wrong)

1. **Every place that writes into an occupied slot of Britannia's spares the craft**, not only C_8228: X-it's
   C_4164 (`move.ts` leave, `cheats.ts` leaveCraft) and Hythloth's balloon (`town.ts` leave, slot 31). X-it keeps
   1985's roll (16-31) and goes round 16-31, then 8-31, to the next slot holding no craft; with none (24 craft) 1985's
   slot. The balloon out of Hythloth goes to slot 31 unless another craft is there, else the first free slot, else the
   next slot round holding no craft, else nowhere. Cost if wrong: none to play; a craft once lost now kept.
2. **The stalemate is judged at each member's flight**, from where the foes stand then (a zorn may step off its
   mountain between flights), and again at the end - the same as the last flight's, since the foes have no turn after
   the last member leaves. Cost if wrong: a member fleeing early, while a foe could still be struck, pays as before.
3. **Tremor does not break a stalemate**: the test is the ground (COM_CheckHitable) alone, as the owner put it; a party
   with Tremor mixed could still reach a foe under 192 hit points on a mountain. Cost if wrong: such a party flees free
   where it could have fought on.
4. **The stalemate's line** is the port's: "The foe stands beyond reach!", said in place of "Battle is lost!". No
   creature not evil can stand on such ground (foes.ts foeStep: only the phasers - ghosts and the zorn - and they are
   evil), so fledInnocent never meets it; the end takes no deed either way, as ruled.
5. **Daggers and flasks of oil are the consumable arms** (999); every other weapon, all armour and the sextants stay at
   99 in every mode. Food's and gold's caps, and the food shop's 99 packs a time, are unchanged.
6. **Retro's Ztats fits three figures by the count taking its separator's cell**: `C150DAG` beside `C-5-DAG` (weapons,
   armour, reagents), `A150` beside `A-05` (mixtures); the equipment's counts are three wide where any passes 99.
   Enhanced already widens (listLines) and fits. Cost if wrong: a look the owner may want otherwise.
7. **Per-reagent tiers live in VirtueState** (`found: [nightshade, mandrake]`, -1 never; the find deed's throttle, as
   VirtueState holds the others'), used in Story and Modern; Classic reads and writes PARTY.SAV's `lastFound` as 1985.
   An older save starts with both free. Switching modes, each keeps its own record. Cost if wrong: a reagent found once
   more after a switch.
8. **Deceit joins the hints**: the map puts its mouth on a small isle of its own as well, cut off as Covetous's and
   Shame's are. The map corrects the owner's words: Covetous's mouth is a lone square of shore walled by mountains,
   Shame's lies in a hollow of the mountains an inlet of the sea reaches; only Deceit's is an isle. Cost if wrong: one
   line more than asked.

## Review Focus

1. A save switched from Modern to Classic with 500 of a reagent: Search, the shop, mixing, readying and cheats must
   never lower it (Task 3's soft-cap tests, each site).
2. All 24 things' slots holding craft: freeSlot leaves nothing, X-it still parks (Task 1).
3. A zorn on a mountain with a second foe on grass: costs as before until the second is gone (Task 2).
4. A three-figure count on every Ztats page in both looks stays inside columns 24-38 (Task 4, and the screenshots).
5. An older save with no `found` in its virtue state loads, both reagents free (Task 3).

---

### Task 1: The party's craft never erased (ruling 1, every mode)

**Files:**
- Create: `web/src/u4/game/slots.ts`
- Modify: `web/src/u4/game/combat.ts` (freeSlot, leftBehind), `web/src/u4/game/move.ts` (leave),
  `web/src/u4/game/cheats.ts` (leaveCraft), `web/src/u4/game/town.ts` (leave)
- Test: `web/tests/u4/slots.test.ts`; `web/tests/u4/death.test.ts`

**Interfaces:**
- Produces: `isCraft(tile: number): boolean` (0x10-0x15, 0x18); `spareSlot(n: Npcs, from: number, lo: number, hi:
  number): number` - `from` and on, round `lo..hi`, the first slot whose thing is no craft, or -1.

- [ ] **Step 1: Failing tests.** death.test "never erases the party's craft": slots 8-31 full of chests, a balloon at
  one slot and a ship at another, 200 seeds of `lcg`: after `endFight(..., 'won')` both craft are where they were and a
  chest stands at the foe's square; with all 24 slots craft, nothing changes. A pirate's ship left likewise. slots.test:
  `spareSlot` round the range; X-it (`xit` of a MoveWorld with slots 8-31 full, craft at 16-31 but one) parks the ship
  at the one slot; the balloon out of Hythloth with a ship in slot 31 keeps the ship.
- [ ] **Step 2: Run, see them fail.** `npx vitest run tests/u4/death.test.ts tests/u4/slots.test.ts`
- [ ] **Step 3: Implement.** freeSlot rolls as before (`8 + random % 24`), then `spareSlot(n, roll, 8, 31)`; -1 is
  nothing left (`put` does nothing). leave/leaveCraft: `spareSlot(n, roll, 16, 31)`, then `(n, roll, 8, 31)`, then the
  roll. town.ts leave: ruling 1's order.
- [ ] **Step 4: Run, see them pass.** Then the whole `tests/u4`.
- [ ] **Step 5: Docs and commit.** A row in `docs/fixing-1985.md` Combat: a bug, every mode.

### Task 2: No Eighth lost to foes beyond reach (ruling 2, Story and Modern)

**Files:**
- Modify: `web/src/u4/game/combat.ts` (nextStep, fleeCosts, fleeRisk, endFight)
- Test: `web/tests/u4/fightfixes.test.ts`

**Interfaces:**
- Produces: `unstruck(t: number): boolean` - ground no blow, missile or spell enters (0x49 not such ground);
  `beyondReach(g: U4Game): boolean` - eased rules, a foe on the field, and every foe on unstruck ground;
  `fleeRisk` exported for the test.

- [ ] **Step 1: Failing tests.** A field with one orc-tiled evil foe (a zorn, 0xEC) on a mountain (field 0x08), the
  member at full hit points at the edge. Modern and Story: `fleeCosts` false, `fleeRisk` empty (Story with valor at 0:
  no question), `endFight('fled')` leaves valor as it was and says "The foe stands beyond reach!", not "Battle is
  lost!". Classic: costs, risk, "Battle is lost!" and valor down 2, as now. A second foe on grass: costs as before in
  Modern. A foe in a secret door (0x49): not beyond reach. `nextStep` into a mountain still null (unchanged).
- [ ] **Step 2: Run, see them fail.**
- [ ] **Step 3: Implement** `unstruck` from nextStep's test, `beyondReach`, and the three call sites.
- [ ] **Step 4: Run, see them pass.**
- [ ] **Step 5: Docs and commit.** fixing-1985.md Combat row (the owner's): Story and Modern; the serpent in water is
  struck by missiles and spells, so not covered; ruling 2's when, ruling 3's Tremor.

### Task 3: Stocks to 999, one storage, Classic's soft cap (ruling 3)

**Files:**
- Create: `web/src/u4/game/stock.ts`
- Modify: `shops.ts` (buyArms), `provisions.ts` (reagents, guild), `search.ts` (reagent, somethingHere), `mix.ts`,
  `spellCard.ts` (makeable), `arms.ts` (readyArm), `cheats.ts` (gems/keys/torches, reagents, mixtures), `virtue.ts`
  (VirtueState.found)
- Test: `web/tests/u4/stock.test.ts` (new), and a case in `shops.test.ts`/`provisions.test.ts`, `search.test.ts`,
  `mix.test.ts`, `arms.test.ts`, `cheats.test.ts`, `party.test.ts`, `virtue.test.ts`

**Interfaces:**
- Produces: `type StockKind = 'consumable' | 'ware'`; `stockCap(rules: Rules, kind: StockKind): number` (consumable 999
  in Story and Modern, 99 in Classic; ware 99); `weaponKind(w: number): StockKind` (dagger 2, oil 9 consumable);
  `addStock(held: number, n: number, cap: number): number` (never past the cap, never lowering one above it);
  `room(held: number, cap: number): number` (0 at or above the cap). VirtueState `found: [number, number]`.

- [ ] **Step 1: Failing tests.** stock.test: the caps by rules and kind; `addStock(98, 5, 99) === 99`,
  `addStock(500, 5, 99) === 500`, `addStock(990, 20, 999) === 999`; PARTY.SAV written and read with 999 reagents,
  mixtures, torches. Each site, Modern to 999 and Classic to 99, and Classic never lowering 500: the reagent shop's
  dial and its greyed line; the guild's packs; the weaponsmith's daggers (999) and swords (99); Search's 2-9 with
  "dropped some" at the cap; mixing's makeable and made; readying's put-back; cheats' Gems/keys/torches, Reagents, Mix
  10. Search's tiers: in Modern mandrake then nightshade in the same 16 moves both found, each again refused till the
  next tier; Classic one shared tier; `validVirtueState({})` gives `found` [-1, -1].
- [ ] **Step 2: Run, see them fail.**
- [ ] **Step 3: Implement** stock.ts and each site through it; the shared MOST of shops.ts stays for the food packs'
  and the pub's dials only.
- [ ] **Step 4: Run, see them pass.**
- [ ] **Step 5: Docs and commit.** fixing-1985.md rows (Shops, Items, Magic as each site belongs): the owner's.

### Task 4: Three figures on every count's page (ruling 3's display)

**Files:**
- Modify: `web/src/u4/game/ztatsRetro.ts` (weapons, line, mixtures, equipment)
- Test: `web/tests/u4/ztats.test.ts`

- [ ] **Step 1: Failing tests.** Retro with 150 daggers, 999 ash, 120 of a mixture, 999 torches: each page's cells
  within 24-38, `C150DAG`, `A999Sulfur Ash`, `A120`, `999 Torches`, and the 1985 lines
  for counts under 100 unchanged; Enhanced's lists and equipment at 999 inside the panel.
- [ ] **Step 2: Run, see them fail.**
- [ ] **Step 3: Implement** ruling 6.
- [ ] **Step 4: Run, see them pass.** Then the browser: the dev server, a Modern game with 999s by the Cheats page and
  the dev console, Ztats (both looks), the reagent shop's list and dial, mixing's list, the spell card; screenshots to
  `screenshots/u4-999-*.png` with Playwright.
- [ ] **Step 5: Commit** (with Task 3's fixing-1985 row on the pages).

### Task 5: How four dungeons are reached (ruling 4)

**Files:**
- Modify: `web/src/u4/game/journalHints.ts` (placeHint for 17, 21, 22, 23, 24)
- Test: `web/tests/u4/journalPages.test.ts`

**Interfaces:**
- Produces: `DUNGEON_WAYS: Readonly<Partial<Record<number, 'isle' | 'shore' | 'inlet' | 'valley' | 'abyss'>>>` and its
  line appended by `placeHint`.

- [ ] **Step 1: Failing test** "how each dungeon is reached (DUNGEON_WAYS), as the world map has it": from each of the
  eight mouths, the squares walked to (move.ts walkable) - for those cut off from every castle, towne, village and
  moongate: Deceit, Covetous, Shame, Hythloth, the Abyss, and no other. Of those, the ones whose land touches water a
  ship sails from the open sea get "bring a ship"; Covetous's land is its one square; Shame's touches the sea at one
  square; Hythloth's touches none, and Lord British's castle's Descend at its ladder leads into Hythloth; the Abyss's
  land touches the sea at one square and has no grass (the balloon lands on grass alone). Each dungeon's journal hint
  says its way, the others none.
- [ ] **Step 2: Run, see it fail.**
- [ ] **Step 3: Implement** the lines in the port's words.
- [ ] **Step 4: Run, see it pass.**
- [ ] **Step 5: Commit.**

### Task 6: The record and the checks

- [ ] `docs/u4-walkthrough-audit.md` section 12, "After 12d": the four rulings and the whirlpool (to Lock Lake, by
  Cove) awaiting the owner's word.
- [ ] Every check of the Global Constraints, the output's tails read.
- [ ] One fresh opus review of the whole branch; Critical and Important fixed by TDD; commit.
