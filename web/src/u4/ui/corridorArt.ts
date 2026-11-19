/**
 * corridorArt.ts
 *
 * Ultima V's dungeon corridor for Ultima IV's Remastered look (docs/u4-remastered-audit.md section 5), as the bake
 * ships it (tools/art/u4bake.ts): the pieces of DNG1-3.16, ITEMS.16 and MON0-7.16 Ultima IV's cells can draw,
 * laid out as a skin's sheet is (ui/skins.ts PIECES), in public/graphics/u4-u5-dungeon.png; and the corridor's tables
 * from DATA.OVL (where each piece goes, the face ahead by the cell's kind, the creatures' halves, the fields and the
 * fountain), in u4-u5-dungeon.json. Each file is rebuilt here as the picture resource the engine draws (Effects.image),
 * so Ultima V's restyling (ui/standardPictures.ts restyle, Screen.styled) takes it as it takes Ultima V's own.
 */

import { DataOvl } from '../../data/dataOvl.ts';
import type { Indexed } from '../data/shapes.ts';
import { EGA_PALETTE } from '../../data/tiles.ts';
import { TONED } from '../../ui/originals.ts';
import { PIECES, type PieceFile } from '../../ui/skins.ts';
import { CELL } from '../../ui/standardArt.ts';
import { NEW_DUNGEON_FILE, newCorridorFrom, type NewCorridor } from './newArt.ts';
import { fetchSheet, nearestEga, type U4Remastered } from './remastered.ts';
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

/** C_AC23's boxes by depth 0-3, EGA pixels across and down (dungeonView.ts PC_LINES.things): a thing's tile scaled into them. */
export const THING_BOXES: readonly { w: number; h: number }[] = [
  { w: 32, h: 48 },
  { w: 32, h: 32 },
  { w: 16, h: 16 },
  { w: 16, h: 8 },
];

/** What Ultima V's corridor has no piece for (docs/u4-remastered-audit.md section 5): the orb (the magic flash), the altar. */
export const LACKING_THINGS: readonly number[] = [0x4e, 0x4a];
/** And seven of Ultima IV's fifteen corridor creatures, by their first frame: troll, mimic, insects, phantom, orc, skeleton, rogue. */
export const LACKING_CREATURES: readonly number[] = [0xa4, 0xac, 0xb4, 0xbc, 0xc0, 0xc4, 0xc8];
/** The creatures are drawn at depths 1-3 only, as Ultima V's (drawMonster): the party's own cell is a fight. */
const CREATURE_DEPTHS = 3;

/**
 * The picture of Ultima IV's tile `tile` at `depth` in the lacking pieces (lackingPieces): the orb 0-3 and the altar
 * 4-7 by depth; a creature's frame tile at depth 1-3 from 8, its frames together. -1 where there is none.
 */
export function lackingIndex(tile: number, depth: number): number {
  const thing = LACKING_THINGS.indexOf(tile);
  if (thing >= 0) return depth >= 0 && depth < 4 ? thing * 4 + depth : -1;
  const k = LACKING_CREATURES.indexOf(tile & ~3);
  if (k < 0 || depth < 1 || depth > CREATURE_DEPTHS) return -1;
  return LACKING_THINGS.length * 4 + (k * 4 + (tile & 3)) * CREATURE_DEPTHS + depth - 1;
}

/** The toned colour (originals.ts TONED) nearest a pixel (RGBA in memory order), as its EGA index. */
function nearestToned(v: number): number {
  const [r, g, b] = [v & 0xff, (v >> 8) & 0xff, (v >> 16) & 0xff];
  let best = 0;
  let least = Infinity;
  TONED.forEach((c, i) => {
    const d = ((c >> 16) - r) ** 2 + (((c >> 8) & 0xff) - g) ** 2 + ((c & 0xff) - b) ** 2;
    if (d < least) [best, least] = [i, d];
  });
  return best;
}

