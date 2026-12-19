# Experience: 6,400 cap, shared Story kills, quest XP in levels — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cap XP at 6,400 in every rule set, share Story's kills like Modern's (a capped member's share going to the others), give Story Modern's join check, and pay quest milestones as fractions of each member's own level.

**Architecture:** A new `web/src/u4/game/experience.ts` holds the level arithmetic (`TOP_LEVEL`, `levelFor`, `xpForLevel`, `XP_CAP`, `addXp`), so `blows.ts`, `search.ts` and `questXp.ts` share one cap without importing `lordBritish.ts` (which reaches `questXp.ts` through the karma engine). `lordBritish.ts` and `questXp.ts` re-export what they exported before, so existing imports keep working. `questXp.ts` swaps flat amounts for weights.

**Tech Stack:** TypeScript, Vitest (`npm run test:u4`, `npm run test:nodata`), ESLint, Prettier; all from `web/`.

**Spec:** `docs/superpowers/specs/2026-12-19-u4-quest-xp-levels-design.md`

## Global Constraints

- XP stops at 6,400 (`xpForLevel(8)`) in every rule set; a member already above 6,400 keeps their number and gains no more.
- Classic: a kill goes to the striker alone; no quest XP; join check by the Avatar's hit points. The cap is its only change.
- Story and Modern: a kill is split among the living members who are not capped, `ceil(n / k)` each; none such, nothing paid.
- Story uses Modern's join check (`partyLevel`).
- A milestone pays a living, uncapped member `Math.round(w * levelGap(levelFor(xp)))`, never past 6,400; the dead and capped get nothing; each milestone pays once.
- `levelGap`: 100 at L1, 100 at L2, 200 at L3, 400 at L4, 800 at L5, 1600 at L6, 3200 at L7, 0 at L8.
- Weights: place 0.03, rune 0.02, reagent 0.05, moongates 0.05, beggars 0.05, companions 0.10, deepest 0.10, elevation 0.12, keyPart 0.05, word 0.05, altar 0.03.
- The log says `+N XP` (N = XP actually added ÷ members who gained, rounded); nothing when nobody gained. No "each".
- No payment floor. Kill and quick-fight messages unchanged. 1985's find XP (100 a rune, 400 the artifacts and mystic arms) unchanged apart from the cap.
- Never quote Ultima IV's text in code, comments, docs or commits.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Work on a branch in a worktree; no push.

## Review Focus

1. A save from before this change with members above 6,400 (the regression runs have Avatars at 9999): XP kept, never lowered, gains nothing, and in Story/Modern their kill share goes to the others. Pinned in Task 2 and Task 1.
2. A milestone reached when every living member is capped (late game, full party at level 8): it is marked paid, adds nothing, says nothing, and is not paid again later. Pinned in Task 4.
3. Story with the Avatar dead: a kill splits among the living companions; a lone living companion gets it whole. Pinned in Task 2.
4. A payment that would cross 6,400 (a member at 6,390 given an elevation at L7): stops at 6,400, and the log averages only what was added. Pinned in Task 4.
5. Story's join check with a party whose Avatar has low hit points but high party XP: joins (as Modern), where before it refused. Pinned in Task 3.

---

### Task 1: The cap and the level arithmetic

**Files:**

- Create: `web/src/u4/game/experience.ts`
- Modify: `web/src/u4/game/lordBritish.ts:32-48` (move `TOP_LEVEL`, `levelFor` out; re-export them)
- Modify: `web/src/u4/game/search.ts:66,97-101` (use `addXp`; drop `MOST_XP`)
- Test: `web/tests/u4/experience.test.ts` (create), `web/tests/u4/search.test.ts`

**Interfaces:**

- Produces (in `experience.ts`):
  - `export const TOP_LEVEL = 8`
  - `export function levelFor(xp: number): number` (moved unchanged)
  - `export const xpForLevel = (n: number): number` (moved from `questXp.ts`, unchanged)
  - `export const XP_CAP = 6400`
  - `export const capped = (m: { xp: number }): boolean` — `m.xp >= XP_CAP`
  - `export function addXp(m: { xp: number }, n: number): number` — raises `m.xp` by `n` up to `XP_CAP`, never lowers it, returns the amount actually added (0 when capped)
