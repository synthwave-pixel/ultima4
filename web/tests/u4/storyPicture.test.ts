import { describe, expect, it } from 'vitest';
import { readPicture } from '../../src/u4/data/pictures.ts';
import type { Indexed } from '../../src/u4/data/shapes.ts';
import { readTitleExe } from '../../src/u4/data/titleExe.ts';
import { CARD_RECTS, gateStep, pagePicture, PICTURE_H, placeBead, placeCard, storyArt } from '../../src/u4/ui/storyPicture.ts';
import { u4Files } from './helpers.ts';

const files = u4Files();
const t = readTitleExe(files.get('TITLE.EXE'));
const art = storyArt(files);
const pic = (name: string): Indexed => readPicture(files, name, 'ega');
const at = (p: Indexed, x: number, y: number): number => p.pixels[y * p.width + x];
/** Whether `a`'s w by h at (ax, ay) is `b`'s at (bx, by). */
function same(a: Indexed, ax: number, ay: number, b: Indexed, bx: number, by: number, w: number, h: number): boolean {
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (at(a, ax + x, ay + y) !== at(b, bx + x, by + y)) return false;
  return true;
}

describe('the story’s pictures (C_2883)', () => {
  it('shows each page’s picture as C_2883 draws it, its top 152 rows', () => {
    const cases: [number, string][] = [
      [0, 'TREE'],
      [6, 'PORTAL'],
      [10, 'PORTAL'],
      [11, 'TREE'],
      [15, 'OUTSIDE'],
      [17, 'INSIDE'],
      [20, 'WAGON'],
      [21, 'GYPSY'],
      [22, 'GYPSY'],
      [23, 'ABACUS'],
    ];
    for (const [page, name] of cases) {
      const p = pagePicture(art, page);
      expect([p.width, p.height]).toEqual([320, PICTURE_H]);
      expect(same(p, 0, 0, pic(name), 0, 0, 320, PICTURE_H), `page ${page}: ${name}`).toBe(true);
    }
  });

  it('raises the gate from its foot (C_273E)', () => {
    const tree = pic('TREE');
    const first = gateStep(tree, 1, true);
    expect(same(first, 72, 91, tree, 0, 152, 24, 1)).toBe(true); // its top row at the foot
    expect(same(first, 72, 68, tree, 72, 68, 24, 23)).toBe(true); // the tree's own above it
    const up = gateStep(tree, 24, true);
    expect(same(up, 72, 68, tree, 0, 152, 24, 24)).toBe(true);
    expect(same(pagePicture(art, 3), 0, 0, up, 0, 0, 320, PICTURE_H)).toBe(true);
    expect(same(pagePicture(art, 4), 0, 0, up, 0, 0, 320, PICTURE_H)).toBe(true);
  });

  it('and sinks it (C_27E0), leaving what lies there', () => {
    const tree = pic('TREE');
    const step = gateStep(tree, 5, false);
    expect(same(step, 72, 68, tree, 24, 152, 24, 5)).toBe(true); // what is left, from the top
    expect(same(step, 72, 73, tree, 0, 152, 24, 19)).toBe(true); // the gate's top 19 rows, sunk five
    const gone = gateStep(tree, 24, false);
    expect(same(gone, 72, 68, tree, 24, 152, 24, 24)).toBe(true);
    expect(same(pagePicture(art, 5), 0, 0, gone, 0, 0, 320, PICTURE_H)).toBe(true);
  });
});

describe('the gypsy’s cards and beads (C_2B6D, C_2B2A)', () => {
  it('lays a card at either side: the virtue’s from its file', () => {
    const on = pagePicture(art, 23);
    placeCard(on, art, t.cardFiles, 0, 0); // Honesty, the left
    placeCard(on, art, t.cardFiles, 1, 1); // Compassion, the right
    expect(same(on, 8, 12, pic('HONCOM'), 8, 12, 96, 124)).toBe(true);
    expect(same(on, 216, 12, pic('HONCOM'), 216, 12, 96, 124)).toBe(true);
    placeCard(on, art, t.cardFiles, 7, 0); // Humility, its file's right card, at the left
    expect(same(on, 8, 12, pic('SPIRHUM'), 216, 12, 96, 124)).toBe(true);
    expect(CARD_RECTS).toEqual([
      [8, 12, 96, 124],
      [216, 12, 96, 124],
      [112, 12, 96, 124], // the middle: the chosen virtue's card (chosenCard)
    ]);
  });

  it('threads a bead: white for the chosen, black for the other, in its question’s row', () => {
    const abacus = pic('ABACUS');
    const on = pagePicture(art, 23);
    placeBead(on, abacus, t.beadRows, 2, 0, true);
    expect(same(on, 144, 24, abacus, 8, 187, 8, 12)).toBe(true);
    placeBead(on, abacus, t.beadRows, 5, 6, false);
    expect(same(on, 168, 112, abacus, 24, 187, 8, 12)).toBe(true);
    expect(same(abacus, 8, 187, abacus, 24, 187, 8, 12)).toBe(false); // the two beads differ
  });
});
