# Ultima IV's pad features from Ultima V Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ultima V's controller features that its shared page gates on Ultima V's own prompt names (d-pad pairs on the
world map, B held passing, a ship's two ways held) reach Ultima IV - upstream as game-defined getters on GameCore, and
in Ultima IV now, by U4-only files that collapse onto those getters once the upstream PR merges.

**Architecture:** Upstream (synthwave-pixel/ultima5, branch `game-prompt-seams`): GameCore gains `pairsWays`,
`passRepeats` and `sailsInTwos` (false in the core); Ultima V's Game answers them from its prompt names, as pageHooks.ts
asked them; pageHooks.ts asks the getters. InTwos takes a key's way (`asPad` in Controller input), so W/A/S/D held are
ways before the rule runs. Ultima IV (this repo): U4Game gets the same getters by Ultima IV's own places; a new
`u4/ui/padWiring.ts` (called by main.ts after installPageHooks) answers the page's Ultima V prompt names from them until
the merge, and sets the ship's InTwos (W/A/S/D read as ways). Auto combat's B twice is timed by the press.

**Tech Stack:** TypeScript, vitest (Node, no DOM), the Gamepad API faked by `vi.stubGlobal`.

**Spec:** the owner's brief (this session's task): A survey, B upstream seams + #4, C Ultima IV's features 1 and 2 and
others reasonable, every mode, pad-only tests, docs/fixing-1985.md.

## Global Constraints

- Ultima V's values unchanged by the upstream PR; no Ultima IV names in ultima5.
- Step C touches U4-only files: `web/src/u4/**`, `web/tests/u4/**`, `docs/fixing-1985.md`, this plan; new U4-only files.
- Not touched (another builder): README, `docs/u4-*.md`, `desktop/build` art, `promo/`, metainfo text.
- Never Ultima IV's text or art in the repo; no 1985 rule changed in Classic (anything that would: listed for the owner).
- Commit messages in the repo's prose style, ending `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Checks from web/: `npm run -s lint`, `npm run -s build`, `npx prettier --check src tests tools`, `npm test`,
  `npm run -s test:nodata`, and in ultima4 `node --import ./tools/node-ts.mjs tools/sim/u4fuzz.ts fights=2000`.

## Review Focus

