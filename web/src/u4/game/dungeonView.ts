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
import { PC_EGA, type LineGeometry, type LineLook } from './lineLooks.ts';
import { atDepth, cell, creatureMark, NORTH, SOUTH, seen } from './dungeon.ts';
import { corridorOf, drawCorridor } from './corridorView.ts';
import { PERIOD_LOOKS } from '../ui/periodLooks.ts';
import type { U4Game } from './game.ts';

export { PC_CGA, PC_EGA, PC_LINES, PC_VGA, type LineGeometry, type LineLook } from './lineLooks.ts';

/**
 * The look's line view, in either interface: its row's (periodLooks.ts PERIOD_LOOKS) - PC EGA's for a look with none.
 * Remastered draws Ultima V's corridor (corridorView.ts), and PC EGA's line view only where the corridor's sheet was
 * not to be had, its things then in Remastered's art (Painter.thing).
 */
export function lineLook(g: U4Game): LineLook {
  return PERIOD_LOOKS[g.options.tiles]?.line ?? PC_EGA;
}

/** The view's box. */
const VIEW = [8, 8, 0xb7, 0xb7] as const;
const sign = (n: number): number => (n > 0 ? 1 : n < 0 ? -1 : 0);
/** 'columns' walls' default: a face's columns lit by its ink's parity, the two faces' apart (the Apple's patterns a, b). */
const byParity = (x: number, ink: number): boolean => ((x + ink) & 1) === 0;

/**
 * The view's own dice, for what a look draws at random (a field's dots): never the game's, so no look changes a roll.
 * A small generator of its own (xorshift), going on from draw to draw.
 */
let viewSeed = 0x2545f491;
function viewDie(): number {
  viewSeed ^= viewSeed << 13;
  viewSeed ^= viewSeed >>> 17;
  viewSeed ^= viewSeed << 5;
  return viewSeed >>> 0;
}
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
   * at a time - black where `clear`, else ink `col`. A look whose walls are 'columns' (the Apple's, the C64's) lights
   * only the columns its `lit` says of a face's (inks 1 and 2); its doors (ink 3) and a doorway cleared are whole.
   */
  quad(x0: number, x1: number, y0: number, y1: number, y0p: number, y1p: number, col: number, clear = false): void {
    if (this.look.lastColumn && x1 !== x0) x1 += sign(x1 - x0); // the C64's draw_wall draws x1 too, its edges' ends there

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
    const lit = !clear && (col === 1 || col === 2) && this.look.walls === 'columns' ? (this.look.lit ?? byParity) : null;
    // The Apple's draw_wall: each edge on its own, reaching its end at the last column drawn (x1 is not).
    const apart = this.look.edges === 'apart' && dx > 0;
    const span = Math.max(dx - 1, 1);
    do {
      if (apart)
        [top, bottom] = [
          y0 + st * Math.round((Math.abs(y0p - y0) * Math.abs(x - x0)) / span),
          y1 + sb * Math.round((db * Math.abs(x - x0)) / span),
        ];
      if (!lit || lit(x, col)) d.line(x, top, x, bottom);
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
    const { x: cx, y: cy } = g.centre;
    if (facing === NORTH || facing === SOUTH) {
      this.line(cx, end, cx, cy);
      this.line(cx + 1, end, cx + 1, cy);
      return;
    }
    const [a, b] = up ? [end, cy - 1] : [cy, end];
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
    // Its right edge drawn: by the walk past it (Gra_18's), or as the walk's last column (draw_wall's).
    const x1 = this.look.lastColumn ? g.wallX1[e] : g.wallX1[e] + 1;
    this.quad(g.wallX0[e], x1, g.wallY0[e], g.wallY1[e], g.wallY0[e], g.wallY1[e], this.aheadInk);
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

  /**
   * A field's face at depth `e`, kind `c & 3` (poison, energy, fire, sleep), as the look draws it: C_A7F2's, its tile
   * (0x44 + its kind) over the face a view cell at a time (the PC's); random dots of its kind's ink on its kind's
   * columns, new each draw (the Apple's render_field); its kind's colour filling the box (the C64's).
   */
  field(e: number, c: number): void {
    const g = this.geo;
    const kind = c & 3;
    const look = this.look;
    if (look.field === 'tile') {
      const n = (g.wallX1[e] - g.wallX0[e] + 1) >> 4;
      const [cx, cy] = [(g.wallX0[e] - 8) >> 4, (g.wallY0[e] - 8) >> 4];
      const tile = artTile(this.g, FIELD | kind);
      for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) this.g.draw.tile(tile, cx + k, cy + r);
      return;
    }
    const [x0, y0, x1, y1] = look.fieldBox?.(e) ?? [g.wallX0[e], g.wallY0[e], g.wallX1[e], g.wallY1[e]];
    const d = this.g.draw;
    d.pen = look.fieldInks?.[kind] ?? look.inks[3];
    // In lines and dots, not a fill: the framebuffer shows those in the skin's ink (lineInk), a fill in the EGA's own.
    if (look.field === 'colour') {
      for (let y = y0; y <= y1; y++) d.line(x0, y, x1, y);
      return;
    }
    const lit = look.dotLit ?? ((x: number, k: number): boolean => (x & 1) === (k & 1));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (lit(x, kind) && viewDie() & 1) d.plot(x, y);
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
    const [t, ground] = art ? [art.tileOf[tile], art.tileOf[UNSEEN]] : [this.look.thingTile?.(tile) ?? tile, undefined];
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
    // A field's own sides drawn in the corridor (corridorView.ts), not in the line view (its face fills it).
    if (kind === 0xa0 && corridorOf(g)) out.push(atDepth(g, e, -1), atDepth(g, e, 1));
    if (kind >= 0xd0 || kind === 0xa0) return out; // a room, a wall or secret door, a field: its face ends it
    out.push(atDepth(g, e, -1), atDepth(g, e, 1));
  }
  const beyond = atDepth(g, 4, 0);
  if (!corridorOf(g) && cell(g, s.z, ...beyond) >> 4 >= 0xe) out.push(beyond);
  return out;
}

