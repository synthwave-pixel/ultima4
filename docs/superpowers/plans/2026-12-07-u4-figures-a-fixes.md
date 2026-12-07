# Figures A: the small art fixes - Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The spec's four small art fixes in Enhanced: the missile centred, the board's top line grey, the nixie's skin 1985's teal, the cyclops narrower with its eye looking up and down.

**Architecture:** All four are rows of the art map (`web/src/u4/ui/artMap.ts`) drawn as new art by code in `web/tools/art/u4newTiles.ts`, shipped in `web/public/graphics/u4-new-tiles.png` by `npm run u4art`. 4D moves from `u5 1d7` to `new`; the other three are edits to existing drawings.

**Tech Stack:** TypeScript, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-07-u4-figures-design.md` (plans B-E follow: red evil magic, shots by weapon, the six figures, townsfolk).

## Global Constraints

- Enhanced only: Retro keeps 1985's tiles; no rules change.
- New art is drawn by code in `tools/art/u4newTiles.ts`, never traced from SHAPES.EGA (newArt.test.ts's silhouette test stays green).
- The committed sheet must equal `drawNewTiles()` (run `npm run u4art` from `web/`).

## Review Focus

- The ball moved but a blow's square (4D is also the melee blow) still reads: the same ball, only centred.
- The board's grey top line on every board use (signs, tables, the throne's arms), all four ends.
- The cyclops's looking-up frames are not a blink: the eye stays open, its pupil above the white.

---

### Task 1: Four fixes in the new art

**Files:**

- Modify: `web/tools/art/u4newTiles.ts` (`board()`, `NIXIE`, `CYCLOPS`, the DRAWINGS: 4D added, D8's third frames)
- Modify: `web/src/u4/ui/artMap.ts` (rows 4D, 84-85, D8-DB notes; 4D to `new`)
- Regenerate: `web/public/graphics/u4-new-tiles.png`
- Test: `web/tests/u4/newArt.test.ts`

**Interfaces:** Produces `lookUp(t: Tile): Tile` in u4newTiles.ts (the eye's white and pupil rows swapped), and a `new` row 4D.

- [ ] **Step 1: Write the failing tests** in newArt.test.ts, on `drawNewTiles()`:
  - `centres the missile (4D): Ultima V's small ball, its drawn pixels' box centred in the square` - the box of non-black pixels has x0 + x1 === 15 and y0 + y1 === 15, and its pixels are only blue (1) and light blue (9).
  - `edges the board's top in light grey, not gold (the owner's, 2026-12-07)` - 7A-7D contain no 14 (yellow), and row 1 of 7A is all 7.
  - `gives the nixie 1985's teal skin` - 84 and 85 contain cyan (3) and no brown (6).
  - `draws the cyclops's head narrow, its one eye looking down, then up (the owner's, 2026-12-07)` - in D8-DB rows 0-5 hold no run of drawn pixels wider than 6; D8 has a white (15) pixel directly above a blue (1) pupil, DA the pupil directly above the white; no frame has the eye shut.
- [ ] **Step 2: Run** `npx vitest run tests/u4/newArt.test.ts` - Expected: the four new tests FAIL (4D not drawn; yellow found; brown found; head 8 wide).
- [ ] **Step 3: Implement.** 4D: a grid of Ultima V's ball (`bb` / `bBBb` / `bBBb` / `bb`) at rows 6-9, columns 6-9; artMap row `4D  missile  new  Ultima V's small ball, centred (its own sits low and right)`. `board()`: every 14 becomes 7. `NIXIE`: every `n` becomes `c`. `CYCLOPS`: both poses redrawn, head 6 wide over a neck, a 2x2 eye of white over blue in its middle, the body 7 wide, the club as before; D8's frames `four(A, B, lookUp)`; artMap notes for DA-DB `as frame 1, looking up`. Run `npm run u4art`.
- [ ] **Step 4: Run** `npx vitest run tests/u4/newArt.test.ts tests/u4/remastered.test.ts tests/u4/artMap.test.ts` - Expected: PASS, including the committed-sheet and silhouette tests.
- [ ] **Step 5: Commit** the four files with message `Art: missile centred, boards edged grey, nixie teal, cyclops narrower`.
