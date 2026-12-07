import { describe, expect, it } from 'vitest';
import { FIGURES, figureBase, figureFrame, offeredFigures, TRADE_FIGURE } from '../../src/game/appearance.ts';
import { CLASS_COMPANION, companionPreset } from '../../src/u4/game/dressing.ts';
import { hasRegions, labels } from '../../src/ui/avatarRegions.ts';
import { figureArt } from '../../src/ui/figureArt.ts';
import { indices } from '../../src/ui/originals.ts';
import { FIGURE_CELLS_AT, SHARED_FIGURES, figureCellOf } from '../../src/u4/ui/figures.ts';
import { MIRROR_FIGURES, bakedTiles } from '../../src/u4/ui/remastered.ts';
import { graphic, makeArt, testArt } from './remasteredHelpers.ts';
import { decodePng } from '../../tools/png.ts';

/**
 * The figures both games share (game/figures.ts) as Ultima IV's Remastered art has them (u4/ui/figures.ts): the druid,
 * tinker, paladin, ranger and robes made at load from the baked Ultima V figures (ui/figureArt.ts), in cells of their
 * own from FIGURE_CELLS_AT; Ultima V's six from the baked tiles at their own numbers.
 */
const r = testArt();
const cell = (art: string, f: number): Uint8Array => indices(r.tiles, figureCellOf(art) + f);
const regions = (art: string, f: number): string[] => labels(r.tiles, figureCellOf(art), f);
const png = decodePng(graphic('u4-u5-tiles.png'));
const baked = bakedTiles(png.data, png.width);

describe('the shared figures in Ultima IV', () => {
  it('offers every figure of the shared list, the five made here at their cells from 0x340', () => {
    expect(FIGURES.map((f) => f.name)).toEqual([
      'Paladin',
      'Mage',
      'Bard',
      'Jester',
      'Shepherd',
      'Druid',
      'Tinker',
      'Knight',
      'Ranger',
      'Robes',
      'Fighter',
    ]);
    expect(offeredFigures()).toEqual([...FIGURES.keys()]);
    expect(SHARED_FIGURES).toEqual(['druid', 'tinker', 'knight', 'ranger', 'robes']);
    SHARED_FIGURES.forEach((art, k) => expect(figureBase(FIGURES.findIndex((f) => f.art === art))).toBe(FIGURE_CELLS_AT + 4 * k));
  });

  it('puts in each cell the frame figureArt makes from the baked Ultima V figures, dressed by its mask', () => {
    const made = figureArt(baked);
    for (const art of SHARED_FIGURES)
      for (let f = 0; f < 4; f++) {
        expect(cell(art, f), `${art} ${f}`).toEqual(made.get(art)![f].px);
        const all = regions(art, f).join('');
        for (const g of 'sm') expect(all, `${art} ${f} ${g}`).toContain(g);
      }
    for (const f of FIGURES) expect(hasRegions(f.base!), f.name).toBe(true);
  });

  it('shows the druid, tinker, knight and ranger (26-2D) in the frames their Ultima V figure’s map tiles do', () => {
    const shown: Record<string, [number, number]> = { druid: [0, 1], tinker: [1, 2], knight: [2, 3], ranger: [2, 3] };
    ['druid', 'tinker', 'knight', 'ranger'].forEach((art, k) => {
      expect([r.tileOf[0x26 + 2 * k], r.tileOf[0x27 + 2 * k]], art).toEqual(shown[art].map((n) => figureCellOf(art) + n));
      expect(r.art.figure(r.tileOf[0x26 + 2 * k]).some((v) => v >>> 24 !== 0)).toBe(true);
    });
  });

  it('draws a companion who chose the robes in them, in the step of their class’s walk, in their colours', () => {
    const robes = FIGURES.findIndex((f) => f.name === 'Robes');
    const look = { figure: robes, skin: 2, hair: 3, main: 5, trim: 9 };
    const druid = r.tileOf[0x27];
    try {
      r.art.dressing = { look, lady: true };
      const chosen = r.art.figure(druid);
      r.art.dressing = { look: { ...look, figure: TRADE_FIGURE }, lady: true };
      expect(chosen).toEqual(r.art.figure(figureCellOf('robes') + (druid & 3)));
      expect(chosen).not.toEqual(r.art.figure(druid));
    } finally {
      r.art.dressing = null;
    }
  });

  it("begins Ultima IV's eight in their class's figure: each as their class walks, but Dupre the paladin in the Avatar's emblem", () => {
    const at = (name: string): number => FIGURES.findIndex((f) => f.name === name);
    const figures = ['Mage', 'Bard', 'Fighter', 'Druid', 'Tinker', 'Paladin', 'Ranger', 'Shepherd'];
    CLASS_COMPANION.forEach((name, c) => {
      const look = companionPreset(name);
      expect(look.figure, name).toBe(at(figures[c]));
      for (const t of [0x20 + 2 * c, 0x21 + 2 * c]) {
        const tile = r.tileOf[t];
        expect(figureFrame(tile, look.figure), `${name} ${t}`).toBe(name === 'Dupre' ? figureBase(at('Paladin')) + (tile & 3) : tile);
      }
    });
    // The paladins of the towns, no companion, keep the knight's plain shield.
    expect(r.tileOf[0x2a] - (r.tileOf[0x2a] & 3)).toBe(figureCellOf('knight'));
  });

  it('dresses a townswoman without a trade in the robes, standing and striding', () => {
    expect(r.women).toEqual([[figureCellOf('robes'), figureCellOf('robes') + 1]]);
  });

  it('makes them all without the new sheet: nothing of theirs is shipped', () => {
    const bare = makeArt(true, undefined, false);
    expect(bare.tileOf[0x2a]).toBe(figureCellOf('knight') + 2);
    for (const art of SHARED_FIGURES) expect(indices(bare.tiles, figureCellOf(art) + 1)).toEqual(cell(art, 1));
    expect(bare.women).toEqual(r.women);
  });

  it("keeps Ultima IV's other cells below the figures', and the bake's mirror list to Ultima V's tiles", () => {
    const others = [...r.tileOf, ...r.ashoreOf, r.redSphere, ...Object.values(r.shots).flat()].filter(
      (c) => c < FIGURE_CELLS_AT || c >= FIGURE_CELLS_AT + 4 * SHARED_FIGURES.length,
    );
    expect(Math.max(...others)).toBeLessThan(FIGURE_CELLS_AT);
    expect(Math.max(...MIRROR_FIGURES)).toBeLessThan(0x200);
    expect(MIRROR_FIGURES).toContain(0x140); // the mage, the robes' source
  });
});
