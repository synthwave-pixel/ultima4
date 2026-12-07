/**
 * newArt.ts
 *
 * Ultima IV's new art for the Remastered look (plan 8f; the owner, 2026-11-19: "new art for anything missing"), as
 * tools/art/u4art.ts ships it from the drawings in tools/art/u4newTiles.ts: every tile the art map (artMap.ts) calls
 * `new`, sixteen by sixteen in the EGA's colours at its Ultima IV number, in public/graphics/u4-new-tiles.png. The art
 * (remastered.ts) draws each as it draws a stand-in - lifted off its black, toned - in place of the player's own.
 *
 * And the corridor's new pieces (tools/art/u4newCorridor.ts, in public/graphics/u4-new-dungeon.png): the orb, the altar
 * and the seven creatures Ultima V's corridor has none of. A creature is shipped as Ultima V's are, a MON file's six
 * halves (two variants at depths 1-3, mirrored for the right), and made whole at load (creatureFrames) in 8e's lacking
 * file's form: each of Ultima IV's four frames a left half and a right, at Ultima V's creature's box (corridorArt.ts
 * creatureBox). The orb and the altar are drawn whole at 1985's C_AC23 boxes (NEW_THING_BOXES), as 8e's are. They are
 * the source of the corridor's lacking files (corridorArt.ts lackingPieces) wherever this sheet is to be had; 8e's
 * Remastered tiles scaled where not.
 */

import { EGA_PALETTE } from '../../data/tiles.ts';
import { picture } from '../../data/images.ts';
import { pieceAt } from '../../ui/skins.ts';
import type { Indexed } from '../data/shapes.ts';
import { asResource } from './titlePicture.ts';

/**
 * The new tiles' sheet: Ultima IV's 256 tiles, 16 to a row of 16 pixels (256 wide), indexed EGA, clear where none; and
 * past them, in rows of their own, the party's shots (SHOTS).
 */
export const NEW_TILES_FILE = 'u4-new-tiles.png';
export const NEW_TILES_COLUMNS = 16;

/**
 * The party's shots by weapon, drawn in Enhanced in place of 4D (the owner's, 2026-12-07; Ultima V draws the same
 * weapons so): each kind's first number in the sheet, past Ultima IV's 256, and its frames. The arrow's eight point
 * north first, then clockwise; the dagger's and the axe's four turn a quarter a frame; the fire's two flicker.
 */
export const SHOTS = {
  stone: [0x100, 1],
  arrow: [0x101, 8],
  dagger: [0x109, 4],
  axe: [0x10d, 4],
  fire: [0x111, 2],
} as const satisfies Record<string, readonly [number, number]>;
export type ShotArt = keyof typeof SHOTS;
/**
 * Ultima IV's own mirror figures (the owner's, 2026-12-07; figures.ts), four walking frames each. The druid, tinker,
 * paladin and ranger are built from an Ultima V figure (`from`: the bard, the townsman, the fighter), so they stand and
 * walk as those do, and are their map tiles' (`trade`, 26-2D); the gown and the dress are drawn in the sheet from `at`,
 * past the shots, and have no map tile.
 */
export const NEW_FIGURES: readonly { name: string; at?: number; from?: number; trade?: number }[] = [
  { name: 'Druid', from: 0x144, trade: 0x26 },
  { name: 'Tinker', from: 0x150, trade: 0x28 },
  { name: 'Paladin', from: 0x148, trade: 0x2a },
  { name: 'Ranger', from: 0x148, trade: 0x2c },
  { name: 'Gown', at: 0x130 },
  { name: 'Dress', at: 0x134 },
];
/** Every drawn figure frame's number in the sheet, in order. */
export const FIGURE_TILES: readonly number[] = NEW_FIGURES.flatMap((f) => (f.at === undefined ? [] : [0, 1, 2, 3].map((k) => f.at! + k)));

/** Every shot's number in the sheet, in order. */
export const SHOT_TILES: readonly number[] = Object.values(SHOTS).flatMap(([from, n]) => Array.from({ length: n }, (_, k) => from + k));

/** The new tiles read back: packed as TILES.16 is (two EGA pixels a byte, the left high), at Ultima IV's numbers (the shots past). */
export interface NewTiles {
  tiles: Uint8Array;
  /** The tiles the sheet has a drawing for. */
  drawn: ReadonlySet<number>;
}

