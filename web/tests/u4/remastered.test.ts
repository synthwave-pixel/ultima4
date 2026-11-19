import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Manifest } from '../../src/ui/standardArt.ts';
import { ART_MAP } from '../../src/u4/ui/artMap.ts';
import { READS, bakedTiles, shippedIn, shippedTiles } from '../../src/u4/ui/remastered.ts';
import { decodePng } from '../../tools/png.ts';

/**
 * Ultima IV's Remastered art as the app makes it, from what the repository ships alone: the baked sheets in
 * public/graphics (tools/art/u4remastered.ts) and the player's own Ultima IV files - no Ultima V file is read.
 */

const graphic = (file: string): Uint8Array => new Uint8Array(readFileSync(new URL(`../../public/graphics/${file}`, import.meta.url)));
const manifest = JSON.parse(new TextDecoder().decode(graphic('standard-tiles.json'))) as Manifest;
const hex = (ts: number[]): string => ts.map((t) => t.toString(16)).join(' ');

describe('the TILES.16 tiles the bake ships (decision 3(a))', () => {
  it('ships exactly the tiles the map points at and what drawing them reads', () => {
    const sheet = decodePng(graphic('u4-u5-tiles.png'));
    const [want, got] = [shippedTiles(manifest), shippedIn(sheet.data, sheet.width)];
    const differ = [...want.filter((t) => !got.includes(t)), ...got.filter((t) => !want.includes(t))];
    expect(differ, `the baked tiles differ from the map's at ${hex(differ)}: npm run u4remastered`).toEqual([]);
  });

  it('follows a tile to the tiles drawn under it, and ships what deriving any reads', () => {
    const ship = shippedTiles(manifest);
    expect(ship).toContain(0x1d); // the bridge
    expect(ship).toContain(0x02); // the water under it (standard-tiles.json under)
    for (const t of READS) expect(ship).toContain(t);
    expect(ship).not.toContain(0x110);
  });

  it('ships a tile a row is changed to', () => {
    const moved = ART_MAP.map((r) => (r.u4 === 0x14 ? { ...r, source: { kind: 'u5' as const, tile: 0x110 } } : r));
    expect(shippedTiles(manifest, moved)).toContain(0x110);
  });
});

describe('the baked sheet unpacked', () => {
  const blank = (): Uint8Array => new Uint8Array(512 * 256 * 4);
  it('takes each pixel to its nearest EGA colour, as TILES.16 packs it', () => {
    const rgba = blank();
    rgba.set([0x5a, 0x55, 0xff, 0xff], 0); // tile 0's first pixel, a step off light blue
    rgba.set([0xff, 0xff, 0xff, 0xff], 4); // its second, white
    const tiles = bakedTiles(rgba, 512);
    expect(tiles).toHaveLength(512 * 128);
    expect(tiles[0]).toBe(0x9f);
  });

  it('leaves a clear tile unshipped: its bytes nought, not in shippedIn', () => {
    const rgba = blank();
    rgba.set([0, 0, 0, 0xff], (16 * 512 + 16) * 4); // tile 33's first pixel, black and opaque
    expect(shippedIn(rgba, 512)).toEqual([33]);
    expect(bakedTiles(rgba, 512).every((b) => b === 0)).toBe(true);
  });
});
