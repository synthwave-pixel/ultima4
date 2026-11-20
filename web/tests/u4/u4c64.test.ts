import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { C64_PALETTE } from '../../src/ui/skins.ts';
import { decodePng } from '../../tools/png.ts';
import { c64Colours, c64Sheet, c64Tiles, CONFIG } from '../../tools/art/u4c64.ts';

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
});
