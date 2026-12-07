# Figures D: six new mirror figures - Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** In Enhanced, the druid, tinker, paladin and ranger (26-2D) drawn as figures of their own instead of the borrowed Avatar, and two women's figures (gown, dress); all six offered by the mirror, the companions of those trades in theirs.

**Architecture:** Drawn by code in `tools/art/u4newTiles.ts` (two poses each, four frames) at 0x120-0x137 of the new-tiles sheet. `src/u4/ui/figures.ts` names them, fixes their cells (0x340 on, four each) and adds them to the shared figure list at load (`addFigures`, Ultima V's #100). `remasteredArt` puts them in those cells and adds each one's mask (`addMask`), worked out from its colours by `FIGURE_REGIONS`. The art map's rows 26-2D take a new source, `figure <name> <frame>`.

**Tech Stack:** TypeScript, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-07-u4-figures-design.md` ("Six new mirror figures"; "Settled after the builder check": Companions, Figure list, Frames).

## Global Constraints

- Enhanced only; Retro draws 1985's 26-2D. No rules change.
- Order after Ultima V's five: Druid, Tinker, Paladin, Ranger, Gown, Dress (names at most nine letters: the Appearance screen's). Saved by index; a copy without them falls back to the Fighter (Ultima V's).
- A companion's saved look stays as saved: only the figure they walk as changes (their class's tile).
- New art drawn by code; the committed sheet equals `drawNewTiles()`.

## Review Focus

- A saved Avatar look naming the paladin loads as the paladin (the figures registered before the save is read).
- The bake's mirror list (MIRROR_FIGURES) holds Ultima V's tiles only, never the new cells.
- Ultima IV's own cells never reach 0x340 (a test fails first if the map grows that far).
- The druid's staff, the tinker's hammer, the ranger's bow and the paladin's sword stay as drawn when dressed.
- The mirror walking a companion of those trades shows their new figure.

---

### Task 1: The six figures drawn, placed and registered

**Files:** `tools/art/u4newTiles.ts`, `src/u4/ui/newArt.ts` (`NEW_FIGURES`, `FIGURE_TILES`), new `src/u4/ui/figures.ts` (`FIGURE_CELLS_AT = 0x340`, `U4_FIGURES`, `FIGURE_REGIONS`, `figureMask(px, k): string[]`), `src/u4/ui/remastered.ts`, `src/u4/ui/artMap.ts` (kind `figure`; rows 26-2D), `src/u4/game/saves.ts` (imports figures.ts first), `src/dev/u4tiles.ts`, regenerate the sheet. Tests: `newArt.test.ts`, new `figures.test.ts`, `remastered.test.ts`, `artMap.test.ts`.

- [ ] **Step 1: Failing tests.** The sheet draws 24 figure frames, each figure's first two different and with skin (6). `FIGURES.slice(5)` names the six with bases 0x340 + 4k. Each frame's mask has skin, main and trim; no prop pixel (staff, hammer, bow, sword) is in a region. `tileOf[0x26..0x2d]` are the figures' frames 1 and 2; `hasRegions` true for each base after the art is made; a druid dressed red differs from it plain only where the mask says. Ultima IV's other cells all below 0x340. `MIRROR_FIGURES` all below 0x200. A save's look with figure 7 loads as 7.
- [ ] **Step 2: Run** - Expected: FAIL.
- [ ] **Step 3: Implement**; `npm run u4art`.
- [ ] **Step 4: Run** `npx vitest run --project ultima4`, tsc, eslint, prettier - Expected: PASS.
- [ ] **Step 5: Browser check:** a druid and a paladin in a town, and the mirror's Figure row stepping through the six (screenshots).
- [ ] **Step 6: Commit** `Figures: the druid, tinker, paladin and ranger their own, and two women's figures, in the mirror too`.
