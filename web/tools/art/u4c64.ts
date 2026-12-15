/**
 * u4c64.ts
 *
 * Ultima IV's C64 tiles as a sheet the C64 look ships (public/graphics/c64-u4-tiles.png; plan 10c,
 * `docs/u4-looks-audit.md` §1 "The C64", the owner's answer 1(a)): `npm run u4c64 [-- <Program side .d64>]`.
 *
 * Input: the developer's C64 disk image of the Program side (side 1: its first byte is its disk number, 1), by default
 * gamedata/other/"Ultima IV - Quest of the Avatar - Disk 1.d64". The disks have no usable directory (the game loads by
 * track and sector); where each file lies is the C64 remaster's `files/filemap.txt` (reference/u4remastered):
 * `tile` at 0x16700 (0x2000 bytes, loaded at $B000) and `gtab` at 0x12F00 (loaded at $E000), whose 256 bytes at $E1B0
 * are each tile's colour.
 *
 * Steps: (1) the tiles - each 16 by 16 in the C64's hi-res, one bit a pixel, the high bit leftmost: a tile's top half at
 * tile * 16 (eight bytes its left 8 x 8 cell, eight its right), its bottom half 0x1000 on; (2) the colours - the high
 * nibble the colour of a lit pixel, the low nibble (0 in every one) the dark's; (3) the sheet - every tile in its colour on
 * black, in the C64's colours as Ultima V's C64 look has them (c64.ts C64, skins.ts C64_PALETTE), sixteen tiles a row in
 * the PC's order (the C64 numbers its tiles as the PC does). The four force fields' bits on the disk are what the game
 * left in memory (three of the four are empty): the C64 fills them at random every tick (SUBS's fillrand), so the sheet
 * draws one frame of that, from CONFIG.seed, and the look fills them anew as it plays (u4/ui/c64Look.ts).
 *
 * The title (the owner's, 2026-12-15): its picture `mnu0`, its creatures' frames `mnu1` and its colours `col0`, as
 * CONFIG.titleOut (c64TitleSheet) for the C64 look's title (u4/ui/c64Title.ts).
 *
 * Output: CONFIG.out, 256 x 256, RGBA, opaque. Re-run it after any change here: CONFIG is the one place the inputs are
 * named.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { encodePng, newImage, type Image } from '../png.ts';
import { C64 } from './c64.ts';
import { C64_TITLE_FILE } from '../../src/u4/ui/c64Look.ts';

/** What the tool reads and writes, and where: one change here and one run of `npm run u4c64`. */
export const CONFIG = {
  /** The Program side's file name in gamedata/other (the default input). */
  program: 'Ultima IV - Quest of the Avatar - Disk 1.d64',
  /** Its first byte: the side's disk number (filemap.txt `disk`). */
  diskId: 1,
  /** filemap.txt `tile` ($B000): the 256 tiles' bitmaps, 0x2000 bytes. */
  tiles: 0x16700,
  /** filemap.txt `gtab` ($E000) + 0x1B0: each tile's colour ($E1B0, the dungeon's `tilecolors0`), 256 bytes. */
  colours: 0x12f00 + 0x1b0,
  /** The tiles the C64 fills at random every tick (SUBS's animate_fields): the four force fields. */
  randomFilled: [0x44, 0x45, 0x46, 0x47],
  /** The sheet's frame of that random fill. */
  seed: 0x1985,
  /** Where the sheet goes. */
  out: '../../public/graphics/c64-u4-tiles.png',
  /** filemap.txt `mnu0` ($4000): the title's picture, a hi-res bitmap of 24 cell rows (0x1E00 bytes). */
  title: 0x18700,
  /** filemap.txt `mnu1` ($7400): the daemon's and the dragon's frames, the same. */
  titleFrames: 0x1a500,
  /** filemap.txt `col0` ($0400): the title's colours, its screen's 1000 cells (a lit pixel's the high nibble). */
  titleColours: 0x11e00,
  /** Where the title's sheet goes (u4/ui/c64Look.ts C64_TITLE_FILE). */
  titleOut: `../../public/graphics/${C64_TITLE_FILE}`,
} as const;

const N = 16;
const SIDE = 174848;

