# Ultima IV Modern Karma Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Story and Modern read a new per-virtue word/action/deed karma computed from a bounded record of events.
Classic keeps 1985's karma, and both systems run side by side in every mode.

**Architecture:** A new folder `web/src/u4/game/karma/` holds five modules:
- a source table (data-driven, partly derived from the game data);
- a record (the save's values: ids, counters, debt, ledgers);
- a pure model (record to eight meters);
- an engine (the calls the game makes: pay, repeat, wrong, putRight, atone, and so on);
- a tint helper.

`deed()` in `virtue.ts` keeps Classic's column and applies it to Classic's numbers in every mode. The engine keeps
`g.s.karma` holding the active system's numbers. Hooks at the existing event sites call the engine beside `deed()`. The
journal and a report tool read the same model.

**Tech Stack:** TypeScript, Vitest (`npm run test:u4`, `vitest run --mode u4`), the port's own UI (text windows, the
menu, the dial). Nothing outside `web/src/u4`, `web/tests/u4`, `web/tools` and docs changes.

**Spec:** `docs/superpowers/specs/2026-11-29-u4-modern-karma-design.md` (approved 2026-11-30). Every task reads the spec's
sections it names; the spec's numbers are binding.

## Global Constraints

- Ultima IV code only: `web/src/u4`, `web/tests/u4`, `web/tools`, `docs`. Nothing shared with Ultima V changes. Reading
  `web/src/game/modernKarma.ts` for its patterns is fine; editing it is not.
- **No new dialog and no changed lines.** The only new player-facing text:
  - the dial marks "Short!", "Amends" and "Square";
  - the two misfortune lines "You feel... humbled." and "You feel... selfless.";
  - the journal's band words, stats labels and hint sentences, in the port's own words.

  Never quote Ultima IV's text in code, comments or tests beyond a few words to identify a line.
- Classic plays exactly as today: Classic's numbers move only by `DEEDS[...].classic` with Classic's throttles.
- `g.s.karma[8]` keeps 1985's meaning (1-99, 0 an Eighth) and holds the active system's numbers.
- No karma number is shown to the player; a vendor's gold owed is the one number a hint gives.
- **No timer of moves limits any Story or Modern source.** 1985's own rest between meditations ("weary") stays: it is
  the shrine's rule.
- Every commit message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Work in the worktree `/private/tmp/claude-501/-Users-will--claude-spares-spare-Yhpgwq/76b312cf-e1df-49f5-8093-a98c26cfeee7/scratchpad/wt`
  (branch `fix/talk-case`). Never touch ports 5191, 5180, 5173/5174, 5199 or 5198; the pilot uses 5290-5299.
- Each task ends green: `npm run format:check && npm run lint && npm run test:u4` in `web/`.

## Review Focus

1. **Loading a port save from before the record, mid-game.** It must not crash. The record starts empty with starts of
   35 for the Avatar's class virtue and 20 for the rest, and the game plays on. Test in Task 2.
2. **Switching rules mid-game with Eighths held.** No Eighth may be lost or gained by the switch, in either direction,
   and the live numbers must swap. Test in Task 4.
3. **Asking the same asker again and again, alternating Yes and No.** No word may pay twice, no penalty may land
   twice, and the chain must settle on the first truth. Test in Task 6.
4. **A vendor with no gold to repay, an overpayment far beyond the debt, or a short payment while already owed.** The
   ledger must never go negative, owe stays twice the shortfall, and there is one penalty entry. Test in Task 7.
5. **Meditating at a shrine with debt while the virtue is elevated, or "weary".** Atonement pays debt only; an Eighth
   is never lost by atoning. Test in Task 9.

---

### Task 1: The all-mode UX fixes: "Short!" on the dial, no jimmy by bumping

**Files:**
- Modify: `web/src/u4/game/provisions.ts:240-250` (the "You pay" dial)
- Modify: `web/src/u4/game/play.ts:~976` (the bump on a locked door: `if (t === 0x3a && this.p.keys > 0) { ... jimmy(...) }`)
- Modify: the dial in `web/src/game/menu.ts` **only if** it can't take a per-value caption today. If it can't, use the
  existing `caption` argument of `amount(...)` (`menu.ts:350`). Read it first; the dial is shared, so prefer the
  existing API.
- Test: `web/tests/u4/karmaUx.test.ts`

**Interfaces:**
- Produces: `payCaption(paid: number, total: number, owed: number): string` in `provisions.ts`, exported for tests:
  - `'Short!'` when `paid < total`;
  - `'Square'` when `owed > 0 && paid - total >= owed`;
  - `'Amends'` when `owed > 0 && paid > total`;
  - `''` otherwise.

  Task 7 passes the real `owed`; until then it is always 0.

- [ ] **Step 1: Write the failing tests.**
  - `payCaption(9, 10, 0) === 'Short!'`, `payCaption(10, 10, 0) === ''` and `payCaption(15, 10, 0) === ''`.
  - `payCaption(14, 10, 8) === 'Amends'` and `payCaption(18, 10, 8) === 'Square'`.
  - In every mode (`'classic'`, `'story'`, `'modern'`): walking into a locked town door (tile 0x3a) with keys > 0 leaves
    the door locked and the key count unchanged. Use `steps(g, p, ...)` from `tests/u4/helpers.ts` and a town with a
    locked door. Find one with `g.town` map tiles == 0x3a.
- [ ] **Step 2: Run them to see them fail.** Run `npx vitest run --mode u4 tests/u4/karmaUx.test.ts`. Expected: FAIL,
  because payCaption isn't defined and the door jimmies.
- [ ] **Step 3: Implement.**
  - `payCaption` as above.
  - The reagent dial shows it for the value under the cursor (via `amount`'s caption, a function of the value if it
    allows one; else redraw the caption on change).
  - Remove the bump-jimmy branch, so a bump on a locked door says what a bump on a wall says (look at the branch's
    neighbours for the blocked message). Jimmy stays in the command menu.
- [ ] **Step 4: Run the test file, then the whole suite.** Expected: PASS, and `npm run test:u4` green. Fix any test
  that asserted the old bump-jimmy.
- [ ] **Step 5: Commit.** `fix(u4): "Short!" on the reagents' pay dial and no jimmy by bumping a locked door, every mode`

---

### Task 2: The source table and the record

**Files:**
- Create: `web/src/u4/game/karma/sources.ts`, `web/src/u4/game/karma/record.ts`
- Modify: `web/src/u4/game/game.ts:~55` (a `karma: KarmaRecord` field beside `virtue`), `web/src/u4/game/saves.ts:32,58-75,98-134`
  (serialize and restore), `web/src/u4/game/title.ts:81` (`forgetCharacter` resets it), and `web/src/u4/game/newGame.ts`
  (a new character's starts from the gypsy's picks)
