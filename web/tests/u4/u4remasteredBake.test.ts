import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { lzwDecompress } from '../../src/data/lzw.ts';
import { StandardArt, type Manifest } from '../../src/ui/standardArt.ts';
import { ART_MAP } from '../../src/u4/ui/artMap.ts';
import { bakedTiles, remasteredArt, shippedTiles } from '../../src/u4/ui/remastered.ts';
import { u4Files } from './helpers.ts';
import { decodePng } from '../../tools/png.ts';
import { DataOvl } from '../../src/data/dataOvl.ts';
import { loadResource, picture } from '../../src/data/images.ts';
import { GameFiles } from '../../src/data/files.ts';
import { PIECES } from '../../src/ui/skins.ts';
import { TABLES_FROM, TABLES_TO, corridorFiles, corridorPiece } from '../../src/u4/ui/corridorArt.ts';
import { bakeCorridor, bakeTables, bakeTiles } from '../../tools/art/u4remastered.ts';

/**
 * The bake (tools/art/u4remastered.ts) run again on the developer's Ultima V files (../gamedata/ultima5) and held
 * against what is committed in public/graphics. Skipped where Ultima V's files are not to hand.
 */

const U5 = new URL('../../../gamedata/ultima5/', import.meta.url);
const have = existsSync(new URL('TILES.16', U5));
const u5 = (name: string): Uint8Array => new Uint8Array(readFileSync(new URL(name, U5)));
const graphic = (file: string): Uint8Array => new Uint8Array(readFileSync(new URL(`../../public/graphics/${file}`, import.meta.url)));

describe.skipIf(!have)("the bake, from the developer's Ultima V", () => {
  const manifest = JSON.parse(new TextDecoder().decode(graphic('standard-tiles.json'))) as Manifest;
  const tiles16 = have ? lzwDecompress(u5('TILES.16')) : new Uint8Array();

  it('bakes the tiles sheet as it is committed', () => {
    const again = decodePng(bakeTiles(tiles16, shippedTiles(manifest)));
    const committed = decodePng(graphic('u4-u5-tiles.png'));
    expect([again.width, again.height]).toEqual([committed.width, committed.height]);
    expect(Buffer.from(again.data).equals(Buffer.from(committed.data))).toBe(true);
  });

  it("unpacks to TILES.16's own bytes for each shipped tile, nought for the rest", () => {
    const sheet = decodePng(graphic('u4-u5-tiles.png'));
    const baked = bakedTiles(sheet.data, sheet.width);
    const ship = new Set(shippedTiles(manifest));
    for (let t = 0; t < 512; t++) {
      const want = ship.has(t) ? tiles16.subarray(t * 128, t * 128 + 128) : new Uint8Array(128);
      expect(Buffer.from(baked.subarray(t * 128, t * 128 + 128)).equals(Buffer.from(want)), `tile 0x${t.toString(16)}`).toBe(true);
    }
  });

  it('draws each Ultima V row from the shipped tiles alone as from the whole of TILES.16', () => {
    const png = decodePng(graphic('standard-tiles.png'));
    const sheet = decodePng(graphic('u4-u5-tiles.png'));
    const r = remasteredArt(
      new Uint32Array(png.data.buffer.slice(0)),
      png.width,
      manifest,
      bakedTiles(sheet.data, sheet.width),
      u4Files().get('SHAPES.EGA'),
      null,
    );
    const whole = new StandardArt(new Uint32Array(png.data.buffer.slice(0)), png.width, manifest);
    whole.useOriginals(tiles16.slice());
    for (const row of ART_MAP) {
      if (row.source.kind !== 'u5' && row.source.kind !== 'sheet') continue;
      for (const ground of [undefined, 0x05, 0x44, 0x02]) {
        const [a, b] = [r.art.square(row.source.tile, ground), whole.square(row.source.tile, ground)];
        expect(a && b && Buffer.from(a.buffer).equals(Buffer.from(b.buffer)), `0x${row.u4.toString(16)} on ${ground}`).toBe(true);
      }
    }
  });

  const NAMES = ['DATA.OVL', 'DNG1.16', 'DNG2.16', 'DNG3.16', 'ITEMS.16', ...[0, 1, 2, 3, 4, 5, 6, 7].map((n) => `MON${n}.16`)];
  const files = have ? new GameFiles(NAMES.map((n) => [n, u5(n)] as [string, Uint8Array])) : null;
  const ovl = have ? new DataOvl(u5('DATA.OVL')) : null;
  const expanded = (name: string): Uint8Array => loadResource(files!, ovl!, name);

  it('bakes the corridor sheet and its tables as they are committed', () => {
    const again = decodePng(bakeCorridor(expanded));
    const committed = decodePng(graphic('u4-u5-dungeon.png'));
    expect(Buffer.from(again.data).equals(Buffer.from(committed.data))).toBe(true);
    expect(bakeTables(ovl!)).toEqual(JSON.parse(new TextDecoder().decode(graphic('u4-u5-dungeon.json'))));
    expect(bakeTables(ovl!).bytes).toEqual([...ovl!.bytes(TABLES_FROM, TABLES_TO - TABLES_FROM)]);
  });

  it("rebuilds each shipped piece as Ultima V's own file shows it, pixel for pixel, clear where it is clear", () => {
    const sheet = decodePng(graphic('u4-u5-dungeon.png'));
    const rebuilt = corridorFiles(sheet.data, sheet.width);
    const shown = (res: Uint8Array, i: number): number[] => {
      const v = picture(res, i)!;
      const out: number[] = [];
      for (let y = 0; y < v.height; y++)
        for (let x = 0; x < v.width; x++) {
          const clear = v.mask && (v.mask.bits[y * v.mask.stride + (x >> 3)] & (0x80 >> (x & 7))) !== 0;
          out.push(clear ? -1 : (v.pixels[y * v.stride + (x >> 1)] >> (x & 1 ? 0 : 4)) & 15);
        }
      return out;
    };
    for (const p of PIECES)
      if (corridorPiece(p.file, p.i)) expect(shown(rebuilt[p.file], p.i), `${p.file} ${p.i}`).toEqual(shown(expanded(`${p.file}.16`), p.i));
  });
});
