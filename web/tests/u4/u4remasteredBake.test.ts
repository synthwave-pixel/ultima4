import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { lzwDecompress } from '../../src/data/lzw.ts';
import type { Manifest } from '../../src/ui/standardArt.ts';
import { bakedTiles, shippedTiles } from '../../src/u4/ui/remastered.ts';
import { decodePng } from '../../tools/png.ts';
import { bakeTiles } from '../../tools/art/u4remastered.ts';

/**
 * The bake (tools/art/u4remastered.ts) run again on the developer's Ultima V files (../gamedata/ultima5) and held
 * against what is committed in public/graphics. Skipped where Ultima V's files are not to hand.
 */

const U5 = new URL('../../../gamedata/ultima5/', import.meta.url);
const have = existsSync(new URL('TILES.16', U5));
const u5 = (name: string): Uint8Array => new Uint8Array(readFileSync(new URL(name, U5)));
const graphic = (file: string): Uint8Array => new Uint8Array(readFileSync(new URL(`../../public/graphics/${file}`, import.meta.url)));

describe.skipIf(!have)("the bake, from the developer's Ultima V", () => {
  const manifest = JSON.parse(new TextDecoder().decode(graphic('standard-tiles.json'))) as Manifest;
  const tiles16 = have ? lzwDecompress(u5('TILES.16')) : new Uint8Array();

  it('bakes the tiles sheet as it is committed', () => {
    const again = decodePng(bakeTiles(tiles16, shippedTiles(manifest)));
    const committed = decodePng(graphic('u4-u5-tiles.png'));
    expect([again.width, again.height]).toEqual([committed.width, committed.height]);
    expect(Buffer.from(again.data).equals(Buffer.from(committed.data))).toBe(true);
  });

  it("unpacks to TILES.16's own bytes for each shipped tile, nought for the rest", () => {
    const sheet = decodePng(graphic('u4-u5-tiles.png'));
    const baked = bakedTiles(sheet.data, sheet.width);
    const ship = new Set(shippedTiles(manifest));
    for (let t = 0; t < 512; t++) {
      const want = ship.has(t) ? tiles16.subarray(t * 128, t * 128 + 128) : new Uint8Array(128);
      expect(Buffer.from(baked.subarray(t * 128, t * 128 + 128)).equals(Buffer.from(want)), `tile 0x${t.toString(16)}`).toBe(true);
    }
  });
});
