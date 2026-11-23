# Ultima IV exploratory-test fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix the Ultima IV-side bugs an exploratory tester found playing by pad, each with a test that failed first.

**Architecture:** Each fix is local to Ultima IV's own modules (`web/src/u4`); shared code (`web/src/game`, `web/src/ui`) is not
touched - what needs it is written up for upstream. Tests drive by pad or keys through `U4Play`, `fight` or the page's
hooks, as `web/tests/u4` does.

**Tech Stack:** TypeScript, vitest (Node), the game's own files in `gamedata/ultima4`.

**Spec:** the tester's report as relayed in the session's brief (twelve items); this plan's rulings below.

## Global Constraints

- Edit only `web/src/u4`, `web/tests/u4`, `docs`, `web/tools/sim`, `web/tools/pilot/u4`.
- Bugs fixed in every rule mode (Classic, Story, Modern); Classic otherwise keeps 1985's rules.
- Controller-first; tests by pad/keys. No Ultima IV text or art in tests beyond what existing tests read from game data.
- A `docs/fixing-1985.md` line for each fix where its sections call for one.
- Checks from `web/`: `npm run -s lint`, `npm run -s build`, `npx prettier --check src tests tools`, `npm test`,
  `npm run -s test:nodata`, `node --import ./tools/node-ts.mjs tools/sim/u4fuzz.ts fights=2000`.

## Rulings (from code read and a browser look, before any task)

- **1 (curly quotes):** U+2019 reaches the printer from `journalHints.ts` and `cheats.ts`; the text layer draws
  `charCodeAt(0)` masked to a byte, so U+2019 is 0x19. All Ultima IV string literals go ASCII; a guard test scans every
  `web/src/u4` source's string and template literals (TypeScript's scanner, comments skipped) for non-ASCII.
- **2 (Start over Stats):** `showZtats` reads keys by `promptKey`, which never asks `g.play.pause`. Start/Select there
  open the Pause menu over it (U4Play.pauseOverMenu), the page drawn again after.
- **3 (auto combat in a room):** a room's fight does not end when its foes are gone (the party walks out:
  `combat.ts ended`), so auto combat passed thirty turns, then handed back - "Pass (x31)". With no foe left it hands the
  turn back at once (this fight only, the setting kept). Mimics and reapers never move (`foes.ts`): with only such foes
  left and no member able to strike or reach one, it hands back at once as a fight going nowhere does.
- **4 (Board beside a ship):** 1985's CMD_Board reads `tile_cur`, the party's own square; the code is right, the doc
  (`docs/u4-features.md`) is fixed to say "Board on a ship, horse or balloon".
- **5 (log):** from the menus, not the fold: Talk, Open and Jimmy chosen on A's menu printed nothing of their own, so
  the first line after the prompt was an answer ("Health", "Yes", "Opened!"); Enter saved ("(saved)") before it said
  where; the Pause menu's Save game printed "(saved)" after a standing prompt; the dungeon's Virtues and Journal named
  nothing, leaving a bare prompt; a standing prompt carried between Britannia and a dungeon (a cheat's Go to, Exit
  dungeon) drew a second prompt beside it ("▶ ▶"); a fight's member line was said again after a menu backed out of.
- **6 (log past the border):** not a slip of Ultima IV's text: 1985 wraps at column 40 (U4_UTIL.C:157), sixteen
  columns to the screen's edge, and START.EGA has no border right of the log (only beside the party panel). Left for
  the owner (narrowing the log is a layout decision for both interfaces).
- **7 (Retro Stats strip):** `ztatsRetro.ts border` lays START's strip in 1985's own light blue and light grey, which a
  look with its own frame colours (`recolouredIn`) shows as a foreign strip; in such a look it is laid in the EGA's
  blue and white, which the flat frame recolours as it does START.
- **8 (Virtues columns):** "Spirituality" (12) and "Steadfast" (9) need 22 columns, the view's whole width: each band
  goes on the line under its virtue, indented.
- **9 (talk bar):** the talk menus open with the bar at the top each time: the bar is kept where the last answer was
  chosen, for townsfolk and Lord British; Lord British's Help and Health dim once asked, as townsfolk's topics do.
