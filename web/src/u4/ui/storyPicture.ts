/**
 * storyPicture.ts
 *
 * The new game's pictures as TITLE.EXE draws them, read from the player's LZW pictures: the story's (C_2883 - TREE,
 * PORTAL, OUTSIDE, INSIDE, WAGON, GYPSY, ABACUS, each page's as it stands once its words are printed), the moongate
 * rising out of the ground before the willow and sinking again (C_273E, C_27E0: its frames kept in TREE.EGA's rows
 * 152-175), the gypsy's cards (C_2B6D: two virtues' to a file, 96 by 124) and the abacus's beads (C_2B2A: ABACUS.EGA's
 * own, below what is shown of it). Only the pictures' top 152 rows are shown; the words go in the band below.
 */

import type { GameFiles } from '../../data/files.ts';
import { readPicture } from '../data/pictures.ts';
import type { Indexed } from '../data/shapes.ts';
import { copy } from './titlePicture.ts';

/** The pictures' rows shown (Gra_3(40, 152, ...)): the text's band below. */
export const PICTURE_H = 152;
/** The story's pages: STR(0x1D) to STR(0x34). */
export const STORY_PAGES = 24;
/** The cards' places, left and right (EGA pixels: x, y, width, height). */
export const CARD_RECTS: readonly [number, number, number, number][] = [
  [8, 12, 96, 124],
  [216, 12, 96, 124],
];

/** An LZW picture by name (TREE ... SPIRHUM), whole (320 by 200). */
export type StoryArt = (name: string) => Indexed;

/** The player's pictures, each read once. */
export function storyArt(files: GameFiles): StoryArt {
  const read = new Map<string, Indexed>();
  return (name) => {
    let p = read.get(name);
    if (!p) read.set(name, (p = readPicture(files, name, 'ega')));
    return p;
  };
}

/** A picture's top 152 rows. */
function top(p: Indexed): Indexed {
  return { width: 320, height: PICTURE_H, pixels: p.pixels.slice(0, 320 * PICTURE_H), palette: p.palette };
}

/** The gate's place before the willow (byte 9, row 68) and its frames' in TREE.EGA (row 152: bytes 0-2 the gate, 3-5 what is left). */
const GATE_X = 9;
const GATE_Y = 68;
const FRAMES_Y = 152;
const GATE_ROWS = 24;

/**
 * TREE with the moongate at step `k` (1-24; 24 its last) of rising (C_273E: its top rows coming up out of the ground at
 * row 91, the tree's own above them) or of sinking (C_27E0: what it leaves seen from the top down, the gate below it).
 */
export function gateStep(tree: Indexed, k: number, rising: boolean): Indexed {
  const out = top(tree);
  if (k >= GATE_ROWS) copy(out, tree, 3, GATE_ROWS, rising ? 0 : 3, FRAMES_Y, GATE_Y, GATE_X);
  else if (rising) {
    copy(out, tree, 3, k, 0, FRAMES_Y, GATE_Y + GATE_ROWS - k, GATE_X);
    copy(out, tree, 3, GATE_ROWS - k, GATE_X, GATE_Y, GATE_Y, GATE_X);
  } else {
    copy(out, tree, 3, k, 3, FRAMES_Y, GATE_Y, GATE_X);
    copy(out, tree, 3, GATE_ROWS - k, 0, FRAMES_Y, GATE_Y + k, GATE_X);
  }
  return out;
}

/** The picture page `i` (0-23) shows once its words are printed (C_2883's switch), the gate as it then stands. */
export function pagePicture(art: StoryArt, i: number): Indexed {
  if (i === 3 || i === 4) return gateStep(art('TREE'), GATE_ROWS, true);
  if (i === 5) return gateStep(art('TREE'), GATE_ROWS, false);
  const name =
    i < 6
      ? 'TREE'
      : i < 11
        ? 'PORTAL'
        : i < 15
          ? 'TREE'
          : i < 17
            ? 'OUTSIDE'
            : i < 20
              ? 'INSIDE'
              : i < 21
                ? 'WAGON'
                : i < 23
                  ? 'GYPSY'
                  : 'ABACUS';
  return top(art(name));
}

/** Virtue `v`'s card from its file (cardFiles[v / 2], the left of the two its own where v is even), on `on` at `side`. */
export function placeCard(on: Indexed, art: StoryArt, cardFiles: readonly string[], v: number, side: 0 | 1): void {
  const file = art(cardFiles[v >> 1].replace(/\.EGA$/i, ''));
  copy(on, file, 12, 124, v & 1 ? 27 : 1, 12, 12, side ? 27 : 1);
}

/** A bead on the abacus for virtue `v` at question `q` (C_2B2A): white where chosen, black where not (ABACUS's row 187). */
export function placeBead(on: Indexed, abacus: Indexed, rows: readonly number[], v: number, q: number, chosen: boolean): void {
  copy(on, abacus, 1, 12, chosen ? 1 : 3, 187, rows[q], v + 16);
}
