# Ultima IV's scenes toned in Remastered Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ultima IV passes `'scene'` (Ultima V's feat/scene-tone, merged here) from every drawing of the player's
scene pictures, so in Remastered they are drawn in `TONED`; every other look unchanged.

**Architecture:** One call site per kind of scene. `StoryScreen.show` (the 24 pages, the gate's frames, the cards, the
abacus and its beads, the farewell) passes `'scene'`. The title is drawn as now and its art above the box (rows 0-95)
drawn again over it as `'scene'`; the creatures as `'scene'`; the opening's screen likewise, its view in the box toned
too (`titlePicture.ts sceneOver`). The box itself (its border, the copper's blue; its black, the menu's) stays the
EGA's, since the copper finds the frame by the EGA's own blue on the colour page. The ending's pictures (codex.ts),
plotted a pixel at a time, are drawn instead as one masked picture (black see-through) with `'scene'`.

**Tech Stack:** TypeScript, Vitest.

**Spec:** `docs/superpowers/specs/2026-11-26-u4-toned-scenes-design.md`

## Global Constraints

- Only Remastered (Standard look, 'modern-pc') changes; PC EGA, CGA, Upgrade VGA, Apple, C64, X68k unchanged.
- No Ultima IV picture or colour table shipped: pictures read at run time, only TONED laid on.
- Map, dungeon and combat drawing untouched; the band's words, the frame and menus drawn as now.
- Never reword 1985's lines.

## Review Focus

- The title's box in Enhanced: its border must stay `EGA_RGBA[1]` on the colour page, or the copper's bevel is lost (test).
- The title's box inside: EGA black under the menu's letters, not toned black (test).
- The ending's pictures in the PC look: exactly the pixels plot drew (existing codex tests via a recorder that reads images).
- The opening's frames: still one 320x200 picture a tick for the tests that count them; the overlay a 320x184 masked one.
- A gate frame and the cards: drawn through `show`, so toned (story test).

---

### Task 1: the story's screens toned (storyScreen.ts)

- Test `tests/u4/tonedScenes.test.ts`: a page drawn by `StoryScreen.page` through `Screen.styled` on a Framebuffer
  (helper `tonedPage(p, look, tiles)`): Remastered - every picture pixel `abgr(TONED[c])`; PC EGA (Enhanced) and Retro
  PC EGA - `EGA_RGBA[c]`; the band below EGA black in both.
- Implement: `fx.image(asResource([pic]), 0, 0, 0, 0, 'scene')` in `show`.

### Task 2: the title, its creatures, the opening (title.ts, titlePicture.ts)

- `sceneOver(screen: Indexed, view: boolean): Uint8Array` in titlePicture.ts: a resource of one picture 320 by
  `VIEW_RECT[3] + 1` (or `BOX_Y` rows without the view), see-through over the box but (with `view`) its view's rect.
- Tests: in Remastered after `draw()`: the art rows toned, the box's border `EGA_RGBA[1]`, the box's inside EGA black,
  the creatures toned; in PC EGA all EGA. The opening: its ticks draw the overlay as `'scene'`. `sceneOver`'s mask.
- Implement: `draw`, `playView` draw the overlay after the title; `creatures` pass `'scene'`; the opening's `show`
  draws the screen then `sceneOver(screen, true)`; `drawView`'s EGA picture passes `'scene'`.

### Task 3: the ending's pictures (codex.ts)

- Test (codex.test.ts): the recorder reads `fx.image` (mask-aware) as well as `plot`; the ending's pictures are drawn
  as `'scene'`; the existing picture tests pass unchanged.
- Implement: `plot` draws `asResource([view part], [mask of black])` at (8, 8) with `'scene'`, cached per name.

### Then

Checks, the three sims, the before/after sheet (scratch), mapping.md (scratch), whole-branch review.
