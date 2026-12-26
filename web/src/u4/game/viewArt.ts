/**
 * viewArt.ts
 *
 * Ultima IV's 11x11 view as the look draws it (docs/u4-remastered-audit.md section 2.11). 1985 lays each creature,
 * thing and the party over the map's square (view.ts layThings) and draws the square it makes; the PC EGA look and
 * Retro draw those squares as they are. Remastered draws Ultima V's art by the map of plan 8c (remastered.ts tileOf),
 * as Ultima V's own view does (world.ts drawView): a figure lifted off its ground over the map's own square, a thing
 * that stands over the ground round it (Ultima V's groundAround, in Ultima IV's tiles), and every square given its
 * place on the map - the squares round it in the art's numbers - so that the shores, the woods and the worn earth are
 * painted between squares by Ultima V's own painters.
 */

import { DEFAULT_APPEARANCE, TRADE_FIGURE } from '../../game/appearance.ts';
import type { Dressing, Figure, Place, ViewCell } from '../../game/io.ts';
import { ASLEEP_ART, FIREPLACE_ART, WINDOW_ART, type U4Remastered } from '../ui/remastered.ts';

export { ASLEEP_ART, FIREPLACE_ART, WINDOW_ART };
import { ABYSS_MOUTH, WHIRLPOOL } from './abyssMouth.ts';
import { memberDressing } from './dressing.ts';
import { lyingHere } from './asleep.ts';
import { dungeonLight } from './corridorView.ts';
import { enhanced, remastered } from './enhanced.ts';
import type { U4Game } from './game.ts';
import { shipField } from './battle.ts';
import { ON_FOOT } from './move.ts';
import { UNSEEN } from './view.ts';
import { isHearth, isPost, isWindow } from './look.ts';
import { lavaRamp } from '../ui/lavaWhirl.ts';

/** The view's side in squares. */
const SIDE = 11;

/** The party on foot as it is shown (Ultima V's partyOnFoot): its leader alone, or its leader and a line behind. */
export interface PartyShown {
  style: 'one' | 'line';
  figures: Figure[];
  /** The squares the leader came through, the nearest first (the line's), on the map. */
  trail: readonly { x: number; y: number }[];
}

/** What a view shows (play.ts): 1985's squares, and what lies under them. */
export interface ViewScene {
  /** The squares as 1985 draws them: the map's, the creatures, things and party laid on them, what is unseen UNSEEN. */
  shown: Uint8Array;
  /** The map's own squares under them (before C_3960 laid anything); null where the view has none apart. */
  ground: Uint8Array | null;
  /** The map's square at (x, y) of the view, beyond the view too (a place's five by five); null where there is no map. */
  terrain: ((x: number, y: number) => number) | null;
  /** Place.map: 0 Britannia, 2 a fight's or a still field, 0x100 + location * 4 + floor a town's. */
  map: number;
  /** The view's top left on the map (Britannia's, a town's); null on a field. */
  origin: { x: number; y: number } | null;
  /** The map's size where it wraps round (Britannia), else 0. */
  wrap: number;
  /** Which map: a new one starts every glide afresh. */
  scene: string;
  /** Who stands on each square of the view that walks (y * 11 + x): a creature's slot, a fight's foe or member. */
  movers: Map<number, string>;
  /** The party on foot, where it is drawn as its members; null where 1985's tile is drawn. */
  party: PartyShown | null;
  /** Figures drawn in place of 1985's tile on their squares (y * 11 + x), over the map's: a fight's members, dressed (their tiles the art's). */
  figures?: Map<number, Figure> | undefined;
}

/** The Avatar's own walking figure's cells, in the art's numbers: the player's look in them is the Avatar's alone. */
const AVATAR_FIGURE: ReadonlySet<number> = new Set([0x14c, 0x14d, 0x14e, 0x14f]);
/** How anyone else in that figure is dressed: the default look (as before the mirror, plan 8g). */
const PLAIN: Dressing = { look: { ...DEFAULT_APPEARANCE, figure: TRADE_FIGURE }, lady: false };

