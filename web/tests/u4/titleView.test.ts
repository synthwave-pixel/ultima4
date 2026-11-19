import { describe, expect, it } from 'vitest';
import { readTitleExe } from '../../src/u4/data/titleExe.ts';
import { TitleView, VIEW_COLUMNS } from '../../src/u4/game/titleView.ts';
import { readShapes } from '../../src/u4/data/shapes.ts';
import { viewPicture } from '../../src/u4/ui/titlePicture.ts';
import { u4Files } from './helpers.ts';

const t = readTitleExe(u4Files().get('TITLE.EXE'));

/** A seeded byte, 0-255 (u_rand_b). */
function bytes(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return (s >>> 16) & 0xff;
  };
}

/** The view's squares after each of `n` ticks. */
function run(n: number, seed = 1): Uint8Array[] {
  const v = new TitleView(t);
  const rand = bytes(seed);
  const out: Uint8Array[] = [];
  for (let i = 0; i < n; i++) {
    v.tick(rand);
    out.push(v.squares.slice());
  }
  return out;
}

describe('the title’s view of Britannia (C_041A, C_034D)', () => {
  const ticks = run(1403);
  const at = (tick: number, x: number, y: number): number => ticks[tick - 1][y * VIEW_COLUMNS + x];

  it('shows D_3683 at its first frame', () => {
    expect([...ticks[0]]).toEqual(t.view);
  });

  it('opens the moongate at the castle’s gate: phases 0x40-0x43 at column 17, row 2, on ticks 10-13', () => {
    expect([10, 11, 12, 13].map((n) => at(n, 17, 2))).toEqual([0x40, 0x41, 0x42, 0x43]);
    expect(at(9, 17, 2)).toBe(t.view[2 * VIEW_COLUMNS + 17]);
  });

  it('shows a walker in one of its two frames', () => {
    let seen = 0;
    for (const sq of ticks.slice(0, 701))
      for (const v of sq)
        if ((v & 0xfe) === 0x24) seen++;
        else expect(v === 0x26 || v === 0x27).toBe(false);
    expect(seen).toBeGreaterThan(10);
  });

  it('comes round after 701 ticks', () => {
    expect([...ticks[701]]).toEqual(t.view);
    expect([...ticks[1402]]).toEqual(t.view);
    expect([...ticks[710]]).toEqual([...ticks[9]]); // the gate's first phase again
  });

  it('flows a row a tick', () => {
    const v = new TitleView(t);
    const rand = bytes(3);
    for (let i = 0; i < 5; i++) v.tick(rand);
    expect(v.flow).toBe(5);
    v.animate(rand);
    expect(v.flow).toBe(6);
  });
});

describe('the view drawn (Gra_0)', () => {
  const tiles = readShapes(u4Files(), 'ega');
  const px = (p: { width: number; pixels: Uint8Array }, x: number, y: number): number => p.pixels[y * p.width + x];

  it('draws the squares in SHAPES.EGA’s tiles', () => {
    const pic = viewPicture(t.view, tiles, 0);
    expect([pic.width, pic.height]).toEqual([304, 80]);
    const tile = tiles[t.view[22]]; // square (3, 1)
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) expect(px(pic, 48 + x, 16 + y)).toBe(px(tile, x, y));
  });

  it('runs the water down a row a flow, and leaves the land still', () => {
    const deep = tiles[0];
    const pic = viewPicture(new Uint8Array(19 * 5), tiles, 1); // deep water, 0x00, everywhere
    for (let x = 0; x < 16; x++) {
      expect(px(pic, x, 0)).toBe(px(deep, x, 15));
      expect(px(pic, x, 1)).toBe(px(deep, x, 0));
    }
    const still = viewPicture(new Uint8Array(19 * 5).fill(0x04), tiles, 5);
    for (let x = 0; x < 16; x++) expect(px(still, x, 0)).toBe(px(tiles[4], x, 0));
  });
});
