import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  APPLE2_MONO_FILE,
  APPLE2_TILES_FILE,
  APPLE2_TITLE_FILE,
  BLACK,
  BLUE,
  GREEN,
  ORANGE,
  VIOLET,
  WHITE,
} from '../../src/u4/ui/apple2Map.ts';
import { decodePng } from '../../tools/png.ts';
import {
  appleTileBytes,
  colourSheet,
  DEFAULT_DISKS,
  diskSides,
  dos33Binary,
  dos33Catalog,
  hiresAt,
  monoSheet,
  titleSheet,
} from '../../tools/art/u4apple2.ts';

/**
 * The Apple II's sheets (tools/art/u4apple2.ts, plan 10b): the DOS 3.3 reader and the tiles' decoders against the
 * developer's own disk images (gamedata/other/apple2, the 4am crack's four sides) - skipped without them - and the
 * sheets as shipped, which every copy has.
 */

const GRAPHICS = new URL('../../public/graphics/', import.meta.url);
const shipped = (file: string) => decodePng(new Uint8Array(readFileSync(new URL(file, GRAPHICS))));
const rgb = (img: { data: Uint8Array }, i: number): number => (img.data[i * 4] << 16) | (img.data[i * 4 + 1] << 8) | img.data[i * 4 + 2];
const have = existsSync(DEFAULT_DISKS);

describe.skipIf(!have)('the tool, from the developer’s Apple II disks', () => {
  const sides = () => diskSides(DEFAULT_DISKS);
  const shp = () => [dos33Binary(sides().get('A')!, 'SHP0')!, dos33Binary(sides().get('A')!, 'SHP1')!] as const;

  it('reads the four sides and their catalogues, the tiles’ halves on the Program side and the dungeon’s on the Underworld', () => {
    expect([...sides().keys()].sort()).toEqual(['A', 'B', 'C', 'D']);
    const a = dos33Catalog(sides().get('A')!);
    const shp0 = a.find((f) => f.name === 'SHP0')!;
    expect(shp0.type & 0x7f).toBe(0x04); // binary (locked)
    expect([shp0.data[0] | (shp0.data[1] << 8), shp0.data[2] | (shp0.data[3] << 8)]).toEqual([0xd000, 4096]);
    expect(shp().map((b) => b.length)).toEqual([4096, 4096]);
    expect(dos33Binary(sides().get('D')!, 'DNGD')!.length).toBe(3360);
    expect(dos33Binary(sides().get('A')!, 'NOPE')).toBeNull();
  });

  it('reads a tile’s rows, its left byte from SHP0 and its right from SHP1', () => {
    const [s0, s1] = shp();
    const rows = appleTileBytes(s0, s1, 0x1f);
    expect(rows).toHaveLength(16);
    expect(rows[5]).toEqual([s0[5 * 256 + 0x1f], s1[5 * 256 + 0x1f]]);
  });

  it('writes the sheets as shipped: re-run, the same pixels', () => {
    const [s0, s1] = shp();
    const [colour, mono] = [colourSheet(s0, s1), monoSheet(s0, s1)];
    expect([colour.width, colour.height, mono.width, mono.height]).toEqual([448, 128, 448, 128]);
    expect(Buffer.from(shipped(APPLE2_TILES_FILE).data).equals(Buffer.from(colour.data))).toBe(true);
    expect(Buffer.from(shipped(APPLE2_MONO_FILE).data).equals(Buffer.from(mono.data))).toBe(true);
  });
});

