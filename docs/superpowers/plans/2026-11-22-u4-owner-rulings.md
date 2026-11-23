# The owner's rulings of 2026-11-22 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build three owner rulings: the opening story asks before it is skipped; the log and menus say Stats and Climb in every mode; the log wraps inside the frame.

**Architecture:** All three live in Ultima IV's own files. The skip question is a boxed `choose` (game/menu.ts) asked from `StoryScreen.read`, the page drawn again from what `StoryScreen` remembers. The words go through `plainName.ts`, which names Klimb and Ztats plainly whatever the input, and through a `plainWord` for the echoes read from AVATAR.EXE. The log's wrap is the MESSAGES window's right edge, which Ultima IV passes to `Text.setWindow` itself (play.ts layout, enhanced.ts drawEnhancedFrame): 0x26 in place of 0x27.

**Tech Stack:** TypeScript, Vitest, the FakePlatform test helpers, Playwright from disk for the screenshots.

**Spec:** the owner's three rulings as handed to this branch (recorded in `docs/fixing-1985.md`, "Owner's rulings (2026-11-22)").

## Global Constraints

- Ultima IV's files only: web/src/u4, web/tests/u4, docs, web/tools/sim, web/tools/pilot/u4. A shared change is reported, not made.
- Every prompt a menu, usable with a pad alone; tests driven by pad presses (arrows the d-pad, Z A, X B, Escape Start).
- No 1985 text or art shipped; every string literal in web/src/u4 ASCII.
- Keyboard letters unchanged: Classic input's Z and K still work.
- Commit messages end "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>".

## Review Focus

- Enhanced's story page set by fx.prose at its second step: No returns to that step, not the first (story.test.ts).
- A gate page (the moongate rising, page 4): No shows the risen gate, not the willow before it (story.test.ts).
- Start pressed again at the question (a second stray press): stays on No, the story kept (story.test.ts - Start is B in a menu).
- A 16-letter line ("**** Combat ****") in a 15-column log: wraps in two; the port says it in 14 (dungeonPlay.test.ts).
- A relayout (Pause menu, Retro to Enhanced and back) keeps the log's rows at the new width (play.ts relayout's keep, logLines/logFold tests).

---

### Task 1: The story's skip asks first

**Files:**
- Modify: `web/src/u4/game/storyScreen.ts` (StoryScreen: remember the page; `read` asks)
- Test: `web/tests/u4/story.test.ts`

**Interfaces:**
- Produces: `StoryScreen.read(back, leave)` unchanged in signature; with `leave`, B, Escape, Start and Select ask "Skip the story?" (boxed `choose`, Yes and No, No the bar) - Yes 'out', No or B the page drawn again as it was and read on.

- [ ] **Step 1: failing tests** in story.test.ts: `[Pad.A, K.Escape, Pad.A]` (Escape, then A on the No bar) reads on - three waits on page 1's words then page 2's; `[Pad.A, K.Escape, K.Up, Pad.A]` leaves (Yes); `[K.Escape, Pad.B, Pad.A]` B at the question back to page 0; `[K.Escape, Pad.Start ...]`, `Pad.Select` ask too; the menu's title and labels read through `g.menuShown`; Enhanced at step 1 comes back at step 1; the gate's page comes back with the risen gate.
- [ ] **Step 2:** run `npx vitest run tests/u4/story.test.ts`: fail.
- [ ] **Step 3:** StoryScreen keeps the page's text, the last picture shown (show), the prose step (proseNext/proseBack counted); `again()` draws the whole screen anew and steps the prose back to where it was; `read` asks through `choose`.
- [ ] **Step 4:** tests pass; commit.

### Task 2: Stats and Climb in every mode

**Files:**
- Modify: `web/src/u4/game/plainName.ts` (Klimb, Ztats plain whatever the input; `plainWord(text)` for an echo), `town.ts` klimb, `dungeon.ts` klimb, `ztats.ts` ztatsCommand
- Modify: `docs/u4-features.md` (A's menu: Climb, Stats)
- Test: `web/tests/u4/ztats.test.ts`, `doors.test.ts`, `dungeon.test.ts`, `balloon.test.ts`, `keyboardPad.test.ts`

**Interfaces:**
- Produces: `plainWord(text: string): string` - a leading "Klimb" or "Ztats" said as "Climb" or "Stats".

- [ ] **Step 1: failing tests**: Classic input's menus offer Climb and Stats; Classic's K says "Climb What?"/"Climb to second floor!"/"Climb altitude"; dungeon's "Climb up!"; Z says "Stats"/"Stats for: ..."; the menu title "Stats for".
- [ ] **Step 2:** run them: fail.
- [ ] **Step 3:** plainName, plainWord, the echoes.
- [ ] **Step 4:** tests pass, commit.

### Task 3: The log inside the frame

**Files:**
- Modify: `web/src/u4/game/play.ts` (layout: MESSAGES right 0x26; relayout's keep), `enhanced.ts` (MESSAGES right 0x26), `combat.ts` (the fight's heading fits 15)
- Test: `web/tests/u4/logLines.test.ts` (new describe), `logFold.test.ts`, `dungeonPlay.test.ts`

**Interfaces:**
- Produces: a `LOG_RIGHT = 0x26` in play.ts and enhanced.ts.

- [ ] **Step 1: failing test**: in Retro and Enhanced, a long line said in the log draws nothing in column 39 (FakePlatform rows) and wraps at 15.
- [ ] **Step 2:** fail.
- [ ] **Step 3:** the windows' right edge; the heading.
- [ ] **Step 4:** whole u4 suite; update the tests pinning 16 columns; commit.

### Task 4: Docs, checks, the screen, review

- [ ] fixing-1985.md "Owner's rulings (2026-11-22)"; the old "log's width" note pointed at it.
- [ ] lint, build, prettier, test, test:nodata, u4fuzz fights=2000.
- [ ] Playwright from disk: the skip question, a Stats echo, a Climb echo, a long line in Retro (PC EGA, an Apple look), the Enhanced log; copied to the main checkout's screenshots/rulings/.
- [ ] One opus review of the branch; fix Critical and Important.
