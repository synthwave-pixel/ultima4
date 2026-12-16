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
import { EGA_PALETTE } from '../../data/ega.ts';
import type { Tiles } from '../../game/settings.ts';
import { readLookPicture } from '../data/pictures.ts';
import type { Indexed } from '../data/shapes.ts';
import { TONED } from '../../ui/originals.ts';
import { copy } from './titlePicture.ts';
import { asLook, BEADS_Y, GATE_FRAMES_Y, lookOf, lookPictures } from './lookPictures.ts';

/** The pictures' rows shown (Gra_3(40, 152, ...)): the text's band below. */
export const PICTURE_H = 152;
/** The story's pages: STR(0x1D) to STR(0x34). */
export const STORY_PAGES = 24;
/** The cards' places, left and right, and the chosen virtue's in the abacus's place (EGA pixels: x, y, width, height). */
export const CARD_RECTS: readonly [number, number, number, number][] = [
  [8, 12, 96, 124],
  [216, 12, 96, 124],
  [112, 12, 96, 124],
];
/** The table inside its rim (EGA pixels: x1, y1, x2, y2): all its light green but for the abacus and the cards. */
const TABLE_TOP = [8, 8, 311, 144] as const;

/**
 * How a story picture's toned pass is dressed in Remastered (storyScreen.ts show; the owner's, 2026-11-27): `keep`, the
 * pixels left out of it, 1 each, so they show the PC's own colours - the cards; `table`, the gypsy's table (the
 * ABACUS's) laid in the vegetation's dark green, its shadow grey (tabled); `gate`, the moongate drawn as the game's.
 */
export interface SceneDress {
  keep: Uint8Array | null;
  table: boolean;
  /**
   * The moongate, where it stands in the picture: `top`, its first row (rising out of the ground or sinking into it,
   * it is cut at the ground's row, GATE_BOX's foot); `ground`, the picture as it is with no gate (the willow's, or what
   * the gate leaves) - in Remastered the toned pass shows the ground, and the in-game moongate's own tile stands on it.
   */
  gate: { top: number; ground: Indexed } | null;
}

/** Each picture's dress, kept beside it as it is made (gateStep, placeCard, pagePicture, asTable). */
const dresses = new WeakMap<Indexed, SceneDress>();

/** Picture `p`'s dress: none, where nothing was asked of it. */
export const dressOf = (p: Indexed): SceneDress => dresses.get(p) ?? { keep: null, table: false, gate: null };

function dressed(p: Indexed): SceneDress {
  let d = dresses.get(p);
  if (!d) dresses.set(p, (d = { keep: null, table: false, gate: null }));
  return d;
}

/** The w by h at (x, y) of `p` kept out of its toned pass. */
function keepOut(p: Indexed, x: number, y: number, w: number, h: number): void {
  const d = dressed(p);
  d.keep ??= new Uint8Array(p.width * p.height);
  for (let r = y; r < y + h; r++) d.keep.fill(1, r * p.width + x, r * p.width + x + w);
}

/** `p` a picture of the gypsy's table (the ABACUS's): toned, the table dark green, its shadow grey (tabled). */
export function asTable(p: Indexed): Indexed {
  dressed(p).table = true;
  return p;
}

/**
 * Ultima IV's scenes' own tones in Remastered (ui/standardPictures.ts useSceneTones; the owner's, 2026-12-08): the grass
 * a step darker - its light green (EGA 10) Remastered's dark green, its dark green (2) darker still - and the sky's cyan
 * (3), which Remastered's tone turns teal, blue.
 */
export const U4_SCENE_TONES: Readonly<Record<number, number>> = { 2: 0x24481e, 3: 0x3a6cb0, 10: TONED[2] };

/**
 * The table's colours in Remastered (the owner's, 2026-11-27): its light green (EGA 10) Remastered's dark green (its
 * tone in U4_SCENE_TONES), and the dark green the abacus's shadow is drawn in (2) as the dark grey (8's), so the shadow
 * shows on the darker table. A copy: the picture itself is left as it is, for the PC's pass under it.
 */
export function tabled(p: Indexed): Indexed {
  return { ...p, pixels: p.pixels.map((c) => (c === 2 ? 8 : c)) };
}

/** The table's colour in picture `p` (the EGA's light green, the CGA's cyan): its pixel inside the rim's corner. */
const tableOf = (p: Indexed): number => p.pixels[TABLE_TOP[1] * p.width + TABLE_TOP[0]];

/** An LZW picture by name (TREE ... SPIRHUM), whole (320 by 200). */
export type StoryArt = (name: string) => Indexed;

/**
 * The player's pictures as look `tiles` shows them, each read once: the C64's and the Apple's own where loaded
 * (lookPictures.ts), the CGA's own in the CGA look (readLookPicture), else the EGA's.
 */