/**
 * The pieces Ultima V's corridor has not, as one picture file (lackingIndex): each Ultima IV tile's Remastered square
 * (the art's own, StandardArt.figure - Ultima V's tile, or the player's own lifted and toned: decision 1(a)) scaled,
 * nearest, into its depth's box as 1985's C_AC23 scales a tile, clear where the square is, each pixel the toned colour
 * nearest it - so that restyle's 'creature' (Screen.styled) draws it back in Remastered's own colours, a block a pixel,
 * as it draws Ultima V's creatures.
 */
export function lackingPieces(r: U4Remastered): Uint8Array {
  const pics: Indexed[] = [];
  const masks: (Uint8Array | null)[] = [];
  const add = (tile: number, depth: number): void => {
    const { w, h } = THING_BOXES[depth];
    const square = r.art.figure(r.tileOf[tile]);
    const pixels = new Uint8Array(w * h);
    const mask = new Uint8Array(w * h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const v = square[Math.floor(((y + 0.5) * CELL) / h) * CELL + Math.floor(((x + 0.5) * CELL) / w)];
        if (v >>> 24 < 128) mask[y * w + x] = 1;
        else pixels[y * w + x] = nearestToned(v);
      }
    pics.push({ width: w, height: h, pixels, palette: EGA_PALETTE });
    masks.push(mask.includes(1) ? mask : null);
  };
  for (const t of LACKING_THINGS) for (let d = 0; d < 4; d++) add(t, d);
  for (const t of LACKING_CREATURES) for (let f = 0; f < 4; f++) for (let d = 1; d <= CREATURE_DEPTHS; d++) add(t + f, d);
  return asResource(pics, masks);
}

/**
 * The corridor as Remastered draws it: Ultima V's pieces rebuilt, its tables, the new pieces for what it has not (plan
 * 8f, newArt.ts: drawn as Ultima V's own are) and, where their sheet is not to be had, the lacking pieces in their place.
 */
export interface CorridorArt {
  files: Record<PieceFile, Uint8Array>;
  tables: DataOvl;
  lacking: Uint8Array;
  /** The orb, the altar and the seven creatures drawn new; null where their sheet was not to be had (`lacking` then). */
  fresh: NewCorridor | null;
}

/** The corridor made for `r` from the baked sheet (RGBA, `width` wide) and tables, and the new pieces (`fresh`) if had. */
export function makeCorridor(
  r: U4Remastered,
  rgba: Uint8Array,
  width: number,
  tables: CorridorTables,
  fresh: NewCorridor | null = null,
): CorridorArt {
  return { files: corridorFiles(rgba, width), tables: corridorTables(tables), lacking: lackingPieces(r), fresh };
}

/** The new pieces (NEW_DUNGEON_FILE) fetched as the app runs; null where they cannot be had. */
export async function loadNewCorridor(): Promise<NewCorridor | null> {
  try {
    const sheet = await fetchSheet(NEW_DUNGEON_FILE, true);
    return newCorridorFrom(new Uint8Array(sheet.px.buffer, sheet.px.byteOffset, sheet.px.length), sheet.width);
  } catch {
    return null;
  }
}

/**
 * The corridor fetched as the app runs (u4-u5-dungeon.png and .json, and the new pieces' sheet) and made for `r`; null
 * where either of Ultima V's cannot be had (the new pieces' failing alone leaves the lacking pieces in their place).
 */
export async function loadCorridor(r: U4Remastered): Promise<CorridorArt | null> {
  try {
    const [sheet, tables, fresh] = await Promise.all([
      fetchSheet('u4-u5-dungeon.png', true),
      fetch(`${import.meta.env.BASE_URL}graphics/u4-u5-dungeon.json`).then((res) => {
        if (!res.ok) throw new Error(`u4-u5-dungeon.json: ${res.status}`);
        return res.json() as Promise<CorridorTables>;
      }),
      loadNewCorridor(),
    ]);
    return makeCorridor(r, new Uint8Array(sheet.px.buffer, sheet.px.byteOffset, sheet.px.length), sheet.width, tables, fresh);
  } catch {
    return null;
  }
}