/** The 256 tiles, a pixel a byte (1 lit, 0 dark), 256 bytes a tile, row by row. */
export function c64Tiles(side: Uint8Array): Uint8Array {
  const out = new Uint8Array(256 * N * N);
  for (let t = 0; t < 256; t++)
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const byte = side[CONFIG.tiles + (y >> 3) * 0x1000 + t * 16 + (x >> 3) * 8 + (y & 7)];
        out[t * 256 + y * N + x] = (byte >> (7 - (x & 7))) & 1;
      }
  return out;
}

/** Each tile's colour: the colour of its lit pixels, 0-15 (on black). */
export function c64Colours(side: Uint8Array): Uint8Array {
  return side.slice(CONFIG.colours, CONFIG.colours + 256).map((c) => c >> 4);
}

/** The sheet: each tile in its colour on black, sixteen a row; the fields one frame of the C64's random fill. */
export function c64Sheet(side: Uint8Array): Image {
  if (side.length !== SIDE) throw new Error(`a C64 disk side is ${SIDE} bytes, not ${side.length}`);
  if (side[0] !== CONFIG.diskId) throw new Error(`this is disk ${side[0]}, not the Program side (disk ${CONFIG.diskId})`);
  const tiles = c64Tiles(side);
  const colours = c64Colours(side);
  let seed = CONFIG.seed;
  const coin = (): number => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) & 1;
  };
  for (const t of CONFIG.randomFilled) for (let i = 0; i < 256; i++) tiles[t * 256 + i] = coin();
  const img = newImage(16 * N, 16 * N);
  for (let t = 0; t < 256; t++)
    for (let i = 0; i < 256; i++) {
      const c = tiles[t * 256 + i] ? C64[colours[t]] : 0;
      const at = (((t >> 4) * N + (i >> 4)) * img.width + (t & 15) * N + (i & 15)) * 4;
      img.data.set([c >> 16, (c >> 8) & 0xff, c & 0xff, 0xff], at);
    }
  return img;
}

/**
 * A hi-res bitmap of 24 cell rows at `offset` as a 320 by 200 page, a pixel a byte (1 lit, 0 dark): a cell's eight
 * bytes its eight rows, the high bit leftmost, forty cells a row; the last cell row, not on the disk, dark.
 */
export function c64Bitmap(side: Uint8Array, offset: number): Uint8Array {
  const out = new Uint8Array(320 * 200);
  for (let i = 0; i < 0x1e00; i++) {
    const [cy, cx, r] = [Math.floor(i / 320), Math.floor((i % 320) / 8), i % 8];
    for (let k = 0; k < 8; k++) out[(cy * 8 + r) * 320 + cx * 8 + k] = (side[offset + i] >> (7 - k)) & 1;
  }
  return out;
}

/**
 * The title's sheet (u4/ui/c64Title.ts): rows 0-199 the title's picture (mnu0), 200-399 the creatures' frames (mnu1),
 * lit white on black; rows 400-424 its colours, a row a cell row and eight pixels a cell, each in its lit pixels'
 * colour (col0's high nibble; its dark ones are black in every cell).
 */
export function c64TitleSheet(side: Uint8Array): Image {
  if (side.length !== SIDE || side[0] !== CONFIG.diskId) throw new Error('not the Program side');
  const img = newImage(320, 425);
  const put = (i: number, c: number): void => img.data.set([c >> 16, (c >> 8) & 0xff, c & 0xff, 0xff], i * 4);
  const pages = [c64Bitmap(side, CONFIG.title), c64Bitmap(side, CONFIG.titleFrames)];
  pages.forEach((p, k) => p.forEach((v, i) => put(k * 320 * 200 + i, v ? 0xffffff : 0)));
  for (let cell = 0; cell < 1000; cell++)
    for (let k = 0; k < 8; k++)
      put(320 * 400 + Math.floor(cell / 40) * 320 + (cell % 40) * 8 + k, C64[side[CONFIG.titleColours + cell] >> 4]);
  return img;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const path = process.argv[2] ?? fileURLToPath(new URL(`../../../gamedata/other/${CONFIG.program}`, import.meta.url));
  const out = new URL(CONFIG.out, import.meta.url);
  const side = new Uint8Array(readFileSync(path));
  writeFileSync(out, encodePng(c64Sheet(side)));
  console.log(`${fileURLToPath(out)}: 256 tiles from ${path}`);
  const titleOut = new URL(CONFIG.titleOut, import.meta.url);
  writeFileSync(titleOut, encodePng(c64TitleSheet(side)));
  console.log(`${fileURLToPath(titleOut)}: the title's pages and colours`);
}
