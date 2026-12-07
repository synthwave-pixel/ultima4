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
  FIGURE_TILES,
  SHOTS,
  SHOT_TILES,
  creatureFrames,
  newCorridorFrom,
  newTilesFrom,
} from '../../src/u4/ui/newArt.ts';
import { LACKING_CREATURES, THING_BOXES, creatureBox } from '../../src/u4/ui/corridorArt.ts';
import { picture } from '../../src/data/images.ts';
import { pieceAt } from '../../src/ui/skins.ts';
import { restyle } from '../../src/ui/standardPictures.ts';
import { PIECE_CLEAR, drawNewCorridor } from '../../tools/art/u4newCorridor.ts';
import { DRAWINGS, bob, drawNewTiles, mirror, turn } from '../../tools/art/u4newTiles.ts';
import { decodePng } from '../../tools/png.ts';
import { ACTOR_BASE } from '../../src/data/tiles.ts';
import { TONED } from '../../src/ui/originals.ts';
import { bakedTiles } from '../../src/u4/ui/remastered.ts';
import { u4Files } from './helpers.ts';

/**
 * The new art (plan 8f): every tile Ultima V has no art for, drawn by code (tools/art/u4newTiles.ts) and shipped as
 * public/graphics/u4-new-tiles.png (tools/art/u4art.ts). Only the block "not 1985's" reads a game file (the player's SHAPES.EGA);
 * Ultima V's tiles the creatures are measured against are read from the committed bake (u4-u5-tiles.png).
 */

const graphic = (file: string): Uint8Array => new Uint8Array(readFileSync(new URL(`../../public/graphics/${file}`, import.meta.url)));
const hex = (t: number): string => `0x${t.toString(16)}`;
const fresh = ART_MAP.filter((r) => r.source.kind === 'new').map((r) => r.u4);
/** Everything the sheet holds: the map's new rows, then past Ultima IV's 256 the party's shots and the six figures. */
const sheetTiles = [...fresh, ...SHOT_TILES, ...FIGURE_TILES];
const tiles = drawNewTiles();
const tile = (t: number): Uint8Array => tiles.get(t)!;
const at = (t: number, x: number, y: number): number => tile(t)[y * 16 + x];
const edge = (t: number): number[] => Array.from({ length: 16 }, (_, i) => [at(t, i, 0), at(t, i, 15), at(t, 0, i), at(t, 15, i)]).flat();
const differ = (a: number, b: number): boolean => tile(a).some((v, i) => v !== tile(b)[i]);
/** Furniture and opaque pieces: the castle, the rails, the hull, the boards - every other new tile a figure or a thing lifted whole. */
const HULL_SIDE = 0x48;
/** The shallows: water, drawn whole as Ultima V's water is (originals.ts OUTDOORS), opaque to every edge. */
const SHALLOWS = 0x02;

