# Figures B: evil magic is red - Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** In Enhanced, the evil mage dressed by the creator (black robe, white hair and beard, red trim, its staff's glow red), the liche's staff glow red, and the sphere (4E) the evil mage, the liche and the daemon cast drawn red.

**Architecture:** Ultima IV's own code only, using the creator's exported tooling (`avatarRegions.ts` `dress`/`labels`, `originals.ts` `original`/`indices`): `remasteredArt` makes the evil mage's four frames and a red sphere as cells of its own, and maps E0-E3 to them. The fight's show learns an `evil` flag that draws the red sphere where 4E would be.

**Tech Stack:** TypeScript, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-07-u4-figures-design.md` ("Evil magic is red"; "Which casters are red").

## Global Constraints

- Enhanced (the Remastered art) only: Retro and the period looks draw 1985's 4E and E0-E3 unchanged; no rule changes - 4E stays the kind in the rules, its hit text "Magical Hit!".
- Red casters: the evil mage (E0-E3), the liche (E4-E7), the daemon (F0-F3). Lord British (5E), the seahorse (8A), the class mage as a foe (20) and the party's wand keep blue.
- The evil mage's look: figure Mage (1), skin `PEOPLE_SKIN` (3), hair white (5), main black (`HUES` index 15), trim red (`HUES` index 1, hue 0).
- No shared file changes (`src/game`, `src/ui`).

## Review Focus

- A red caster's sphere that misses and lands by no one: drawn red all the way.
- The member struck by an evil sphere: the sphere laid on them red too (hurtShown), not blue.
- The evil mage in a town or Britannia (not a fight) is dressed too: it maps through tileOf everywhere.
- A party mage (20-21) and a companion mage are untouched.

---

### Task 1: The evil mage's and the red sphere's cells

**Files:**

- Modify: `web/src/u4/ui/remastered.ts` (`remasteredArt`; `U4Remastered` gains `redSphere: number`)
- Modify: `web/src/u4/ui/artMap.ts` (E0-E3 notes: "dressed by the creator: black robe, white beard, red trim, a red glow")
- Modify: `web/tools/art/u4newTiles.ts` (`LICHE`: the glow `C` becomes `r`; frames 3-4 `flare(t, 'r', 'R')`), regenerate the sheet
- Test: `web/tests/u4/remastered.test.ts`, `web/tests/u4/newArt.test.ts`

**Interfaces:** Produces `U4Remastered.redSphere` (an art cell) and exported `EVIL_LOOK: Appearance` in remastered.ts.

- [ ] **Step 1: Failing tests.**
  - remastered.test.ts `dresses the evil mage by the creator: black robe, white beard, red trim, its glow red (the owner's, 2026-12-07)`: `r.tileOf[0xe0..0xe3]` are not `0x140..0x143` (the party mage's) and are four consecutive cells in a block of four; frame E0's figure has no pixel whose blue exceeds both red and green by 40 (no blue glow left); it differs from `r.art.figure(r.tileOf[0x20])`.
  - remastered.test.ts `draws a red sphere of its own beside 4E's blue`: `r.redSphere` is a cell whose drawn pixels are as many as 4E's, and in each drawn pixel red >= blue, where 4E's has blue > red.
  - newArt.test.ts `glows the liche's staff red, not blue`: E4-E7 contain no light cyan (11) or light blue (9); E4 contains red (4).
- [ ] **Step 2: Run** `npx vitest run tests/u4/remastered.test.ts tests/u4/newArt.test.ts` - Expected: the three FAIL.
- [ ] **Step 3: Implement.** In `remasteredArt`, after the plates: four cells past the last (aligned to four) for E0-E3, each `dress(original(tiles, 0x140 + f), indices(tiles, 0x140 + f), labels(tiles, 0x140, f), EVIL_LOOK)` then every pixel of EGA blue, light blue, cyan or light cyan (1, 9, 3, 11) made red at its own brightness; `tileOf[0xe0 + f]` set to them, `ashoreOf` too. One cell more: `art.figure(tileOf[0x4e])` with each pixel's blue turned red at its own brightness - `redSphere`. Liche as the Files line says; `npm run u4art`.
- [ ] **Step 4: Run** the same tests and `npx vitest run tests/u4/artMap.test.ts` - Expected: PASS.
- [ ] **Step 5: Commit** `Art: the evil mage dressed in black and red, the liche's glow red, a red sphere`.

### Task 2: The red casters' sphere drawn red in a fight

**Files:**

- Modify: `web/src/u4/game/fightShow.ts` (`FightShow.tile(x, y, tile, evil?: boolean)`, `fly(g, view, squares, tile, evil = false)`, `hurtShown(g, view, m, tile, harm, evil = false)`)
- Modify: `web/src/u4/game/play.ts` (the fight show: `evil` with tile 0x4E in Remastered lays a figure of `redSphere` on the square instead of the tile)
- Modify: `web/src/u4/game/foes.ts` (`redCaster(base: number): boolean` exported - true for 0xE0, 0xE4, 0xF0; `missile`, `shotAtMember`, `shotLands` pass it for 4E)
- Test: `web/tests/u4/foes.test.ts` (or the file holding foe missile tests)

**Interfaces:** Consumes `U4Remastered.redSphere` (Task 1).

- [ ] **Step 1: Failing tests.** `redCaster`: true for 0xe0, 0xe4, 0xf0; false for 0x20, 0x5e, 0x8a. A fight with a recording show (a FightShow whose `tile` records its four arguments): an evil mage's sphere at a member records every 0x4e call with `evil` true; Lord British's (0x5e) with it false or absent.
- [ ] **Step 2: Run** the test file - Expected: FAIL (`redCaster` not exported).
- [ ] **Step 3: Implement** as the Files lines say.
- [ ] **Step 4: Run** the file, then `npx vitest run --project ultima4` - Expected: PASS.
- [ ] **Step 5: Browser check** on the worktree's server: a fight with an evil mage shows the dressed figure and a red sphere (screenshot).
- [ ] **Step 6: Commit** `Fights: the evil mage's, the liche's and the daemon's sphere red in Enhanced`.
