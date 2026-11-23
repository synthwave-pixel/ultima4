# The Modern full run's findings Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Act on the four findings of the bot's full Modern run: fix what is the port's, and record what is 1985's.

**Architecture:** The one port defect is in Ultima IV's own fight loop (`web/src/u4/game/combat.ts` fight,
`web/src/u4/game/autocombat.ts` heedKeys): while every member on the field sleeps, no command is asked, so no key is
read and the Pause menu cannot be had. The fix heeds the Pause keys between turns while no member on the field can
act, in every auto combat setting and every rules mode, and holds such a round as a command waited on (Auto Pause).
The other three findings are 1985's rules or the bot's pathing: recorded in `docs/fixing-1985.md`, no rule changed.

**Tech Stack:** TypeScript, Vitest (`web/tests/u4`), Playwright from disk for the browser check.

**Spec:** the task brief (four findings of the Modern full run, 2026-11-22), with the evidence gathered before this
plan:

- Sleep (U4_AI.C C_9CBC 405-424, U4_COMBA.C COM_main 66-150, C_5D14 157-175): 1985 asks no key while no member is
  conscious (`u_kbhit` only inside the conscious member's turn) and has no delay between such rounds; a sleeper wakes
  one time in eight after their slot, and the foes' half may sleep them again before their turn. The port matches.
  Measured by the port's own fight code (200 trials, nine Reapers and a Gazer): three asleep on the field, the first
  member's turn after 6.7 rounds on average (median 5, 95th percentile 19); the port's round ~3.5 s, 1985's speaker
  waits ~4.5 s; in the browser, 12 rounds in 49 s. It cannot last forever (each round each sleeper has at least
  1/8 x (29/32)^9 = 5% of a turn).
- The dead Avatar (U4_END.C C_31F4 163-249, U4_USE.C 135, U4_UTIL.C C_10FD 389-401, U4_LB.C 245, U4_SHOPS.C 72):
  1985 plays on while any member lives and never asks after the Avatar at the Codex: faithful.
- Lord British (LCB_2.ULT): his throne room's one door (19,13) between two guards who stand; three wanderers can stand
  in it. Simulated with townsfolk.ts, the way is shut ~11% of turns, in runs up to ~60 turns; the bot's talkTo gives
  up at the first shut turn after its 30th. The bot's.
- Skara Brae's reagents (SKARA.ULT, D_2CD4 row 4): the seller (slot 29) wanders a five-square booth behind its
  counter; across any of the five squares it comes in about 4 turns on average. The bot's.

## Global Constraints

- Shared code (anything outside web/src/u4, web/tests/u4, docs, web/tools/sim, web/tools/pilot/u4) is not edited.
- Controller-first: tests drive the fight by pad presses (Pad.Start, Pad.Select, K.Escape, LOST_FOCUS).
- Every string literal in web/src/u4 is ASCII; no Ultima IV text or art shipped.
- Classic keeps 1985's rules; no rule of 1985's is changed here (the fix is UI only, every mode).
- Each fix and each ruling recorded in docs/fixing-1985.md, section "The Modern full run (2026-11-22)".
- Commits end with "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>".

## Review Focus

- Classic input with letters: Escape is 1985's pass in a fight, so it must not open Pause there; Start and Select do
  (pause.ts opensPause(g, key, true)).
- Auto combat All already heeds Pause between turns: the new path must not open the menu twice for one press.
- A member who wakes mid-round: from then on the round is a normal one; keys pressed while all slept must not be taken
  as that member's command (dropped, as heedKeys drops them in auto combat).
- awaitingCommand must be false again once the sleeping round ends, or a later prompt reads Auto Pause wrongly.
- A fight won or lost in the sleeping round (the last foe burnt on a field): no Pause opened on an ended field.

---

### Task 1: Pause while every member on the field sleeps

**Files:**
- Modify: `web/src/u4/game/autocombat.ts` (heedKeys), `web/src/u4/game/combat.ts` (fight; a new `noneCanAct`)
- Test: `web/tests/u4/sleepPause.test.ts`

**Interfaces:**
- Produces: `export function noneCanAct(g: U4Game, b: Battle): boolean` in combat.ts - true when no member on the field
  is conscious (G or P).

- [ ] **Step 1: Write the failing tests** (`field()` from fightHelpers.ts; members asleep; a `theirTurn` running
  `foesTurn` that clears the foes after the third round so the fight ends `won`; `g.random = () => 100` so no one wakes)
  - `opens the Pause menu while every member on the field sleeps` - for each of Pad.Start, Pad.Select, K.Escape,
    LOST_FOCUS with auto combat Off: `view.pause` counted; expect 1.
  - `with Allies and the Avatar standing too` - autoCombat 'allies': expect 1.
  - `not by Escape with Classic input` - input 'classic', K.Escape: expect 0.
  - `waits as on a command through a round no one can act in` - `p.sleep` records `g.awaitingCommand`: all true; and
    `g.awaitingCommand` false after the fight.
  - `one press opens it once with Auto combat All` - autoCombat 'all', Pad.Start: expect 1.
- [ ] **Step 2: Run** `npx vitest run tests/u4/sleepPause.test.ts` - expect the Off, Allies and awaitingCommand tests
  to FAIL (opened 0; awaitingCommand false).
- [ ] **Step 3: Implement** `noneCanAct`; in heedKeys, before the auto combat checks, when `noneCanAct(g, b)` and auto
  combat would not itself heed (Off, or Allies with the Avatar standing or held): read the keys, and at the first that
  `opensPause(g, key, true)` drop the rest and `await view.pause?.()`; other keys dropped. In fight, a round in which no
  member acted runs its foes' half, heed and ROUND_PAUSE with `g.awaitingCommand = true`, set false in a `finally`.
- [ ] **Step 4: Run** the new test file, then `npx vitest run tests/u4/autocombat.test.ts tests/u4/combat.test.ts
  tests/u4/foes.test.ts tests/u4/autoKeysBetween.test.ts` - all PASS.
- [ ] **Step 5: Commit** "Ultima IV's fight: Pause while every member on the field sleeps".

### Task 2: Record the findings

**Files:**
- Modify: `docs/fixing-1985.md` (new section "The Modern full run (2026-11-22)" at the end)

- [ ] **Step 1:** One bullet per finding: the fix (Task 1) with its test file; the sleep rules, the dead Avatar, Lord
  British's door and Skara Brae's seller ruled 1985's or the bot's, each with its 1985 source line and the numbers
  above; the design options for the sleep lock and the dead Avatar, and the recommendation.
- [ ] **Step 2: Commit** "fixing-1985: the Modern full run's findings".

### Task 3: Checks, browser, review

- [ ] **Step 1:** From web/: lint, build, prettier --check, npm test, test:nodata, u4fuzz fights=2000 - all pass,
  output kept in the scratchpad's m1fix folder.
- [ ] **Step 2:** In the browser (dev server 5395): save-m1-e-level-5, the room at (6,6) entered, five members off
  the field and three asleep; Escape (controller input) opens the Pause menu within a round; screenshot to
  screenshots/m1fix/ in the main checkout.
- [ ] **Step 3:** One fresh review of the branch (superpowers:requesting-code-review); fix Critical and Important.