/** The grounds things stand on (Ultima V's GROUNDS, world.ts): swamp, grass, brush, the tiled, brick and wooden floors. */
export const U4_GROUNDS: ReadonlySet<number> = new Set([0x03, 0x04, 0x05, 0x16, 0x3e, 0x3f]);
/** Brush has its bushes drawn in: under a thing that stands, it is the grass it grows in. */
const BARE: Readonly<Record<number, number>> = { 0x05: 0x04 };
/** A dungeon's mouth stands in the mountainside, whatever is before it. */
const MOUTH = 0x09;
const MOUNTAINS = 0x08;
const GRASS = 0x04;
/** The brick wall of a dungeon's rooms and corridor fields (DNG0-6.CON, the rooms' maps). */
const WALL = 0x7f;
/** A room's secret door (TIL_49): drawn as a wall, the map leaving a gap. */
const SECRET_DOOR = 0x49;
/** The pillar (0x30): the posts in Lord British's moat drawn as it. */
const PILLAR = 0x30;
const BRICK = 0x3e;
/** The moongate rising and risen (C_39BA's gate tile). */
const GATE = 0x40;
const GATE_RISEN = 0x43;

/**
 * A ship's hull's ends (SHIP*.CON): plan 8f's new art draws the hull alone, its sea lifted off, so the sea round the
 * ship is drawn under them - Remastered's own water, rolling as the rest - not the deck beside them.
 */
const HULL_ENDS: ReadonlySet<number> = new Set([0x31, 0x32, 0x33, 0x34]);
/** The waters, deep to shallow. */
const WATERS: readonly number[] = [0x00, 0x01, 0x02];
const WATER = 0x01;
const WATER_GROUNDS: ReadonlySet<number> = new Set(WATERS);

/** The water most of the squares round a hull's end show (those beside counting twice those at its corners), else the water. */
function seaNear(at: (dx: number, dy: number) => number | undefined): number {
  const votes = new Map<number, number>();
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) {
      const v = dx || dy ? at(dx, dy) : undefined;
      if (v !== undefined && WATERS.includes(v)) votes.set(v, (votes.get(v) ?? 0) + (dx && dy ? 1 : 2));
    }
  let [best, most] = [WATER, 0];
  for (const [v, n] of votes) if (n > most) [best, most] = [v, n];
  return best;
}

/** The ground of `grounds` most of the squares round show, those beside counting twice those at the corners; `otherwise` where none does. */
function mostNear(at: (dx: number, dy: number) => number | undefined, grounds: ReadonlySet<number>, otherwise: number): number {
  const votes = new Map<number, number>();
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) {
      const v = dx || dy ? at(dx, dy) : undefined;
      if (v === undefined || !grounds.has(v)) continue;
      const bare = BARE[v] ?? v;
      votes.set(bare, (votes.get(bare) ?? 0) + (dx && dy ? 1 : 2));
    }
  let [best, most] = [otherwise, 0];
  for (const [v, n] of votes) if (n > most) [best, most] = [v, n];
  return best;
}

/**
 * Ultima V's groundAmong in Ultima IV's tiles: the ground under a thing `t` (`at(dx, dy)` the square that far from it,
 * undefined off the view) - the mountains under a dungeon's mouth, the sea under a hull's end (seaNear), else the ground
 * most of the squares round it show, those beside it counting twice those at its corners, brush as its grass; where no
 * land ground is round it and water is more than half of what is (2026-11-23: the ankh in Lord British's pool), the
 * water most round it show; else `otherwise`. So a thing beside a little water among mountains or hills (the Shrine of
 * Compassion, review) keeps the place's own ground, as do the coast's towns, shrines and woods.
 */
