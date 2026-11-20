import { GameFiles } from '../../src/data/files.ts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useStore } from '../../src/game/keyStore.ts';
import { memoryStore } from './magicHelpers.ts';
import { picture } from '../../src/data/images.ts';
import { TONED } from '../../src/ui/originals.ts';
import { CELL } from '../../src/ui/standardArt.ts';
import { PC_LINES } from '../../src/u4/game/dungeonView.ts';
import { pieceAt } from '../../src/ui/skins.ts';
import { leaveDungeon } from '../../src/u4/game/dungeon.ts';
import { enter } from '../../src/u4/game/town.ts';
import {
  corridorFiles,
  CORRIDOR_FILES,
  fetchCorridor,
  lackingFile,
  lackingIndex,
  loadCorridor,
  THING_BOXES,
  type CorridorSource,
  type CorridorTables,
} from '../../src/u4/ui/corridorArt.ts';
import { loadRemasteredWhole, U4Looks } from '../../src/u4/ui/looks.ts';
import type { U4Remastered } from '../../src/u4/ui/remastered.ts';
import { DECEIT, inDungeon } from './dungeonHelpers.ts';
import { decodePng } from '../../tools/png.ts';
import { graphic, testArt, testCorridor } from './remasteredHelpers.ts';
import { LACKING_CREATURES, loadNewCorridor, makeCorridor } from '../../src/u4/ui/corridorArt.ts';
import { NEW_CREATURES, NEW_DUNGEON_FILE, creatureFrames, newCorridorFrom } from '../../src/u4/ui/newArt.ts';

let interimMade: U4Remastered | undefined;
/** The corridor as 8e made it, without the new art's sheet: the Remastered tiles scaled (the fallback). */
const interim = (): U4Remastered => {
  if (!interimMade) {
    const r = testArt();
    const sheet = decodePng(graphic('u4-u5-dungeon.png'));
    const tables = JSON.parse(new TextDecoder().decode(graphic('u4-u5-dungeon.json'))) as CorridorTables;
    interimMade = { ...r, corridor: makeCorridor(r, sheet.data, sheet.width, tables) };
  }
  return interimMade;
};

/**
 * The corridor's art for Remastered (u4/ui/corridorArt.ts): Ultima V's pieces rebuilt, its tables, and the pieces it
 * has none of - the orb, the altar and seven creatures - made from Remastered's own squares, scaled into C_AC23's boxes.
 */

beforeEach(memoryStore);
afterEach(() => {
  vi.unstubAllGlobals();
  useStore();
});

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
const px = (lack: Map<number, Uint8Array>, [tile, d]: [number, number], x: number, y: number): number => {
  const v = picture(lack.get(lackingFile(tile))!, lackingIndex(tile, d))!;
  if (v.mask && v.mask.bits[y * v.mask.stride + (x >> 3)] & (0x80 >> (x & 7))) return -1;
  const b = v.pixels[y * v.stride + (x >> 1)];
  return x & 1 ? b & 15 : b >> 4;
};

