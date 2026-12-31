/**
 * peer.ts
 *
 * A gem's map (U4_PEER.C): CMD_Peer spends a gem ("Peer at a Gem!", "What?" with none) and shows the place from above
 * (C_C403) - in Britannia the 32x32 squares the game holds about the party (C_26B6's window), in a town its map - each
 * square a cell of 4x4 dots by its tile's class (C_B9EF, D_2F72 read from AVATAR.EXE), the party's square flashing,
 * till a key is pressed. The View spell shows the same (SPL_View). In a dungeon, the level (C_C23B: dungeonVision).
 * Both 1985 versions alike (the Apple II's TMAP.s draws the same 32x32 cells).
 */

import { eased } from '../../game/settings.ts';
import { Colour } from '../../ui/colours.ts';
import { enhanced, remastered } from './enhanced.ts';
import type { U4Game } from './game.ts';
import { paid } from './karma/engine.ts';
import { logMark } from './karma/tint.ts';
import { playSetPiece } from './music.ts';
import { inWindow, windowAt, type Window } from './wanderers.ts';
import { cell, seen } from './dungeon.ts';
import { drawDungeonMap, dungeonMapSource } from '../../game/dungeonMap.ts';
import { gemSight, SEEN } from './levelMap.ts';
import { artTile, groundNear, U4_GROUNDS } from './viewArt.ts';
import { U4_OWN } from '../ui/fonts.ts';
import { readCharset } from '../data/shapes.ts';
import { keepGemView } from './britFog.ts';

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

/** What showed the party the map, named under it in Modern and Story. */
export type Vision = 'gem' | 'spell' | 'telescope';
const VISION_NAMES: Record<Vision, string> = { gem: 'Gem', spell: 'View spell', telescope: 'Telescope' };

/** The frame round the picture in Modern and Story (Ultima V's look.ts GEM_FRAME), half a character out from it. */
const FRAME: [number, number, number, number] = [0x1c, 0x1c, 0xa3, 0xa3];
/** The text row of the picture's name, and the view's columns it is centred in (Ultima V's). */
const CAPTION_ROW = 21;
const VIEW_COLUMNS = [1, 22] as const;
const GRASS = 0x04;

/** Who stands on the map by square (y * 32 + x): the tile each is drawn as. */
export type Figures = ReadonlyMap<number, number>;

/** One square of 1985's dots: `t`'s class's pattern in its colour. */
function dots(g: U4Game, x: number, y: number, t: number): void {
  const d = g.draw;
  const cls = t < 0x80 ? g.data.exe.items.peer.classes[t] : AS_TOWN;
  if (cls === DEEP) {
    d.pen = VISION_COLOURS[3];
    d.plot(at(x, 2), at(y, 2 * (x & 1)));
    return;
  }
  const [colour, pattern] = PATTERNS[cls] ?? PATTERNS[0];
  d.pen = VISION_COLOURS[colour];
  for (const [r, c] of pattern) d.plot(at(x, c), at(y, r));
}

/**
 * Square (x, y) of `map` in Remastered's art (Ultima V's viewGem in its Standard look): cleared, the ground round a thing
 * that stands laid under it (viewArt.ts groundNear), the thing, and `figure` over it. False where the look has no such
 * art, and only the clearing is done.
 */
function tiled(g: U4Game, map: Uint8Array, x: number, y: number, figure?: number): boolean {
  const d = g.draw;
  const icon = (t: number): boolean => d.icon?.(artTile(g, t), at(x, 0), at(y, 0), 4) ?? false;
  d.pen = 0;
  d.fill(at(x, 0), at(y, 0), at(x, 3), at(y, 3));
  const t = map[y * 32 + x];
  if (!U4_GROUNDS.has(t)) {
    const near = (dx: number, dy: number): number | undefined => {
      const [nx, ny] = [x + dx, y + dy];
      return nx < 0 || ny < 0 || nx > 31 || ny > 31 ? undefined : map[ny * 32 + nx];
    };
    if (!icon(groundNear(t, near, GRASS))) return false;
  }
  if (!icon(t)) return false;
  if (figure !== undefined) icon(figure);
  return true;
}

