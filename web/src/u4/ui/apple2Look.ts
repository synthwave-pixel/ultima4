/**
 * apple2Look.ts
 *
 * The Apple II's looks' tiles (plan 10b; `docs/u4-looks-audit.md` §1, §5): Apple Color, and the //e's and //c's
 * monochrome monitors - the Apple's own 256 tiles from the sheets the tool ships (tools/art/u4apple2.ts:
 * apple2-u4-tiles.png in colour, apple2-u4-mono.png their lit bits), each fourteen pixels by sixteen spread over a
 * square, whole on black as the Apple drew them; a figure (0x100 on) with the black joined to its edge clear.
 *
 * They move as SUBS.s moved the Apple's own (AppleEffects, ticked with the EGA's tiles): the water and lava a line
 * down (scroll_tiles), the four fields new random dots each tick in their kind's colour and the campfire flickering
 * under the altar's bits (animate_fields), the flags' two rows swapped at random (animate_flags) - with the art's own
 * dice, never the game's. The squares are drawn again when the EGA's tile changes (cellArt), the campfire and the
 * flags each tick (APPLE_ALWAYS), as the EGA's do not move.
 */

import { CELL } from '../../ui/standardArt.ts';
import type { TileEffects } from '../../ui/animate.ts';
import {
  ALTAR,
  APPLE2_MONO_FILE,
  APPLE2_TILES_FILE,
  APPLE_COLUMNS,
  APPLE_H,
  APPLE_W,
  CAMPFIRE,
  FIELDS,
  FLAGS,
  SCROLLS,
  bitsOf,
  hiresRow,
} from './apple2Map.ts';
import { cellArt } from './pcLooks.ts';
import type { LookMade, LookSources } from './periodLooks.ts';
import { fetchSheet } from './remastered.ts';

/** A tile's pixels: fourteen by sixteen. */
const PX = APPLE_W * APPLE_H;

/** The Apple's 256 tiles as the sheets have them, end to end: each pixel's colour (0xRRGGBB) and whether it is lit. */
export class AppleTiles {
  constructor(
    readonly colour: Uint32Array,
    readonly bits: Uint8Array,
  ) {}

  /** From the two sheets (RGBA, `width` wide): the colour sheet's colours, the monochrome sheet's lit bits. */
  static from(colour: Uint8Array, mono: Uint8Array, width: number): AppleTiles {
    const c = new Uint32Array(256 * PX);
    const b = new Uint8Array(256 * PX);
    for (let t = 0; t < 256; t++)
      for (let y = 0; y < APPLE_H; y++)
        for (let x = 0; x < APPLE_W; x++) {
          const i = ((Math.floor(t / APPLE_COLUMNS) * APPLE_H + y) * width + (t % APPLE_COLUMNS) * APPLE_W + x) * 4;
          const k = t * PX + y * APPLE_W + x;
          c[k] = (colour[i] << 16) | (colour[i + 1] << 8) | colour[i + 2];
          b[k] = mono[i] | mono[i + 1] | mono[i + 2] ? 1 : 0;
        }
    return new AppleTiles(c, b);
  }

  /** Line `y` of tile `t` set from its two bytes, as the Apple's screen and a monochrome monitor show them. */
  setLine(t: number, y: number, b0: number, b1: number): void {
    const at = t * PX + y * APPLE_W;
    this.colour.set(hiresRow(b0, b1), at);
    this.bits.set(bitsOf(b0, b1), at);
  }

  /** Line `y` of tile `t`'s lit bits as its two bytes (the palette bits not kept: none). */
  lineBytes(t: number, y: number): [number, number] {
    const at = t * PX + y * APPLE_W;
    let [b0, b1] = [0, 0];
    for (let x = 0; x < 7; x++) {
      b0 |= this.bits[at + x] << x;
      b1 |= this.bits[at + 7 + x] << x;
    }
    return [b0, b1];
  }
}

/** The tiles drawn anew every tick, whatever the EGA's do: the campfire and the flags, and their figures'. */
export const APPLE_ALWAYS: readonly number[] = [CAMPFIRE, ...FLAGS.map((f) => f.tile)].flatMap((t) => [t, t + 0x100]);

/** SUBS.s's own moving of the Apple's tiles (scroll_tiles, animate_fields, animate_flags), a tick at a time. */
export class AppleEffects implements TileEffects {
  /** The art's own dice (xorshift): never the game's. */
  private seed: number;

  constructor(
    private readonly tiles: AppleTiles,
    seed = 0x2f1549,
  ) {
    this.seed = seed || 1;
    this.fields(); // the fields dotted from the first, as the Apple's animation had them before it drew
  }

  /** A random byte. */
  private rand(): number {
    let s = this.seed;
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    this.seed = s;
    return (s >>> 8) & 0xff;
  }

  tick(): void {
    this.scroll();
    this.fields();
    this.flags();
  }

  setClock(): void {}

  /** scroll_tiles: the deep, coast and shallow water and the lava a line down, the bottom line to the top. */
  private scroll(): void {
    const { colour, bits } = this.tiles;
    for (const t of SCROLLS)
      for (const a of [colour, bits]) {
        const at = t * PX;
        const last = a.slice(at + PX - APPLE_W, at + PX);
        a.copyWithin(at + APPLE_W, at, at + PX - APPLE_W);
        a.set(last, at);
      }
  }

