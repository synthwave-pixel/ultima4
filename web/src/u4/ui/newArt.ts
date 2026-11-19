/**
 * newArt.ts
 *
 * Ultima IV's new art for the Remastered look (plan 8f; the owner, 2026-11-19: "new art for anything missing"), as
 * tools/art/u4art.ts ships it from the drawings in tools/art/u4newTiles.ts: every tile the art map (artMap.ts) calls
 * `new`, sixteen by sixteen in the EGA's colours at its Ultima IV number, in public/graphics/u4-new-tiles.png. The art
 * (remastered.ts) draws each as it draws a stand-in - lifted off its black, toned - in place of the player's own.
 *
 * And the corridor's new pieces (tools/art/u4newCorridor.ts, in public/graphics/u4-new-dungeon.png): the orb, the altar
 * and the seven creatures Ultima V's corridor has none of, in Ultima V's own forms - a creature as a MON file (its six
 * halves), a thing as the ITEMS piece it stands as (THING_AS) - so the corridor (u4/game/corridorView.ts) draws them by
 * Ultima V's own routines with another resource: CorridorArt.fresh (corridorArt.ts loadNewCorridor), its creature()
 * by NEW_CREATURE_OF_MARK, its thing() by THING_AS; 8e's lacking pieces (Remastered's tiles scaled) where the sheet is
 * not to be had.
 */

import { EGA_PALETTE } from '../../data/tiles.ts';
import { pieceAt } from '../../ui/skins.ts';
import type { Indexed } from '../data/shapes.ts';
import { asResource } from './titlePicture.ts';

/** The new tiles' sheet: Ultima IV's 256 tiles, 16 to a row of 16 pixels (256 by 256), indexed EGA, clear where none. */
export const NEW_TILES_FILE = 'u4-new-tiles.png';
export const NEW_TILES_COLUMNS = 16;

/** The new tiles read back: packed as TILES.16 is (two EGA pixels a byte, the left high), at Ultima IV's numbers. */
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

/** The sheet (RGBA, `width` wide) read back: a tile with any pixel not clear is drawn, packed at its number. */
export function newTilesFrom(rgba: Uint8Array, width: number): NewTiles {
  const tiles = new Uint8Array(256 * 128);
  const drawn = new Set<number>();
  const height = rgba.length / 4 / width;
  for (let t = 0; t < 256; t++) {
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

/**
 * The ITEMS piece (at depth 0; depth d is this + d) a new thing stands as: its size at each depth and where Ultima V's
 * piece() puts it - the orb as the fountain (4: a tall thing on the floor, hanging from the horizon), the altar as the
 * chest (12: on the floor's line).
 */
export const THING_AS: Readonly<Record<NewThing, number>> = { orb: 4, altar: 12 };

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
    ...NEW_THINGS.map((k): [NewThing, { w: number; h: number }[]] => [k, [0, 1, 2, 3].map((d) => pieceAt('ITEMS', THING_AS[k] + d)!)]),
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
 * The corridor's new pieces as the engine draws pictures (Effects.image): each creature a resource numbered as a MON
 * file is (six halves: the left drawn, the right the same mirrored), each thing a resource of its four depths (halves
 * too, as Ultima V's ITEMS) - in EGA colours, a mask where clear, for restyle (ui/standardPictures.ts) to tone.
 */
export interface NewCorridor {
  creatures: Record<NewCreature, Uint8Array>;
  things: Record<NewThing, Uint8Array>;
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