/**
 * C_B9EF: the view cleared (Gra_10), each of `map`'s 32x32 squares drawn as its class's dots - or, in Remastered, as its
 * own tile shrunk (Ultima V's viewGem). `figures` stand over their squares: in the art, or 1985's look a yellow dot
 * (Ultima V's). Whether the art drew it.
 */
export function drawVision(g: U4Game, map: Uint8Array, figures: Figures = new Map(), art = remastered(g) !== null): boolean {
  const d = g.draw;
  d.pen = 0;
  d.fill(8, 8, 0xb7, 0xb7);
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 32; x++) {
      const figure = figures.get(y * 32 + x);
      if (art) {
        if (tiled(g, map, x, y, figure)) continue;
        return drawVision(g, map, figures, false); // the look drew no art (its sheet not had): 1985's dots for all
      }
      dots(g, x, y, map[y * 32 + x]);
      if (figure !== undefined) {
        d.pen = Colour.brightYellow;
        d.fill(at(x, 1), at(y, 1), at(x, 2), at(y, 2));
      }
    }
  return art;
}

/** `name` on the caption row, centred under the picture (Ultima V's look.ts gemCaption). */
function caption(g: U4Game, name: string): void {
  const t = g.text;
  const was = t.current;
  const [first, last] = VIEW_COLUMNS;
  t.select(0);
  t.moveTo(first + ((last - first + 1 - name.length) >> 1), CAPTION_ROW);
  for (const ch of name) g.printChar(ch.charCodeAt(0));
  t.select(was);
}

/**
 * C_B9EF's wait: `map` shown till a key is pressed, the party's square (if shown) flashing - in Retro a column of its
 * cell at a time, as Gra_dot_XOR flashed it; in Enhanced the whole cell, as Ultima V's viewGem, and in Remastered the
 * party's own figure blinking on its square - then the view again. Modern and Story frame the picture and name `how`
 * under it (Ultima V's); `figures` are who stands there (vision).
 */
export async function showVision(
  g: U4Game,
  view: VisionView,
  map: Uint8Array,
  party: [number, number] | null,
  how: Vision = 'gem',
  figures: Figures = new Map(),
): Promise<void> {
  const d = g.draw;
  const art = drawVision(g, map, figures);
  const whole = enhanced(g);
  // Framed and named by the rules, as Ultima V's: Modern and Story on either screen, Classic 1985's bare picture.
  const framed = eased(g.options);
  if (framed) {
    d.pen = Colour.blue;
    const [x1, y1, x2, y2] = FRAME;
    d.line(x1, y1, x2, y1);
    d.line(x1, y2, x2, y2);
    d.line(x1, y1, x1, y2);
    d.line(x2, y1, x2, y2);
    d.chromeBox?.(FRAME);
    caption(g, VISION_NAMES[how]);
  }
  let n = 0;
  let shown = false;
  const flash = (): void => {
    if (!party) return;
    const [x, y] = party;
    if (art) {
      // Remastered: the party's own figure on its square, taken off and put back each fourth idle.
      if (n++ % 4 !== 0) return;
      shown = !shown;
      tiled(g, map, x, y, shown ? g.s.transport : figures.get(y * 32 + x));
      return;
    }
    // Enhanced: the whole cell, put back and shown again each fourth idle (Ultima V's look.ts viewGem) - 1985's
    // one column at a time was a speck hard to find.
    if (whole) {
      if (n++ % 4 === 0) d.invert(at(x, 0), at(y, 0), at(x, 3), at(y, 3));
      return;
    }
    const col = at(x, n++ & 3);
    d.invert(col, at(y, 0), col, at(y, 3));
  };
  flash();
  // C_B9EF's u_kbflush: a key pressed before it (a P held, typed on) does not end the map unseen.
  g.p.breakHolds?.();
  g.p.flushKeys();
  await g.p.waitKey(flash);
  if (framed) d.chromeBox?.(null);
  view.draw();
}

/**
 * Who stands in the map's 32x32 squares from (ox, oy) (the port's, Ultima V's gemFigures; Modern and Story): the
 * creatures, townsfolk and the craft left about (1985's NPC table, as the view lays them: view.ts layThings), each as the
 * frame it shows now. Not the party's own square, drawn apart. None in Classic.
 */