describe('the new tiles drawn', () => {
  it('draws every `new` row of the map, and nothing the map does not call new', () => {
    expect([...tiles.keys()].sort((a, b) => a - b)).toEqual(sheetTiles);
  });

  it('follows the map: a row moved off `new` is left out of the sheet, its drawing kept for a move back (review)', () => {
    const t = fresh[fresh.length - 1];
    const moved = ART_MAP.map((r) => (r.u4 === t ? { ...r, source: { kind: 'own' as const } } : r));
    const less = drawNewTiles(moved);
    expect(less.has(t)).toBe(false);
    expect(less.size).toBe(tiles.size - 1);
    expect(DRAWINGS().get(t)).toEqual(tile(t));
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
      if (t !== HULL_SIDE && t !== SHALLOWS && !(t >= 0x7a && t <= 0x7d)) expect(edge(t), hex(t)).toContain(0);
    }
  });

  it("draws the hull's side whole, and its ends the hull alone: their sea black, lifted off for the sea beneath (review)", () => {
    if (fresh.includes(HULL_SIDE)) expect(edge(HULL_SIDE)).not.toContain(0);
    // Each end's sea corner, as 1985's corners lie: the top right, top left, bottom right, bottom left.
    const corners: [number, number, number][] = [
      [0x31, 15, 0],
      [0x32, 0, 0],
      [0x33, 15, 15],
      [0x34, 0, 15],
    ];
    for (const [t, x, y] of corners) {
      if (!fresh.includes(t)) continue;
      expect(at(t, x, y), hex(t)).toBe(0);
      expect(at(t, 15 - x, 15 - y), hex(t)).not.toBe(0);
    }
  });

  it('gives each four-frame creature its four frames, its first two different, and each two-frame row two', () => {
    for (let t = 0x90; t < 0x100; t += 4) {
      if (!fresh.includes(t)) continue;
      for (let f = 0; f < 4; f++) expect(tiles.has(t + f), hex(t + f)).toBe(true);
      expect(differ(t, t + 1), hex(t)).toBe(true);
    }
    for (const t of [0x5c, 0x84, 0x8e]) if (fresh.includes(t)) expect(differ(t, t + 1), hex(t)).toBe(true);
  });

  it("centres the missile (4D): Ultima V's small ball, its drawn pixels' box centred in the square (the owner's, 2026-12-07)", () => {
    const drawn = [...tile(0x4d).keys()].filter((i) => tile(0x4d)[i] !== 0);
    const xs = drawn.map((i) => i % 16);
    const ys = drawn.map((i) => i >> 4);
    expect(Math.min(...xs) + Math.max(...xs)).toBe(15);
    expect(Math.min(...ys) + Math.max(...ys)).toBe(15);
    expect(new Set(drawn.map((i) => tile(0x4d)[i]))).toEqual(new Set([1, 9]));
  });

  it("glows the liche's staff red, not blue (the owner's, 2026-12-07)", () => {
    for (const t of [0xe4, 0xe5, 0xe6, 0xe7])
      expect(
        tile(t).some((v) => v === 11 || v === 9),
        hex(t),
      ).toBe(false);
    expect(tile(0xe4).includes(4)).toBe(true);
  });

  it("edges the board's top in light grey, not gold (the owner's, 2026-12-07)", () => {
    for (const t of [0x7a, 0x7b, 0x7c, 0x7d]) expect(tile(t).includes(14), hex(t)).toBe(false);
    expect(Array.from({ length: 16 }, (_, x) => at(0x7a, x, 1))).toEqual(Array(16).fill(7));
  });

  it("gives the nixie 1985's teal skin (the owner's, 2026-12-07)", () => {
    for (const t of [0x84, 0x85]) {
      expect(tile(t).includes(3), hex(t)).toBe(true);
      expect(tile(t).includes(6), hex(t)).toBe(false);
    }
  });

  it("draws the cyclops's head narrow, its one eye looking down, then up (the owner's, 2026-12-07)", () => {
    for (const t of [0xd8, 0xd9, 0xda, 0xdb])
      for (let y = 0; y < 6; y++) {
        const runs = Array.from({ length: 16 }, (_, x) => at(t, x, y))
          .map((v) => (v ? '#' : '.'))
          .join('')
          .split('.');
        expect(Math.max(...runs.map((r) => r.length)), `${hex(t)} row ${y}`).toBeLessThanOrEqual(6);
      }
    // The eye: white over its blue pupil (looking down), then the pupil over the white (looking up) - never shut.
    const eye = (t: number, top: number, foot: number): boolean =>
      Array.from({ length: 15 * 16 }, (_, i) => i).some((i) => tile(t)[i] === top && tile(t)[i + 16] === foot);
    for (const t of [0xd8, 0xd9]) expect(eye(t, 15, 1), hex(t)).toBe(true);
    for (const t of [0xda, 0xdb]) expect(eye(t, 1, 15), hex(t)).toBe(true);
  });

  it('lays the plain board so a row of boards is one, and closes its ends where the map says', () => {
    if (![0x7a, 0x7b, 0x7c, 0x7d].every((t) => fresh.includes(t))) return;
    const column = (t: number, x: number): number[] => Array.from({ length: 16 }, (_, y) => at(t, x, y));
    expect(column(0x7a, 0)).toEqual(column(0x7a, 15));
    expect(column(0x7b, 15)).not.toEqual(column(0x7b, 0)); // closed on the right
    expect(column(0x7c, 0)).not.toEqual(column(0x7c, 15)); // closed on the left
    expect(column(0x7d, 0)).toEqual(column(0x7c, 0));
    expect(column(0x7d, 15)).toEqual(column(0x7b, 15));
  });

  it('ships them as drawn: the committed sheet read back is drawNewTiles() (else npm run u4art)', () => {
    const png = decodePng(graphic(NEW_TILES_FILE));
    const back = newTilesFrom(png.data, png.width);
    expect(
      [...back.drawn].sort((a, b) => a - b),
      'npm run u4art',
    ).toEqual(sheetTiles);
    for (const t of sheetTiles) {
      const packed = back.tiles.subarray(t * 128, t * 128 + 128);
      const px = Array.from({ length: 256 }, (_, i) => (i & 1 ? packed[i >> 1] & 15 : packed[i >> 1] >> 4));
      expect(px, `${hex(t)}: npm run u4art`).toEqual([...tile(t)]);
    }
  });
});

