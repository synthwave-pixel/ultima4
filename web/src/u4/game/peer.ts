/**
 * peer.ts
 *
 * A gem's map (U4_PEER.C): CMD_Peer spends a gem ("Peer at a Gem!", "What?" with none) and shows the place from above
 * (C_C403) - in Britannia the 32x32 squares the game holds about the party (C_26B6's window), in a town its map - each
 * square a cell of 4x4 dots by its tile's class (C_B9EF, D_2F72 read from AVATAR.EXE), the party's square flashing,
 * till a key is pressed. The View spell shows the same (SPL_View). In a dungeon, the level (C_C23B: dungeonVision).
 * Both 1985 versions alike (the Apple II's TMAP.s draws the same 32x32 cells).
 */

import { Colour } from '../../ui/colours.ts';
import { enhanced } from './enhanced.ts';
import type { U4Game } from './game.ts';
import { paid } from './karma/engine.ts';
import { logMark } from './karma/tint.ts';
import { playSetPiece } from './music.ts';
import { inWindow, windowAt, type Window } from './wanderers.ts';
import { cell, seen } from './dungeon.ts';
import { U4_OWN } from '../ui/fonts.ts';

/** EGA.DRV's colours for Gra_dot's 1-3 (its table at 0x1F3): green, blue, light grey (the decompile's "white"). */
export const VISION_COLOURS = [0, Colour.green, Colour.blue, Colour.lightGray];

/** C_B9EF's dots for each class 1-11, [row, column] in the square's cell, and their colour (1-3). */
// prettier-ignore
const PATTERNS: [number, [number, number][]][] = [
  [0, []],
  /* 1 grass */ [1, [[0, 1], [1, 3], [2, 1], [3, 3]]],
  /* 2 forest */ [1, [[0, 3], [1, 1], [2, 3], [3, 1], [0, 1], [1, 3], [2, 1], [3, 3]]],
  /* 3 lava */ [2, [[0, 0], [1, 0], [2, 0], [3, 0], [0, 2], [1, 2], [2, 2], [3, 2]]],
  /* 4 castle, bridge */ [3, [[0, 0], [0, 1], [0, 2], [0, 3], [3, 0], [3, 1], [3, 2], [3, 3]]],
  /* 5 town, dungeon */ [3, [[1, 1], [2, 1], [1, 2], [2, 2]]],
  /* 6 shrine */ [3, [[1, 0], [2, 0], [1, 3], [2, 3], [0, 0], [0, 1], [0, 2], [0, 3], [3, 0], [3, 1], [3, 2], [3, 3]]],
  /* 7 mountain */ [3, Array.from({ length: 16 }, (_, i): [number, number] => [i >> 2, i & 3])],
  /* 8 hill */ [3, [[0, 0], [1, 0], [0, 1], [1, 1], [2, 2], [3, 2], [2, 3], [3, 3]]],
  /* 9 brush */ [1, [[0, 1], [1, 1], [2, 1], [0, 3], [2, 3], [3, 3]]],
  /* 10 shallows */ [2, [[0, 0], [2, 0], [1, 2], [3, 2]]],
  /* 11 water */ [2, [[0, 0], [2, 2]]],
];
/** Class 12, deep water: one dot, its row by the square's column (C_B9EF's `2*(loc_C&1)`). */
const DEEP = 12;
/** The tiles from 0x80 (the creatures, in a town's map) are drawn as a town's square. */
const AS_TOWN = 5;

/** MK_COORD: a square's dot (`sub`, 0-3) in EGA pixels, the 32 cells in the middle of the view. */
const at = (square: number, sub: number): number => (square + 8) * 4 + sub;

/** What the gem's map needs of the play screen: the view drawn again, Britannia's window about the party. */
export interface VisionView {
  draw(): void;
  window?(): Window;
}

/** C_B9EF: the view cleared (Gra_10), each of `map`'s 32x32 squares drawn as its class's dots. */
export function drawVision(g: U4Game, map: Uint8Array): void {
  const d = g.draw;
  const classes = g.data.exe.items.peer.classes;
  d.pen = 0;
  d.fill(8, 8, 0xb7, 0xb7);
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 32; x++) {
      const t = map[y * 32 + x];
      const cls = t < 0x80 ? classes[t] : AS_TOWN;
      if (cls === DEEP) {
        d.pen = VISION_COLOURS[3];
        d.plot(at(x, 2), at(y, 2 * (x & 1)));
        continue;
      }
      const [colour, dots] = PATTERNS[cls] ?? PATTERNS[0];
      d.pen = VISION_COLOURS[colour];
      for (const [r, c] of dots) d.plot(at(x, c), at(y, r));
    }
}

/**
 * C_B9EF's wait: `map` shown till a key is pressed, the party's square (if shown) flashing - in Retro a column of its
 * cell at a time, as Gra_dot_XOR flashed it; in Enhanced the whole cell, as Ultima V's viewGem - then the view again.
 */
