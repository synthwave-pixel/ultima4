/**
 * Test helpers for the C64 look (plan 10c): the browser as its loader uses it (fetch, createImageBitmap and
 * OffscreenCanvas, serving public/graphics from disk), as tests/u4/newArtLoad.test.ts stands them in.
 */

import { vi } from 'vitest';
import { decodePng } from '../../tools/png.ts';
import { graphic } from './remasteredHelpers.ts';

/** The browser serving public/graphics, but `missing` (a 404). Undo with vi.unstubAllGlobals(). */
export function browser(missing: readonly string[] = []): void {
  vi.stubGlobal('fetch', (url: string) => {
    const name = String(url).split('/graphics/')[1] ?? '';
    if (!name || missing.includes(name)) return Promise.resolve({ ok: false, status: 404 });
    const bytes = graphic(name);
    return Promise.resolve({ ok: true, status: 200, blob: () => Promise.resolve(new Blob([Uint8Array.from(bytes)])) });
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

/** The shipped C64 sheet, decoded: RGBA and its width. */
export function c64SheetPng(): { data: Uint8Array; width: number } {
  return decodePng(graphic('c64-u4-tiles.png'));
}
