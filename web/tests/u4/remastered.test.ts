import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { TONED, original } from '../../src/ui/originals.ts';
import { CELL, OUTLINE_COLOUR, type Manifest } from '../../src/ui/standardArt.ts';
import { ART_MAP, ASHORE, standIns } from '../../src/u4/ui/artMap.ts';
import {
  LETTER_INK,
  LETTER_LIGHT,
  LETTER_SHADE,
  MIRROR_FIGURES,
  READS,
  bakedTiles,
  furnitureCells,
  loadNewTiles,
  loadRemastered,
  ownCells,
  shippedIn,
  shippedTiles,
  DRAWN_BY_NUMBER,
} from '../../src/u4/ui/remastered.ts';
import { NEW_TILES_FILE, newTilesFrom } from '../../src/u4/ui/newArt.ts';
import { picture } from '../../src/data/images.ts';
import { TileAnimator } from '../../src/ui/animate.ts';
import { PIECES } from '../../src/ui/skins.ts';
import { corridorFiles, corridorPiece, corridorTables, type CorridorTables } from '../../src/u4/ui/corridorArt.ts';
import { FIGURES } from '../../src/game/appearance.ts';
import { decodePng } from '../../tools/png.ts';
import { u4Files } from './helpers.ts';
import { makeArt, testArt } from './remasteredHelpers.ts';

/**
 * Ultima IV's Remastered art as the app makes it, from what the repository ships alone: the baked sheets in
 * public/graphics (tools/art/u4bake.ts) and the player's own Ultima IV files - no Ultima V file is read.
 */

const graphic = (file: string): Uint8Array => new Uint8Array(readFileSync(new URL(`../../public/graphics/${file}`, import.meta.url)));
const manifest = JSON.parse(new TextDecoder().decode(graphic('standard-tiles.json'))) as Manifest;
const hex = (ts: number[]): string => ts.map((t) => t.toString(16)).join(' ');