export function groundNear(t: number, at: (dx: number, dy: number) => number | undefined, otherwise: number): number {
  if (t === MOUTH) return MOUNTAINS;
  if (HULL_ENDS.has(t)) return seaNear(at);
  return mostNear(at, U4_GROUNDS, inWater(at) ? mostNear(at, WATER_GROUNDS, otherwise) : otherwise);
}

/** Whether water is more than half of the squares round (those beside counting twice those at the corners: of 12). */
function inWater(at: (dx: number, dy: number) => number | undefined): boolean {
  let wet = 0;
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && WATER_GROUNDS.has(at(dx, dy) ?? -1)) wet += dx && dy ? 1 : 2;
  return wet > 6;
}

/** TIL_38: Ultima IV's one sleeper - a town's or inn's bed with its sleeper, a member asleep, a body on a room's floor. */
const SLEEPER = 0x38;
/** ashoreOf below ground, by the art: the sleeper remains, rotted. */
const belowOf = new WeakMap<U4Remastered, Uint16Array>();

/**
 * How the view's squares map to the art (2026-11-23): on a ship's field (battle.ts shipField) the hull's pieces are the
 * ship's (tileOf); everywhere else - a town's or castle's pool, the Abyss's rooms - the stone they are ashore (ashoreOf).
 * Below ground the sleeper on a room's floor is remains: Ultima V's body asleep, rotted (U4Remastered.remains).
 */
export function sceneTiles(g: U4Game, r: U4Remastered): Uint16Array {
  if (shipField(g.battle)) return r.tileOf;
  if (!g.inDungeon) return r.ashoreOf;
  let below = belowOf.get(r);
  if (!below) {
    below = r.ashoreOf.slice();
    below[SLEEPER] = r.remains;
    belowOf.set(r, below);
  }
  return below;
}

/** A member asleep, in Remastered: Ultima V's body asleep, undressed (a companion's colours are for the figure standing). */
const ASLEEP_FIGURE: Figure = { tile: ASLEEP_ART, tint: 0, dress: null };

/**
 * The camp's sleepers in Remastered (camp.ts holeUp): each square where `shown` has the sleeper over the camp's
 * `ground`, Ultima V's body asleep; none outside Remastered (1985's sleeper drawn).
 */
export function campFigures(g: U4Game, shown: Uint8Array, ground: Uint8Array): Map<number, Figure> | undefined {
  if (!remastered(g)) return undefined;
  const out = new Map<number, Figure>();
  shown.forEach((t, i) => t === SLEEPER && ground[i] !== SLEEPER && out.set(i, ASLEEP_FIGURE));
  return out;
}

/** The Avatar's tile (TIL_1F), as SHRINE.CON seats the Avatar before the altar. */
const AVATAR_TILE = 0x1f;

/**
 * A shrine's Avatar in Remastered (shrine.ts): the square where `shown` seats the Avatar, Ultima V's Avatar walking in
 * place as out in Britannia (partyFigures; a play-test of 2026-12-09: the Avatar stood still in a shrine); none outside
 * Remastered (1985's Avatar has no frames).
 */
export function shrineFigures(g: U4Game, shown: Uint8Array, walk: PartyWalk): Map<number, Figure> | undefined {
  if (!remastered(g)) return undefined;
  const p = g.s.members[0];
  const out = new Map<number, Figure>();
  shown.forEach(
    (t, i) =>
      t === AVATAR_TILE &&
      out.set(i, { tile: AVATAR_FRAMES[walk.frame(0)], tint: FIGURE_TINT[p.status] ?? 0, dress: memberDressing(g, 0) }),
  );
  return out;
}

/** What a shrine's `shown` stands on: its own squares, the grass of the seat where the Avatar is (else drawn under the figure). */
export const shrineGround = (shown: Uint8Array): Uint8Array => shown.map((t) => (t === AVATAR_TILE ? GRASS : t));

/** The art's number for Ultima IV's tile `t`: Remastered's (U4Remastered.tileOf), else `t` itself. */
export function artTile(g: U4Game, t: number): number {
  const r = remastered(g);
  return r ? r.tileOf[t] : t;
}

