/**
 * u4apple2.ts
 *
 * Ultima IV's Apple II tiles as sheets the app ships (plan 10b; `docs/u4-looks-audit.md` §1, the owner's answer 1(a):
 * made from the developer's disks, as Ultima V's Apple sheets are - tools/art/apple2.ts), for the looks Apple Color,
 * Apple //e and Apple //c (u4/ui/apple2Look.ts). The player needs none of it.
 *
 *   npm run u4apple2 [-- <the 4am crack's folder of four .dsk sides, or its .zip>]
 *   (from web/; node --import ./tools/node-ts.mjs tools/art/u4apple2.ts)
 *
 * Input: the 4am crack of Ultima IV for the Apple II, its four DOS 3.3 sides (A Program, B Towne, C Britannia,
 * D Underworld; 140K each, DOS order), by default gamedata/other/apple2/Ultima IV (4am crack)/; the side letter is
 * read from each file's name ("side A - Program.dsk").
 * Steps:
 *   1. The Program side's catalogue (track 17: the VTOC, then the catalogue's sectors, each file's track/sector lists)
 *      gives SHP0 and SHP1, binary files loaded at 0xD000 (the language card's two banks), 4096 bytes each past their
 *      address and length. The names on the Program side carry a control character (Ctrl-A after the first letter,
 *      as u4remasteredA2's extract_files.py strips); it is dropped.
 *   2. Each tile `t`'s line `y` is SHP0[y * 256 + t] (the left seven pixels) and SHP1[y * 256 + t] (the right seven),
 *      the low bit of a byte its leftmost pixel and its high bit the palette (SUBS.s's tilemap, include/tables.i).
 *   3. Every one of Ultima IV's 256 tiles is drawn from the Apple tile the map gives (u4/ui/apple2Map.ts
 *      APPLE_TILE_OF: the same number, as all the machines number them, but where TILE_OVERRIDES says).
 * Outputs, in public/graphics/ (14 by 16 a tile, 32 to a row: 448 by 128, opaque):
 *   - apple2-u4-tiles.png: each tile as a colour monitor showed it (apple2Map.ts hiresRow: Ultima V's rule).
 *   - apple2-u4-mono.png: each tile's lit bits white on black, as a monochrome monitor showed it; the //e's and //c's
 *     looks tint it green and white at run time (as Ultima V's apple2-u5-mono.png).
 *   - apple2-u4-title.png: the title's two hi-res pages from the Program side, BGND (its picture) above ANIM (the
 *     creatures' frames), 280 by 384, a pixel black, white (lit, palette 0) or yellow (lit, palette 1): the Apple
 *     looks' title (u4/ui/apple2Title.ts), in the Apple's colours or a monitor's tint at run time.
 *
 * To change which Apple tile draws one of Ultima IV's: add it to TILE_OVERRIDES in u4/ui/apple2Map.ts and run this
 * tool. tests/u4/u4apple2.test.ts checks the committed sheets are what the tool makes from the disks (where the disks
 * are) and that they are whole and in the Apple's colours (always). The line dungeon's tables are DNGD's on the
 * Underworld side (u4/game/apple2Lines.ts), checked against it by tests/u4/apple2Lines.test.ts.
 */

import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { unzipSync } from 'fflate';
import {
  APPLE2_MONO_FILE,
  APPLE2_TILES_FILE,
  APPLE2_TITLE_FILE,
  APPLE_COLUMNS,
  APPLE_H,
  APPLE_TILE_OF,
  APPLE_W,
  bitsOf,
  hiresRow,
  TITLE_HIGH,
} from '../../src/u4/ui/apple2Map.ts';
import { encodePng, newImage, type Image } from '../png.ts';

/** The developer's copy: the 4am crack's four sides, as gamedata/README.md keeps them. */
export const DEFAULT_DISKS = fileURLToPath(new URL('../../../gamedata/other/apple2/Ultima IV (4am crack)', import.meta.url));

const SECTOR = 256;