describe('the TILES.16 tiles the bake ships (decision 3(a): the map’s tiles and the mirror’s figures)', () => {
  it('ships exactly the map’s tiles, what drawing them reads, and the mirror’s figures', () => {
    const sheet = decodePng(graphic('u4-u5-tiles.png'));
    const [want, got] = [shippedTiles(manifest), shippedIn(sheet.data, sheet.width)];
    const differ = [...want.filter((t) => !got.includes(t)), ...got.filter((t) => !want.includes(t))];
    expect(differ, `the baked tiles differ from the map's and the mirror's at ${hex(differ)}: npm run u4bake`).toEqual([]);
  });

  it('ships Ultima V\u2019s body asleep, which the view draws by number and rots for a room\u2019s remains (viewArt.ts: the owner, 2026-11-28, 2026-12-19)', () => {
    expect(shippedTiles(manifest)).toEqual(expect.arrayContaining([0x11e]));
    expect(shippedTiles(manifest)).not.toContain(0x11f); // the corpse no longer drawn
  });

  it('ships Ultima V\u2019s window and fireplace, a castle’s window and hearth by number (the owner, 2026-12-08)', () => {
    expect(shippedTiles(manifest)).toEqual(expect.arrayContaining([0x4b, 0xbc]));
    const sheet = decodePng(graphic('u4-u5-tiles.png'));
    expect(shippedIn(sheet.data, sheet.width)).toEqual(expect.arrayContaining([0x4b, 0xbc]));
  });

  it('ships the hull pieces ashore: Ultima V\u2019s stone round its water (2026-11-23)', () => {
    expect(shippedTiles(manifest)).toEqual(expect.arrayContaining([0xe4, 0xe5, 0xe6, 0xe7]));
    for (const r of ASHORE) if (r.source.kind === 'u5') expect(shippedTiles(manifest)).toContain(r.source.tile);
    // Ultima V's animator makes each corner afresh every tick, its water (0x03) under its stone's mask (0xD0-0xD3).
    expect(shippedTiles(manifest)).toEqual(expect.arrayContaining([0xd0, 0xd1, 0xd2, 0xd3]));
  });

  it('keeps the corners’ stone as the water rolls under it (Ultima V’s animator)', () => {
    const r = makeArt();
    new TileAnimator(r.tiles).tick();
    r.art.tick();
    const white = (t: number): number => r.art.figure(r.ashoreOf[t]).filter((v) => v === rgba(TONED[15])).length;
    for (const t of [0x31, 0x32, 0x33, 0x34]) expect(white(t), t.toString(16)).toBeGreaterThan(400);
  });

  it('follows a tile to the tiles drawn under it, and ships what deriving any reads', () => {
    const ship = shippedTiles(manifest);
    expect(ship).toContain(0x1d); // the bridge
    expect(ship).toContain(0x02); // the water under it (standard-tiles.json under)
    for (const t of READS) expect(ship).toContain(t);
    // A figure neither a row, the mirror (MIRROR_FIGURES) nor the view (DRAWN_BY_NUMBER) names is not shipped (nothing
    // is drawn under a figure).
    const named = new Set([
      ...ART_MAP.flatMap((r) => (r.source.kind === 'u5' ? [r.source.tile] : [])),
      ...MIRROR_FIGURES,
      ...DRAWN_BY_NUMBER,
    ]);
    const unnamed = Array.from({ length: 0x100 }, (_, i) => 0x100 + i).filter((t) => !named.has(t));
    expect(unnamed.length).toBeGreaterThan(0);
    expect(ship.filter((t) => unnamed.includes(t)).map((t) => t.toString(16))).toEqual([]);
  });

  it('ships every frame of the figures the mirror walks: the five the Avatar may take and each class’s (plan 8g)', () => {
    const bases = FIGURES.flatMap((f) => (f.art === null ? [f.base!] : [])); // Ultima V's own: the shared are made (figures.ts)
    const frames = bases.flatMap((b) => [b, b + 1, b + 2, b + 3]);
    expect([...MIRROR_FIGURES].sort((a, b) => a - b)).toEqual([...new Set(frames)].sort((a, b) => a - b));
    // Each class row's figure among them, all four of its frames.
    for (const r of ART_MAP.filter((r) => r.u4 >= 0x20 && r.u4 <= 0x2f))
      if (r.source.kind === 'u5') expect(MIRROR_FIGURES).toContain(r.source.tile & ~3);
    const ship = shippedTiles(manifest);
    const sheet = decodePng(graphic('u4-u5-tiles.png'));
    const baked = shippedIn(sheet.data, sheet.width);
    for (const t of MIRROR_FIGURES) {
      expect(ship, hex([t])).toContain(t);
      expect(baked, `${hex([t])} baked: npm run u4bake`).toContain(t);
    }
  });

  it('follows a row moved onto a bridge over a river down to the river and its water', () => {
    const moved = ART_MAP.map((r) => (r.u4 === 0x17 ? { ...r, source: { kind: 'u5' as const, tile: 0x6a } } : r));
    const ship = shippedTiles(manifest, moved);
    expect(ship).toContain(0x6a);
    expect(ship).toContain(0x60); // the river under it (useOriginals' own under)
    expect(ship).toContain(0x02); // the water under the river (standard-tiles.json under)
  });

  it('ships a tile a row is changed to', () => {
    const named = new Set(ART_MAP.flatMap((r) => (r.source.kind === 'u5' ? [r.source.tile] : [])));
    const unnamed = Array.from({ length: 0x100 }, (_, i) => 0x100 + i).find((t) => !named.has(t))!;
    const moved = ART_MAP.map((r) => (r.u4 === 0x14 ? { ...r, source: { kind: 'u5' as const, tile: unnamed } } : r));
    expect(shippedTiles(manifest, moved)).toContain(unnamed);
  });
});

