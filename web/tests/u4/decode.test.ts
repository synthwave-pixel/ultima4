import { describe, expect, it } from 'vitest';
import { lzwInflate } from '../../src/u4/data/lzw.ts';
import { unRle } from '../../src/u4/data/rle.ts';
import { u4Files, upgradeFiles } from './helpers.ts';

/** The pictures TITLE.EXE draws, packed with its LZW; AVATAR.EXE's are RLE. */
const LZW_PICTURES = [
  'TITLE',
  'ANIMATE',
  'TREE',
  'PORTAL',
  'OUTSIDE',
  'INSIDE',
  'WAGON',
  'GYPSY',
  'ABACUS',
  'HONCOM',
  'VALJUS',
  'SACHONOR',
  'SPIRHUM',
];

describe('LZW (TITLE.EXE)', () => {
  it('inflates SHAPES.EGZ to SHAPES.EGA, byte for byte', () => {
    expect(lzwInflate(u4Files().get('SHAPES.EGZ'))).toEqual(u4Files().get('SHAPES.EGA'));
  });
  it('inflates every LZW picture to 32000 bytes', () => {
    for (const n of LZW_PICTURES) expect(lzwInflate(u4Files().get(`${n}.EGA`)).length, n).toBe(32000);
  });
});

describe('RLE (AVATAR.EXE)', () => {
  it('unpacks the RLE pictures: 4bpp in the game, 8bpp in the Upgrade', () => {
    expect(unRle(u4Files().get('START.EGA'), 32000).length).toBe(32000);
    expect(unRle(upgradeFiles().get('UPGRADE/START.EGA'), 64000).length).toBe(64000);
  });
  it('expands a run, a literal 2 as a run of one, and refuses short input', () => {
    // 02 03 07 is three 7s; 02 01 02 is a literal 2.
    expect([...unRle(Uint8Array.of(1, 2, 3, 7, 2, 1, 2, 9), 6)]).toEqual([1, 7, 7, 7, 2, 9]);
    expect(() => unRle(Uint8Array.of(2, 9, 7), 10)).toThrow(/RLE/);
  });
});
