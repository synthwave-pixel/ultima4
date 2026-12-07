/**
 * figures.ts
 *
 * The figures both games share (game/figures.ts; the owner's, 2026-12-07), as Ultima IV's Remastered art has them: the
 * five made from Ultima V's figures at load (ui/figureArt.ts) - the druid, the tinker, the knight, the ranger and the
 * robes - each four walking frames in cells of its own from FIGURE_CELLS_AT (remastered.ts puts them there), placed in
 * the list as this module loads (appearance.ts placeFigures), so the mirror offers them and a saved look keeps one.
 * Ultima V's own figures (the paladin, the mage, the bard, the jester, the shepherd, the fighter) are drawn from the
 * baked Ultima V tiles at their own numbers - but the paladin's map tiles, from a copy of its own (COPIED_FIGURES).
 */

import { FIGURES, placeFigures } from '../../game/appearance.ts';

/** The first cell of the shared figures' (four each): fixed, as a figure's base is (no other cell of Ultima IV's reaches it). */
export const FIGURE_CELLS_AT = 0x340;

/** The shared figures made at load (their `art` keys), in the list's order: each its four cells from FIGURE_CELLS_AT. */
export const SHARED_FIGURES: readonly string[] = FIGURES.flatMap((f) => (f.art === null ? [] : [f.art]));

/**
 * Ultima V's own figures the map draws from cells of Ultima IV's (four each, after the shared figures'), by the first
 * of Ultima V's tiles each is copied from: the paladin, the Avatar's serpent shield, for Ultima IV's paladins (the
 * owner's, 2026-12-07). A copy, as the player's look is painted into Ultima V's own paladin tiles, 0x14c-0x14f
 * (StandardArt.setAppearance), and must never dress a townsman or a foe.
 */
export const COPIED_FIGURES: Readonly<Record<string, number>> = { paladin: 0x14c };

/** Every figure with cells of its own from FIGURE_CELLS_AT, in their order: the shared figures, then the copies. */
export const FIGURE_ARTS: readonly string[] = [...SHARED_FIGURES, ...Object.keys(COPIED_FIGURES)];

/** The first cell of figure `art` (a shared figure's `art` key, or a copy's). */
export const figureCellOf = (art: string): number => FIGURE_CELLS_AT + 4 * FIGURE_ARTS.indexOf(art);

placeFigures(Object.fromEntries(FIGURES.flatMap((f) => (f.art === null ? [] : [[f.name, figureCellOf(f.art)]]))));

/** EGA colours `px` (256) packed two to a byte, the left pixel high, as the tiles hold them. */
export function packed(px: Uint8Array): Uint8Array {
  return Uint8Array.from({ length: 128 }, (_, i) => (px[2 * i] << 4) | px[2 * i + 1]);
}
