import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readPicture } from '../../src/u4/data/pictures.ts';
import { readTitleExe } from '../../src/u4/data/titleExe.ts';
import { HI } from '../../src/ui/framebuffer.ts';
import { C64_PALETTE } from '../../src/ui/skins.ts';
import { c64Colours, c64Pages, c64Title, c64Under, C64_LAYOUT } from '../../src/u4/ui/c64Title.ts';
import { C64_TITLE_FILE } from '../../src/u4/ui/c64Look.ts';
import { composeTitle } from '../../src/u4/ui/titlePicture.ts';
import { decodePng } from '../../tools/png.ts';
import { u4Files } from './helpers.ts';

/**
 * The C64 look's title from the C64's own pages (the owner's, 2026-12-15): its picture above the box laid out by
 * TITLE.EXE's steps as they stand, in the colours of the C64's screen's cells.
 */
const files = u4Files();
const sheet = decodePng(readFileSync(new URL(`../../public/graphics/${C64_TITLE_FILE}`, import.meta.url)));
const px = new Uint8ClampedArray(sheet.data);
const t = readTitleExe(files.get('TITLE.EXE'));
const rgba = (c: number): number => (0xff000000 | ((c & 0xff) << 16) | (c & 0xff00) | ((c >> 16) & 0xff)) >>> 0;
const C64 = (k: number): number => rgba(C64_PALETTE[k]);

describe('the C64’s title pages', () => {
  it('reads its two pages lit and dark, and its cells’ colours: white corners, the signature’s cyan row, the box’s light blue', () => {
    const p = c64Pages(px, sheet.width);
    for (const page of [p.bgnd, p.anim]) {
      expect([page.width, page.height]).toEqual([320, 200]);
      expect(new Set(page.pixels)).toEqual(new Set([0, 1]));
    }
    expect([p.cells[0], p.cells[2 * 40 + 15], p.cells[10 * 40 + 15], p.cells[12 * 40]]).toEqual([C64(1), C64(3), C64(13), C64(14)]);
  });

  it('lays out the C64’s lettering whole, by TITLE.EXE’s own tables', () => {
    const p = c64Pages(px, sheet.width);
    const whole = composeTitle(c64Title(p, readPicture(files, 'TITLE', 'ega')), t, C64_LAYOUT);
    const lit = (q: { pixels: Uint8Array }, y0: number, y1: number, b0: number, b1: number): number => {
      let n = 0;
      for (let y = y0; y < y1; y++) for (let x = b0 * 8; x < b1 * 8; x++) if (q.pixels[y * 320 + x]) n++;
      return n;
    };
    expect(lit(whole, 21, 30, 9, 31)).toBe(lit(p.bgnd, 21, 30, 9, 31));
    expect(lit(whole, 80, 92, 0, 40)).toBe(lit(p.bgnd, 81, 93, 0, 40));
    // The signature written on the C64's pixels, as the PC's: its first dot where TITLE.EXE has it.
    const [x, y] = t.signature[0];
    expect(whole.pixels[y * 320 + x]).not.toBe(0);
  });

  it('colours a lit pixel by the cell it is shown in, the rest black, HI to a pixel', () => {
    const p = c64Pages(px, sheet.width);
    const pic = { width: 16, height: 8, pixels: new Uint8Array(16 * 8), palette: [] };
    pic.pixels[0] = 1;
    pic.pixels[8 + 3] = 3; // the signature's value: lit
    // Shown at byte 15, row 16 (cells 2: the signature's cyan), then at byte 0, row 0 (white).
    const a = c64Colours(pic, 0, 0, 2, 8, p.cells, 15, 16);
    expect(a.length).toBe(16 * HI * 8 * HI);
    expect([a[0], a[(8 + 3) * HI], a[HI]]).toEqual([C64(3), C64(3), rgba(0)]);
    const b = c64Colours(pic, 0, 0, 2, 8, p.cells, 0, 0);
    expect(b[0]).toBe(C64(1));
    expect([...c64Under(pic, 0, 0, 2, 8).pixels.subarray(0, 12)]).toEqual([15, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 15]);
  });
});
