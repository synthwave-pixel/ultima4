import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Tiles } from '../../src/game/settings.ts';
import { readTitleExe } from '../../src/u4/data/titleExe.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { threadBeads } from '../../src/u4/game/gypsyCards.ts';
import { StoryScreen } from '../../src/u4/game/storyScreen.ts';
import {
  CARD_RECTS,
  chosenCard,
  dressOf,
  GATE_BOX,
  gateStep,
  pagePicture,
  placeCard,
  storyArt,
  tabled,
  U4_SCENE_TONES,
} from '../../src/u4/ui/storyPicture.ts';
import { artTile } from '../../src/u4/game/viewArt.ts';
import { EGA_RGBA } from '../../src/ui/framebuffer.ts';
import { TONED } from '../../src/ui/originals.ts';
import { useSceneTones } from '../../src/ui/standardPictures.ts';
import { FakePlatform } from '../helpers.ts';
import { u4Files } from './helpers.ts';
import { abgr, egaAt, shownAt, tonedPage } from './toneHelpers.ts';

/**
 * The story's toned pictures dressed (docs/superpowers/specs/2026-11-27-u4-story-scene-dress-design.md, the owner's):
 * the moongate in the PC's own colours, as the in-game tile's blue; the cards untoned; the gypsy's table in the
 * vegetation's dark green, the abacus's shadow on it grey - in Remastered; the period looks as ever.
 */

const files = u4Files();
const t = readTitleExe(files.get('TITLE.EXE'));
const art = storyArt(files);
const GATE = [72, 68, 95, 91] as const;

const REMASTERED = ['standard', 'modern-pc'] as const;
const PC_EGA = ['standard', 'pc-ega'] as const;

function game(look: 'standard' | 'original', tiles: Tiles) {
  const p = new FakePlatform();
  const g = new U4Game(loadU4Data(files), p);
  g.options.input = 'controller';
  Object.assign(g.options, { tileSet: look, tiles });
  return { g, p, ...tonedPage(p, look, tiles) };
}
/** Ultima IV's scenes toned as the game tones them (main.ts: its own grass and sky, U4_SCENE_TONES). */
const toned = (c: number): number => abgr(U4_SCENE_TONES[c] ?? TONED[c]);
beforeAll(() => useSceneTones(U4_SCENE_TONES));
afterAll(() => useSceneTones({}));
const ega = (c: number): number => EGA_RGBA[c];
const cardBox = (i: number): number[] => {
  const [x, y, w, h] = CARD_RECTS[i];
  return [x, y, x + w - 1, y + h - 1];
};

describe('the gate’s place (gateStep)', () => {
  const tree = art('TREE');
  const at = (p: { pixels: Uint8Array }, x: number, y: number): number => p.pixels[y * 320 + x];

  it('risen whole: its top the gate’s, its ground the willow’s picture with no gate', () => {
    const pic = gateStep(tree, 24, true);
    const gate = dressOf(pic).gate!;
    expect(gate.top).toBe(GATE[1]);
    expect([...GATE_BOX]).toEqual([...GATE]);
    for (let y = GATE[1]; y <= GATE[3]; y++) for (let x = GATE[0]; x <= GATE[2]; x++) expect(at(gate.ground, x, y)).toBe(at(tree, x, y));
    expect(dressOf(pic).keep).toBeNull();
  });

  it('rising, its top the rows risen up from the ground; sinking, the rows sunk down, on what it leaves', () => {
    expect(dressOf(gateStep(tree, 10, true)).gate!.top).toBe(GATE[3] + 1 - 10);
    const sinking = dressOf(gateStep(tree, 10, false)).gate!;
    expect(sinking.top).toBe(GATE[1] + 10);
    // What the gate leaves (TREE's frame bytes 3-5, row 152): the ground it sinks into.
    expect(at(sinking.ground, GATE[0] + 10, GATE[1] + 21)).toBe(at(tree, 24 + 10, 152 + 21));
    expect(dressOf(gateStep(tree, 24, false)).gate).toBeNull();
  });

  it('dresses the story’s pages: the gate’s (3, 4) a gate, the abacus’s (23) a table', () => {
    expect(dressOf(pagePicture(art, 3)).gate).not.toBeNull();
    expect(dressOf(pagePicture(art, 23))).toEqual({ keep: null, table: true, gate: null });
    expect(dressOf(pagePicture(art, 0))).toEqual({ keep: null, table: false, gate: null });
  });
});

