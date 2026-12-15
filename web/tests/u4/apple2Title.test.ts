import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readTitleExe } from '../../src/u4/data/titleExe.ts';
import { readPicture } from '../../src/u4/data/pictures.ts';
import { APPLE2_TITLE_FILE, BLUE, GREEN, ORANGE, TITLE_HIGH, VIOLET, WHITE } from '../../src/u4/ui/apple2Map.ts';
import { APPLE_LAYOUT, appleTables, appleTitle, packedPages, PAD, titleColours } from '../../src/u4/ui/apple2Title.ts';
import { BAR, composeTitle, SIGNATURE } from '../../src/u4/ui/titlePicture.ts';
import { HI } from '../../src/ui/framebuffer.ts';
import { decodePng } from '../../tools/png.ts';
import { u4Files } from './helpers.ts';

/**
 * The Apple looks' title (u4/ui/apple2Title.ts; the owner's, 2026-12-15: "pull original art and recolor"): the Apple's
 * own two pages, laid byte for byte where TITLE.EXE lays the PC's (its tables are the Apple's), drawn in the Apple's
 * colours or a monochrome monitor's tint.
 */
const sheet = decodePng(new Uint8Array(readFileSync(new URL(`../../public/graphics/${APPLE2_TITLE_FILE}`, import.meta.url))));
const px = new Uint8ClampedArray(sheet.data);
const files = u4Files();
const t = readTitleExe(files.get('TITLE.EXE'));
const rgb = (i: number): number => (sheet.data[i * 4] << 16) | (sheet.data[i * 4 + 1] << 8) | sheet.data[i * 4 + 2];
/** 0xRRGGBB as RGBA in memory order, opaque. */
const rgba = (c: number): number => (0xff000000 | ((c & 0xff) << 16) | (c & 0xff00) | ((c >> 16) & 0xff)) >>> 0;

describe('the Apple’s title pages', () => {
  it('packs each of the Apple’s bytes into eight of the PC’s pixels: its seven, then one dark', () => {
    const { bgnd, anim } = packedPages(px, sheet.width);
    for (const [page, p] of [
      [0, bgnd],
      [1, anim],
    ] as const) {
      expect([p.width, p.height]).toEqual([320, 200]);
      for (let y = 0; y < 192; y += 7)
        for (let b = 0; b < 40; b++) {
          for (let k = 0; k < 7; k++) {
            const c = rgb((page * 192 + y) * 280 + b * 7 + k);
            expect(p.pixels[y * 320 + b * 8 + k]).toBe(c === 0 ? 0 : c === TITLE_HIGH ? 2 : 1);
          }
          expect(p.pixels[y * 320 + b * 8 + PAD]).toBe(0);
        }
    }
  });

  it('is the Apple’s art above the box and the PC’s box below, for TITLE.EXE’s steps to lay out', () => {
    const pc = readPicture(files, 'TITLE', 'ega');
    const { bgnd } = packedPages(px, sheet.width);
    const title = appleTitle(packedPages(px, sheet.width), pc);
    expect(title.pixels.subarray(0, 96 * 320)).toEqual(bgnd.pixels.subarray(0, 96 * 320));
    expect(title.pixels.subarray(96 * 320)).toEqual(pc.pixels.subarray(96 * 320));
    // "Ultima IV" where TITLE.EXE copies it from (30 bytes by 45 rows from byte 5, row 34) - lit there, in the Apple's.
    const whole = composeTitle(title, appleTables(t));
    let lit = 0;
    for (let y = 34; y < 79; y++) for (let x = 40; x < 280; x++) if (whole.pixels[y * 320 + x] === 2) lit++;
    expect(lit).toBeGreaterThan(1000);
  });

  it('lays out the Apple’s lettering whole, wider than the PC’s: Origin’s 22 bytes and the Quest’s 35 (the owner’s, 2026-12-15)', () => {
    const { bgnd } = packedPages(px, sheet.width);
    const whole = composeTitle(appleTitle(packedPages(px, sheet.width), readPicture(files, 'TITLE', 'ega')), appleTables(t), APPLE_LAYOUT);
    /** Lit pixels in rows y0 to y1 (exclusive) of bytes b0 to b1 (exclusive). */
    const lit = (p: { pixels: Uint8Array }, y0: number, y1: number, b0: number, b1: number): number => {
      let n = 0;
      for (let y = y0; y < y1; y++) for (let x = b0 * 8; x < b1 * 8; x++) if (p.pixels[y * 320 + x]) n++;
      return n;
    };
    // "Origin Systems, Inc." from rows 21-29 to the same rows (bytes 9-30, the creatures' corners apart); "Quest of
    // the Avatar" from 81-92 a row up (bytes 3-37).
    expect(lit(whole, 21, 30, 6, 34)).toBe(lit(bgnd, 21, 30, 6, 34));
    expect(lit(whole, 80, 92, 0, 40)).toBe(lit(bgnd, 81, 93, 0, 40));
    expect(APPLE_LAYOUT).toEqual({ origin: 22, quest: 35 });
  });

  it('has Lord British’s signature on the Apple’s pixels: TITLE.EXE’s less the PC’s 20 to the right', () => {
    const at = appleTables(t);
    t.signature.forEach(([x, y], i) => {
      const ax = x - 20;
      expect(at.signature[i]).toEqual([Math.floor(ax / 7) * 8 + (ax % 7), y]);
    });
    expect(at.daemonFrames).toEqual(t.daemonFrames);
  });
});

