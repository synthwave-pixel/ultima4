import { afterEach, describe, expect, it, vi } from 'vitest';
import { picture } from '../../src/data/images.ts';
import { TONED } from '../../src/ui/originals.ts';
import { CELL } from '../../src/ui/standardArt.ts';
import { PC_LINES } from '../../src/u4/game/dungeonView.ts';
import { corridorFiles, CORRIDOR_FILES, lackingIndex, loadCorridor, loadNewCorridor, THING_BOXES } from '../../src/u4/ui/corridorArt.ts';
import { decodePng } from '../../tools/png.ts';
import { graphic, testArt, testCorridor } from './remasteredHelpers.ts';

/**
 * The corridor's art for Remastered (u4/ui/corridorArt.ts): Ultima V's pieces rebuilt, its tables, and the pieces it
 * has none of - the orb, the altar and seven creatures - made from Remastered's own squares, scaled into C_AC23's boxes.
 */

afterEach(() => vi.unstubAllGlobals());

const rgb = (abgr: number): [number, number, number] => [abgr & 0xff, (abgr >> 8) & 0xff, (abgr >> 16) & 0xff];
const nearestToned = ([r, g, b]: [number, number, number]): number => {
  let best = 0;
  let least = Infinity;
  TONED.forEach((c, i) => {
    const d = ((c >> 16) - r) ** 2 + (((c >> 8) & 0xff) - g) ** 2 + ((c & 0xff) - b) ** 2;
    if (d < least) [best, least] = [i, d];
  });
  return best;
};
/** Picture pixel (x, y): its EGA index, or -1 where it is clear. */
const px = (res: Uint8Array, i: number, x: number, y: number): number => {
  const v = picture(res, i)!;
  if (v.mask && v.mask.bits[y * v.mask.stride + (x >> 3)] & (0x80 >> (x & 7))) return -1;
  const b = v.pixels[y * v.stride + (x >> 1)];
  return x & 1 ? b & 15 : b >> 4;
};

describe('the pieces Ultima V’s corridor has not', () => {
  it('has C_AC23’s boxes by depth', () => {
    expect(THING_BOXES).toEqual(PC_LINES.things.map(({ w, h }) => ({ w, h })));
  });
  it('numbers the orb, the altar and the seven creatures’ frames by depth', () => {
    expect(lackingIndex(0x4e, 0)).toBe(0);
    expect(lackingIndex(0x4a, 3)).toBe(7);
    expect(lackingIndex(0xc1, 1)).toBe(8 + (4 * 4 + 1) * 3);
    expect(lackingIndex(0xcb, 3)).toBe(8 + (6 * 4 + 3) * 3 + 2);
    expect(lackingIndex(0x90, 1)).toBe(-1); // the rat is MON0's
    expect(lackingIndex(0xc0, 0)).toBe(-1); // no creature in the party's own cell
    expect(lackingIndex(0x4e, 4)).toBe(-1);
  });
  it('makes each at its depth’s box, from the Remastered square scaled, clear where it is, in the toned colours', () => {
    const r = testCorridor();
    const lack = r.corridor!.lacking;
    for (const [t, depths] of [
      [0x4e, [0, 1, 2, 3]],
      [0x4a, [0, 1, 2, 3]],
      [0xc0, [1, 2, 3]],
      [0xbf, [1, 2, 3]],
    ] as const)
      for (const d of depths) {
        const v = picture(lack, lackingIndex(t, d))!;
        expect([v.width, v.height], `${t.toString(16)} at ${d}`).toEqual([THING_BOXES[d].w, THING_BOXES[d].h]);
      }
    // The orc at depth 1 (32 by 32): each pixel the art's square's at the same place, scaled.
    const square = r.art.figure(r.tileOf[0xc0]);
    const i = lackingIndex(0xc0, 1);
    let opaque = 0;
    for (let y = 0; y < 32; y++)
      for (let x = 0; x < 32; x++) {
        const s = square[Math.floor(((y + 0.5) * CELL) / 32) * CELL + Math.floor(((x + 0.5) * CELL) / 32)];
        const want = s >>> 24 < 128 ? -1 : nearestToned(rgb(s));
        expect(px(lack, i, x, y), `(${x}, ${y})`).toBe(want);
        if (want >= 0) opaque++;
      }
    expect(opaque).toBeGreaterThan(50);
    expect(px(lack, i, 0, 0)).toBe(-1);
    // Its frames differ; the phantom, a stand-in (the player's own tile), is drawn.
    const frame = (t: number): number[] => Array.from({ length: 1024 }, (_, k) => px(lack, lackingIndex(t, 1), k % 32, k >> 5));
    expect(frame(0xc0)).not.toEqual(frame(0xc1));
    expect(frame(0xbc).some((c) => c >= 0)).toBe(true);
  });
});

describe('the corridor made', () => {
  it('holds the rebuilt files, the tables and the lacking pieces', () => {
    const c = testCorridor().corridor!;
    const sheet = decodePng(graphic('u4-u5-dungeon.png'));
    const files = corridorFiles(sheet.data, sheet.width);
    for (const f of CORRIDOR_FILES) expect(c.files[f]).toEqual(files[f]);
    expect([...c.tables.bytes(0x2e8a, 6)]).toEqual([0xc, 8, 0x18, 8, 0xc, 0xc]);
    expect(picture(c.lacking, 91)).not.toBeNull();
    expect(picture(c.lacking, 92)).toBeNull();
  });
  it('is none where its sheet cannot be had', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new Error('offline')));
    expect(await loadCorridor(testArt())).toBeNull();
  });
  it('has no new pieces where their sheet cannot be had: the lacking pieces then (plan 8f)', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new Error('offline')));
    expect(await loadNewCorridor()).toBeNull();
    expect(testCorridor().corridor!.fresh).not.toBeNull();
  });
});
