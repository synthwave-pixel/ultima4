# Ultima IV's pad extras from Ultima V Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Three more of Ultima V's features in Ultima IV - someone in the way steps aside at two Passes (Story and
Modern), Start or Select in a menu opens Pause over it (every mode), auto combat hears Pause between the foes' turns
(every mode) - and Ultima IV's boot screen shown as Ultima V's is.

**Architecture:** U4-only files. The step aside is townsfolk.ts's (`passAside`, `stepAside`, `moveTownsfolk`'s
`still`), called from play.ts's town turn, gated by the rules. The pause over a menu fills the shared `PlayHooks.pause`
seam (menu.ts menuKey already asks it) from U4Play, opening pause.ts's menu with `overMenu`, which greys what a command
part done must not meet. Auto combat's keys heard between turns: combat.ts `fight` calls autocombat.ts `heedKeys` after
every turn, the foes' half included, where auto combat plays every party turn. The boot screen: appStart.ts's
`bootScreen` called by u4/main.ts as web/src/main.ts calls it.

**Tech Stack:** TypeScript, vitest (Node, no DOM), the Gamepad API faked by `vi.stubGlobal` (web/tests/u4/pageHarness.ts).
Since ultima5#47's merge that harness wraps upstream's web/tests/pageHarness.ts, and padWiring.ts is gone (the
pad-features plan's last section).

**Spec:** the owner's brief (this session's task); Ultima V's ultima5 5f1dd61 (npc.ts passAside, stepAside), c9cfddd
(PlayHooks.pause), fa6b085 (autocombat.ts heedKeys); `docs/superpowers/plans/2026-11-22-u4-pad-features.md` (the
padWiring.ts approach, the harness).

## Global Constraints

- U4-only files: `web/src/u4/**`, `web/tests/u4/**`, `docs/fixing-1985.md`, `docs/u4-features.md`, this plan. No shared
  file edited (a needed seam described for upstream instead); nothing depends on ultima5 #47's getters.
- The step aside changes 1985's town rules: Story and Modern only; Classic stays 1985's (no random spent, no one moved).
- Pause over a menu and auto combat's keys between turns: every mode.
- Pad-only tests, driven through the real page hooks (pageHarness.ts) where a button is pressed.
- Never Ultima IV's text or art in the repo.
- Commits in the repo's prose style, ending `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; no push.
- Checks from web/: `npm run -s lint`, `npm run -s build`, `npx prettier --check src tests tools`, `npm test`,
  `npm run -s test:nodata`, `node --import ./tools/node-ts.mjs tools/sim/u4fuzz.ts fights=2000`.

## Review Focus

