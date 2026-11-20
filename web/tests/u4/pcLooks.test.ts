import { describe, expect, it } from 'vitest';
import { GameFiles } from '../../src/data/files.ts';
import { CGA_PALETTE, readShapes, vgaPalette } from '../../src/u4/data/shapes.ts';
import { U4TileEffects } from '../../src/u4/ui/animate.ts';
import { cgaMade, hasUpgrade, indexedCell, tilePixels, vgaMade } from '../../src/u4/ui/pcLooks.ts';
import { u4Tiles } from '../../src/u4/ui/tiles.ts';
import { u4Files, upgradeFiles } from './helpers.ts';

/**
 * PC CGA's and the Upgrade's tiles as the screen draws them (pcLooks.ts): the player's SHAPES.CGA and the Upgrade's
 * SHAPES.VGA in their own colours, each tile whole on black, a figure's black ground clear, the water and the fields
 * flowing in step with the EGA's.
 */

/** GOG's copy with the Upgrade's files beside it, as the installer keeps them. */
const withUpgrade = (): GameFiles =>
  new GameFiles(
    [...u4Files().names(), ...upgradeFiles().names()].map((n) => [n, n.startsWith('UPGRADE/') ? upgradeFiles().get(n) : u4Files().get(n)]),
  );
/** RGBA in memory order as 0xRRGGBB. */
const rgb = (v: number): number => ((v & 0xff) << 16) | (v & 0xff00) | ((v >> 16) & 0xff);
const colours = (px: Uint32Array): Set<number> => new Set([...px].filter((v) => v >>> 24 === 255).map(rgb));
const sources = (files: GameFiles) => ({ files, screenTiles: u4Tiles(files, 1024), lettering: null });

describe('PC CGA and Upgrade VGA tiles', () => {
  it('lays the 256 tiles out a byte a pixel, 256 a tile', () => {
    const px = tilePixels(readShapes(u4Files(), 'cga'));
    expect(px.length).toBe(256 * 256);
    expect([...px.subarray(0x1f * 256, 0x20 * 256)]).toEqual([...readShapes(u4Files(), 'cga')[0x1f].pixels]);
  });

  it('draws PC CGA’s tiles in the CGA’s four, low intensity', () => {
    const { art } = cgaMade(sources(u4Files()));
    for (const t of [0x00, 0x04, 0x1f, 0x44, 0x90]) {
      const seen = colours(art.square(t)!);
      expect(
        [...seen].every((c) => CGA_PALETTE.includes(c)),
        t.toString(16),
      ).toBe(true);
    }
    expect(colours(art.square(0x04)!).size).toBeGreaterThan(1);
    expect(art.squares).toBe(true);
  });

  it('draws the Upgrade’s tiles in its own palette', () => {
    const files = withUpgrade();
    const pal = vgaPalette(files);
    const { art } = vgaMade(sources(files));
    const seen = colours(art.square(0x1f)!);
    expect([...seen].every((c) => pal.includes(c))).toBe(true);
    expect(seen.size).toBeGreaterThan(3);
  });

  it('leaves a figure’s black ground clear, the tile itself whole', () => {
    const px = tilePixels(readShapes(u4Files(), 'cga'));
    const tile = indexedCell(px, CGA_PALETTE, 0x1f);
    const figure = indexedCell(px, CGA_PALETTE, 0x11f);
    expect(tile.every((v) => v >>> 24 === 255)).toBe(true);
    expect(figure.some((v) => v >>> 24 === 0)).toBe(true);
    expect(figure.some((v) => v >>> 24 === 255 && rgb(v) !== 0)).toBe(true);
  });

  it('flows the water and the fields in step with the EGA’s, and round again in 16 ticks', () => {
    const src = sources(u4Files());
    const { art, effects } = cgaMade(src);
    const ega = new U4TileEffects(src.screenTiles);
    const first = [0x00, 0x44].map((t) => art.square(t)!.slice());
    const tick = (): void => {
      ega.tick();
      effects!.tick();
      art.tick();
    };
    tick();
    [0x00, 0x44].forEach((t, i) => expect(art.square(t), t.toString(16)).not.toEqual(first[i]));
    for (let i = 1; i < 16; i++) tick();
    [0x00, 0x44].forEach((t, i) => expect(art.square(t), t.toString(16)).toEqual(first[i]));
  });

  it('knows the Upgrade where its tiles and palette are installed, and not in GOG’s top level or Steam’s', () => {
    expect(hasUpgrade(u4Files())).toBe(false);
    expect(hasUpgrade(withUpgrade())).toBe(true);
    const shapesOnly = new GameFiles([['UPGRADE/SHAPES.VGA', new Uint8Array(0x10000)]]);
    expect(hasUpgrade(shapesOnly)).toBe(false);
    // Damaged (the installer keeps them unmeasured): not offered, so a saved Upgrade VGA never reads a short palette.
    const short = (name: string, size: number) =>
      new GameFiles([
        ['UPGRADE/SHAPES.VGA', new Uint8Array(name === 'SHAPES' ? size : 0x10000)],
        ['UPGRADE/U4VGA.PAL', new Uint8Array(name === 'PAL' ? size : 768)],
      ]);
    expect(hasUpgrade(short('none', 0))).toBe(true);
    expect(hasUpgrade(short('PAL', 767))).toBe(false);
    expect(hasUpgrade(short('SHAPES', 0x8000))).toBe(false);
  });
});
