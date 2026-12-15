import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { appearanceLines } from '../../src/game/menu.ts';
import { DEFAULTS, scanlinesOn, useAlwaysScanlines, type Options, type Tiles } from '../../src/game/settings.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { FakePlatform } from '../helpers.ts';
import { u4Files } from './helpers.ts';

const APPLE: Tiles[] = ['apple2', 'apple2e', 'apple2c'];
const data = loadU4Data(u4Files());

beforeEach(() => useAlwaysScanlines(APPLE));
afterEach(() => useAlwaysScanlines([]));

/** The Apple looks look right only with scanlines (the owner's, 2026-12-15): always on under them. */
describe('the Apple looks always have scanlines', () => {
  it('an Apple look draws scanlines with both settings off', () => {
    for (const tiles of APPLE)
      for (const tileSet of ['standard', 'original'] as const) {
        const o: Options = { ...DEFAULTS, tiles, tileSet, scanlines: false, pcScanlines: false };
        expect(scanlinesOn(o), `${tiles} ${tileSet}`).toBe(true);
      }
  });

  it("another look follows the player's own", () => {
    expect(scanlinesOn({ ...DEFAULTS, tiles: 'c64', tileSet: 'original', pcScanlines: false })).toBe(false);
    expect(scanlinesOn({ ...DEFAULTS, tiles: 'c64', tileSet: 'original', pcScanlines: true })).toBe(true);
    expect(scanlinesOn({ ...DEFAULTS, tiles: 'modern-pc', tileSet: 'standard', scanlines: false })).toBe(false);
  });

  it('the line shows On and does nothing under an Apple look, the stored values untouched', () => {
    const g = new U4Game(data, new FakePlatform());
    g.options = { ...DEFAULTS, tiles: 'apple2e', tileSet: 'original', scanlines: false, pcScanlines: false };
    const line = appearanceLines(g).find((l) => l.label.startsWith('Scanlines'))!;
    expect(line.label).toBe('Scanlines: On');
    expect(line.note).toBe('The Apple looks always have scanlines.');
    void line.act?.();
    expect(g.options).toMatchObject({ scanlines: false, pcScanlines: false });
  });
});
