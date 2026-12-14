import { describe, expect, it } from 'vitest';
import { readPicture } from '../../src/u4/data/pictures.ts';
import {
  chunkPlan,
  CYCLE,
  flashFor,
  glowFor,
  interiorOf,
  STARS_VIEW,
  TEXT_PANEL,
  viewMask,
  type Chunk,
} from '../../src/u4/game/codexStars.ts';
import { data } from './magicHelpers.ts';

/**
 * The Codex's vision in the stars (Remastered; docs/superpowers/specs/2026-12-13-u4-codex-stars-design.md): what can
 * be settled without a canvas - each answer's colour, the glow's growth, the strokes, the infinity's lobes, the chunks.
 */

type Rect = { x: number; y: number; w: number; h: number };

/** The fraction of `rect`'s pixels inside any of `chunks`' boxes. */
function covered(chunks: Chunk[], rect: Rect): number {
  let n = 0;
  for (let y = rect.y; y < rect.y + rect.h; y++)
    for (let x = rect.x; x < rect.x + rect.w; x++) if (chunks.some((c) => x >= c.x && x < c.x + c.w && y >= c.y && y < c.y + c.h)) n++;
  return n / (rect.w * rect.h);
}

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

  it('breaks the view first, the interface after, the text panel last, the same plan every time', () => {
    const plan = chunkPlan();
    expect(plan).toHaveLength(13);
    expect(plan[0]).toEqual([]);
    expect(chunkPlan()).toEqual(plan);
    const inView = (c: Chunk) => c.x >= 8 && c.y >= 8 && c.x + c.w <= 184 && c.y + c.h <= 184;
    const overlaps = (c: Chunk, r: Rect) => c.x < r.x + r.w && r.x < c.x + c.w && c.y < r.y + r.h && r.y < c.y + c.h;
    expect(plan.slice(1, 5).flat().length).toBeGreaterThan(0);
    plan
      .slice(1, 5)
      .flat()
      .forEach((c) => expect(inView(c)).toBe(true));
    plan
      .slice(0, 9)
      .flat()
      .forEach((c) => expect(overlaps(c, TEXT_PANEL)).toBe(false));
    plan.slice(1).forEach((s) => expect(s.length).toBeGreaterThan(0));
    expect(covered(plan.flat(), STARS_VIEW)).toBeGreaterThanOrEqual(0.95);
    expect(covered(plan.flat(), { x: 0, y: 0, w: 320, h: 200 })).toBeGreaterThanOrEqual(0.85);
  });
});