/**
 * The squares round a square in the art's numbers, for the art's painters (Place.around): `at(dx, dy)` Ultima IV's tile
 * that far from it. Ultima V's maps hold no figure, and its painters read a map's tile (below 0x100): a square the art
 * draws as a figure or in a cell of its own (a chest, a stand-in) is given as the ground near it (`otherwise` where
 * none round it is one).
 */
export function aroundOf(r: Pick<U4Remastered, 'tileOf'>, at: (dx: number, dy: number) => number, otherwise: number): Uint8Array {
  const around = new Uint8Array(25);
  for (let dy = -2; dy <= 2; dy++)
    for (let dx = -2; dx <= 2; dx++) {
      const t = at(dx, dy);
      const a = r.tileOf[t];
      around[(dy + 2) * 5 + dx + 2] = a <= 0xff ? a : r.tileOf[groundNear(t, (ex, ey) => at(dx + ex, dy + ey), otherwise)];
    }
  return around;
}

/**
 * How a square of a scene of Britannia's (`at`, Ultima IV's tile at a square, beyond the scene its edge's) is drawn in
 * Remastered: its art, the ground under a thing, its place (Britannia's, map 0) - the title's view (title.ts) and the
 * mirror's (mirror.ts). Without Remastered, 1985's tile and no place.
 */
export function sceneSquare(
  g: U4Game,
  at: (x: number, y: number) => number,
  x: number,
  y: number,
): { tile: number; ground: number | undefined; place: Place | undefined } {
  const t = at(x, y);
  const near = (dx: number, dy: number): number => at(x + dx, y + dy);
  const ground = U4_GROUNDS.has(t) ? undefined : artTile(g, groundNear(t, near, GRASS));
  const r = remastered(g);
  return { tile: artTile(g, t), ground, place: r ? { map: 0, x, y, around: aroundOf(r, near, GRASS) } : undefined };
}

/** Whether view square (x, y) lies under something over the view (g.covers): not drawn (Ultima V's world.ts covered). */
function covered(g: U4Game, x: number, y: number): boolean {
  if (g.covers.size === 0) return false;
  const [x1, y1] = [8 + x * 16, 8 + y * 16];
  for (const [a, b, c, e] of g.covers.values()) if (x1 <= c && x1 + 15 >= a && y1 <= e && y1 + 15 >= b) return true;
  return false;
}

/** How Remastered draws the squares of `v`: each square's tile, ground, floor and place in the art's numbers. */
class Squares {
  /** The ground a thing stands on where none round it is one: the town's brick floor, else grass. */
  private readonly otherwise: number;
  /** The light a fight's walls are drawn in below ground (corridorView.ts dungeonLight: the audit's call); 0 above. */
  private readonly light: number;
  /** The art's numbers for this scene's tiles (sceneTiles: the hull a ship's only on a ship's field). */
  readonly tileOf: Uint16Array;

  constructor(
    private readonly g: U4Game,
    private readonly r: U4Remastered,
    private readonly v: ViewScene,
  ) {
    this.otherwise = v.map >= 0x100 ? BRICK : GRASS;
    this.light = dungeonLight(g);
    this.tileOf = sceneTiles(g, r);
  }

  private art(t: number): number {
    return this.tileOf[t];
  }

  /** The map's square at view (x, y): the terrain's, else the view's own (off it, none). */
  private mapAt(x: number, y: number): number | undefined {
    const v = this.v;
    if (v.terrain) return v.terrain(x, y);
    if (x < 0 || y < 0 || x >= SIDE || y >= SIDE) return undefined;
    return (v.ground ?? v.shown)[y * SIDE + x];
  }

  /** The ground under thing `t` at view (x, y), in Ultima IV's tiles. */
  private near(t: number, x: number, y: number): number {
    return groundNear(t, (dx, dy) => this.mapAt(x + dx, y + dy), this.otherwise);
  }

