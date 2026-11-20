import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { APPLE_GREEN, APPLE_WHITE } from '../../src/ui/skins.ts';
import { CELL } from '../../src/ui/standardArt.ts';
import { appleCell, AppleEffects, appleMade, AppleTiles, APPLE_ALWAYS } from '../../src/u4/ui/apple2Look.ts';
import {
  ALTAR,
  APPLE2_MONO_FILE,
  APPLE2_TILES_FILE,
  BLACK,
  BLUE,
  CAMPFIRE,
  FIELDS,
  FLAGS,
  GREEN,
  ORANGE,
  VIOLET,
  WHITE,
} from '../../src/u4/ui/apple2Map.ts';
import { u4Tiles } from '../../src/u4/ui/tiles.ts';
import { decodePng } from '../../tools/png.ts';
import { u4Files } from './helpers.ts';

/**
 * The Apple II's art (apple2Look.ts): its shipped sheets drawn a tile to a square in colour or on a monochrome monitor,
 * and moved as SUBS.s moved the Apple's own tiles - the water and lava a line down, the fields new dots each tick, the
 * campfire flickering under the altar's bits, the flags flapping.
 */

const GRAPHICS = new URL('../../public/graphics/', import.meta.url);
const graphic = (file: string): Uint8Array => new Uint8Array(readFileSync(new URL(file, GRAPHICS)));
const sheet = (file: string) => decodePng(graphic(file));
const tiles = (): AppleTiles => AppleTiles.from(sheet(APPLE2_TILES_FILE).data, sheet(APPLE2_MONO_FILE).data, 448);
const rgb = (v: number): number => ((v & 0xff) << 16) | (v & 0xff00) | ((v >> 16) & 0xff);
const colours = (cell: Uint32Array): Set<number> => new Set([...cell].filter((v) => v >>> 24).map(rgb));
/** Tile `t`'s fourteen by sixteen colours as kept (0xRRGGBB). */
const pixels = (a: AppleTiles, t: number): number[] => [...a.colour.subarray(t * 224, t * 224 + 224)];
const bits = (a: AppleTiles, t: number): number[] => [...a.bits.subarray(t * 224, t * 224 + 224)];

afterEach(() => vi.unstubAllGlobals());

/** The browser as fetchSheet uses it, serving public/graphics but `missing`. */
function browser(missing: readonly string[] = []): void {
  vi.stubGlobal('fetch', (url: string) => {
    const name = String(url).split('/graphics/')[1] ?? '';
    if (!name || missing.includes(name)) return Promise.resolve({ ok: false, status: 404 });
    return Promise.resolve({ ok: true, status: 200, blob: () => Promise.resolve(new Blob([Uint8Array.from(graphic(name))])) });
  });
  vi.stubGlobal('createImageBitmap', async (blob: Blob) => {
    const png = decodePng(new Uint8Array(await blob.arrayBuffer()));
    return { width: png.width, height: png.height, png };
  });
  vi.stubGlobal(
    'OffscreenCanvas',
    class {
      getContext(): unknown {
        let drawn: { data: Uint8Array } | null = null;
        return {
          drawImage: (b: { png: { data: Uint8Array } }) => void (drawn = b.png),
          getImageData: () => ({ data: new Uint8ClampedArray(drawn!.data.buffer, drawn!.data.byteOffset, drawn!.data.length) }),
        };
      }
    },
  );
}

const src = () => ({ files: u4Files(), screenTiles: u4Tiles(u4Files(), 1024), lettering: null });

describe('the Apple’s tiles, a square each', () => {
  it('draws Apple Color in the Apple’s colours, the //e in green and the //c in white, each tile whole on black', () => {
    const a = tiles();
    const six = new Set([BLACK, WHITE, BLUE, ORANGE, GREEN, VIOLET]);
    for (const c of colours(appleCell(a, 0x1f, null))) expect(six.has(c), c.toString(16)).toBe(true);
    expect(colours(appleCell(a, 0x1f, APPLE_GREEN))).toEqual(new Set([BLACK, APPLE_GREEN]));
    expect(colours(appleCell(a, 0x1f, APPLE_WHITE))).toEqual(new Set([BLACK, APPLE_WHITE]));
    expect(appleCell(a, 0x1f, null)).toHaveLength(CELL * CELL);
    expect(appleCell(a, 0x1f, null)[0] >>> 24).toBe(0xff); // the tile's black corner, opaque
  });

  it('leaves a figure’s black ground clear (the same tile, from 0x100), its own black inside kept', () => {
    const a = tiles();
    const figure = appleCell(a, 0x11f, null);
    expect(figure[0]).toBe(0); // the corner, clear
    expect([...figure].filter((v) => v >>> 24).length).toBeGreaterThan(0);
    // Every opaque pixel the figure keeps is the tile's own.
    const tile = appleCell(a, 0x1f, null);
    figure.forEach((v, i) => v >>> 24 && expect(v).toBe(tile[i]));
  });
});

