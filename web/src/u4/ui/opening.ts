/**
 * opening.ts
 *
 * Ultima IV's opening as TITLE.EXE plays it (C_068C), piece by piece over a screen of EGA pixels: Lord British's
 * signature written dot by dot, "and", the line drawn, "Origin Systems Inc." rising from it, "present" coming down,
 * "Ultima IV" dissolving in (Gra_B), "Quest of the Avatar" opening from its middle, the box below unrolled from its
 * middle with the view of Britannia in it, and the daemon and the dragon coming down into the top corners as the view
 * begins to play. Each step yields the piece and how long to wait after it; a key, given back, cuts the piece short to
 * its last state and has every piece after drawn whole at once, as 1985's kbhit did. The screen ends as the title
 * whole (composeTitle), the creatures in their last frames and the view in the box.
 *
 * The waits are the port's: 1985 timed them by busy loops scaled to the machine (C_02A3, speed_info).
 */

import type { Indexed } from '../data/shapes.ts';
import type { TitleTables } from '../data/titleExe.ts';
import { TICK_MS } from '../../game/effects.ts';
import type { TitleView } from '../game/titleView.ts';
import {
  BAR,
  composeTitle,
  copy,
  creatureFrame,
  dot,
  PC_LAYOUT,
  SIGNATURE,
  VIEW_RECT,
  viewPicture,
  type TitleLayout,
} from './titlePicture.ts';

export type Piece = 'wait' | 'signature' | 'and' | 'line' | 'origin' | 'present' | 'ultima' | 'quest' | 'box' | 'creatures';

/** The pictures the opening draws from: TITLE.EGA, ANIMATE.EGA, and SHAPES.EGA's tiles for the view. */
export interface OpeningArt {
  title: Indexed;
  animate: Indexed;
  tiles: readonly Indexed[];
  /** How wide its lettering is (the PC's where none). */
  layout?: TitleLayout;
}

/** The port's waits, in ms (1985's u_delay(1, 1) a second; its busy loops the rest). */
const SECOND = 1000;
const SIGNATURE_DOT = 8;
const LINE_DOT = 7;
const RISE = 110;
const PASS = 35;
const QUEST = 90;
const UNROLL = 40;

/** The creatures' frames: 6 bytes by 32 rows, at bytes 0 and 34 of the screen's top. */
const FRAME_ROWS = 32;

/**
 * One pass `pass` (0-56) of Gra_B over "Ultima IV" (30 bytes by 45 rows, from byte 5 of row 34): its rows from the
 * bottom up, its bytes left to right; a byte with any pixel lit takes the generator's next number and shows those of
 * its pixels whose bit is set in `dissolve[pass + r]`, black the rest (GR_B_EGA).
 */
function dissolvePass(screen: Indexed, title: Indexed, t: TitleTables, pass: number, seed: [number, number]): void {
  for (let row = 44; row >= 0; row--) {
    const y = 34 + row;
    for (let b = 0; b < 30; b++) {
      const x0 = (5 + b) * 8;
      let lit = false;
      for (let i = 0; i < 8; i++) if (title.pixels[y * title.width + x0 + i]) lit = true;
      if (!lit) continue;
      // DL = cc + 0x1D (its carry c); DH = DL; DL = DL + cd + c; cc = DL; cd = DH.
      let dl = seed[0] + 0x1d;
      const carry = dl > 0xff ? 1 : 0;
      dl &= 0xff;
      const dh = dl;
      dl = (dl + seed[1] + carry) & 0xff;
      seed[0] = dl;
      seed[1] = dh;
      const mask = t.dissolve[pass + (dl & 7)];
      for (let i = 0; i < 8; i++)
        screen.pixels[y * screen.width + x0 + i] = mask & (0x80 >> i) ? title.pixels[y * title.width + x0 + i] : 0;
    }
  }
}

/**
 * C_068C over `screen` (320 by 200, black to begin): each yield the piece just drawn and the ms to wait before the
 * next step, given back true once a key has come. Returns how many of the creatures' frames were played (D_0036's
 * count: the title's own creatures go on from there).
 */