- B held repeating where one B does not pass (a menu up, a direction asked, a fight, the Codex's chamber): exactly one
  B goes - pinned by the harness tests' menu and fight cases.
- A pair begun in a town or below ground (the dungeon's left/right are turns): one way only - pinned in Task 4.
- W/A/S/D in Classic input are 1985's letters (W is Wear, A Attack, D Descend): never read as ways - pinned in Task 2
  and Task 4 (Classic input: the letter comes through unchanged).
- The bridge's accessors written by shared code (a write is ignored, the getters the answer): U4 runs no code that
  writes them (getCommandKey and run.ts are Ultima V's alone) - checked by the review's trace of main.ts's imports.
- Two Bs read in one go after a long foes' half, pressed far apart: not "twice" - pinned in Task 5.

---

## Upstream (ultima5 worktree `/Users/will/src/synthwave-pixel/ultima5/.claude/worktrees/game-prompt-seams`)

### Task 1: The page asks the game: GameCore.pairsWays, passRepeats, sailsInTwos

**Files:**
- Modify: `web/src/game/gameCore.ts` (beside `aboardShip`), `web/src/game/game.ts` (beside `aboardShip`),
  `web/src/ui/pageHooks.ts` (the GamepadInput's two predicates and the InTwos')
- Create: `web/tests/pageHarness.ts` (installPageHooks run in Node: a do-anything DOM, a fake pad, the pushes kept)
- Test: `web/tests/gameSeams.test.ts`

**Interfaces:**
- Produces: `GameCore.pairsWays: boolean`, `GameCore.passRepeats: boolean`, `GameCore.sailsInTwos: boolean` (getters,
  false); Game overrides: `inPlay && lastCommandPrompt === 'outdoors'`; `inPlay && awaitingCommand && commandPrompt
  !== '' && commandPrompt !== 'combat'`; `inPlay && lastCommandPrompt === 'outdoors' && aboardShip`.
- Produces: `pageHarness(g: GameCore): { frame(ms: number, down: number[]): void; pushed: {code, held}[]; screen }`.

- [ ] **Step 1: Write the failing tests** - Game's three getters by prompt (outdoors/town/dungeon/combat/''; inPlay
  false; a ship); a GameCore subclass whose getters are true gets the d-pad's pair (Up, Right in turn) and B held again
  through installPageHooks, and the core's own (false) gets one way and one B.
- [ ] **Step 2: Run** `npx vitest run tests/gameSeams.test.ts` - FAIL (no such getters; the page asks the names).
- [ ] **Step 3: Implement** the getters and pageHooks's `() => g.pairsWays`, `() => g.passRepeats`, `() => g.sailsInTwos`.
- [ ] **Step 4: Run** the test, `tests/gamepad.test.ts`, `tests/inTwos.test.ts` - PASS.
- [ ] **Step 5: Commit.**

### Task 2: W/A/S/D held are ways before the two-at-a-time rule

**Files:**
- Modify: `web/src/ui/inTwos.ts` (constructor's third parameter), `web/src/ui/pageHooks.ts` (passes `(k) => asPad(g, k)`)
- Test: `web/tests/inTwos.test.ts`, `docs/features.md` (the ship's line)

**Interfaces:**
- Produces: `new InTwos(on, pace, way: (k: number) => number = (k) => k)`; `take` tracks `way(k)`, returns `k` itself
  unless it put another way in its place (then that way's K code).

- [ ] **Step 1: Failing test** - W and D through `asPad` in Controller input on a ship: `[K.Up, K.Up, K.Right,
  K.Right, ...]` in place of `W, D, W, D`; Classic input (asPad gives the letter): the letters as typed; the default way
  (none given) as before.
- [ ] **Step 2: Run** - FAIL. **Step 3: Implement.** **Step 4: Run** - PASS. **Step 5: Commit.**

### Task 3: Upstream checks, review, PR

- [ ] Full checks in ultima5's web/ (lint, build, prettier, `npm test`, `test:nodata`); a fresh opus review of the
  branch; Critical/Important fixed by TDD; push (`git -c credential.helper= -c 'credential.helper=!gh auth
  git-credential' push -u origin game-prompt-seams`); `gh pr create` to main, body ending with the Claude Code line.

## Ultima IV (this worktree)

### Task 4: U4Game's getters, and the page's questions answered by them (padWiring.ts)

**Files:**
- Modify: `web/src/u4/game/game.ts` (beside `sailsInTwos`), `web/src/u4/main.ts` (the InTwos block becomes `wirePad`)
- Create: `web/src/u4/ui/padWiring.ts`, `web/tests/u4/pageHarness.ts` (Task 1's harness, Ultima IV's copy)
- Test: `web/tests/u4/padFeatures.test.ts`, `web/tests/u4/inTwos.test.ts` (its keys through `wirePad`'s InTwos)

**Interfaces:**
- Produces: `U4Game.pairsWays` = `inPlay && outdoors && battle === null`; `U4Game.passRepeats` = `inPlay &&
  awaitingCommand && battle === null` (the three prompts that set awaitingCommand - Britannia's and a place's
  (play.ts), below ground (dungeonPlay.ts) - each pass on one B, as 1985's KBD_SPACE w_Pass: U4_MAIN.C, U4_DNG.C).
- Produces: `wirePad(g: U4Game, screen: { inTwos: InTwos | null; holds: { pace: number } }): void` - the instance's
  `lastCommandPrompt` read as `'outdoors'` while `pairsWays`, `commandPrompt` as the place's prompt
  (`'outdoors' | 'town' | 'dungeon'`) while `passRepeats`, else `''`; and `screen.inTwos` = an InTwos on
  `g.sailsInTwos` whose keys are read by `padKey(g, k)` first (W/A/S/D in Controller input).

- [ ] **Step 1: Failing tests** - the getters' table (Britannia, a town, a dungeon, a fight, the title, a menu up);
  one B passes at Britannia's, a town's and a dungeon's prompt ("Pass" said, the turn spent); through installPageHooks
  + wirePad with a fake pad: Up and Right held in Britannia go in turn, one way in a town, below ground and in a
  fight; B held passes again at each of the three prompts, once in a fight and once with a menu up; the ship sails in
  twos by `wirePad`'s InTwos (arrows, and W/D in Controller input; W/D letters untouched in Classic input).
- [ ] **Step 2: Run** `npx vitest run --mode u4 tests/u4/padFeatures.test.ts tests/u4/inTwos.test.ts` - FAIL.
- [ ] **Step 3: Implement** the getters, padWiring.ts, main.ts's call.
- [ ] **Step 4: Run** - PASS; then `npm test` for Ultima IV's whole suite.
- [ ] **Step 5: Commit.**

### Task 5: Auto combat's B twice timed by the press (Ultima V's fa6b085)

**Files:** Modify `web/src/u4/game/autocombat.ts` (`turnedOff`: `g.p.pressedAt?.() ?? g.p.now?.() ?? 0`);
Test `web/tests/u4/autocombat.test.ts`.

- [ ] **Step 1: Failing test** - two Bs pressed 100 ms apart, read 2 s apart (a foes' half between): off; two Bs
  pressed 1 s apart and read together: not off, the turn played.
- [ ] **Step 2: Run** - FAIL. **Step 3: Implement.** **Step 4: Run** - PASS. **Step 5: Commit.**

### Task 6: docs, checks, review

- [ ] `docs/fixing-1985.md` Input: the d-pad's pairs, B held, the ship's rule now by padWiring.ts with W/A/S/D, the
  B twice's timing; the seam's collapse at the merge (`override` on the three getters; padWiring's bridge and InTwos
  removed, main.ts's call with them).
- [ ] All checks green (counts recorded); fresh opus whole-branch review; Critical/Important fixed by TDD; commit.

## After the merge (ultima5#47 in Ultima IV's main)

The stopgap is collapsed: `web/src/u4/ui/padWiring.ts` and u4/main.ts's `wirePad` call are gone, the shared page's
hooks asking U4Game's three `override` getters themselves, W, A, S and D read as ways by the page's own InTwos
(game/input.ts asPad, which keyboardPad.ts padKey is in Controller input). Nothing shims the instance's
`lastCommandPrompt` or `commandPrompt` now: no shared code Ultima IV runs reads them. `web/tests/u4/pageHarness.ts` is
a thin wrapper over upstream's `web/tests/pageHarness.ts` (Start, Select and `press`, which upstream's lacks), and
padFeatures, inTwos, pauseOverMenu and autoKeysBetween run through the page's hooks alone.
