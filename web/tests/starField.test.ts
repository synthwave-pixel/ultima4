import { describe, expect, it } from 'vitest';
import { makeStars, starAt } from '../src/ui/starField.ts';

/** The starfield behind the Codex's vision (ui/starField.ts): our own, made by code, drifting slowly. */

describe('the starfield', () => {
  it('makes the same stars from the same seed, mostly faint, white, blue-white and a few red', () => {
    const a = makeStars(300, 7);
    expect(makeStars(300, 7)).toEqual(a);
    expect(makeStars(300, 8)).not.toEqual(a);
    expect(a.filter((s) => s.bright < 0.2).length).toBeGreaterThan(200);
    expect(a.some((s) => s.rgb >> 16 > (s.rgb & 0xff) + 0x40)).toBe(true); // a red one
    expect(a.some((s) => (s.rgb & 0xff) > s.rgb >> 16)).toBe(true); // a blue-white one
  });

  it('drifts slowly: a star moves a little in a second and stays on a full-screen canvas mostly', () => {
    const s = makeStars(300, 7);
    const moved = s.map((x) => [starAt(x, 0, 1000, 600), starAt(x, 1, 1000, 600)]).filter(([a, b]) => a && b) as {
      x: number;
      y: number;
    }[][];
    expect(moved.length).toBeGreaterThan(150);
    moved.forEach(([a, b]) => expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(15));
    expect(moved.some(([a, b]) => a.x !== b.x || a.y !== b.y)).toBe(true);
  });
});