describe('the cards’ mask (placeCard)', () => {
  it('keeps the card’s own pixels, not the table’s light green about it (its margin, its rounded corners)', () => {
    const pic = pagePicture(art, 23);
    placeCard(pic, art, t.cardFiles, 0, 0);
    const keep = dressOf(pic).keep!;
    const [x, y, w, h] = CARD_RECTS[0];
    // The rect's corner and its edge's margin: the table's light green, left to the table's dress.
    expect(pic.pixels[y * 320 + x]).toBe(10);
    expect(keep[y * 320 + x]).toBe(0);
    expect(keep[(y + 2) * 320 + x + 2]).toBe(0);
    // Inside the card's frame: kept.
    expect(keep[(y + h / 2) * 320 + x + w / 2]).toBe(1);
    // Every light green pixel on the rect's edge is left.
    for (let r = y; r < y + h; r++) for (const c of [x, x + w - 1]) if (pic.pixels[r * 320 + c] === 10) expect(keep[r * 320 + c]).toBe(0);
  });
});

describe('the chosen virtue (chosenCard)', () => {
  it('clears the table - the abacus and the last two cards - and lays the chosen virtue’s card alone in its middle', () => {
    const pic = pagePicture(art, 23);
    placeCard(pic, art, t.cardFiles, 0, 0);
    placeCard(pic, art, t.cardFiles, 3, 1);
    for (let v = 0; v < 8; v++) {
      const out = chosenCard(pic, art, t.cardFiles, v);
      const alone = pagePicture(art, 23);
      placeCard(alone, art, t.cardFiles, v, 0);
      const [cx, cy, w, h] = CARD_RECTS[2];
      expect(CARD_RECTS[2]).toEqual([112, 12, 96, 124]);
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++)
          expect(out.pixels[(cy + y) * 320 + cx + x], `${v} ${x},${y}`).toBe(alone.pixels[(12 + y) * 320 + 8 + x]);
      // Outside the card, the table's own green: no abacus, no cards.
      for (let y = 8; y <= 144; y++)
        for (let x = 8; x <= 311; x++)
          if (x < cx || x >= cx + w || y < cy || y >= cy + h) expect(out.pixels[y * 320 + x], `${v} ${x},${y}`).toBe(10);
      expect(dressOf(out).table).toBe(true);
      expect(dressOf(out).keep![(cy + 60) * 320 + cx + 48]).toBe(1);
    }
    // The reading's own picture left as it was.
    expect(
      [...pic.pixels.subarray(12 * 320, 140 * 320)].filter((c, i) => i % 320 >= 116 && i % 320 <= 211 && c !== 10).length,
    ).toBeGreaterThan(500);
  });
});

describe('the table (tabled)', () => {
  it('keeps the light green (its tone the grass’s, U4_SCENE_TONES), and lays the dark (its shadow) as the dark grey', () => {
    const pic = { width: 4, height: 1, pixels: Uint8Array.from([10, 2, 14, 15]), palette: Array<number>(16).fill(0) };
    expect([...tabled(pic).pixels]).toEqual([10, 8, 14, 15]);
  });
});

