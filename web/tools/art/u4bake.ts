/**
 * u4bake.ts
 *
 * The bake for Ultima IV's Remastered look (docs/u4-remastered-audit.md section 3): what of Ultima V's own art Ultima
 * IV draws in it, taken from the developer's Ultima V files at development time, so the app and its build read no
 * Ultima V file. Ultima IV's own art is never read here. A tile Ultima V has no art for is new art (the map's `new`
 * rows), drawn by code and written by its own tool beside this one, `npm run u4art` (tools/art/u4art.ts: no game file
 * needed); where that sheet has none, the player's own, lifted from their SHAPES.EGA as the game runs (u4/ui/remastered.ts).
 *
 *   npm run u4bake
 *
 * Inputs: ../gamedata/ultima5/ (gamedata/README.md) - TILES.16; DATA.OVL, DNG1-3.16, ITEMS.16 and MON0-7.16 for the
 * corridor - and public/graphics/standard-tiles.json (what the Standard sheet draws under a tile).
 *
 * Steps and outputs, in public/graphics/:
 *   1. u4-u5-tiles.png - the TILES.16 tiles the map points at, what drawing them reads and the walking figures the
 *      mirror walks, every frame (u4/ui/remastered.ts shippedTiles, MIRROR_FIGURES), each at its Ultima V place (32
 *      tiles to a row of 16 pixels, 512 by 256), as EGA colours in an indexed PNG; every other tile clear. Decision 3(a): no other tile of Ultima V's is shipped.
 *   2. u4-u5-dungeon.png - the corridor's pieces Ultima IV's cells can draw (u4/ui/corridorArt.ts corridorPiece), each
 *      at its place in a skin's sheet (ui/skins.ts PIECES), as EGA colours, clear where its mask is; the rest clear.
 *   3. u4-u5-dungeon.json - the corridor's tables, DATA.OVL's bytes from 0x2E26 to 0x2F2F, as numbers.
 *
 * A change of mind about a tile's art is one row and one command:
 *   1. Edit the tile's line in web/src/u4/ui/artMap.ts - its source (`u5 <tile>`, `sheet <tile>`, `own`, `new`,
 *      `plate <glyph>`) and its note. No other file names a tile's source: the loader, the stand-ins' cells and the dev
 *      pages all follow the table.
 *   2. Run `npm run u4bake` (needs ../gamedata/ultima5). Only a row moved to or from an Ultima V tile changes the
 *      outputs; an `own`, `new` or `plate` row needs no bake, but baking again is harmless. A `new` row is drawn in
 *      tools/art/u4newTiles.ts and written by `npm run u4art` (tools/art/u4art.ts, its header says how).
 *   3. Look at it on the dev page (`npm run dev`, then /u4tiles.html; "rows to check" or "new art"), the new art on
 *      /u4newart.html.
 * Then the tests check it: tests/u4/artMap.test.ts that the table still holds the map's rules (a stand-in only where
 * Ultima V has no art or a ruling says so, a figure's frames one Ultima V figure's, a `u5` tile one the derive draws);
 * tests/u4/remastered.test.ts, with no Ultima V file, that the baked sheet ships exactly the tiles the table needs (it
 * fails naming them until step 2 is run) and every tile draws; tests/u4/u4bake.test.ts, with Ultima V's files, that
 * the bake run again matches what is committed and each tile draws from the shipped tiles as from the whole TILES.16.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { DataOvl } from '../../src/data/dataOvl.ts';
import { GameFiles } from '../../src/data/files.ts';
import { loadResource, picture } from '../../src/data/images.ts';
import { lzwDecompress } from '../../src/data/lzw.ts';
import { EGA_PALETTE } from '../../src/data/tiles.ts';
import { PIECES, SKIN_SHEET_H, SKIN_SHEET_W } from '../../src/ui/skins.ts';
import type { Manifest } from '../../src/ui/standardArt.ts';
import { CORRIDOR_FILES, TABLES_FROM, TABLES_TO, corridorPiece, type CorridorTables } from '../../src/u4/ui/corridorArt.ts';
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

/** Step 2: the corridor's sheet, from the .16 files as `expanded` gives them (loadResource's: LZW undone). */
export function bakeCorridor(expanded: (name: string) => Uint8Array): Buffer {
  const px = new Uint8Array(SKIN_SHEET_W * SKIN_SHEET_H).fill(CLEAR);
  for (const p of PIECES) {
    if (!corridorPiece(p.file, p.i)) continue;
    const v = picture(expanded(`${p.file}.16`), p.i);
    if (!v || v.width !== p.w || v.height !== p.h) throw new Error(`${p.file}.16 piece ${p.i} is not ${p.w} by ${p.h}`);
    for (let y = 0; y < p.h; y++)
      for (let x = 0; x < p.w; x++) {
        if (v.mask && v.mask.bits[y * v.mask.stride + (x >> 3)] & (0x80 >> (x & 7))) continue;
        const b = v.pixels[y * v.stride + (x >> 1)];
        px[(p.y + y) * SKIN_SHEET_W + p.x + x] = x & 1 ? b & 15 : b >> 4;
      }
  }
  return encodeIndexed(SKIN_SHEET_W, SKIN_SHEET_H, px, EGA_PALETTE);
}

/** Step 3: the corridor's tables. */
export function bakeTables(ovl: DataOvl): CorridorTables {
  return { from: TABLES_FROM, bytes: [...ovl.bytes(TABLES_FROM, TABLES_TO - TABLES_FROM)] };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const u5 = (name: string): Uint8Array => new Uint8Array(readFileSync(U5 + name));
  const manifest = JSON.parse(readFileSync(GRAPHICS + 'standard-tiles.json', 'utf8')) as Manifest;
  const ship = shippedTiles(manifest);
  const tilesPng = bakeTiles(lzwDecompress(u5('TILES.16')), ship);
  writeFileSync(GRAPHICS + 'u4-u5-tiles.png', tilesPng);
  console.log(`u4-u5-tiles.png: ${ship.length} of TILES.16's 512 tiles, ${tilesPng.length} bytes`);
  const names = ['DATA.OVL', ...CORRIDOR_FILES.map((f) => `${f}.16`)];
  const files = new GameFiles(names.map((n) => [n, u5(n)] as [string, Uint8Array]));
  const ovl = new DataOvl(u5('DATA.OVL'));
  const dungeonPng = bakeCorridor((name) => loadResource(files, ovl, name));
  writeFileSync(GRAPHICS + 'u4-u5-dungeon.png', dungeonPng);
  const shipped = PIECES.filter((p) => corridorPiece(p.file, p.i)).length;
  console.log(`u4-u5-dungeon.png: ${shipped} of the corridor's ${PIECES.length} pieces, ${dungeonPng.length} bytes`);
  const json = `${JSON.stringify(bakeTables(ovl))}\n`;
  writeFileSync(GRAPHICS + 'u4-u5-dungeon.json', json);
  console.log(`u4-u5-dungeon.json: DATA.OVL 0x${TABLES_FROM.toString(16)}-0x${(TABLES_TO - 1).toString(16)}, ${json.length} bytes`);
}