/** A file in a DOS 3.3 catalogue: its name (control characters dropped), type byte, and its sectors as read. */
export interface Dos33File {
  name: string;
  type: number;
  data: Uint8Array;
}

/** The files of a DOS 3.3 image (DOS order, 35 tracks of 16 sectors): the VTOC at track 17 sector 0 names the catalogue. */
export function dos33Catalog(image: Uint8Array): Dos33File[] {
  const sector = (t: number, s: number): Uint8Array => image.subarray((t * 16 + s) * SECTOR, (t * 16 + s + 1) * SECTOR);
  const files: Dos33File[] = [];
  const vtoc = sector(17, 0);
  const seen = new Set<number>();
  for (let [t, s] = [vtoc[1], vtoc[2]]; t && !seen.has(t * 16 + s); ) {
    seen.add(t * 16 + s);
    const cat = sector(t, s);
    for (let i = 0; i < 7; i++) {
      const e = cat.subarray(0x0b + i * 35, 0x0b + (i + 1) * 35);
      if (e[0] === 0 || e[0] === 0xff) continue; // never used, or deleted
      const name = String.fromCharCode(...[...e.subarray(3, 33)].map((b) => b & 0x7f).filter((c) => c >= 0x20)).trimEnd();
      // The track/sector lists: each a sector of pairs from 0x0C, the next list at bytes 1-2.
      const parts: (Uint8Array | null)[] = [];
      const lists = new Set<number>();
      for (let [lt, ls] = [e[0], e[1]]; lt && !lists.has(lt * 16 + ls); ) {
        lists.add(lt * 16 + ls);
        const list = sector(lt, ls);
        for (let k = 0x0c; k < SECTOR; k += 2) parts.push(list[k] || list[k + 1] ? sector(list[k], list[k + 1]) : null);
        [lt, ls] = [list[1], list[2]];
      }
      while (parts.length && parts[parts.length - 1] === null) parts.pop();
      const data = new Uint8Array(parts.length * SECTOR);
      parts.forEach((p, k) => p && data.set(p, k * SECTOR));
      files.push({ name, type: e[2], data });
    }
    [t, s] = [cat[1], cat[2]];
  }
  return files;
}

/** A binary file of the image by name: its bytes past the address and length that start it, `length` of them; null if none. */
export function dos33Binary(image: Uint8Array, name: string): Uint8Array | null {
  const f = dos33Catalog(image).find((e) => e.name === name);
  if (!f) return null;
  const length = f.data[2] | (f.data[3] << 8);
  return f.data.slice(4, 4 + length);
}

/** The four sides by their letter, from a folder of .dsk images or a .zip of them. */
export function diskSides(path: string): Map<string, Uint8Array> {
  const named: [string, Uint8Array][] = path.toLowerCase().endsWith('.zip')
    ? Object.entries(unzipSync(new Uint8Array(readFileSync(path))))
    : readdirSync(path)
        .filter((f) => statSync(join(path, f)).isFile())
        .map((f) => [f, new Uint8Array(readFileSync(join(path, f)))]);
  const sides = new Map<string, Uint8Array>();
  for (const [name, bytes] of named) {
    const side = /side ([A-D])\b.*\.dsk$/i.exec(name);
    if (side) sides.set(side[1].toUpperCase(), bytes);
  }
  return sides;
}

/** Tile `t`'s sixteen lines: [SHP0's byte, SHP1's byte] each. */
export function appleTileBytes(shp0: Uint8Array, shp1: Uint8Array, t: number): [number, number][] {
  return Array.from({ length: APPLE_H }, (_, y): [number, number] => [shp0[y * 256 + t], shp1[y * 256 + t]]);
}

