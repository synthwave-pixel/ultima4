/**
 * dungeonView.ts
 *
 * The view below ground as the 1985 PC draws it (U4_3D.C): the four cells ahead and a wall beyond, in lines and
 * four-sided faces, the things and creatures as the look's own tiles scaled by depth. One renderer, table-driven (the
 * spec's Looks): a machine's geometry (the PC's: U4_3D.C:9-38, LineGeometry) and a look's inks (PC EGA: EGA.DRV's table
 * at 0x1F3 - green, blue, light grey). The walls' faces are told apart by colour, the faces ahead and those beside the
 * party in ink 1 or 2 by the facing's parity; doors, ladders and holes are ink 3.
 *
 * Gra_18, the face, is EGA.DRV's routine (0x0C14): a column at a time from x0 up to x1, its top and bottom stepped on
 * the bottom edge's error (both together: the PC's driver's own way, kept as the look), each column black where its
 * second colour is set, else OR'd with the first - which here never meets another colour but black.
 *
 * In Remastered the view is Ultima V's corridor instead (corridorView.ts, plan 8e); plan 10 draws the other machines'
 * lines (lineLook).
 */

import { remastered } from './enhanced.ts';
import { artTile } from './viewArt.ts';
import { UNSEEN } from './view.ts';
import { Colour } from '../../ui/colours.ts';
import { atDepth, cell, NORTH, SOUTH, seen } from './dungeon.ts';
import { corridorOf, drawCorridor } from './corridorView.ts';
import type { U4Game } from './game.ts';

/** U4_3D.C's tables, by depth 0-3 (the walls' also 4 and 5). */
export interface LineGeometry {
  wallX0: number[];
  wallX1: number[];
  wallY0: number[];
  wallY1: number[];
  lDoorX0: number[];
  lDoorX1: number[];
  rDoorX0: number[];
  rDoorX1: number[];
  doorY0: number[];
  doorY0p: number[];
  doorY1: number[];
  doorY1p: number[];
  /** The holes above (and a ladder up's top) and below: D_2DAC, D_2DB0, D_2DB4, D_2DB8; x D_2DBC-D_2DC8. */
  holeTopY0: number[];
  holeTopY1: number[];
  holeBotY0: number[];
  holeBotY1: number[];
  holeX0: number[];
  holeX0p: number[];
  holeX1: number[];
  holeX1p: number[];
  ladderX0: number[];
  ladderX1: number[];
  /** A ladder's three rungs, up (D_2DD4-D_2DDC) and down (D_2DE0-D_2DE8), each by depth. */
  upRungs: number[][];
  downRungs: number[][];
  /** C_AC23's things by depth: where a tile is drawn, and how big. */
  things: { x: number; y: number; w: number; h: number }[];
}

/** U4_3D.C:9-38 (D_2D74-D_2DEB, pinned against the player's AVATAR.EXE), C_AC23's boxes (Gra_01's widths: CGA_DRV.ASM). */
export const PC_LINES: LineGeometry = {
  wallX0: [0x08, 0x28, 0x48, 0x58, 0x5f, 0x00],
  wallX1: [0xb7, 0x97, 0x77, 0x67, 0x60, 0x00],
  wallY0: [0x08, 0x28, 0x48, 0x58, 0x5f, 0x00],
  wallY1: [0xb7, 0x97, 0x77, 0x67, 0x60, 0x00],
  lDoorX0: [0x08, 0x30, 0x4c, 0x5a],
  lDoorX1: [0x18, 0x40, 0x54, 0x5c],
  rDoorX0: [0xb7, 0x8f, 0x72, 0x64],
  rDoorX1: [0xa7, 0x7f, 0x6a, 0x62],
  doorY0: [0x34, 0x48, 0x56, 0x5a],
  doorY0p: [0x3d, 0x51, 0x5b, 0x5f],
  doorY1: [0xb7, 0x8f, 0x73, 0x65],
  doorY1p: [0xa7, 0x7f, 0x6b, 0x62],
  holeTopY0: [0x08, 0x30, 0x4c, 0x5a],
  holeTopY1: [0x18, 0x40, 0x54, 0x5d],
  holeBotY0: [0xb7, 0x8f, 0x73, 0x65],
  holeBotY1: [0xa7, 0x7f, 0x6b, 0x62],
  holeX0: [0x35, 0x48, 0x55, 0x5c],
  holeX0p: [0x3c, 0x50, 0x5a, 0x5d],
  holeX1: [0x8b, 0x78, 0x6a, 0x62],
  holeX1p: [0x83, 0x70, 0x65, 0x61],
  ladderX0: [0x48, 0x54, 0x5c, 0x5f],
  ladderX1: [0x77, 0x6b, 0x63, 0x60],
  upRungs: [
    [0x10, 0x38, 0x50, 0x5d],
    [0x30, 0x48, 0x56, 0x5e],
    [0x50, 0x58, 0x5c, 0x5f],
  ],
  downRungs: [
    [0xaf, 0x87, 0x6f, 0x62],
    [0x8f, 0x77, 0x69, 0x61],
    [0x6f, 0x67, 0x63, 0x60],
  ],
  // Gra_01(tile, row, y, x / 4, widening): 48 rows thrice each, 32 twice, the tile itself (Gra_02), 8 of every other row.
  things: [
    { x: 0x50, y: 0x70, w: 32, h: 48 },
    { x: 0x50, y: 0x68, w: 32, h: 32 },
    { x: 0x58, y: 0x60, w: 16, h: 16 },
    { x: 0x58, y: 0x60, w: 16, h: 8 },
  ],
};

