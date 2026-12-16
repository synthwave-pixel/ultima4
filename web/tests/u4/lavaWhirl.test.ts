import { describe, expect, it } from 'vitest';
import type { Tiles } from '../../src/game/settings.ts';
import { APPLE_GREEN, APPLE_PALETTE, APPLE_WHITE, C64_PALETTE } from '../../src/ui/skins.ts';
import { CGA_PALETTE } from '../../src/u4/data/shapes.ts';
import { lavaRamp, rampPixel } from '../../src/u4/ui/lavaWhirl.ts';

/**
 * The Abyss's open mouth in a period look (the retro looks' report, 2026-12-15, §4; the owner's: "an appropriate
 * variation on the Abyss open mouth for the other looks"): its lava in the few colours the machine had, dark to bright,
 * and its heart black - not the smooth ramp Remastered draws, which no period machine could show.
 */

/** 0xRRGGBB as RGBA in memory order. */
const rgba = (c: number): number => (0xff000000 | ((c & 0xff) << 16) | (c & 0xff00) | ((c >> 16) & 0xff)) >>> 0;
const half = (t: number): number => (((t >> 17) & 0x7f) << 16) | (((t >> 9) & 0x7f) << 8) | ((t >> 1) & 0x7f);
const EGA16 = [0x000000, 0xaa0000, 0xaa5500, 0xff5555, 0xffff55];

const MACHINES: [Tiles, readonly number[]][] = [
  ['pc-ega', EGA16],
  ['pc-cga', CGA_PALETTE],
  ['apple2', APPLE_PALETTE],
  ['apple2e', [0, APPLE_GREEN, half(APPLE_GREEN)]],
  ['apple2c', [0, APPLE_WHITE, half(APPLE_WHITE)]],
  ['c64', C64_PALETTE],
];

describe("the Abyss's open mouth in a period look", () => {
  it.each(MACHINES)('%s: lava in its machine’s colours only, dark to bright, its heart black', (tiles, palette) => {
    const ramp = lavaRamp(tiles);
    expect(ramp, tiles).toBeDefined();
    const pixel = rampPixel(ramp!);
    const allowed = new Set(palette.map(rgba));
    const seen = new Set<number>();
    for (let v = 0; v < 256; v += 5)
      for (const [dx, dy] of [
        [0.9, 0],
        [0.5, 0.5],
        [0, -0.6],
        [0.3, 0.1],
      ])
        seen.add(pixel(rgba(v * 0x10101), dx, dy));
    for (const c of seen) expect(allowed.has(c), `${tiles}: 0x${c.toString(16)}`).toBe(true);
    expect(seen.size, `${tiles}: more than one colour of lava`).toBeGreaterThan(1);
    expect(pixel(rgba(0xffffff), 0, 0)).toBe(rgba(0)); // the heart
    expect(pixel(rgba(0xffffff), 0.9, 0)).toBe(rgba(ramp!.at(-1)!)); // the brightest of the whirlpool: the brightest lava
    expect(pixel(rgba(0), 0.9, 0)).toBe(rgba(ramp![0])); // its dark: the darkest
  });

  it('leaves Remastered and Upgrade VGA the smooth ramp (none of their own)', () => {
    expect(lavaRamp('modern-pc')).toBeUndefined();
    expect(lavaRamp('pc-vga')).toBeUndefined();
  });
});
