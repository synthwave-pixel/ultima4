/**
 * pcLooks.ts
 *
 * The period looks drawn from the player's own PC files (`docs/u4-looks-audit.md` §2): PC CGA from SHAPES.CGA, in the
 * CGA's palette 1 at low intensity, and Upgrade VGA from the Upgrade's SHAPES.VGA in its U4VGA.PAL (kept by the
 * installer as UPGRADE/<NAME>; GOG's copy has it, Steam's not). Each tile whole on black, as the PC drew it
 * (StandardArt.squares), a person or creature's black ground left clear (a figure, 0x100 on), lettered as PC EGA is.
 *
 * The art is drawn from the tiles a byte a pixel, kept here and flowed by PixelFlow in step with the EGA's tiles: the
 * art redraws a tile when the EGA's changes (StandardArt.useDerived over the screen's tiles), from these. The
 * general form (cellArt) takes any look's cells, for 10b's and 10c's.
 */

import type { GameFiles } from '../../data/files.ts';
import { HI } from '../../ui/framebuffer.ts';
import { CELL, SHEET_COLUMNS, StandardArt } from '../../ui/standardArt.ts';
import { CGA_PALETTE, readShapes, vgaPalette, type Indexed } from '../data/shapes.ts';
import { PixelFlow } from './animate.ts';
import type { LookMade, LookSources } from './periodLooks.ts';
import type { Lettering } from './remastered.ts';

const N = 16;

/** 0xRRGGBB as RGBA in memory order, opaque. */
const rgba = (c: number): number => (0xff000000 | ((c & 0xff) << 16) | (c & 0xff00) | ((c >> 16) & 0xff)) >>> 0;

/** The 256 tiles' pixels (palette indices) end to end, 256 bytes a tile. */
export function tilePixels(tiles: readonly Indexed[]): Uint8Array {
  const out = new Uint8Array(256 * N * N);
  tiles.forEach((t, i) => out.set(t.pixels.subarray(0, N * N), i * N * N));
  return out;
}

/**
 * Tile `t` (0-511, a figure from 0x100 its tile's) of `pixels` in `palette`, CELL by CELL (RGBA in memory order): each
 * pixel HI by HI, a figure's black (index 0) joined to its edge left clear.
 */
export function indexedCell(pixels: Uint8Array, palette: readonly number[], t: number): Uint32Array {
  const at = (t & 0xff) * N * N;
  const ground = new Uint8Array(N * N);
  if (t >= 0x100) {
    const stack: number[] = [];
    const reach = (x: number, y: number): void => {
      const k = y * N + x;
      if (x < 0 || y < 0 || x >= N || y >= N || ground[k] || pixels[at + k] !== 0) return;
      ground[k] = 1;
      stack.push(k);
    };
    for (let i = 0; i < N; i++) {
      reach(i, 0);
      reach(i, N - 1);
      reach(0, i);
      reach(N - 1, i);
    }
    while (stack.length) {
      const k = stack.pop()!;
      const [x, y] = [k % N, Math.floor(k / N)];
      reach(x + 1, y);
      reach(x - 1, y);
      reach(x, y + 1);
      reach(x, y - 1);
    }
  }
  const out = new Uint32Array(CELL * CELL);
  for (let i = 0; i < N * N; i++) {
    if (ground[i]) continue;
    const v = rgba(palette[pixels[at + i]] ?? 0);
    const [x, y] = [(i % N) * HI, Math.floor(i / N) * HI];
    for (let r = 0; r < HI; r++) out.fill(v, (y + r) * CELL + x, (y + r) * CELL + x + HI);
  }
  return out;
}

/**
 * A look's tiles as the screen draws them: `cell(t, tick)` each of the 512 (CELL by CELL, RGBA), drawn again whenever
 * the screen's EGA tile `t` changes and each tick for those `always` drawn anew; each tile whole on black, lettered as
 * `lettering` is (the Enhanced interface's; Retro letters in the screen's fonts).
 */
export function cellArt(
  screenTiles: Uint8Array,
  cell: (t: number, tick: number) => Uint32Array,
  lettering: Lettering | null,
  always: Iterable<number> = [],
): StandardArt {
  const rows = 512 / SHEET_COLUMNS;
  const art = new StandardArt(new Uint32Array(SHEET_COLUMNS * CELL * rows * CELL), SHEET_COLUMNS * CELL, {});
  art.squares = true;
  if (lettering) [art.font, art.runes, art.caps] = [lettering.font, lettering.runes, lettering.caps];
  art.useDerived(
    screenTiles,
    Array.from({ length: 512 }, (_, t) => t),
    (_tiles, t, tick) => cell(t, tick),
    always,
  );
  return art;
}

/** A look from tiles a byte a pixel in `palette`, flowing in step with the EGA's (PixelFlow). */
export function indexedTileArt(src: LookSources, tiles: readonly Indexed[], palette: readonly number[]): LookMade {
  const pixels = tilePixels(tiles);
  const art = cellArt(src.screenTiles, (t) => indexedCell(pixels, palette, t), src.lettering);
  return { art, effects: new PixelFlow(pixels) };
}

/** PC CGA: the player's SHAPES.CGA in the CGA's four colours. */
export function cgaMade(src: LookSources): LookMade {
  return indexedTileArt(src, readShapes(src.files, 'cga'), CGA_PALETTE);
}

/**
 * Whether the player's copy has the Upgrade's tiles and palette whole (GOG's, installed; Steam's has no Upgrade): each
 * its size, as the installer keeps them unmeasured - a damaged one never offered, nor read where a look is laid out.
 */
export function hasUpgrade(files: GameFiles): boolean {
  const whole = (name: string, size: number): boolean => files.has(name) && files.get(name).length === size;
  return whole('UPGRADE/SHAPES.VGA', 0x10000) && whole('UPGRADE/U4VGA.PAL', 768);
}

/** Upgrade VGA: the Upgrade's SHAPES.VGA in its U4VGA.PAL. */
export function vgaMade(src: LookSources): LookMade {
  return indexedTileArt(src, readShapes(src.files, 'vga'), vgaPalette(src.files));
}