function standing(g: U4Game, ox: number, oy: number, party: [number, number]): Figures {
  const out = new Map<number, number>();
  if (!eased(g.options)) return out;
  const m = g.monsters;
  for (let i = m.tile.length - 1; i >= 0; i--) {
    if (!m.tile[i]) continue;
    const [x, y] = [(m.x[i] - ox) & 0xff, (m.y[i] - oy) & 0xff];
    if (x < 32 && y < 32 && !(x === party[0] && y === party[1])) out.set(y * 32 + x, m.tile[i]);
  }
  return out;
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
 * a key ends it. (1985's stack of 600 never fills: every start cell of every level checked, the audit.) Retro draws
 * 1985's symbols; Enhanced the level in the map's tiles. Story and Modern keep the rock it reached on the dungeon map
 * (levelMap.ts), as Ultima V's gem; Classic keeps nothing.
 */
export async function dungeonVision(g: U4Game, view: VisionView): Promise<void> {
  const s = g.s;
  // C_C23B's flood: from the party's cell to the eight round each, on through all but rock, `VISION_CELLS` a side
  // about the party - each cell reached with where it lies in the picture.
  const reached: { col: number; row: number; x: number; y: number; at: number }[] = [];
  const done = new Set<number>([PARTY_CELL * 32 + PARTY_CELL]);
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
        reached.push({ col: c, row: r, x: cx, y: cy, at });
        if ((at & 0xf0) === ROCK) continue;
        done.add(r * 32 + c);
        stack.push([c, r, cx, cy]);
      }
  }
  if (dungeonMapSource(g)?.standard()) await gemInTiles(g, reached);
  else await gemInSymbols(g, reached);
  // As Ultima V's gem (its dungeon.ts dungeonView; the owner's, 2026-12-10): in Story and Modern the rock it reached kept
  // on the map, the shape of the level and not what is in it - a secret door left a gap; in Classic nothing.
  if (eased(g.options))
    seen(
      g,
      reached.filter((c) => (c.at & 0xf0) === ROCK).map((c) => [s.z, c.x, c.y] as const),
    );
  view.draw();
}

/** Rock (0xF0): where the gem's flood stops. */
const ROCK = 0xf0;

/**
 * The CGA's four as EGA colours the CGA look's ink (ui/skins.ts) draws in them: cyan, magenta, white - its magenta from
 * the EGA's reds and magentas, its bright magenta being its light grey.
 */
const CGA_AS_EGA = [0, 11, 5, 15];
/** Each charset's colour for each symbol, by the game's files and the charset read. */
const symbolColours = new WeakMap<object, Map<'ega' | 'cga', Uint8Array>>();

/**
 * The colour Retro's gem draws symbol `glyph` in (playtest F28; the owner's, 2026-12-18): the one 1985's charset gives
 * it - the PC's CGA its own, the EGA and the looks that borrow the PC's symbols (Upgrade VGA, the C64's, the Sharp's)
 * the EGA's, the party red and an orb blue among grey - or null for the text's own: the Apples', one colour, as the
 * Apple drew. The text's own too where a charset gives none.
 */
function symbolColour(g: U4Game, glyph: number): number | null {
  const look = g.options.tiles;
  if (look === 'apple2' || look === 'apple2e' || look === 'apple2c') return null;
  const kind = look === 'pc-cga' ? 'cga' : 'ega';
  let byKind = symbolColours.get(g.data.files);
  if (!byKind) symbolColours.set(g.data.files, (byKind = new Map<'ega' | 'cga', Uint8Array>()));
  let colours = byKind.get(kind);
  if (!colours) {
    colours = Uint8Array.from(readCharset(g.data.files, kind), (c) => c.pixels.find((v) => v !== 0) ?? 0);
    byKind.set(kind, colours);
  }
  const c = colours[glyph] ?? 0;
  return c === 0 ? null : kind === 'cga' ? CGA_AS_EGA[c & 3] : c;
}

