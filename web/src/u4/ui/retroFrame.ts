/**
 * retroFrame.ts
 *
 * Retro's frame in every look (`docs/u4-looks-audit.md` §8, the owner's answer 3(b)): 1985's PC frame, the player's
 * START.EGA, in each look's two colours. START's tubes are light blue (9) with light grey (7) along them, not the
 * blue (1) and white (15) the screen's flat frame recolours (skins.ts frameFor, which gives a skin's frame in Retro too;
 * Framebuffer.flatFrame): so a look with colours of its own has START drawn in the EGA's blue and white, and the screen
 * shows those in the look's two - its every grey pixel lies along its blue, as the flat frame's white must. PC EGA (no
 * skin) keeps 1985's own.
 */

import type { GameFiles } from '../../data/files.ts';
import type { Tiles } from '../../game/settings.ts';
import type { Indexed } from '../data/shapes.ts';
import { PERIOD_LOOKS } from './periodLooks.ts';

/** START's colours as the flat frame takes them: its light blue the EGA's blue, its light grey white. */
const AS_FLAT: Record<number, number> = { 9: 1, 7: 15 };

/** START (`start`, 320x200 EGA) as Retro draws it: as it is, or `recolour`ed for a look's own two colours. */
export function retroFrame(start: Indexed, recolour: boolean): Indexed {
  if (!recolour) return start;
  return { ...start, pixels: start.pixels.map((c) => AS_FLAT[c] ?? c) };
}

/** Whether look `t` has its own frame colours (a skin, its row's, the copy having it): START then recoloured for them. */
export function recolouredIn(t: Tiles, files: GameFiles): boolean {
  const row = PERIOD_LOOKS[t];
  return !!row && (row.installed?.(files) ?? true) && row.skin(files) !== null;
}
