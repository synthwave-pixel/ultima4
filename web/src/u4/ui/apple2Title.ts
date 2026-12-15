/**
 * apple2Title.ts
 *
 * The Apple looks' title (the owner's, 2026-12-15: the Apple //e's opening "needs some fixes, including ... the color
 * art above. If you can pull original art and recolor that would be ideal"): the Apple II's own title pages from its
 * Program side (APPLE2_TITLE_FILE, made by tools/art/u4apple2.ts) - BGND, its picture, and ANIM, the daemon's and
 * the dragon's frames - drawn in the Apple's colours (Apple Color) or a monochrome monitor's tint (//e, //c).
 *
 * TITLE.EXE's tables are the Apple's: its pieces' bytes and rows, the creatures' frames at bytes 0, 7, 14 and 22, 28,
 * 34 every 32 rows, Lord British's signature on the Apple's pixels (the PC adds 20, centring 280 in 320). So the
 * Apple's pages are laid out by the PC's own steps (titlePicture.ts composeTitle, opening.ts openingSteps), each of the
 * Apple's bytes packed into eight of the PC's pixels - its seven, then one dark (PAD) - and drawn where the PC's byte
 * stands: the Apple's 280 pixels across the PC's 320. Above the box only: the box, its view and the menu are the
 * game's, in the look's frame colours.
 *
 * A packed pixel: 0 dark, 1 lit in a byte of palette 0, 2 lit in a byte of palette 1; the signature (SIGNATURE) and
 * the line under Origin's name (BAR), which TITLE.EXE draws itself, as the PC draws them - in colour the Apple's blue
 * and orange, nearest the EGA's cyan and red (the port's: the Apple's own colours for them are not known).
 */

import type { Indexed } from '../data/shapes.ts';
import type { TitleTables } from '../data/titleExe.ts';
import { HI } from '../../ui/framebuffer.ts';
import { APPLE_GREEN, APPLE_WHITE } from '../../ui/skins.ts';
import type { Tiles } from '../../game/settings.ts';
import { APPLE2_TITLE_FILE, BLUE, hiresColours, ORANGE, TITLE_HIGH } from './apple2Map.ts';
import { BAR, BOX_Y, SIGNATURE, type TitleLayout } from './titlePicture.ts';
import { fetchSheet } from './remastered.ts';

/** The Apple's lettering, wider than the PC's: "Origin Systems, Inc." bytes 9-30, "Quest of the Avatar" 3-37. */
export const APPLE_LAYOUT: TitleLayout = { origin: 22, quest: 35 };

/** The pixel of each packed byte that is not the Apple's: always dark. */
export const PAD = 7;

/** The Apple looks and their monitors: Apple Color's colours (null), the //e's green, the //c's white. */
export const APPLE_TITLE_INK: Partial<Record<Tiles, number | null>> = { apple2: null, apple2e: APPLE_GREEN, apple2c: APPLE_WHITE };

/** The title's two pages, packed (320 by 200, the last eight rows dark). */
export interface ApplePages {
  bgnd: Indexed;
  anim: Indexed;
}

/** The sheet's pixels (RGBA, `width` 280) as the two pages, packed. */
export function packedPages(px: Uint8ClampedArray, width: number): ApplePages {
  const page = (p: number): Indexed => {
    const out: Indexed = { width: 320, height: 200, pixels: new Uint8Array(320 * 200), palette: [] };
    for (let y = 0; y < 192; y++)
      for (let ax = 0; ax < 280; ax++) {
        const i = ((p * 192 + y) * width + ax) * 4;
        const c = (px[i] << 16) | (px[i + 1] << 8) | px[i + 2];
        out.pixels[y * 320 + Math.floor(ax / 7) * 8 + (ax % 7)] = px[i] < 0x80 ? 0 : c === TITLE_HIGH ? 2 : 1;
      }
    return out;
  };
  return { bgnd: page(0), anim: page(1) };
}

