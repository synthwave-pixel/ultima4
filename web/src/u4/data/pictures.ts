/**
 * pictures.ts
 *
 * Ultima IV's full-screen pictures, 320x200: the title and introduction (TITLE.EXE's, packed with its LZW, lzw.ts)
 * and the game's own (AVATAR.EXE's, run-length packed, rle.ts: the start, the runes, the virtues, the key, the stone
 * circle). The Upgrade replaces AVATAR.EXE's with 256-colour ones (UPGRADE/<NAME>.EGA, a byte a pixel) and leaves
 * TITLE.EXE's as they were, so those show in EGA colours in the VGA look too.
 *
 * The CGA's pictures (.PIC, the player's own, installed beside the .EGA) are the CGA look's (readCgaPicture; the
 * owner's, 2026-12-15: each look in its machine's own pictures): TITLE.EXE's are the same LZW over a BSAVE of CGA
 * memory, AVATAR.EXE's are PC Paint files (CGA_DRV.ASM _pic_inflate). Each is given in the EGA colours that are CGA
 * palette 1's four - black, cyan (3), magenta (5), light grey (7) - so the screen draws it as it draws every picture.
 */

import type { GameFiles } from '../../data/files.ts';
import type { Tiles } from '../../game/settings.ts';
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

/** CGA palette 1's four colours (black, cyan, magenta, light grey) as the EGA colours that are the same. */
const CGA_AS_EGA = [0, 3, 5, 7];

/** NAME.PIC, the CGA's picture `name`, 320x200 in CGA_AS_EGA's colours. */
export function readCgaPicture(files: GameFiles, name: string): Indexed {
  const file = `${name.toUpperCase()}.PIC`;
  const data = files.get(file);
  const pixels = new Uint8Array(W * H);
  /** Row `y` from `src`'s 80 bytes at `at`: four pixels a byte, the leftmost in the high bits. */
  const row = (src: Uint8Array, at: number, y: number): void => {
    for (let x = 0; x < 80; x++) for (let k = 0; k < 4; k++) pixels[y * W + x * 4 + k] = CGA_AS_EGA[(src[at + x] >> (6 - 2 * k)) & 3];
  };
  const u16 = (i: number): number => data[i] | (data[i + 1] << 8);
  if (u16(0) === 0x1234) {
    // AVATAR.EXE's: PC Paint. A 17-byte header (320 by 200, 2 bits a pixel) and its extra bytes, then run-length blocks
    // (each its size, its unpacked size and its run marker: a marker, a count - 0 for a 16-bit one after - and a
    // value; any other byte itself), 16000 bytes of rows one after another, the bottom row first.
    if (u16(2) !== W || u16(4) !== H || data[10] !== 2 || data[11] !== 0xff) throw new Error(`${file}: not 320x200, 2 bits a pixel`);
    let p = 17 + u16(15);
    const blocks = u16(p);
    p += 2;
    const flat = new Uint8Array(16000);
    let o = 0;
    for (let b = 0; b < blocks; b++) {
      const end = p + u16(p);
      const mark = data[p + 4];
      p += 5;
      while (p < end) {
        let n = 1;
        let v = data[p++];
        if (v === mark) {
          n = data[p++];
          if (n === 0) {
            n = u16(p);
            p += 2;
          }
          v = data[p++];
        }
        if (o + n > flat.length) throw new Error(`${file}: a run past the end`);
        flat.fill(v, o, o + n);
        o += n;
      }
    }
    if (o !== flat.length) throw new Error(`${file}: ${o} bytes unpacked, expected ${flat.length}`);
    for (let r = 0; r < H; r++) row(flat, r * 80, H - 1 - r);
  } else {
    // TITLE.EXE's: LZW over a BSAVE (7 bytes) of CGA memory at B800:0000 - the even rows, then the odd from 0x2000.
    const u = lzwInflate(data);
    if (u.length !== 7 + 0x4000 || u[0] !== 0xfd) throw new Error(`${file}: ${u.length} bytes unpacked, expected ${7 + 0x4000}`);
    for (let y = 0; y < H; y++) row(u, 7 + (y & 1) * 0x2000 + (y >> 1) * 80, y);
  }
  return { width: W, height: H, pixels, palette: EGA_PALETTE };
}

/** Picture `name` as look `tiles` shows it: the CGA's own in the CGA look (where installed), else the EGA's. */
export function readLookPicture(files: GameFiles, name: string, tiles: Tiles): Indexed {
  if (tiles === 'pc-cga' && files.has(`${name.toUpperCase()}.PIC`)) return readCgaPicture(files, name);
  return readPicture(files, name, 'ega');
}