  /**
   * animate_fields, line by line: two random bytes masked to the left byte's even pixels (0x55) and the right's
   * (0x2A) - poison as they are, fire with the palette bit; energy and sleep the other way round (the odd pixels),
   * energy with the palette bit - and the campfire's bits under the altar's on those pixels xored with them.
   */
  private fields(): void {
    const t = this.tiles;
    const [poison, energy, fire, sleep] = FIELDS;
    for (let y = 0; y < APPLE_H; y++) {
      const r1 = this.rand() & 0x55;
      const r2 = this.rand() & 0x2a;
      t.setLine(poison, y, r1, r2);
      t.setLine(fire, y, r1 | 0x80, r2 | 0x80);
      t.setLine(energy, y, r2 | 0x80, r1 | 0x80);
      t.setLine(sleep, y, r2, r1);
      const [a0, a1] = t.lineBytes(ALTAR, y);
      const [c0, c1] = t.lineBytes(CAMPFIRE, y);
      t.setLine(CAMPFIRE, y, ((r1 & a0) ^ c0) | 0x80, ((r2 & a1) ^ c1) | 0x80);
    }
  }

  /** animate_flags: each flag's two rows swapped, in its halves, one tick in two. */
  private flags(): void {
    const { colour, bits } = this.tiles;
    for (const f of FLAGS) {
      if (this.rand() & 0x80) continue;
      const [r0, r1] = f.rows.map((y) => f.tile * PX + y * APPLE_W);
      for (const half of f.halves)
        for (let x = half * 7; x < half * 7 + 7; x++) for (const a of [colour, bits]) [a[r0 + x], a[r1 + x]] = [a[r1 + x], a[r0 + x]];
    }
  }
}

/** 0xRRGGBB as RGBA in memory order, opaque. */
const rgba = (c: number): number => (0xff000000 | ((c & 0xff) << 16) | (c & 0xff00) | ((c >> 16) & 0xff)) >>> 0;

/**
 * Tile `t` (0-511; a figure from 0x100, its tile's) as a square (CELL by CELL, RGBA in memory order): in the Apple's
 * colours, or with `tint` its lit bits in that colour (a monochrome monitor's); each pixel spread over the square, a
 * figure's black joined to its edge clear.
 */
export function appleCell(tiles: AppleTiles, t: number, tint: number | null): Uint32Array {
  const at = (t & 0xff) * PX;
  const px = Array.from({ length: PX }, (_, i) => (tint === null ? tiles.colour[at + i] : tiles.bits[at + i] ? tint : 0));
  const ground = new Uint8Array(PX);
  if (t >= 0x100) {
    const stack: number[] = [];
    const reach = (x: number, y: number): void => {
      const k = y * APPLE_W + x;
      if (x < 0 || y < 0 || x >= APPLE_W || y >= APPLE_H || ground[k] || px[k] !== 0) return;
      ground[k] = 1;
      stack.push(k);
    };
    for (let x = 0; x < APPLE_W; x++) {
      reach(x, 0);
      reach(x, APPLE_H - 1);
    }
    for (let y = 0; y < APPLE_H; y++) {
      reach(0, y);
      reach(APPLE_W - 1, y);
    }
    while (stack.length) {
      const k = stack.pop()!;
      const [x, y] = [k % APPLE_W, Math.floor(k / APPLE_W)];
      reach(x + 1, y);
      reach(x - 1, y);
      reach(x, y + 1);
      reach(x, y - 1);
    }
  }
  const out = new Uint32Array(CELL * CELL);
  for (let y = 0; y < CELL; y++)
    for (let x = 0; x < CELL; x++) {
      const k = Math.floor((y * APPLE_H) / CELL) * APPLE_W + Math.floor((x * APPLE_W) / CELL);
      out[y * CELL + x] = ground[k] ? 0 : rgba(px[k]);
    }
  return out;
}

/**
 * An Apple look's maker (periodLooks.ts): its tiles from the shipped sheets, in colour (`tint` null) or on a
 * monochrome monitor of colour `tint`, moving as the Apple's did. Failing where a sheet is not to be had (offline, its
 * cache not filled), as Remastered's does: the tiles drawn before are kept (the EGA's in Retro) - though the look's
 * colours and line dungeon, made at once, are its own - and the tiles are tried again when the look is next chosen.
 */
export function appleMade(tint: number | null): (src: LookSources) => Promise<LookMade> {
  return async (src) => {
    const [colour, mono] = await Promise.all([fetchSheet(APPLE2_TILES_FILE, true), fetchSheet(APPLE2_MONO_FILE, true)]);
    const view = (s: { px: Uint8ClampedArray }): Uint8Array => new Uint8Array(s.px.buffer, s.px.byteOffset, s.px.length);
    const tiles = AppleTiles.from(view(colour), view(mono), colour.width);
    const effects = new AppleEffects(tiles);
    const art = cellArt(src.screenTiles, (t) => appleCell(tiles, t, tint), src.lettering, APPLE_ALWAYS);
    return { art, effects };
  };
}
