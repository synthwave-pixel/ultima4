import { describe, expect, it } from 'vitest';
import { FIGURES, figureBase, figureFrame, offeredFigures, TRADE_FIGURE } from '../../src/game/appearance.ts';
import { CLASS_COMPANION, companionPreset } from '../../src/u4/game/dressing.ts';
import { hasRegions, labels } from '../../src/ui/avatarRegions.ts';
import { figureArt } from '../../src/ui/figureArt.ts';
import { indices } from '../../src/ui/originals.ts';
import { COPIED_FIGURES, FIGURE_ARTS, FIGURE_CELLS_AT, SHARED_FIGURES, figureCellOf } from '../../src/u4/ui/figures.ts';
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

  it('shows the druid, tinker and ranger (26-29, 2C-2D) in the frames their Ultima V figure’s map tiles do; the knight in the mirror alone', () => {
    const shown: Record<string, [number, number, number]> = { druid: [0x26, 0, 1], tinker: [0x28, 1, 2], ranger: [0x2c, 2, 3] };
    for (const [art, [t, a, b]] of Object.entries(shown)) {
      expect([r.tileOf[t], r.tileOf[t + 1]], art).toEqual([a, b].map((n) => figureCellOf(art) + n));
      expect(r.art.figure(r.tileOf[t]).some((v) => v >>> 24 !== 0)).toBe(true);
    }
    const knight = figureCellOf('knight');
    expect([...r.tileOf].filter((c) => c >= knight && c < knight + 4)).toEqual([]);
  });

  it("draws the towns' paladins (2A-2B) in a copy of Ultima V's paladin, the Avatar's serpent shield, frames 3 and 4, dressed by its regions", () => {
    expect(FIGURE_ARTS).toEqual([...SHARED_FIGURES, 'paladin']);
    expect(COPIED_FIGURES).toEqual({ paladin: 0x14c });
    const base = figureCellOf('paladin');
    expect(base).toBe(FIGURE_CELLS_AT + 4 * SHARED_FIGURES.length);
    expect([r.tileOf[0x2a], r.tileOf[0x2b]]).toEqual([base + 2, base + 3]);
    for (let f = 0; f < 4; f++) {
      expect(indices(r.tiles, base + f), `${f}`).toEqual(indices(baked, 0x14c + f));
      expect(labels(r.tiles, base, f), `${f}`).toEqual(labels(baked, 0x14c, f));
    }
    expect(hasRegions(base)).toBe(true);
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

  it('dresses only figures: the ground a dressed companion stands on drawn as it is (Iolo on a black square)', () => {
    const look = companionPreset('Iolo');
    const plain = [0x04, 0x3e, 0x44].map((t) => r.art.figure(r.tileOf[t]));
    try {
      r.art.dressing = { look, lady: false };
      [0x04, 0x3e, 0x44].forEach((t, i) => expect(r.art.figure(r.tileOf[t]), `${t}`).toEqual(plain[i]));
    } finally {
      r.art.dressing = null;
    }
  });

  it("begins Ultima IV's eight in their class's figure, each as their class walks: Dupre and the towns' paladins in the Avatar's serpent shield", () => {
    const at = (name: string): number => FIGURES.findIndex((f) => f.name === name);
    const figures = ['Mage', 'Bard', 'Fighter', 'Druid', 'Tinker', 'Paladin', 'Ranger', 'Shepherd'];
    CLASS_COMPANION.forEach((name, c) => {
      const look = companionPreset(name);
      expect(look.figure, name).toBe(at(figures[c]));
      for (const t of [0x20 + 2 * c, 0x21 + 2 * c]) {
        const tile = r.tileOf[t];
        // Dupre from Ultima V's paladin itself, the towns' paladins from its copy: the same frame.
        const own = name === 'Dupre' ? figureBase(at('Paladin')) + (tile & 3) : tile;
        expect(figureFrame(tile, look.figure), `${name} ${t}`).toBe(own);
        expect(indices(r.tiles, own), `${name} ${t}`).toEqual(indices(r.tiles, tile));
      }
    });
  });

  it('dresses a townswoman without a trade in the robes, standing and striding', () => {
    expect(r.women).toEqual([[figureCellOf('robes'), figureCellOf('robes') + 1]]);
  });

  it('makes them all without the new sheet: nothing of theirs is shipped', () => {
    const bare = makeArt(true, undefined, false);
    expect(bare.tileOf[0x2a]).toBe(figureCellOf('paladin') + 2);
    expect(bare.tileOf[0x2c]).toBe(figureCellOf('ranger') + 2);
    for (const art of SHARED_FIGURES) expect(indices(bare.tiles, figureCellOf(art) + 1)).toEqual(cell(art, 1));
    expect(bare.women).toEqual(r.women);
  });

  it("keeps Ultima IV's other cells below the figures', and the bake's mirror list to Ultima V's tiles", () => {
    const others = [...r.tileOf, ...r.ashoreOf, r.redSphere, ...Object.values(r.shots).flat()].filter(
      (c) => c < FIGURE_CELLS_AT || c >= FIGURE_CELLS_AT + 4 * FIGURE_ARTS.length,
    );
    expect(Math.max(...others)).toBeLessThan(FIGURE_CELLS_AT);
    expect(Math.max(...MIRROR_FIGURES)).toBeLessThan(0x200);
    expect(MIRROR_FIGURES).toContain(0x140); // the mage, the robes' source
  });
});
