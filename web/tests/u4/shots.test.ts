import { describe, expect, it } from 'vitest';
import { heading, shotAt, shotOf } from '../../src/u4/game/shots.ts';

/** Enhanced's shots by weapon (shots.ts; the owner's, 2026-12-07): which weapon flies what, and each square's frame. */
describe("the party's shots by weapon", () => {
  it('flies a stone from the sling, an arrow from the bows, a dagger, the magic axe, fire from oil - and the rest the tile', () => {
    const by = Object.fromEntries(Array.from({ length: 16 }, (_, w) => [w, shotOf(w)]));
    expect(by).toEqual({
      0: null,
      1: null,
      2: 'dagger',
      3: 'stone',
      4: null,
      5: null,
      6: null,
      7: 'arrow',
      8: 'arrow',
      9: 'fire',
      10: null,
      11: 'axe',
      12: null,
      13: 'arrow',
      14: null,
      15: null,
    });
  });

  it('points the nearest of eight ways, north first and clockwise (the field’s y grows south)', () => {
    expect(
      [
        [0, -1],
        [1, -1],
        [1, 0],
        [1, 1],
        [0, 1],
        [-1, 1],
        [-1, 0],
        [-1, -1],
      ].map(([x, y]) => heading(x, y)),
    ).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect([heading(3, 1), heading(2, 1), heading(1, -3), heading(0, 0)]).toEqual([2, 3, 0, 0]);
  });

  it('turns a dagger and an axe a quarter a square from where it was thrown, flickers fire, points an arrow from the bow', () => {
    const from = [2, 5] as const;
    expect([3, 4, 5, 6, 7].map((x) => shotAt('dagger', from, x, 5).frame)).toEqual([1, 2, 3, 0, 1]);
    expect([3, 4, 5].map((x) => shotAt('axe', from, x, 3).frame)).toEqual([2, 2, 3]);
    expect([3, 4, 5].map((x) => shotAt('fire', from, x, 5).frame)).toEqual([1, 0, 1]);
    expect(shotAt('arrow', from, 5, 2)).toEqual({ kind: 'arrow', frame: 1 });
    expect(shotAt('stone', from, 9, 9)).toEqual({ kind: 'stone', frame: 0 });
    expect(shotAt('evil', from, 9, 9)).toEqual({ kind: 'evil', frame: 0 });
  });
});
