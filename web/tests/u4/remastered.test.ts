import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { finerFont } from '../../src/ui/loadArt.ts';
import { TONED, original } from '../../src/ui/originals.ts';
import { CELL, type Manifest } from '../../src/ui/standardArt.ts';
import { ART_MAP } from '../../src/u4/ui/artMap.ts';
import {
  READS,
  bakedTiles,
  loadRemastered,
  ownCells,
  remasteredArt,
  shippedIn,
  shippedTiles,
  type U4Remastered,
} from '../../src/u4/ui/remastered.ts';
import { picture } from '../../src/data/images.ts';
import { PIECES } from '../../src/ui/skins.ts';
import { corridorFiles, corridorPiece, corridorTables, type CorridorTables } from '../../src/u4/ui/corridorArt.ts';
import { decodePng } from '../../tools/png.ts';
import { u4Files } from './helpers.ts';

/**
 * Ultima IV's Remastered art as the app makes it, from what the repository ships alone: the baked sheets in
 * public/graphics (tools/art/u4remastered.ts) and the player's own Ultima IV files - no Ultima V file is read.
 */

const graphic = (file: string): Uint8Array => new Uint8Array(readFileSync(new URL(`../../public/graphics/${file}`, import.meta.url)));
const manifest = JSON.parse(new TextDecoder().decode(graphic('standard-tiles.json'))) as Manifest;
const hex = (ts: number[]): string => ts.map((t) => t.toString(16)).join(' ');

