import { afterEach, describe, expect, it, vi } from 'vitest';
import { ART_MAP } from '../../src/u4/ui/artMap.ts';
import { LACKING_CREATURES, attachCorridor, fetchCorridor, loadCorridor } from '../../src/u4/ui/corridorArt.ts';
import { NEW_CREATURES, NEW_DUNGEON_FILE, NEW_TILES_FILE, creatureFrames, newCorridorFrom, newTilesFrom } from '../../src/u4/ui/newArt.ts';
import { loadRemastered, type U4Remastered } from '../../src/u4/ui/remastered.ts';
import { decodePng } from '../../tools/png.ts';
import { u4Files } from './helpers.ts';
import { graphic, testArt } from './remasteredHelpers.ts';

/**
 * The new art loaded as the app loads it (plan 8f review): fetch, createImageBitmap and OffscreenCanvas stood in for by
 * public/graphics read from disk and decoded - so the loaders' own wiring is what is tested: the new tiles drawn in
 * play, the corridor's new pieces taken, and either sheet missing leaving the rest made.
 */

afterEach(() => vi.unstubAllGlobals());

/** The browser as the loaders use it, serving public/graphics but `missing` (a 404). */
function browser(missing: readonly string[] = []): void {
  vi.stubGlobal('fetch', (url: string) => {
    const name = String(url).split('/graphics/')[1] ?? '';
    if (!name || missing.includes(name)) return Promise.resolve({ ok: false, status: 404 });
    const bytes = graphic(name);
    return Promise.resolve({
      ok: true,
      status: 200,
      blob: () => Promise.resolve(new Blob([Uint8Array.from(bytes)])),
      json: () => Promise.resolve(JSON.parse(new TextDecoder().decode(bytes)) as unknown),
    });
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

const shapes = (): Uint8Array => u4Files().get('SHAPES.EGA');
/**
 * A few of the rows the map calls new, its first, middle and last - drawn in cells of their own (a `new at` row, the
 * shallows, falls back to Ultima V's tile, not the player's own: shallows.test.ts).
 */
const newRows = ART_MAP.filter((r) => r.source.kind === 'new' && r.source.at === undefined).map((r) => r.u4);
const someNew = [newRows[0], newRows[newRows.length >> 1], newRows[newRows.length - 1]];
const cellBytes = (r: U4Remastered, t: number): Uint8Array => r.tiles.slice(r.tileOf[t] * 128, r.tileOf[t] * 128 + 128);
const sheet = decodePng(graphic(NEW_TILES_FILE));
const fresh = newTilesFrom(sheet.data, sheet.width);
const dungeon = decodePng(graphic(NEW_DUNGEON_FILE));
const pieces = newCorridorFrom(dungeon.data, dungeon.width);

describe('Remastered loaded in play, with the new tiles', () => {
  it('draws the new tiles: a new row from the new sheet, not the player’s own', async () => {
    browser();
    const r = (await loadRemastered(shapes(), null))!;
    expect(r).not.toBeNull();
    for (const t of someNew) expect(cellBytes(r, t), t.toString(16)).toEqual(fresh.tiles.slice(t * 128, t * 128 + 128));
  });

  it('still makes the art with the new sheet missing: each new row its stand-in', async () => {
    browser([NEW_TILES_FILE]);
    const r = (await loadRemastered(shapes(), null))!;
    expect(r).not.toBeNull();
    for (const t of someNew) expect(cellBytes(r, t), t.toString(16)).toEqual(shapes().slice(t * 128, t * 128 + 128));
  });
});

describe('the corridor loaded, with its new pieces', () => {
  it('fetches the new pieces with Ultima V’s sheet and tables', async () => {
    browser();
    const s = (await fetchCorridor())!;
    expect(s.fresh).toEqual(pieces);
  });

  it('keeps the corridor with the new pieces’ sheet missing: the source made, the new pieces none', async () => {
    browser([NEW_DUNGEON_FILE]);
    const s = await fetchCorridor();
    expect(s).not.toBeNull();
    expect(s!.fresh ?? null).toBeNull();
  });

  it('makes the lacking files from the new pieces, loaded or attached', async () => {
    browser();
    const orc = creatureFrames(pieces.creatures[NEW_CREATURES[4]]);
    const loaded = (await loadCorridor(testArt()))!;
    expect(loaded.lacking.get(LACKING_CREATURES[4])).toEqual(orc);
    const r: U4Remastered = { ...testArt() };
    await attachCorridor(r, fetchCorridor());
    expect(r.corridor!.lacking.get(LACKING_CREATURES[4])).toEqual(orc);
    expect(r.corridor!.lacking.get(0x4e)).toEqual(pieces.things.orb);
  });
});