export function storyArt(files: GameFiles, tiles: Tiles = 'pc-ega'): StoryArt {
  const read = new Map<string, Indexed>();
  const own = lookPictures(tiles);
  return (name) => {
    let p = read.get(name);
    if (!p) read.set(name, (p = own?.get(name) ?? readLookPicture(files, name, tiles)));
    return p;
  };
}

/** A picture's top 152 rows. */
function top(p: Indexed): Indexed {
  return asLook({ width: 320, height: PICTURE_H, pixels: p.pixels.slice(0, 320 * PICTURE_H), palette: p.palette }, lookOf(p));
}

/** The gate's place before the willow (byte 9, row 68) and its frames' in TREE.EGA (row 152: bytes 0-2 the gate, 3-5 what is left). */
const PC_GATE_X = 9;
const PC_GATE_Y = 68;
const FRAMES_Y = GATE_FRAMES_Y;
const PC_GATE_ROWS = 24;

/** The moongate's steps in picture `tree`: its rows (24 the PC's; a machine's own, rising a row a step). */
export const gateRows = (tree: Indexed): number => lookOf(tree)?.gate.rows ?? PC_GATE_ROWS;

/**
 * TREE with the moongate at step `k` (1-24; 24 its last) of rising (C_273E: its top rows coming up out of the ground at
 * row 91, the tree's own above them) or of sinking (C_27E0: what it leaves seen from the top down, the gate below it).
 */
export function gateStep(tree: Indexed, k: number, rising: boolean): Indexed {
  const out = top(tree);
  // A machine's own gate, where it stood (lookPictures.ts GateLook; its frames kept as the PC's are, at FRAMES_Y).
  const own = lookOf(tree)?.gate;
  const [GATE_X, GATE_Y, GATE_ROWS] = own ? [own.x, own.y, own.rows] : [PC_GATE_X, PC_GATE_Y, PC_GATE_ROWS];
  // Where the gate stands, and the ground under it (the willow's, rising; what it leaves, sinking): in Remastered the
  // in-game moongate's tile is drawn there instead, on the ground toned (storyScreen.ts show; the owner's, 2026-11-27).
  const gate = (at: number, ground: Indexed): void => void (dressed(out).gate = { top: at, ground });
  const left = (): Indexed => {
    const g = top(tree);
    copy(g, tree, 3, GATE_ROWS, 3, FRAMES_Y, GATE_Y, GATE_X);
    return g;
  };
  if (k >= GATE_ROWS) {
    copy(out, tree, 3, GATE_ROWS, rising ? 0 : 3, FRAMES_Y, GATE_Y, GATE_X);
    if (rising) gate(GATE_Y, top(tree));
  } else if (rising) {
    copy(out, tree, 3, k, 0, FRAMES_Y, GATE_Y + GATE_ROWS - k, GATE_X);
    copy(out, tree, 3, GATE_ROWS - k, GATE_X, GATE_Y, GATE_Y, GATE_X);
    gate(GATE_Y + GATE_ROWS - k, top(tree));
  } else {
    copy(out, tree, 3, k, 3, FRAMES_Y, GATE_Y, GATE_X);
    copy(out, tree, 3, GATE_ROWS - k, 0, FRAMES_Y, GATE_Y + k, GATE_X);
    gate(GATE_Y + k, left());
  }
  return out;
}

/** The gate's place (EGA pixels, inclusive): its tile is cut at its foot, the ground's row. */
export const GATE_BOX: readonly [number, number, number, number] = [
  PC_GATE_X * 8,
  PC_GATE_Y,
  PC_GATE_X * 8 + 23,
  PC_GATE_Y + PC_GATE_ROWS - 1,
];

/** The picture page `i` (0-23) shows once its words are printed (C_2883's switch), the gate as it then stands. */
export function pagePicture(art: StoryArt, i: number): Indexed {
  if (i === 3 || i === 4) return gateStep(art('TREE'), gateRows(art('TREE')), true);
  if (i === 5) return gateStep(art('TREE'), gateRows(art('TREE')), false);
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
  return name === 'ABACUS' ? asTable(top(art(name))) : top(art(name));
}

/**
 * Virtue `v`'s card from its file (cardFiles[v / 2], the left of the two its own where v is even), on `on` at `side`
 * (CARD_RECTS: left, right, or the middle).
 */
