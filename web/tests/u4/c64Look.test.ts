import { afterEach, describe, expect, it } from 'vitest';
import { vi } from 'vitest';
import { C64_PALETTE } from '../../src/ui/skins.ts';
import { ONE_COLOUR, oneColour } from '../../src/u4/game/c64Lines.ts';
import { C64Effects, c64Made, c64Pixels, c64Skin, loadC64, VIEW_COLOUR } from '../../src/u4/ui/c64Look.ts';
import { u4Tiles } from '../../src/u4/ui/tiles.ts';
import { browser, c64SheetPng } from './c64Helpers.ts';
import { u4Files } from './helpers.ts';

/**
 * The C64's tiles as the look draws them (u4/ui/c64Look.ts; plan 10c): the shipped sheet back to the C64's colour
 * numbers, each tile whole on black, the one-colour tiles the line view draws its things from, and the tiles moving as
 * 1985's SUBS (Program side) moves them - the waters and lava flowing, the fields filled at random, the campfire
 * flickering under the altar's mask, the flags fluttering - on dice of the look's own.
 */

afterEach(() => vi.unstubAllGlobals());

const rgb = (v: number): number => ((v & 0xff) << 16) | (v & 0xff00) | ((v >> 16) & 0xff);
const colours = (px: Uint32Array): Set<number> => new Set([...px].filter((v) => v >>> 24 === 255).map(rgb));
const sources = () => ({ files: u4Files(), screenTiles: u4Tiles(u4Files(), 1024), lettering: null });
const pixels = (): Uint8Array => {
  const png = c64SheetPng();
  return c64Pixels(png.data, png.width);
};
const tile = (px: Uint8Array, t: number): number[] => [...px.subarray(t * 256, t * 256 + 256)];
const rows = (px: Uint8Array, t: number): number[][] => Array.from({ length: 16 }, (_, y) => tile(px, t).slice(y * 16, y * 16 + 16));

describe('the C64’s tiles', () => {
  it('come back from the shipped sheet as the C64’s colour numbers, a tile 256 of them', () => {
    const px = pixels();
    expect(px.length).toBe(256 * 256);
    expect(new Set(tile(px, 0x1f))).toEqual(new Set([0, 1])); // the Avatar white
    expect(new Set(tile(px, 0x00))).toEqual(new Set([0, 6])); // deep water blue
    expect(new Set(tile(px, 0x44))).toEqual(new Set([0, 5])); // the poison field green
  });

  it('are drawn whole on black, a figure’s ground clear', () => {
    const { art } = c64Made(sources(), pixels());
    expect(art.squares).toBe(true);
    expect(colours(art.square(0x1f)!)).toEqual(new Set([0, 0xffffff]));
    expect(art.square(0x1f)!.every((v) => v >>> 24 === 255)).toBe(true);
    expect(art.figure(0x11f).some((v) => v >>> 24 === 0)).toBe(true);
    expect(art.figure(0x1f).every((v) => v >>> 24 === 255)).toBe(true);
  });

  it('give the line view each tile in its one colour, light grey, from 0x200 - and say so once made', () => {
    oneColour.made = false;
    const { art } = c64Made(sources(), pixels());
    expect(oneColour.made).toBe(true);
    expect(ONE_COLOUR).toBe(0x200);
    expect(C64_PALETTE[VIEW_COLOUR]).toBe(0x959595);
    for (const t of [0x3c, 0x4e, 0x02, 0x4a, 0x90, 0xd3]) {
      const seen = colours(art.square(ONE_COLOUR + t)!);
      expect(seen, t.toString(16)).toEqual(new Set([0, 0x959595]));
    }
  });

  it('are made from the sheet fetched as the app fetches it, and fail where it cannot be had', async () => {
    browser();
    const { art, effects } = await loadC64(sources());
    expect(colours(art.square(0x1f)!)).toEqual(new Set([0, 0xffffff]));
    expect(effects).toBeInstanceOf(C64Effects);
    vi.unstubAllGlobals();
    browser(['c64-u4-tiles.png']);
    await expect(loadC64(sources())).rejects.toThrow();
  });
});