  /** Where view square (x, y) is, with the squares round it (aroundOf), for the art's painters; none without a map. */
  place(x: number, y: number): Place | undefined {
    const { terrain, origin, wrap, map } = this.v;
    if (!terrain) return undefined;
    const around = aroundOf(this, (dx, dy) => terrain(x + dx, y + dy), this.otherwise);
    const at = (o: number, n: number): number => (wrap ? (o + n) & (wrap - 1) : o + n);
    return { map, x: origin ? at(origin.x, x) : x, y: origin ? at(origin.y, y) : y, around };
  }

  /** Square (x, y) without whoever stands there, as Draw.tile takes it (for smooth motion's glide): the map's own square. */
  bare(x: number, y: number): NonNullable<ViewCell['bare']> {
    const v = this.v;
    const i = y * SIDE + x;
    const under = v.ground?.[i] ?? v.shown[i];
    const ground = U4_GROUNDS.has(under) ? undefined : this.art(this.near(under, x, y));
    return { tile: this.art(under), ground, place: this.place(x, y) };
  }

  /** Square (x, y) drawn: 1985's `shown` over the map's own square, or as it stands; `figure` in place of it. */
  draw(x: number, y: number, figure?: Figure): void {
    const d = this.g.draw;
    const v = this.v;
    const i = y * SIDE + x;
    const shown = v.shown[i];
    if (shown === UNSEEN) return d.tile(this.art(UNSEEN), x, y);
    const place = this.place(x, y);
    const base = v.ground?.[i];
    if (figure) {
      // A member over the map's square, as Ultima V's drawView draws the party's and its line's: dressed, tinted.
      const under = base ?? shown;
      const floor = U4_GROUNDS.has(under) ? undefined : this.art(this.near(under, x, y));
      if (figure.dress) d.dressAs?.(figure.dress);
      d.tile(figure.tile, x, y, this.art(under), place, figure.tint, floor);
      if (figure.dress) d.dressAs?.(null);
      return;
    }
    if (shown >= GATE && shown <= GATE_RISEN) {
      const rows = this.r.rows(shown) ?? 16;
      if (rows < 16) return d.moongate(rows, 'grass', x, y);
      return d.tile(this.art(shown), x, y, this.art(base ?? GRASS), place);
    }
    // Another drawn in the Avatar's own figure (a druid, tinker, paladin or ranger: the art map's 0x14C-0x14F) wears
    // the default look, not the one the player made at the mirror, which StandardArt.setAppearance puts in those cells.
    const plain = AVATAR_FIGURE.has(this.art(shown));
    if (plain) d.dressAs?.(PLAIN);
    if (base !== undefined && shown !== base) {
      // A figure on the map's square: the square its ground, and under a ground that is itself a thing (a forest) the
      // ground round it.
      const floor = U4_GROUNDS.has(base) ? undefined : this.art(this.near(base, x, y));
      d.tile(this.art(shown), x, y, this.art(base), place, 0, floor);
    } else {
      // A wall below ground (a room's, a corridor fight's) in the dungeon's light - a room's secret door too, a wall to
      // the eye, never white among the violet (playtest F26).
      const tint = shown === WALL || shown === SECRET_DOOR ? this.light : 0;
      // What 1985 builds of a borrowed tile in a town, drawn as that thing (the owner's, 2026-12-08): a castle's window
      // (its table, look.ts isWindow) as Ultima V's window, the posts in Lord British's moat (isPost) as the pillar, his
      // hearth (a campfire, isHearth) as Ultima V's fireplace. Not below ground: a room's campfire at its rock's foot,
      // Despise's board in its cross of walls, are as they are.
      const at = (dx: number, dy: number): number | undefined => this.mapAt(x + dx, y + dy);
      const town = this.v.map >= 0x100;
      const tile =
        town && isWindow(at) ? WINDOW_ART : town && isPost(at) ? this.art(PILLAR) : town && isHearth(at) ? FIREPLACE_ART : this.art(shown);
      d.tile(tile, x, y, U4_GROUNDS.has(shown) ? undefined : this.art(this.near(shown, x, y)), place, tint);
    }
    if (plain) d.dressAs?.(null);
  }
}

