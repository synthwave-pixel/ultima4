/**
 * titlePicture.ts
 *
 * Ultima IV's title as TITLE.EXE puts it together (C_0BCA, the title drawn whole; C_068C draws the same pieces one at a
 * time): pieces of TITLE.EGA laid where they go - "and", "Origin Systems Inc.", "Ultima IV", "present" (kept at the
 * picture's top, moved down between Origin and the logo), "Quest of the Avatar" and the box below - with Lord
 * British's signature and the line under Origin's name drawn dot by dot. The two creatures in the top corners, the
 * daemon and the dragon, are frames of ANIMATE.EGA, 48 by 32 pixels, played in TITLE.EXE's order (t_callback).
 *
 * The engine draws pictures in Ultima V's picture format (data/images.ts), so these are handed to it as such
 * (asResource), drawn with Effects.image.
 */

import type { TitleTables } from '../data/titleExe.ts';
import type { Indexed } from '../data/shapes.ts';
import { FLOWING } from './animate.ts';

const W = 320;
const H = 200;

/** The signature's colour (xu4's, cyan, as the EGA showed it) and the line's under Origin's name (dark red). */
export const SIGNATURE = 3;
export const BAR = 4;

/** A creature's frame: 6 bytes of 8 pixels across, 32 rows. */
export const FRAME_W = 48;
export const FRAME_H = 32;
/** Where the creatures stand: the daemon in the top left corner, the dragon in the top right (byte 34, 272). */
export const DAEMON_X = 0;
export const DRAGON_X = 34 * 8;

export function blank(w: number, h: number, palette: readonly number[]): Indexed {
  return { width: w, height: h, pixels: new Uint8Array(w * h), palette };
}

/**
 * Gra_3's copy, in its terms: `w` bytes (8 pixels each) by `h` rows, from byte `sx` of row `sy` of the picture, to
 * byte `dx` of row `dy` of the screen. `clear`, black left showing what is under it (the port's, for "present" over
 * the logo's top: see composeTitle).
 */
export function copy(
  to: Indexed,
  from: Indexed,
  w: number,
  h: number,
  sx: number,
  sy: number,
  dy: number,
  dx: number,
  clear = false,
): void {
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w * 8; x++) {
      const c = from.pixels[(sy + y) * from.width + sx * 8 + x];
      if (clear && c === 0) continue;
      to.pixels[(dy + y) * to.width + dx * 8 + x] = c;
    }
}

export function dot(to: Indexed, x: number, y: number, c: number): void {
  if (x >= 0 && x < to.width && y >= 0 && y < to.height) to.pixels[y * to.width + x] = c;
}

/**
 * How wide (in bytes) the title's lettering is copied: "Origin Systems Inc." from byte 9, "Quest of the Avatar" from
 * byte 3. TITLE.EXE's (the PC's); the Apple's lettering runs wider (apple2Title.ts APPLE_LAYOUT).
 */
export interface TitleLayout {
  origin: number;
  quest: number;
  /** The line under Origin as the picture has it (the CGA's TITLE.PIC: its magenta, every other pixel), not drawn. */
  barInPicture?: boolean;
}
export const PC_LAYOUT: TitleLayout = { origin: 21, quest: 33 };

/** The title whole, on black, without the creatures (C_0BCA). */
export function composeTitle(title: Indexed, t: TitleTables, layout: TitleLayout = PC_LAYOUT): Indexed {
  const out = blank(W, H, title.palette);
  // Lord British's signature (C_02D1), each dot two pixels wide.
  for (const [x, y] of t.signature) {
    dot(out, x, y, SIGNATURE);
    dot(out, x + 1, y, SIGNATURE);
  }
  copy(out, title, 4, 4, 19, 17, 17, 19); // "and"
  if (layout.barInPicture) out.pixels.set(title.pixels.subarray(31 * W + 86, 31 * W + 238), 31 * W + 86);
  else for (let x = 86; x < 238; x++) dot(out, x, 31, BAR); // the line
  copy(out, title, layout.origin, 9, 9, 21, 21, 9); // "Origin Systems Inc."
  copy(out, title, 30, 45, 5, 34, 34, 5); // "Ultima IV"
  // "present", from the picture's top to between Origin and the logo. Its five rows reach down over the logo's top;
  // drawn with its black left clear, the logo's tips there stay (the port's: TITLE.EXE's own copy is not known).
  copy(out, title, 15, 5, 14, 0, 33, 14, true);
  copy(out, title, layout.quest, 6, 3, 81, 80, 3); // "Quest of the Avatar", in two halves, each a row up
  copy(out, title, layout.quest, 6, 3, 87, 86, 3);
  copy(out, title, 40, 96, 0, 96, 96, 0); // the box
  return out;
}

/** Where Gra_0 draws the view (EGA pixels, inclusive): the box's inside, 19 squares by 5. */
export const VIEW_RECT: [number, number, number, number] = [8, 104, 311, 183];

/** The pixel row the box begins at (its top border's): the title's art is above it. */
export const BOX_Y = 96;

