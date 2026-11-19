import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ART_MAP } from '../../src/u4/ui/artMap.ts';
import {
  NEW_CREATURES,
  NEW_CREATURE_OF_MARK,
  NEW_DUNGEON_FILE,
  NEW_THINGS,
  NEW_TILES_FILE,
  NEW_THING_BOXES,
  creatureFrames,
  newCorridorFrom,
  newTilesFrom,
} from '../../src/u4/ui/newArt.ts';
import { LACKING_CREATURES, THING_BOXES, creatureBox } from '../../src/u4/ui/corridorArt.ts';
import { picture } from '../../src/data/images.ts';
import { pieceAt } from '../../src/ui/skins.ts';
import { restyle } from '../../src/ui/standardPictures.ts';
import { PIECE_CLEAR, drawNewCorridor } from '../../tools/art/u4newCorridor.ts';
import { drawNewTiles, mirror } from '../../tools/art/u4newTiles.ts';
import { decodePng } from '../../tools/png.ts';
import { u4Files } from './helpers.ts';

/**
 * The new art (plan 8f): every tile Ultima V has no art for, drawn by code (tools/art/u4newTiles.ts) and shipped as
 * public/graphics/u4-new-tiles.png (tools/art/u4art.ts). Only the last block reads a game file (the player's SHAPES.EGA).
 */

const graphic = (file: string): Uint8Array => new Uint8Array(readFileSync(new URL(`../../public/graphics/${file}`, import.meta.url)));
const hex = (t: number): string => `0x${t.toString(16)}`;
const fresh = ART_MAP.filter((r) => r.source.kind === 'new').map((r) => r.u4);
const tiles = drawNewTiles();
const tile = (t: number): Uint8Array => tiles.get(t)!;
const at = (t: number, x: number, y: number): number => tile(t)[y * 16 + x];
const edge = (t: number): number[] => Array.from({ length: 16 }, (_, i) => [at(t, i, 0), at(t, i, 15), at(t, 0, i), at(t, 15, i)]).flat();
const differ = (a: number, b: number): boolean => tile(a).some((v, i) => v !== tile(b)[i]);
/** Furniture and opaque pieces: the castle, the rails, the hull, the boards - every other new tile a figure or a thing lifted whole. */
const HULL = [0x31, 0x32, 0x33, 0x34, 0x48];

describe('the new tiles drawn', () => {
  it('draws every `new` row of the map, and nothing the map does not call new', () => {
    expect([...tiles.keys()].sort((a, b) => a - b)).toEqual(fresh);
  });

  it("draws each in the EGA's sixteen colours, sixteen by sixteen", () => {
    for (const [t, px] of tiles) {
      expect(px, hex(t)).toHaveLength(256);
      expect(
        px.every((v) => v >= 0 && v < 16),
        hex(t),
      ).toBe(true);
    }
  });

  it('gives each figure and thing black at its edge to be lifted off, and something drawn', () => {
    for (const t of fresh) {
      expect(
        tile(t).some((v) => v !== 0),
        hex(t),
      ).toBe(true);
      if (!HULL.includes(t) && !(t >= 0x7a && t <= 0x7d)) expect(edge(t), hex(t)).toContain(0);
    }
  });

  it('draws the hull whole, its sea drawn in: no black at its edge for the ground to show through', () => {
    for (const t of HULL) expect(edge(t), hex(t)).not.toContain(0);
  });

  it('gives each four-frame creature its four frames, its first two different, and each two-frame row two', () => {
    for (let t = 0x90; t < 0x100; t += 4) {
      if (!fresh.includes(t)) continue;
      for (let f = 0; f < 4; f++) expect(tiles.has(t + f), hex(t + f)).toBe(true);
      expect(differ(t, t + 1), hex(t)).toBe(true);
    }
    for (const t of [0x5c, 0x84, 0x8e]) expect(differ(t, t + 1), hex(t)).toBe(true);
  });

  it('lays the plain board so a row of boards is one, and closes its ends where the map says', () => {
    const column = (t: number, x: number): number[] => Array.from({ length: 16 }, (_, y) => at(t, x, y));
    expect(column(0x7a, 0)).toEqual(column(0x7a, 15));
    expect(column(0x7b, 15)).not.toEqual(column(0x7b, 0)); // closed on the right
    expect(column(0x7c, 0)).not.toEqual(column(0x7c, 15)); // closed on the left
    expect(column(0x7d, 0)).toEqual(column(0x7c, 0));
    expect(column(0x7d, 15)).toEqual(column(0x7b, 15));
  });

  it('ships them as drawn: the committed sheet read back is drawNewTiles() (else run tools/art/u4art.ts)', () => {
    const png = decodePng(graphic(NEW_TILES_FILE));
    const back = newTilesFrom(png.data, png.width);
    expect(
      [...back.drawn].sort((a, b) => a - b),
      'run tools/art/u4art.ts',
    ).toEqual(fresh);
    for (const t of fresh) {
      const packed = back.tiles.subarray(t * 128, t * 128 + 128);
      const px = Array.from({ length: 256 }, (_, i) => (i & 1 ? packed[i >> 1] & 15 : packed[i >> 1] >> 4));
      expect(px, `${hex(t)}: run tools/art/u4art.ts`).toEqual([...tile(t)]);
    }
  });
});