/** The title to lay out: the Apple's picture above the box (BOX_Y), the PC's TITLE.EGA (`pc`) from it down. */
export function appleTitle(pages: ApplePages, pc: Indexed): Indexed {
  const pixels = pc.pixels.slice();
  pixels.set(pages.bgnd.pixels.subarray(0, BOX_Y * 320));
  return { ...pc, pixels };
}

/** TITLE.EXE's tables with the signature on the Apple's pixels, packed: its x less the PC's 20. */
export function appleTables(t: TitleTables): TitleTables {
  return { ...t, signature: t.signature.map(([x, y]): [number, number] => [Math.floor((x - 20) / 7) * 8 + ((x - 20) % 7), y]) };
}

/** 0xRRGGBB as RGBA in memory order, opaque. */
const rgba = (c: number): number => (0xff000000 | ((c & 0xff) << 16) | (c & 0xff00) | ((c >> 16) & 0xff)) >>> 0;

/**
 * `bytes` of packed picture `p` from byte `byte0`, `rows` from row `y0`, as shown at the colour page's finer grid (HI
 * a PC pixel; RGBA in memory order, `bytes` * 8 * HI across): on a monitor of colour `tint`, every lit pixel in it;
 * in colour (null), by the Apple's rule (hiresColours), its columns' colours as they fall from `screenByte` on.
 */
export function titleColours(
  p: Indexed,
  byte0: number,
  y0: number,
  bytes: number,
  rows: number,
  tint: number | null,
  screenByte = byte0,
): Uint32Array {
  const w = bytes * 8 * HI;
  const out = new Uint32Array(w * rows * HI);
  const n = bytes * 7;
  const [lit, high, own] = [new Uint8Array(n), new Uint8Array(n), new Int32Array(n)];
  // Which of the Apple's pixels each column of the finer grid shows: a byte's 8 * HI columns over its seven.
  const span = 8 * HI;
  const of = Int32Array.from({ length: w }, (_, x) => Math.floor(x / span) * 7 + Math.floor(((x % span) * 7) / span));
  for (let r = 0; r < rows; r++) {
    for (let ax = 0; ax < n; ax++) {
      const v = p.pixels[(y0 + r) * p.width + (byte0 + Math.floor(ax / 7)) * 8 + (ax % 7)];
      lit[ax] = v === 1 || v === 2 ? 1 : 0;
      high[ax] = v === 2 ? 1 : 0;
      own[ax] = v === SIGNATURE || v === BAR ? v : 0;
    }
    const colours =
      tint === null
        ? hiresColours(lit, high, screenByte * 7).map((c, ax) => rgba(own[ax] === SIGNATURE ? BLUE : own[ax] === BAR ? ORANGE : c))
        : Array.from({ length: n }, (_, ax) => rgba(lit[ax] || own[ax] ? tint : 0));
    const line = Uint32Array.from(of, (ax) => colours[ax]);
    for (let k = 0; k < HI; k++) out.set(line, (r * HI + k) * w);
  }
  return out;
}

/** The PC's pixels under `titleColours`' (`bytes` by `rows` from `byte0`, `y0`): 15 where the Apple's is lit, else 0. */
export function underColours(p: Indexed, byte0: number, y0: number, bytes: number, rows: number): Indexed {
  const out: Indexed = { width: bytes * 8, height: rows, pixels: new Uint8Array(bytes * 8 * rows), palette: [] };
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < bytes * 8; x++) {
      const ax = (x >> 3) * 7 + Math.floor(((x & 7) * 7) / 8);
      out.pixels[y * out.width + x] = p.pixels[(y0 + y) * p.width + (byte0 + Math.floor(ax / 7)) * 8 + (ax % 7)] ? 15 : 0;
    }
  return out;
}

/** The title's sheet, packed; null where it cannot be had (offline, its cache not filled): the EGA's art then. */
export async function loadApplePages(): Promise<ApplePages | null> {
  try {
    const { px, width } = await fetchSheet(APPLE2_TITLE_FILE, true);
    return packedPages(px, width);
  } catch {
    return null;
  }
}