- Test: `web/tests/u4/karmaSources.test.ts`, `web/tests/u4/karmaRecord.test.ts`

**Interfaces:**
- Produces, in `sources.ts`:
  ```ts
  export type Pool = 'word' | 'action' | 'deed';
  export type Pay = readonly [virtue: number, points: number];
  export interface Source { id: string; pool: Pool; pays: readonly Pay[]; weight?: number; late?: boolean; bonus?: boolean; label: string; where?: number /* place 1-16 */ ; who?: number /* record 1-16 */ }
  export interface Sources { all: readonly Source[]; byId: ReadonlyMap<string, Source> }
  export function buildSources(data: U4Data): Sources; // memoised per data
  export const QUEST_VIRTUES: ReadonlySet<number>; // HONESTY, SACRIFICE, SPIRITUALITY, HUMILITY
  export type Repeatable = 'victory' | 'roomCleared' | 'fledInnocent' | 'foeFlees' | 'thiefCaught' | 'mercy' | 'noneFled';
  export const REPEATS: Record<Repeatable, readonly Pay[]>;
  export type Wrong = 'boast' | 'lie' | 'vendor' | 'townChest' | 'attackInnocent' | 'belied' | 'judeBroken' | 'killCreature' | 'killTownsman' | 'cheat' | 'fleeUnhurt' | 'battleLost';
  export const WRONGS: Record<Wrong, { pays: readonly Pay[]; mend: 'putRight' | 'atoned' }>;
  ```
- Produces, in `record.ts`:
  ```ts
  export interface KarmaRecord {
    starts: number[];                     // 8: each virtue's action start s (20 + 5 x picks)
    done: string[];                       // once-only source ids done (words, deeds, firsts, per-place marks)
    forfeit: string[];                    // word ids forfeit by a false first answer
    open: string[];                       // asker ids ("place.record") with a false answer not yet put right
    earned: number[];                     // 8: an action virtue's E (unused for quest virtues)
    debt: Record<string, number>[];       // 8: entry key -> what is left ("lie:13.12", "vendor:0", "townChest")
    counts: Record<string, number>;       // repeatable and stats counters ("victories", "townChests", "foesLetGo", ...)
    vendors: { owed: number; honest: boolean }[]; // 4, in shops.reagents order
    elevated: boolean[];                  // 8: shared Eighths
    mark: number;                         // the skull's mark: 0, or 1 once ever held aloft (0 again once cast)
    classic: number[];                    // 8: Classic's numbers, always kept
    live: 'classic' | 'new';              // which system g.s.karma holds now
  }
  export function newKarmaRecord(starts: readonly number[], classic: readonly number[]): KarmaRecord;
  export function validKarmaRecord(d: unknown, fallback: () => KarmaRecord): KarmaRecord;
  ```

The table's content comes from the spec, sections "Word sources", "Action sources", "Deed sources", "The vendors'
ledger", "Penalties". The amounts there are binding; ids follow these patterns:
- **Words**: `w:<place>.<record>` for a question (pledges, humble answers, honest answers, promises, the record's
  questions); `w:rune:<v>`, `w:mantra:<v>`, `w:stone:<place>.<record>`, `w:syllable:<truth|love|courage>`,
  `w:thing:<book|candle|bell>`.
- **Deeds**: `d:town:<v>`, `d:mantra:<v>`, `d:rune:<v>`, `d:shrine:<v>`, `d:vision1:<v>`, `d:vision2:<v>`,
  `d:companion:<v>`, `d:dungeon:<v>`, `d:stone:<v>`, `d:thing:<book|candle|bell>` (paying each virtue of its
  principle), `d:altar:<v>` (late), `d:skull` (all eight, bonus).
  - Honor's finds are `d:find:<thing>`, bonus.
  - Valor's depths are `d:depth:<dungeon>:<level>`, bonus, levels 2-8 of 8 dungeons.
- **Actions (once-only)**:
  - `a:alms:<place.record>` (Compassion +3, Sacrifice +1);
  - `a:almsPromised:<place.record>` (Compassion +1);
  - `a:almsAll` (Justice +3);
  - `a:beggarHeard:<place.record>` (Humility +1);
  - `a:vendor:<0-3>` (Honesty +2);
  - `a:trade:<place>` (Honesty +1, 15 places);
  - `a:shrine:<v>` (Spirituality +1);
  - `a:hawkwind:<v>` (Spirituality +1);
  - `a:hawkwindFirst` (Humility +2);
  - `a:mix:<reagent 0-7>`, `a:spell:<0-25>` (weight 1/3), `a:gate:<0-7>`, `a:undead:<tile>`, `a:strong:<tile>`,
    `a:outlaw:<tile>`, `a:patrol:<place>`;
  - `a:bloodFirst` (Sacrifice +5), `a:lastGold` (+3), `a:poisoned` (+1), `a:diedFirst` (+1), `a:wonWithDead` (+2),
    `a:healer:<cure|heal|raise>` (+1 each);
  - `a:raised` (Spirituality +2), `a:peer` (+1);
  - `a:fled` (Humility +2), `a:slept`, `a:fell`, `a:robbed`, `a:refused`, `a:lbHelp`, `a:camp` (Humility +1 each);
  - `a:curedOther`, `a:healedOther` (Compassion +1);
  - `a:outnumbered`, `a:seaWin`, `a:pirateShip`, `a:boarded`, `a:torch` (Valor +1);
  - `a:prisoner:<place.record>` (Justice +1);
  - `a:lbRaise:<level>` (Honor +1);
  - `a:judeKept` (Honor +3).

  The firsts of action virtues are recorded in `done` like the rest, and the engine credits them to E once.

Derived from data, not listed by hand: the 12 beggars (tile 0x58 talkers: `g.monsters`/town tiles via each place's
map), the prisoners (Castle Britannia's and Yew's cells), the 15 places with a shop (the shop tables' `byPlace`), the
four reagent vendors, and the mantra and rune givers. Read the TLK text to confirm each stone lead's stone (seven
leads for eight stones: the virtue without one simply has none).

