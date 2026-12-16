import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { decodeSheet } from '../../src/u4/data/png.ts';
import { fetchSheet, sixBits } from '../../src/u4/ui/remastered.ts';
import { decodePng } from '../../tools/png.ts';

/**
 * The sheets read from their own bytes, not from a canvas (the owner's report, 2026-12-15): a browser that guards
 * against fingerprinting (Brave's farbling) nudges what a canvas gives back, a black pixel a little lit - a dot in
 * every hidden square on the //e's and //c's monitors, whose tiles light any pixel not wholly black.
 */
const GRAPHICS = new URL('../../public/graphics/', import.meta.url);
const bytes = (file: string): Uint8Array => new Uint8Array(readFileSync(new URL(file, GRAPHICS)));
const SHEETS = [
  'apple2-u4-mono.png',
  'apple2-u4-tiles.png',
  'c64-u4-tiles.png',
  'u4-u5-tiles.png',
  'u4-new-tiles.png',
  'c64-u4-pictures.png',
  'apple2-u4-pictures.png',
];

afterEach(() => vi.unstubAllGlobals());

describe("a sheet's own bytes", () => {
  it.each(SHEETS)('decodes %s as the art tools read it', async (file) => {
    const want = decodePng(bytes(file));
    const got = await decodeSheet(bytes(file));
    expect(got.width).toBe(want.width);
    expect(Buffer.from(got.px).equals(Buffer.from(want.data))).toBe(true);
  });

  it('fetches a sheet in its stored colours with no canvas at all', async () => {
    vi.stubGlobal('fetch', async () => new Response(new Blob([bytes('apple2-u4-mono.png') as BlobPart])));
    vi.stubGlobal('createImageBitmap', () => {
      throw new Error('a canvas read back');
    });
    const got = await fetchSheet('apple2-u4-mono.png', true);
    expect(got.width).toBe(448);
    expect(Buffer.from(got.px).equals(Buffer.from(decodePng(bytes('apple2-u4-mono.png')).data))).toBe(true);
  });

  it("filters a canvas's noise out where the bytes cannot be read (the owner's six bits): black black, the EGA's levels kept", () => {
    const px = Uint8ClampedArray.from([1, 2, 0, 255, 0x55, 0xaa, 0xff, 7, 254, 0x56, 0xa9, 200]);
    sixBits(px);
    expect([...px]).toEqual([0, 0, 0, 255, 0x55, 0xaa, 0xff, 7, 255, 0x55, 0xaa, 200]);
  });
});