- `lordBritish.ts` keeps exporting `TOP_LEVEL` and `levelFor` (re-export); `questXp.ts` keeps exporting `xpForLevel` (re-export, Task 4).
- Ruling: the spec lists `cheats.ts` among the caps, but its only XP write (Raise every level, `cheats.ts:374`) sets a level's threshold, never above `xpForLevel(8)`; it needs no change.

- [ ] **Step 1: Write the failing tests** in `web/tests/u4/experience.test.ts`:

```ts
describe("the experience cap (the owner’s, 2026-12-19: 6400 in every rule set)", () => {
  it("stops at 6400, the eighth level", () => {
    expect(XP_CAP).toBe(6400);
    expect(XP_CAP).toBe(xpForLevel(TOP_LEVEL));
    const m = { xp: 6390 };
    expect(addXp(m, 25)).toBe(10);
    expect(m.xp).toBe(6400);
    expect(addXp(m, 25)).toBe(0);
    expect(capped(m)).toBe(true);
  });
  it("keeps an old save’s experience above the cap, and adds none", () => {
    const m = { xp: 9999 };
    expect(addXp(m, 7)).toBe(0);
    expect(m.xp).toBe(9999);
    expect(capped(m)).toBe(true);
  });
  it("adds in full below the cap", () => {
    const m = { xp: 100 };
    expect(addXp(m, 7)).toBe(7);
    expect(m.xp).toBe(107);
    expect(capped(m)).toBe(false);
  });
});
```

Add to `search.test.ts` a test that an Avatar at 6,200 finding an artifact (400) ends at 6,400, and one at 9,999 stays at 9,999, in Classic and in Modern.

- [ ] **Step 2: Run them to see them fail**

Run: `cd web && npx vitest run --mode u4 tests/u4/experience.test.ts tests/u4/search.test.ts`
Expected: FAIL — `experience.ts` does not exist; the search test ends at 6,600.

- [ ] **Step 3: Create `experience.ts`, move `TOP_LEVEL` and `levelFor` there with re-exports from `lordBritish.ts`, and make `search.ts`'s `experience()` call `addXp(g.s.members[0], n)`.**

`experience.ts` imports nothing from the game.

- [ ] **Step 4: Run them, and the level tests, to see them pass**

Run: `cd web && npx vitest run --mode u4 tests/u4/experience.test.ts tests/u4/search.test.ts tests/u4/lordBritish.test.ts`
Expected: PASS

- [ ] **Step 5: Commit** — `git add` the four files; message: `Experience stops at 6,400 in every rule set (the eighth level): experience.ts holds the cap and the level arithmetic; 1985's finds stop there too`.

---

### Task 2: Kills — Story shares like Modern, capped members skipped

**Files:**

- Modify: `web/src/u4/game/blows.ts:19,97-121` (`XP_CAP` and `giveXp`)
- Test: `web/tests/u4/blows.test.ts:120-165`

**Interfaces:**

- Consumes: `addXp`, `capped` from `experience.ts` (Task 1).
- Produces: `giveXp(p: Party, killer: number, n: number, rules: Rules): void` — same signature, new rules.

- [ ] **Step 1: Rewrite the test at `blows.test.ts:122`** as "gives the killer the experience in Classic, and shares it rounded up among the uncapped living in Story and Modern". Using the same `party()` helper (3 members, the third dead, XP 0):