/** A look's line view: its machine's geometry and its four inks (0 black). */
export interface LineLook {
  geometry: LineGeometry;
  inks: [number, number, number, number];
}

/** PC EGA: EGA.DRV's inks at 0x1F3 (green, blue, light grey), as Peer's dots (peer.ts VISION_COLOURS). */
export const PC_EGA: LineLook = { geometry: PC_LINES, inks: [Colour.black, Colour.green, Colour.blue, Colour.lightGray] };

/**
 * The look's line view: PC EGA's for every tile set that draws one (plan 10: the other machines') - Remastered draws
 * Ultima V's corridor (corridorView.ts), and its line view only where the corridor's sheet was not to be had, its
 * things then in Remastered's art (Painter.thing).
 */
export function lineLook(_g: U4Game): LineLook {
  return PC_EGA;
}

/** The view's box. */
const VIEW = [8, 8, 0xb7, 0xb7] as const;
const sign = (n: number): number => (n > 0 ? 1 : n < 0 ? -1 : 0);
/** The tiles: a chest, an orb, shallow water (a fountain), an altar; a field 0x44 + its kind; the creatures from 0x90. */
const CHEST = 0x3c;
const ORB = 0x4e;
const FOUNTAIN = 0x02;
const ALTAR = 0x4a;
const FIELD = 0x44;
const FIRST_CREATURE = 0x90;
/** A page off the screen to draw a tile on before it is scaled onto the view (Ultima IV's play uses none). */
const SCRATCH_PAGE = 1;

/** What the view draws on and with. */
class Painter {
  constructor(
    readonly g: U4Game,
    readonly look: LineLook,
    readonly roll: (mask: number) => number,
  ) {}
  get geo(): LineGeometry {
    return this.look.geometry;
  }

  /**
   * Gra_18 (EGA.DRV 0x0C14): the face from column x0 to x1 (not x1 itself), top y0 to y0p, bottom y1 to y1p, a column
   * at a time - black where `clear`, else ink `col`.
   */
  quad(x0: number, x1: number, y0: number, y1: number, y0p: number, y1p: number, col: number, clear = false): void {
    const d = this.g.draw;
    const sx = sign(x1 - x0);
    const st = sign(y0p - y0);
    const sb = sign(y1p - y1);
    const dx = Math.abs(x1 - x0);
    const db = Math.abs(y1p - y1);
    let err = dx >> 1;
    let [x, top, bottom] = [x0, y0, y1];
    if (!clear && col === 0) return; // OR'd with black: nothing
    d.pen = clear ? 0 : this.look.inks[col];
    do {
      d.line(x, top, x, bottom);
      x += sx;
      err -= db;
      if (err < 0) {
        top += st;
        bottom += sb;
        err += dx;
      }
    } while (x !== x1);
  }

  /** Gra_line in ink 3. */
  line(x0: number, y0: number, x1: number, y1: number): void {
    const d = this.g.draw;
    d.pen = this.look.inks[3];
    d.line(x0, y0, x1, y1);
  }

