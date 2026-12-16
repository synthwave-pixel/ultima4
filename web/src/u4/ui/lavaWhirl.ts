/**
 * lavaWhirl.ts
 *
 * The Abyss's open mouth as drawn (the owner's, 2026-12-14: u4/game/abyssMouth.ts): the look's own whirlpool, its colours
 * turned to lava's - each pixel's brightness along a ramp from deep red through orange to yellow - and its heart black,
 * fading out from the middle. For any look: the square's pixels as the look drew them (Framebuffer.recolourSquare).
 *
 * A period look's lava is in its machine's own few colours (lavaRamp, the owner's, 2026-12-15): the whirlpool's
 * brightness picks one of them, dark to bright, and its heart is black at once - no smooth ramp or fade, which no
 * period machine could show. Remastered and Upgrade VGA (whose palette could) keep the smooth ramp.
 */

import type { Tiles } from '../../game/settings.ts';
import { APPLE_GREEN, APPLE_WHITE } from '../../ui/skins.ts';

/** A monitor's tint at half, as its frame's dark line is drawn (skins.ts monoSkin). */
const half = (t: number): number => (((t >> 17) & 0x7f) << 16) | (((t >> 9) & 0x7f) << 8) | ((t >> 1) & 0x7f);

/** Each period machine's lava, dark to bright (0xRRGGBB): its reds, oranges and yellows, or what stands for them. */
const RAMPS: Partial<Record<Tiles, readonly number[]>> = {
  'pc-ega': [0xaa0000, 0xaa5500, 0xff5555, 0xffff55], // red, brown, light red, yellow
  'pc-cga': [0xaa00aa, 0xaaaaaa], // palette 1's magenta, then its light grey
  apple2: [0xff6a3c, 0xffffff], // hi-res orange, white where it burns brightest
  apple2e: [half(APPLE_GREEN), APPLE_GREEN], // the monitor's two levels, as its frame
  apple2c: [half(APPLE_WHITE), APPLE_WHITE],
  c64: [0x68372b, 0x6f4f25, 0x9a6759, 0xb8c76f], // red, orange, light red, yellow
};

/** Look `tiles`'s lava colours, dark to bright; undefined for a look drawn with the smooth ramp. */
export function lavaRamp(tiles: Tiles): readonly number[] | undefined {
  return RAMPS[tiles];
}

/** The whirlpool's pixels as lava in `ramp`'s colours (lavaPixel's arguments), its heart black. */
export function rampPixel(ramp: readonly number[]): (v: number, dx: number, dy: number) => number {
  const rgba = ramp.map((c) => (0xff000000 | ((c & 0xff) << 16) | (c & 0xff00) | ((c >> 16) & 0xff)) >>> 0);
  return (v, dx, dy) => {
    if (Math.hypot(dx, dy) < 0.28) return 0xff000000;
    const k = Math.max(v & 0xff, (v >>> 8) & 0xff, (v >>> 16) & 0xff) / 255;
    return rgba[Math.min(rgba.length - 1, Math.floor(k * rgba.length))];
  };
}

/** Pixel `v` (RGBA in memory order) at (dx, dy) from the square's middle, each -1 to 1, as the mouth draws it. */
export function lavaPixel(v: number, dx: number, dy: number): number {
  const k = Math.max(v & 0xff, (v >>> 8) & 0xff, (v >>> 16) & 0xff) / 255;
  const red = Math.min(1, 0.3 + 1.1 * k);
  const green = Math.min(1, 1.15 * k * k);
  const blue = Math.min(1, 0.35 * k * k * k);
  // The heart: black to a fifth of the way out, lit again by a third.
  const d = Math.hypot(dx, dy);
  const lit = d < 0.2 ? 0 : d < 0.36 ? (d - 0.2) / 0.16 : 1;
  const c = (f: number): number => Math.round(255 * f * lit);
  return (0xff000000 | (c(blue) << 16) | (c(green) << 8) | c(red)) >>> 0;
}