describe('the story’s pictures shown, dressed', () => {
  /** The figures grown (figureLarge): tile, where, how large, and the clip. */
  const figures = (p: { fx: { figureLarge?: unknown } }): unknown[][] => {
    const drawn: unknown[][] = [];
    p.fx.figureLarge = (...a: unknown[]) => void drawn.push(a);
    return drawn;
  };

  it('in Remastered, the moongate the game’s own tile, glow and all, on the willow’s ground toned', () => {
    const { g, p, fb } = game(...REMASTERED);
    const drawn = figures(p);
    new StoryScreen(g).show(gateStep(art('TREE'), 24, true));
    expect(drawn).toEqual([[artTile(g, 0x43), GATE[0], GATE[1], 24, [...GATE]]]);
    // Under it, the ground the gate stands on, toned as the rest.
    for (let y = GATE[1]; y <= GATE[3]; y++)
      for (let x = GATE[0]; x <= GATE[2]; x++) expect(shownAt(fb, x, y)).toBe(toned(art('TREE').pixels[y * 320 + x]));
  });

  it('in Remastered, the tile rising out of the ground and sinking into it, cut at its row', () => {
    const { g, p } = game(...REMASTERED);
    const drawn = figures(p);
    const s = new StoryScreen(g);
    s.show(gateStep(art('TREE'), 10, true));
    s.show(gateStep(art('TREE'), 10, false));
    s.show(gateStep(art('TREE'), 24, false));
    expect(drawn.map((d) => d[2])).toEqual([GATE[3] + 1 - 10, GATE[1] + 10]);
    for (const d of drawn) expect(d[4]).toEqual([...GATE]);
  });

  it('in PC EGA, the story’s own gate as the PC drew it, and no tile', () => {
    const { g, p, fb } = game(...PC_EGA);
    const drawn = figures(p);
    new StoryScreen(g).show(gateStep(art('TREE'), 24, true));
    expect(drawn).toEqual([]);
    expect(shownAt(fb, 80, 75)).toBe(ega(1));
  });

  it('in Remastered, the cards in the PC’s own colours, the table dark green, the abacus’s shadow grey', () => {
    const { g, fb } = game(...REMASTERED);
    const pic = pagePicture(art, 23);
    placeCard(pic, art, t.cardFiles, 0, 0);
    placeCard(pic, art, t.cardFiles, 3, 1);
    new StoryScreen(g).show(pic);
    const keep = dressOf(pic).keep!;
    for (const i of [0, 1]) {
      const [x1, y1, x2, y2] = cardBox(i);
      for (let y = y1; y <= y2; y++)
        for (let x = x1; x <= x2; x++) if (keep[y * 320 + x] && egaAt(fb, x, y)) expect(shownAt(fb, x, y)).toBe(ega(egaAt(fb, x, y)));
    }
    let table = 0;
    let shadow = 0;
    for (let y = 0; y < 152; y++)
      for (let x = 0; x < 320; x++) {
        if (keep[y * 320 + x]) continue;
        // The picture's own colour (the screen's colour page holds the toned pass's, the table's laid anew): the
        // cards' margins, the table's, with the rest.
        const c = pic.pixels[y * 320 + x];
        if (c === 10) {
          expect(shownAt(fb, x, y), `${x},${y}`).toBe(abgr(TONED[2]));
          table++;
        }
        if (c === 2) {
          expect(shownAt(fb, x, y), `${x},${y}`).toBe(toned(8));
          shadow++;
        }
      }
    expect(table).toBeGreaterThan(1000);
    expect(shadow).toBeGreaterThan(100);
  });

  it('in Remastered, Choose thy virtue’s abacus a table too', () => {
    const { g, fb } = game(...REMASTERED);
    const reading = { asked: [{ a: 0, b: 1, won: 0 }], virtues: [0, 1, 2, 3, 4, 5, 6, 7] } as unknown as Parameters<typeof threadBeads>[2];
    const pic = threadBeads(art('ABACUS'), t, reading);
    new StoryScreen(g).show(pic);
    expect(pic.pixels[40 * 320 + 40]).toBe(10);
    expect(shownAt(fb, 40, 40)).toBe(abgr(TONED[2]));
  });

  it('in PC EGA, all as the PC drew it: the table its light green, the cards and the gate as ever', () => {
    const { g, fb } = game(...PC_EGA);
    const pic = pagePicture(art, 23);
    placeCard(pic, art, t.cardFiles, 0, 0);
    new StoryScreen(g).show(pic);
    for (let y = 0; y < 152; y += 3) for (let x = 0; x < 320; x += 3) expect(shownAt(fb, x, y)).toBe(ega(egaAt(fb, x, y)));
  });
});
