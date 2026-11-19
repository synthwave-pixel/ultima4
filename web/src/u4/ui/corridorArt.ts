/**
 * corridorArt.ts
 *
 * Ultima V's dungeon corridor for Ultima IV's Remastered look (docs/u4-remastered-audit.md section 5), as the bake
 * ships it (tools/art/u4remastered.ts): the pieces of DNG1-3.16, ITEMS.16 and MON0-7.16 Ultima IV's cells can draw,
 * laid out as a skin's sheet is (ui/skins.ts PIECES), in public/graphics/u4-u5-dungeon.png; and the corridor's tables
 * from DATA.OVL (where each piece goes, the face ahead by the cell's kind, the creatures' halves, the fields and the
 * fountain), in u4-u5-dungeon.json. Each file is rebuilt here as the picture resource the engine draws (Effects.image),
 * so Ultima V's restyling (ui/standardPictures.ts restyle, Screen.styled) takes it as it takes Ultima V's own.
 */

import { DataOvl } from '../../data/dataOvl.ts';
import type { Indexed } from '../data/shapes.ts';
import { EGA_PALETTE } from '../../data/tiles.ts';
import { PIECES, type PieceFile } from '../../ui/skins.ts';
import { nearestEga } from './remastered.ts';
import { asResource } from './titlePicture.ts';

/** The files, in PIECES' order. */
export const CORRIDOR_FILES: readonly PieceFile[] = [
  'DNG1',
  'DNG2',
  'DNG3',
  'ITEMS',
  'MON0',
  'MON1',
  'MON2',
  'MON3',
  'MON4',
  'MON5',
  'MON6',
  'MON7',
];

/**
 * Whether the bake ships piece `i` of `file`: one Ultima IV's cells can draw. Of a wall set, not 8 and 24 (no
 * depth's: DATA.OVL 0x2E8A gives the face ahead 9-11 and 13-15, and 12 underfoot) nor 20-27 (the special wall - the
 * stalactites, the fall of rock, the skeleton - Ultima IV has none of); of ITEMS, the ladders, fountain, hole and chest
 * (0-15), not Ultima V's 0x70 cell's (16-19); every creature's.
 */
export function corridorPiece(file: PieceFile, i: number): boolean {
  if (file.startsWith('DNG')) return i !== 8 && i < 20;
  return file === 'ITEMS' ? i < 16 : true;
}

/** The DATA.OVL span the corridor's tables lie in (dungeon.ts reads them at 0x2E26 to 0x2F2F). */
export const TABLES_FROM = 0x2e26;
export const TABLES_TO = 0x2f30;

/** The tables as baked: DATA.OVL's bytes from `from` on. */
export interface CorridorTables {
  from: number;
  bytes: number[];
}

/** The tables as DATA.OVL itself reads them, at their own addresses (bytes, words, signed), for the corridor's drawing. */
export function corridorTables(t: CorridorTables): DataOvl {
  const data = new Uint8Array(t.from + t.bytes.length + 0x10);
  data.set(t.bytes, t.from + 0x10); // DATA.OVL's data segment begins 0x10 into the file (dataOvl.ts)
  return new DataOvl(data);
}

/**
 * Each file rebuilt from the baked sheet (RGBA, `width` wide, PIECES' layout) as a picture resource: its pieces in
 * their numbers, each in its EGA colours with a mask where it is clear; a piece not shipped an empty picture.
 */
export function corridorFiles(rgba: Uint8Array, width: number): Record<PieceFile, Uint8Array> {
  const out = {} as Record<PieceFile, Uint8Array>;
  for (const file of CORRIDOR_FILES) {
    const pieces = PIECES.filter((p) => p.file === file).sort((a, b) => a.i - b.i);
    const pics: Indexed[] = [];
    const masks: (Uint8Array | null)[] = [];
    for (const p of pieces) {
      if (!corridorPiece(file, p.i)) {
        pics.push({ width: 0, height: 0, pixels: new Uint8Array(), palette: EGA_PALETTE });
        masks.push(null);
        continue;
      }
      const pixels = new Uint8Array(p.w * p.h);
      const mask = new Uint8Array(p.w * p.h);
      for (let y = 0; y < p.h; y++)
        for (let x = 0; x < p.w; x++) {
          const o = ((p.y + y) * width + p.x + x) * 4;
          if (rgba[o + 3] < 128) mask[y * p.w + x] = 1;
          else pixels[y * p.w + x] = nearestEga(rgba[o], rgba[o + 1], rgba[o + 2]);
        }
      pics.push({ width: p.w, height: p.h, pixels, palette: EGA_PALETTE });
      masks.push(mask.includes(1) ? mask : null);
    }
    out[file] = asResource(pics, masks);
  }
  return out;
}
