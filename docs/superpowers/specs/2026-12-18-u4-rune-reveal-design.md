# Rune reveal at elevation (Enhanced) — short design

**Status:** confirmed by the owner with a mockup, 2026-12-18; built on feat/rune-reveal, merged to main (176fb6dd).

## Why
1985's rune visions are small, faint grey pictures, five shared across eight shrines. Players don't read them as
letters, or connect them to the word they'll need at the end. The reveal should make it plain that each elevation
earns one letter of INFINITY, and that the eighth completes the word.

## What the player sees (Enhanced interface only; Retro keeps 1985's plain rune)
1. After the elevation (the flash, its sound, the key), the rune picture shows in the view as it does today, **glowing**:
   the halo the Codex's strokes use (codexStarsOverlay's layered shadow blur), laid over the rune's lit pixels.
2. On the view's row 21 (a row above its bottom edge, so the glow clears the frame), INFINITY spelled out with a
   space between each letter (8 letters + 7 spaces = 15 of the view's 22 columns), from column 4: on whole text
   columns that is 4 EGA pixels left of exact centre, the view's width being even. Each virtue keeps its own place:
   Honesty I, Compassion N, Valor F, Justice I, Sacrifice N, Honor I, Spirituality T, Humility Y.
   - Letters already earned: grey.
   - Letters not yet earned: blank (a plain space; no dot or mark). The earned letters float in their places.
   - The new letter: white, **strobing** like the Codex's lit key as passage is granted (KEY_FLASH_MS, four beats
     falling away, keyFlashAt).
3. At the eighth elevation, the whole word is white and glowing (and strobes once), not just its last letter.
4. Input waits until the animation has played; then any key continues, as now.

### The Remastered look's fades (the owner's, 2026-12-18, after the first build's video)
In the Remastered look (Enhanced, modern-pc) only - the other Enhanced looks keep the instant reveal above - the play
area (the view; the panel and the log stay) goes through a timeline:
1. After the key that follows the partial Avatarhood lines: the shrine fades to black over 1 s.
2. The rune fades in over 1 s, its glow rising with it.
3. It holds alone for 3 s.
4. The letters fade in over 1 s, their glow with them.
5. The new letter strobes (the whole word at the eighth), then a key is waited for; keys pressed before are dropped.
6. On the key, the view fades to black over 1 s, then the shrine (the Avatar seated) fades back in over 1 s, and the
   Avatar walks out as before.

## Approaches considered
- **An overlay like the Codex's (chosen):** draw the glow and the strobe on the screen's overlay canvas over the
  game's own pixels, as ui/codexStarsOverlay.ts does. It reuses glowFor/keyFlashAt, works in every Enhanced look, and
  leaves the indexed screen (and Retro) untouched.
- **Palette cycling on the indexed screen:** possible in the EGA look, but it can't make a soft glow and would differ
  per look.
- **New rune art:** out of scope. The pictures stay 1985's (or the Upgrade's, in the VGA look).

## Scope
- Enhanced interface, every look, every rule set (Classic included: this changes how it looks, not any rules).
- Retro: unchanged.
- Which letters are earned is read from the elevations already recorded (an Eighth per virtue).

## Built (rulings)
- Over the VGA look's full-colour scene the letters sit on the text layer's black cells: a black strip under the word.
- The letters' halo is laid twice in the steady state (the font's strokes are finer than the rune's).

## Left to the builder
- The letters drawn in the game's own font (g.printChar), with their grey and white set on the overlay.
- The exact halo strength for the rune (a stage of glowFor that reads well on the faint grey picture).