  /** C_A94A, C_AA29: the hole above, below, at depth `e`. */
  hole(e: number, above: boolean): void {
    const g = this.geo;
    const [a, b] = above ? [g.holeTopY0[e], g.holeTopY1[e]] : [g.holeBotY0[e], g.holeBotY1[e]];
    this.line(g.holeX0[e], a, g.holeX0p[e], b);
    this.line(g.holeX0[e] + 1, a, g.holeX0p[e] + 1, b);
    this.line(g.holeX0p[e] + 1, b, g.holeX1p[e], b);
    this.line(g.holeX1p[e], b, g.holeX1[e], a);
    this.line(g.holeX1p[e] - 1, b, g.holeX1[e] - 1, a);
    this.line(g.holeX1[e] - 1, a, g.holeX0[e] + 1, a);
  }

  /** C_AFB5 (up) and C_B0E9 (down): the hole, and the ladder - head-on (facing north or south) a pole, else its stiles and three rungs. */
  ladder(e: number, up: boolean): void {
    const g = this.geo;
    this.hole(e, up);
    const end = up ? g.holeTopY0[e] : g.holeBotY0[e];
    const facing = this.g.s.facing;
    if (facing === NORTH || facing === SOUTH) {
      this.line(0x5f, end, 0x5f, 0x5f);
      this.line(0x60, end, 0x60, 0x5f);
      return;
    }
    const [a, b] = up ? [end, 0x5e] : [0x5f, end];
    this.line(g.ladderX0[e], a, g.ladderX0[e], b);
    this.line(g.ladderX0[e] + 1, a, g.ladderX0[e] + 1, b);
    this.line(g.ladderX1[e], a, g.ladderX1[e], b);
    this.line(g.ladderX1[e] - 1, a, g.ladderX1[e] - 1, b);
    for (const rung of up ? g.upRungs : g.downRungs) this.line(g.ladderX0[e], rung[e], g.ladderX1[e], rung[e]);
  }

  /** The faces' inks: ahead (C_B21D, C_B25E, C_B29C) and beside (C_B2DA, C_B31B), by the facing's parity. */
  get aheadInk(): number {
    return (this.g.s.facing & 1) + 1;
  }
  get besideInk(): number {
    return (this.g.s.facing & 1 ? 0 : 1) + 1;
  }

  /** C_B21D: the face ahead at depth `e`. */
  front(e: number): void {
    const g = this.geo;
    this.quad(g.wallX0[e], g.wallX1[e] + 1, g.wallY0[e], g.wallY1[e], g.wallY0[e], g.wallY1[e], this.aheadInk);
  }

  /** C_B35C: a door ahead in the face at depth `e`: at depth 0 a doorway cut black, else the door in ink 3. */
  frontDoor(e: number): void {
    const g = this.geo;
    this.quad(g.wallX0[e + 1], g.wallX1[e + 1], g.wallY0[e + 1], g.wallY1[e], g.wallY0[e + 1], g.wallY1[e], e ? 3 : 0, e === 0);
  }

  /** C_B47A, C_B418: what is beside depth `e`, left then right - an opening's far face, or the corridor's side (a door in it). */
  sides(e: number): void {
    const g = this.geo;
    const s = this.g.s;
    for (const side of [-1, 1]) {
      const [x, y] = this.at(e, side);
      const kind = cell(this.g, s.z, x, y) >> 4;
      const [x0, x1] = side < 0 ? [g.wallX0[e], g.wallX0[e + 1]] : [g.wallX1[e], g.wallX1[e + 1]];
      if (kind <= 0xb) {
        this.quad(x0, x1, g.wallY0[e + 1], g.wallY1[e + 1], g.wallY0[e + 1], g.wallY1[e + 1], this.aheadInk);
        continue;
      }
      this.quad(x0, x1, g.wallY0[e], g.wallY1[e], g.wallY0[e + 1], g.wallY1[e + 1], this.besideInk);
      if (kind === 0xc || kind === 0xd)
        if (side < 0) this.quad(g.lDoorX0[e], g.lDoorX1[e], g.doorY0[e], g.doorY1[e], g.doorY0p[e], g.doorY1p[e], 3);
        else this.quad(g.rDoorX0[e], g.rDoorX1[e], g.doorY0[e], g.doorY1[e], g.doorY0p[e], g.doorY1p[e], 3);
    }
  }

