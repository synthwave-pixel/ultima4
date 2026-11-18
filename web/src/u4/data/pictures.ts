/**
 * pictures.ts
 *
 * Ultima IV's full-screen pictures, 320x200: the title and introduction (TITLE.EXE's, packed with its LZW, lzw.ts)
 * and the game's own (AVATAR.EXE's, run-length packed, rle.ts: the start, the runes, the virtues, the key, the stone
 * circle). The Upgrade replaces AVATAR.EXE's with 256-colour ones (UPGRADE/<NAME>.EGA, a byte a pixel) and leaves
 * TITLE.EXE's as they were, so those show in EGA colours in the VGA look too.
 *
 * The CGA's pictures (.PIC) are packed differently and are read with the CGA look (the design's step 10).
 */

import type { GameFiles } from '../../data/files.ts';
import { lzwInflate } from './lzw.ts';
import { unRle } from './rle.ts';
import { EGA_PALETTE, vgaPalette, type Indexed } from './shapes.ts';

const W = 320;
const H = 200;

/** The pictures TITLE.EXE draws, packed with its LZW. */
export const LZW_PICTURES: readonly string[] = [
  'TITLE',
  'ANIMATE',
  'TREE',
  'PORTAL',
  'OUTSIDE',
  'INSIDE',
  'WAGON',
  'GYPSY',
  'ABACUS',
  'HONCOM',
  'VALJUS',
  'SACHONOR',
  'SPIRHUM',
];

/** 4-bit pixels, the left in the high nibble, as 320x200 indices. */
function nibbles(packed: Uint8Array, name: string): Uint8Array {
  if (packed.length !== (W * H) / 2) throw new Error(`${name}: ${packed.length} bytes unpacked, expected ${(W * H) / 2}`);
  const pixels = new Uint8Array(W * H);
  for (let i = 0; i < packed.length; i++) {
    pixels[i * 2] = packed[i] >> 4;
    pixels[i * 2 + 1] = packed[i] & 0x0f;
  }
  return pixels;
}

/** The picture `name` (TITLE, START, RUNE_0...), in the EGA's colours or the Upgrade's. */
export function readPicture(files: GameFiles, name: string, kind: 'ega' | 'vga'): Indexed {
  const upper = name.toUpperCase();
  const file = `${upper}.EGA`;
  if (LZW_PICTURES.includes(upper))
    return { width: W, height: H, pixels: nibbles(lzwInflate(files.get(file)), file), palette: EGA_PALETTE };
  if (kind === 'vga') return { width: W, height: H, pixels: unRle(files.get(`UPGRADE/${file}`), W * H), palette: vgaPalette(files) };
  return { width: W, height: H, pixels: nibbles(unRle(files.get(file), (W * H) / 2), file), palette: EGA_PALETTE };
}
