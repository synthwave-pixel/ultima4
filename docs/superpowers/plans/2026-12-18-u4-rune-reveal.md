# Rune reveal at elevation (Enhanced) — Implementation Plan

**Goal:** At an elevation in the Enhanced interface, the rune glows and the word (each virtue's rune letter, from the
game's data) is spelled on the view's row 21, earned letters grey, unearned blank, the new letter white and strobing;
the eighth lights the whole word. Retro unchanged.

**Spec:** `docs/superpowers/specs/2026-12-18-u4-rune-reveal-design.md`

**Architecture:** a pure layout in `u4/game/runeReveal.ts` (slots, colours, the cells to glow) plus `revealRune(g, v)`,
which the shrine calls in place of `drawRune` + key. It prints the letters through the text layer (so they follow the
Font setting), tells the screen `fx.runeGlow(event | null)`, plays KEY_FLASH_MS, then waits for a key and puts the
cells back (`Text.keep`). The screen's `ui/runeGlow.ts` overlay (modelled on `ui/tintFlash.ts`) reads the view's lit
pixels off the game canvas at EGA scale, lays the Codex's halo (HALO colour, glowFor(12)) round the rune and the lit
letters, a white core on the rune, and re-lays the letters' halo with `keyFlashAt` for the strobe.

## Global constraints
- Enhanced only (`enhanced(g)`); Retro draws the rune and waits for the key exactly as now.
- Every look and rule set in Enhanced. The VGA look's Upgrade scene (upgradeRune !== null) gets no rune glow (it is a
  whole scene, not a rune on black): letters only.
- No Ultima IV text shipped: the letters come from `runeLetter(g.data.exe.codex, v)`.
- Letters on whole text columns: 15 cells (8 letters, 7 spaces) from column 4, row 21 — 4 EGA pixels left of exact
  centre (the view is 22 columns, an even number).

## Tasks
1. `runeReveal.ts` layout: `wordSlots(elevated: boolean[], v: number)` → 8 slots `{ column, state: 'blank'|'earned'|'new'|'whole' }`;
   `glowCells(slots)` → EGA rects of the lit letters. Tests: third elevation (I, N earned → F new), eighth (all whole),
   unearned blank, out-of-order elevations keep their places.
2. `Effects.runeGlow?(e: RuneGlowEvent | null)` in `game/io.ts`; `revealRune(g, v)`; shrine calls it. Tests: Enhanced
   prints the slots on row 21 (FakePlatform.rows), sends the event, sleeps KEY_FLASH_MS before the key, sends null and
   restores the row after; Retro sends nothing and prints nothing; existing shrine tests stay green.
3. `ui/runeGlow.ts` overlay and its wiring in `ui/screen.ts` (QUIET_EFFECTS). Verified live: Remastered, EGA and VGA
   looks in Enhanced, a font change, and Retro unchanged; screenshots.

## Addendum: the Remastered look's fades (2026-12-18)

The owner's timeline (spec, "The Remastered look's fades"), built the same day:
- `runeReveal.ts` `revealRune(g, v, steps)` replaces `revealWord`: Retro draws the rune and reads the key; Enhanced adds
  the word and the glow; Remastered (`tiles === 'modern-pc'`) adds `fx.viewVeil(1, VEIL_MS)` before the rune, the
  event's `reveal: REVEAL_FADES` (rune 1 s, hold 3 s, letters 1 s), and after the key the veil to black, the glow put
  away, the shrine drawn again (`steps.redraw`) and `fx.viewVeil(0, VEIL_MS)`.
- `io.ts` Effects `viewVeil?(to, ms)`; `ui/runeGlow.ts` draws the veil over the view above the glow, lifts it as the rune
  comes, and holds the word's row dark until its letters fade in, the strobe starting after.
- Test: `shrine.test.ts` "fades the view in Remastered" pins the order of veils, sleeps (1000, 6000, 1000, 1000), the key
  and the redraw; the instant reveal's test checks no veil outside Remastered.
