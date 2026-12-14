import { describe, expect, it } from 'vitest';
import { readPicture } from '../../src/u4/data/pictures.ts';
import {
  burnTimes,
  keyArms,
  CYCLE,
  flashFor,
  glowFor,
  interiorOf,
  STARS_VIEW,
  TEXT_PANEL,
  tears,
  TEAR,
  viewMask,
} from '../../src/u4/game/codexStars.ts';
import { data } from './magicHelpers.ts';

/**
 * The Codex's vision in the stars (Remastered; docs/superpowers/specs/2026-12-13-u4-codex-stars-design.md): what can
 * be settled without a canvas - each answer's colour, the glow's growth, the strokes, the infinity's lobes, the chunks.
 */

describe('the Codex vision model', () => {
  it('flashes each question in its colour, Humility dark', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7].map(flashFor)).toEqual([0x4070ff, 0xffe048, 0xff3a30, 0x38d060, 0xff8a24, 0xa850ff, 0xffffff, 'dark']);
    expect([8, 9, 10].map(flashFor)).toEqual([0x4070ff, 0xffe048, 0xff3a30]);
  });

  it('cycles the infinity through the eight virtues’ colours, Humility a dim moment and not a hole', () => {
    expect(CYCLE).toEqual([0x4070ff, 0xffe048, 0xff3a30, 0x38d060, 0xff8a24, 0xa850ff, 0xffffff, 0x202028]);
  });

  it('glows more at every stage, from none to the whole', () => {
    const g = Array.from({ length: 13 }, (_, s) => glowFor(s));
    expect(g[0]).toEqual({ halo: 0, strength: 0 });
    g.slice(1).forEach((x, i) => {
      expect(x.halo).toBeGreaterThanOrEqual(g[i].halo);
      expect(x.strength).toBeGreaterThan(g[i].strength);
    });
    expect(g[12].halo).toBeLessThanOrEqual(6);
    expect(g[12].strength).toBe(1);
  });

  it('takes a picture’s lit view pixels as its strokes', () => {
    const p = readPicture(data.files, 'honesty', 'ega');
    const m = viewMask(p);
    expect(m).toHaveLength(176 * 176);
    expect(m.some((v) => v === 1)).toBe(true);
    let lit = 0;
    for (let y = 8; y < 184; y++) for (let x = 8; x < 184; x++) if (p.pixels[y * p.width + x]) lit++;
    expect(m.reduce((a, v) => a + v, 0)).toBe(lit);
    m.forEach((v, i) => {
      if (v) expect(p.pixels[(8 + Math.floor(i / 176)) * p.width + 8 + (i % 176)]).not.toBe(0);
    });
  });

  it('fills the infinity symbol’s two lobes and nothing outside it', () => {
    const outline = viewMask(readPicture(data.files, data.exe.end.symbol, 'ega'));
    const inside = interiorOf(outline, 176, 176);
    expect(inside[0]).toBe(0);
    expect(inside[176 * 176 - 1]).toBe(0);
    expect(inside.reduce((a, v) => a + v, 0)).toBeGreaterThan(200);
    inside.forEach((v, i) => {
      if (v) expect(outline[i]).toBe(0);
    });
  });

  /** The screen's pixels inside `r`. */
  const within = (r: { x: number; y: number; w: number; h: number }) => (i: number) => {
    const [x, y] = [i % 320, Math.floor(i / 320)];
    return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
  };
  const inView = within(STARS_VIEW);
  const inText = within(TEXT_PANEL);

  it('burns the view first, the interface after, the text panel last - all of it by the eleventh answer', () => {
    const t = burnTimes();
    expect(t).toHaveLength(320 * 200);
    expect(burnTimes()).toEqual(t);
    const all = [...t.keys()];
    expect(Math.max(...t)).toBeLessThan(11);
    all.filter((i) => !inView(i)).forEach((i) => expect(t[i]).toBeGreaterThanOrEqual(4));
    all.filter(inText).forEach((i) => expect(t[i]).toBeGreaterThanOrEqual(8));
    // The first answer's holes: some, from the middle of the Codex (the view's) outward (the owner's, 2026-12-13).
    const first = all.filter((i) => t[i] < 1);
    expect(first.length).toBeGreaterThan(300);
    expect(first.length).toBeLessThan(3000);
    const [mx, my] = [STARS_VIEW.x + STARS_VIEW.w / 2, STARS_VIEW.y + STARS_VIEW.h / 2];
    expect(first).toContain(my * 320 + mx);
    const mean = (f: (i: number) => number) => first.reduce((a, i) => a + f(i), 0) / first.length;
    expect(Math.hypot(mean((i) => i % 320) - mx, mean((i) => Math.floor(i / 320)) - my)).toBeLessThan(8);
    // More at every answer.
    for (let s = 1; s < 11; s++) expect(all.filter((i) => t[i] < s + 1).length).toBeGreaterThan(all.filter((i) => t[i] < s).length);
  });

  it('fringes each tear as the lava’s edge is: stars, an ember, the crust, its specks, on whole pixels', () => {
    const t = burnTimes();
    const at = 3.4;
    const l = tears(t, at);
    expect(l).toHaveLength(320 * 200);
    const near = (i: number, kind: number): boolean => {
      const [x, y] = [i % 320, Math.floor(i / 320)];
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const [nx, ny] = [x + dx, y + dy];
          if ((dx || dy) && nx >= 0 && ny >= 0 && nx < 320 && ny < 200 && l[ny * 320 + nx] === kind) return true;
        }
      return false;
    };
    const seen = [0, 0, 0, 0, 0];
    l.forEach((k, i) => {
      seen[k]++;
      expect(k === TEAR.hole).toBe(t[i] < at);
      if (k === TEAR.ember) expect(near(i, TEAR.hole)).toBe(true);
      if (k === TEAR.crust) expect(near(i, TEAR.ember) && !near(i, TEAR.hole)).toBe(true);
      if (k === TEAR.speck) expect(near(i, TEAR.crust) && !near(i, TEAR.ember)).toBe(true);
      if (k === TEAR.whole) expect(near(i, TEAR.hole)).toBe(false);
    });
    seen.slice(1).forEach((n) => expect(n).toBeGreaterThan(0));
    expect(tears(t, 0).every((k) => k === TEAR.whole)).toBe(true);
    expect(tears(t, 11).every((k) => k === TEAR.hole)).toBe(true);
  });

  it('parts the Key of Three Parts into its arms: the stem first, then clockwise, every lit pixel in one', () => {
    const key = viewMask(readPicture(data.files, data.exe.end.pictures[11], 'ega'));
    const arms = keyArms(key);
    expect(arms).toHaveLength(3);
    const side = STARS_VIEW.w;
    const centre = (m: Uint8Array) => {
      let [x, y, n] = [0, 0, 0];
      m.forEach((v, i) => v && ((x += i % side), (y += Math.floor(i / side)), n++));
      return [x / n, y / n];
    };
    key.forEach((v, i) => expect(arms.filter((a) => a[i]).length).toBe(v ? 1 : 0));
    arms.forEach((a) => expect(a.some((v) => v)).toBe(true));
    const [top, right, left] = arms.map(centre);
    expect(top[1]).toBeLessThan(Math.min(right[1], left[1]));
    expect(right[0]).toBeGreaterThan(left[0]);
  });
});
