/**
 * peer.ts
 *
 * A gem's map (U4_PEER.C): CMD_Peer spends a gem ("Peer at a Gem!", "What?" with none) and shows the place from above
 * (C_C403) - in Britannia the 32x32 squares the game holds about the party (C_26B6's window), in a town its map - each
 * square a cell of 4x4 dots by its tile's class (C_B9EF, D_2F72 read from AVATAR.EXE), the party's square flashing,
 * till a key is pressed. The View spell shows the same (SPL_View). In a dungeon 1985 draws the level (C_C23B): plan 7.
 * Both 1985 versions alike (the Apple II's TMAP.s draws the same 32x32 cells).
 */

import { Colour } from '../../ui/colours.ts';
import type { U4Game } from './game.ts';
import { inWindow, windowAt, type Window } from './wanderers.ts';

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
 * C_B9EF's wait: `map` shown till a key is pressed, the party's square (if shown) flashing a column of its cell at a
 * time, as Gra_dot_XOR flashed it; then the view again.
 */
export async function showVision(g: U4Game, view: VisionView, map: Uint8Array, party: [number, number] | null): Promise<void> {
  drawVision(g, map);
  let n = 0;
  const flash = (): void => {
    if (!party) return;
    const [x, y] = party;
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

/** The dungeon's level from above (C_C23B): plan 7's. */
async function dungeonVision(): Promise<void> {}

/**
 * C_C403: the place the party is in from above - a town's map as it stands, or Britannia's window about the party
 * (read afresh about it where a balloon has drifted out of the one held). In a dungeon, plan 7's.
 */
export async function vision(g: U4Game, view: VisionView): Promise<void> {
  const s = g.s;
  if (g.inDungeon) return dungeonVision();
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
  say(`${t.peer.lines.peerAt} ${t.peer.lines.aGem}`);
  g.s.gems--;
  await vision(g, view);
}