/** 1985's (Retro's): the flood in C_C23B's symbols, the party's own in the middle, till a key. */
async function gemInSymbols(g: U4Game, reached: readonly { col: number; row: number; at: number }[]): Promise<void> {
  const glyphs = g.data.exe.dungeon.peerGlyphs;
  const t = g.text;
  const was = t.current;
  const d = g.draw;
  d.pen = 0;
  d.fill(8, 8, 0xb7, 0xb7);
  t.select(0);
  t.font = U4_OWN;
  const fg = t.win.fg;
  const put = (col: number, row: number, glyph: number): void => {
    t.moveTo(col, row);
    t.win.fg = symbolColour(g, glyph) ?? fg;
    g.printChar(glyph);
  };
  put(PARTY_CELL, PARTY_CELL, PARTY_GLYPH);
  for (const c of reached) put(c.col, c.row, glyphs[c.at >> 4]);
  t.win.fg = fg;
  t.font = 0;
  t.select(was);
  await gemKey(g);
}

/**
 * Enhanced's (the owner's, 2026-12-10): the flood as the whole-level map draws the level, in its tiles, the party in the
 * middle (game/dungeonMap.ts) - the cells the gem reached its sight, the map's own record untouched - till a key. Drawn
 * half that map's size, so that all 22 squares a side of the flood are on it (the owner's, 2026-12-31).
 */
async function gemInTiles(g: U4Game, reached: readonly { col: number; row: number; x: number; y: number }[]): Promise<void> {
  const cells = new Uint8Array(64);
  cells[(g.s.y & 7) * 8 + (g.s.x & 7)] = SEEN;
  const squares = new Set<number>([PARTY_CELL * 32 + PARTY_CELL]);
  for (const c of reached) {
    cells[c.y * 8 + c.x] = SEEN;
    squares.add(c.row * 32 + c.col);
  }
  const was = g.options.dungeonView;
  gemSight(g, { cells, reached: (i, j) => squares.has((PARTY_CELL + j) * 32 + PARTY_CELL + i) });
  g.options.dungeonView = 'full';
  try {
    // The map shows the view small beside it from the page off the screen, which the play screen keeps only with the
    // whole level's map chosen (play.ts refresh): else that page held anything, a shake's Britannia among them.
    if (was !== 'full') g.p.fx.transfer(0, 1, 8, 8, 0xb7, 0xb7);
    drawDungeonMap(g);
    await gemKey(g);
  } finally {
    g.options.dungeonView = was;
    gemSight(g, null);
  }
}

/** The gem's picture held till a key, any held key let go first. */
async function gemKey(g: U4Game): Promise<void> {
  g.p.breakHolds?.();
  g.p.flushKeys();
  await g.p.waitKey(() => {});
}

/**
 * C_C403: the place the party is in from above - a town's map as it stands, or Britannia's window about the party
 * (read afresh about it where a balloon has drifted out of the one held). In a dungeon, its level (C_C23B).
 */
export async function vision(g: U4Game, view: VisionView, how: Vision = 'gem'): Promise<void> {
  const s = g.s;
  playSetPiece(g, 'peer'); // the Apple II's shrine tune over the map, a gem's or the View spell's (do_view; music.ts)
  if (g.inDungeon) return dungeonVision(g, view);
  // Story and Modern keep the mountains and walls it shows on the map, as Ultima V's gem (britFog.ts keepGemView).
  const keep = eased(g.options);
  if (g.town) {
    const party: [number, number] = [s.x, s.y];
    if (keep) keepGemView(g.fog, g.town.map, 0, 0, { location: s.location, floor: g.town.floor });
    return showVision(g, view, g.town.map, party, how, standing(g, 0, 0, party));
  }
  let w = view.window?.() ?? windowAt(s.x, s.y);
  if (!inWindow(w, s.x, s.y)) w = windowAt(s.x, s.y);
  const map = new Uint8Array(1024);
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 32; x++) map[y * 32 + x] = g.world[((w.y * 16 + y) & 0xff) * 256 + ((w.x * 16 + x) & 0xff)];
  const party: [number, number] = [(s.x - w.x * 16) & 0xff, (s.y - w.y * 16) & 0xff];
  if (keep) keepGemView(g.fog, map, w.x * 16, w.y * 16);
  await showVision(g, view, map, party, how, standing(g, w.x * 16, w.y * 16, party));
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
