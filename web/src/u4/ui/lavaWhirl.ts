/**
 * lavaWhirl.ts
 *
 * The Abyss's open mouth as drawn (the owner's, 2026-12-14: u4/game/abyssMouth.ts): the look's own whirlpool, its colours
 * turned to lava's - each pixel's brightness along a ramp from deep red through orange to yellow - and its heart black,
 * fading out from the middle. For any look: the square's pixels as the look drew them (Framebuffer.recolourSquare).
 */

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
