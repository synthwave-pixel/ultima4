/**
 * shapes.ts
 *
 * Ultima IV's tiles and lettering, from the player's files: SHAPES.EGA and CHARSET.EGA (U4_INIT.C loads them,
 * 0x8000 and 0x1000 bytes), SHAPES.CGA and CHARSET.CGA for the CGA, and the Upgrade's SHAPES.VGA, CHARSET.VGA and
 * U4VGA.PAL (kept by the installer as UPGRADE/<NAME>). Each tile or glyph comes out as palette indices beside the
 * palette that colours them, so a look can recolour by index.
 *
 * - EGA: 4 bits a pixel, the left pixel in the high nibble, rows one after another.
 * - CGA: 2 bits a pixel, the left pixel in the top bits, the even rows first and then the odd rows, as the CGA's
 *   screen memory is laid out.
 * - VGA: a byte a pixel; the palette's 256 colours are 6-bit VGA values, scaled to 8 bits.
 */

import { EGA_PALETTE } from '../../data/tiles.ts';
import type { GameFiles } from '../../data/files.ts';

export { EGA_PALETTE };

/** An image as palette indices, `width` x `height`, row by row, with the palette (0xRRGGBB) they index. */
export interface Indexed {
  width: number;
  height: number;
  pixels: Uint8Array;
  palette: readonly number[];
}

export type ShapeKind = 'ega' | 'cga' | 'vga';

/**
 * The CGA's palette 1 at low intensity, as both of 1985's drivers set it (mode 4, the border black with the intensity
 * bit clear: CGA_DRV.ASM:1234-1245, SRC-TITLE/GRAPH.ASM:1383-1395): black, cyan, magenta, light grey. (Once high
 * intensity here, a bug: docs/fixing-1985.md, "Period looks".)
 */
export const CGA_PALETTE: readonly number[] = [0x000000, 0x00aaaa, 0xaa00aa, 0xaaaaaa];

/** A file of exactly `size` bytes, or an error naming it. */
export function sized(files: GameFiles, name: string, size: number): Uint8Array {
  const data = files.get(name);
  if (data.length !== size) throw new Error(`${name}: ${data.length} bytes, expected ${size}`);
  return data;
}

/** The Upgrade's palette: 256 entries of 6-bit red, green and blue. */
export function vgaPalette(files: GameFiles): number[] {
  const pal = sized(files, 'UPGRADE/U4VGA.PAL', 768);
  const eight = (v: number): number => Math.round(((v & 0x3f) * 255) / 63);
  return Array.from({ length: 256 }, (_, i) => (eight(pal[i * 3]) << 16) | (eight(pal[i * 3 + 1]) << 8) | eight(pal[i * 3 + 2]));
}

/** `count` images of `size` x `size` from `data`, packed as `kind` packs them. */
function cells(data: Uint8Array, count: number, size: number, kind: ShapeKind, palette: readonly number[]): Indexed[] {
  const bits = kind === 'ega' ? 4 : kind === 'cga' ? 2 : 8;
  const rowBytes = (size * bits) / 8;
  const cellBytes = rowBytes * size;
  return Array.from({ length: count }, (_, c) => {
    const pixels = new Uint8Array(size * size);
    for (let y = 0; y < size; y++) {
      // The CGA's even rows come first, then its odd rows.
      const row = kind === 'cga' ? (y % 2) * (cellBytes / 2) + (y >> 1) * rowBytes : y * rowBytes;
      for (let x = 0; x < size; x++) {
        const bit = x * bits;
        const b = data[c * cellBytes + row + (bit >> 3)];
        pixels[y * size + x] = bits === 8 ? b : (b >> (8 - bits - (bit & 7))) & ((1 << bits) - 1);
      }
    }
    return { width: size, height: size, pixels, palette };
  });
}

/** The 256 tiles of 16x16. */
export function readShapes(files: GameFiles, kind: ShapeKind): Indexed[] {
  if (kind === 'ega') return cells(sized(files, 'SHAPES.EGA', 0x8000), 256, 16, kind, EGA_PALETTE);
  if (kind === 'cga') return cells(sized(files, 'SHAPES.CGA', 0x4000), 256, 16, kind, CGA_PALETTE);
  return cells(sized(files, 'UPGRADE/SHAPES.VGA', 0x10000), 256, 16, kind, vgaPalette(files));
}

/** The 128 glyphs of 8x8 the game draws its text in (CHARSET.EGA's second half is never loaded). */
export function readCharset(files: GameFiles, kind: ShapeKind): Indexed[] {
  if (kind === 'ega') return cells(sized(files, 'CHARSET.EGA', 0x2000), 128, 8, kind, EGA_PALETTE);
  if (kind === 'cga') return cells(sized(files, 'CHARSET.CGA', 0x800), 128, 8, kind, CGA_PALETTE);
  return cells(sized(files, 'UPGRADE/CHARSET.VGA', 0x2000), 128, 8, kind, vgaPalette(files));
}
