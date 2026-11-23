# Ultima IV's shallows their own lighter tile in Remastered: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** In the Remastered look, Ultima IV's shallows (tile 0x02, which no ship sails: `u4/game/move.ts` `sailable`
is `t < 0x02`) are drawn by a lighter tile of the port's own, so a coast of shallows reads at a glance as water the
ship cannot cross.

**Architecture:** The shallows' row becomes new art drawn *in Ultima V's shallows' place*: a new map source
`new at <u5 tile>` (artMap.ts) puts the new tile's bytes over Ultima V's tile 0x03 in the one buffer Remastered derives
from (remastered.ts remasteredArt), before `useOriginals`. Everything that already treats Ultima V's 0x03 as the
shallows then treats the new tile so, with no shared change: Ultima V's animator rolls it a row a tick
(ui/animate.ts `shiftDown(t, 0x0180)`), StandardArt derives it again when its bytes change and tones it as Ultima V's
shallows (originals.ts WATERS 0x03: its black the shallows' blue), and the shore painter (ui/shore.ts WATER, the sea's
depths blended between squares' centres, `wet(3, ...)`) takes its pixels for the shallow depth - so the shores and the
open sea meet it without a seam. An own cell (plain `new`) would break all three: `aroundOf` (viewArt.ts) gives the
painters an own cell's ground, not water, and Ultima V's animator rolls only its own numbers.

**Tech Stack:** TypeScript, vitest, `tools/art/u4newTiles.ts` + `npm run u4art`.

**Spec:** the owner's ruling (2026-11-22), as briefed: "In the Remastered look, give Ultima IV's shallows (tile 0x02)
their own lighter tile, so they look different from open water."

## Global Constraints

- Only Ultima IV's files: web/src/u4, web/tests/u4, docs, tools/art/u4*.ts, the u4-* graphics. No shared file.
- Drawn by the port, in code; never Ultima IV's 1985 art (tests/u4/newArt.test.ts's silhouette and pixel checks).
- Every string literal in web/src/u4 ASCII.
- Recorded in the artMap row's note, docs/u4-remastered-audit.md, docs/fixing-1985.md "Owner's rulings (2026-11-22)".
- Commits end `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; local only.

## Review Focus

- The new sheet missing (offline): the shallows fall back to Ultima V's 0x03, never an own cell or 1985's tile.
- Animation: the shallows roll in step with the water (Ultima V's animator), redrawn by StandardArt.tick.
- Shores: a shallows square beside grass is drawn by the shore painter, its water the new tile's pixels.
- The dev pages' stand-ins (standIns()) for an `at` row: Ultima V's tile, so u4newart.html's "before" is the old look.
- Nothing else in the map points at Ultima V's 0x03, so overwriting it changes the shallows alone.

---

### Task 1: the map's `new at` source and the art drawing it in Ultima V's place

**Files:**
- Modify: `web/src/u4/ui/artMap.ts` (header, LINE, `source`, `ArtSource`, `standIns`, row 02)
- Modify: `web/src/u4/ui/remastered.ts` (`ownCell`, `remasteredArt`, `tileOf`, `shippedTiles`)
- Modify: `web/tools/art/u4newTiles.ts` (SHALLOWS drawing, `put(0x02, ...)`), then `npm run u4art`
- Test: `web/tests/u4/shallows.test.ts` (new); adjust `artMap.test.ts`, `remastered.test.ts`, `looks.test.ts`

**Interfaces:**
- `ArtSource` gains `{ kind: 'new'; at?: number }`; text `new at 03`.
- `standIns()` maps a `new at t` row to `{ kind: 'u5', tile: t }`.
- `U4Remastered.tileOf[0x02] === 0x03` still.

- [ ] **Step 1: failing tests** in shallows.test.ts:
  - `reads the shallows' row as new art in Ultima V's shallows' place`: `ART_MAP[2].source` equals `{ kind: 'new', at: 3 }`.
  - `draws the shallows lighter than the sailable water, clearly`: mean luminance of `figure(tileOf[2])` at least
    1.6x `figure(tileOf[1])`'s (today 72.2 / 55.5 = 1.30), and the two figures differ.
  - `puts the new tile in Ultima V's 0x03, so the art takes it for the shallows`: `r.tiles` at 0x03 equals the new sheet's 0x02.
  - `rolls the shallows as the water rolls`: after `U4Animator.animate(r.tiles)` and a tick, `r.tiles` 0x03 is the
    new tile a row down; `art.tick()` and `figure(3)` equals `original(r.tiles, 3, 1)`.
  - `paints the shore from the new shallows`: a 5x5 place of shallows beside grass drawn by `art.square(3, undefined, place)` - its water pixels' mean luminance above the same place with water (0x02) for the shallows.
  - `falls back to Ultima V's shallows without the new sheet`: `makeArt(true, ART_MAP, false).tiles` 0x03 equals the baked 0x03.
  - `no other row points at Ultima V's 0x03`.
- [ ] **Step 2:** `npx vitest run tests/u4/shallows.test.ts` - FAIL (row is `u5 03`).
- [ ] **Step 3:** parse `new at <hex>`; `ownCell` false for an `at` row; in `remasteredArt` copy the new tile to
  `at * 128` when the sheet draws it; `tileOf` the `at`; `shippedTiles` ships the `at` tile (the fallback).
- [ ] **Step 4:** draw SHALLOWS in u4newTiles.ts: EGA, seamless top-bottom and left-right (it rolls and repeats),
  blue and light blue with light-cyan glints, no 1985 pixels; `npm run u4art`; look at it beside 0x01 and 0x02.
- [ ] **Step 5:** shallows.test.ts PASS; adjust the suites that took every `new` row for an own cell.
- [ ] **Step 6:** docs (row note, audit 2.1 and 2.10, fixing-1985 rulings), the checks, commit.

### Task 2: see it

- [ ] Pilot server on 5294, a Britannian coast with shallows, Remastered: stills and frames apart; u4tiles.html.
- [ ] Screenshots to the main checkout's screenshots/shallows/; servers stopped.