describe('the baked sheet unpacked', () => {
  const blank = (): Uint8Array => new Uint8Array(512 * 256 * 4);
  it('takes each pixel to its nearest EGA colour, as TILES.16 packs it', () => {
    const rgba = blank();
    rgba.set([0x5a, 0x55, 0xff, 0xff], 0); // tile 0's first pixel, a step off light blue
    rgba.set([0xff, 0xff, 0xff, 0xff], 4); // its second, white
    const tiles = bakedTiles(rgba, 512);
    expect(tiles).toHaveLength(512 * 128);
    expect(tiles[0]).toBe(0x9f);
  });

  it('leaves a clear tile unshipped: its bytes nought, not in shippedIn', () => {
    const rgba = blank();
    rgba.set([0, 0, 0, 0xff], (16 * 512 + 16) * 4); // tile 33's first pixel, black and opaque
    expect(shippedIn(rgba, 512)).toEqual([33]);
    expect(bakedTiles(rgba, 512).every((b) => b === 0)).toBe(true);
  });
});

const make = makeArt;
let stood: ReturnType<typeof makeArt> | undefined;
/** The art as it was before the new art: every new row its stand-in. */
const standing = (): ReturnType<typeof makeArt> => (stood ??= makeArt(true, standIns()));

/** 0xRRGGBB as RGBA in memory order, opaque. */
const rgba = (c: number): number => (0xff000000 | ((c & 0xff) << 16) | (c & 0xff00) | ((c >> 16) & 0xff)) >>> 0;