describe("the party's shots, drawn by weapon (the owner's, 2026-12-07)", () => {
  const frames = (kind: keyof typeof SHOTS): Uint8Array[] => {
    const [from, n] = SHOTS[kind];
    return Array.from({ length: n }, (_, k) => tile(from + k));
  };
  const colours = (ts: Uint8Array[]): Set<number> => new Set(ts.flatMap((t) => [...t]).filter((v) => v !== 0));

  it('draws a stone, an arrow eight ways, a dagger and an axe four turns each, and fire two, past the 256', () => {
    expect(Object.fromEntries(Object.entries(SHOTS).map(([k, [, n]]) => [k, n]))).toEqual({
      stone: 1,
      arrow: 8,
      dagger: 4,
      axe: 4,
      fire: 2,
    });
    expect(Math.min(...SHOT_TILES)).toBeGreaterThanOrEqual(0x100);
    for (const t of SHOT_TILES) {
      expect(
        tile(t).some((v) => v !== 0),
        hex(t),
      ).toBe(true);
      expect(new Set(edge(t)), hex(t)).toEqual(new Set([0])); // lifted whole off black
    }
  });

  it('points the arrow north first, then clockwise, each a quarter turn of the one two before', () => {
    const a = frames('arrow');
    for (let k = 0; k < 6; k++) expect(a[k + 2], `frame ${k + 2}`).toEqual(turn(a[k]));
    const tip = a[0].indexOf(15); // its white point, above the rest
    expect(a[0].findIndex((v) => v !== 0)).toBe(tip);
    expect(a[0].some((v) => v === 12)).toBe(true); // red fletching
  });

  it('spins the dagger and the axe a quarter turn a frame', () => {
    for (const kind of ['dagger', 'axe'] as const) {
      const f = frames(kind);
      for (let k = 0; k < 3; k++) expect(f[k + 1], `${kind} ${k + 1}`).toEqual(turn(f[k]));
    }
  });

  it('draws the stone grey, and the fire in flame colours, its two frames different', () => {
    expect([...colours(frames('stone'))].every((v) => [7, 8, 15].includes(v))).toBe(true);
    expect([...colours(frames('fire'))].every((v) => [4, 6, 12, 14].includes(v))).toBe(true);
    const [a, b] = frames('fire');
    expect(a).not.toEqual(b);
  });
});

/**
 * How much two tiles' silhouettes (their pixels not black) coincide: the most, over `b` and its mirror moved up to two
 * pixels any way, of the pixels drawn in both over those drawn in either. 1 for one tile traced or recoloured from the
 * other; null where neither has black (two opaque squares, which no silhouette tells apart).
 */
