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
import { pieceAt, PIECES, type PieceFile } from '../../ui/skins.ts';
import { CELL } from '../../ui/standardArt.ts';
import { NEW_CREATURES, NEW_DUNGEON_FILE, NEW_THINGS, creatureFrames, newCorridorFrom, type NewCorridor } from './newArt.ts';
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

/** Ultima V's creature's box at `depth` (1-3), EGA pixels: its two halves side by side (MON0-7's pieces, 48x66, 32x25, 16x6). */
export function creatureBox(depth: number): { w: number; h: number } {
  const half = pieceAt('MON0', depth - 1)!;
  return { w: half.w * 2, h: half.h };
}

/**
 * Which of the lacking pieces' files (lackingPieces) holds Ultima IV's tile `tile`: the orb's or the altar's by its
 * tile, a creature's by its first frame; -1 for none.
 */
export function lackingFile(tile: number): number {
  if (LACKING_THINGS.includes(tile)) return tile;
  return LACKING_CREATURES.includes(tile & ~3) ? tile & ~3 : -1;
}

/**
 * The picture of Ultima IV's tile `tile` at `depth` in its file (lackingFile): the orb's and the altar's by depth
 * (0-3); a creature's by its frame and depth (1-3), its frame's three together. -1 where there is none.
 */