/**
 * Pictures of the title's to be drawn over themselves as scenes (Effects.image's 'scene': Remastered tones them), as
 * a picture resource: their black see-through. The title's art stands on the screen's black, the box's and the
 * menu's, which is left the EGA's: toned, the field round the art would stand apart from the box under it.
 */
export function litOver(pics: readonly Indexed[], clear: readonly (Uint8Array | null)[] = []): Uint8Array {
  return asResource(
    pics,
    pics.map((p, i) => p.pixels.map((c, k) => (c === 0 || clear[i]?.[k] ? 1 : 0))),
  );
}

/**
 * What of the title's `screen` is a scene, to be drawn over it as one (litOver): the art above the box, and with `view`
 * the view in the box (the opening's, 1985's picture of it); the rest of the box - its border, the copper's blue in
 * Enhanced, and its inside, the menu's - see-through, left as the screen has it. One 320-wide picture, down to the
 * view's last row with `view`, else to the box.
 */
export function sceneOver(screen: Indexed, view: boolean): Uint8Array {
  const h = view ? VIEW_RECT[3] + 1 : BOX_Y;
  const pic: Indexed = { ...screen, height: h, pixels: screen.pixels.slice(0, W * h) };
  const clear = new Uint8Array(W * h);
  for (let y = BOX_Y; y < h; y++)
    for (let x = 0; x < W; x++) clear[y * W + x] = view && x >= VIEW_RECT[0] && x <= VIEW_RECT[2] && y >= VIEW_RECT[1] ? 0 : 1;
  return litOver([pic], [clear]);
}

/**
 * The view's squares (19 by 5, row by row) in SHAPES.EGA's tiles, as Gra_0 draws them: 304 by 80. The flowing tiles
 * (the waters, the fields, lava: animate.ts FLOWING) run down `flow` rows, the bottom row coming round to the top, as
 * Gra_animFlow turns them in SHAPES.EGA's own copy.
 */
export function viewPicture(squares: ArrayLike<number>, tiles: readonly Indexed[], flow: number): Indexed {
  const columns = 19;
  const out = blank(columns * 16, 80, tiles[0].palette);
  for (let i = 0; i < columns * 5; i++) {
    const tile = tiles[squares[i]];
    const run = FLOWING.includes(squares[i]) ? flow & 15 : 0;
    const [ox, oy] = [(i % columns) * 16, Math.floor(i / columns) * 16];
    for (let y = 0; y < 16; y++) {
      const from = ((y - run + 16) & 15) * 16;
      out.pixels.set(tile.pixels.subarray(from, from + 16), (oy + y) * out.width + ox);
    }
  }
  return out;
}

/** A creature's frame `f` (0-17): the daemon's or the dragon's, out of ANIMATE.EGA. */
export function creatureFrame(animate: Indexed, t: TitleTables, dragon: boolean, f: number): Indexed {
  const out = blank(FRAME_W, FRAME_H, animate.palette);
  copy(out, animate, 6, FRAME_H, (dragon ? t.dragonX : t.daemonX)[f], t.frameY[f], 0, 0);
  return out;
}

/**
 * Pictures as one of Ultima V's picture files (data/images.ts picture): a count, then each picture's offset and its
 * mask's (none: 0); each picture its width, height and 16-colour pixels, two a byte, the left in the high nibble, a
 * row padded to a multiple of 8 pixels (4 bytes); a mask, where `masks` gives one (1 where the picture is clear), its
 * width, height and a bit a pixel, set where clear, the leftmost the high bit, a row padded to a byte.
 */
export function asResource(pics: readonly Indexed[], masks: readonly (Uint8Array | null)[] = []): Uint8Array {
  const stride = (w: number): number => ((w + 7) >> 3) * 4;
  const maskStride = (w: number): number => (w + 7) >> 3;
  const size = pics.reduce(
    (n, p, i) => n + 4 + stride(p.width) * p.height + (masks[i] ? 4 + maskStride(p.width) * p.height : 0),
    2 + pics.length * 4,
  );
  if (size > 0xffff) throw new Error(`asResource: ${size} bytes, more than an offset reaches`);
  const out = new Uint8Array(size);
  const v = new DataView(out.buffer);
  v.setUint16(0, pics.length, true);
  let at = 2 + pics.length * 4;
  pics.forEach((p, i) => {
    v.setUint16(2 + i * 4, at, true);
    v.setUint16(at, p.width, true);
    v.setUint16(at + 2, p.height, true);
    const s = stride(p.width);
    for (let y = 0; y < p.height; y++)
      for (let x = 0; x < p.width; x++) out[at + 4 + y * s + (x >> 1)] |= (p.pixels[y * p.width + x] & 15) << (x & 1 ? 0 : 4);
    at += 4 + s * p.height;
    const mask = masks[i];
    if (!mask) return;
    v.setUint16(4 + i * 4, at, true);
    v.setUint16(at, p.width, true);
    v.setUint16(at + 2, p.height, true);
    const m = maskStride(p.width);
    for (let y = 0; y < p.height; y++)
      for (let x = 0; x < p.width; x++) if (mask[y * p.width + x]) out[at + 4 + y * m + (x >> 3)] |= 0x80 >> (x & 7);
    at += 4 + m * p.height;
  });
  return out;
}
