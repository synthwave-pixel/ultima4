import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { glyphPixel, readFont } from '../../src/data/font.ts';
import { U4TileEffects } from '../../src/u4/ui/animate.ts';
import { bakedFonts, SYMBOL_CODES, u4Fonts } from '../../src/u4/ui/fonts.ts';
import { u4Tiles } from '../../src/u4/ui/tiles.ts';
import { readCharset } from '../../src/u4/data/shapes.ts';
import { u4Files } from './helpers.ts';

const IBM_CH = new URL('../../../gamedata/ultima5/IBM.CH', import.meta.url);
const RUNES_CH = new URL('../../../gamedata/ultima5/RUNES.CH', import.meta.url);

describe("Ultima IV's tiles for the screen", () => {
  it('packs SHAPES.EGA as the screen takes tiles, and again from 256 for the engine’s figures', () => {
    const tiles = u4Tiles(u4Files());
    expect(tiles.length).toBe(512 * 128);
    expect(tiles.subarray(0, 0x8000)).toEqual(u4Files().get('SHAPES.EGA'));
    expect(tiles.subarray(0x8000)).toEqual(u4Files().get('SHAPES.EGA'));
  });
  it('animates the water and the force fields, and keeps the figures’ copy in step', () => {
    const tiles = u4Tiles(u4Files());
    const before = tiles.slice();
    const fx = new U4TileEffects(tiles);
    fx.tick();
    for (const t of [0, 1, 2, 0x44, 0x4c])
      expect(tiles.subarray(t * 128, t * 128 + 128), `tile ${t}`).not.toEqual(before.subarray(t * 128, t * 128 + 128));
    expect(tiles.subarray(4 * 128, 5 * 128)).toEqual(before.subarray(4 * 128, 5 * 128)); // grass stays
    expect(tiles.subarray(0x8000)).toEqual(tiles.subarray(0, 0x8000));
    // A flow is a scroll: 32 ticks of 16 rows bring a tile back.
    for (let i = 1; i < 16; i++) fx.tick();
    expect(tiles.subarray(0, 128)).toEqual(before.subarray(0, 128));
  });
});

describe("Ultima IV's lettering", () => {
  it.runIf(existsSync(IBM_CH))('bakes the frame’s symbols and the runes from Ultima V’s fonts', () => {
    const baked = bakedFonts(new Uint8Array(readFileSync(IBM_CH)), new Uint8Array(readFileSync(RUNES_CH)));
    const ibm = readFont(new Uint8Array(readFileSync(IBM_CH)));
    const [font, runes] = u4Fonts(u4Files(), baked);
    for (const c of SYMBOL_CODES)
      for (let y = 0; y < 8; y++) expect(font.rows[c * 8 + y], `symbol ${c.toString(16)}`).toBe(ibm.rows[c * 8 + y]);
    expect(runes.rows).toEqual(readFont(new Uint8Array(readFileSync(RUNES_CH))).rows);
  });
  it('draws its letters from CHARSET.EGA', () => {
    const [font] = u4Fonts(u4Files(), { symbols: {}, runes: new Array<number>(1024).fill(0) });
    const a = readCharset(u4Files(), 'ega')[0x41];
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) expect(glyphPixel(font, 0x41, x, y)).toBe(a.pixels[y * 8 + x] !== 0);
  });
});
