import { describe, expect, it } from 'vitest';
import { readCgaPicture, readLookPicture, readPicture } from '../../src/u4/data/pictures.ts';
import { readTitleExe } from '../../src/u4/data/titleExe.ts';
import { chosenCard, greyCard, pagePicture, placeCard, storyArt } from '../../src/u4/ui/storyPicture.ts';
import { u4Files } from './helpers.ts';

/**
 * The CGA look's pictures are the player's own .PIC files (the retro looks' report, §2; the owner's, 2026-12-15: each
 * look in its machine's own pictures): TITLE.EXE's LZW-packed copies of CGA memory (a BSAVE header, then the even rows
 * and the odd), and AVATAR.EXE's PC Paint files (run-length blocks, bottom row first). Each is 320 by 200 in CGA
 * palette 1's four colours, given as the EGA colours that are those four (black, cyan 3, magenta 5, light grey 7),
 * so the screen draws them as it draws every picture.
 */

const files = u4Files();
const CGA = new Set([0, 3, 5, 7]);
const lit = (p: { pixels: Uint8Array }): number[] => [...p.pixels].map((c) => (c ? 1 : 0));

describe("the CGA's own pictures", () => {
  it.each(['TREE', 'GYPSY', 'ABACUS', 'TITLE', 'ANIMATE', 'START', 'RUNE_0', 'KEY7', 'HONESTY', 'STONCRCL'])(
    '%s.PIC: 320 by 200, in the four colours only',
    (name) => {
      const p = readCgaPicture(files, name);
      expect([p.width, p.height, p.pixels.length]).toEqual([320, 200, 64000]);
      expect(new Set(p.pixels).size).toBeGreaterThan(1);
      for (const c of new Set(p.pixels)) expect(CGA.has(c), `${name}: colour ${c}`).toBe(true);
    },
  );

  it('is its own picture where the CGA drew one apart: the story’s scenes and the title', () => {
    for (const name of ['TREE', 'GYPSY', 'ABACUS', 'TITLE', 'START'])
      expect(readCgaPicture(files, name).pixels, name).not.toEqual(readPicture(files, name, 'ega').pixels);
  });

  it('lies as the EGA picture does: a rune and the key lit where the EGA’s are, row for row (not upside down)', () => {
    for (const name of ['RUNE_0', 'KEY7']) expect(lit(readCgaPicture(files, name)), name).toEqual(lit(readPicture(files, name, 'ega')));
  });

  it('is the CGA look’s; every other look keeps the EGA’s', () => {
    expect(readLookPicture(files, 'TREE', 'pc-cga').pixels).toEqual(readCgaPicture(files, 'TREE').pixels);
    for (const look of ['pc-ega', 'apple2', 'c64', 'modern-pc'] as const)
      expect(readLookPicture(files, 'TREE', look).pixels, look).toEqual(readPicture(files, 'TREE', 'ega').pixels);
    expect(storyArt(files, 'pc-cga')('GYPSY').pixels).toEqual(readCgaPicture(files, 'GYPSY').pixels);
  });
});

describe("the gypsy's table in the CGA look", () => {
  const t = readTitleExe(files.get('TITLE.EXE'));
  const art = storyArt(files, 'pc-cga');

  it('clears to its own table (cyan) as the reading ends, the chosen card laid on it', () => {
    const out = chosenCard(pagePicture(art, 23), art, t.cardFiles, 0);
    expect(out.pixels[20 * 320 + 9]).toBe(3);
    expect(out.pixels[140 * 320 + 300]).toBe(3);
  });

  it('greys a card in the greys CGA had: black and light grey', () => {
    const on = pagePicture(art, 23);
    placeCard(on, art, t.cardFiles, 0, 0);
    const grey = greyCard(on, 0, 'pc-cga');
    const seen = new Set<number>();
    for (let y = 12; y < 136; y++) for (let x = 8; x < 104; x++) seen.add(grey.pixels[y * 320 + x]);
    for (const c of seen) expect([0, 7, 3], `colour ${c}`).toContain(c); // (3: the table's margin, not the card's)
    expect(seen.has(7)).toBe(true);
  });
});