function silhouette(a: Uint8Array, b: Uint8Array): number | null {
  if (!a.includes(0) && !b.includes(0)) return null;
  let best = 0;
  for (const c of [b, mirror(b)])
    for (let dy = -2; dy <= 2; dy++)
      for (let dx = -2; dx <= 2; dx++) {
        let [both, either] = [0, 0];
        for (let y = 0; y < 16; y++)
          for (let x = 0; x < 16; x++) {
            const [sx, sy] = [x - dx, y - dy];
            const inA = a[y * 16 + x] !== 0;
            const inB = sx >= 0 && sy >= 0 && sx < 16 && sy < 16 && c[sy * 16 + sx] !== 0;
            if (inA && inB) both++;
            if (inA || inB) either++;
          }
        if (either) best = Math.max(best, both / either);
      }
  return best;
}

describe("the new tiles are not 1985's", () => {
  const shapes = u4Files().get('SHAPES.EGA');
  const old = (t: number): Uint8Array => Uint8Array.from({ length: 256 }, (_, i) => (shapes[t * 128 + (i >> 1)] >> (i & 1 ? 0 : 4)) & 15);

  it('tells a tile traced from 1985 by its silhouette: recoloured, moved a pixel, or mirrored', () => {
    const balloon = old(0x18);
    const recoloured = balloon.map((v) => (v === 0 ? 0 : (v % 15) + 1));
    expect(silhouette(recoloured, balloon)).toBe(1);
    expect(silhouette(bob(recoloured, 1), balloon)).toBeGreaterThanOrEqual(0.8);
    expect(silhouette(mirror(recoloured), balloon)).toBe(1);
    expect(silhouette(new Uint8Array(256).fill(6), new Uint8Array(256).fill(15))).toBeNull();
  });

  it("matches no tile of the player's SHAPES.EGA by silhouette (under 0.8, moved or mirrored), and shares under half its drawn pixels", () => {
    for (const t of fresh) {
      const shape = silhouette(tile(t), old(t));
      if (shape !== null) expect(shape, `${hex(t)}'s silhouette`).toBeLessThan(0.8);
      for (const theirs of [old(t), mirror(old(t))]) {
        const drawn = [...tile(t).keys()].filter((i) => tile(t)[i] !== 0 || theirs[i] !== 0);
        const same = drawn.filter((i) => tile(t)[i] === theirs[i]).length;
        expect(same, hex(t)).toBeLessThan(drawn.length / 2);
      }
    }
  });
});

/**
 * What makes a figure read dark beside Ultima V's in Remastered (spec 2026-11-25 section 5; fixing-1985.md's pale
 * creatures): a dark body, light only where it catches the light, black lines inside. Measured in the colours
 * Remastered paints the EGA in (originals.ts TONED, the tone pipeline as it is) over the figure's area - every pixel
 * with something drawn at or beyond it on all four sides: its span, so the black lines inside it and the gaps between
 * its limbs count and the black round it does not. (Remastered lifts a gap open to the tile's edge and shows the
 * ground through it; the span stands in for what the eye takes in as the figure, its kin measured the same way.) Not the share of light EGA colours: by that the daemon (55-61% light) is paler than the old
 * hydra, balron and liche (39-52%), which is not what the eye sees.
 */