describe("the new tiles are not 1985's", () => {
  it("matches no tile of the player's SHAPES.EGA, nor its mirror, and shares under half its drawn pixels with it", () => {
    const shapes = u4Files().get('SHAPES.EGA');
    for (const t of fresh) {
      const old = Uint8Array.from({ length: 256 }, (_, i) => (shapes[t * 128 + (i >> 1)] >> (i & 1 ? 0 : 4)) & 15);
      for (const theirs of [old, mirror(old)]) {
        const drawn = [...tile(t).keys()].filter((i) => tile(t)[i] !== 0 || theirs[i] !== 0);
        const same = drawn.filter((i) => tile(t)[i] === theirs[i]).length;
        expect(same, hex(t)).toBeLessThan(drawn.length / 2);
      }
    }
  });
});

describe("the corridor's new pieces, in Ultima V's own forms", () => {
  const drawn = drawNewCorridor();
  const sheet = decodePng(graphic(NEW_DUNGEON_FILE));
  const back = newCorridorFrom(sheet.data, sheet.width);
  const size = (p: { w: number; h: number }): [number, number] => [p.w, p.h];

  it("gives each Ultima IV creature Ultima V's corridor has not a new one, by its mark (8e's lacking seven)", () => {
    const marks = Object.keys(NEW_CREATURE_OF_MARK).map(Number);
    expect(marks.map((m) => 0x90 + (m - 1) * 4)).toEqual([...LACKING_CREATURES]);
    expect(marks.map((m) => NEW_CREATURE_OF_MARK[m])).toEqual([...NEW_CREATURES]);
    expect(NEW_THING_BOXES).toEqual(THING_BOXES); // the orb and the altar at 1985's C_AC23 boxes, as 8e places them
  });

  it("draws a creature as a MON file's six halves, at Ultima V's sizes, and a thing at each depth's box", () => {
    for (const k of NEW_CREATURES) {
      expect(drawn.creatures[k]).toHaveLength(6);
      drawn.creatures[k].forEach((p, i) => expect(size(p), `${k} ${i}`).toEqual(size(pieceAt('MON0', i)!)));
    }
    for (const k of NEW_THINGS) {
      expect(drawn.things[k]).toHaveLength(4);
      drawn.things[k].forEach((p, d) => expect(size(p), `${k} ${d}`).toEqual(size(THING_BOXES[d])));
    }
  });

  it('draws each piece with something in it and clear round it, and two different halves a creature at each depth', () => {
    const all = [...NEW_CREATURES.flatMap((k) => drawn.creatures[k]), ...NEW_THINGS.flatMap((k) => drawn.things[k])];
    for (const p of all) {
      expect(p.px.some((v) => v === PIECE_CLEAR)).toBe(true);
      expect(p.px.some((v) => v !== PIECE_CLEAR && v !== 0)).toBe(true);
    }
    for (const k of NEW_CREATURES)
      for (let d = 0; d < 3; d++) expect(drawn.creatures[k][d].px, `${k} depth ${d + 1}`).not.toEqual(drawn.creatures[k][3 + d].px);
  });

  it('ships them as drawn: the committed sheet read back is drawNewCorridor() (else run tools/art/u4art.ts)', () => {
    const check = (res: Uint8Array, i: number, p: { w: number; h: number; px: Uint8Array }, what: string): void => {
      const v = picture(res, i)!;
      expect([v.width, v.height], what).toEqual([p.w, p.h]);
      for (let y = 0; y < p.h; y++)
        for (let x = 0; x < p.w; x++) {
          const clear = !!v.mask && (v.mask.bits[y * v.mask.stride + (x >> 3)] & (0x80 >> (x & 7))) !== 0;
          const ega = (v.pixels[y * v.stride + (x >> 1)] >> (x & 1 ? 0 : 4)) & 15;
          expect(clear ? PIECE_CLEAR : ega, `${what} (${x}, ${y}): run tools/art/u4art.ts`).toBe(p.px[y * p.w + x]);
        }
    };
    for (const k of NEW_CREATURES) drawn.creatures[k].forEach((p, i) => check(back.creatures[k], i, p, `${k} ${i}`));
    for (const k of NEW_THINGS) drawn.things[k].forEach((p, d) => check(back.things[k], d, p, `${k} ${d}`));
  });

  it("makes a creature's frames whole as the corridor's lacking file has them: a left half and another mirrored, by the frame", () => {
    const px = (v: NonNullable<ReturnType<typeof picture>>, x: number, y: number): number =>
      v.mask && v.mask.bits[y * v.mask.stride + (x >> 3)] & (0x80 >> (x & 7))
        ? PIECE_CLEAR
        : (v.pixels[y * v.stride + (x >> 1)] >> (x & 1 ? 0 : 4)) & 15;
    for (const k of NEW_CREATURES) {
      const file = creatureFrames(back.creatures[k]);
      for (let f = 0; f < 4; f++)
        for (let d = 1; d <= 3; d++) {
          const v = picture(file, f * 3 + d - 1)!;
          expect([v.width, v.height], `${k} ${f} ${d}`).toEqual([creatureBox(d).w, creatureBox(d).h]);
          const [left, right] = [drawn.creatures[k][((f >> 1) & 1) * 3 + d - 1], drawn.creatures[k][(f & 1) * 3 + d - 1]];
          for (let y = 0; y < v.height; y++)
            for (let x = 0; x < left.w; x++) {
              expect(px(v, x, y), `${k} frame ${f} depth ${d} (${x}, ${y})`).toBe(left.px[y * left.w + x]);
              expect(px(v, v.width - 1 - x, y), `${k} frame ${f} depth ${d} mirrored (${x}, ${y})`).toBe(right.px[y * right.w + x]);
            }
        }
    }
  });

  it("restyles as Ultima V's creatures are, at twice the size", () => {
    const v = picture(back.creatures.orc, 0)!;
    expect(restyle(v, 'creature')).toHaveLength(v.width * 2 * v.height * 2);
  });
});