  /** C_AF36: the cell at depth `e`, `side` cells to the right (-1 left). */
  at(e: number, side: number): [number, number] {
    return atDepth(this.g, e, side);
  }

  /** C_A7F2: a field's face at depth `e` filled with its tile (0x44 + its kind), a view cell at a time. */
  field(e: number, c: number): void {
    const g = this.geo;
    const n = (g.wallX1[e] - g.wallX0[e] + 1) >> 4;
    const [cx, cy] = [(g.wallX0[e] - 8) >> 4, (g.wallY0[e] - 8) >> 4];
    const tile = artTile(this.g, FIELD | (c & 3));
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) this.g.draw.tile(tile, cx + k, cy + r);
  }

  /**
   * C_AC23: `tile` drawn at depth `e`'s box, scaled as Gra_01 widens and narrows it. In Remastered without its corridor
   * (its sheet not to be had) the tile in Remastered's art, over black: the art at Ultima IV's numbers would draw Ultima
   * V's tiles.
   */
  thing(e: number, tile: number): void {
    const fx = this.g.p.fx;
    const { x, y, w, h } = this.geo.things[e];
    const art = remastered(this.g);
    const [t, ground] = art ? [art.tileOf[tile], art.tileOf[UNSEEN]] : [tile, undefined];
    const draw = (px: number, py: number): void => (ground === undefined ? fx.tilePx(t, px, py) : fx.tilePx(t, px, py, ground));
    if (w === 16 && h === 16) return draw(x, y);
    fx.page(SCRATCH_PAGE);
    draw(0, 0);
    fx.page(0);
    fx.transferScaled?.(SCRATCH_PAGE, 0, 0, 0, 15, 15, x, y, w, h);
  }

  /** C_B4DF: the walls, ladders, holes, doors and fields of the four cells ahead, and the wall beyond. */
  walls(): void {
    const s = this.g.s;
    for (let e = 0; e <= 3; e++) {
      const [x, y] = this.at(e, 0);
      const c = cell(this.g, s.z, x, y);
      switch (c & 0xf0) {
        case 0x30:
          this.ladder(e, false);
          this.ladder(e, true);
          this.sides(e);
          break;
        case 0x10:
          this.ladder(e, true);
          this.sides(e);
          break;
        case 0x20:
          this.ladder(e, false);
          this.sides(e);
          break;
        case 0x50:
        case 0x60:
          this.hole(e, (c & 0xf0) === 0x50);
          this.sides(e);
          break;
        case 0xc0:
          this.front(e);
          this.frontDoor(e);
          if (e) return;
          break;
        case 0xd0:
          this.front(e);
          this.frontDoor(e);
          return;
        case 0xa0:
          this.field(e, c);
          return;
        case 0xe0:
        case 0xf0:
          this.front(e);
          return;
        default:
          this.sides(e);
      }
    }
    const [x, y] = this.at(4, 0);
    if (cell(this.g, s.z, x, y) >> 4 >= 0xe) this.front(4);
  }

  /**
   * C_ADEF, C_AD6A, C_AB08: the first thing or creature down the four cells - a creature (its mark) as its tile and
   * `frame`; a chest, an orb, a fountain, an altar; a trap's glint (one draw in 64: rocks the hole above, a pit the hole
   * below; the winds none); stopped by a field (its face already drawn), a wall, a door ahead (not one underfoot), a room.
   */
  things(frame: number): void {
    const s = this.g.s;
    for (let e = 0; e <= 3; e++) {
      const [x, y] = this.at(e, 0);
      const c = cell(this.g, s.z, x, y);
      const kind = c & 0xf0;
      if (c & 0x0f && kind !== 0x80 && kind !== 0x90 && kind !== 0xa0 && kind < 0xd0)
        return this.thing(e, FIRST_CREATURE + (c & 0x0f) * 4 - 4 + frame);
      const tile = { 0x40: CHEST, 0x70: ORB, 0x90: FOUNTAIN, 0xb0: ALTAR }[kind];
      if (tile !== undefined) return this.thing(e, tile);
      if (kind === 0x80 && c & 0x0f && this.roll(0x3f) === 0) this.hole(e, (c & 0x0f) < 8);
      if (kind === 0xa0) return;
      if (kind >= 0xc0 && (e !== 0 || c >= 0xd0)) return;
    }
  }
}