describe("the hydra, the balron and the liche read dark, as Ultima V's dragon and daemon", () => {
  // Ultima V's tiles as Remastered has them: the committed bake (remastered.ts bakedTiles), as TILES.16 is expanded.
  const sheet = decodePng(graphic('u4-u5-tiles.png'));
  const u5 = bakedTiles(sheet.data, sheet.width);
  /** Ultima V's actor tile `t`'s four frames (tiles.ts ACTOR_BASE; tileNames.ts), one EGA index a pixel. */
  const frames = (t: number): Uint8Array[] =>
    [0, 1, 2, 3].map((f) =>
      Uint8Array.from({ length: 256 }, (_, i) => (u5[(ACTOR_BASE + t + f) * 128 + (i >> 1)] >> (i & 1 ? 0 : 4)) & 15),
    );
  const ours = (t: number): Uint8Array[] => [0, 1, 2, 3].map((f) => tile(t + f));
  const [DRAGON, DAEMON, SKELETON] = [frames(0xdc), frames(0xd8), frames(0xc4)];
  const luminance = (rgb: number): number => 0.299 * (rgb >> 16) + 0.587 * ((rgb >> 8) & 255) + 0.114 * (rgb & 255);
  const area = (px: Uint8Array): number[] =>
    [...px.keys()].filter((i) => {
      const [x, y] = [i % 16, i >> 4];
      const drawn = (xs: number[], ys: number[]): boolean => xs.some((a) => ys.some((b) => px[b * 16 + a] !== 0));
      const upto = (n: number): number[] => Array.from({ length: n + 1 }, (_, k) => k);
      const from = (n: number): number[] => Array.from({ length: 16 - n }, (_, k) => n + k);
      return drawn(upto(x), [y]) && drawn(from(x), [y]) && drawn([x], upto(y)) && drawn([x], from(y));
    });
  /** The figure's mean brightness as Remastered paints it, 0 (black) to 255. */
  const brightness = (px: Uint8Array): number => {
    const a = area(px);
    return a.reduce((s, i) => s + luminance(TONED[px[i]]), 0) / a.length;
  };
  /** The share of the figure's area left black: the lines inside it and the gaps between its limbs. */
  const blackShare = (px: Uint8Array): number => {
    const a = area(px);
    return a.filter((i) => px[i] === 0).length / a.length;
  };
  it("reads Ultima V's kin from the committed bake, not Ultima V's own files (Ultima IV's suite needs only Ultima IV's: review)", () => {
    const source = readFileSync(new URL(import.meta.url), 'utf8');
    expect(source).not.toMatch(/from '\.\.\/helpers\.ts'/);
  });

  const palest = (fs: Uint8Array[]): number => Math.max(...fs.map(brightness));
  const leastBlack = (fs: Uint8Array[]): number => Math.min(...fs.map(blackShare));

  it('measures pale as the eye does: the skeleton paler than the dragon, the dragon than the daemon', () => {
    expect(palest(SKELETON)).toBeGreaterThan(palest(DRAGON) + 50);
    expect(palest(DRAGON)).toBeGreaterThan(palest(DAEMON));
  });

  it('draws every frame no paler than its kin, with as much black inside (the liche, with no kin, by the paler of the two)', () => {
    const kin: [string, number, Uint8Array[]][] = [
      ['hydra', 0xf4, DRAGON],
      ['balron', 0xfc, DAEMON],
      ['liche', 0xe4, [...DRAGON, ...DAEMON]],
    ];
    for (const [name, t, of] of kin)
      ours(t).forEach((px, f) => {
        expect.soft(brightness(px), `${name} frame ${f}: brightness`).toBeLessThanOrEqual(palest(of));
        expect.soft(blackShare(px), `${name} frame ${f}: black inside`).toBeGreaterThanOrEqual(leastBlack(of));
      });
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

  it('ships them as drawn: the committed sheet read back is drawNewCorridor() (else npm run u4art)', () => {
    const check = (res: Uint8Array, i: number, p: { w: number; h: number; px: Uint8Array }, what: string): void => {
      const v = picture(res, i)!;
      expect([v.width, v.height], what).toEqual([p.w, p.h]);
      for (let y = 0; y < p.h; y++)
        for (let x = 0; x < p.w; x++) {
          const clear = !!v.mask && (v.mask.bits[y * v.mask.stride + (x >> 3)] & (0x80 >> (x & 7))) !== 0;
          const ega = (v.pixels[y * v.stride + (x >> 1)] >> (x & 1 ? 0 : 4)) & 15;
          expect(clear ? PIECE_CLEAR : ega, `${what} (${x}, ${y}): npm run u4art`).toBe(p.px[y * p.w + x]);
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