```ts
giveXp(classic, 1, 7, "classic"); // [0, 7, 0]
giveXp(modern, 1, 7, "modern"); // [4, 4, 0]
giveXp(eight, 3, 5, "modern"); // all eight 1
giveXp(story, 1, 7, "story"); // [4, 4, 0] — Story now as Modern
giveXp(four, 3, 7, "story"); // four members, third dead: [3, 3, 0, 3]
giveXp(avatarDead, 1, 7, "story"); // [0, 7, 0] — the one living takes it whole
// One capped (6400): the other living takes the whole kill.
oneCapped.members[0].xp = 6400;
giveXp(oneCapped, 1, 7, "story"); // [6400, 7, 0]
// An old save's 9999: kept, and the share goes to the other.
oldSave.members[0].xp = 9999;
giveXp(oldSave, 1, 7, "modern"); // [9999, 7, 0]
// Every living member capped: nothing paid.
allCapped.members[0].xp = allCapped.members[1].xp = 6400;
giveXp(allCapped, 1, 7, "modern"); // [6400, 6400, 0]
// A capped member beside a dead one: the dead get nothing either.
// Classic at the cap: the striker's kill stops at 6400, and is lost once there.
cl.members[1].xp = 6398;
giveXp(cl, 1, 7, "classic"); // members[1].xp === 6400
cl9.members[1].xp = 9999;
giveXp(cl9, 1, 7, "classic"); // members[1].xp === 9999, others 0
```

- [ ] **Step 2: Run it to see it fail**

Run: `cd web && npx vitest run --mode u4 tests/u4/blows.test.ts`
Expected: FAIL — Story gives `[7, 7, 0]`; capped cases differ.