/**
 * The cells the view shows (C_B4DF's walk, as Painter.walls draws it): each depth's cell as far as the walk goes, the
 * two beside it where it draws them (a passage's sides, an opening's), and the wall beyond at depth 4 where it is drawn
 * - not in the corridor, which draws no wall there (corridorView.ts). None in the dark. What the dungeon map keeps as
 * seen (decision 7: levelMap.ts).
 */
export function shownCells(g: U4Game): [number, number][] {
  const s = g.s;
  if (s.flying === 0) return [];
  const out: [number, number][] = [];
  for (let e = 0; e <= 3; e++) {
    const here = atDepth(g, e, 0);
    out.push(here);
    const kind = cell(g, s.z, ...here) & 0xf0;
    if (kind === 0xc0) {
      if (e) return out;
      continue; // a doorway underfoot: the walk goes on through it
    }
    if (kind >= 0xd0 || kind === 0xa0) return out; // a room, a wall or secret door, a field: its face ends it
    out.push(atDepth(g, e, -1), atDepth(g, e, 1));
  }
  const beyond = atDepth(g, 4, 0);
  if (!corridorOf(g) && cell(g, s.z, ...beyond) >> 4 >= 0xe) out.push(beyond);
  return out;
}

/** A creature's mark in cell `c` (1-15), or 0: not a trap's, a fountain's or a field's low nibble, nor a door's, room's or wall's. */
function markIn(c: number): number {
  const kind = c & 0xf0;
  return kind !== 0x80 && kind !== 0x90 && kind !== 0xa0 && kind < 0xd0 ? c & 0x0f : 0;
}

/**
 * The creatures the view shows, the nearest first, each its cell and tile: in the corridor every creature in the cells
 * straight ahead at depths 1-3 as far as the walk goes (Ultima V's contents draws each cell's, behind a thing too);
 * in the line view C_ADEF's first thing down the four cells, if it is a creature (as Painter.things draws it) - none
 * behind a thing, a field, a wall, a door ahead or a room. None in the dark.
 */
export function shownCreatures(g: U4Game): { x: number; y: number; tile: number }[] {
  const s = g.s;
  if (s.flying === 0) return [];
  const corridor = corridorOf(g) !== null;
  const out: { x: number; y: number; tile: number }[] = [];
  for (let e = 0; e <= 3; e++) {
    const [x, y] = atDepth(g, e, 0);
    const c = cell(g, s.z, x, y);
    const kind = c & 0xf0;
    if (corridor) {
      if (kind === 0xa0 || kind >= 0xd0 || (kind === 0xc0 && e > 0)) break;
      if (e > 0 && markIn(c)) out.push({ x, y, tile: FIRST_CREATURE + markIn(c) * 4 - 4 });
      continue;
    }
    if (markIn(c)) return [{ x, y, tile: FIRST_CREATURE + markIn(c) * 4 - 4 }];
    if (kind === 0x40 || kind === 0x70 || kind === 0x90 || kind === 0xb0 || kind === 0xa0) return [];
    if (kind >= 0xc0 && (e !== 0 || c >= 0xd0)) return [];
  }
  return out;
}

/** The creature the view shows nearest (shownCreatures' first): its cell and its tile, or null. */
export function sightedCreature(g: U4Game): { x: number; y: number; tile: number } | null {
  return shownCreatures(g)[0] ?? null;
}

/**
 * C_B61C, C_B4DF, C_ADEF: the view below drawn - cleared (Gra_10), and with light the walls and then the first thing or
 * creature ahead; `frame` a creature's (0-3), `roll` the glint's dice. In Remastered Ultima V's corridor instead
 * (corridorView.ts). The cells it shows are kept for the map (shownCells).
 */
export function drawDungeon(g: U4Game, frame: number, roll: (mask: number) => number): void {
  const d = g.draw;
  d.pen = 0;
  d.fill(...VIEW);
  const corridor = corridorOf(g);
  if (corridor) drawCorridor(g, corridor, frame, roll);
  else if (g.s.flying !== 0) {
    const p = new Painter(g, lineLook(g), roll);
    p.walls();
    p.things(frame);
  }
  // What it shows, kept for the dungeon map (decision 7).
  seen(
    g,
    shownCells(g).map(([x, y]) => [g.s.z, x, y] as const),
  );
}
