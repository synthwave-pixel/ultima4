# Figures E: townsfolk dressed for variety - Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** In Enhanced (Remastered), each person of a trade and each townsman drawn in a look of their own from the creator, the same on every visit: the trades in their trade's figure, townsmen in the shepherd's, women townsmen in the gown or the dress, the merchants as drawn.

**Architecture:** A new `src/u4/game/townLooks.ts` gives a slot's figure (`townsfolkFigure`) and a look chosen by a hash of the place, floor and slot (`townLook`); play.ts puts the town's walkers' figures in the scene's `figures` (viewArt.ts draws them dressed, Smooth motion included). `U4Remastered.women` gives the gown's and the dress's first two frames' cells.

**Tech Stack:** TypeScript, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-07-u4-figures-design.md` ("Townsfolk dressed for variety"; "Settled after the builder check": Townsfolk looks are not saved, Data).

## Global Constraints

- Enhanced Remastered only; Retro and the period looks draw 1985's tiles. No rules change; nothing saved.
- Trades 20-2F: their trade's figure (`tileOf[tile]`), dressed. Townsmen 52/53 with a conversation: the shepherd's (`tileOf[0x2E + frame]`), or a woman's figure for a "she". Guards, minstrels, jesters, beggars, children, Lord British and every creature: as drawn.
- A woman (the conversation's pronoun "she") is dressed `lady` (a mage without a beard).
- Skin any of SKIN; hair one of default, blonde, brown, brunette, black, white, auburn (no green or purple in town); main and trim any of HUES.

## Review Focus

- The merchant: a townsman with no conversation (all 50 in the sixteen places stand at a shop's counter; they follow the party along it, 0x80, or step about behind it, so "standing still" can't be taken literally) - as drawn, and never flickering to the shepherd as they move.
- The same look on every visit and every frame (no dice; the frame from the tile).
- A companion waiting in their town (Jaana, Julia, ...) wears their own colours (saved at the mirror, or as they begin), not a random look.
- An old sheet without the women's figures: a woman townsman in the shepherd's figure, dressed lady, no crash.
- Lord British's castle's two floors: each its own people.

---

### Task 1: Townsfolk dressed

**Files:** Create `src/u4/game/townLooks.ts` (`townLook(place: number, floor: number, slot: number): Appearance`, `townsfolkFigure(g: U4Game, r: U4Remastered, slot: number): Figure | null`, `townsfolkFigures(g, r, movers: Map<number, string>): Map<number, Figure>`); modify `src/u4/ui/remastered.ts` (`women: number[][]`), `src/u4/game/play.ts` (the town scene's `figures`). Tests: new `tests/u4/townLooks.test.ts`.

- [ ] **Step 1: Failing tests.** `townLook` the same for the same place, floor and slot, varied across a town's slots (at least five skins and five main hues over 32 slots), hair never green or purple. In Britain: a druid's figure is `tileOf[0x26|0x27]` dressed with `townLook`; a "she" of a trade dressed lady; a townsman with a conversation is the shepherd's cell, a "she" one a women's cell (`r.women`); a merchant (no conversation), a guard and a child none. A companion in their town wears `presetLook`. Without the women's cells a "she" townsman is the shepherd's. Drawn: the town's view in Remastered dresses a trade's square; Retro none.
- [ ] **Step 2: Run** `npx vitest run tests/u4/townLooks.test.ts` - Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx vitest run --project ultima4`, tsc, eslint, prettier - Expected: PASS.
- [ ] **Step 5: Browser check:** Britain's streets in Enhanced (screenshot): varied trades and townsmen, women in gowns and dresses, merchants as drawn.
- [ ] **Step 6: Commit** `Towns: the townsfolk dressed by the creator, each their own look, in Enhanced`.