- [ ] **Step 1: Write the failing tests.** In `karmaSources.test.ts`, with real data:
  - Every `w:<place>.<record>` id names a TLK record that has a question.
  - Every keyword-based lead (`w:rune:`, `w:mantra:`, `w:stone:`, `w:syllable:`, `w:thing:`) names a record whose
    keyword exists.
  - There are exactly 12 beggars and 15 places with a shop.
  - **Offered per virtue** (word pool, weighted) equals the spec's table (Honesty 42, Compassion 29, Valor 47,
    Justice 51, Sacrifice 32, Honor 46, Spirituality 39, Humility 54), less 2 for the one virtue with no stone lead.
    The test computes which and asserts both the expected numbers and that exactly one virtue is 2 short.
  - **Deed offer before elevation, not counting bonus or late sources**: Humility 17; Honesty, Compassion and Valor
    19; Justice, Sacrifice, Honor and Spirituality 21.
  - **Quest virtues' action offer**: Honesty 23, Sacrifice 27, Spirituality 48.67 (±0.01), Humility 22.
  - Every Wrong's `pays` matches the spec's penalty table:
    - boast: Humility -4; lie: Honesty -3;
    - vendor: Honesty -4, Justice -2, Honor -2;
    - townChest: Honesty, Justice and Honor -3;
    - attackInnocent: Compassion -8, Justice -5, Honor -5;
    - belied: Honesty -5; judeBroken: Honor -10;
    - killCreature: Compassion -2; killTownsman: Compassion -5, Justice -5;
    - fleeUnhurt and battleLost: Valor -2;
    - cheat: Honesty -1.

  In `karmaRecord.test.ts`:
  - `newKarmaRecord` gives empty sets, counters at 0, 4 vendors honest:false owed:0, `mark` 0, `live` 'new'.
  - `validKarmaRecord` drops junk fields and keeps sound ones.
  - Serializing and restoring a game keeps the record.
  - Restoring a save with no `karma` field gives starts of 35 for the Avatar's class virtue (`members[0].cls`) and 20
    for the rest, and `classic` = the save's `karma`.
  - **The size test**: after adding 10,000 to five counters and re-adding the same ids, `JSON.stringify(record).length`
    differs by at most the counters' digits.
- [ ] **Step 2: Run them to see them fail.** Run `npx vitest run --mode u4 tests/u4/karmaSources.test.ts
  tests/u4/karmaRecord.test.ts`. Expected: FAIL, modules missing.
