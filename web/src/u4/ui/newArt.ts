/**
 * newArt.ts
 *
 * Ultima IV's new art for the Remastered look (plan 8f; the owner, 2026-11-19: "new art for anything missing"), as
 * tools/art/u4art.ts ships it from the drawings in tools/art/u4newTiles.ts: every tile the art map (artMap.ts) calls
 * `new`, sixteen by sixteen in the EGA's colours at its Ultima IV number, in public/graphics/u4-new-tiles.png. The art
 * (remastered.ts) draws each as it draws a stand-in - lifted off its black, toned - in place of the player's own.
 */

import { EGA_PALETTE } from '../../data/tiles.ts';

/** The new tiles' sheet: Ultima IV's 256 tiles, 16 to a row of 16 pixels (256 by 256), indexed EGA, clear where none. */
export const NEW_TILES_FILE = 'u4-new-tiles.png';
export const NEW_TILES_COLUMNS = 16;

/** The new tiles read back: packed as TILES.16 is (two EGA pixels a byte, the left high), at Ultima IV's numbers. */
export interface NewTiles {
  tiles: Uint8Array;
  /** The tiles the sheet has a drawing for. */
  drawn: ReadonlySet<number>;
}

/** The EGA colour nearest (r, g, b). */
function nearest(r: number, g: number, b: number): number {
  let best = 0;
  let least = Infinity;
  EGA_PALETTE.forEach((c, i) => {
    const d = ((c >> 16) - r) ** 2 + (((c >> 8) & 0xff) - g) ** 2 + ((c & 0xff) - b) ** 2;
    if (d < least) [best, least] = [i, d];
  });
  return best;
}

/** The sheet (RGBA, `width` wide) read back: a tile with any pixel not clear is drawn, packed at its number. */
export function newTilesFrom(rgba: Uint8Array, width: number): NewTiles {
  const tiles = new Uint8Array(256 * 128);
  const drawn = new Set<number>();
  const height = rgba.length / 4 / width;
  for (let t = 0; t < 256; t++) {
    const [ox, oy] = [(t % NEW_TILES_COLUMNS) * 16, Math.floor(t / NEW_TILES_COLUMNS) * 16];
    if (ox + 16 > width || oy + 16 > height) continue;
    let any = false;
    for (let i = 0; i < 256 && !any; i++) any = rgba[((oy + (i >> 4)) * width + ox + (i & 15)) * 4 + 3] >= 128;
    if (!any) continue;
    drawn.add(t);
    for (let i = 0; i < 256; i++) {
      const o = ((oy + (i >> 4)) * width + ox + (i & 15)) * 4;
      const v = rgba[o + 3] < 128 ? 0 : nearest(rgba[o], rgba[o + 1], rgba[o + 2]);
      tiles[t * 128 + (i >> 1)] |= i & 1 ? v : v << 4;
    }
  }
  return { tiles, drawn };
}