describe("Remastered for Ultima IV, from the bake and the player's own tiles", () => {
  const r = make();

  it('maps the hull pieces ashore to Ultima V\u2019s stone, every other tile as tileOf (2026-11-23)', () => {
    expect([0x31, 0x32, 0x33, 0x34].map((t) => r.ashoreOf[t])).toEqual([0xe7, 0xe6, 0xe4, 0xe5]);
    for (let t = 0; t < 256; t++) if (![0x31, 0x32, 0x33, 0x34, 0x48].includes(t)) expect(r.ashoreOf[t]).toBe(r.tileOf[t]);
    // Drawn from the shipped tiles: Ultima V's white stone in each, toned.
    for (const t of [0x31, 0x32, 0x33, 0x34])
      expect(r.art.figure(r.ashoreOf[t]).filter((v) => v === rgba(TONED[15])).length, t.toString(16)).toBeGreaterThan(400);
  });

  it('draws the side ashore as Ultima V’s own white stone, whole, in a cell of its own: the corners’ white, not the bricks', () => {
    const side = r.ashoreOf[0x48];
    expect(side).toBeGreaterThanOrEqual(640); // past the Standard sheet's cells
    expect(new Set([...r.tileOf, ...r.ashoreOf.filter((_, t) => t !== 0x48)]).has(side)).toBe(false);
    expect(r.art.figure(side).every((v) => v === rgba(TONED[15]))).toBe(true);
    // A block of four of its own, past every own cell: never a frame of a four-frame figure's block - even where the
    // last own block is not full (a map whose last own row is the first of its four).
    expect(side % 4).toBe(0);
    expect(side).toBeGreaterThan(Math.max(...ownCells(640).values()));
    // The last own block (Ultima IV's 0xfc-0xff, four own cells) cut to its first: the others drawn from the sheet.
    const lastBlock = Math.max(...[...ownCells(640).keys()].map((u4) => u4 >> 2));
    const map = ART_MAP.map((row) =>
      row.u4 >> 2 === lastBlock && (row.u4 & 3) !== 0 ? { ...row, source: { kind: 'sheet' as const, tile: 0 } } : row,
    );
    const own = ownCells(640, map);
    expect(Math.max(...own.values()) % 4).toBe(0); // (the case: one cell of a block of four)
    const short = makeArt(false, map).ashoreOf[0x48];
    expect(short % 4).toBe(0);
    expect(short).toBeGreaterThan(Math.max(...own.values()));
    // Remastered's own 0xFE stays its bricks.
    expect(r.art.figure(0xfe).every((v) => v === rgba(TONED[15]))).toBe(false);
  });

  it('has art for each of the 256 tiles', () => {
    for (let t = 0; t < 256; t++)
      expect(
        r.art.figure(r.tileOf[t]).some((v) => v >>> 24 !== 0),
        `0x${t.toString(16)}`,
      ).toBe(true);
  });

  it("dresses the evil mage by the creator: black robe, white beard, red trim, its glow red (the owner's, 2026-12-07)", () => {
    const cells = [0xe0, 0xe1, 0xe2, 0xe3].map((t) => r.tileOf[t]);
    expect(cells[0] % 4).toBe(0);
    expect(cells).toEqual([0, 1, 2, 3].map((f) => cells[0] + f));
    for (const c of cells) expect(c).toBeGreaterThanOrEqual(0x200); // not Ultima V's mage, the party's
    const px = r.art.figure(cells[0]);
    const blue = [...px].filter(
      (v) => v >>> 24 !== 0 && ((v >>> 16) & 0xff) > (v & 0xff) + 40 && ((v >>> 16) & 0xff) > ((v >>> 8) & 0xff) + 40,
    );
    expect(blue.length).toBe(0); // no blue robe, no blue glow
    expect(px).not.toEqual(r.art.figure(r.tileOf[0x20]));
  });

  it("draws a red sphere of its own beside 4E's blue, for evil's casters (the owner's, 2026-12-07)", () => {
    const blue = r.art.figure(r.tileOf[0x4e]);
    const red = r.art.figure(r.redSphere);
    const drawn = (a: Uint32Array): number[] => [...a].filter((v) => v >>> 24 !== 0);
    expect(drawn(red).length).toBe(drawn(blue).length);
    expect(drawn(blue).some((v) => ((v >>> 16) & 0xff) > (v & 0xff))).toBe(true);
    for (const v of drawn(red)) expect(v & 0xff, v.toString(16)).toBeGreaterThanOrEqual((v >>> 16) & 0xff);
  });

  it("draws the party's shots in cells of their own from the new sheet, and none without it (the owner's, 2026-12-07)", () => {
    const arrows = r.shots.arrow!;
    expect(arrows).toHaveLength(8);
    expect(new Set(arrows).size).toBe(8);
    for (const c of arrows) expect(r.art.figure(c).some((v) => v >>> 24 !== 0)).toBe(true);
    expect(Object.keys(r.shots).sort()).toEqual(['arrow', 'axe', 'dagger', 'fire', 'stone']);
    expect(r.art.figure(arrows[0])).not.toEqual(r.art.figure(arrows[2]));
    const plain = makeArt(true, ART_MAP, false);
    expect(plain.shots.arrow).toBeUndefined();
  });

  it("draws an Ultima V row as Ultima V's tile, and Ultima IV's own in cells past the Standard sheet's", () => {
    for (const row of ART_MAP)
      if ((row.source.kind === 'u5' && !row.source.evil) || row.source.kind === 'sheet') expect(r.tileOf[row.u4]).toBe(row.source.tile);
    // New art in an Ultima V tile's place (the shallows) is drawn as that tile.
    for (const row of ART_MAP) if (row.source.kind === 'new' && row.source.at !== undefined) expect(r.tileOf[row.u4]).toBe(row.source.at);
    const own = ART_MAP.filter(
      (row) => row.source.kind === 'own' || (row.source.kind === 'new' && row.source.at === undefined) || row.source.kind === 'plate',
    ).map((row) => row.u4);
    const cells = own.map((t) => r.tileOf[t]);
    expect(new Set(cells).size).toBe(cells.length);
    expect(Math.min(...cells)).toBe(640 + (own[0] & 3)); // past the sheet's 20 rows of 32
    for (const t of own) expect(r.tileOf[t] & 3, `0x${t.toString(16)}`).toBe(t & 3);
    for (const t of own) if ((t & 3) === 0 && own.includes(t + 3)) expect(r.tileOf[t + 3]).toBe(r.tileOf[t] + 3);
    expect(ownCells(640).get(own[0])).toBe(640 + (own[0] & 3));
  });

  it("draws a stand-in as Ultima V's originals are drawn, the player's tile lifted off its black and toned", () => {
    const r = standing();
    const cell = (t: number): number => r.tileOf[t];
    for (const row of standIns()) {
      if (row.source.kind !== 'own') continue;
      // Off black alone: Ultima V's grounds' patterns are not Ultima IV's (the hull side would lose the hex floor's lines).
      const alone = new Uint8Array(r.tiles.length);
      alone.set(r.tiles.subarray(cell(row.u4) * 128, cell(row.u4) * 128 + 128), cell(row.u4) * 128);
      expect(r.art.figure(cell(row.u4)), `0x${row.u4.toString(16)}`).toEqual(original(alone, cell(row.u4)));
    }
  });

  it('keeps every pixel of a stand-in that is not black, and lifts the black at its edge', () => {
    const r = standing();
    const shapes = u4Files().get('SHAPES.EGA');
    for (const row of standIns()) {
      if (row.source.kind !== 'own') continue;
      const fig = r.art.figure(r.tileOf[row.u4]);
      for (let y = 0; y < 16; y++)
        for (let x = 0; x < 16; x++) {
          const ega = (shapes[row.u4 * 128 + y * 8 + (x >> 1)] >> (x & 1 ? 0 : 4)) & 15;
          const edge = x === 0 || y === 0 || x === 15 || y === 15;
          const shown = fig[y * 4 * CELL + x * 4] >>> 24;
          if (ega !== 0) expect(shown, `0x${row.u4.toString(16)} (${x}, ${y})`).toBe(255);
          else if (edge) expect(shown, `0x${row.u4.toString(16)} (${x}, ${y})`).toBe(0);
        }
    }
  });

  /** 1985's sign letter (SHAPES.EGA tile `t`): its cyan pixels, 16 by 16 - the rest its black and its plate's rims. */
  const letter1985 = (t: number): ((x: number, y: number) => boolean) => {
    const shapes = u4Files().get('SHAPES.EGA');
    return (x, y) => x >= 0 && y >= 0 && x < 16 && y < 16 && ((shapes[t * 128 + y * 8 + (x >> 1)] >> (x & 1 ? 0 : 4)) & 15) === 3;
  };
  /** A square's pixel's place in 1985's tile: each of 1985's pixels CELL / 16 a side. */
  const at1985 = (i: number): [number, number] => [Math.floor((i % CELL) / (CELL / 16)), Math.floor(i / CELL / (CELL / 16))];

  it("letters each sign in 1985's own letter, pixel for pixel, on the plain board's square: bone, lit above and shaded below, its shadow on the wood (the owner's, 2026-12-07)", () => {
    expect([LETTER_INK, LETTER_LIGHT, LETTER_SHADE]).toEqual([0xd2c8b0, 0xebe4d2, 0x8f8672]);
    const board = r.art.figure(r.tileOf[0x7a]);
    const bone = [LETTER_INK, LETTER_LIGHT, LETTER_SHADE].map(rgba);
    const all = new Set<number>();
    for (const row of ART_MAP) {
      if (row.source.kind !== 'plate' || !row.source.glyph) continue;
      const on = letter1985(row.u4);
      const a = r.art.figure(r.tileOf[row.u4]);
      const seen = new Set<number>();
      let [ink, shadow] = [0, 0];
      for (let i = 0; i < CELL * CELL; i++) {
        const [x, y] = at1985(i);
        const at = `${row.name} (${i % CELL}, ${Math.floor(i / CELL)})`;
        if (on(x, y)) {
          ink++;
          expect(bone, at).toContain(a[i]);
          seen.add(a[i]);
          if (!on(x, y - 1)) expect(a[i], at).toBe(rgba(LETTER_LIGHT));
        } else if (board[i] >>> 24 === 0xff && (on(x - 1, y - 1) || on(x, y - 1) || on(x - 1, y))) {
          shadow++;
          const lum = (c: number): number => (c & 0xff) + ((c >>> 8) & 0xff) + ((c >>> 16) & 0xff);
          expect(lum(a[i]), at).toBeLessThan(lum(board[i]));
        } else expect(a[i], at).toBe(board[i]);
      }
      expect(ink, row.name).toBeGreaterThan(20 * (CELL / 16) ** 2);
      expect(shadow, row.name).toBeGreaterThan(10);
      // Every letter lit and shaded; a stroke one pixel wide (1985's I) has no bone between.
      expect(seen.has(rgba(LETTER_LIGHT)) && seen.has(rgba(LETTER_SHADE)), row.name).toBe(true);
      for (const c of seen) all.add(c);
    }
    expect(all.size).toBe(3);
  });

  it("letters the signs from 1985's tiles without the port's font: the font is not what they are lettered in", () => {
    const plain = make(false);
    for (const row of ART_MAP)
      if (row.source.kind === 'plate' && row.source.glyph)
        expect(plain.art.figure(plain.tileOf[row.u4]), row.name).toEqual(r.art.figure(r.tileOf[row.u4]));
  });

  it("letters the signs on 8c's opaque plate where the new sheet is not to be had (review): its edges, and 1985's letter in its ink", () => {
    const r = makeArt(true, ART_MAP, false);
    for (const row of ART_MAP) {
      if (row.source.kind !== 'plate' || !row.source.glyph) continue;
      const on = letter1985(row.u4);
      const a = r.art.figure(r.tileOf[row.u4]);
      expect(
        a.every((v) => v >>> 24 === 0xff),
        row.name,
      ).toBe(true); // opaque, not 1985's plate lifted off its black
      for (const x of [0, 31, 63]) expect([a[x], a[60 * CELL + x]], row.name).toEqual([rgba(TONED[13]), rgba(TONED[13])]);
      for (let i = 4 * CELL; i < 60 * CELL; i++) expect(a[i] === rgba(TONED[11]), `${row.name} ${i}`).toBe(on(...at1985(i)));
    }
  });

  it('draws each new row from the new sheet, lifted off its black alone and toned as a stand-in is', () => {
    const sheet = decodePng(graphic(NEW_TILES_FILE));
    const fresh = newTilesFrom(sheet.data, sheet.width);
    for (const row of ART_MAP) {
      if (row.source.kind !== 'new') continue;
      const cell = r.tileOf[row.u4];
      expect(r.tiles.subarray(cell * 128, cell * 128 + 128), `0x${row.u4.toString(16)}`).toEqual(
        fresh.tiles.subarray(row.u4 * 128, row.u4 * 128 + 128),
      );
      const alone = new Uint8Array(r.tiles.length);
      alone.set(r.tiles.subarray(cell * 128, cell * 128 + 128), cell * 128);
      expect(r.art.figure(cell), `0x${row.u4.toString(16)}`).toEqual(original(alone, cell));
    }
  });

  it("draws a new row as its stand-in, the player's own, where the new sheet has none or is not to be had", () => {
    const shapes = u4Files().get('SHAPES.EGA');
    for (const r of [makeArt(true, ART_MAP, false), makeArt(true, standIns())])
      for (const row of ART_MAP) {
        // A `new at` row's stand-in is Ultima V's tile (shallows.test.ts).
        if (row.source.kind !== 'new' || row.source.at !== undefined) continue;
        const cell = r.tileOf[row.u4];
        expect(r.tiles.subarray(cell * 128, cell * 128 + 128), `0x${row.u4.toString(16)}`).toEqual(
          shapes.subarray(row.u4 * 128, row.u4 * 128 + 128),
        );
      }
  });

  it('outlines the new figures, never the new furniture (the castle, the rails, the hull, the wheel, the ankh, the altar, the boards)', () => {
    const r = makeArt();
    r.art.outlined = true; // Settings' Outlines on
    const outlined = (t: number): boolean => r.art.figure(r.tileOf[t]).includes(OUTLINE_COLOUR);
    for (const t of [0x18, 0x5c, 0x84, 0xbc, 0xfc]) expect(outlined(t), `0x${t.toString(16)}`).toBe(true);
    for (const t of [0x0d, 0x0e, 0x0f, 0x19, 0x31, 0x36, 0x3d, 0x48, 0x4a, 0x7a, 0x7d]) {
      expect(r.art.furniture.has(r.tileOf[t]), `0x${t.toString(16)}`).toBe(true);
      expect(outlined(t), `0x${t.toString(16)}`).toBe(false);
    }
  });

  it('gives no new sheet where it cannot be fetched (the stand-ins then)', async () => {
    const was = globalThis.fetch;
    globalThis.fetch = () => Promise.reject(new Error('offline'));
    try {
      expect(await loadNewTiles()).toBeNull();
    } finally {
      globalThis.fetch = was;
    }
  });

  it("raises the moongate as far as the player's own frames do", () => {
    const shapes = u4Files().get('SHAPES.EGA');
    const rising = ART_MAP.filter((row) => row.source.kind === 'u5' && row.source.rows !== undefined);
    expect(rising.length).toBeGreaterThan(0);
    for (const row of rising) {
      let risen = 0;
      for (let y = 0; y < 16; y++) {
        let gate = false;
        for (let x = 0; x < 16; x++) if (((shapes[row.u4 * 128 + y * 8 + (x >> 1)] >> (x & 1 ? 0 : 4)) & 15) === 14) gate = true;
        if (gate) risen++;
      }
      expect(r.rows(row.u4), `0x${row.u4.toString(16)}`).toBe((risen * 16) / 12); // of a gate twelve rows tall
    }
    expect(r.rows(ART_MAP.find((row) => row.source.kind !== 'u5' || row.source.rows === undefined)!.u4)).toBeUndefined();
  });

  it("draws Ultima V's moongate again each tick, as Ultima V's own art does", () => {
    const fresh = make(false);
    fresh.art.tick();
    expect(fresh.art.figure(0xdc)).toEqual(original(fresh.tiles, 0xdc, 1));
    expect(fresh.art.figure(0xdc)).not.toEqual(original(fresh.tiles, 0xdc, 0));
  });

  describe('as the app loads it', () => {
    // The browser's own: a fetch of public/graphics, a picture decoded by createImageBitmap and read back off an
    // OffscreenCanvas - stood in for here by the files and tools/png.ts.
    const g = globalThis as unknown as Record<string, unknown>;
    const was = { fetch: g.fetch, createImageBitmap: g.createImageBitmap, OffscreenCanvas: g.OffscreenCanvas };
    const serve = (missing?: string): void => {
      g.fetch = async (url: string) => {
        const file = String(url).split('/').pop()!;
        return file === missing ? new Response('not found', { status: 404 }) : new Response(new Blob([graphic(file).slice()]));
      };
      g.createImageBitmap = async (blob: Blob) => decodePng(new Uint8Array(await blob.arrayBuffer()));
      g.OffscreenCanvas = class {
        private drawn: { width: number; height: number; data: Uint8Array } | null = null;
        getContext(): unknown {
          return {
            drawImage: (b: { width: number; height: number; data: Uint8Array }) => (this.drawn = b),
            getImageData: () => ({ data: new Uint8ClampedArray(this.drawn!.data) }),
          };
        }
      };
    };
    afterEach(() => Object.assign(g, was));

    it('makes the art from the sheets the app fetches', async () => {
      serve();
      const got = await loadRemastered(u4Files().get('SHAPES.EGA'), null);
      expect(got).not.toBeNull();
      expect(Array.from(got!.tileOf)).toEqual(Array.from(r.tileOf));
      expect(got!.art.figure(got!.tileOf[0x90])).toEqual(r.art.figure(r.tileOf[0x90]));
    });

    for (const missing of ['u4-u5-tiles.png', 'standard-tiles.png', 'standard-tiles.json'])
      it(`gives no art, and no throw, where ${missing} is not to be had`, async () => {
        serve(missing);
        expect(await loadRemastered(u4Files().get('SHAPES.EGA'), null)).toBeNull();
      });

    it('gives no art, and no throw, offline', async () => {
      serve();
      g.fetch = () => Promise.reject(new Error('offline'));
      expect(await loadRemastered(u4Files().get('SHAPES.EGA'), null)).toBeNull();
    });
  });
});