export function placeCard(on: Indexed, art: StoryArt, cardFiles: readonly string[], v: number, side: 0 | 1 | 2): void {
  const file = art(cardFiles[v >> 1].replace(/\.EGA$/i, ''));
  const look = lookOf(on);
  const [x, y, w, h] = cardRect(on, side);
  // A machine's card: itself alone (PictureLook.card), kept, the table about it left the table's.
  if (look) {
    const [cx, cy, cw, ch] = look.card;
    copy(on, file, cw >> 3, ch, (v & 1 ? 27 : 1) + (cx >> 3), 12 + cy, y + cy, (x + cx) >> 3);
    return keepOut(on, x + cx, y + cy, cw, ch);
  }
  copy(on, file, 12, 124, v & 1 ? 27 : 1, 12, 12, x >> 3);
  const table = new Uint8Array(w * h);
  const TABLE = tableOf(on);
  const at = (cx: number, cy: number): number => on.pixels[(y + cy) * on.width + x + cx];
  const go: number[] = [];
  for (let cx = 0; cx < w; cx++) go.push(cx, (h - 1) * w + cx);
  for (let cy = 0; cy < h; cy++) go.push(cy * w, cy * w + w - 1);
  while (go.length) {
    const k = go.pop()!;
    const [cx, cy] = [k % w, Math.floor(k / w)];
    if (table[k] || at(cx, cy) !== TABLE) continue;
    table[k] = 1;
    if (cx > 0) go.push(k - 1);
    if (cx < w - 1) go.push(k + 1);
    if (cy > 0) go.push(k - w);
    if (cy < h - 1) go.push(k + w);
  }
  keepOut(on, x, y, w, h);
  const keep = dressed(on).keep!;
  for (let k = 0; k < w * h; k++) if (table[k]) keep[(y + Math.floor(k / w)) * on.width + x + (k % w)] = 0;
}

/**
 * The table as the reading ends (the owner's, 2026-12-08: so the virtue chosen lands): `pic` cleared - the abacus and
 * the last two cards gone, all the table's light green - and virtue `v`'s card alone in the abacus's place. A copy.
 */
export function chosenCard(pic: Indexed, art: StoryArt, cardFiles: readonly string[], v: number): Indexed {
  const look = lookOf(pic);
  // A machine's table bare as its sheet has it (lookPictures.ts TABLE): its own fill (the Apple's a pattern of bits).
  const out = asTable(asLook({ ...pic, pixels: look ? top(art('TABLE')).pixels : pic.pixels.slice() }, look));
  if (look) {
    placeCard(out, art, cardFiles, v, 2);
    return out;
  }
  const [x1, y1, x2, y2] = TABLE_TOP;
  const TABLE = tableOf(pic);
  for (let y = y1; y <= y2; y++) out.pixels.fill(TABLE, y * out.width + x1, y * out.width + x2 + 1);
  placeCard(out, art, cardFiles, v, 2);
  return out;
}

/** Card place `side` (CARD_RECTS) in picture `p`: the middle a machine's own (PictureLook.middle). */
function cardRect(p: Indexed, side: 0 | 1 | 2): readonly [number, number, number, number] {
  const look = lookOf(p);
  const r = CARD_RECTS[side];
  return side === 2 && look ? [look.middle, r[1], r[2], r[3]] : r;
}

/** The EGA's greys, darkest first: black, dark grey, light grey, white (0, 85, 170 and 255 a channel). */
const GREYS = [0, 8, 7, 15];

/** The CGA's greys (palette 1): black and light grey. */
const CGA_GREYS = [0, 7];

/**
 * EGA colour `c` as the grey nearest its brightness (luma) of those look `tiles` has: the EGA's black, dark grey,
 * light grey or white; the CGA's black or light grey.
 */
export function greyOf(c: number, tiles?: Tiles): number {
  const rgb = EGA_PALETTE[c];
  const luma = 0.299 * (rgb >> 16) + 0.587 * ((rgb >> 8) & 0xff) + 0.114 * (rgb & 0xff);
  const greys = tiles === 'pc-cga' ? CGA_GREYS : GREYS;
  return greys[Math.round((luma / 255) * (greys.length - 1))];
}

/**
 * `p` with the card on `side` in greys (greyOf): the card not lit while a card is (the owner's, 2026-11-27) - its own
 * pixels, the ones kept out of the toned pass, not the table's margin about it. A copy, dressed as `p` is.
 */
export function greyCard(p: Indexed, side: 0 | 1, tiles?: Tiles): Indexed {
  const d = dressOf(p);
  const look = lookOf(p);
  const out: Indexed = asLook({ ...p, pixels: p.pixels.slice() }, look);
  const [x, y, w, h] = cardRect(p, side);
  for (let r = y; r < y + h; r++)
    for (let c = x; c < x + w; c++) {
      const k = r * p.width + c;
      if (!d.keep || d.keep[k]) out.pixels[k] = look ? look.grey(out.pixels[k]) : greyOf(out.pixels[k], tiles);
    }
  dresses.set(out, { ...d });
  return out;
}

/** A bead on the abacus for virtue `v` at question `q` (C_2B2A): white where chosen, black where not (ABACUS's row 187). */
export function placeBead(on: Indexed, abacus: Indexed, rows: readonly number[], v: number, q: number, chosen: boolean): void {
  // A machine's own: its rows, its beads' height, and (the Apple's) the bead for its column's colours.
  const b = lookOf(abacus)?.beads;
  if (b) return copy(on, abacus, 1, b.h, b.from(chosen, v + 16), BEADS_Y, b.y0 + q * b.step, v + 16);
  copy(on, abacus, 1, 12, chosen ? 1 : 3, 187, rows[q], v + 16);
}
