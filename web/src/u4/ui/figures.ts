/**
 * figures.ts
 *
 * Ultima IV's own mirror figures (the owner's, 2026-12-07; docs/superpowers/specs/2026-12-07-u4-figures-design.md): the
 * druid, the tinker, the paladin and the ranger - the trades Ultima V has no figure for, which walked as its Avatar -
 * and two women's figures, a gown and a dress. Drawn as new art (tools/art/u4newTiles.ts, newArt.ts NEW_FIGURES), each
 * four walking frames in cells of its own from FIGURE_CELLS_AT (remastered.ts puts them there); added to the mirror's
 * figures after Ultima V's five as this module loads, so a saved look naming one keeps it (appearance.ts addFigures).
 *
 * The mirror dresses a figure through a mask of its regions (avatarRegions.ts addMask): each frame's worked out here
 * from its colours by FIGURE_REGIONS - every figure drawn with its skin brown, its main clothes and trim in colours of
 * their own - and what it carries (the druid's staff, the tinker's hammer, the paladin's sword, the ranger's bow) left
 * out of the regions by colour or by box, so it stays as drawn.
 */

import { addFigures, type Figure } from '../../game/appearance.ts';
import type { Region } from '../../ui/avatarRegions.ts';
import { NEW_FIGURES } from './newArt.ts';

/** The first cell of the six figures' (four each): fixed, as a figure's base is (no other cell of Ultima IV's reaches it). */
export const FIGURE_CELLS_AT = 0x340;

/** The six as the mirror lists them, after Ultima V's five. */
export const U4_FIGURES: readonly Figure[] = NEW_FIGURES.map((f, k) => ({ name: f.name, base: FIGURE_CELLS_AT + 4 * k }));

addFigures(U4_FIGURES);

/** A box: x0, x1, y0, y1, inclusive. */
type Box = readonly [number, number, number, number];

/**
 * A region's rule: `colours` are `region` within `box` (the whole square where none), outside every `unless` box, in
 * the `frames` listed (all where none). The first rule a pixel meets is its region; one it meets none of is as drawn.
 */
interface RegionRule {
  region: Exclude<Region, '.'>;
  colours: readonly number[];
  frames?: readonly number[];
  box?: Box;
  unless?: readonly Box[];
}

/** Each figure's rules, in NEW_FIGURES's order. */
export const FIGURE_REGIONS: readonly (readonly RegionRule[])[] = [
  // The druid: the white beard, the face and hands, the green robe and hood, the yellow cord and hem the trim. The staff
  // on the right (from x 12), and its leaves at the top, as drawn.
  [
    { region: 'b', colours: [7, 15], box: [5, 10, 5, 7] },
    { region: 's', colours: [6], unless: [[12, 15, 0, 12]] },
    { region: 'm', colours: [2, 10], unless: [[11, 15, 0, 1]] },
    { region: 't', colours: [14] },
  ],
  // The tinker: the red hair, the face and arms, the cyan tunic, the grey apron the trim. The hammer in the right hand
  // (its handle in the standing frames, its head always out of the apron's box) as drawn, and the boots.
  [
    { region: 'h', colours: [4, 12], box: [0, 15, 0, 3] },
    { region: 's', colours: [6], frames: [0, 2], unless: [[11, 13, 8, 11]] },
    { region: 's', colours: [6], frames: [1, 3] },
    { region: 'm', colours: [3, 11] },
    { region: 't', colours: [7, 8], box: [4, 10, 5, 11] },
  ],
  // The paladin: the helm (hair once a colour is chosen), the face and hands, the blue tabard, the gold shield and its
  // red cross the trim. The plate and the sword as drawn.
  [
    { region: 'g', colours: [7, 15], box: [4, 11, 0, 3] },
    { region: 's', colours: [6] },
    { region: 'm', colours: [1, 9] },
    { region: 't', colours: [14, 12, 4] },
  ],
  // The ranger: the face, the grey hooded cloak and legs the main, the green tunic the trim; the belt and boots, and the
  // bow on the right (from x 12), as drawn.
  [
    { region: 's', colours: [6], box: [0, 11, 0, 15] },
    { region: 'm', colours: [7, 8], box: [0, 12, 0, 15] },
    { region: 't', colours: [2, 10] },
  ],
  // The gown: the long yellow hair, the face and hands, the gown, its gold bodice and hem the trim.
  [
    { region: 'h', colours: [14], box: [0, 15, 0, 4] },
    { region: 's', colours: [6] },
    { region: 'm', colours: [5, 13] },
    { region: 't', colours: [14] },
  ],
  // The dress: the dark hair, the face and arms, the blue dress, the white apron the trim; the shoes as drawn.
  [
    { region: 'h', colours: [8], box: [0, 15, 0, 4] },
    { region: 's', colours: [6] },
    { region: 'm', colours: [1, 9] },
    { region: 't', colours: [15] },
  ],
];

const inside = (b: Box, x: number, y: number): boolean => x >= b[0] && x <= b[1] && y >= b[2] && y <= b[3];

/**
 * Figure `k`'s frame `frame` (0 to 3) masked by FIGURE_REGIONS from `px`, its 256 EGA colours: sixteen rows of sixteen,
 * a region's letter, `.` as drawn, a space where it is black (see-through), as avatarRegions.ts MASKS has them.
 */
export function figureMask(px: Uint8Array, k: number, frame: number): string[] {
  const rules = FIGURE_REGIONS[k];
  const at = (i: number): string => {
    const c = px[i];
    if (c === 0) return ' ';
    const [x, y] = [i & 15, i >> 4];
    const r = rules.find(
      (r) =>
        r.colours.includes(c) &&
        (!r.frames || r.frames.includes(frame)) &&
        (!r.box || inside(r.box, x, y)) &&
        !r.unless?.some((b) => inside(b, x, y)),
    );
    return r?.region ?? '.';
  };
  return Array.from({ length: 16 }, (_, y) => Array.from({ length: 16 }, (_, x) => at(y * 16 + x)).join(''));
}
