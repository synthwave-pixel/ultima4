/**
 * c64Title.ts
 *
 * The C64 look's title (the owner's, 2026-12-15: "Now do the C64 title from its disks"): the C64's own title pages from
 * its Program side (C64_TITLE_FILE, made by tools/art/u4c64.ts) - `mnu0`, its picture, and `mnu1`, the daemon's and
 * the dragon's frames - in the colours of its screen's cells (`col0`).
 *
 * The C64 shows 320 pixels across, eight to a byte, as the PC does, and its menu runs TITLE.EXE's steps on the same
 * tables (Lord British's signature on the Apple's pixels plus 20, as the PC's; the creatures' frames at bytes 0, 7, 14
 * and 22, 28, 34 every 32 rows): its pages are laid out by the PC's own steps as they stand (titlePicture.ts
 * composeTitle, opening.ts openingSteps), the lettering as wide as the Apple's. Its colours are its screen's, not its
 * pages': each 8 by 8 cell of the screen one colour for its lit pixels (on black in every cell), whatever is drawn
 * there - so a piece is coloured where it lands, the signature dot by dot as it is written. Above the box only: the
 * box, its view and the menu are the game's, in the look's frame colours.
 */
import type { Indexed } from '../data/shapes.ts';
import { HI } from '../../ui/framebuffer.ts';
import { BOX_Y, type TitleLayout } from './titlePicture.ts';
import { C64_TITLE_FILE } from './c64Look.ts';
import { fetchSheet } from './remastered.ts';

/** The C64's lettering, as wide as the Apple's: "Origin Systems, Inc." bytes 9-30, "Quest of the Avatar" 3-37. */
export const C64_LAYOUT: TitleLayout = { origin: 22, quest: 35 };

/** The title's two pages (1 lit, 0 dark; 320 by 200) and its screen's cells' colours (RGBA in memory order, 40 by 25). */
export interface C64Pages {
  bgnd: Indexed;
  anim: Indexed;
  cells: Uint32Array;
}

/** The sheet's pixels (RGBA, `width` 320) as the two pages and the cells' colours. */
export function c64Pages(px: Uint8ClampedArray, width: number): C64Pages {
  const page = (p: number): Indexed => {
    const out: Indexed = { width: 320, height: 200, pixels: new Uint8Array(320 * 200), palette: [] };
    for (let i = 0; i < 320 * 200; i++) out.pixels[i] = px[((p * 200 + Math.floor(i / 320)) * width + (i % 320)) * 4] >= 0x80 ? 1 : 0;
    return out;
  };
  const cells = new Uint32Array(1000);
  for (let c = 0; c < 1000; c++) {
    const i = ((400 + Math.floor(c / 40)) * width + (c % 40) * 8) * 4;
    cells[c] = (0xff000000 | (px[i + 2] << 16) | (px[i + 1] << 8) | px[i]) >>> 0;
  }
  return { bgnd: page(0), anim: page(1), cells };
}

/** The title to lay out: the C64's picture above the box (BOX_Y), the PC's TITLE.EGA (`pc`) from it down. */
export function c64Title(pages: C64Pages, pc: Indexed): Indexed {
  const pixels = pc.pixels.slice();
  pixels.set(pages.bgnd.pixels.subarray(0, BOX_Y * 320));
  return { ...pc, pixels };
}

/**
 * `bytes` of picture `p` from byte `byte0`, `rows` from row `y0`, shown at the screen's byte `screenByte` and row
 * `screenY`, at the colour page's finer grid (HI a pixel; RGBA in memory order, `bytes` * 8 * HI across): each lit
 * pixel (any but 0: the signature and the bar TITLE.EXE draws are lit pixels too) in its cell's colour, the rest black.
 */
export function c64Colours(
  p: Indexed,
  byte0: number,
  y0: number,
  bytes: number,
  rows: number,
  cells: Uint32Array,
  screenByte = byte0,
  screenY = y0,
): Uint32Array {
  const w = bytes * 8 * HI;
  const out = new Uint32Array(w * rows * HI);
  const black = 0xff000000;
  for (let r = 0; r < rows; r++) {
    const line = new Uint32Array(w);
    const cellRow = Math.floor((screenY + r) / 8) * 40;
    for (let x = 0; x < bytes * 8; x++) {
      const v = p.pixels[(y0 + r) * p.width + byte0 * 8 + x];
      line.fill(v ? cells[cellRow + screenByte + (x >> 3)] : black, x * HI, (x + 1) * HI);
    }
    for (let k = 0; k < HI; k++) out.set(line, (r * HI + k) * w);
  }
  return out;
}

/** The PC's pixels under `c64Colours`' (`bytes` by `rows` from `byte0`, `y0`): 15 where the C64's is lit, else 0. */
export function c64Under(p: Indexed, byte0: number, y0: number, bytes: number, rows: number): Indexed {
  const out: Indexed = { width: bytes * 8, height: rows, pixels: new Uint8Array(bytes * 8 * rows), palette: [] };
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < bytes * 8; x++) out.pixels[y * out.width + x] = p.pixels[(y0 + y) * p.width + byte0 * 8 + x] ? 15 : 0;
  return out;
}

/** The title's sheet as pages; null where it cannot be had (offline, its cache not filled): the EGA's art then. */
export async function loadC64Pages(): Promise<C64Pages | null> {
  try {
    const { px, width } = await fetchSheet(C64_TITLE_FILE, true);
    return c64Pages(px, width);
  } catch {
    return null;
  }
}
