import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ART_MAP } from '../../src/u4/ui/artMap.ts';
import { NEW_TILES_FILE, newTilesFrom } from '../../src/u4/ui/newArt.ts';
import { drawNewTiles, mirror } from '../../tools/art/u4newTiles.ts';
import { decodePng } from '../../tools/png.ts';
import { u4Files } from './helpers.ts';

/**
 * The new art (plan 8f): every tile Ultima V has no art for, drawn by code (tools/art/u4newTiles.ts) and shipped as
 * public/graphics/u4-new-tiles.png (tools/art/u4art.ts). Only the last block reads a game file (the player's SHAPES.EGA).
 */

const graphic = (file: string): Uint8Array => new Uint8Array(readFileSync(new URL(`../../public/graphics/${file}`, import.meta.url)));
const hex = (t: number): string => `0x${t.toString(16)}`;
const fresh = ART_MAP.filter((r) => r.source.kind === 'new').map((r) => r.u4);
const tiles = drawNewTiles();
const tile = (t: number): Uint8Array => tiles.get(t)!;
const at = (t: number, x: number, y: number): number => tile(t)[y * 16 + x];
const edge = (t: number): number[] => Array.from({ length: 16 }, (_, i) => [at(t, i, 0), at(t, i, 15), at(t, 0, i), at(t, 15, i)]).flat();
const differ = (a: number, b: number): boolean => tile(a).some((v, i) => v !== tile(b)[i]);
/** Furniture and opaque pieces: the castle, the rails, the hull, the boards - every other new tile a figure or a thing lifted whole. */
const HULL = [0x31, 0x32, 0x33, 0x34, 0x48];

describe('the new tiles drawn', () => {
  it('draws every `new` row of the map, and nothing the map does not call new', () => {
    expect([...tiles.keys()].sort((a, b) => a - b)).toEqual(fresh);
  });

  it("draws each in the EGA's sixteen colours, sixteen by sixteen", () => {
    for (const [t, px] of tiles) {
      expect(px, hex(t)).toHaveLength(256);
      expect(
        px.every((v) => v >= 0 && v < 16),
        hex(t),
      ).toBe(true);
    }
  });

  it('gives each figure and thing black at its edge to be lifted off, and something drawn', () => {
    for (const t of fresh) {
      expect(
        tile(t).some((v) => v !== 0),
        hex(t),
      ).toBe(true);
      if (!HULL.includes(t) && !(t >= 0x7a && t <= 0x7d)) expect(edge(t), hex(t)).toContain(0);
    }
  });

  it('draws the hull whole, its sea drawn in: no black at its edge for the ground to show through', () => {
    for (const t of HULL) expect(edge(t), hex(t)).not.toContain(0);
  });

  it('gives each four-frame creature its four frames, its first two different, and each two-frame row two', () => {
    for (let t = 0x90; t < 0x100; t += 4) {
      if (!fresh.includes(t)) continue;
      for (let f = 0; f < 4; f++) expect(tiles.has(t + f), hex(t + f)).toBe(true);
      expect(differ(t, t + 1), hex(t)).toBe(true);
    }
    for (const t of [0x5c, 0x84, 0x8e]) expect(differ(t, t + 1), hex(t)).toBe(true);
  });

  it('lays the plain board so a row of boards is one, and closes its ends where the map says', () => {
    const column = (t: number, x: number): number[] => Array.from({ length: 16 }, (_, y) => at(t, x, y));
    expect(column(0x7a, 0)).toEqual(column(0x7a, 15));
    expect(column(0x7b, 15)).not.toEqual(column(0x7b, 0)); // closed on the right
    expect(column(0x7c, 0)).not.toEqual(column(0x7c, 15)); // closed on the left
    expect(column(0x7d, 0)).toEqual(column(0x7c, 0));
    expect(column(0x7d, 15)).toEqual(column(0x7b, 15));
  });

  it('ships them as drawn: the committed sheet read back is drawNewTiles() (else run tools/art/u4art.ts)', () => {
    const png = decodePng(graphic(NEW_TILES_FILE));
    const back = newTilesFrom(png.data, png.width);
    expect(
      [...back.drawn].sort((a, b) => a - b),
      'run tools/art/u4art.ts',
    ).toEqual(fresh);
    for (const t of fresh) {
      const packed = back.tiles.subarray(t * 128, t * 128 + 128);
      const px = Array.from({ length: 256 }, (_, i) => (i & 1 ? packed[i >> 1] & 15 : packed[i >> 1] >> 4));
      expect(px, `${hex(t)}: run tools/art/u4art.ts`).toEqual([...tile(t)]);
    }
  });
});

describe("the new tiles are not 1985's", () => {
  it("matches no tile of the player's SHAPES.EGA, nor its mirror, and shares under half its drawn pixels with it", () => {
    const shapes = u4Files().get('SHAPES.EGA');
    for (const t of fresh) {
      const old = Uint8Array.from({ length: 256 }, (_, i) => (shapes[t * 128 + (i >> 1)] >> (i & 1 ? 0 : 4)) & 15);
      for (const theirs of [old, mirror(old)]) {
        const drawn = [...tile(t).keys()].filter((i) => tile(t)[i] !== 0 || theirs[i] !== 0);
        const same = drawn.filter((i) => tile(t)[i] === theirs[i]).length;
        expect(same, hex(t)).toBeLessThan(drawn.length / 2);
      }
    }
  });
});