/** The EGA colour nearest (r, g, b). */
function nearest(r: number, g: number, b: number): number {
  let best = 0;
  let least = Infinity;
  EGA_PALETTE.forEach((c, i) => {
    const d = ((c >> 16) - r) ** 2 + (((c >> 8) & 0xff) - g) ** 2 + ((c & 0xff) - b) ** 2;
    if (d < least) [best, least] = [i, d];
  });
  return best;
}

/** The sheet (RGBA, `width` wide) read back, every row of it: a tile with any pixel not clear is drawn, packed at its number. */
export function newTilesFrom(rgba: Uint8Array, width: number): NewTiles {
  const height = rgba.length / 4 / width;
  const count = Math.max(256, Math.floor(height / 16) * NEW_TILES_COLUMNS);
  const tiles = new Uint8Array(count * 128);
  const drawn = new Set<number>();
  for (let t = 0; t < count; t++) {
    const [ox, oy] = [(t % NEW_TILES_COLUMNS) * 16, Math.floor(t / NEW_TILES_COLUMNS) * 16];
    if (ox + 16 > width || oy + 16 > height) continue;
    let any = false;
    for (let i = 0; i < 256 && !any; i++) any = rgba[((oy + (i >> 4)) * width + ox + (i & 15)) * 4 + 3] >= 128;
    if (!any) continue;
    drawn.add(t);
    for (let i = 0; i < 256; i++) {
      const o = ((oy + (i >> 4)) * width + ox + (i & 15)) * 4;
      const v = rgba[o + 3] < 128 ? 0 : nearest(rgba[o], rgba[o + 1], rgba[o + 2]);
      tiles[t * 128 + (i >> 1)] |= i & 1 ? v : v << 4;
    }
  }
  return { tiles, drawn };
}

// --- The corridor's new pieces ----------------------------------------------------------------------------

/** The corridor's new pieces' sheet (public/graphics), laid out as NEW_PIECES: indexed EGA, clear where nothing is. */
export const NEW_DUNGEON_FILE = 'u4-new-dungeon.png';

/** The creatures Ultima V's corridor has none of (8e's LACKING_CREATURES, corridorArt.ts), in its order. */
export type NewCreature = 'troll' | 'mimic' | 'insects' | 'phantom' | 'orc' | 'skeleton' | 'rogue';
export const NEW_CREATURES: readonly NewCreature[] = ['troll', 'mimic', 'insects', 'phantom', 'orc', 'skeleton', 'rogue'];
/** And the things: the orb (1985's magic flash) and the altar. */
export type NewThing = 'orb' | 'altar';
export const NEW_THINGS: readonly NewThing[] = ['orb', 'altar'];

/** Ultima IV's creature marks (1-15, dungeon.ts creatureOf) whose creature is new: troll, mimic, insects, phantom, orc, skeleton, rogue. */
export const NEW_CREATURE_OF_MARK: Readonly<Record<number, NewCreature>> = {
  6: 'troll',
  8: 'mimic',
  10: 'insects',
  12: 'phantom',
  13: 'orc',
  14: 'skeleton',
  15: 'rogue',
};

/** A new thing's sizes by depth 0-3: 1985's C_AC23 boxes, as the corridor places them (corridorArt.ts THING_BOXES). */
export const NEW_THING_BOXES: readonly { w: number; h: number }[] = [
  { w: 32, h: 48 },
  { w: 32, h: 32 },
  { w: 16, h: 16 },
  { w: 16, h: 8 },
];

/** A piece's place in the sheet. */
export interface NewPiece {
  kind: NewCreature | NewThing;
  /** A creature's picture as a MON file numbers it (half variant v at depth d: v * 3 + d - 1); a thing's, its depth. */
  i: number;
  w: number;
  h: number;
  x: number;
  y: number;
}

/** The sheet's width, as a skin's (ui/skins.ts SKIN_SHEET_W). */
export const NEW_DUNGEON_W = 512;