- [ ] **Step 3: Rewrite `giveXp`.** Classic: `addXp(p.members[killer], n)`. Story and Modern: take the living members that are not `capped`; if none, return; each gets `addXp(m, Math.ceil(n / takers.length))`. Remove the Story branch and the local `XP_CAP`. Update the doc comment (owner, 2026-12-19: Story shares as Modern; a capped member's share goes to the others; 6,400 in every rule set).

- [ ] **Step 4: Run it to see it pass, with the fight tests**

Run: `cd web && npx vitest run --mode u4 tests/u4/blows.test.ts tests/u4/combat.test.ts tests/u4/autocombat.test.ts tests/u4/karmaCombat.test.ts tests/u4/quickFights.test.ts`
Expected: PASS (fix any test that pinned Story's whole-kill rule to the new split, nothing else).

- [ ] **Step 5: Commit** — message: `Kills (Story): shared among the living as Modern's; a member at the cap leaves their share to the others`.

---

### Task 3: Story takes Modern's join check

**Files:**

- Modify: `web/src/u4/game/talk.ts:492-495` (comment), `:569` (the condition)
- Test: `web/tests/u4/join.test.ts:85-111`

**Interfaces:**

- Consumes: nothing new. `partyLevel` stays as it is.

- [ ] **Step 1: Change the test at `join.test.ts:85`** to "reads the party’s whole experience in Story and Modern, the Avatar’s hit points in Classic (the owner’s)": the expectation becomes `rules === 'classic' ? 2 : 3`. Add the same "hit points enough are enough" check for Story as for Modern.

- [ ] **Step 2: Run it to see it fail**

Run: `cd web && npx vitest run --mode u4 tests/u4/join.test.ts`
Expected: FAIL — Story stays at size 2.

- [ ] **Step 3: In `talk.ts`, test `g.options.rules !== 'classic'` where it tests `=== 'modern'` for the party-XP check, and update the comments above `partyLevel` and in the join's doc comment (Story's too, the owner's, 2026-12-19).**

- [ ] **Step 4: Run it to see it pass**

Run: `cd web && npx vitest run --mode u4 tests/u4/join.test.ts`
Expected: PASS

- [ ] **Step 5: Commit** — message: `Join (Story): the party's whole experience read as Modern's, so shared kills don't hold the eighth companion back`.

---

### Task 4: Quest XP as fractions of a level

**Files:**

- Modify: `web/src/u4/game/questXp.ts` (whole file's amounts and `questXp`)
- Modify callers: `talk.ts:592`, `journal.ts:456`, `shrine.ts:317`, `use.ts:295` (`QUEST_XP.x` → `QUEST_WEIGHT.x`)
- Test: `web/tests/u4/questXp.test.ts`; then fix the pinned amounts in `abyss.test.ts`, `karmaWorld.test.ts`, `dungeonSearch.test.ts`, `search.test.ts`, `rooms.test.ts`, `join.test.ts:142` (and any other the suite names)

**Interfaces:**

- Consumes: `levelFor`, `xpForLevel`, `addXp`, `capped` from `experience.ts`.
- Produces (in `questXp.ts`):
  - `export const QUEST_WEIGHT` — `{ rune: 0.02, place: 0.03, reagent: 0.05, moongates: 0.05, beggars: 0.05, companions: 0.1, deepest: 0.1, elevation: 0.12, keyPart: 0.05, word: 0.05, altar: 0.03 } as const` (replaces `QUEST_XP`)
  - `export const levelGap = (level: number): number` — 100 at L1; `100 << (level - 2)` for L2–L7; 0 at L8
  - `export const milestoneXp = (xp: number, weight: number): number` — 0 if capped, else `Math.round(weight * levelGap(levelFor(xp)))`
  - `export function questXp(g: U4Game, id: string, weight: number, say: Say): boolean` — the second parameter is now a weight
  - `export { xpForLevel } from './experience.ts'`

- [ ] **Step 1: Rewrite `questXp.test.ts`'s tests** (the `three()` helper: 3 members, the third dead):

```ts
it("pays each living member a fraction of their own level, once, and nothing under Classic", () => {
  // XP 100 (L2, gap 100) and 400 (L4, gap 400), weight 0.12: 12 and 48; the dead nothing.
  g.s.members[0].xp = 100;
  g.s.members[1].xp = 400;
  expect(questXp(g, "test", 0.12, say)).toBe(true);
  expect(xp(g)).toEqual([112, 448, 100]);
  expect(said).toEqual(["+30 XP"]); // (12 + 48) / 2
  expect(questXp(g, "test", 0.12, say)).toBe(false); // once
  // Classic: false, nothing paid.
});
it("measures the gap from the level the experience earns", () => {
  expect([1, 2, 3, 4, 5, 6, 7, 8].map(levelGap)).toEqual([
    100, 100, 200, 400, 800, 1600, 3200, 0,
  ]);
  expect(milestoneXp(0, 0.02)).toBe(2); // a rune at L1
  expect(milestoneXp(200, 0.03)).toBe(6); // a place at L3
  expect(milestoneXp(1600, 0.12)).toBe(192); // an elevation at L6
  expect(milestoneXp(6400, 0.12)).toBe(0);
  expect(milestoneXp(9999, 0.12)).toBe(0);
});
it("stops a payment at the cap, and averages only what was added", () => {
  // 6390 (L7, 0.12 → 384, 10 added) and 100 (L2 → 12): "+11 XP" ((10 + 12) / 2), 6400 and 112.
});
it("marks a milestone paid with every living member capped, adds nothing, says nothing", () => {
  // members 0 and 1 at 6400: true, XP unchanged, said empty; a second call false.
});
it("says +N XP for one member alone", () => {
  // party(1), Story, XP 0, weight 0.05: "+5 XP".
});
```

Keep the existing karma-source test (line 45) and the reload test (line 78), with amounts recomputed from the weights.

- [ ] **Step 2: Run them to see them fail**

Run: `cd web && npx vitest run --mode u4 tests/u4/questXp.test.ts`
Expected: FAIL — `levelGap`/`milestoneXp`/`QUEST_WEIGHT` not exported.

- [ ] **Step 3: Rewrite `questXp.ts`.** `questXp` marks `id` paid (as before), then for each living member adds `addXp(m, milestoneXp(m.xp, weight))`, summing what was added and counting members who gained; if any gained, says `` `+${Math.round(added / gainers)} XP` ``. `paidXp` and `placeXp` pass `QUEST_WEIGHT.x`. Remove `MOST_XP` and `QUEST_XP`. Update the file's header comment (owner, 2026-12-19: about three levels to each member whenever done; this spec). Update the four callers.

- [ ] **Step 4: Run `questXp.test.ts`, then the whole u4 suite, and fix the tests that pinned the flat amounts**

Run: `cd web && npx vitest run --mode u4 tests/u4/questXp.test.ts && npm run test:u4 > /tmp/u4.log 2>&1; tail -30 /tmp/u4.log`
Expected: PASS. Fix only expectations that pinned 25/10/100/40-style amounts or "XP each", recomputing each from the weights and the members' levels in that test.

- [ ] **Step 5: Commit** — message: `Experience for the quest (Story and Modern): each milestone a fraction of the member's own level, about three levels in all whenever done; the log says the party's average`.

---

### Task 5: Docs, hints and the pilot bot

**Files:**

- Modify: `docs/u4-modern.md` (section "Experience from the quest, not only from fighting")
- Modify: `docs/u4-features.md` (the "Experience for the quest" table)
- Modify: `docs/u4-classic.md` ("The owner's two rulings" or "Bugs fixed" — add the 6,400 cap as an owner's change)
- Modify: `README.md:260-262` ("Modern (the default) shares experience…": true of Story too)
- Modify: `web/src/u4/game/journalHints.ts:394-403` (the Levels hint)
- Modify: `web/tools/pilot/u4/bot.js` (the `grind` row near line 6936: skip in Story too; the comment at ~4018)
- Test: `web/tests/u4/journalHints.test.ts` if it pins the Levels text

**Interfaces:** none.

- [ ] **Step 1: Docs.** `u4-modern.md`: kills shared in Story and Modern (a capped member's share to the others); each milestone a fraction of the member's own level, about three levels in all whenever done, with the worked examples (a place at L3 pays 6, an elevation at L6 pays 192); `+N XP` is the average of what the members gained; XP stops at 6,400, the eighth level. `u4-features.md`: the table becomes the weights (milestone, count, weight, total ≈ 3.0). `u4-classic.md`: XP stops at 6,400 rather than 9999 (owner, 2026-12-19), the one change to Classic's experience. `README.md`: the sentence reads true for Story.

- [ ] **Step 2: Hint.** The Levels detail adds, for every rule set, that experience stops at 6,400; under Story/Modern, that each milestone is worth part of a level, more for the later deeds. Run `cd web && npx vitest run --mode u4 tests/u4/journalHints.test.ts` and update any pinned text.

- [ ] **Step 3: Bot.** The `grind` row's skip condition becomes `g.options.rules !== 'classic' || grindDone()`; its comment says Story's join check is the party's (talk.ts). Run `cd web && npx eslint tools/pilot/u4/bot.js && npx prettier --check tools/pilot/u4/bot.js`. Expected: clean.

- [ ] **Step 4: Commit** — message: `Docs, the Levels hint and the pilot: experience stops at 6,400; Story's kills and join as Modern's; quest milestones in levels`.

---

### Task 6: Whole check and a pilot Story run

**Files:** none changed unless a check fails.

- [ ] **Step 1: The suites and linters**

Run: `cd web && npm run build > /tmp/b.log 2>&1; tail -3 /tmp/b.log; npm run test:nodata 2>&1 | tail -4; npm run test:u4 2>&1 | tail -4; npm run lint 2>&1 | tail -3; npm run format:check 2>&1 | tail -2`
Expected: build ok, both suites all passed, lint and format clean.

- [ ] **Step 2: One pilot Story run** (background, muted, own ports; never the owner's 5290/5291 or 5296/5199/5300): grid run 5's settings (Story, PC CGA) from a new game, as in the regression pass (`scratchpad/regress/grid.mjs`). Expected: no page errors.

- [ ] **Step 3: Compare with today's run 5** (`scratchpad/regress/keep/save-g5-*`, read with `scratchpad/xp/xp.mjs`): the Avatar's XP after the tour and at the first visit to Lord British, and every member's at the end. Expected: the early Avatar XP well under run 5's 768 / 1,114; companions' XP close to the Avatar's; nobody above 6,400 unless they had it before. Report the table to the owner.