describe('the pieces Ultima V’s corridor has not', () => {
  it('has C_AC23’s boxes by depth', () => {
    expect(THING_BOXES).toEqual(PC_LINES.things.map(({ w, h }) => ({ w, h })));
  });
  it('numbers the orb, the altar and the seven creatures’ frames by depth', () => {
    expect([lackingFile(0x4e), lackingIndex(0x4e, 0)]).toEqual([0x4e, 0]);
    expect([lackingFile(0x4a), lackingIndex(0x4a, 3)]).toEqual([0x4a, 3]);
    expect([lackingFile(0xc1), lackingIndex(0xc1, 1)]).toEqual([0xc0, 3]);
    expect([lackingFile(0xcb), lackingIndex(0xcb, 3)]).toEqual([0xc8, 3 * 3 + 2]);
    expect(lackingFile(0x90)).toBe(-1);
    expect(lackingIndex(0x90, 1)).toBe(-1); // the rat is MON0's
    expect(lackingIndex(0xc0, 0)).toBe(-1); // no creature in the party's own cell
    expect(lackingIndex(0x4e, 4)).toBe(-1);
  });
  it('makes the orb and the altar at C_AC23’s box, from the Remastered square scaled, clear where it is, in the toned colours', () => {
    const r = interim();
    const lack = r.corridor!.lacking;
    for (const t of [0x4e, 0x4a])
      for (const d of [0, 1, 2, 3]) {
        const v = picture(lack.get(lackingFile(t))!, lackingIndex(t, d))!;
        expect([v.width, v.height], `${t.toString(16)} at ${d}`).toEqual([THING_BOXES[d].w, THING_BOXES[d].h]);
      }
    // The orb at depth 1 (32 by 32): each pixel the art's square's at the same place, scaled.
    const square = r.art.figure(r.tileOf[0x4e]);
    const i: [number, number] = [0x4e, 1];
    let opaque = 0;
    for (let y = 0; y < 32; y++)
      for (let x = 0; x < 32; x++) {
        const s = square[Math.floor(((y + 0.5) * CELL) / 32) * CELL + Math.floor(((x + 0.5) * CELL) / 32)];
        const want = s >>> 24 < 128 ? -1 : nearestToned(rgb(s));
        expect(px(lack, i, x, y), `(${x}, ${y})`).toBe(want);
        if (want >= 0) opaque++;
      }
    expect(opaque).toBeGreaterThan(20);
    expect(px(lack, i, 0, 0)).toBe(-1);
  });
  it('makes a creature at Ultima V’s creature’s size, its figure fitted standing on the foot, in the toned colours', () => {
    const r = interim();
    const lack = r.corridor!.lacking;
    for (const t of [0xc0, 0xbf, 0xa4, 0xc8])
      for (const d of [1, 2, 3]) {
        const v = picture(lack.get(lackingFile(t))!, lackingIndex(t, d))!;
        const half = pieceAt(`MON0`, d - 1)!;
        expect([v.width, v.height], `${t.toString(16)} at ${d}`).toEqual([half.w * 2, half.h]);
      }
    // Its four frames together reach the foot and fill the box one way, as tall or as wide.
    for (const d of [1, 2]) {
      const v = picture(lack.get(0xc0)!, lackingIndex(0xc0, d))!;
      let [x0, y0, x1, y1] = [Infinity, Infinity, -1, -1];
      for (let f = 0; f < 4; f++)
        for (let y = 0; y < v.height; y++)
          for (let x = 0; x < v.width; x++)
            if (px(lack, [0xc0 + f, d], x, y) >= 0) [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
      expect(y1, `the foot at ${d}`).toBe(v.height - 1);
      expect(y1 - y0 + 1 === v.height || x1 - x0 + 1 >= v.width - 1, `fitted at ${d}`).toBe(true);
    }
    // Its pixels the toned colours of the art's square (each one of them).
    const toned = new Set(Array.from(r.art.figure(r.tileOf[0xc0]), (v) => (v >>> 24 < 128 ? -1 : nearestToned(rgb(v)))));
    const v = picture(lack.get(0xc0)!, lackingIndex(0xc0, 1))!;
    for (let y = 0; y < v.height; y++)
      for (let x = 0; x < v.width; x++) if (px(lack, [0xc0, 1], x, y) >= 0) expect(toned).toContain(px(lack, [0xc0, 1], x, y));
    // Its frames differ; the phantom, a stand-in (the player's own tile), is drawn.
    const frame = (t: number): number[] =>
      Array.from({ length: v.width * v.height }, (_, k) => px(lack, [t, 1], k % v.width, Math.floor(k / v.width)));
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
    expect([...c.lacking.keys()]).toEqual([0x4e, 0x4a, 0xa4, 0xac, 0xb4, 0xbc, 0xc0, 0xc4, 0xc8]);
    expect(picture(c.lacking.get(0xc8)!, 11)).not.toBeNull();
    expect(picture(c.lacking.get(0xc8)!, 12)).toBeNull();
  });
  it('is none where its sheet cannot be had', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new Error('offline')));
    expect(await loadCorridor(testArt())).toBeNull();
    expect(await fetchCorridor()).toBeNull();
  });
  it('takes the lacking pieces from the new art where it is had (plan 8f), piece for piece', () => {
    const lack = testCorridor().corridor!.lacking;
    const fresh = decodePng(graphic(NEW_DUNGEON_FILE));
    const made = newCorridorFrom(fresh.data, fresh.width);
    expect(lack.get(0x4e)).toEqual(made.things.orb);
    expect(lack.get(0x4a)).toEqual(made.things.altar);
    NEW_CREATURES.forEach((k, i) => expect(lack.get(LACKING_CREATURES[i]), k).toEqual(creatureFrames(made.creatures[k])));
    // The same files and pictures, at the same sizes, as the scaled tiles they replace.
    const old = interim().corridor!.lacking;
    for (const [t, file] of old)
      for (let i = 0; picture(file, i); i++) {
        const [a, b] = [picture(file, i)!, picture(lack.get(t)!, i)!];
        expect([b.width, b.height], `0x${t.toString(16)} ${i}`).toEqual([a.width, a.height]);
      }
  });
  it('has no new pieces where their sheet cannot be had: the scaled tiles then (plan 8f)', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new Error('offline')));
    expect(await loadNewCorridor()).toBeNull();
  });
});

describe('the corridor loaded beside Remastered’s art (looks.ts loadRemasteredWhole)', () => {
  const sheet = decodePng(graphic('u4-u5-dungeon.png'));
  const source: CorridorSource = {
    rgba: sheet.data,
    width: sheet.width,
    tables: JSON.parse(new TextDecoder().decode(graphic('u4-u5-dungeon.json'))) as CorridorTables,
  };
  const art = (): Promise<U4Remastered> => Promise.resolve({ ...testArt() });
  const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
  it('gives the art without waiting for the corridor, and the corridor when its sheet comes', async () => {
    let give: (s: CorridorSource | null) => void = () => {};
    const r = await loadRemasteredWhole(new Uint8Array(), null, art, () => new Promise((res) => (give = res)));
    expect(r!.corridor ?? null).toBeNull(); // the line view meanwhile
    give(source);
    await tick();
    expect(r!.corridor!.lacking).toBeInstanceOf(Map);
  });
  it('keeps the art where the corridor is not to be had, and tries again at the next dungeon entered', async () => {
    const tries: string[] = [];
    let next: CorridorSource | null = null;
    const r = (await loadRemasteredWhole(new Uint8Array(), null, art, async () => (tries.push('fetch'), next)))!;
    await tick();
    expect([r.corridor, tries]).toEqual([null, ['fetch']]);
    next = source;
    const it = inDungeon(DECEIT);
    it.g.remastered = r;
    leaveDungeon(it.g, () => {});
    enter(it.g, () => {}); // into Deceit again
    await tick();
    expect(tries).toEqual(['fetch', 'fetch']);
    expect(r.corridor).not.toBeNull();
    // Had, it is not fetched again.
    leaveDungeon(it.g, () => {});
    enter(it.g, () => {});
    await tick();
    expect(tries.length).toBe(2);
  });
  it('is U4Looks’ own loader', () => {
    const looks = new U4Looks(new Uint8Array(), new GameFiles(), Promise.resolve(null), () => {});
    expect((looks as unknown as { load: unknown }).load).toBe(loadRemasteredWhole);
  });
});
