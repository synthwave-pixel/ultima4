# Room remains and ship help — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the dungeon rooms' remains (tile 0x38) ground in every rule set, draw them as Ultima V's bones in Remastered, and port Ultima III's ship help to Story and Modern.

**Architecture:** A `standable(b, t)` helper in `battle.ts` answers "may one stand here in this fight" (walkable, or a room's remains) and replaces bare `walkable(t)` at the fight call sites. Art: one constant and the bake. Ship help: a new `web/src/u4/game/shipHelp.ts`, called from `wanderers.ts spawn`.

**Tech Stack:** TypeScript, Vitest (`npm run test:u4`), ESLint, Prettier; from `web/`.

**Spec:** `docs/superpowers/specs/2026-12-19-u4-remains-ship-help-design.md`

## Global Constraints

- Remains: tile 0x38, only on a dungeon room's field (`Battle.room !== null`); every rule set. Town beds and the inn map's bed unchanged.
- Bones art: Ultima V TILES.16 0xCF; Retro looks unchanged.
- Ship help: Story and Modern only; Classic draws no extra random numbers. `PIRATE_REACH` 16, `PIRATE_WAIT` 150, placement 7-12 water-moves, more than 5 squares from the party, inside the window; beginner gate: Avatar `maxHp >= 300`.
- Never quote Ultima IV text. Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. No push.

## Review Focus

1. A room whose remains sit beside a ladder or door square: the party can still leave (walkable only adds squares) — pinned by the reach test in Task 1.
2. A pirate sent into slots 0-3 while 1985's spawn fills the same turn: no slot written twice — Task 3.
3. A party aboard a ship, or in the balloon, on the coast: no pirate — Task 3.
4. Classic's random sequence unchanged by ship help (an existing Classic spawn test still passes) — Task 3.
5. Remastered sheet missing 0xCF after the code change but before the bake: `remastered.test.ts` names it — Task 2.

---

### Task 1: Remains are ground in a room's fight

**Files:** Modify `web/src/u4/game/battle.ts` (add `standable`), `combat.ts:144,466,494`, `foes.ts:120-124`, `autocombat.ts:162,198`, `magic.ts:363,464`, `dungeonReach.ts:44,55`. Test: `web/tests/u4/remains.test.ts` (create).

**Interfaces:** Produces `export const REMAINS = 0x38` and `export function standable(b: Battle, t: number): boolean` (walkable(t), or `b.room !== null && t === REMAINS`).

- [ ] Step 1: Tests: in a Covetous room 0 fight, a member steps onto a remains square (moves, no "Blocked!"); a walking foe's `foeStep` onto one returns true; `unstruck(0x38)` is false; on the inn map (`b.room === null`) a step onto its bed is blocked; the same in Classic; `dungeonReach` of Covetous room 0 includes the four remains squares.
- [ ] Step 2: Run, see them fail. `cd web && npx vitest run --mode u4 tests/u4/remains.test.ts`
- [ ] Step 3: Add `standable`; use it at the call sites listed (those reading `b.field`); `unstruck` excludes 0x38; `dungeonReach` counts 0x38 open.
- [ ] Step 4: Run the new tests and the fight tests (combat, autocombat, foes, magic, rooms, dungeonReach). Expected: pass.
- [ ] Step 5: Commit.

### Task 2: Remastered draws the room remains as bones

**Files:** `web/src/u4/ui/remastered.ts:53-60`, `web/src/u4/game/viewArt.ts:15-17,150-165`, `web/src/u4/ui/artMap.ts:102` (note), `web/public/graphics/u4-u5-tiles.png` (bake). Test: `web/tests/u4/sleeperArt.test.ts`.

**Interfaces:** Produces `export const BONES_ART = 0xcf` (remastered.ts, re-exported from viewArt.ts).

- [ ] Step 1: Change `sleeperArt.test.ts` to expect the room sleeper drawn as `BONES_ART` (0xCF).
- [ ] Step 2: Run, see it fail.
- [ ] Step 3: `BONES_ART` into `DRAWN_BY_NUMBER` (CORPSE_ART out if unused), `sceneTiles` below ground uses it; `npm run u4bake`.
- [ ] Step 4: Run `sleeperArt`, `remastered`, `u4bake`, `artMap` tests. Expected: pass.
- [ ] Step 5: Commit (with the baked PNG).

### Task 3: Ship help

**Files:** Create `web/src/u4/game/shipHelp.ts`; modify `web/src/u4/game/wanderers.ts spawn` and `game.ts` (`pirateWait: number`). Test: `web/tests/u4/shipHelp.test.ts` (create).

**Interfaces:** Produces `PIRATE_REACH = 16`, `PIRATE_WAIT = 150`, `onCoast(g): boolean`, `pirateDue(g): boolean` (counts the wait down once a turn), `sendPirate(g, w: Window): boolean`, `shipHelp(g, w): void` (due → send → wait reset).

- [ ] Step 1: Tests (Modern unless said): on a coast square with open sea, Avatar 300 HP, no ship near: a pirate in slots 0-3, out of view (>5 each way seen), in the window, on water; none with a parked ship within 16, with a pirate within 16, inland, aboard ship, Avatar 200 HP, within 150 turns of the last, under Classic; four slots full: the farthest non-pirate replaced.
- [ ] Step 2: Run, see them fail.
- [ ] Step 3: Implement; call `shipHelp(g, w)` at the top of `spawn` after its town/location check, before the one-in-sixteen roll, only under Story/Modern.
- [ ] Step 4: Run the new tests and `wanderers`/spawn tests. Expected: pass.
- [ ] Step 5: Commit.

### Task 4: Docs and the whole check

- [ ] `docs/u4-features.md` rules table (remains, ship help rows), `docs/u4-classic.md`, `docs/fixing-1985.md`, `docs/u4-modern.md` (ship help); the triage doc's F12 and F36 marked fixed.
- [ ] `npm run build`, `test:nodata`, `test:u4`, `lint`, `format:check`. Expected: all pass. Commit.