/**
 * The figures drawn in place of 1985's tiles (Ultima V's drawView): the fight's members, and the party on foot - its
 * leader on its square, and in a line those who walk behind it (lineMembers) on the squares the leader came through,
 * each where it is in sight and nobody else stands (the party's own square is the leader's).
 */
function figuresOf(v: ViewScene, followers: Map<number, string>): Map<number, Figure> {
  const out = new Map(v.figures ?? []);
  const party = v.party;
  if (!party?.figures.length) return out;
  out.set(5 * SIDE + 5, party.figures[0]);
  if (party.style !== 'line' || !v.origin) return out;
  party.trail.forEach((at, k) => {
    const f = party.figures[k + 1];
    const [x, y] = [at.x - v.origin!.x, at.y - v.origin!.y];
    if (!f || x < 0 || y < 0 || x >= SIDE || y >= SIDE) return;
    const i = y * SIDE + x;
    const shown = v.shown[i];
    if (out.has(i) || shown === UNSEEN || (v.ground && shown !== v.ground[i])) return;
    out.set(i, f);
    followers.set(i, `f${k}`);
  });
  return out;
}

/**
 * The view's squares drawn (but those under g.covers), as the look draws them; in Enhanced, what moves told to the
 * screen for Smooth motion (Ultima V's drawView: Draw.viewBegin, viewMarks, viewDrawn) - each creature's, foe's and
 * member's square by who stands there, the party's own, the line's, each with the square bare of them.
 */
export function drawSquares(g: U4Game, v: ViewScene, marks?: () => void): void {
  const d = g.draw;
  const r = remastered(g);
  const smooth = enhanced(g);
  const squares = r ? new Squares(g, r, v) : null;
  const followers = new Map<number, string>();
  const figures = figuresOf(v, followers);
  const cells: ViewCell[] = [];
  const mouth = mouthInView(g, v);
  if (smooth) d.viewBegin?.();
  for (let y = 0; y < SIDE; y++)
    for (let x = 0; x < SIDE; x++) {
      if (covered(g, x, y)) continue;
      const i = y * SIDE + x;
      const figure = figures.get(i);
      if (i === mouth && !figure && (v.ground?.[i] ?? v.shown[i]) === v.shown[i]) {
        // The open mouth, nothing on it: the look's whirlpool turned to lava (abyssMouth.ts).
        const whirl = WHIRLPOOL + (g.mouthFrame & 1);
        const tile = r ? r.tileOf[whirl] : whirl;
        const ground = r ? r.tileOf[LAVA] : undefined;
        const place = squares?.place(x, y);
        if (d.lavaWhirl) d.lavaWhirl(tile, x, y, ground, place, r ? undefined : lavaRamp(g.options.tiles));
        else d.tile(tile, x, y, ground, place);
      } else if (squares) squares.draw(x, y, figure);
      // (A member in a state's tint, as Ultima V's line is drawn in every look: world.ts drawView.)
      else if (figure) d.tile(figure.tile, x, y, undefined, undefined, figure.tint);
      else d.tile(v.shown[i], x, y);
      if (!smooth) continue;
      const bare = (): NonNullable<ViewCell['bare']> =>
        squares?.bare(x, y) ?? { tile: v.ground?.[i] ?? v.shown[i], ground: undefined, place: undefined };
      const mover = v.movers.get(i);
      const follower = followers.get(i);
      // In Remastered, the walker drawn again alone for Smooth motion (ViewCell.figure, the art's figureOnly): its pixels
      // those drawn, not those unlike the ground - a black outline on black ground kept (Ultima V's #83).
      const alone = squares ? () => squares.draw(x, y, figure) : undefined;
      if (i === 5 * SIDE + 5 && v.origin) cells[i] = { party: true, bare: bare(), figure: alone };
      else if (follower) cells[i] = { follower, bare: bare(), figure: alone };
      else if (mover) cells[i] = { mover, bare: bare(), figure: alone };
    }
  // A fight's marks over the squares (`marks`: fightShow.ts fightMarks), kept off a glide's picture (Draw.viewMarks).
  if (!smooth) return marks?.();
  d.viewMarks?.();
  marks?.();
  d.viewDrawn?.({ scene: v.scene, origin: v.origin, wrap: v.wrap, cells, covered: g.covers.size > 0 });
}

