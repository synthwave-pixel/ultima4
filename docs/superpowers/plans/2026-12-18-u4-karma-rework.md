# Story and Modern karma rework: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild Story's and Modern's karma on the approved design:

- a scale that starts at 0 and can go negative;
- talk, actions and deeds in a 20/40/40 split that can overflow;
- wrongs taken off after the 99 cap, each with a named remedy;
- a growing skull mark;
- a Yes/No picker for the karma questions;
- the 1985 karma bytes left to Classic alone.

**Architecture:**

- Story/Modern karma lives only in `g.karma` (karma/record.ts), read by karma/model.ts.
- `g.s.karma` (PARTY.SAV's eight bytes) becomes Classic's alone, in every mode.
- Every reader of karma goes through two accessors in karma/engine.ts: `meterOf` and `isEighth`. Each answers for the track the rules pick.
- Old saves are upgraded on load, once, by karma/migrate.ts.

**Tech stack:** TypeScript, Vitest (the `u4` mode reads the player's Ultima IV files), Prettier, ESLint. The bot is plain JS in web/tools/pilot/u4/bot.js.

**Spec:** `docs/superpowers/specs/2026-12-18-u4-karma-rework-design.md`. Read it first. It is the authority; this plan argues from it.

## Global constraints

- **Classic doesn't change:** not its numbers, not its 1985 boast flags (talk.ts `deed(g, 'boast')` / `deed(g, 'humble')` stay as they are, 7.14 included), not its companion threshold of 40, not Hawkwind's 1985 bands.
- **No Ultima IV text** in code, comments, tests or commits. New lines are the port's own words. Name dialogue as `place.record`.
- **Commits** end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Stage explicit paths. No destructive git.
- **Work in** the worktree `/private/tmp/claude-501/s/563700258446/scratchpad/wt-karma` (branch `feat/karma-rework`). Run commands from its `web/`. `node_modules` and `gamedata/*` are already symlinked there.
- **Tests:** run only the targeted ones, `npx vitest run --mode u4 tests/u4/<file>`. No full suite.
- **Each task ends with:** `npx tsc --noEmit`, `npx eslint <changed files>`, `npx prettier --check <changed files>`.
- **Scale values (the spec's):**

  | Value             | Setting                                   |
  | ----------------- | ----------------------------------------- |
  | Full marks        | talk 20, actions 40, deeds 40             |
  | Overflow cap      | 2 × full                                  |
  | Bar               | ⅔ of the offer                            |
  | Incidental points | at most ½ of the bar, and never past full |
  | Gypsy bump        | 2.5 a pick                                |
  | Range             | −99 … 99                                  |
  | Atonement         | 6 a cycle                                 |
  | Skull mark        | +5 a use, up to 99                        |
  | Vendor refusal    | at 100 gold short                         |
  | Hawkwind          | one Spirituality +4                       |
  | Companions        | join at 0 or above                        |

- **Story/Modern band cut-offs:** below 0 Astray, 0–32 Wavering, 33–65 Seeking, 66–98 Steadfast, 99 Ready.
- **Wrongs, doubled:**

  | Wrong          | Cost                                   |
  | -------------- | -------------------------------------- |
  | lie            | Honesty −6                             |
  | boast          | Humility −8                            |
  | vendor         | Honesty −8, Justice −4, Honor −4       |
  | townChest      | Honesty, Justice and Honor −6 each     |
  | attackInnocent | Compassion −16, Justice −10, Honor −10 |
  | killCreature   | Compassion −4                          |
  | killTownsman   | Compassion −10, Justice −10            |
  | fleeUnhurt     | Valor −4                               |
  | battleLost     | Valor −4                               |
  | judeBroken     | Honor −20                              |
  | cheat          | Honesty −2                             |

- **The meter, exactly** (per virtue v; a pool is talk, actions or deeds):
  - `once`: the points of done sources that aren't incidental. That includes `late`, `bonus` and `bonusPays` sources, as raw is today.
  - `incidental`: the points of done `incidental` sources; for the action pool, also Σ over `REPEATS` of `counts[kind] × points for v`.
  - `offered` and `open`: as today, without `late`, `bonus`, `incidental` and the Avatar's own companion.
  - `bar = min(⅔ × offered, once + open)`.
  - `fill = bar > 0 ? min(2, once/bar + min(0.5, incidental/bar, max(0, 1 − once/bar))) : 1`.
  - `share = FULL[pool] × fill`.
  - `good = min(99, start + Σ share)`.
  - `meter = clamp(round(good − debt − mark), −99, 99)`.

## Review focus

The conditions most likely to bite a player that no task's tests would otherwise exercise. Each one's test is added to the task that owns the code.

1. **A save mid-game under Story/Modern, switched to Classic and back.** Classic's numbers must be 1985's (not the new meters), and both tracks must come back untouched, Eighths included. Tested in Task 1.
2. **An old save loaded with wrongs, a skull mark and Story's meters in its PARTY.SAV bytes.** It upgrades once and reads sensibly: no 0 read as an Eighth, debts doubled, no stale "always" boasts. Tested in Tasks 1, 2 and 4.
3. **A virtue at −99 still taking wrongs, then good deeds.** The debt never passes what keeps the meter at −99, and good deeds raise the good but never pay the debt. Tested in Task 2.
4. **A reagent seller at exactly 100 short, with the party's gold under what is owed.** She refuses to sell but takes part payment, and trades again once under 100. Never a soft lock. Tested in Task 6.
5. **The Yes/No picker taken with nothing chosen, or backed out of.** A with nothing chosen is refused; B leaves the question unanswered, as `yesNo`'s null does today. Tested in Task 5.

---

### Task 1: Two separate tracks

**Files:**

- Modify:
  - `web/src/u4/game/karma/record.ts`
  - `web/src/u4/game/karma/engine.ts`
  - `web/src/u4/game/karma/migrate.ts`
  - `web/src/u4/game/virtue.ts`
  - `web/src/u4/game/saves.ts`
  - `web/src/u4/game/newGame.ts:263`
  - `web/src/u4/game/play.ts:1908`
  - `web/src/u4/game/dungeonPlay.ts:400`
  - every `g.s.karma` reader listed in Step 5
  - `web/src/u4/main.ts:153`
- Test:
  - `web/tests/u4/karmaEngine.test.ts`
  - `web/tests/u4/karmaRecord.test.ts`
  - `web/tests/u4/karmaMigrate.test.ts`

**Interfaces:**

- Produces:
  - `meterOf(g: U4Game, v: number): number`: Classic's byte under Classic rules, else `readVirtue(...).meter`.
  - `isEighth(g: U4Game, v: number): boolean`: `g.s.karma[v] === 0` under Classic, else `g.karma.elevated[v]`.
  - `syncEighths(g: U4Game): void`: under Classic rules, `elevated[v] = g.s.karma[v] === 0`; otherwise nothing.
  - `upgradeKarma(raw: unknown, s: Party): unknown` in migrate.ts.
  - `KarmaRecord.version: 2`.
  - `window.u4.karma = { meter(v), eighth(v) }`.
- Removed:
  - `KarmaRecord.live`, `KarmaRecord.classic`;
  - `syncKarma`, `rereadMeters`, `writeMeters`, `classicKarma`.

- [ ] **Step 1: Write the failing tests** (karmaEngine.test.ts). They pin how the two tracks behave once they stop swapping (Review focus 1).

```ts
it("never writes the new model into the 1985 bytes", () => {
  const g = game("modern");
  const before = [...g.s.karma];
  wrong(g, "lie", "lie:13.12", () => {});
  pay(g, "w:rune:0", () => {});
  expect([...g.s.karma]).toEqual(before);
});
it("keeps both tracks through Modern -> Classic -> Modern", () => {
  const g = game("modern");
  pay(g, "w:rune:0", () => {});
  deed(g, "find", () => {}); // Classic's column: Honor up
  const modern = meterOf(g, 0),
    classic = [...g.s.karma];
  g.options.rules = "classic";
  syncEighths(g);
  expect(meterOf(g, 5)).toBe(classic[5]);
  g.options.rules = "modern";
  syncEighths(g);
  expect(meterOf(g, 0)).toBe(modern);
  expect([...g.s.karma]).toEqual(classic);
});
it("shares an Eighth: elevate sets both, a Classic loss clears the record", () => {
  const g = game("classic");
  elevate(g, 3);
  expect(g.s.karma[3]).toBe(0);
  expect(isEighth(g, 3)).toBe(true);
  deed(g, "skullAloft", () => {});
  syncEighths(g);
  expect(g.karma.elevated[3]).toBe(false);
});
```

In karmaMigrate.test.ts, an old record whose `live` is `'new'`, with Classic's numbers in `classic` and the old meters in the save's bytes:

```ts
it("puts Classic's numbers back into PARTY.SAV from a record that held the new model live", () => {
  const s = partyWith([70, 61, 55, 99, 0, 50, 50, 50]); // the old meters, an Eighth as 0
  const raw = {
    ...oldRecord(),
    live: "new",
    classic: [40, 30, 20, 99, 77, 50, 50, 50],
    elevated: [false, false, false, false, true, false, false, false],
  };
  const up = upgradeKarma(raw, s) as Record<string, unknown>;
  expect([...s.karma]).toEqual([40, 30, 20, 99, 0, 50, 50, 50]);
  expect(up.version).toBe(2);
  expect("live" in up).toBe(false);
  expect("classic" in up).toBe(false);
});
```

`game`, `partyWith` and `oldRecord` are the file's own helpers; add them where missing.

- [ ] **Step 2: Run them to make sure they fail.**
  - Run: `npx vitest run --mode u4 tests/u4/karmaEngine.test.ts tests/u4/karmaMigrate.test.ts`
  - Expected: FAIL. `meterOf`, `isEighth`, `syncEighths` and `upgradeKarma` aren't exported yet, and the bytes change.

- [ ] **Step 3: Implement the tracks.**
  - **engine.ts:**
    - `change()` no longer calls `writeMeters`. Losing an Eighth still clears `elevated[v]`, and sets `g.s.karma[v] = 99` if it reads 0.
    - Delete `writeMeters`, `syncKarma`, `rereadMeters` and `classicKarma`.
    - `newLive(g)` becomes `g.options.rules !== 'classic'`.
    - `elevate()` sets `elevated[v]` and `g.s.karma[v] = 0`.
  - **virtue.ts `deed()`:**
    - Always works on `g.s.karma`.
    - Under Story/Modern it never lowers a 0, as today's "not live".
    - Under Classic, after the loop, it calls `syncEighths(g)`.
    - `eighthAtRisk` and `keepsEighth` read `isEighth`.
  - **record.ts:** drop `live` and `classic`; add `version: 2`. `newKarmaRecord(starts)` loses its second parameter (its callers: `game.ts:129`, `saves.ts:163`, the tests).
  - **migrate.ts:** `upgradeKarma` runs when `raw.version !== 2`. Where `live === 'new'`, it writes `classic` into `s.karma` (an elevated virtue as 0). Then it deletes `live` and `classic` and sets `version: 2`.
  - **saves.ts:** calls `d.karma = upgradeKarma(d.karma, g.s)` before `validKarmaRecord`.
  - **Callers:** every `syncKarma` caller calls `syncEighths`.
  - **Rule checks:** replace `g.karma.live === 'classic'` everywhere with `g.options.rules === 'classic'`. Run `grep -rn "karma.live" src` to find them all; known ones are in provisions.ts, use.ts, shrine.ts, cheats.ts and wanderers.ts.

- [ ] **Step 4: Run the tests to make sure they pass.**
  - Run: `npx vitest run --mode u4 tests/u4/karmaEngine.test.ts tests/u4/karmaMigrate.test.ts tests/u4/karmaRecord.test.ts`
  - Expected: PASS. Old assertions that depended on the swap get updated to the two-track behaviour; the swap tests are removed.

- [ ] **Step 5: Switch every reader of the 1985 bytes to the accessors.**
  - Eighth checks use `isEighth`:
    - `talk.ts:547` (the `!== 0` part)
    - `hawkwind.ts:71`
    - `search.ts:71`
    - `codex.ts:499` and `codex.ts:724`
    - `journalPages.ts:117`, `:461` and `:541`
    - `virtue.ts:143-152`
    - `cheats.ts:518`
  - Numbers use `meterOf`:
    - `talk.ts:547`
    - `hawkwind.ts:75`
    - `journalPages.ts:168`
    - `u4/game/shrine.ts:117` and `:294`: "Eighth ready" becomes `meterOf(g, v) === 99 && !isEighth(g, v)`.
    - `cheats.ts:329` `raiseVirtue`: under Story/Modern, elevate when `meterOf === 99`, else `atoneAll`.
  - `shrine.ts`'s `spirit` and `atones` tests use the rules instead of `live`.
  - Expose `karma: { meter: (v) => meterOf(g, v), eighth: (v) => isEighth(g, v) }` on `window.u4` in `main.ts`.
  - Run: `npx vitest run --mode u4 tests/u4/shrine.test.ts tests/u4/hawkwind.test.ts tests/u4/talk.test.ts tests/u4/journal.test.ts tests/u4/cheats.test.ts tests/u4/search.test.ts tests/u4/abyss.test.ts tests/u4/virtue.test.ts`
  - Expected: PASS.

- [ ] **Step 6: Check and commit.**
  - Run: `npx tsc --noEmit && npx eslint <changed> && npx prettier --check <changed>`. Expected: clean.
  - Commit with the message: "Karma: Story/Modern's meters kept in their own record alone, PARTY.SAV's bytes Classic's in every mode".

---

### Task 2: The new scale

**Files:**

- Modify:
  - `web/src/u4/game/karma/model.ts` (rewritten)
  - `web/src/u4/game/karma/sources.ts` (an `incidental` flag; WRONGS doubled)
  - `web/src/u4/game/karma/engine.ts`
  - `web/src/u4/game/karma/record.ts`
  - `web/src/u4/game/karma/migrate.ts`
  - `web/src/u4/game/newGame.ts:133`
- Test:
  - `web/tests/u4/karmaModel.test.ts`
  - `web/tests/u4/karmaEngine.test.ts`
  - `web/tests/u4/karmaMigrate.test.ts`

**Interfaces:**

- Consumes: Task 1's record without `live` and `classic`.
- Produces:
  - `Source.incidental?: boolean`, set on `a:trade:*`, `d:find:*` and `d:depth:*`. Their `bonus` flag is dropped. `d:skull` stays `bonus` and is uncapped.
  - `PoolReading { once, incidental, offered, open, bar, fill, share }`
  - `VirtueReading { v, word, action, deed: PoolReading; good: number; debt: number; mark: number; meter: number }`
  - `KarmaRecord.starts[v]`: the gypsy bump, 0 to 7.5. `KarmaRecord.earned` is removed. `KarmaRecord.mark` is 0 to 99.
  - `startsOf(r) = picks × 2.5`. `startsForClass(cls)` gives 7.5 for the class, 0 otherwise.
  - engine constants: `ATONE_A_CYCLE = 6`, `SKULL_MARK = 5`, `FLOOR = -99`.

- [ ] **Step 1: Rewrite karmaModel.test.ts's expectations for the new scale.** Keep the synthetic table. New tests, with these exact assertions:

```ts
it("starts a virtue at its gypsy bump: 0, 2.5, 5, 7.5 (rounded)", () => {
  expect(
    meters(record([0, 2.5, 5, 7.5, 0, 0, 0, 0]), syn, NONE).slice(0, 4),
  ).toEqual([0, 3, 5, 8]);
});
it("reads 20/40/40 for parts full, 99 for all three (100 capped)", () => {
  const rec = record();
  doneAll(rec, syn, 0, ["word", "action", "deed"], 2 / 3);
  const r = readVirtue(rec, syn, 0, NONE);
  expect([r.word.share, r.action.share, r.deed.share]).toEqual([20, 40, 40]);
  expect(r.meter).toBe(99);
});
it("lets a part overflow to 2x and the total carry a thin part", () => {
  /* words at 1.5, deeds at 1.5, actions at 0.25: 30 + 10 + 60 = 100 -> 99 */
});
it("caps incidental points at half the bar and never past full", () => {
  // A bar of 2: once 0, incidental 9 -> fill 0.5; once 1.5, incidental 9 -> fill 1.0; once 2.5, incidental 9 -> 1.25.
});
it("counts the repeatables into an action virtue's action pool as incidental (Valor's victories)", () => {});
it("takes wrongs and the mark off after the cap: good 99, debt 6, mark 5 -> 88", () => {});
it("clamps the meter to -99 .. 99, an Eighth reading its number", () => {});
```

In karmaEngine.test.ts:

```ts
it("lands a wrong only down to -99 (Review focus 3)", () => {
  const g = game("modern");
  for (let i = 0; i < 20; i++)
    wrong(g, "attackInnocent", "attackInnocent", () => {});
  expect(meterOf(g, COMPASSION)).toBe(-99);
  const owed = debtOf(g.karma, COMPASSION);
  pay(g, "a:curedOther", () => {}); // good up
  expect(debtOf(g.karma, COMPASSION)).toBe(owed); // never paid by a good deed
});
it("atones 6 a cycle, oldest first", () => {});
it("adds 5 to the mark per skull use, to 99; the cast clears it", () => {
  for (let i = 0; i < 25; i++) skullAloft(g, () => {});
  expect(g.karma.mark).toBe(99);
  skullCast(g, () => {});
  expect(g.karma.mark).toBe(0);
});
it("doubles the wrongs: a lie costs Honesty 6", () => {});
```

In karmaMigrate.test.ts (Review focus 2): an old v1-shaped record with `starts [35, 20, …]`, `debt[0] = { 'lie:13.12': 3 }`, `mark: 1` and `earned` upgrades to `starts [7.5, 0, …]`, `debt[0]['lie:13.12'] === 6`, `mark === 5`, and no `earned`.

- [ ] **Step 2: Run them to make sure they fail.**
  - Run: `npx vitest run --mode u4 tests/u4/karmaModel.test.ts tests/u4/karmaEngine.test.ts tests/u4/karmaMigrate.test.ts`
  - Expected: FAIL on the old scale's numbers.

- [ ] **Step 3: Implement.**
  - **model.ts:** `fillOf` splits `raw` into `once` and `incidental`. The action pool is fill-based for every virtue, and `QUEST_VIRTUES` no longer branches the reading. Forgiveness and surplus are deleted. Use the meter formula from Global constraints.
  - **engine.ts:**
    - `pay()` only pushes to `done`. `gain` is deleted.
    - `repeat()` only counts.
    - `debtRoom(v) = max(0, good − mark + 99 − debtOf(v))`.
    - `atone` pays 6 a cycle.
    - `skullAloft`: `mark = min(99, mark + 5)`.
    - `skullCast`: `mark = 0`.
    - `atRiskAll`'s `'mark'` mirrors `skullAloft`.
    - `lostBy` and `computed` use `good − debt − mark`.
  - **sources.ts:** the WRONGS table doubled as in Global constraints.
  - **record.ts:** validation accepts `starts` as numbers from 0 to 7.5 and `mark` as an integer from 0 to 99. It drops `earned`.
  - **migrate.ts `upgradeKarma`:** for a v1 record, `starts[v] = (s − 20) / 2`, every debt entry ×2, `mark 1 → 5`, and `earned` deleted.
  - **newGame.ts `startsOf`:** `2.5 × ((k − 50) / 5)`.

- [ ] **Step 4: Run the tests to make sure they pass.**
  - Run: the three files above, plus `tests/u4/karmaCombat.test.ts tests/u4/karmaWorld.test.ts tests/u4/karmaShops.test.ts tests/u4/karmaSoftLock.test.ts tests/u4/karmaTint.test.ts tests/u4/questXp.test.ts tests/u4/newGame.test.ts`
  - Expected: PASS. Old numeric expectations are rewritten to the new scale, each from the formula, never by pasting the observed value.

- [ ] **Step 5: Check and commit.**
  - Run tsc, eslint and prettier as in Task 1. Expected: clean.
  - Commit with the message: "Karma: the new scale - 0 plus the gypsy's bumps, talk/actions/deeds 20/40/40 overflowing to double, incidental points half a part at most, wrongs and the skull's mark after the cap".

---

### Task 3: Thresholds on the new scale

**Files:**

- Modify:
  - `web/src/u4/game/talk.ts:547`
  - `web/src/u4/game/hawkwind.ts` (`counselBand`)
  - `web/src/u4/game/virtue.ts` (`bandWord`)
  - `web/src/u4/game/karma/hints.ts` (`poolBands`)
  - `web/src/u4/game/journalPages.ts:168`
- Test:
  - `web/tests/u4/hawkwind.test.ts`
  - `web/tests/u4/karmaJournal.test.ts`
  - `web/tests/u4/karmaTalk.test.ts`

**Interfaces:**

- Consumes: Task 1's `meterOf` and `isEighth`.
- Produces:
  - `bandOf(g: U4Game, v: number): 0 | 1 | 2 | 3 | 4 | null` in virtue.ts. It gives `null` for an Eighth, and uses 1985's cut-offs under Classic and the Story/Modern ones otherwise.
  - `bandWord(band)` takes the band index.
  - `poolBands(r)` gives `fillWord(fill)` for all three parts. The `start` parameter is gone.

- [ ] **Step 1: Write the failing tests.**

```ts
it("bands Story/Modern by its cut-offs: -1 Astray, 0 Wavering, 33 Seeking, 66 Steadfast, 99 Ready", () => {});
it("keeps 1985 bands in Classic: 19 Astray, 20 Wavering", () => {});
it("a companion joins at 0 and refuses at -1 (Modern), and refuses at 39 in Classic", async () => {});
it("a default Modern character recruits every companion (meters >= 0 from the start)", () => {});
```

- [ ] **Step 2: Run them to make sure they fail.**
  - Run: `npx vitest run --mode u4 tests/u4/hawkwind.test.ts tests/u4/karmaJournal.test.ts tests/u4/karmaTalk.test.ts`
  - Expected: FAIL.

- [ ] **Step 3: Implement.** In `talk.ts:547`, the refusal is `classic ? (k < 40 && !isEighth) : meterOf(g, cls) < 0`. Hawkwind's counsel and the journal's row both use `bandOf`.

- [ ] **Step 4: Run the tests to make sure they pass.** Same command. Expected: PASS.

- [ ] **Step 5: Check and commit.** Commit with the message: "Karma: companions join at 0 and Hawkwind's bands read the new scale in Story and Modern".

---

### Task 4: The askers and Hawkwind's one source

**Files:**

- Modify:
  - `web/src/u4/game/karma/sources.ts` (`PLEDGES`, `ASKERS`, the unflagged pays, the Hawkwind sources, `REPEAT_HINT`'s Compassion entry if it lives there)
  - `web/src/u4/game/karma/answers.ts`
  - `web/src/u4/game/hawkwind.ts`
  - `web/src/u4/game/karma/hints.ts` (`STATS[SPIRITUALITY]`)
  - `web/src/u4/game/karma/migrate.ts` (`dropRetired`)
- Test:
  - `web/tests/u4/karmaTalk.test.ts`
  - `web/tests/u4/karmaSources.test.ts`
  - `web/tests/u4/hawkwind.test.ts`
  - `web/tests/u4/karmaMigrate.test.ts`

**Interfaces:**

- Produces:
  - `UNFLAGGED: Record<string, Pay>`: `5.9 → Honesty 2`, `11.3 → Spirituality 2`, and Humility 2 for each of `2.8, 8.5, 8.6, 8.15, 11.12, 12.7, 10.6`.
  - The source `a:hawkwind`: `[[SPIRITUALITY, 4]]`, labelled "Hawkwind's counsel first heard".
  - `isKarmaAsker(id: string): boolean`: true for an id in any `ASKERS` kind but `intent`. Task 5 uses it.

- [ ] **Step 1: Write the failing tests.**

```ts
it("moves the always/never askers to unflagged: 8.15's Yes forfeits, no boast; its No pays Humility 2", () => {});
it("pays Humility 2 for Aristotle's (10.6) No", () => {});
it("drops the companions' own questions: w:7.1, w:8.1, w:9.1, w:10.1, w:11.1, w:12.1 are no sources", () => {});
it("makes 7.14 a secret asker: Yes true with all eight Eighths (Honesty 3), a false Yes forfeits with no lie", () => {});
it("never charges a lie at 2.7, 13.12 or 13.13", () => {});
it("pays Gweno's (6.2) Yes only once alms are given; before, Yes leaves it open", () => {});
it("pays Hawkwind once: Spirituality 4 on the first counsel; a:hawkwind:N and a:hawkwindFirst are no sources", () => {});
it("keeps the 1985 boast flag in Classic: 7.14 Yes still lowers Classic Humility", () => {});
it("drops an old save's open boast:8.15 and lie:13.12 and maps a:hawkwind:3 to a:hawkwind (dropRetired)", () => {});
```

- [ ] **Step 2: Run them to make sure they fail.**
  - Run: `npx vitest run --mode u4 tests/u4/karmaTalk.test.ts tests/u4/karmaSources.test.ts tests/u4/hawkwind.test.ts tests/u4/karmaMigrate.test.ts`
  - Expected: FAIL.

- [ ] **Step 3: Implement.**
  - **sources.ts:**
    - Remove 7.1, 8.1, 9.1, 10.1 and 11.1 from `PLEDGES`; remove 12.1 and the always/never ids from `humble`.
    - `unflagged` becomes `Object.keys(UNFLAGGED)`.
    - `secret` becomes `['2.7', '13.12', '13.13', '7.14']`.
    - Replace the eight `hawkwind:${v}` sources and `hawkwindFirst` with `a:hawkwind`.
  - **answers.ts:**
    - `penalty()` returns null for secret askers.
    - `verdict()` checks 6.2 before the pledge rule: Yes is `'true'` if `done` has any `a:alms:`, else `'neither'`.
    - 7.14 joins `allEight`.
  - **hawkwind.ts:** one `earn(g, 'a:hawkwind', …)` where the counsel is said; the two old `earn` calls are removed.
  - **hints.ts:** the Spirituality stat becomes "Hawkwind's counsel heard: yes/no".
  - **`dropRetired`:**
    - It deletes `open` and `debt` keys `boast:<id>` for ids no longer in `humble`, and `lie:<id>` for the secret ids.
    - It adds `a:hawkwind` to `done` if any old Hawkwind id was done.

- [ ] **Step 4: Run the tests to make sure they pass.** Same command, plus `tests/u4/karmaReport.test.ts tests/u4/talksweep.test.ts`. Expected: PASS.

- [ ] **Step 5: Check and commit.** Commit with the message: "Karma: the always/never and avatar askers never cost, companions' questions carry none, Gweno's Yes after alms, Hawkwind one Spirituality source".

---

### Task 5: The karma questions' picker

**Files:**

- Modify:
  - `web/src/game/menu.ts`: a one-row, side-by-side talk menu beside `choose`.
  - `web/src/u4/game/talk.ts` (`question()`)
- Test:
  - `web/tests/u4/karmaUx.test.ts`

**Where it draws:** in the play area, where every talk reply is drawn today. That's the talk menu's rows under the Avatar, from `speech.talkMenu(g)` (`talkMenuRows`: below the party's square, or below the townsman when they stand to the south), framed by `talkBox` as `choose`'s talking path frames it. The townsman's words stay in the speech box above. It doesn't use `askAddress`'s centred box (`characterQuestions.ts`), which is the title screen's. Only its manner is borrowed: no default, the arrows choose, and A with nothing chosen is refused.

**Interfaces:**

- Consumes: `isKarmaAsker(id)` from Task 4.
- Produces:
  - `chooseAcross(g: GameCore, title: string, left: string, right: string, keys: { left: readonly number[]; right: readonly number[] }, talkRows: TalkRows): Promise<0 | 1 | null>` in game/menu.ts.
    - It draws one row in `talkBox(g, width, 1, talkRows)`: the font's left arrow (0x1b), `left`, then `right`, then the right arrow (0x1a).
    - Neither answer is lit until Left or Right is pressed. A with nothing chosen is refused with the menus' back sound and the arrows lit a moment, as `askAddress` does. B or Escape returns null.
    - `title` is kept for whoever reads which menu it is (`g.choiceWatch`), like `choose`'s talk menus; it isn't drawn.
    - It goes through `g.beforeRead` and the view's animation as `choose`'s talking path does.
  - `karmaYesNo(g: U4Game): Promise<boolean | null>` in talk.ts. It calls `speech.listen`, then `chooseAcross(g, 'You say', 'Yes', 'No', { left: [Y], right: [N] }, speech.talkMenu(g))`, then `restoreView`, the same steps as `yesNo`'s controller path. It's used in both input modes.

- [ ] **Step 1: Write the failing tests** (Review focus 5).

```ts
it("asks a karma question (8.15) with the side-by-side picker in Modern, nothing chosen", async () => {});
it("draws the picker in the play area's talk rows under the Avatar (speech.talkMenu), not a centred box", async () => {});
it("refuses A with nothing chosen, then takes Right+A as No", async () => {});
it("takes Y and N typed in keyboard input", async () => {});
it("returns null on B: the question left unanswered", async () => {});
it("keeps the ordinary Yes/No for a plain question and for intent askers (1.14), and everywhere in Classic", async () => {});
```

- [ ] **Step 2: Run them to make sure they fail.**
  - Run: `npx vitest run --mode u4 tests/u4/karmaUx.test.ts`
  - Expected: FAIL, only on the new tests.

- [ ] **Step 3: Implement.** In `question()`, `yes = g.options.rules !== 'classic' && isKarmaAsker(id) ? await karmaYesNo(g) : await yesNo(g)`.

- [ ] **Step 4: Run the tests to make sure they pass.** Same command, plus `tests/u4/talkQuestionPage.test.ts tests/u4/talk.test.ts`. Expected: PASS.

- [ ] **Step 4b: Guard the Lady/Sir picker.**
  - Run: `git diff --stat main -- web/src/game/characterQuestions.ts` and `npx vitest run --mode u4 tests/u4/address.test.ts`
  - Expected: no diff, and the test passes. Character creation's picker keeps its own centred box; nothing in this task shares or moves it.

- [ ] **Step 5: Look at it live.**
  - Use the preview on a port of its own (never 5290, 5291 or 5296), with game audio muted.
  - Ask one pledge in each look; screenshot into `.playwright-mcp/aud-picker-*.png`, view them, then delete them.
  - Expected: two answers side by side on one row of the talk menu under the Avatar, where the ordinary Yes/No stands, the townsman's words above; neither lit until an arrow is pressed. Also check a townsman standing to the party's south: the row sits below them.

- [ ] **Step 6: Check and commit.** Commit with the message: "Talk: the karma questions asked side by side, neither answer chosen (Story and Modern)".

---

### Task 6: Reagent sellers who refuse

**Files:**

- Modify:
  - `web/src/u4/game/karma/vendors.ts`
  - `web/src/u4/game/provisions.ts` (the reagent shop, around lines 240–320)
- Test: `web/tests/u4/karmaShops.test.ts`

**Interfaces:**

- Produces, in vendors.ts:
  - `VENDOR_LIMIT = 100`
  - `shortOf(g, shop): number` = `owed / 2`
  - `refuses(g, shop): boolean`: not Classic, and `shortOf ≥ 100`
  - `shortRoom(g, shop): number` = `max(0, 100 − shortOf)`
  - `repay(g: U4Game, shop: number, paid: number, say: Say): void`: owed less paid; at 0, honest and `putRight`

- [ ] **Step 1: Write the failing tests** (Review focus 4).

```ts
it("refuses to sell at 100 short and offers to take what is owed instead", async () => {});
it("takes part payment from a party with less gold than owed, and sells again under 100", async () => {});
it("never lets one short payment take the shortfall past 100 (the dial floor is total - room)", async () => {});
it("refuses a sale the party cannot pay down to the floor, as it would for no gold", async () => {});
it("keeps refusing after atonement: the karma cleared, the gold still owed", async () => {});
it("never refuses in Classic", async () => {});
```

- [ ] **Step 2: Run them to make sure they fail.**
  - Run: `npx vitest run --mode u4 tests/u4/karmaShops.test.ts`
  - Expected: FAIL.

- [ ] **Step 3: Implement.**
  - At the top of the reagent shop's buy loop, when `refuses`, she says a refusal in the port's words, naming the gold owed, then opens `dial(g, 1, min(s.gold, owed), min(s.gold, owed), 'You pay', …)` and calls `repay`. If she still refuses after that, the shop ends.
  - In the purchase, the pay dial's floor is `max(0, total − shortRoom)`. If `s.gold` is under the floor, the shop says `l.notGold` and the sale ends.

- [ ] **Step 4: Run the tests to make sure they pass.** Same command, plus `tests/u4/provisions.test.ts tests/u4/shopfees.test.ts`. Expected: PASS.

- [ ] **Step 5: Check and commit.** Commit with the message: "Karma: a reagent seller shorted 100 refuses to sell till paid, and takes what is owed (Story and Modern)".

---

### Task 7: The skull's fights and the cannon

**Files:**

- Modify:
  - `web/src/u4/game/use.ts` (`skull`)
  - `web/src/u4/game/combat.ts` (`Battle`, `endFight` around line 1286, `roomLeft` around line 1307)
  - `web/src/u4/game/wanderers.ts` (`fire`, `innocentShot`)
  - `web/src/u4/game/play.ts:1176`
- Test:
  - `web/tests/u4/karmaCombat.test.ts`
  - `web/tests/u4/karmaWorld.test.ts`

**Interfaces:**

- Produces:
  - `Battle.skulled?: boolean`
  - `cannonCosts(g: U4Game, d: Dir): boolean` in wanderers.ts: on a ship, across, the first thing in line not evil, not Lord British and not a craft.

- [ ] **Step 1: Write the failing tests.**

```ts
it("pays no new-model victory, room cleared or kinds beaten for a fight the skull ended", () => {});
it("still pays Classic's victory deed for it (1985's)", () => {});
it('labels Fire with "!" when a broadside would hit a creature not evil (Modern and Story)', () => {});
it("charges killCreature too for a harmless creature shot away in Modern, not in Story", () => {});
```

- [ ] **Step 2: Run them to make sure they fail.**
  - Run: `npx vitest run --mode u4 tests/u4/karmaCombat.test.ts tests/u4/karmaWorld.test.ts`
  - Expected: FAIL.

- [ ] **Step 3: Implement.**
  - **use.ts:** sets `b.skulled = true` when a battle is on.
  - **endFight:** `if (!b.cheated && !b.skulled) victory(g, b, say)`. Classic's `deed(g, 'victory')` stays where it is.
  - **roomLeft:** returns after `cleared.add` when `b.cheated || b.skulled`.
  - **innocentShot:** under Modern, also `wrong(g, 'killCreature', 'killCreature', say)`, as `combat.ts innocentKilled` does.
  - **play.ts's Fire label:** add `!` when `marksCost(g) && cannonCosts(g, d)`.

- [ ] **Step 4: Run the tests to make sure they pass.** Same command. Expected: PASS.

- [ ] **Step 5: Check and commit.** Commit with the message: "Karma: a fight the skull ended pays no victory, and the cannon marks and charges a harmless creature shot".

---

### Task 8: Wrongs made plain, quests named, Classic's journal

**Files:**

- Create: `web/src/u4/game/karma/remedy.ts`
- Modify:
  - `web/src/u4/game/karma/engine.ts` (`wrong`)
  - `web/src/u4/game/karma/hints.ts` (`hintGroups`, `REPEAT_HINT`)
  - `web/src/u4/game/journalPages.ts` (`virtueLine`)
- Test:
  - `web/tests/u4/karmaJournal.test.ts`
  - `web/tests/u4/karmaTint.test.ts`
  - `web/tests/u4/journal.test.ts`

**Interfaces:**

- Produces, in remedy.ts (imports only sources.ts and game data, so it creates no import cycle with engine.ts):
  - `remedyOf(g: U4Game, key: string): string`. The two remedies, in the port's words:
    - `lie:<id>`: tell `<person>` the truth, or atone at the virtue's shrine.
    - `boast:<id>`: answer them humbly, or atone.
    - `vendor:<n>`: repay the seller in `<place>`, or atone at the shrines of the virtues it cost (the gold still owed).
    - any other: atone at the Shrine of `<virtue>`.
  - `wrongLine(g: U4Game, kind: Wrong, key: string): string`: `"<Virtue> -<n>: <remedy>"`, one line for each virtue the wrong landed in.
  - `wrongLines(g: U4Game, v: number): string[]`: each open debt entry of v, `"<what> (-<left>). <remedy>"`, plus a line for each seller still owed gold with no karma left.

- [ ] **Step 1: Write the failing tests.**

```ts
it("logs a wrong with its virtue and remedy in one line, in the fall tint", () => {});
it("lists Honesty's open lie with its cost and both remedies under Wrongs, first", () => {});
it("drops the entry once atoned or put right; a vendor still owed keeps a gold line", () => {});
it("names the deed part's quests on the virtue page (town, mantra, rune, shrine, visions, dungeon, stone, companion, bell/book/candle), done or not", () => {});
it("has no Compassion repeatable hint", () => {});
it('shows Classic only "visit Hawkwind" on the virtue page: no band, no pools, no karma hints', () => {});
```

- [ ] **Step 2: Run them to make sure they fail.**
  - Run: `npx vitest run --mode u4 tests/u4/karmaJournal.test.ts tests/u4/karmaTint.test.ts tests/u4/journal.test.ts`
  - Expected: FAIL.

- [ ] **Step 3: Implement.**
  - **engine.ts `wrong()`:** says `wrongLine` after it lands.
  - **hintGroups:** the first group is `'Wrongs'`, from `wrongLines`. The old `'To put right'` group goes.
  - **virtueLine:**
    - Story/Modern: "In deed: band" is replaced by a Quests block, one line per deed source paying v. Leave out `late`, `bonus` and `incidental` sources, and the Avatar's own companion. A source not yet done shows dim.
    - Classic: the row's right side is empty (or "Elevated"), and the read adds one line in the port's words telling the player to visit Hawkwind to learn how they fare.
  - **`REPEAT_HINT`:** loses its Compassion entry.

- [ ] **Step 4: Run the tests to make sure they pass.** Same command, plus `tests/u4/journalScreen.test.ts tests/u4/karmaReport.test.ts`. Expected: PASS.

- [ ] **Step 5: Check and commit.** Commit with the message: "Journal: each wrong with its cost and remedy, the deeds as named quests, and Classic sent to Hawkwind".

---

### Task 9: The balance across the real sources, and the bot

**Files:**

- Create: `web/tests/u4/karmaBalance.test.ts`
- Modify: `web/tools/pilot/u4/bot.js` (its karma reads)

**Interfaces:**

- Consumes: everything above; `window.u4.karma` from Task 1.

- [ ] **Step 1: Write the balance test** over `buildSources(real data)`, for every virtue, at a start of 0 and at 7.5:
  - With everything done, the meter reads 99.
  - With ⅔ of every pool's offer done (once-only sources only), it reads 99 ±1.
  - With no talk at all and everything else done, it reads 99. With no actions, or with no deeds, it reads under 99.
  - Incidental sources alone fill at most half a part: all 16 trades, all 56 depths, all 14 finds, or 1,000 victories give `fill ≤ 0.5` in their part.
  - The `a:hawkwind` source pays Spirituality 4.

  Print the per-virtue figures (talk max, actions max, deeds max, total) to the test log, for the spec's "the builder confirms the exact per-virtue figures".

- [ ] **Step 2: Run it.**
  - Run: `npx vitest run --mode u4 tests/u4/karmaBalance.test.ts`
  - Expected: PASS. If a virtue misses an assertion, that's a finding about the formula, not the test: record a ruling and adjust a source weight only within what the spec allows.

- [ ] **Step 3: Switch the bot's karma reads** to `U.karma.meter(v)` and `U.karma.eighth(v)`:
  - bot.js lines 99, 150–154, 462, 583, 715–719, 2310, 2770–2793, 2882, 2915, 3070 and 3135. Classic's numbers are still `g.s.karma`, where a line logs Classic on purpose.
  - Spirituality's meditation check compares `U.karma.meter(6)`.
  - Run: `npx prettier --check tools/pilot/u4/bot.js && npx eslint tools/pilot/u4/bot.js && node --check tools/pilot/u4/bot.js`. Expected: clean.

- [ ] **Step 4: Grid runs.** Run Story and Modern from saves 1 and 3 on the bot server, on a port of its own, with audio muted. Record each virtue's meter curve and whether the Codex opens. Write the results to `docs/superpowers/specs/2026-12-18-u4-karma-rework-runs.md`.
  - Expected: every virtue reaches 99 without the bot grinding.
  - Expected: a default character can recruit all eight companions.

- [ ] **Step 5: Commit.** Commit with the message: "Karma: the new scale's balance pinned over the real sources, and the bot reading the live track".