/** Every piece's place: each kind from a fresh row, left to right, a row as tall as its tallest (as skins.ts PIECES). */
export const NEW_PIECES: readonly NewPiece[] = (() => {
  const out: NewPiece[] = [];
  const kinds: [NewCreature | NewThing, { w: number; h: number }[]][] = [
    ...NEW_CREATURES.map((k): [NewCreature, { w: number; h: number }[]] => [k, [0, 1, 2, 3, 4, 5].map((i) => pieceAt('MON0', i)!)]),
    ...NEW_THINGS.map((k): [NewThing, { w: number; h: number }[]] => [k, [...NEW_THING_BOXES]]),
  ];
  let top = 0;
  for (const [kind, sizes] of kinds) {
    let [x, y, row] = [0, top, 0];
    sizes.forEach(({ w, h }, i) => {
      if (x + w > NEW_DUNGEON_W) [x, y, row] = [0, y + row, 0];
      out.push({ kind, i, w, h, x, y });
      x += w;
      row = Math.max(row, h);
    });
    top = y + row;
  }
  return out;
})();

/** How tall the sheet is. */
export const NEW_DUNGEON_H = Math.max(...NEW_PIECES.map((p) => p.y + p.h));

/**
 * The corridor's new pieces as picture resources (Effects.image's): each creature numbered as a MON file is (six
 * halves: the left drawn, the right the same mirrored), each thing its four depths whole - in EGA colours, a mask where
 * clear, for restyle (ui/standardPictures.ts) to tone.
 */
export interface NewCorridor {
  creatures: Record<NewCreature, Uint8Array>;
  things: Record<NewThing, Uint8Array>;
}

/**
 * A creature's halves (`halves`, its MON-form resource) made whole as the corridor's lacking file has it
 * (corridorArt.ts lackingIndex): Ultima IV's frame f at depth d (1-3) picture f * 3 + d - 1 - the left half variant
 * f >> 1's, the right variant f & 1's mirrored, as Ultima V's drawMonster pairs them by its frame.
 */
export function creatureFrames(halves: Uint8Array): Uint8Array {
  const pics: Indexed[] = [];
  const masks: (Uint8Array | null)[] = [];
  const px = (v: NonNullable<ReturnType<typeof picture>>, x: number, y: number): number | null =>
    v.mask && v.mask.bits[y * v.mask.stride + (x >> 3)] & (0x80 >> (x & 7))
      ? null
      : (v.pixels[y * v.stride + (x >> 1)] >> (x & 1 ? 0 : 4)) & 15;
  for (let f = 0; f < 4; f++)
    for (let d = 1; d <= 3; d++) {
      const left = picture(halves, ((f >> 1) & 1) * 3 + d - 1)!;
      const right = picture(halves, (f & 1) * 3 + d - 1)!;
      const [hw, h] = [left.width, left.height];
      const pixels = new Uint8Array(hw * 2 * h);
      const mask = new Uint8Array(hw * 2 * h);
      for (let y = 0; y < h; y++)
        for (let x = 0; x < hw; x++) {
          for (const [v, to] of [
            [px(left, x, y), y * hw * 2 + x],
            [px(right, x, y), y * hw * 2 + hw * 2 - 1 - x],
          ] as const) {
            if (v === null) mask[to] = 1;
            else pixels[to] = v;
          }
        }
      pics.push({ width: hw * 2, height: h, pixels, palette: EGA_PALETTE });
      masks.push(mask.includes(1) ? mask : null);
    }
  return asResource(pics, masks);
}

/** The sheet (RGBA, `width` wide) read back as the pieces' resources. */
export function newCorridorFrom(rgba: Uint8Array, width: number): NewCorridor {
  const res = (kind: NewCreature | NewThing): Uint8Array => {
    const pics: Indexed[] = [];
    const masks: (Uint8Array | null)[] = [];
    for (const p of NEW_PIECES.filter((q) => q.kind === kind)) {
      const pixels = new Uint8Array(p.w * p.h);
      const mask = new Uint8Array(p.w * p.h);
      for (let y = 0; y < p.h; y++)
        for (let x = 0; x < p.w; x++) {
          const o = ((p.y + y) * width + p.x + x) * 4;
          if (rgba[o + 3] < 128) mask[y * p.w + x] = 1;
          else pixels[y * p.w + x] = nearest(rgba[o], rgba[o + 1], rgba[o + 2]);
        }
      pics.push({ width: p.w, height: p.h, pixels, palette: EGA_PALETTE });
      masks.push(mask.includes(1) ? mask : null);
    }
    return asResource(pics, masks);
  };
  return {
    creatures: Object.fromEntries(NEW_CREATURES.map((k) => [k, res(k)])) as Record<NewCreature, Uint8Array>,
    things: Object.fromEntries(NEW_THINGS.map((k) => [k, res(k)])) as Record<NewThing, Uint8Array>,
  };
}
