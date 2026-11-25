# Ultima IV creature redraws (hydra, balron, liche) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redraw the hydra (0xF4-0xF7), balron (0xFC-0xFF) and liche (0xE4-0xE7) in `web/tools/art/u4newTiles.ts` so they read dark in Remastered, as Ultima V's dragon and daemon do, and regenerate `public/graphics/u4-new-tiles.png`.

**Architecture:** The drawings are 16x16 EGA grids in `u4newTiles.ts`; `npm run u4art` writes the sheet; Remastered derives each through `ui/originals.ts original()` (unchanged). A new test measures each frame in the colours Remastered shows (`TONED`) and bounds it by its Ultima V kin, read from the player's own TILES.16.

**Tech Stack:** TypeScript, vitest, the art tools' node runner (`node --import ./tools/node-ts.mjs`).

**Spec:** `docs/superpowers/specs/2026-11-25-u4-finish-polish-design.md`, section 5 (owner-approved; the owner approves the art before merge).

## Global Constraints

- Change nothing outside `web/tools/art`, the generated `u4-new-tiles.png`, `web/src/u4`, `web/tests/u4` and `docs`. `ui/originals.ts` (the tone pipeline) is not touched.
- Never ship Ultima IV's art: drawn fresh, not traced from SHAPES.EGA (`newArt.test.ts` "not 1985's": silhouette under 0.8, under half the pixels shared).
- Every frame keeps black at its edge (lifted off), the first two frames differ.
- Don't edit `docs/features.md`. Commit locally only; never the data/module symlinks.

## Review Focus

- A frame made by code (frames 3 and 4) must not undo the darkness: the old balron's `flare(r, R)` swaps base and highlight. Every one of the four frames is measured, not only the drawn poses.
- On grass (Remastered's land) a dark figure could vanish: the before/after sheet shows each frame on U5's grass; the outline `original()` adds and the light highlights must keep the silhouette readable.
- Recognisability: hydra many-headed serpent, balron winged horned demon, liche crowned skeletal sorcerer. Judged by eye on the sheet; the owner approves.
- The measure must tell pale from dark the way the eye does: it is calibrated in the test against Ultima V's skeleton (bone-white, reads pale) as well as the dragon and daemon.
- The shipped sheet must equal the drawings (`ships them as drawn`), so `npm run u4art` is run after the last grid edit.

---

## The measure (decided here)

A frame's **brightness**: the mean, over the figure's area, of each pixel's luminance (0.299 R + 0.587 G + 0.114 B) in `TONED` (the colours Remastered paints an EGA index in), black counting as `TONED[0]`. The **figure's area**: every pixel with a drawn (non-black) pixel at or beyond it on all four sides in its row and its column - the figure plus the black lines and gaps inside it. Its **black share**: the share of that area that is black (the interior lines).

Why not the brief's example (share of light EGA indices): measured, Ultima V's daemon is 55-61% light indices and its dragon 45-55%, while the old hydra, balron and liche are 39-52% - that measure calls the old drawings darker than the daemon, so it cannot pin the redraw. Brightness over the area does: daemon 81-90, dragon 106-114; old hydra 122, old balron 98-112, old liche 113-127; skeleton 183-197.

Bounds, each from the creature's Ultima V kin (computed in the test from the player's TILES.16, actor tiles 0x1DC dragon, 0x1D8 daemon):
- hydra: brightness <= the dragon's palest frame; black share >= the dragon's least.
- balron: brightness <= the daemon's palest frame; black share >= the daemon's least.
- liche (Ultima V has no lich; its skeleton is bone-white): brightness <= the paler of the two kin's palest; black share >= the lesser of their least.

### Task 1: The test, failing on the old grids

**Files:**
- Test: `web/tests/u4/newArt.test.ts` (new `describe` block)

- [ ] **Step 1:** Add `describe('the hydra, the balron and the liche read dark, as Ultima V's dragon and daemon')` with helpers `area(px): number[]`, `brightness(px): number`, `blackShare(px): number` (as defined above; `TONED` from `src/ui/originals.ts`, U5 tiles via `readTiles(gameFiles().get('TILES.16'))` from `src/data/tiles.ts` and `tests/helpers.ts`).
  - `it('measures pale as the eye does: the skeleton paler than the dragon, the dragon than the daemon')`: max brightness of skeleton (0x1C4) frames > max of dragon > max of daemon.
  - `it('draws each frame no paler than its kin, with as much black inside')`: for hydra/dragon, balron/daemon, liche/(both): each of the four frames `brightness <= bound` and `blackShare >= least`, the message naming tile and frame.
- [ ] **Step 2:** `npx vitest run tests/u4/newArt.test.ts` - expect the calibration test to pass and the kin test to FAIL on 0xF4 (hydra 122 > 114).

### Task 2: The drawings

**Files:**
- Modify: `web/tools/art/u4newTiles.ts` (`LICHE`, `HYDRA`, `BALRON` grids; their `put(...)` frame makers in `DRAWINGS()`)
- Regenerate: `web/public/graphics/u4-new-tiles.png` (`npm run u4art`)

- [ ] **Step 1:** Redraw the two poses of each, Ultima V's manner: the body in the dark partner (g, r, m), the light partner (G, R, M) only on ridges, top edges and highlights, black lines between limbs, wing ribs and robe folds; small bright accents (eyes, claws, crown, fire).
- [ ] **Step 2:** Frames 3 and 4 by code that keeps the base dark (e.g. `blink` the eyes, `patch` a flame or a head, `mirror`); no flare that swaps base and highlight.
- [ ] **Step 3:** `npm run u4art`; `npx vitest run tests/u4/newArt.test.ts` - all pass (kin test, "not 1985's", "ships them as drawn", frames apart).
- [ ] **Step 4:** Before/after sheet in the scratch folder (old, new, U5 dragon/daemon/skeleton, every frame, on black and on grass, 4x nearest-neighbour via `original()`), judged by eye; iterate Steps 1-3 until each reads dark and recognisable beside Ultima V's.
- [ ] **Step 5:** Update `docs/fixing-1985.md` (the "Not done here" note on the pale creatures) to say they were redrawn.
- [ ] **Step 6:** Checks (lint, build, prettier, `npm test`, `test:nodata`), commit plan + test + art + doc.

### Task 3: Proof for the owner

- [ ] **Step 1:** In-game Remastered screenshot with the new creatures on the field (dev server on a free port 5290-5299, `?dev` cheats), via Playwright; close the browser and server.
- [ ] **Step 2:** Whole-branch review (fresh opus subagent, code-reviewer.md); one fix pass.
