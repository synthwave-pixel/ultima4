import { describe, expect, it } from 'vitest';
import { GameFiles } from '../../src/data/files.ts';
import { applyPatches, V101 } from '../../src/u4/data/patches.ts';
import { steamFiles, u4Files } from './helpers.ts';

const SIX = ['COVE.TLK', 'YEW.TLK', 'MINOC.TLK', 'SKARA.TLK', 'LCB.TLK', 'SERPENT.ULT'];
const copy = (files: GameFiles): GameFiles => new GameFiles(files.names().map((n) => [n, files.get(n)]));

describe("v1.01's fixes", () => {
  it("bring Steam's v1.00 files to GOG's v1.01, byte for byte", () => {
    const steam = copy(steamFiles());
    expect(applyPatches(steam).sort()).toEqual([...SIX].sort());
    for (const name of SIX) expect(steam.get(name), name).toEqual(u4Files().get(name));
  });
  it("leave Steam's own files untouched, patching copies", () => {
    const before = steamFiles().get('YEW.TLK').slice();
    applyPatches(copy(steamFiles()));
    expect(steamFiles().get('YEW.TLK')).toEqual(before);
  });
  it("change nothing in GOG's v1.01", () => {
    const gog = copy(u4Files());
    expect(applyPatches(gog)).toEqual([]);
    for (const name of SIX) expect(gog.get(name)).toEqual(u4Files().get(name));
  });
  it('refuse a byte that is neither version', () => {
    const odd = copy(steamFiles());
    const p = V101.find((x) => x.file === 'COVE.TLK')!;
    const tlk = odd.get('COVE.TLK').slice();
    tlk[p.offset] = 0xee;
    odd.set('COVE.TLK', tlk);
    expect(() => applyPatches(odd)).toThrow(/neither v1.00 nor v1.01/);
  });
  it('say what each fixes', () => {
    expect(V101.length).toBe(7);
    expect(V101.every((p) => p.why.length > 10)).toBe(true);
  });
});