export function* openingSteps(
  screen: Indexed,
  art: OpeningArt,
  t: TitleTables,
  view: TitleView,
  rand: () => number,
): Generator<{ piece: Piece; ms: number }, number, boolean> {
  const { title, animate, tiles } = art;
  const layout = art.layout ?? PC_LAYOUT;
  let cut = false;
  const step = function* (piece: Piece, ms: number): Generator<{ piece: Piece; ms: number }, void, boolean> {
    if (!cut) cut = (yield { piece, ms }) === true;
  };
  yield* step('wait', SECOND);
  for (const [x, y] of t.signature) {
    dot(screen, x, y, SIGNATURE);
    dot(screen, x + 1, y, SIGNATURE);
    yield* step('signature', SIGNATURE_DOT);
  }
  yield* step('wait', SECOND);
  copy(screen, title, 4, 4, 19, 17, 17, 19); // "and"
  yield* step('and', 0);
  yield* step('wait', SECOND);
  for (let x = 86; x < 238; x++) {
    // (The CGA's line is its picture's own, every other pixel lit: layout.barInPicture.)
    if (layout.barInPicture) screen.pixels[31 * 320 + x] = title.pixels[31 * 320 + x];
    else dot(screen, x, 31, BAR);
    yield* step('line', LINE_DOT);
  }
  // "Origin Systems Inc.": its first rows first, just above the line, rising.
  for (let k = cut ? 9 : 1; k < 10; k++) {
    copy(screen, title, layout.origin, k, 9, 21, 30 - k, 9);
    yield* step('origin', RISE);
  }
  yield* step('wait', SECOND);
  if (!cut) {
    // "present", from the picture's top, coming down from row 33: its last rows first.
    for (let k = 1; k <= 5; k++) {
      copy(screen, title, 15, k, 14, 5 - k, 33, 14);
      yield* step('present', RISE);
    }
    yield* step('wait', SECOND);
    const seed: [number, number] = [...t.dissolveSeed];
    for (let pass = 0; pass < 57; pass++) {
      if (cut) pass = 56; // a key: its last pass at once
      dissolvePass(screen, title, t, pass, seed);
      yield* step('ultima', PASS);
    }
    yield* step('wait', SECOND);
  } else {
    copy(screen, title, 30, 45, 5, 34, 34, 5);
    copy(screen, title, 15, 5, 14, 0, 33, 14);
  }
  // "Quest of the Avatar", opening from its middle (row 86) up and down.
  for (let k = cut ? 6 : 1; k <= 6; k++) {
    copy(screen, title, layout.quest, k, 3, 81, 86 - k, 3);
    copy(screen, title, layout.quest, k, 3, 93 - k, 86, 3);
    yield* step('quest', QUEST);
  }
  // The box unrolled from its middle, the view's squares laid in it (Gra_C into the picture, then its middle copied).
  const box: Indexed = { ...title, pixels: title.pixels.slice() };
  for (let k = 1; k <= 20; k++) {
    if (cut) k = 20; // a key: the box whole at once (1985: loc_A = 20)
    view.animate(rand);
    const v = viewPicture(t.view, tiles, view.flow);
    for (let y = 0; y < v.height; y++)
      box.pixels.set(v.pixels.subarray(y * v.width, (y + 1) * v.width), (VIEW_RECT[1] + y) * 320 + VIEW_RECT[0]);
    copy(screen, box, k * 2, 96, 20 - k, 96, 96, 20 - k);
    yield* step('box', UNROLL);
  }
  // The creatures, their bottom rows first at the screen's top, coming down, a frame on each step; the view playing.
  let frames = 0;
  for (let k = 1; k <= FRAME_ROWS; k++) {
    if (cut) k = FRAME_ROWS; // a key: their whole frames at once, and no more (1985: loc_A = 32)
    for (const dragon of [false, true]) {
      const f = creatureFrame(animate, t, dragon, (dragon ? t.dragonFrames : t.daemonFrames)[frames]);
      copy(screen, f, 6, k, 0, FRAME_ROWS - k, 0, dragon ? 34 : 0);
    }
    frames++;
    for (let twice = 0; twice < 2; twice++) view.tick(rand);
    const v = viewPicture(view.squares, tiles, view.flow);
    copy(screen, v, 38, 80, 0, 0, VIEW_RECT[1], 1);
    yield* step('creatures', 2 * TICK_MS);
  }
  // The title whole about the box's inside and the creatures (composeTitle's "present" over the logo's top).
  const whole = composeTitle(title, t, layout);
  for (let y = 0; y < 200; y++)
    for (let x = 0; x < 320; x++) {
      const creature = y < FRAME_ROWS && (x < 48 || x >= 272);
      const inside = x >= VIEW_RECT[0] && x <= VIEW_RECT[2] && y >= VIEW_RECT[1] && y <= VIEW_RECT[3];
      if (!creature && !inside) screen.pixels[y * 320 + x] = whole.pixels[y * 320 + x];
    }
  return frames;
}