- **10 (gypsy's cards):** Enhanced's `chooseCard` reads keys waiting from before (no breakHolds, no flush), and both
  answers take a press made in the moment the dilemma appears; presses made before it is shown, or within
  `CARD_SETTLE_MS` after (a held key's first repeat, 400 ms), are let go.
- **11, 12, name picker:** shared code (the dungeon map's corner, `characterQuestions.ts`, the title's menus) - written
  up for upstream.

## Review Focus

- A Pause opened over Ztats in a fight: saving greyed, the page redrawn after.
- Auto combat (Allies) with an empty room: the Avatar's turn the player's, the others' handed back too.
- The log in Enhanced, where the dungeon's small map covers the log's top rows.
- A standing prompt after a cheat that leaves a dungeon to Britannia (no prompt lost).
- The gypsy's cards on a platform with no clock (tests, Node): no guard, as before.

---

### Task 1: ASCII in printed strings
**Files:** Modify `web/src/u4/game/{journalHints,cheats,virtue}.ts`, `web/src/u4/audio/soundMap.ts`,
`web/src/u4/data/{patches,titleExe}.ts`; Test `web/tests/u4/asciiText.test.ts`.
- [ ] Test `every string Ultima IV's code prints is ASCII`: TypeScript scanner over `src/u4/**/*.ts`, string and template
  tokens, no char > 0x7e. Watch it fail (names the files).
- [ ] Replace ’ “ ” – — … with ASCII. Pass. Commit.

### Task 2: Start over Stats
**Files:** `web/src/u4/game/ztats.ts`; Test `web/tests/u4/pauseOverMenu.test.ts` (`Start on the Stats pages`).
- [ ] Test: A, Stats, a member; on the page Start -> `Paused` menu shown, saving greyed; B -> the page again; B -> prompt.
- [ ] `showZtats`: Start/Select with `g.inPlay && !g.paused && g.play.pause` -> `await g.play.pause()`, loop redraws.

### Task 3: Auto combat hands back in a room
**Files:** `web/src/u4/game/autocombat.ts`; Test `web/tests/u4/autocombat.test.ts`.
- [ ] Tests: Despise's room 0, foes gone -> `autoKeys` returns `[]` at once, setting kept; only mimics left behind walls
  no member can reach -> `[]` and 'Auto combat off' at once.
- [ ] `autoKeys`: no foe left -> held for this fight (`Watch.done`), said once; immobile-only and unreachable -> handBack.

### Task 4: Board's doc
- [ ] `docs/u4-features.md`: "Board on a ship, horse or balloon".

### Task 5: The log's command lines
**Files:** `play.ts`, `dungeonPlay.ts`, `combat.ts`, `pause.ts`, `town.ts`, `enhanced.ts`; Test `web/tests/u4/logLines.test.ts`.
- [ ] Tests, each by keys: Talk from A's menu echoes `Talk Dir: <way>`; Open from A's menu `Open: <way>`; Enter says the
  place before `(saved)`; Pause Save game prints `Save game` then `(saved)`; dungeon Virtues/Journal named; a cheat's
  Go to into a dungeon leaves one prompt; a fight's member line said once across a menu backed out of.
- [ ] Implement; `town.enter(g, say, before?)` calls `before` after saying, before the party moves.

### Task 6: Retro Stats border in the look's colours
**Files:** `ztatsRetro.ts`; Test `ztats.test.ts` (`in a look with its own frame colours`).
- [ ] PC CGA: border fill pen `Colour.blue`, line `Colour.brightWhite`; PC EGA unchanged.

### Task 7: Virtues layout
**Files:** `virtue.ts`; Test `virtue.test.ts` (update the screen test: band on the next row, nothing in columns 22).

### Task 8: Talk menus keep the bar
**Files:** `talk.ts`, `lordBritish.ts`; Test `talkpad.test.ts`.
- [ ] Second ask opens at the line answered; LB's Help dims once asked.

### Task 9: The gypsy's cards take a fresh press
**Files:** `gypsyCards.ts`; Test `gypsyCards.test.ts`.
- [ ] A key queued before and one pressed within 400 ms of the dilemma are let go; one after answers.

### Task 10: fixing-1985 rows, checks, review
- [ ] Rows under the relevant sections; full checks; opus review; fix Critical/Important.