describe("the corridor's pieces and tables, as baked", () => {
  it("rebuilds each of Ultima V's twelve files, the pieces Ultima IV's cells draw at their own sizes, the rest empty", () => {
    const sheet = decodePng(graphic('u4-u5-dungeon.png'));
    const files = corridorFiles(sheet.data, sheet.width);
    expect(Object.keys(files)).toEqual(['DNG1', 'DNG2', 'DNG3', 'ITEMS', 'MON0', 'MON1', 'MON2', 'MON3', 'MON4', 'MON5', 'MON6', 'MON7']);
    for (const p of PIECES) {
      const v = picture(files[p.file], p.i)!;
      expect([v.width, v.height], `${p.file} ${p.i}`).toEqual(corridorPiece(p.file, p.i) ? [p.w, p.h] : [0, 0]);
    }
    expect(picture(files.DNG1, 28)).toBeNull();
    expect(picture(files.ITEMS, 0)!.mask).not.toBeNull(); // the ladder, clear round it
    expect(picture(files.DNG1, 9)!.mask).toBeNull(); // a wall, solid
  });

  it('ships the pieces Ultima IV can draw and no others', () => {
    const shipped = PIECES.filter((p) => corridorPiece(p.file, p.i)).map((p) => `${p.file}:${p.i}`);
    expect(shipped.filter((k) => k.startsWith('DNG1:'))).toEqual(
      [0, 1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19].map((i) => `DNG1:${i}`),
    );
    expect(shipped.filter((k) => k.startsWith('ITEMS:'))).toHaveLength(16);
    expect(shipped.filter((k) => k.startsWith('MON'))).toHaveLength(48);
  });

  it("reads the corridor's tables at DATA.OVL's own addresses", () => {
    const tables = corridorTables(JSON.parse(new TextDecoder().decode(graphic('u4-u5-dungeon.json'))) as CorridorTables);
    expect([...tables.bytes(0x2e8a, 6)]).toEqual([0xc, 8, 0x18, 8, 0xc, 0xc]); // the face ahead by kind
    expect(tables.words(0x2e62, 8)).toHaveLength(8);
  });
});

describe("Remastered's furniture, unoutlined (8c's notes for 8d)", () => {
  const r = testArt();
  const outlined = (u4: number): boolean => r.art.figure(r.tileOf[u4]).includes(OUTLINE_COLOUR);
  it('outlines none of its own things - the hull’s side, the wheel, the ankh, a plate - and every figure', () => {
    r.art.outlined = true;
    for (const t of [0x48, 0x36, 0x3d, 0x4a, 0x31, 0x19, 0x60]) expect(outlined(t), t.toString(16)).toBe(false);
    for (const t of [0xbc, 0x5c, 0x84, 0xfc, 0x18]) expect(outlined(t), t.toString(16)).toBe(true);
  });
  it('names as furniture the own rows that are no figure of 1985’s', () => {
    const cells = furnitureCells(640);
    const own = ownCells(640);
    expect(cells).toContain(own.get(0x48));
    expect(cells).toContain(own.get(0x7d));
    expect(cells).not.toContain(own.get(0xbc));
    expect(cells).not.toContain(own.get(0x18));
  });
});
