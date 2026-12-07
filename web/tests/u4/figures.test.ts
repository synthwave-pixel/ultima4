import { describe, expect, it } from 'vitest';
import { FIGURES } from '../../src/game/appearance.ts';
import { hasRegions } from '../../src/ui/avatarRegions.ts';
import { FIGURE_CELLS_AT, figureMask } from '../../src/u4/ui/figures.ts';
import { NEW_FIGURES } from '../../src/u4/ui/newArt.ts';
import { MIRROR_FIGURES } from '../../src/u4/ui/remastered.ts';
import { drawNewTiles } from '../../tools/art/u4newTiles.ts';
import { makeArt } from './remasteredHelpers.ts';

/**
 * Ultima IV's own mirror figures (figures.ts; the owner's, 2026-12-07): the druid, tinker, paladin and ranger, and two
 * women's figures, after Ultima V's five; drawn in the new sheet, dressed through masks worked out from their colours.
 */
const tiles = drawNewTiles();
const frame = (k: number, f: number): Uint8Array => tiles.get(NEW_FIGURES[k].at + f)!;
const at = (mask: readonly string[], x: number, y: number): string => mask[y][x];
const named = (name: string): number => NEW_FIGURES.findIndex((f) => f.name === name);

describe("Ultima IV's six figures", () => {
  it("joins the mirror after Ultima V's five, each its four cells from 0x340", () => {
    expect(FIGURES.slice(0, 5).map((f) => f.name)).toEqual(['Fighter', 'Mage', 'Bard', 'Jester', 'Shepherd']);
    expect(FIGURES.slice(5)).toEqual(
      ['Druid', 'Tinker', 'Paladin', 'Ranger', 'Gown', 'Dress'].map((name, k) => ({ name, base: FIGURE_CELLS_AT + 4 * k })),
    );
    for (const f of FIGURES) expect(f.name.length, f.name).toBeLessThanOrEqual(9);
  });

  it('draws each in four frames, its first two different, with skin in them', () => {
    NEW_FIGURES.forEach((fig, k) => {
      for (let f = 0; f < 4; f++)
        expect(
          frame(k, f).some((v) => v === 6),
          `${fig.name} ${f}`,
        ).toBe(true);
      expect(frame(k, 0), fig.name).not.toEqual(frame(k, 1));
    });
  });

  it('masks every frame with skin, main clothes and trim, black see-through', () => {
    NEW_FIGURES.forEach((fig, k) => {
      for (let f = 0; f < 4; f++) {
        const mask = figureMask(frame(k, f), k, f);
        const all = mask.join('');
        for (const r of 'smt') expect(all, `${fig.name} ${f} ${r}`).toContain(r);
        frame(k, f).forEach((v, i) => v === 0 && expect(all[i]).toBe(' '));
      }
    });
  });

  it("leaves what they carry as drawn: the druid's staff, the tinker's hammer, the paladin's sword, the ranger's bow", () => {
    expect(at(figureMask(frame(named('Druid'), 0), named('Druid'), 0), 12, 8)).toBe('.');
    expect(at(figureMask(frame(named('Tinker'), 0), named('Tinker'), 0), 12, 10)).toBe('.');
    expect(at(figureMask(frame(named('Paladin'), 0), named('Paladin'), 0), 13, 2)).toBe('.');
    expect(at(figureMask(frame(named('Ranger'), 0), named('Ranger'), 0), 15, 6)).toBe('.');
  });

  it("draws the druid, tinker, paladin and ranger (26-2D) as their own figures' frames 1 and 2, dressable", () => {
    const r = makeArt();
    for (let k = 0; k < 4; k++) {
      expect([r.tileOf[0x26 + 2 * k], r.tileOf[0x27 + 2 * k]]).toEqual([FIGURE_CELLS_AT + 4 * k, FIGURE_CELLS_AT + 4 * k + 1]);
      expect(r.art.figure(r.tileOf[0x26 + 2 * k]).some((v) => v >>> 24 !== 0)).toBe(true);
    }
    for (const f of FIGURES.slice(5)) expect(hasRegions(f.base), f.name).toBe(true);
  });

  it("keeps Ultima IV's other cells below the figures', and the bake's mirror list to Ultima V's tiles", () => {
    const r = makeArt();
    const others = [...r.tileOf, ...r.ashoreOf, r.redSphere, ...Object.values(r.shots).flat()].filter(
      (c) => c < FIGURE_CELLS_AT || c >= FIGURE_CELLS_AT + 24,
    );
    expect(Math.max(...others)).toBeLessThan(FIGURE_CELLS_AT);
    expect(Math.max(...MIRROR_FIGURES)).toBeLessThan(0x200);
  });
});