describe('the TILES.16 tiles the bake ships (decision 3(a))', () => {
  it('ships exactly the tiles the map points at and what drawing them reads', () => {
    const sheet = decodePng(graphic('u4-u5-tiles.png'));
    const [want, got] = [shippedTiles(manifest), shippedIn(sheet.data, sheet.width)];
    const differ = [...want.filter((t) => !got.includes(t)), ...got.filter((t) => !want.includes(t))];
    expect(differ, `the baked tiles differ from the map's at ${hex(differ)}: npm run u4remastered`).toEqual([]);
  });

  it('follows a tile to the tiles drawn under it, and ships what deriving any reads', () => {
    const ship = shippedTiles(manifest);
    expect(ship).toContain(0x1d); // the bridge
    expect(ship).toContain(0x02); // the water under it (standard-tiles.json under)
    for (const t of READS) expect(ship).toContain(t);
    expect(ship).not.toContain(0x110);
  });

  it('ships a tile a row is changed to', () => {
    const moved = ART_MAP.map((r) => (r.u4 === 0x14 ? { ...r, source: { kind: 'u5' as const, tile: 0x110 } } : r));
    expect(shippedTiles(manifest, moved)).toContain(0x110);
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

/** The Standard sheet, the baked tiles and the lettering as the app loads them (loadArt.ts), read here from the files. */
function make(withLettering = true): U4Remastered {
  const png = decodePng(graphic('standard-tiles.png'));
  const baked = decodePng(graphic('u4-u5-tiles.png'));
  const glyphs = decodePng(graphic('standard-font.png'));
  const count = Math.floor(glyphs.width / 16);
  const raw = new Uint8Array(count * 256);
  for (let g = 0; g < count; g++)
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) raw[g * 256 + y * 16 + x] = glyphs.data[(y * glyphs.width + g * 16 + x) * 4 + 3] > 127 ? 1 : 0;
  const lettering = withLettering ? { font: finerFont(raw, count), runes: null, caps: null } : null;
  return remasteredArt(
    new Uint32Array(png.data.buffer.slice(0)),
    png.width,
    manifest,
    bakedTiles(baked.data, baked.width),
    u4Files().get('SHAPES.EGA'),
    lettering,
  );
}

/** 0xRRGGBB as RGBA in memory order, opaque. */
const rgba = (c: number): number => (0xff000000 | ((c & 0xff) << 16) | (c & 0xff00) | ((c >> 16) & 0xff)) >>> 0;

describe("Remastered for Ultima IV, from the bake and the player's own tiles", () => {
  const r = make();

  it('has art for each of the 256 tiles', () => {
    for (let t = 0; t < 256; t++)
      expect(
        r.art.figure(r.tileOf[t]).some((v) => v >>> 24 !== 0),
        `0x${t.toString(16)}`,
      ).toBe(true);
  });

  it("draws an Ultima V row as Ultima V's tile, and Ultima IV's own in cells past the Standard sheet's", () => {
    for (const row of ART_MAP) if (row.source.kind === 'u5' || row.source.kind === 'sheet') expect(r.tileOf[row.u4]).toBe(row.source.tile);
    const own = ART_MAP.filter((row) => row.source.kind === 'own' || row.source.kind === 'plate').map((row) => row.u4);
    const cells = own.map((t) => r.tileOf[t]);
    expect(new Set(cells).size).toBe(cells.length);
    expect(Math.min(...cells)).toBe(640); // the sheet's 20 rows of 32
    for (const t of own) expect(r.tileOf[t] & 3, `0x${t.toString(16)}`).toBe(t & 3);
    for (let t = 0xbc; t < 0x100; t += 4) if (own.includes(t)) expect(r.tileOf[t + 3]).toBe(r.tileOf[t] + 3);
    expect(ownCells(640).get(0x18)).toBe(640);
  });

  it("draws a stand-in as Ultima V's originals are drawn, the player's tile lifted off its black and toned", () => {
    const cell = (t: number): number => r.tileOf[t];
    for (const row of ART_MAP) {
      if (row.source.kind !== 'own') continue;
      // Off black alone: Ultima V's grounds' patterns are not Ultima IV's (the hull side would lose the hex floor's lines).
      const alone = new Uint8Array(r.tiles.length);
      alone.set(r.tiles.subarray(cell(row.u4) * 128, cell(row.u4) * 128 + 128), cell(row.u4) * 128);
      expect(r.art.figure(cell(row.u4)), `0x${row.u4.toString(16)}`).toEqual(original(alone, cell(row.u4)));
    }
    const at = (t: number, x: number, y: number): number => r.art.figure(cell(t))[y * 4 * CELL + x * 4] >>> 24;
    expect(at(0x18, 0, 0)).toBe(0); // the balloon's black lifted
    expect(r.art.figure(cell(0x48)).every((v) => v >>> 24 === 255)).toBe(true); // the hull side whole
    expect([at(0x19, 0, 0), at(0x19, 0, 5)]).toEqual([0, 255]); // the rail's water lifted, its planks kept
  });

  it("letters a plate from the port's lettering, in its edges", () => {
    const a = r.art.figure(r.tileOf[0x60]);
    const glyph = (r.art.font ?? new Uint8Array()).subarray((0x41 - 0x20) * 1024, (0x42 - 0x20) * 1024);
    let ink = 0;
    for (let y = 4; y < 60; y++)
      for (let x = 0; x < 64; x++) {
        const on = glyph[(y >> 1) * 32 + (x >> 1)] !== 0;
        if (on) ink++;
        expect(a[y * CELL + x] === rgba(TONED[11]), `(${x}, ${y})`).toBe(on);
      }
    expect(ink).toBeGreaterThan(100);
    for (const x of [0, 31, 63]) expect([a[x], a[3 * CELL + x], a[60 * CELL + x]]).toEqual(Array(3).fill(rgba(TONED[13])));
    const left = r.art.figure(r.tileOf[0x7c]);
    const right = r.art.figure(r.tileOf[0x7b]);
    expect([left[30 * CELL], left[30 * CELL + 63], right[30 * CELL], right[30 * CELL + 63]]).toEqual([
      rgba(TONED[13]),
      rgba(0x16141a),
      rgba(0x16141a),
      rgba(TONED[13]),
    ]);
  });

  it('draws the plates plain where there is no lettering', () => {
    const plain = make(false);
    for (let t = 0x60; t <= 0x7d; t++) expect(plain.art.figure(plain.tileOf[t]).includes(rgba(TONED[11]))).toBe(false);
  });

  it("raises the moongate as far as the player's own frames do", () => {
    const shapes = u4Files().get('SHAPES.EGA');
    for (let k = 0; k < 4; k++) {
      let risen = 0;
      for (let y = 0; y < 16; y++) {
        let gate = false;
        for (let x = 0; x < 16; x++) if (((shapes[(0x40 + k) * 128 + y * 8 + (x >> 1)] >> (x & 1 ? 0 : 4)) & 15) === 14) gate = true;
        if (gate) risen++;
      }
      expect(risen).toBe(3 * (k + 1)); // of a gate twelve rows tall
      expect(r.rows(0x40 + k)).toBe((risen * 16) / 12);
    }
    expect(r.rows(0x3f)).toBeUndefined();
  });

  it('gives no art, and no throw, where the sheets cannot be had', async () => {
    const was = globalThis.fetch;
    globalThis.fetch = () => Promise.reject(new Error('offline'));
    try {
      expect(await loadRemastered(u4Files().get('SHAPES.EGA'), null)).toBeNull();
    } finally {
      globalThis.fetch = was;
    }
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
