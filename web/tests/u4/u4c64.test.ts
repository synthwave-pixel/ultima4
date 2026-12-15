import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { C64_PALETTE } from '../../src/ui/skins.ts';
import { decodePng } from '../../tools/png.ts';
import { c64Bitmap, c64Colours, c64Sheet, c64Tiles, c64TitleSheet, CONFIG } from '../../tools/art/u4c64.ts';
import { C64_TITLE_FILE } from '../../src/u4/ui/c64Look.ts';

/**
 * The C64's tiles off the developer's Program side (tools/art/u4c64.ts; plan 10c): the decoders at the remaster's
 * filemap offsets, and the sheet shipped in public/graphics made by them. The disk image is the developer's, in
 * gamedata/other; without it only the shipped sheet is checked.
 */

const side = new URL(`../../../gamedata/other/${CONFIG.program}`, import.meta.url);
const shipped = decodePng(readFileSync(new URL('../../public/graphics/c64-u4-tiles.png', import.meta.url)));
const rgb = (img: { data: Uint8Array }, i: number): number => (img.data[i * 4] << 16) | (img.data[i * 4 + 1] << 8) | img.data[i * 4 + 2];

describe('the shipped C64 sheet', () => {
  it('is 256 tiles of 16 by 16, sixteen a row, opaque, in the C64’s colours', () => {
    expect([shipped.width, shipped.height]).toEqual([256, 256]);
    for (let i = 0; i < 256 * 256; i++) {
      expect(shipped.data[i * 4 + 3]).toBe(255);
      if (!C64_PALETTE.includes(rgb(shipped, i) as (typeof C64_PALETTE)[number]))
        throw new Error(`pixel ${i}: ${rgb(shipped, i).toString(16)}`);
    }
  });
});

const title = decodePng(readFileSync(new URL(`../../public/graphics/${C64_TITLE_FILE}`, import.meta.url)));

describe('the shipped C64 title sheet (the owner’s, 2026-12-15)', () => {
  it('is its two pages and its colours: 320 by 425, opaque, its pages white on black, its cells the C64’s colours', () => {
    expect([title.width, title.height]).toEqual([320, 425]);
    for (let i = 0; i < 320 * 425; i++) {
      expect(title.data[i * 4 + 3]).toBe(255);
      const c = rgb(title, i);
      const ok = i < 320 * 400 ? c === 0 || c === 0xffffff : C64_PALETTE.includes(c as (typeof C64_PALETTE)[number]);
      if (!ok) throw new Error(`pixel ${i}: ${c.toString(16)}`);
    }
  });
});

describe.skipIf(!existsSync(side))('the C64’s Program side', () => {
  const disk = (): Uint8Array => new Uint8Array(readFileSync(side));

  it('is a whole side, disk 1', () => {
    expect(disk().length).toBe(174848);
    expect(disk()[0]).toBe(1);
  });

  it('holds the 256 tiles, a pixel a byte, the Avatar’s head at 0x1F', () => {
    const t = c64Tiles(disk());
    expect(t.length).toBe(256 * 256);
    const row = (tile: number, y: number): string =>
      [...t.subarray(tile * 256 + y * 16, tile * 256 + y * 16 + 16)].map((v) => (v ? '#' : '.')).join('');
    expect(row(0x1f, 0)).toBe('................');
    expect(row(0x1f, 1)).toBe('......###.......');
    expect(row(0x1f, 5)).toBe('...#####.##..#..');
  });

  it('gives each tile its one colour: water blue, the Avatar white, the fields green, blue, orange and purple', () => {
    const c = c64Colours(disk());
    expect(c.length).toBe(256);
    expect([c[0x00], c[0x01], c[0x1f], c[0x44], c[0x45], c[0x46], c[0x47], c[0x4b]]).toEqual([6, 14, 1, 5, 6, 8, 4, 8]);
  });

  it('makes the sheet shipped, pixel for pixel', () => {
    const made = c64Sheet(disk());
    expect([made.width, made.height]).toEqual([256, 256]);
    expect(Buffer.from(made.data).equals(Buffer.from(shipped.data))).toBe(true);
  });

  it('draws the fields as a frame of the C64’s random fill, in their own colours', () => {
    const made = c64Sheet(disk());
    for (const [t, colour] of [
      [0x44, 5],
      [0x45, 6],
      [0x46, 8],
      [0x47, 4],
    ]) {
      const seen = new Set<number>();
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) seen.add(rgb(made, ((t >> 4) * 16 + y) * 256 + (t & 15) * 16 + x));
      expect([...seen].sort(), t.toString(16)).toEqual([0, C64_PALETTE[colour]].sort());
    }
  });

  it('holds the title (mnu0), the creatures’ frames (mnu1) and the title’s colours (col0) at the filemap’s offsets', () => {
    const d = disk();
    const lit = (p: Uint8Array, x: number, y: number): number => p[y * 320 + x];
    const bg = c64Bitmap(d, CONFIG.title);
    const anim = c64Bitmap(d, CONFIG.titleFrames);
    expect([bg.length, anim.length]).toEqual([320 * 200, 320 * 200]);
    // The box's top border along row 96 (cells 12), its view below; the last cell row not on the disk, dark.
    expect([...bg.subarray(96 * 320 + 16, 96 * 320 + 304)].every((v, k) => v === 1 || k < 0)).toBe(true);
    expect(bg.subarray(192 * 320).every((v) => v === 0)).toBe(true);
    // The daemon's first frame at byte 0, the dragon's at byte 34, every 32 rows.
    expect(anim.subarray(0, 32 * 320).some((v, i) => v && i % 320 < 48)).toBe(true);
    expect(anim.subarray(0, 32 * 320).some((v, i) => v && i % 320 >= 34 * 8)).toBe(true);
    expect(lit(bg, 0, 0) + lit(anim, 0, 199)).toBe(0);
    // Its colours a cell each, the lit pixel's (the high nibble) on black.
    const col = d.subarray(CONFIG.titleColours, CONFIG.titleColours + 1000);
    expect(col.every((c) => (c & 15) === 0)).toBe(true);
    expect([col[0] >> 4, col[2 * 40 + 15] >> 4, col[10 * 40 + 15] >> 4, col[12 * 40] >> 4]).toEqual([1, 3, 13, 14]);
  });

  it('makes the title sheet shipped, pixel for pixel', () => {
    const made = c64TitleSheet(disk());
    expect([made.width, made.height]).toEqual([320, 425]);
    expect(Buffer.from(made.data).equals(Buffer.from(title.data))).toBe(true);
  });
});
