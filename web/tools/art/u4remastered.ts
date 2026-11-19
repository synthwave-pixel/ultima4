/**
 * u4remastered.ts
 *
 * The bake for Ultima IV's Remastered look (docs/u4-remastered-audit.md section 3): what of Ultima V's own art Ultima
 * IV draws in it, taken from the developer's Ultima V files at development time, so the app and its build read no
 * Ultima V file. Ultima IV's own art is never read here: a tile Ultima V has no art for is the player's own, lifted
 * from their SHAPES.EGA as the game runs (u4/ui/remastered.ts).
 *
 *   npm run u4remastered
 *
 * Inputs: ../gamedata/ultima5/ (gamedata/README.md) - TILES.16; DATA.OVL, DNG1-3.16, ITEMS.16 and MON0-7.16 for the
 * corridor - and public/graphics/standard-tiles.json (what the Standard sheet draws under a tile).
 *
 * Steps and outputs, in public/graphics/:
 *   1. u4-u5-tiles.png - the TILES.16 tiles the map points at and what drawing them reads (u4/ui/remastered.ts
 *      shippedTiles), each at its Ultima V place (32 tiles to a row of 16 pixels, 512 by 256), as EGA colours in an
 *      indexed PNG; every other tile clear. Decision 3(a): no other tile of Ultima V's is shipped.
 *
 * To change a tile's art: edit its line in web/src/u4/ui/artMap.ts, run `npm run u4remastered`, and look at it on the
 * dev page (`npm run dev`, then /u4tiles.html). The tests hold the bake to the map: tests/u4/remastered.test.ts fails,
 * naming the tiles, until a changed map is baked again; tests/u4/u4remasteredBake.test.ts re-runs the bake.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { lzwDecompress } from '../../src/data/lzw.ts';
import { EGA_PALETTE } from '../../src/data/tiles.ts';
import type { Manifest } from '../../src/ui/standardArt.ts';
import { shippedTiles } from '../../src/u4/ui/remastered.ts';

const U5 = fileURLToPath(new URL('../../../gamedata/ultima5/', import.meta.url));
const GRAPHICS = fileURLToPath(new URL('../../public/graphics/', import.meta.url));

/** The tiles sheet: Ultima V's 512 tiles, 32 to a row of 16 pixels. */
export const TILE_SHEET_W = 512;
export const TILE_SHEET_H = 256;
/** The clear index of an indexed sheet, after the EGA's sixteen. */
export const CLEAR = 16;

function chunk(type: string, body: Uint8Array): Buffer {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(body.length);
  head.write(type, 4, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), body])) >>> 0);
  return Buffer.concat([head, body, crc]);
}

/**
 * An indexed PNG, a byte a pixel (`px`, row by row): `palette`'s colours (0xRRGGBB), and after them one more, clear -
 * what `px` holds where nothing is.
 */
export function encodeIndexed(width: number, height: number, px: Uint8Array, palette: readonly number[]): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bits a pixel
  ihdr[9] = 3; // indexed
  const plte = Buffer.alloc((palette.length + 1) * 3);
  palette.forEach((c, i) => plte.set([c >> 16, (c >> 8) & 0xff, c & 0xff], i * 3));
  const trns = Buffer.alloc(palette.length + 1, 0xff);
  trns[palette.length] = 0;
  const raw = Buffer.alloc((width + 1) * height);
  for (let y = 0; y < height; y++) raw.set(px.subarray(y * width, y * width + width), y * (width + 1) + 1);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('PLTE', plte),
    chunk('tRNS', trns),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', new Uint8Array()),
  ]);
}

/** Step 1: the tiles sheet, `ship`'s tiles of TILES.16 (expanded, `tiles`) at their places, the rest clear. */
export function bakeTiles(tiles: Uint8Array, ship: readonly number[]): Buffer {
  const px = new Uint8Array(TILE_SHEET_W * TILE_SHEET_H).fill(CLEAR);
  for (const t of ship)
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) {
        const b = tiles[t * 128 + y * 8 + (x >> 1)];
        px[((t >> 5) * 16 + y) * TILE_SHEET_W + (t & 31) * 16 + x] = x & 1 ? b & 15 : b >> 4;
      }
  return encodeIndexed(TILE_SHEET_W, TILE_SHEET_H, px, EGA_PALETTE);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const u5 = (name: string): Uint8Array => new Uint8Array(readFileSync(U5 + name));
  const manifest = JSON.parse(readFileSync(GRAPHICS + 'standard-tiles.json', 'utf8')) as Manifest;
  const ship = shippedTiles(manifest);
  const tilesPng = bakeTiles(lzwDecompress(u5('TILES.16')), ship);
  writeFileSync(GRAPHICS + 'u4-u5-tiles.png', tilesPng);
  console.log(`u4-u5-tiles.png: ${ship.length} of TILES.16's 512 tiles, ${tilesPng.length} bytes`);
}