describe('the C64’s tiles moving, as 1985’s SUBS moves them', () => {
  it('flow the waters and the lava a row down a tick, round in 16 - and not the fields', () => {
    const px = pixels();
    const fx = new C64Effects(px);
    const was = [0x00, 0x01, 0x02, 0x4c].map((t) => rows(px, t));
    fx.tick();
    [0x00, 0x01, 0x02, 0x4c].forEach((t, i) => expect(rows(px, t), t.toString(16)).toEqual([was[i][15], ...was[i].slice(0, 15)]));
    for (let k = 1; k < 16; k++) fx.tick();
    [0x00, 0x01, 0x02, 0x4c].forEach((t, i) => expect(rows(px, t), t.toString(16)).toEqual(was[i]));
  });

  it('fill the four fields at random each tick, each in its own colour', () => {
    const px = pixels();
    const fx = new C64Effects(px);
    for (const [t, c] of [
      [0x44, 5],
      [0x45, 6],
      [0x46, 8],
      [0x47, 4],
    ]) {
      const was = tile(px, t);
      fx.tick();
      expect(tile(px, t), t.toString(16)).not.toEqual(was);
      expect(new Set(tile(px, t)), t.toString(16)).toEqual(new Set([0, c]));
    }
  });

  it('flicker the campfire only under the altar’s mask, in its own colour', () => {
    const px = pixels();
    const fx = new C64Effects(px);
    const mask = tile(px, 0x4a);
    const was = tile(px, 0x4b);
    let changed = false;
    for (let k = 0; k < 8; k++) {
      fx.tick();
      const now = tile(px, 0x4b);
      now.forEach((v, i) => {
        if (!mask[i]) expect(v, `pixel ${i}`).toBe(was[i]);
        else expect([0, 8]).toContain(v);
        if (v !== was[i]) changed = true;
      });
    }
    expect(changed).toBe(true);
  });

  it('flutter the flags: only their own two rows swapped, now and then', () => {
    const flags: [number, number, number, 'left' | 'right' | 'whole'][] = [
      [0x0a, 3, 4, 'left'],
      [0x0b, 1, 2, 'right'],
      [0x0e, 1, 2, 'left'],
      [0x10, 2, 3, 'whole'],
      [0x12, 2, 3, 'whole'],
    ];
    const px = pixels();
    const fx = new C64Effects(px);
    const was = flags.map(([t]) => rows(px, t));
    const moved = flags.map(() => false);
    for (let k = 0; k < 16; k++) {
      fx.tick();
      flags.forEach(([t, a, b, half], i) => {
        const now = rows(px, t);
        const [x0, x1] = half === 'left' ? [0, 8] : half === 'right' ? [8, 16] : [0, 16];
        now.forEach((row, y) =>
          row.forEach((v, x) => {
            if ((y !== a && y !== b) || x < x0 || x >= x1) expect(v, `${t.toString(16)} ${x},${y}`).toBe(was[i][y][x]);
          }),
        );
        const pair = [now[a].slice(x0, x1), now[b].slice(x0, x1)];
        const before = [was[i][a].slice(x0, x1), was[i][b].slice(x0, x1)];
        expect([before, [before[1], before[0]]]).toContainEqual(pair);
        if (JSON.stringify(pair) !== JSON.stringify(before)) moved[i] = true;
      });
    }
    expect(moved).toEqual(flags.map(() => true));
  });

  it('draw the art again as the tiles move (the campfire, which the EGA’s never moves, too)', () => {
    const src = sources();
    const px = pixels();
    const { art, effects } = c64Made(src, px);
    const fire = art.square(0x4b)!.slice();
    for (let k = 0; k < 4; k++) {
      effects!.tick();
      art.tick();
    }
    expect(art.square(0x4b)).not.toEqual(fire);
  });
});

describe('the C64’s colours', () => {
  it('are Ultima V’s C64 skin’s frame and sign, its ink the C64’s sixteen in their own order', () => {
    const skin = c64Skin();
    expect(skin.name).toBe('c64');
    expect(skin.frame).toEqual({ blue: 0x352879, white: 0xffffff });
    expect([...skin.ink].map(rgb)).toEqual([...C64_PALETTE]);
    expect(skin.piece('DNG1', 0)).toBeNull();
  });
});