describe('the Apple’s title in a look’s colours', () => {
  /** One row of a packed picture: `bytes` of the Apple's (seven values each). */
  const row = (bytes: number[][]): { width: number; height: number; pixels: Uint8Array; palette: number[] } => {
    const pixels = new Uint8Array(bytes.length * 8);
    bytes.forEach((b, i) => b.forEach((v, k) => (pixels[i * 8 + k] = v)));
    return { width: bytes.length * 8, height: 1, pixels, palette: [] };
  };
  /** The colour of the Apple's pixel `ax` (from the region's left) in a row drawn at HI: the middle of its run. */
  const at = (out: Uint32Array, _width: number, ax: number): number => out[Math.floor(((ax + 0.5) * 8 * HI) / 7)] ?? -1;

  it('on a monochrome monitor: every lit pixel the tint, the rest black, at the finer grid, each byte 8 PC pixels wide', () => {
    const p = row([
      [1, 0, 2, 0, 0, 0, 1],
      [0, 0, 0, SIGNATURE, BAR, 0, 0],
    ]);
    const out = titleColours(p, 0, 0, 2, 1, 0x33ff66);
    expect(out.length).toBe(2 * 8 * HI * HI);
    const w = 2 * 8 * HI;
    const shown = [...Array(14).keys()].map((ax) => at(out, w, ax));
    const [g, k] = [rgba(0x33ff66), rgba(0)];
    expect(shown).toEqual([g, k, g, k, k, k, g, k, k, k, g, g, k, k]);
    // Every row of the finer grid the same.
    for (let r = 1; r < HI; r++) expect(out.subarray(r * w, (r + 1) * w)).toEqual(out.subarray(0, w));
  });

  it('on a colour monitor: the Apple’s rule - a lit pair white, one alone its column’s colour by its byte’s palette', () => {
    const p = row([
      [1, 0, 0, 1, 0, 0, 0],
      [2, 0, 0, 2, 2, 0, 0],
      [SIGNATURE, 0, BAR, 0, 0, 0, 0],
    ]);
    const out = titleColours(p, 0, 0, 3, 1, null);
    const w = 3 * 8 * HI;
    expect([0, 3].map((ax) => at(out, w, ax))).toEqual([GREEN, VIOLET].map(rgba));
    // Byte 1 (palette 1) from the Apple's pixel 7: 7 alone (odd, blue); 10 and 11 a pair (white).
    expect([7, 10, 11].map((ax) => at(out, w, ax))).toEqual([BLUE, WHITE, WHITE].map(rgba));
    // The signature the Apple's blue, the line under Origin's name its orange.
    expect([14, 16].map((ax) => at(out, w, ax))).toEqual([BLUE, ORANGE].map(rgba));
  });

  it('takes a column’s colour from where it stands on the screen (the dragon from byte 34)', () => {
    const p = row([[1, 0, 0, 0, 0, 0, 0]]);
    expect(at(titleColours(p, 0, 0, 1, 1, null), 8 * HI, 0)).toBe(rgba(GREEN)); // byte 0: the Apple's pixel 0, even
    expect(at(titleColours(p, 0, 0, 1, 1, null, 1), 8 * HI, 0)).toBe(rgba(VIOLET)); // byte 1: pixel 7, odd
    expect(at(titleColours(p, 0, 0, 1, 1, null, 34), 8 * HI, 0)).toBe(rgba(GREEN)); // byte 34: pixel 238
  });
});