- A save, Party order or a cheat (which moves the party in place, Ultima IV's having no Relocate) reached from the Pause
  menu opened over any menu: never - pinned in Task 2 (all three greyed over a menu, open at the prompt).
- The menu under Pause after it closes: the same menu, its bar where it was, the command going on - pinned in Task 2.
- A Pass in Classic beside a wanderer: nothing moves, no random spent - pinned in Task 1.
- Someone posted (0), following (0x80), hostile (0xff), a horse, the bull, a ghost: never steps aside - Task 1's table.
- Allies with the Avatar standing: the keys left for the Avatar's own turn, not taken between turns - pinned in Task 3.

---

### Task 1: Someone in the way steps aside at two Passes (Story and Modern)

**Files:**
- Modify: `web/src/u4/game/townsfolk.ts`, `web/src/u4/game/town.ts` (TownState), `web/src/u4/game/play.ts` (the town
  turn; the Pass noted, B and Space and A's Pass line)
- Test: `web/tests/u4/stepAside.test.ts`

**Interfaces:**
- Produces: `TownState.passedBeside?: number[] | null` (the slots beside the party at the last Pass, a new town's none).
- Produces: `movesAside(n: Npcs, i: number): boolean` - a person's tile (0x20-0x2f, 0x50-0x5b: not a horse 0x14/0x15,
  the bull 0x5c, Lord British 0x5e, nor a creature 0x80 up) wandering (movement 1-0x7f).
- Produces: `besideParty(n: Npcs, party): number[]`; `stepAside(map, n, i, party, pick: (count: number) => number):
  boolean` - one step, among the four, to a square not beside the party (manhattan >= 2), in the place, nobody there
  (a chest 0x3c is nobody, as C_4E94), the party not there, `groundFor` its ground; none open, false.
- Produces: `passAside(town: TownState, n: Npcs, party, passed: boolean, pick): Set<number>` - Ultima V's rule exactly.
- Produces: `moveTownsfolk(map, n, party, rand, still: ReadonlySet<number> = new Set())` - those in `still` take no step.

- [ ] **Step 1: Failing tests** - a wanderer beside the party: one Pass, it stays; the second, it stands two squares
  off or more and took no other step; Classic: two Passes, nobody moved, `g.random` uncalled for it; something else
  between the Passes (a step) starts the count again; posted, following, hostile, horse, bull, ghost never move; none
  open (walled in), it stays; through U4Play.run with Pad.B twice in Britain in Modern.
- [ ] **Step 2: Run** `npx vitest run --mode u4 tests/u4/stepAside.test.ts` - FAIL.
- [ ] **Step 3: Implement**; play.ts: `passAside(town, this.npcs, this.p, passed && easedKarma(rules), ...)` before
  moveTownsfolk with its set; not Classic resets nothing it reads.
- [ ] **Step 4: Run** - PASS; `npm test` Ultima IV's town and play tests. **Step 5: Commit.**

### Task 2: Start or Select in a menu opens Pause over it (every mode)

**Files:**
- Modify: `web/src/u4/game/pause.ts` (`pauseMenu(g, view, { overMenu })`), `web/src/u4/game/play.ts` (g.play.pause)
- Test: `web/tests/u4/pauseOverMenu.test.ts`; `web/tests/u4/pageHarness.ts` (PAD's Start 9, Select 8)

**Interfaces:**
- Produces: `pauseMenu(g: U4Game, view: PauseView, at: { overMenu?: boolean } = {})`: over a menu, Save game, Save and
  quit, Party order and Cheats greyed (`rest`), the note "Not in the middle of a command: finish it, then pause."
  (Ultima V's words; a fight's and the Codex chamber's own notes first).
- Produces: U4Play's `g.play.pause` = the Pause menu over the menu: the menus' watchers (`choiceWatch`, `choiceKey`,
  `choiceSeen`) put aside while it is up and given back; its redraw the view, the panel and a townsman's box
  (speech.redrawBox). The Codex's chamber keeps its own (codex.ts).

- [ ] **Step 1: Failing tests** - the pad's Start through the page into A's menu at Britannia's prompt, the bar moved
  down two: "Paused" up, Save game, Party order and Cheats greyed with the note; B: "Commands" again, its bar where it
  was, a line then chosen does its command; the same from a fight's menu (Save "Not in a fight."); Select too; the
  prompt's own Start: Save open (where 1985 saves).
- [ ] **Step 2: Run** - FAIL. **Step 3: Implement.** **Step 4: Run** - PASS; pause, codex, cheats tests. **Step 5: Commit.**

### Task 3: Auto combat hears Pause between the foes' turns (every mode)

**Files:** Modify `web/src/u4/game/autocombat.ts` (`heedKeys`), `web/src/u4/game/combat.ts` (`fight`: after each turn,
the foes' half too); Test `web/tests/u4/autocombat.test.ts`.

**Interfaces:**
- Produces: `heedKeys(g: U4Game, view: CombatView): Promise<void>` - where auto combat plays every party turn (All; or
  Allies with the Avatar dead, asleep or off the field), the keys read now (autocombat.ts `turnedOff`): Pause opened
  (view.pause), B twice off; else nothing read.

- [ ] **Step 1: Failing test** - All, many foes: Start pressed (via the page) while the foes move - the Pause menu up
  before the next member's turn (the foes' half ended, no member's turn begun); Allies with the Avatar standing: the
  key waits (read at the Avatar's turn); B twice either side of the foes' half: off.
- [ ] **Step 2: Run** - FAIL. **Step 3: Implement.** **Step 4: Run** - PASS. **Step 5: Commit.**

### Task 4: The boot screen, docs, checks, review

- [ ] u4/main.ts: `const boot = bootScreen(canvas)` after the Loading notice; `await (await boot)()` before the Screen is
  made (web/src/main.ts's order); its header's "no boot screen" gone. A source test that u4/main.ts does so.
- [ ] `docs/fixing-1985.md` Input: three rows; `docs/u4-features.md`: the rules table's row (Story, Modern; Classic
  1985's) and the Pause line.
- [ ] All checks green (counts recorded); a fresh opus whole-branch review; Critical/Important fixed by TDD; commit.
