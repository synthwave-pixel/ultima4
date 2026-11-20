import { describe, expect, it } from 'vitest';
import { GameFiles } from '../../src/data/files.ts';
import { readPicture } from '../../src/u4/data/pictures.ts';
import { CGA_PALETTE, readCharset, readShapes, type Indexed } from '../../src/u4/data/shapes.ts';
import { u4Files, upgradeFiles } from './helpers.ts';

/** GOG's copy with the Upgrade's files beside it, as the installer keeps them. */
const withUpgrade = (): GameFiles =>
  new GameFiles(
    [...u4Files().names(), ...upgradeFiles().names()].map((n) => [n, n.startsWith('UPGRADE/') ? upgradeFiles().get(n) : u4Files().get(n)]),
  );
const colours = (t: Indexed): number[] => [...new Set(t.pixels)].sort((a, b) => a - b);
const ink = (t: Indexed): string => [...t.pixels].map((p) => (p ? 1 : 0)).join('');

describe('tiles', () => {
  it('reads SHAPES.EGA: 256 tiles of 16x16, the left pixel in the high nibble', () => {
    const tiles = readShapes(u4Files(), 'ega');
    expect(tiles.length).toBe(256);
    expect(tiles.every((t) => t.width === 16 && t.height === 16 && t.pixels.length === 256)).toBe(true);
    expect(colours(tiles[0])).toEqual([0, 9]);
    expect(colours(tiles[4])).toEqual([0, 2, 10]);
    expect([...tiles[0x1f].pixels.subarray(0, 16)]).toEqual(Array(16).fill(0));
  });
  it('reads SHAPES.CGA, its rows interlaced as the CGA screen is: its letters are the EGA letters', () => {
    const cga = readShapes(u4Files(), 'cga');
    const ega = readShapes(u4Files(), 'ega');
    expect(cga.length).toBe(256);
    expect(cga[0].palette.length).toBe(4);
    // The CGA's artist redrew a few letters by a pixel or so; read without the interlace, every letter is 24 or more
    // pixels out.
    const off = (a: string, b: string): number => [...a].filter((v, i) => v !== b[i]).length;
    const diffs = Array.from({ length: 26 }, (_, i) => off(ink(cga[0x60 + i]), ink(ega[0x60 + i])));
    expect(diffs.filter((d) => d === 0).length).toBeGreaterThanOrEqual(20);
    expect(Math.max(...diffs)).toBeLessThan(20);
  });
  it("colours SHAPES.CGA in 1985's palette 1 at low intensity: black, cyan, magenta, light grey", () => {
    // Both drivers set mode 4 with the intensity bit clear (CGA_DRV.ASM:1234-1245, SRC-TITLE/GRAPH.ASM:1383-1395).
    expect(CGA_PALETTE).toEqual([0x000000, 0x00aaaa, 0xaa00aa, 0xaaaaaa]);
    expect(readShapes(u4Files(), 'cga')[0].palette).toEqual(CGA_PALETTE);
    expect(readCharset(u4Files(), 'cga')[0].palette).toEqual(CGA_PALETTE);
  });
  it("reads the Upgrade's SHAPES.VGA with its 256-colour palette", () => {
    const vga = readShapes(withUpgrade(), 'vga');
    expect(vga.length).toBe(256);
    expect(vga[0].palette.length).toBe(256);
    expect(vga[0].palette.every((c) => c >= 0 && c <= 0xffffff)).toBe(true);
  });
  it('refuses a short SHAPES.EGA', () => {
    const files = new GameFiles([['SHAPES.EGA', new Uint8Array(32767)]]);
    expect(() => readShapes(files, 'ega')).toThrow(/SHAPES.EGA: 32767 bytes, expected 32768/);
  });
});

describe('lettering', () => {
  it('reads 128 glyphs of 8x8 from each charset', () => {
    for (const kind of ['ega', 'cga', 'vga'] as const) {
      const glyphs = readCharset(withUpgrade(), kind);
      expect(glyphs.length, kind).toBe(128);
      expect(glyphs[65].width * glyphs[65].height).toBe(64);
    }
  });
  it('draws the same letter A in the EGA and CGA charsets', () => {
    expect(ink(readCharset(u4Files(), 'cga')[65])).toBe(ink(readCharset(u4Files(), 'ega')[65]));
  });
});

describe('pictures', () => {
  it('reads the LZW and RLE pictures at 320x200 in EGA colours', () => {
    for (const name of ['TITLE', 'START']) {
      const p = readPicture(u4Files(), name, 'ega');
      expect([p.width, p.height, p.pixels.length]).toEqual([320, 200, 64000]);
      expect(p.pixels.every((v) => v < 16)).toBe(true);
    }
  });
  it("reads the Upgrade's 256-colour pictures, and its unchanged LZW ones as EGA", () => {
    const start = readPicture(withUpgrade(), 'START', 'vga');
    expect([start.width, start.height, start.palette.length]).toEqual([320, 200, 256]);
    const title = readPicture(withUpgrade(), 'TITLE', 'vga');
    expect(title.palette.length).toBe(16);
    expect(title.pixels).toEqual(readPicture(u4Files(), 'TITLE', 'ega').pixels);
  });
});
