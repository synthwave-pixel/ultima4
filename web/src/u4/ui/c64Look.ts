/**
 * c64Look.ts
 *
 * The C64 look (plan 10c; `docs/u4-looks-audit.md` §1, §5, the owner's answers): the 1985 Commodore 64 game's tiles, one
 * colour to a tile on black, from the sheet the tools made of the developer's Program side and shipped
 * (public/graphics/c64-u4-tiles.png, `npm run u4c64`) - the look asks nothing of the player's copy. Its colours alone
 * as its skin: Ultima V's C64 frame and sign, the line view's ink the C64's sixteen in their own order (c64Lines.ts
 * draws in the C64's colour numbers).
 *
 * The tiles move as 1985's SUBS (the Program side, at $0800) moves them, ticked in step with Ultima IV's own: the
 * waters and lava a row down (scroll_tiles, $1426: tiles 0, 1, 2 and 0x4C only), the four fields filled at random
 * (animate_fields and fillrand, $14A9, $14CC), the campfire's pixels under the altar's toggled at random (randfire,
 * $14D9), the flags' two rows swapped now and then (animate_flags, $1504) - on dice of the look's own, never the game's.
 */

import type { TileEffects } from '../../ui/animate.ts';
import { C64_PALETTE, inkOf, SKIN_SPECS, type Skin } from '../../ui/skins.ts';
import { CELL, SHEET_COLUMNS, StandardArt } from '../../ui/standardArt.ts';
import { ONE_COLOUR, oneColour } from '../game/c64Lines.ts';
import { indexedCell } from './pcLooks.ts';
import type { LookMade, LookSources } from './periodLooks.ts';
import { fetchSheet } from './remastered.ts';

/** The shipped sheet: 256 tiles of 16 x 16, sixteen a row, in the C64's colours. */
export const C64_SHEET = 'c64-u4-tiles.png';
/** The C64's title: its picture, its creatures' frames and its colours (tools/art/u4c64.ts c64TitleSheet). */
export const C64_TITLE_FILE = 'c64-u4-title.png';
/** The line view's one colour: light grey, the C64 remaster's full light ($F0 in its colour cells, dungeon.s light_color). */
export const VIEW_COLOUR = 15;

const N = 16;
/** 0xRRGGBB as RGBA in memory order, opaque. */
const rgba = (c: number): number => (0xff000000 | ((c & 0xff) << 16) | (c & 0xff00) | ((c >> 16) & 0xff)) >>> 0;

/** The sheet's pixels (RGBA, `width` wide) as the C64's colour numbers, 256 to a tile in tile order. */
export function c64Pixels(rgbaPx: Uint8Array | Uint8ClampedArray, width: number): Uint8Array {
  const out = new Uint8Array(256 * N * N);
  const near = new Map<number, number>();
  const index = (c: number): number => {
    let k = near.get(c);
    if (k === undefined) {
      const d = (p: number): number =>
        ((p >> 16) - (c >> 16)) ** 2 + (((p >> 8) & 0xff) - ((c >> 8) & 0xff)) ** 2 + ((p & 0xff) - (c & 0xff)) ** 2;
      const pal: readonly number[] = C64_PALETTE;
      k = pal.reduce((best, p, i) => (d(p) < d(pal[best]) ? i : best), 0);
      near.set(c, k);
    }
    return k;
  };
  for (let t = 0; t < 256; t++)
    for (let i = 0; i < N * N; i++) {
      const at = (((t >> 4) * N + (i >> 4)) * width + (t & 15) * N + (i & 15)) * 4;
      out[t * 256 + i] = index((rgbaPx[at] << 16) | (rgbaPx[at + 1] << 8) | rgbaPx[at + 2]);
    }
  return out;
}

/** scroll_tiles: deep, shallow and shoal water, lava. */
const FLOWING = [0x00, 0x01, 0x02, 0x4c];
/** animate_fields: the poison, energy, fire and sleep fields. */
const FIELDS = [0x44, 0x45, 0x46, 0x47];
/** randfire: the campfire, flickering under the altar's bits. */
const CAMPFIRE = 0x4b;
const ALTAR = 0x4a;
/**
 * animate_flags: each flag's two rows and which half (the C64's tiles are two 8-pixel cells across), swapped at one in
 * two - the towne's, the castle's, Lord British's castle's middle, the ships west and east.
 */
const FLAGS: readonly (readonly [tile: number, a: number, b: number, x0: number, x1: number])[] = [
  [0x0a, 3, 4, 0, 8], // $B0A3, $B0A4
  [0x0b, 1, 2, 8, 16], // $B0B9, $B0BA
  [0x0e, 1, 2, 0, 8], // $B0E1, $B0E2
  [0x10, 2, 3, 0, 16], // $B102, $B103, $B10A, $B10B
  [0x12, 2, 3, 0, 16], // $B122, $B123, $B12A, $B12B
];
/** The tiles the C64 moves that Ultima IV's own EGA tiles never do, drawn again each tick (with their figures'). */
const MOVED_ALONE = [CAMPFIRE, ...FLAGS.map(([t]) => t)];

