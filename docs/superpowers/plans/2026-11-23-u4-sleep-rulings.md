# Sleep in a fight (the owner's ruling) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** In Story and Modern, a member who wakes in a fight keeps their next turn (no foe can sleep them before it),
and a damaging blow from a foe wakes a sleeper; Classic stays 1985's.

**Architecture:** A member's place on the field (`battle.ts Place`) carries `woke`, set when they wake in Story or
Modern and cleared at their next slot. `combat.ts` gains `wake(g, i)` (every wake in a fight goes through it) and
`sleepable(g, i)` (a foe's sleep asks it). `foes.ts` asks `sleepable` in the Reaper's and Balron's sleep and the sleep
missile, and wakes a sleeper its blow hurts and leaves alive. Measured by a new sim, `tools/sim/u4sleep.ts`.

**Tech Stack:** TypeScript, Vitest (`web/tests/u4`), seeded rolls (`fightHelpers.ts rolls`, `u4party.ts seeded`).

**Spec:** the owner's brief (2026-11-23): options (b) and (c) of docs/fixing-1985.md "The Modern full run
(2026-11-22)", Story and Modern only.

## Global Constraints

- Shared code (outside web/src/u4, web/tests/u4, docs, web/tools/sim, web/tools/pilot/u4) is not edited.
- Every string literal in web/src/u4 is ASCII; no Ultima IV text or art shipped; docs/features.md untouched.
- Classic keeps 1985's rules and its rolls: no extra `g.random` call in Classic.
- Ruled in docs/u4-features.md (a "Sleep in a fight" row) and docs/fixing-1985.md (an owner's ruling, citing
  U4_AI.C:414-427, U4_COMBA.C:157-172, U4_AI.C:116-135, U4_UTIL.C:409-424).
- Commits end with "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>".

## Rulings (decided here)

- The protection ends at the member's next slot in the round while conscious, whether they act or pass (Solo's pass
  too): cleared at the top of `afterTurn`, before the square acts.
- The sleep field tile: no immunity. The square under a member acts only after their own turn (C_5D14 -> C_9209), by
  which time the protection has ended, so it can never meet a protected member; it sleeps as 1985's.
- Every wake in a fight counts (the one-in-eight, a blow, the Awaken spell): all go through `wake`.
- Only a foe's sleep is held off: a chest's sleep trap is the member's own act and sleeps as before.
- A blow wakes only when it does harm (more than 0) and leaves the member alive; a killing blow leaves them dead.
- 1985 wakes no one on a hit: `hitChara` (U4_UTIL.C:409) and C_96B9 (U4_AI.C:116) touch hit points and death only;
  a sleeper wakes in a fight only by C_5D14's roll (U4_COMBA.C:167).

## Review Focus

- Classic's rolls: the guarded checks must not add or reorder a `g.random` call in Classic (fuzz and seeds).
- A protected member slept by the sleep missile is "Failed." as 1985 says for one not Good.
- Woken by a blow then slept in the same foes' half: protected.
- A woken member who leaves the field or dies: no stale `woke` matters (Place gone; a new fight makes new Places).
- Awaken out of a fight: unchanged (no battle, no flag).

---

### Task 1: (b) a woken member keeps their next turn

**Files:**
- Modify: `web/src/u4/game/battle.ts` (Place.woke), `web/src/u4/game/combat.ts` (wake, sleepable, afterTurn),
  `web/src/u4/game/foes.ts` (foeTurn's sleep, missile 0x47), `web/src/u4/game/magic.ts` (mend: Awaken via wake)
- Test: `web/tests/u4/sleepRulings.test.ts`

**Interfaces:**
- Produces: `wake(g: U4Game, i: number): void`, `sleepable(g: U4Game, i: number): boolean` (combat.ts);
  `Place.woke?: boolean`.

- [ ] Step 1: tests, each over story, modern, classic: a sleeper woken by the one-in-eight (rolls 8 then the
  Reaper's [1, 0, 1]) is still Good after the foes' half in Story and Modern, asleep in Classic; the same member, after
  their turn (Pad.B), is slept by the next Reaper's sleep in every mode; a Gazer's sleep missile on a woken member says
  "Failed." in Story and Modern.
- [ ] Step 2: run `npx vitest run tests/u4/sleepRulings.test.ts`: Story and Modern fail.
- [ ] Step 3: implement as Architecture.
- [ ] Step 4: the tests pass.
- [ ] Step 5: commit.

### Task 2: (c) a blow wakes a sleeper

**Files:**
- Modify: `web/src/u4/game/foes.ts` (blow)
- Test: `web/tests/u4/sleepRulings.test.ts`

- [ ] Step 1: tests: an orc's landed blow (damage > 0) wakes a sleeper in Story and Modern, not in Classic; a Reaper's
  lightning missile the same; a killing blow leaves them 'D' in every mode; a blow of 0 wakes no one; woken by a blow,
  the Reaper's sleep in the same half does not take them (Story, Modern).
- [ ] Step 2: run, fail.
- [ ] Step 3: in `blow`, a survivor asleep with damage > 0 outside Classic: `wake(g, m)`.
- [ ] Step 4: pass; commit.

### Task 3: the odds, the docs

**Files:**
- Create: `web/tools/sim/u4sleep.ts` (ABYSS room 34's field: its nine Reapers and its first Gazer; three members of
  the Late stage asleep at the first entry block's places; `runs=200`; per rules, mean/median/p95/max rounds before the
  first member's turn)
- Modify: `docs/u4-features.md` (row), `docs/fixing-1985.md` (ruling)

- [ ] Step 1: run the sim on main's code (written before Task 1) and again after; record both.
- [ ] Step 2: docs; all checks; commit. The seeded dungeon walks (`dungeonPlay.test.ts`) follow one seed's rolls,
  which Modern's sleep changes: move their seeds to ones whose walk still reaches every goal in both looks.