/** The eight cells round the party, wrapping, where there is light to see them; none in the dark. */
function roundParty(g: U4Game): [number, number][] {
  if (g.s.flying === 0) return [];
  const out: [number, number][] = [];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx | dy) out.push([(g.s.x + dx) & 7, (g.s.y + dy) & 7]);
  return out;
}

const markIn = creatureMark;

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
 * (corridorView.ts). `look` the line view's, the look chosen's (lineLook) unless given (a dev page's, a test's), its inks shown
 * through the look's skin meanwhile (fx.viewInk). The cells it shows are kept for the map (shownCells).
 */
export function drawDungeon(g: U4Game, frame: number, roll: (mask: number) => number, look: LineLook = lineLook(g)): void {
  const d = g.draw;
  const corridor = corridorOf(g);
  // The line view's inks as the look's skin shows them (Skin.ink), while it is drawn: none for PC EGA's, its own.
  if (!corridor) g.p.fx.viewInk?.(true);
  try {
    d.pen = 0;
    d.fill(...VIEW);
    if (corridor) drawCorridor(g, corridor, frame);
    else if (g.s.flying !== 0) {
      const p = new Painter(g, look, roll);
      p.walls();
      p.things(frame);
    }
  } finally {
    if (!corridor) g.p.fx.viewInk?.(false);
  }
  // What it shows, kept for the dungeon map (decision 7), and with light the eight round the party, the diagonals the
  // view never faces too (the owner's, 2026-12-11) - in the dark they are felt, not kept (game/dungeonMap.ts).
  seen(
    g,
    [...shownCells(g), ...roundParty(g)].map(([x, y]) => [g.s.z, x, y] as const),
  );
}
