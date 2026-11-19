import { describe, expect, it } from 'vitest';
import { GameFiles } from '../../src/data/files.ts';
import { applyPatches, fixText, TEXT_FIXES, V101 } from '../../src/u4/data/patches.ts';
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
  it('leave a file that is neither version as it is, and patch the rest', () => {
    const odd = copy(steamFiles());
    const p = V101.find((x) => x.file === 'YEW.TLK')!;
    const tlk = odd.get('YEW.TLK').slice();
    tlk[p.offset] = 0xee; // a mod's own keyword there
    odd.set('YEW.TLK', tlk);
    const patched = applyPatches(odd);
    expect(patched).not.toContain('YEW.TLK');
    expect(patched.length).toBe(5);
    expect(odd.get('YEW.TLK')).toEqual(tlk);
    expect(odd.get('COVE.TLK')).toEqual(u4Files().get('COVE.TLK'));
  });
  it('say what each fixes', () => {
    expect(V101.length).toBe(7);
    expect(V101.every((p) => p.why.length > 10)).toBe(true);
  });
});

describe('the text fixes (the spec’s small text fixes, fixing-1985.md)', () => {
  it('fix a string only where it reads as 1985’s', () => {
    expect(fixText('TITLE.EXE', 0x02, 'thou may Honesty claim obedience')).toBe('thou may Honestly claim obedience');
    expect(fixText('TITLE.EXE', 0x02, 'a mod’s own words')).toBe('a mod’s own words');
    expect(fixText('TITLE.EXE', 0x03, 'thou may Honesty claim obedience')).toBe('thou may Honesty claim obedience');
    expect(fixText('AVATAR.EXE', 0x02, 'thou may Honesty claim obedience')).toBe('thou may Honesty claim obedience');
  });
  it('say what each fixes', () => {
    expect(TEXT_FIXES.length).toBeGreaterThan(0);
    expect(TEXT_FIXES.every((f) => f.why.length > 10)).toBe(true);
  });
});