export async function showVision(g: U4Game, view: VisionView, map: Uint8Array, party: [number, number] | null): Promise<void> {
  drawVision(g, map);
  let n = 0;
  const whole = enhanced(g);
  const flash = (): void => {
    if (!party) return;
    const [x, y] = party;
    // Enhanced: the whole cell, put back and shown again each fourth idle (Ultima V's look.ts viewGem) - 1985's
    // one column at a time was a speck hard to find.
    if (whole) {
      if (n++ % 4 === 0) g.draw.invert(at(x, 0), at(y, 0), at(x, 3), at(y, 3));
      return;
    }
    const col = at(x, n++ & 3);
    g.draw.invert(col, at(y, 0), col, at(y, 3));
  };
  flash();
  // C_B9EF's u_kbflush: a key pressed before it (a P held, typed on) does not end the map unseen.
  g.p.breakHolds?.();
  g.p.flushKeys();
  await g.p.waitKey(flash);
  view.draw();
}

/** C_C23B's text cells: 22 by 22, from column and row 1 (the view's pixels 8-183); the party's at 11, 11. */
const VISION_CELLS = 22;
const PARTY_CELL = 11;
/** Ultima IV's own glyph for the party on the level's map. */
const PARTY_GLYPH = 0x01;

/**
 * C_C23B: the dungeon's level from above - the view cleared, the party's glyph at text cell (11, 11), and a flood out
 * from it through every cell but walls, each of the eight round a cell drawn as its kind's glyph (D_2FF2, Ultima IV's
 * own font) at its text cell, walls drawn but not passed, the level repeated as it wraps (22 cells across, 8 a level);
 * a key ends it. (1985's stack of 600 never fills: every start cell of every level checked, the audit.) Every cell
 * drawn is marked seen and found on the dungeon map (decision 7: levelMap.ts), its traps and secret doors shown there.
 */
export async function dungeonVision(g: U4Game, view: VisionView): Promise<void> {
  const s = g.s;
  const glyphs = g.data.exe.dungeon.peerGlyphs;
  const t = g.text;
  const was = t.current;
  const d = g.draw;
  d.pen = 0;
  d.fill(8, 8, 0xb7, 0xb7);
  t.select(0);
  t.font = U4_OWN;
  const put = (col: number, row: number, glyph: number): void => {
    t.moveTo(col, row);
    g.printChar(glyph);
  };
  const done = new Set<number>([PARTY_CELL * 32 + PARTY_CELL]);
  put(PARTY_CELL, PARTY_CELL, PARTY_GLYPH);
  const flooded: [number, number, number][] = [[s.z, s.x, s.y]];
  const stack: [number, number, number, number][] = [[PARTY_CELL, PARTY_CELL, s.x, s.y]];
  while (stack.length) {
    const [col, row, x, y] = stack.pop()!;
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++) {
        if (!(dx | dy)) continue;
        const [c, r] = [col + dx, row + dy];
        if (c < 1 || c > VISION_CELLS || r < 1 || r > VISION_CELLS || done.has(r * 32 + c)) continue;
        const [cx, cy] = [(x + dx) & 7, (y + dy) & 7];
        const at = cell(g, s.z, cx, cy);
        put(c, r, glyphs[at >> 4]);
        flooded.push([s.z, cx, cy]); // drawn: on the map, a wall too
        if ((at & 0xf0) === 0xf0) continue;
        done.add(r * 32 + c);
        stack.push([c, r, cx, cy]);
      }
  }
  t.font = 0;
  t.select(was);
  seen(g, flooded, true); // the whole flood, its traps and secret doors found (decision 7)
  g.p.breakHolds?.();
  g.p.flushKeys();
  await g.p.waitKey(() => {});
  view.draw();
}

/**
 * C_C403: the place the party is in from above - a town's map as it stands, or Britannia's window about the party
 * (read afresh about it where a balloon has drifted out of the one held). In a dungeon, its level (C_C23B).
 */
export async function vision(g: U4Game, view: VisionView): Promise<void> {
  const s = g.s;
  playSetPiece(g, 'peer'); // the Apple II's shrine tune over the map, a gem's or the View spell's (do_view; music.ts)
  if (g.inDungeon) return dungeonVision(g, view);
  if (g.town) return showVision(g, view, g.town.map, [s.x, s.y]);
  let w = view.window?.() ?? windowAt(s.x, s.y);
  if (!inWindow(w, s.x, s.y)) w = windowAt(s.x, s.y);
  const map = new Uint8Array(1024);
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 32; x++) map[y * 32 + x] = g.world[((w.y * 16 + y) & 0xff) * 256 + ((w.x * 16 + x) & 0xff)];
  await showVision(g, view, map, [(s.x - w.x * 16) & 0xff, (s.y - w.y * 16) & 0xff]);
}

/** CMD_Peer: "Peer at a Gem!" and the map, a gem spent; with none, "Peer at What?". */
export async function peer(g: U4Game, view: VisionView, say: (text: string) => void): Promise<void> {
  const t = g.data.exe.items;
  if (g.s.gems === 0) {
    say(`${t.peer.lines.peerAt} ${t.common.what}`);
    return;
  }
  const since = logMark(g);
  say(`${t.peer.lines.peerAt} ${t.peer.lines.aGem}`);
  g.s.gems--;
  paid(g, 'a:peer', say, since); // a gem first peered into (karma/engine.ts)
  await vision(g, view);
}