/** The C64's tiles moving, a tick at a time, in `pixels` (c64Pixels). */
export class C64Effects implements TileEffects {
  /** Each tile's one colour: the colour of its lit pixels (the C64's colour table's), as the sheet shows it. */
  private readonly colour = new Uint8Array(256);

  constructor(
    private readonly pixels: Uint8Array,
    private seed = 0x6502,
  ) {
    for (let t = 0; t < 256; t++) this.colour[t] = pixels.subarray(t * 256, t * 256 + 256).find((v) => v !== 0) ?? 0;
  }

  /** The look's own dice: a coin, from a small generator of its own (xorshift), never the game's. */
  private coin(): boolean {
    this.seed ^= this.seed << 13;
    this.seed ^= this.seed >>> 17;
    this.seed ^= this.seed << 5;
    return ((this.seed >>> 0) & 0x100) !== 0;
  }

  tick(): void {
    const p = this.pixels;
    for (const t of FLOWING) {
      const at = t * 256;
      const last = p.slice(at + 15 * N, at + 256);
      p.copyWithin(at + N, at, at + 15 * N);
      p.set(last, at);
    }
    for (const t of FIELDS) for (let i = 0; i < 256; i++) p[t * 256 + i] = this.coin() ? this.colour[t] : 0;
    for (let i = 0; i < 256; i++)
      if (p[ALTAR * 256 + i] && this.coin()) p[CAMPFIRE * 256 + i] = p[CAMPFIRE * 256 + i] ? 0 : this.colour[CAMPFIRE];
    for (const [t, a, b, x0, x1] of FLAGS) {
      if (!this.coin()) continue;
      for (let x = x0; x < x1; x++) {
        const [i, j] = [t * 256 + a * N + x, t * 256 + b * N + x];
        [p[i], p[j]] = [p[j], p[i]];
      }
    }
  }

  /** The C64's tiles hold no clock. */
  setClock(): void {}
}

/**
 * The C64 look from its tiles' pixels (c64Pixels): cells 0-0x1FF its tiles as PC CGA's are drawn (pcLooks.ts
 * indexedCell: whole on black, a figure's black ground clear), cells ONE_COLOUR on each tile lit in VIEW_COLOUR for
 * the line view's things; moving by C64Effects.
 */
export function c64Made(src: LookSources, pixels: Uint8Array): LookMade {
  const cells = 0x300;
  const art = new StandardArt(new Uint32Array(SHEET_COLUMNS * CELL * (cells / SHEET_COLUMNS) * CELL), SHEET_COLUMNS * CELL, {});
  art.squares = true;
  if (src.lettering) [art.font, art.runes, art.caps] = [src.lettering.font, src.lettering.runes, src.lettering.caps];
  const lit = rgba(C64_PALETTE[VIEW_COLOUR]);
  const black = rgba(0);
  const inViewColour = (t: number): Uint32Array => {
    const out = new Uint32Array(CELL * CELL);
    const k = CELL / N;
    for (let i = 0; i < CELL * CELL; i++)
      out[i] = pixels[t * 256 + Math.floor(i / CELL / k) * N + Math.floor((i % CELL) / k)] ? lit : black;
    return out;
  };
  art.useDerived(
    src.screenTiles,
    Array.from({ length: cells }, (_, t) => t),
    (_tiles, t) => (t >= ONE_COLOUR ? inViewColour(t & 0xff) : indexedCell(pixels, C64_PALETTE, t)),
    [
      ...MOVED_ALONE,
      ...MOVED_ALONE.map((t) => t | 0x100),
      ...FIELDS,
      ...FIELDS.map((t) => t | 0x100),
      ...FLOWING.map((t) => ONE_COLOUR + t),
    ],
  );
  oneColour.made = true;
  return { art, effects: new C64Effects(pixels) };
}

/** The C64 look made from the shipped sheet, fetched as the app runs; failing where it cannot be had (offline, uncached). */
export async function loadC64(src: LookSources): Promise<LookMade> {
  const sheet = await fetchSheet(C64_SHEET, true);
  return c64Made(src, c64Pixels(sheet.px, sheet.width));
}

/**
 * The C64's colours alone: Ultima V's C64 frame (its blue, white) and sign; the line view's ink the C64's sixteen in
 * their own order, so the C64 line view's inks are the C64's colour numbers (c64Lines.ts); its lettering the EGA's
 * sixteen as the nearest of the C64's (Skin.text: a greyed line its light grey, apart from its white).
 */
export function c64Skin(): Skin {
  const { sign, frame } = SKIN_SPECS.c64!.colours;
  return { name: 'c64', ink: Uint32Array.from(C64_PALETTE, rgba), text: inkOf(C64_PALETTE), sign, frame, piece: () => null };
}