describe.skipIf(!have)('the title’s sheet, from the developer’s Apple II disks', () => {
  const a = () => diskSides(DEFAULT_DISKS).get('A')!;

  it('finds the title’s two hi-res pages on the Program side: BGND (its picture) and ANIM (the creatures’ frames)', () => {
    expect(dos33Binary(a(), 'BGND')!.length).toBe(0x1ffc);
    expect(dos33Binary(a(), 'ANIM')!.length).toBe(0x2000);
  });

  it('lays a page’s rows as the Apple’s hi-res screen has them', () => {
    expect([hiresAt(0), hiresAt(1), hiresAt(8), hiresAt(64), hiresAt(191)]).toEqual([0, 0x400, 0x80, 0x28, 0x1c00 + 0x380 + 0x50]);
  });

  it('writes the sheet as shipped: each pixel black, or lit white (its byte’s palette 0) or yellow (palette 1)', () => {
    const [bgnd, anim] = [dos33Binary(a(), 'BGND')!, dos33Binary(a(), 'ANIM')!];
    const img = titleSheet(bgnd, anim);
    expect([img.width, img.height]).toEqual([280, 384]);
    expect(Buffer.from(shipped(APPLE2_TITLE_FILE).data).equals(Buffer.from(img.data))).toBe(true);
    // A byte of each page, pixel by pixel.
    for (const [page, bytes] of [
      [0, bgnd],
      [1, anim],
    ] as const)
      for (const [y, b] of [
        [40, 20],
        [100, 5],
        [20, 2],
      ]) {
        const v = bytes[hiresAt(y) + b] ?? 0;
        for (let k = 0; k < 7; k++)
          expect(rgb(img, (page * 192 + y) * 280 + b * 7 + k), `${page} ${y} ${b} ${k}`).toBe(
            ((v >> k) & 1) === 0 ? BLACK : v & 0x80 ? 0xffff00 : WHITE,
          );
      }
  });
});

describe('the Apple II’s sheets as shipped', () => {
  const colour = shipped(APPLE2_TILES_FILE);
  const mono = shipped(APPLE2_MONO_FILE);
  const at = (img: typeof colour, t: number, x: number, y: number): number => rgb(img, ((t >> 5) * 16 + y) * 448 + (t & 31) * 14 + x);

  it('are 256 tiles of fourteen by sixteen, opaque, in the Apple’s six colours and in black and white', () => {
    for (const img of [colour, mono]) {
      expect([img.width, img.height]).toEqual([448, 128]);
      for (let i = 3; i < img.data.length; i += 4) if (img.data[i] !== 0xff) expect(i).toBe(-1);
    }
    const six = new Set([BLACK, WHITE, BLUE, ORANGE, GREEN, VIOLET]);
    const two = new Set([BLACK, WHITE]);
    for (let i = 0; i < 448 * 128; i++) {
      if (!six.has(rgb(colour, i))) expect(rgb(colour, i).toString(16)).toBe('one of six');
      if (!two.has(rgb(mono, i))) expect(rgb(mono, i).toString(16)).toBe('black or white');
    }
  });

  it('have the title’s two pages, 280 by 384, opaque, each pixel black, white or yellow', () => {
    const title = shipped(APPLE2_TITLE_FILE);
    expect([title.width, title.height]).toEqual([280, 384]);
    const three = new Set([BLACK, WHITE, 0xffff00]);
    for (let i = 0; i < 280 * 384; i++) {
      if (title.data[i * 4 + 3] !== 0xff) expect(i).toBe(-1);
      if (!three.has(rgb(title, i))) expect(rgb(title, i).toString(16)).toBe('black, white or yellow');
    }
  });

  it('agree: a pixel lit on the monochrome sheet is lit (not black) in colour, but where the colour rule fills a gap', () => {
    for (let i = 0; i < 448 * 128; i++) if (rgb(mono, i) === WHITE) expect(rgb(colour, i)).not.toBe(BLACK);
  });

  it('draw the tiles as the Apple did: known pixels', () => {
    expect([at(colour, 0x00, 3, 0), at(colour, 0x00, 0, 0)]).toEqual([BLUE, BLACK]); // deep water: a blue wave
    expect(at(colour, 0x04, 4, 0)).toBe(GREEN); // grass: a green blade
    expect([at(mono, 0x1f, 5, 1), at(colour, 0x1f, 5, 1), at(colour, 0x1f, 12, 4)]).toEqual([WHITE, WHITE, GREEN]); // the avatar: head, ankh
    expect(at(colour, 0x3c, 3, 4)).toBe(WHITE); // the chest's lid
    // The altar a solid block (the campfire's flames are drawn under it, SUBS.s animate_fields), the campfire's hearth empty there.
    expect(at(colour, 0x4a, 5, 9)).toBe(GREEN);
    expect(at(mono, 0x4b, 5, 9)).toBe(BLACK);
  });
});