const LAVA = 0x4c;

/** The open Abyss mouth's square in view `v` (y * 11 + x), in Enhanced; -1 where it is shut, out of sight or Retro. */
function mouthInView(g: U4Game, v: ViewScene): number {
  if (!enhanced(g) || !g.mouthOpen || v.map !== 0 || !v.origin || !v.wrap) return -1;
  const x = (ABYSS_MOUTH[0] - v.origin.x) & (v.wrap - 1);
  const y = (ABYSS_MOUTH[1] - v.origin.y) & (v.wrap - 1);
  return x < SIDE && y < SIDE ? y * SIDE + x : -1;
}

/**
 * Ultima V's partyOnFoot for Ultima IV: how the party on foot is drawn in the Enhanced interface - in Britannia its
 * leader alone, walking ('one'), in Remastered (every other look draws the Avatar, as its computer did); in a town its
 * leader and up to three behind in a line ('line', lineMembers), in any look. Null for 1985's own tile: aboard, mounted, Retro.
 */
export function partyOnFoot(g: U4Game): 'one' | 'line' | null {
  if (!enhanced(g) || g.s.transport !== ON_FOOT || g.battle || g.inDungeon) return null;
  if (g.town) return 'line';
  return g.s.location === 0 && remastered(g) ? 'one' : null;
}

/** Ultima V's tints for the party's states (world.ts FIGURE_TINT): poisoned green, asleep lavender. */
const FIGURE_TINT: Readonly<Record<string, number>> = { P: 0x40ff40, S: 0xb8a0ff };

/**
 * Where each member is in their walk (Ultima V's partyFrames, animateParty): one of their class's two frames, turned
 * about every other tick, each on their own - by a generator of its own, not the game's dice.
 */
export class PartyWalk {
  private readonly frames = new Uint8Array(8);
  private seed = 0x2545;

  /** The walk moved on a tick. */
  step(): void {
    for (let i = 0; i < this.frames.length; i++) {
      this.seed = (Math.imul(this.seed, 1103515245) + 12345) >>> 0;
      if ((this.seed >>> 16) & 1) this.frames[i] ^= 1;
    }
  }

  /** Member `i`'s frame now. */
  frame(i: number): 0 | 1 {
    return (this.frames[i & 7] & 1) as 0 | 1;
  }
}

/**
 * Ultima V's walking Avatar (DATA.OVL 0x1ADE's 0x4C: the Avatar's own figure, which Remastered draws in the player's
 * look, StandardArt.setAppearance), the two of its four frames the art map gives its two-frame figures (artMap.ts).
 */
export const AVATAR_FRAMES: readonly number[] = [0x14c, 0x14f];

/** How many walk in a town's line: the leader and three behind (the owner, 2026-11-26). */
const LINE = 4;

/**
 * Who walks in a town's line (Ultima V's lineMembers), by the members' states (`statuses`, in party order): the living
 * who are awake, at most LINE of them. The leader is the Avatar where alive and awake, else the first who is; after the
 * leader the poisoned are chosen first, then the rest in party order; the chosen walk in party order. Where nobody is
 * awake, the first living leads alone, asleep (as the line was before); where nobody lives, nobody.
 */
