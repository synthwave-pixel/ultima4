/**
 * remastered.ts
 *
 * Ultima IV in the Remastered look (docs/u4-remastered-audit.md sections 1-3): Ultima V's Standard art made from
 * Ultima V's tiles as the bake ships them (tools/art/u4remastered.ts: public/graphics/u4-u5-tiles.png) and from the
 * player's own Ultima IV tiles where Ultima V has none, as the map (artMap.ts) says. Everything Ultima V's Remastered
 * does to its own tiles - lifted off their ground, toned, the shores and the worn earth painted from the map - is done
 * by its own machinery (ui/standardArt.ts, ui/originals.ts), here as there.
 */

import { EGA_PALETTE } from '../../data/tiles.ts';
import type { Manifest } from '../../ui/standardArt.ts';
import { ART_MAP, type ArtRow } from './artMap.ts';

/**
 * What deriving and drawing a mapped tile reads besides itself, by Ultima V's numbers: the grounds an original is
 * lifted off (originals.ts GROUNDS: the brick floor, the grass, the desert, the mountains, the wood floor, the hex
 * floor; the grass again for the land's own grass, grassOf) and the waters the map's painters take every shore from
 * (standardArt.ts SHARED).
 */
export const READS: readonly number[] = [0x01, 0x02, 0x03, 0x05, 0x07, 0x0c, 0x40, 0x44, 0x45];

/** What StandardArt.useOriginals lays under a tile, besides the sheet's manifest: the pier's water, the bridges' rivers. */
const ORIGINALS_UNDER: Readonly<Record<number, number>> = { 0x47: 0x02, 0x6a: 0x60, 0x6b: 0x61 };

/**
 * The TILES.16 tiles the bake ships (decision 3(a)): those the map points at (`u5` rows), what deriving them reads
 * (READS), and every tile drawn under one of them (the manifest's `under`, useOriginals' own), followed down - sorted.
 */
export function shippedTiles(manifest: Manifest, map: readonly ArtRow[] = ART_MAP): number[] {
  const ship = new Set<number>(READS);
  for (const r of map) if (r.source.kind === 'u5') ship.add(r.source.tile);
  const under = (t: number): number | undefined => ORIGINALS_UNDER[t] ?? manifest.under?.[String(t)];
  for (const t of [...ship]) for (let u = under(t); u !== undefined && !ship.has(u); u = under(u)) ship.add(u);
  return [...ship].sort((a, b) => a - b);
}

/** The baked sheet's layout: Ultima V's 512 tiles, 32 to a row of 16 pixels. */
const COLUMNS = 32;
const N = 16;

/** Whether tile `t`'s pixel (x, y) of the sheet (RGBA, `width` wide) is clear: a tile not shipped. */
const clearAt = (rgba: Uint8Array, width: number, t: number, x: number, y: number): boolean =>
  rgba[(((t >> 5) * N + y) * width + (t % COLUMNS) * N + x) * 4 + 3] < 128;

/** The tiles the baked sheet (RGBA, `width` wide) ships: those not clear. */
export function shippedIn(rgba: Uint8Array, width: number): number[] {
  const out: number[] = [];
  for (let t = 0; t < 512; t++) if (!clearAt(rgba, width, t, 0, 0)) out.push(t);
  return out;
}

/** The EGA colour nearest (r, g, b): the browser may hand the sheet's colours back a step off. */
function nearestEga(r: number, g: number, b: number): number {
  let best = 0;
  let least = Infinity;
  EGA_PALETTE.forEach((c, i) => {
    const d = ((c >> 16) - r) ** 2 + (((c >> 8) & 0xff) - g) ** 2 + ((c & 0xff) - b) ** 2;
    if (d < least) [best, least] = [i, d];
  });
  return best;
}

/**
 * The baked sheet (RGBA, `width` wide) as TILES.16 is when expanded: 512 tiles of 128 bytes, two EGA pixels a byte,
 * the left in the high nibble - a tile not shipped all nought - so Ultima V's machinery reads it as it reads its own.
 */
export function bakedTiles(rgba: Uint8Array, width: number): Uint8Array {
  const out = new Uint8Array(512 * 128);
  for (let t = 0; t < 512; t++) {
    if (clearAt(rgba, width, t, 0, 0)) continue;
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const o = (((t >> 5) * N + y) * width + (t % COLUMNS) * N + x) * 4;
        const v = nearestEga(rgba[o], rgba[o + 1], rgba[o + 2]);
        out[t * 128 + y * 8 + (x >> 1)] |= x & 1 ? v : v << 4;
      }
  }
  return out;
}