/** A sheet of Ultima IV's 256 tiles, each line of each drawn by `line` (fourteen 0xRRGGBB) from its Apple tile's bytes. */
function sheetOf(shp0: Uint8Array, shp1: Uint8Array, line: (b0: number, b1: number) => number[]): Image {
  const img = newImage(APPLE_COLUMNS * APPLE_W, (256 / APPLE_COLUMNS) * APPLE_H);
  for (let t = 0; t < 256; t++)
    appleTileBytes(shp0, shp1, APPLE_TILE_OF(t)).forEach(([b0, b1], y) =>
      line(b0, b1).forEach((c, x) => {
        const i = ((Math.floor(t / APPLE_COLUMNS) * APPLE_H + y) * img.width + (t % APPLE_COLUMNS) * APPLE_W + x) * 4;
        img.data.set([c >> 16, (c >> 8) & 0xff, c & 0xff, 0xff], i);
      }),
    );
  return img;
}

/** The tiles in the Apple's colours, as a colour monitor showed them. */
export function colourSheet(shp0: Uint8Array, shp1: Uint8Array): Image {
  return sheetOf(shp0, shp1, hiresRow);
}

/** The tiles' lit bits, white on black, as a monochrome monitor showed them. */
export function monoSheet(shp0: Uint8Array, shp1: Uint8Array): Image {
  return sheetOf(shp0, shp1, (b0, b1) => bitsOf(b0, b1).map((b) => (b ? 0xffffff : 0)));
}

/** Where row `y` (0-191) of a hi-res page begins in its 8K: the Apple's interleave (thirds, then eighths, then lines). */
export const hiresAt = (y: number): number => (y % 8) * 0x400 + ((y >> 3) % 8) * 0x80 + (y >> 6) * 0x28;

/**
 * The title's sheet (APPLE2_TITLE_FILE): BGND's page above ANIM's, 280 by 192 each, a pixel black where dark, white
 * where lit in a byte of palette 0, yellow (TITLE_HIGH) where lit in a byte of palette 1 - what the colour rule needs.
 */
export function titleSheet(bgnd: Uint8Array, anim: Uint8Array): Image {
  const img = newImage(280, 384);
  [bgnd, anim].forEach((page, p) => {
    for (let y = 0; y < 192; y++)
      for (let b = 0; b < 40; b++) {
        const v = page[hiresAt(y) + b] ?? 0;
        for (let k = 0; k < 7; k++) {
          const c = ((v >> k) & 1) === 0 ? 0 : v & 0x80 ? TITLE_HIGH : 0xffffff;
          img.data.set([c >> 16, (c >> 8) & 0xff, c & 0xff, 0xff], ((p * 192 + y) * 280 + b * 7 + k) * 4);
        }
      }
  });
  return img;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const path = process.argv[2] ?? DEFAULT_DISKS;
  if (!existsSync(path)) {
    console.error(`usage: npm run u4apple2 -- <the 4am crack's folder of four .dsk sides, or its .zip> (none at ${path})`);
    process.exit(1);
  }
  const program = diskSides(path).get('A');
  if (!program) throw new Error(`${path}: no side A (Program) in it`);
  const [shp0, shp1] = [dos33Binary(program, 'SHP0'), dos33Binary(program, 'SHP1')];
  if (!shp0 || !shp1 || shp0.length !== 4096 || shp1.length !== 4096) throw new Error(`${path}: side A has no SHP0 and SHP1 of 4096 bytes`);
  for (const [file, img] of [
    [APPLE2_TILES_FILE, colourSheet(shp0, shp1)],
    [APPLE2_MONO_FILE, monoSheet(shp0, shp1)],
  ] as const) {
    const out = new URL(`../../public/graphics/${file}`, import.meta.url);
    writeFileSync(out, encodePng(img));
    console.log(`${fileURLToPath(out)}: 256 tiles, ${img.width} by ${img.height}`);
  }
  const [bgnd, anim] = [dos33Binary(program, 'BGND'), dos33Binary(program, 'ANIM')];
  if (!bgnd || !anim) throw new Error(`${path}: side A has no BGND and ANIM`);
  const title = new URL(`../../public/graphics/${APPLE2_TITLE_FILE}`, import.meta.url);
  writeFileSync(title, encodePng(titleSheet(bgnd, anim)));
  console.log(`${fileURLToPath(title)}: the title's two pages, 280 by 384`);
}