export function lineMembers(statuses: readonly string[]): number[] {
  const awake = statuses.flatMap((v, m) => (v !== 'D' && v !== 'S' ? [m] : []));
  if (!awake.length) {
    const living = statuses.findIndex((v) => v !== 'D');
    return living < 0 ? [] : [living];
  }
  const [leader, ...rest] = awake;
  const poisoned = rest.filter((m) => statuses[m] === 'P');
  const chosen = [...poisoned, ...rest.filter((m) => statuses[m] !== 'P')].slice(0, LINE - 1);
  return [leader, ...chosen.sort((a, b) => a - b)];
}

/**
 * Who is in the town's line now (lineMembers): in Remastered, with them any put to sleep since the party's last step, in
 * the places they had (asleep.ts lyingHere).
 */
export function lineOf(g: U4Game): number[] {
  const lying = remastered(g) ? lyingHere(g) : null;
  return lineMembers(g.s.members.slice(0, g.s.size).map((p, i) => lying?.get(i) ?? p.status));
}

/**
 * The living members in marching order, as Ultima V's partyFigures: in the frame of their walk, tinted by state, in the
 * art's tiles - in Remastered the Avatar as Ultima V draws the Avatar (AVATAR_FRAMES), each companion their class's
 * figure dressed by class (dressing.ts) - drawn in the figure they chose at a mirror, where they chose one, as the
 * art dresses a figure (StandardArt's figureFrame); in PC EGA each their class's tile. With `line`, only those in a town's
 * line (lineOf), one lying asleep in it as Ultima V's body asleep.
 */
export function partyFigures(g: U4Game, walk: PartyWalk, line = false): Figure[] {
  const out: Figure[] = [];
  const r = remastered(g);
  const lying = line && r ? lyingHere(g) : null;
  const members = line ? lineOf(g) : g.s.members.slice(0, g.s.size).flatMap((p, m) => (p.status === 'D' ? [] : [m]));
  for (const m of members) {
    if (lying?.has(m)) {
      out.push(ASLEEP_FIGURE);
      continue;
    }
    const p = g.s.members[m];
    const frame = walk.frame(m);
    out.push({
      tile: r && m === 0 ? AVATAR_FRAMES[frame] : artTile(g, 0x20 + p.cls * 2 + frame),
      tint: FIGURE_TINT[p.status] ?? 0,
      dress: r ? memberDressing(g, m) : null,
    });
  }
  return out;
}

/**
 * Member `i`'s figure in a fight, in the art's tiles: 1985's (memberTile: the class's, the sleeper) - in Remastered the
 * Avatar awake as Ultima V draws the Avatar, a companion dressed by class, and one asleep Ultima V's body asleep.
 */
export function fighterFigure(g: U4Game, i: number, tile: number, frame: 0 | 1 = 0): Figure {
  const r = remastered(g);
  if (r && g.s.members[i].status === 'S') return ASLEEP_FIGURE;
  const awakeAvatar = i === 0 && g.s.members[0].status !== 'S';
  return { tile: r && awakeAvatar ? AVATAR_FRAMES[frame] : artTile(g, tile), tint: 0, dress: memberDressing(g, i) };
}

/** Where the party stands (`key` its map and floor): a step from `was`, the square left at the trail's head (seven kept). */
export interface TrailAt {
  key: string;
  x: number;
  y: number;
}

/** The squares the leader came through, the nearest first, after `was` to `now`: a step of one square adds the square left, the same square keeps them, anything else (another map or floor, a leap) none. */
export function followTrail(trail: readonly { x: number; y: number }[], was: TrailAt | null, now: TrailAt): { x: number; y: number }[] {
  if (!was || was.key !== now.key) return [];
  const step = Math.abs(now.x - was.x) + Math.abs(now.y - was.y);
  if (step === 0) return [...trail];
  if (step !== 1) return [];
  return [{ x: was.x, y: was.y }, ...trail].slice(0, 7);
}