- [ ] **Step 3: Implement both modules, the save field and the reset.** Follow `VirtueState`'s pattern (`newVirtueState`,
  `validVirtueState`, `saves.ts:74/133`, `title.ts:81`). A new character's starts: `20 + 5 x picks` from the gypsy's
  reading (`newGame.ts` rounds: the reading's per-virtue picks). Classic's starts are the reading's karma (`r.karma`).
- [ ] **Step 4: Run the tests, then the suite.** Expected: PASS, and `npm run test:u4` green.
- [ ] **Step 5: Commit.** `feat(u4): the karma source table and the record (Story and Modern's karma, saved beside PARTY.SAV)`

---

### Task 3: The model: record to meters

**Files:**
- Create: `web/src/u4/game/karma/model.ts`
- Test: `web/tests/u4/karmaModel.test.ts`

**Interfaces:**
- Consumes: `Sources`, `KarmaRecord`, `QUEST_VIRTUES` (Task 2).
- Produces:
  ```ts
  export interface PoolReading { raw: number; offered: number; open: number; bar: number; fill: number; share: number; surplus: number }
  export interface VirtueReading { v: number; word: PoolReading; deed: PoolReading; action: { A: number; share: number; debt: number; fill?: number; surplus: number }; surplus: number; mark: number; meter: number }
  export function readVirtue(rec: KarmaRecord, src: Sources, v: number, avatarClass: number): VirtueReading;
  export function meters(rec: KarmaRecord, src: Sources, avatarClass: number): number[]; // 8; 0 where rec.elevated[v]
  export function debtOf(rec: KarmaRecord, v: number): number;
  ```

The formulas are the spec's "The model", verbatim:
- `bar = min(2/3 x offered, raw + open)` (the guard), where `open` = unforfeit, undone, not late and not bonus sources
  of that pool for v. Bonus and late sources add to `raw` only.
- Words: `share = 25 x min(1, fill)`, `surplus = 25 x max(0, fill - 1)`. Deeds: `share = 25 + 12 x min(1, fill)`,
  `surplus = 12 x max(0, fill - 1)`.
- Actions: `A = s + E - X`, clamped at -33 (X never larger than that allows). Quest virtues:
  `E = (37 - s) x min(1, fill)` and `surplus += (37 - s) x max(0, fill - 1)`. Action virtues: `E = rec.earned[v]`,
  clamped to `[0, 37 - s]`. `share = A >= 0 ? min(37, A) : min(0, A + surplus)`.
- The mark: `uncovered = max(0, mark - (surplus left after forgiveness))`.
- `meter = clamp(round(words + actions + deeds - uncovered), 1, 99)`; 0 if elevated.

- [ ] **Step 1: Write the failing tests** (a synthetic Sources with known offers, and the real one):
  - **A new record's meters by picks** `[0, 1, 2, 3]` (starts 20, 25, 30, 35): 45, 50, 55, 60.
  - **Every pool full** (done = all non-late sources, an action virtue's earned = 37 - s) reads 99.
  - **The guard**: forfeit half of Humility's word sources, do all the rest, and words read full (share 25).
  - **Actions**: actions at -33 with full words and deeds and no surplus read 29. Forgiveness with word fill 1.5 (all
    done): A = -10 reads share 0 (12.5 surplus covers it).
  - **The mark**: mark 1 with no surplus reads one less; with surplus ≥ 1 it reads the same.
  - **The paladin example** (spec): Honor with 3 picks (s 35), the four Trinsic pledges done (`w:10.1`, `w:10.3`,
    `w:10.12`, `w:10.14`), `d:rune:5` done, and no companion deed (the Avatar's own class), reads 76 ±1.
  - `meters` gives 0 for an elevated virtue.
- [ ] **Step 2: Run them to see them fail.** Run `npx vitest run --mode u4 tests/u4/karmaModel.test.ts`. Expected:
  FAIL, module missing.
- [ ] **Step 3: Implement `model.ts`.** Pure functions; no game access. The Avatar's own virtue's offer
  (`avatarClass`, which callers take from `g.s.members[0].cls`) leaves out `d:companion:<avatarClass>`.
- [ ] **Step 4: Run the tests, then the suite.** Expected: PASS, and the suite green.
- [ ] **Step 5: Commit.** `feat(u4): the karma model - fill by share with the guard, debt, forgiveness, the skull's mark, the meter`

---

### Task 4: The engine, both systems side by side, and shared Eighths

**Files:**
- Create: `web/src/u4/game/karma/engine.ts`, `web/src/u4/game/karma/tint.ts`
- Modify: `web/src/u4/game/virtue.ts`:
  - `deed()` applies `DEEDS[name].classic` always: to `g.s.karma` when `rec.live === 'classic'`, else to
    `rec.classic`.
  - `karmaUp`/`karmaDown` take the target array.
  - The `story`/`modern` columns and `easedKarma`'s throttle uses are removed. Every call site calls `deed()` as
    Classic would, whatever the mode: humble's 16-move tier, alms' tier, reagents on every purchase.
  - Keep VirtueState's `found` (a game rule); delete its karma throttles (`alms`, `humble`, `blood`, `hawkwind`,
    `fled`, `reagents`) and their save fields. `validVirtueState` ignores them in old saves.
- Modify: `web/src/u4/game/shrine.ts:213` (elevation calls `elevate`), `saves.ts` restore and `newGame.ts` end (call
  `syncKarma`), and the play loop's turn start in `play.ts` (call `syncKarma`, cheap when nothing changed).
- Test: `web/tests/u4/karmaEngine.test.ts`; update `web/tests/u4/virtue.test.ts` where it asserted Story or Modern
  amounts.

**Interfaces:**
- Consumes: Tasks 2-3.
- Produces, in `engine.ts`. All calls are a no-op for the new model's numbers when `g.options.rules === 'classic'`
  except that the record still updates:
  ```ts
  export type Say = (text: string) => void;
  export function pay(g: U4Game, id: string, say: Say): boolean;            // a once-only source; false if already done or unknown
  export function repeat(g: U4Game, kind: Repeatable, say: Say): void;     // counts[kind]++, action virtues' gains (debt first)
  export function count(g: U4Game, stat: string, n?: number): void;        // a stats counter only
  export function wrong(g: U4Game, kind: Wrong, key: string, say: Say): void; // a penalty entry ("lie:13.12", "vendor:2", "townChest")
  export function putRight(g: U4Game, key: string, say: Say): void;        // removes what is left of that entry in every virtue
  export function atone(g: U4Game, v: number, cycles: number, say: Say): void; // 3 a cycle off v's debt, oldest first
  export function forfeitWord(g: U4Game, id: string): void;
  export function skullAloft(g: U4Game, say: Say): void;                  // the mark, once ever
  export function skullCast(g: U4Game, say: Say): void;                   // lifts the mark; pays d:skull
  export function elevate(g: U4Game, v: number): void;                    // shared Eighth: rec.elevated, rec.classic[v] = 0, g.s.karma[v] = 0
  export function atRisk(g: U4Game, kind: Wrong | 'mark'): number[];      // elevated virtues the act would lose (for keepsEighth)
  export function syncKarma(g: U4Game): void;                             // swap live numbers if the rules changed; write g.s.karma
  ```
- In `tint.ts`, modelled on `web/src/game/modernKarma.ts:170-195` and using the U4 log window (`LOG` = 2):
  ```ts
  export const logMark: (g: U4Game) => number;
  export function tintSince(g: U4Game, since: number, direction: number): void; // Story/Modern only; blue up, red down
  ```
  Each engine call returns or records its direction; call sites tint the act's words (Tasks 6-9).

**Rules the engine owns:**
- After every change, when the new model is live, recompute the meters and write them to `g.s.karma`.
- An elevated virtue whose computed meter falls under 99 loses its Eighth: say `g.data.exe.shrine.lines.lostEighth`,
  set `rec.elevated[v] = false`, and set `rec.classic[v] = 99` if it was 0.
- Classic's own `karmaDown` from 0 does the same to `rec.elevated` when Classic is live.
- When the inactive system's rules would lower an elevated virtue, it leaves it alone.

- [ ] **Step 1: Write the failing tests:**
  - **Both systems move.** In Story, a `deed(g, 'victory', ...)` plus `repeat(g, 'victory', ...)` changes
    `rec.classic` by Classic's coin (stub `g.random`) and the live Valor by +1.
  - **The swap.** Switching `g.options.rules` from 'story' to 'classic' and calling `syncKarma` puts `rec.classic` into
    `g.s.karma`; switching back puts the meters back.
  - **Shared Eighths.** `elevate(g, 2)` under Story, then switch to Classic: `g.s.karma[2] === 0`. Back to Story: still
    elevated. A Classic penalty to Valor while Story is live leaves the Eighth.
  - **Losing one.** In Story, Valor elevated, `wrong(g, 'fleeUnhurt', 'fleeUnhurt', say)` loses the Eighth (say
    called with the lost line) and `rec.elevated[2] === false`.
  - **Put right.** `wrong(g,'lie','lie:13.12')`, then `putRight(g,'lie:13.12')`: debt back to 0. A second
    `wrong(g,'lie','lie:13.12')` once the entry is gone adds nothing, because the asker is settled. (The engine checks
    `rec.open` and the question state Task 6 adds; here assert that the same key twice while open adds one entry.)
  - **Atonement.** `atone(g, HONESTY, 3)` takes 9 off a debt of 10, oldest entry first. With no debt it changes
    nothing.
  - **Review Focus 2**: switching rules three times with two Eighths held keeps both.
- [ ] **Step 2: Run them to see them fail.** Run `npx vitest run --mode u4 tests/u4/karmaEngine.test.ts`. Expected:
  FAIL.
- [ ] **Step 3: Implement the engine, the tint and the deed() change, and wire `syncKarma` and `elevate`.**
  `keepsEighth` keeps its signature. Its callers pass `atRisk(g, kind)` in Story (Tasks 6-9 change them); until then
  `lowers()` returns Classic's column.
- [ ] **Step 4: Run the new tests, then the suite.** Update the old Story/Modern-amount assertions in
  `virtue.test.ts` and any test relying on the eased throttles: they now belong to Classic's column alone. Expected:
  green.
- [ ] **Step 5: Commit.** `feat(u4): the karma engine - both systems side by side, shared Eighths, Story and Modern reading the new model`

---

### Task 5: The misfortune lines and the tint helper's use at a first

**Files:**
- Modify: `web/src/u4/game/karma/engine.ts` (`pay` returns the paying virtues; a helper below)
- Test: `web/tests/u4/karmaTint.test.ts`

**Interfaces:**
- Produces: `export function misfortune(g: U4Game, id: string, say: Say): void`. It pays `id`, then, when it paid and
  the rules aren't Classic, says `'You feel... humbled.'` (Humility ids `a:fled`, `a:slept`, `a:fell`, `a:robbed`,
  `a:refused`) or `'You feel... selfless.'` (Sacrifice ids `a:poisoned`, `a:diedFirst`, `a:wonWithDead`). The line is
  tinted blue; the act's own words stay untinted.
- Produces: `export function paid(g: U4Game, id: string, say: Say, since: number): void`, which pays and tints the
  words since `since` blue when it paid (Story/Modern).

- [ ] **Step 1: Write the failing tests:**
  - With a FakePlatform log, `misfortune(g, 'a:robbed', say)` in Story says the humbled line once; a second call says
    nothing. In Classic it says nothing, but the record still has `a:robbed`.
  - `paid` tints the rows since the mark (assert through the text window's cell colours, as U5's tint tests do; find
    one with `grep -rn recolourSince web/tests`).
- [ ] **Step 2: Run them to see them fail.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run them to see them pass, then the suite.**
- [ ] **Step 5: Commit.** `feat(u4): karma's tint on the game's own words, and the two misfortune lines`

---

### Task 6: Talk: questions, leads, beggars, joins

**Files:**
- Modify: `web/src/u4/game/talk.ts`:
  - `question` `:161-184`: the answer chain;
  - `conversation` `:452-490`: a lead asked means `pay(w:rune:/w:mantra:/w:stone:/w:syllable:/w:thing:)` when the
    keyword asked is the source's;
  - `give` `:406-430`: alms ids, `a:almsPromised`, `a:almsAll`, `a:lastGold`, and the Sacrifice +1 inside `a:alms`;
  - `talkTo` `:528`: `a:beggarHeard` for tile 0x58, `a:prisoner` for the prisoners;
  - `join` `:373-398`: `a:refused` through `misfortune` at `:381`, and `d:companion:<cls>` at `:397`.
- Create: `web/src/u4/game/karma/answers.ts` (which answer is true, per the spec's "Rules" and "The record's
  questions")
- Test: `web/tests/u4/karmaTalk.test.ts`

**Interfaces:**
- Produces, in `answers.ts`:
  ```ts
  export type Verdict = 'true' | 'false' | 'neither'; // 'neither': pledges and promises answered No
  export function verdict(g: U4Game, id: string /* "place.record" */, yes: boolean): Verdict;
  ```
  - Pledges and promises: Yes is true; No is neither.
  - Humble askers: No is true, Yes false.
  - 2.7: true when its answer matches "any Eighth held".
  - 13.12 and 13.13: true when the answer matches "all eight held".
  - 5.9 and 11.3: No is true, Yes false.
  - Intent askers: No true, Yes neither.
  - 8.3: Yes is true iff `counts.townChests + counts.innocentAttacks > 0`.
  - 8.9: No is true iff `counts.innocentAttacks === 0`.
  - 6.9: No is true iff `counts.innocentKills === 0`.

  Kills and attacks are counted in every mode (Task 8 counts them; here read the counters).

**The chain** (spec, "truth, or a lie and then the truth"):
- First answer true: pay the word and settle (`done` holds `w:id`).
- First answer false:
  - `forfeitWord(w:id)`;
  - if the id is in the lie table (2.7, 13.12, 13.13 Yes-lies; 8.3, 8.9, 6.9 false answers) or a humble asker,
    `wrong('lie'|'boast', 'lie:'+id | 'boast:'+id)` and add the id to `rec.open`.
- A false answer while open does nothing more.
- A true answer while open calls `putRight` and settles, with no word.
- A settled question does nothing either way.
- Tint the reply's words: blue when a word paid or a wrong was put right, red when a wrong landed.

The Story ask before a boast or lie would lose an Eighth uses `keepsEighth(g, atRisk(g, 'boast'|'lie'))`.

- [ ] **Step 1: Write the failing tests:**
  - **A pledge.** 10.1 Yes pays `w:10.1` (Honor +4 raw) and tints blue. No then Yes: No does nothing, Yes pays.
  - **A boast.** 12.1 Yes: Humility debt 4, `w:12.1` forfeit. Then No: debt 0, still forfeit, settled. Then Yes again:
    nothing.
  - **Review Focus 3**: 13.12 alternated Yes, No, Yes, No ten times before all eight Eighths pays nothing, puts right
    once, and leaves one forfeit.
  - **A lead.** Asking Nostro's rune keyword (7.11) pays `w:rune:2` once.
  - **Beggars.** Talking to a beggar pays `a:beggarHeard:<id>` once. Give pays `a:alms:<id>` (Compassion +3,
    Sacrifice +1), and `a:almsPromised` only if that beggar's plea was answered Yes first. Giving the last gold pays
    `a:lastGold` once. All 12 given pays `a:almsAll`.
  - **The refusal.** A join refused for virtue (karma < 40) pays `a:refused` with the humbled line.
  - **A join** pays `d:companion:<cls>`.
  - Classic plays unchanged: the existing `talk`/`virtue` tests stay green.
- [ ] **Step 2: Run them to see them fail.** Run `npx vitest run --mode u4 tests/u4/karmaTalk.test.ts`. Expected:
  FAIL.
- [ ] **Step 3: Implement `answers.ts` and the hooks.** Classic's `deed('boast'|'humble'|'alms'|'lastGold')` stay as
  they are, with Classic's throttles in every mode.
- [ ] **Step 4: Run the tests, then the suite.** Expected: green.
- [ ] **Step 5: Commit.** `feat(u4): karma in talk - truth or a lie and then the truth, leads, beggars, joins`

---

### Task 7: Shops: the vendors' ledger, trades, healers, Hawkwind

**Files:**
- Modify: `web/src/u4/game/provisions.ts:240-266`:
  - the ledger;
  - `payCaption` with the vendor's real `owed`;
  - `a:vendor:<shop>` on the first full payment;
  - `wrong('vendor', 'vendor:<shop>')` on a short one;
  - `putRight('vendor:<shop>')` when the debt reaches 0.
- Modify: every shop's completed purchase (`shops.ts:161-163, 295-298`; `provisions.ts:83-85, 105, 155, 171,
  320-326`; `care.ts:67, 74, 81, 242`) calls `pay(g, 'a:trade:' + g.s.location)`.
- Modify: `care.ts`:
  - cure, heal and raise on a companion pay `a:healer:<kind>`; a raise also pays `a:raised`;
  - blood given pays `a:bloodFirst`;
  - blood refused costs nothing in the new model (Classic's `deed('bloodRefused')` stays).
- Modify: `hawkwind.ts:61-93`. The virtue asked pays `a:hawkwind:<v>`, and the first counsel `a:hawkwindFirst`.
- Test: `web/tests/u4/karmaShops.test.ts`

**Interfaces:**
- Consumes: `pay`, `wrong`, `putRight`, `count` (Task 4); `payCaption` (Task 1).
- Produces: `export function ledger(g: U4Game, shop: number, paid: number, total: number, say: Say): void` in
  `karma/engine.ts` (or a `karma/vendors.ts`):
  - `owed += 2 x (total - paid)` when short;
  - `owed = max(0, owed - (paid - total))` when over;
  - honest is true after a full payment while `owed === 0`;
  - stats `counts.vendorsHonest` are computed, not stored.

- [ ] **Step 1: Write the failing tests:**
  - **A first full payment** at Moonglow's reagent shop (`atShop` from `shopHelpers.ts`) pays `a:vendor:<shop>` and
    `a:trade:5`.
  - **Short by 5.** `owed` 10, Honesty debt 4, Justice 2, Honor 2.
  - **Short by 5 again.** `owed` 20, and still one entry.
  - **Overpaying by 25.** `owed` 0, the entries gone, honest again.
  - **Review Focus 4**:
    - the party with 0 gold can't pay (the dial's minimum), so nothing changes;
    - overpaying 1000 against owed 4 leaves owed 0, never negative.
  - **The healers.** A cure on a companion pays `a:healer:cure` once.
  - **Blood.** Blood given pays `a:bloodFirst` once; refusing changes no Story meter.
  - **Hawkwind.** Asked of Honor pays `a:hawkwind:5` and the first `a:hawkwindFirst`.
  - **The dial's captions** follow `payCaption` with the real owed.
- [ ] **Step 2: Run them to see them fail.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run the tests, then the suite.** Expected: green.
- [ ] **Step 5: Commit.** `feat(u4): karma in the shops - the vendors' ledger (owed twice the shortfall), trades, healers, Hawkwind`

---

### Task 8: Combat

**Files:**
- Modify: `web/src/u4/game/combat.ts`:
  - `endFight` `:984-1012`:
    - 'won' calls `repeat('victory')`;
    - a win with every member on the field calls `repeat('noneFled')`;
    - a win with no blow at a fleeing foe calls `repeat('mercy')`;
    - a win with a dead companion pays `misfortune('a:wonWithDead')`;
    - a win at sea pays `a:seaWin`;
    - a win against more foes than members at the start pays `a:outnumbered`;
    - a win with a thief among the foes calls `repeat('thiefCaught')`;
    - the creature-kind firsts are `a:strong:<tile>`, `a:outlaw:<tile>`, `a:undead:<tile>`;
    - a win on the surface within 8 squares of a town or castle pays `a:patrol:<place>`;
    - fled-innocent calls `repeat('fledInnocent')`;
    - "Battle is lost" calls `wrong('battleLost', 'battleLost')`.
  - `flee` `:385-391`: a member fleeing an evil foe pays `misfortune('a:fled')`, and fleeing unhurt calls
    `wrong('fleeUnhurt','fleeUnhurt')` (Valor only).
  - `strikeFoe` `:194-205`:
    - counts `innocentKills` (and Modern's `wrong('killCreature'|'killTownsman', ...)`);
    - a blow at a fleeing foe (`f.hp < FLEEING` before damage) marks the battle for "no mercy".
  - `roomLeft` `:1021-1025` calls `repeat('roomCleared')` in Story and Modern.
- Modify: `web/src/u4/game/foes.ts`:
  - `flees` `:215` calls `repeat('foeFlees')`;
  - the theft sites `:164-170, 265-268` pay `misfortune('a:robbed')` and mark the thief on the Battle
    (`b.thief = true`);
  - poison `:200` and sleep `:205, :256` pay `misfortune('a:poisoned')` and `misfortune('a:slept')`;
  - `blow` `:123-132` pays `misfortune('a:diedFirst')`.
- Modify: `web/src/u4/game/battle.ts:47, 198`: the Battle keeps `startFoes`, `thief`, `struckFleeing`.
- Modify: `web/src/u4/game/attack.ts:46-81`: `wrong('attackInnocent','attackInnocent')`, `counts.innocentAttacks++`,
  and Story's `keepsEighth(atRisk(...))`.
- Modify: `web/src/u4/game/wanderers.ts:~150-160`: a broadside killing a creature not evil is
  `wrong('attackInnocent', ...)` in Story and Modern (spec, "Warnings and feedback").
- Modify: `web/src/u4/game/death.ts:32` `raised` pays `misfortune('a:fell')`.
- Modify: `move.ts:309-312`, `board` of a ship pays `a:boarded`. A ship from a pirate fight needs a tag: add `pirate:
  true` to the slot `leftBehind` (`combat.ts:974`) places, read at boarding, which pays `a:pirateShip`.
- Test: `web/tests/u4/karmaCombat.test.ts` (use `fightHelpers.ts`: `field`, `rolls`)

**Interfaces:**
- Consumes: `repeat`, `pay`, `misfortune`, `wrong`, `count`, `atRisk` (Tasks 4-5).
- Produces: `Battle.startFoes: number`, `Battle.thief: boolean`, `Battle.struckFleeing: boolean`.

The creature lists, by base tile, are in the spec's "Action sources":
- strongest: daemon, dragon, balron, hydra, liche, reaper, zorn, gazer, lava lizard;
- outlaws: rogue, pirate, gremlin;
- undead: ghost, phantom, skeleton, liche, wisp.

Take the tiles from `monsterNames`/the creature table by name.

- [ ] **Step 1: Write the failing tests:**
  - **A victory over orcs** in Story: Valor +1 (Valor's earned or debt), `counts.victories` +1, `noneFled` +1 to
    Honor, and `mercy` +1 to Justice when no fleeing foe was struck.
  - **A first win against a dragon** pays `a:strong:<dragon tile>` once.
  - **A member fleeing** orcs unhurt: Valor debt 2, Sacrifice unchanged, and `a:fled` paid with the humbled line.
  - **Attacking a townsman**: Compassion debt 8, Justice 5, Honor 5. `innocentAttacks` is counted in Classic too, with
    no new-model change visible in Classic.
  - **A rogue's theft, then beating it**: `a:robbed` once and `thiefCaught` +2 Justice.
  - **A non-evil foe fleeing**: Compassion and Justice +1 each, every time.
  - **A room cleared** pays Valor +1 in Story (not only Modern).
  - **Modern's kills**: a non-evil creature killed in a fight the party began adds Compassion debt 2 in Modern, none
    in Story.
  - **A broadside** kill of a non-evil creature charges attackInnocent in Story.
- [ ] **Step 2: Run them to see them fail.** Expected: FAIL.
- [ ] **Step 3: Implement.** The Classic deeds at the same sites stay as they are.
- [ ] **Step 4: Run the tests, then the suite.** Expected: green.
- [ ] **Step 5: Commit.** `feat(u4): karma in combat - victories, mercy, outlaws, the strongest, the undead, flight, harm to the innocent`

---

### Task 9: The world and the quest

**Files:**
- Modify: `town.ts:99-143`: `d:town:<v>` on the first entry of a virtue's town (Moonglow ... Magincia; v = place - 5).
- Modify: `shrine.ts:156-227`:
  - `d:shrine:<v>` on first entry;
  - `a:shrine:<v>` on the first cycle;
  - `d:vision1:<v>`/`d:vision2:<v>` at `visionSeen`;
  - `atone(g, v, cycles)` each meditation;
  - a wrong mantra costs nothing in the new model (Classic's deed stays);
  - elevation through `elevate`.
- Modify: `dungeon.ts:169-251`:
  - `d:dungeon:<v>` on first entry (v by dungeon: Deceit Honesty, Despise Compassion, Destard Valor, Wrong Justice,
    Covetous Sacrifice, Shame Honor, Hythloth Humility, the Abyss Spirituality, the Abyss late);
  - `d:depth:<d>:<z>` on each level first reached, levels 2-8;
  - `a:torch` on the first torch.
- Modify: `search.ts:99-170, 375-382`. `found()` pays `d:find:<thing>`, plus by find:
  - runes: `d:rune:<v>`;
  - stones: `d:stone:<v>`;
  - the book, candle and bell: `d:thing:<x>`.
- Modify: `abyss.ts:112`: `d:altar:<v>`.
- Modify: `chest.ts` (`openChest`, the town's own chest, the `deed(g,'townChest')` site, reached by Get and by Cast
  Open):
  - call `wrong('townChest','townChest')` and `count('townChests')`;
  - where an intent asker in this place was answered No (`w:<place>.<record>` done, for the eight intent askers),
    call `wrong('belied','belied:<place>')`, once per place;
  - tint the act's words red.
- Modify: `use.ts:159-189`:
  - `skullAloft`, with Story's `keepsEighth(atRisk(g,'mark'))`;
  - Jude's promise broken (`w:9.6` done) calls `wrong('judeBroken','judeBroken')`;
  - `skullCast`, and `a:judeKept` if promised.
- Modify: the mantra heard (`journal.ts heard` `:301`, mantra notes): `d:mantra:<v>`.
- Modify: `move.ts:141` the moongate pays `a:gate:<felucca phase>`; `peer.ts:175` `a:peer`; `magic.ts:489-523` a
  spell cast pays `a:spell:<n>`, and Cure/Heal on another pays `a:curedOther`/`a:healedOther`.
  - Resurrect pays `a:raised`.
- Modify: `mix.ts:22-29`: each reagent in a successful mix pays `a:mix:<r>`.
- Modify: `camp.ts:72-104`: `a:camp` on a rest that took effect.
- Modify: `lordBritish.ts:52-196`: each level raising pays `a:lbRaise:<level>` (levelUp returns which; add it), and
  the help asked pays `a:lbHelp`.
- Test: `web/tests/u4/karmaWorld.test.ts`

- [ ] **Step 1: Write the failing tests:**
  - **The town.** Entering Trinsic the first time pays `d:town:5` once.
  - **A shrine.** Meditating at the Shrine of Honor with the mantra pays `a:shrine:5` (Spirituality +1) and
    `d:vision1:5`, and three cycles with debt 10 take 9 off.
  - **Review Focus 5**: an elevated Honor meditating with debt atones and keeps its Eighth; "weary" pays nothing.
  - **The wrong mantra** changes no Story meter.
  - **A rune.** Finding the rune of Honor pays `d:rune:5` and `d:find:rune5`.
  - **A depth.** Descending to level 3 of Deceit pays `d:depth:0:3` once.
  - **The skull aloft** sets the mark once. Twice is still 1. Casting it clears the mark and pays `d:skull`.
  - **A spell.** A first Cure on another member pays `a:curedOther` and `a:spell:2`.
  - **A mix.** A mix of ash and ginseng pays `a:mix:0` and `a:mix:1` once.
  - **A moongate** pays `a:gate:<n>` once per gate.
  - **A town chest** taken in Paws after 13.1 was answered No: Honesty, Justice and Honor debt 3 each, plus Honesty 5
    for belied, once; a second chest there adds 3 each and no second belied.
  - Classic's shrine, skull and search tests stay green.
- [ ] **Step 2: Run them to see them fail.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run the tests, then the suite.** Expected: green.
- [ ] **Step 5: Commit.** `feat(u4): karma in the world and the quest - deeds, shrines and atonement, finds, depths, the skull's mark, the firsts`

---

### Task 10: The journal: pool lines, stats, the hint button; the dev readout

**Files:**
- Modify: `web/src/u4/game/journalPages.ts:99` (`virtueLine`, its `read` page) and `journalHints.ts:72, 222`
  (`RISES`, `virtueHint`)
- Modify: `web/src/u4/game/cheats.ts:325-441`:
  - a dev cheat "Karma..." showing each virtue's working: Classic's number beside the new meter, raw/fill/surplus per
    pool, debt entries, counters;
  - in Modern, every cheat applied (the player's `CHEATS`, not `DEV_CHEATS`) calls `wrong(g, 'cheat', 'cheat', ...)`
    quietly: no tint and no line.
- Create: `web/src/u4/game/karma/hints.ts` (what is open, in the port's words)
- Test: `web/tests/u4/karmaJournal.test.ts`

**Interfaces:**
- Consumes: `readVirtue`, `Sources` (Tasks 2-3).
- Produces:
  ```ts
  export function poolBands(r: VirtueReading, start: number): { word: string; action: string; deed: string };
  export function openHints(g: U4Game, v: number): string[]; // person and town, thing and place, owed gold
  export function statLines(g: U4Game, v: number): string[]; // the spec's "Stats" table, "n of N" where it has one
  ```

The words and cuts are the spec's "What the player sees":
- Untried, Begun, Growing, Strong, Full at fill 0, >0, ≥1/3, ≥2/3, 1.
- Fallen <0; Faltering < start; Steady; Upright ≥ start + 3/4 x (37 - start); Exemplary ≥ 37, checked first.

The hints:
- a wrong to put right: "Answer <name>, in <town>, truly";
- a vendor owed: "The reagent shop in <town>: <n>gp";
- debt: "Atone at the Shrine of <virtue>";
- an action virtue under full: one repeatable;
- a quest virtue: its open firsts, by person and town where one has them;
- never a late source.

In Story and Modern only: the card's `read` page gains the three pool lines and the stats lines, and the hint button
(the line's `hint`) lists `openHints`. Classic's card stays as today.

- [ ] **Step 1: Write the failing tests:**
  - A new Story character's Honor card reads "In word: Untried", "In action: Steady" (or Exemplary for a 3-pick),
    "In deed: Untried".
  - After the four Trinsic pledges, words read Growing.
  - The hint lists "Dupre, in Trinsic" while 10.1 is open.
  - An owed Paws vendor shows "The reagent shop in Paws: 10gp".
  - Valor's stats show "Victories: 3" after three wins.
  - Classic's card has none of these.
  - A Modern cheat adds Honesty debt 1 with nothing said; a Story cheat adds none.
- [ ] **Step 2: Run them to see them fail.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run the tests, then the suite.** Expected: green.
- [ ] **Step 5: Commit.** `feat(u4): the journal's karma - pool bands, stats and the hint button; the dev cheat's readout`

---

### Task 11: The report tool

**Files:**
- Create: `web/tools/u4/karma-report.ts` (run with `node --import ./tools/node-ts.mjs tools/u4/karma-report.ts
  <save.json>`, as `tools/u4-package-check.ts` is)
- Test: `web/tests/u4/karmaReport.test.ts`

**Interfaces:**
- Consumes: `parseU4`/`restoreU4` (`saves.ts`), `readVirtue`, `openHints`.
- Produces: `export function karmaReport(saveJson: string, data: U4Data): string` and a CLI that prints it. Per
  virtue, it prints:
  - Classic's number and the meter;
  - each pool's raw/offered/bar/fill/surplus;
  - the debt's entries;
  - open sources with amounts;
  - the counters.

  Then any flags: unknown source id, actions outside -33..37, a meter outside 1..99, or a townChest debt over 3 x
  `counts.townChests`.

- [ ] **Step 1: Write the failing tests.** A report of a fresh Story save names all eight virtues, flags nothing, and
  shows Honor at its start. A record with an unknown id `w:99.99` is flagged.
- [ ] **Step 2: Run them to see them fail.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run the tests, then the suite.** Expected: green.
- [ ] **Step 5: Commit.** `feat(u4): tools/u4/karma-report - a save's karma worked out in full`

---

### Task 12: The soft-lock tests

**Files:**
- Test: `web/tests/u4/karmaSoftLock.test.ts`

These tests have no new production code. A failure here is a bug in Tasks 2-9 to fix in the owning module.

- [ ] **Step 1: Write the tests, one for each of the spec's soft-lock rules (1-6):**
  - Words and deeds only rise: no engine call removes a `done` id.
  - Every Wrong lands in debt and `atone` can repay any debt to 0.
  - For each virtue, the sources not late and not bonus reach the word and deed bars, and the quest virtues' action
    bars.
  - **The guard.** With every word source of Humility forfeit except 5, finishing those 5 fills words.
  - Actions never under -33: 100 attacks.
  - No source id or repeatable has a move timer: `REPEATS` and the engine take no `moves`.
  - The TLK check (Task 2's) runs here too.
  - **A full playthrough simulation**: every non-late source done, every action virtue's earned at full. All eight
    read 99.
- [ ] **Step 2: Run.** Run `npx vitest run --mode u4 tests/u4/karmaSoftLock.test.ts`. Expected: PASS, or a failure
  that names the owning module, fixed there and re-run.
- [ ] **Step 3: Commit.** `test(u4): karma's soft-lock rules held by tests`

---

### Task 13: The pilot: Story and Modern runs to the end, Classic's regression

**Files:**
- Modify: `web/tools/pilot/u4/bot.js` and its README:
  - where it raises a virtue for a shrine in Story and Modern, it reads the new hints (or `readVirtue` through the dev
    hook) and does the open sources: the pledges, beggars, Hawkwind, shrines, vendors, and atonement for debt;
  - it keeps its Classic path.

  `bot.log.karmaLog` keeps recording `g.s.karma`.

This task is run and fix, not TDD.
- [ ] **Step 1: Start the dev server on a free port in 5290-5299** (`npx vite --port 5294 --strictPort`) and the
  pilot's `serve.mjs` on 5293 (README; it defaults to 5199, which must not be used, so pass its port option or set
  its env). Drive the browser with Playwright, as the README says.
- [ ] **Step 2: Classic regression.** Run `bot.newGame({rules: /^Classic/})` then `bot.fullRun()`. Expected: it
  reaches the ending as it did before this work (compare with the last Classic run's moves and fights in
  `screenshots/u4-pilot/`). Any difference must be explained by Task 1 alone (no bump-jimmy).
- [ ] **Step 3: Story.** Run `bot.newGame({rules: /^Story/})` then `bot.fullRun()`. Expected: all eight Eighths and the
  ending. Record each virtue's climb (`bot.virtueMoves`) and the karma log.
- [ ] **Step 4: Modern.** As step 3. Where the bot stalls, fix the bot's strategy if the hints offered a way, and the
  game if they didn't (a soft lock: a Task 12 test first, then the fix).
- [ ] **Step 5: Write the runs up.** Add `docs/u4-karma-pilot.md` with, per mode:
  - moves to each Eighth and to the end;
  - fights;
  - each virtue's sources by pool at its elevation (from the report tool on the saves);
  - any stall and its fix.
- [ ] **Step 6: Commit.** `Pilot: Story and Modern played to the end under the new karma; Classic's regression run`

---

### Task 14: Exploratory and regression testing, and the review

This task is run, fix and record.
- [ ] **Step 1: Full suites.** In `web/`, run `npm run format:check && npm run lint && npm run test:u4 && npm test`.
  Expected: all green.
- [ ] **Step 2: Explore in the browser** (Playwright, port 5294), Story then Modern then Classic:
  - **a new character**: the starts on the Virtues screen and the journal;
  - **talk**: a pledge (the blue tint), a boast (red, then a humble answer, cleared), a lie to 13.12 and the hint
    naming Sir Simon;
  - **a beggar**: talk, then give;
  - **a reagent shop**: "Short!", owed shown in the hint, "Amends" and "Square" on the dial, repaid;
  - **a fight**: Victory tinted;
  - **flight**: the Valor cost red, the humbled line once;
  - **a shrine with debt**: atoned;
  - **the skull aloft**: the mark;
  - **a mode switch** mid-game with an Eighth: kept;
  - **a locked door bumped**: nothing;
  - **the dev Karma cheat's readout** against the report tool on the same save.

  Screenshot each into `screenshots/karma/`.
- [ ] **Step 3: Fix what exploring finds.** Each fix gets a failing test first, then the suite.
- [ ] **Step 4: The whole-branch review.** Dispatch a fresh reviewer on the most capable model with the diff since
  `706b158`, this plan, the spec, and this plan's Review Focus. Fix Critical and Important findings test-first.
- [ ] **Step 5: Update the docs.** Mark `docs/u4-karma-actions.md`'s proposals table superseded by the spec, and add
  the feature to `docs/u4-features.md`.
- [ ] **Step 6: Commit and push.** Run `git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push
  origin fix/talk-case:main`, then pull in the main checkout.