export function lackingIndex(tile: number, depth: number): number {
  if (LACKING_THINGS.includes(tile)) return depth >= 0 && depth < 4 ? depth : -1;
  if (lackingFile(tile) < 0 || depth < 1 || depth > CREATURE_DEPTHS) return -1;
  return (tile & 3) * CREATURE_DEPTHS + depth - 1;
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

/** The opaque part of `squares` together (alpha 128 up): [x0, y0, x1, y1] in the square, or none (x1 -1). */
function boundsOf(squares: readonly Uint32Array[]): [number, number, number, number] {
  let [x0, y0, x1, y1] = [CELL, CELL, -1, -1];
  for (const sq of squares)
    for (let y = 0; y < CELL; y++)
      for (let x = 0; x < CELL; x++)
        if (sq[y * CELL + x] >>> 24 >= 128) [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
  return [x0, y0, x1, y1];
}

/**
 * The pieces Ultima V's corridor has not, a picture file each by its tile (lackingFile, lackingIndex): each Ultima IV tile's Remastered square
 * (the art's own, StandardArt.figure - Ultima V's tile, or the player's own lifted and toned: decision 1(a)), clear where
 * the square is, each pixel the toned colour nearest it - so that restyle's 'creature' (Screen.styled) draws it back in
 * Remastered's own colours, a block a pixel, as it draws Ultima V's creatures. The orb and the altar scaled, nearest,
 * into C_AC23's box for their depth, as 1985 scales a tile; a creature in Ultima V's creature's box (creatureBox), its
 * figure - the outline of its four frames together, so that only what moves moves - made as tall as the box or as wide,
 * whichever it reaches first, standing on the box's foot, centred across (Framebuffer.figure's fitting).
 *
 * Where plan 8f's new pieces are had (`fresh`, newArt.ts), they are the files' source, piece for piece at the same
 * sizes: each creature drawn as Ultima V's are, its frames made whole from its halves (creatureFrames), the orb and
 * the altar drawn at C_AC23's boxes; the Remastered tiles scaled only where they are not.
 */
export function lackingPieces(r: U4Remastered, fresh: NewCorridor | null = null): Map<number, Uint8Array> {
  const out = new Map<number, Uint8Array>();
  if (fresh) {
    NEW_THINGS.forEach((k, i) => out.set(LACKING_THINGS[i], fresh.things[k]));
    NEW_CREATURES.forEach((k, i) => out.set(LACKING_CREATURES[i], creatureFrames(fresh.creatures[k])));
    return out;
  }
  let pics: Indexed[] = [];
  let masks: (Uint8Array | null)[] = [];
  /** The pictures made since the last, as the file of `tile`. */
  const file = (tile: number): void => {
    out.set(tile, asResource(pics, masks));
    [pics, masks] = [[], []];
  };
  /** `square` into a w by h picture: pixel (x, y) is the square's at `from(x, y)`, or clear (null). */
  const add = (square: Uint32Array, w: number, h: number, from: (x: number, y: number) => number | null): void => {
    const pixels = new Uint8Array(w * h);
    const mask = new Uint8Array(w * h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const at = from(x, y);
        const v = at === null ? 0 : square[at];
        if (v >>> 24 < 128) mask[y * w + x] = 1;
        else pixels[y * w + x] = nearestToned(v);
      }
    pics.push({ width: w, height: h, pixels, palette: EGA_PALETTE });
    masks.push(mask.includes(1) ? mask : null);
  };
  for (const t of LACKING_THINGS)
    for (let d = 0; d < 4; d++) {
      const { w, h } = THING_BOXES[d];
      add(r.art.figure(r.tileOf[t]), w, h, (x, y) => Math.floor(((y + 0.5) * CELL) / h) * CELL + Math.floor(((x + 0.5) * CELL) / w));
      if (d === 3) file(t);
    }
  for (const t of LACKING_CREATURES) {
    const squares = [0, 1, 2, 3].map((f) => r.art.figure(r.tileOf[t + f]));
    const [x0, y0, x1, y1] = boundsOf(squares);
    const [fw, fh] = [x1 - x0 + 1, y1 - y0 + 1];
    for (let f = 0; f < 4; f++)
      for (let d = 1; d <= CREATURE_DEPTHS; d++) {
        const { w, h } = creatureBox(d);
        const k = x1 < 0 ? 1 : Math.min(w / fw, h / fh);
        const [dw, dh] = [Math.max(1, Math.round(fw * k)), Math.max(1, Math.round(fh * k))];
        const [ox, oy] = [Math.floor((w - dw) / 2), h - dh];
        add(squares[f], w, h, (x, y) =>
          x1 < 0 || x < ox || x >= ox + dw || y < oy
            ? null
            : (y0 + Math.min(fh - 1, Math.floor((y - oy) / k))) * CELL + x0 + Math.min(fw - 1, Math.floor((x - ox) / k)),
        );
      }
    file(t);
  }
  return out;
}

/** The corridor as Remastered draws it: Ultima V's pieces rebuilt, its tables, and the pieces it has not. */
export interface CorridorArt {
  files: Record<PieceFile, Uint8Array>;
  tables: DataOvl;
  /** The pieces it has not, a file each by Ultima IV's tile (lackingFile). */
  lacking: Map<number, Uint8Array>;
}

/**
 * The corridor made for `r` from the baked sheet (RGBA, `width` wide) and tables, the lacking pieces from the new art
 * (`fresh`, plan 8f) where it is had.
 */
export function makeCorridor(
  r: U4Remastered,
  rgba: Uint8Array,
  width: number,
  tables: CorridorTables,
  fresh: NewCorridor | null = null,
): CorridorArt {
  return { files: corridorFiles(rgba, width), tables: corridorTables(tables), lacking: lackingPieces(r, fresh) };
}

/** What the corridor is made from, fetched: the baked sheet (RGBA, `width` wide), the tables, the new pieces (plan 8f) if had. */
export interface CorridorSource {
  rgba: Uint8Array;
  width: number;
  tables: CorridorTables;
  fresh?: NewCorridor | null;
}

/** The new pieces' sheet (plan 8f: NEW_DUNGEON_FILE) fetched as the app runs; null where it cannot be had (8e's scaled tiles then). */
export async function loadNewCorridor(): Promise<NewCorridor | null> {
  try {
    const sheet = await fetchSheet(NEW_DUNGEON_FILE, true);
    return newCorridorFrom(new Uint8Array(sheet.px.buffer, sheet.px.byteOffset, sheet.px.length), sheet.width);
  } catch {
    return null;
  }
}

/**
 * The corridor's sheet and tables fetched as the app runs (u4-u5-dungeon.png and .json), and the new pieces' (its
 * failing alone leaves the scaled tiles); null where either of Ultima V's cannot be had.
 */
export async function fetchCorridor(): Promise<CorridorSource | null> {
  try {
    const [sheet, tables, fresh] = await Promise.all([
      fetchSheet('u4-u5-dungeon.png', true),
      fetch(`${import.meta.env.BASE_URL}graphics/u4-u5-dungeon.json`).then((res) => {
        if (!res.ok) throw new Error(`u4-u5-dungeon.json: ${res.status}`);
        return res.json() as Promise<CorridorTables>;
      }),
      loadNewCorridor(),
    ]);
    return { rgba: new Uint8Array(sheet.px.buffer, sheet.px.byteOffset, sheet.px.length), width: sheet.width, tables, fresh };
  } catch {
    return null;
  }
}

/** The corridor fetched and made for `r`; null where it cannot be had. */
export async function loadCorridor(r: U4Remastered): Promise<CorridorArt | null> {
  const s = await fetchCorridor();
  return s && makeCorridor(r, s.rgba, s.width, s.tables, s.fresh);
}

/**
 * The corridor given to `r` as `source` yields it, the art not waiting on it (the line view below meanwhile:
 * corridorView.ts corridorOf). Where it yields none, `r.retryCorridor` fetches it again by `fetch` - the game asks at
 * the next dungeon entered (dungeon.ts) - one fetch at a time, none once had.
 */
export function attachCorridor(r: U4Remastered, source: Promise<CorridorSource | null>, fetch = fetchCorridor): Promise<void> {
  let fetching = true;
  r.corridor = null;
  const take = (p: Promise<CorridorSource | null>): Promise<void> =>
    p
      .then((s) => {
        if (s) r.corridor = makeCorridor(r, s.rgba, s.width, s.tables, s.fresh);
      })
      .catch(() => {})
      .finally(() => {
        fetching = false;
      });
  r.retryCorridor = () => {
    if (r.corridor || fetching) return;
    fetching = true;
    void take(fetch());
  };
  return take(source);
}