describe('the Apple’s tiles moving, as SUBS.s moved them', () => {
  it('rolls the water and lava a line down each tick, round in sixteen', () => {
    const a = tiles();
    const fx = new AppleEffects(a);
    const was = pixels(a, 0x00);
    fx.tick();
    expect(pixels(a, 0x00).slice(14, 224)).toEqual(was.slice(0, 210));
    expect(pixels(a, 0x00).slice(0, 14)).toEqual(was.slice(210));
    for (let i = 1; i < 16; i++) fx.tick();
    expect(pixels(a, 0x00)).toEqual(was);
  });

  it('dots each field anew each tick in its kind’s colour alone: poison green, energy blue, fire orange, sleep violet', () => {
    const a = tiles();
    const fx = new AppleEffects(a);
    const kinds = [GREEN, BLUE, ORANGE, VIOLET];
    FIELDS.forEach((t, k) => {
      const dots = new Set(pixels(a, t));
      dots.delete(BLACK);
      expect([...dots], t.toString(16)).toEqual([kinds[k]]);
    });
    const before = FIELDS.map((t) => pixels(a, t));
    fx.tick();
    FIELDS.forEach((t, k) => expect(pixels(a, t), t.toString(16)).not.toEqual(before[k]));
    // Each kind's dots on its own columns: poison and fire the tile's even ones, energy and sleep its odd.
    FIELDS.forEach((t, k) => bits(a, t).forEach((b, i) => b && expect((i % 14) % 2, `${t} ${i}`).toBe(k === 1 || k === 3 ? 1 : 0)));
  });

  it('flickers the campfire only where the altar has bits, on the fields’ columns', () => {
    const a = tiles();
    const altar = bits(a, ALTAR);
    const fx = new AppleEffects(a);
    const was = bits(a, CAMPFIRE);
    const changed = new Set<number>();
    for (let i = 0; i < 8; i++) {
      fx.tick();
      bits(a, CAMPFIRE).forEach((b, k) => b !== was[k] && changed.add(k));
    }
    expect(changed.size).toBeGreaterThan(0);
    for (const k of changed) {
      expect(altar[k], `pixel ${k}`).toBe(1);
      expect((k % 14) % 2, `pixel ${k}`).toBe(0);
    }
  });

  it('flaps each flag: its two rows, in its halves alone, swapped or not at random', () => {
    const a = tiles();
    const fx = new AppleEffects(a);
    for (const f of FLAGS) {
      const was = bits(a, f.tile);
      const seen = new Set<string>();
      for (let i = 0; i < 24; i++) {
        fx.tick();
        const now = bits(a, f.tile);
        seen.add(now.join(''));
        for (let y = 0; y < 16; y++)
          for (let x = 0; x < 14; x++) {
            const half = x < 7 ? 0 : 1;
            const k = y * 14 + x;
            if (!f.halves.includes(half) || !f.rows.includes(y)) expect(now[k], `${f.tile} ${x},${y}`).toBe(was[k]);
          }
      }
      expect(seen.size, f.tile.toString(16)).toBe(2); // swapped and back
    }
  });

  it('throws the art’s own dice: the same seed the same dots, nothing of Math.random', () => {
    const spy = vi.spyOn(Math, 'random');
    const [a, b] = [tiles(), tiles()];
    const [fa, fb] = [new AppleEffects(a, 7), new AppleEffects(b, 7)];
    fa.tick();
    fb.tick();
    expect(pixels(a, 0x44)).toEqual(pixels(b, 0x44));
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});

describe('the Apple’s looks made from the shipped sheets', () => {
  it('makes each from the two sheets, drawn anew as they move, the campfire and flags each tick', async () => {
    browser();
    const made = await appleMade(null)(src());
    expect(made.art.squares).toBe(true);
    expect(made.effects).toBeInstanceOf(AppleEffects);
    expect(APPLE_ALWAYS).toEqual(expect.arrayContaining([CAMPFIRE, CAMPFIRE + 0x100, ...FLAGS.map((f) => f.tile)]));
    const fire = made.art.square(CAMPFIRE)!.slice();
    let differs = false;
    for (let i = 0; i < 8 && !differs; i++) {
      made.effects!.tick();
      made.art.tick();
      differs = made.art.square(CAMPFIRE)!.some((v, k) => v !== fire[k]);
    }
    expect(differs).toBe(true);
    const green = await appleMade(APPLE_GREEN)(src());
    expect(colours(green.art.square(0x1f)!)).toEqual(new Set([BLACK, APPLE_GREEN]));
  });

  it('fails to make a look whose sheet is not to be had', async () => {
    browser([APPLE2_MONO_FILE]);
    await expect(appleMade(null)(src())).rejects.toThrow();
  });
});
