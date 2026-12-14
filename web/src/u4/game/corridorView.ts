/**
 * corridorView.ts
 *
 * The view below ground in Remastered (docs/u4-remastered-audit.md section 5): Ultima V's first-person corridor in
 * the port's stone, in place of 1985's lines - its pictures (the bake's DNG1-3, ITEMS and MON0-7, rebuilt by
 * corridorArt.ts) drawn through Effects.image as Ultima V's drawDungeon draws its own (game/dungeon.ts: wallAhead,
 * sideWall, contents, drawMonster, field, fountain), so the screen restyles them as it does Ultima V's (Screen.styled,
 * restyle, wallOf) - in Ultima IV's cells. Each dungeon in its Ultima V namesake's walls and light, the Abyss in Doom's.
 *
 * Ultima V's composition at four depths, no far wall; Ultima IV's rule that a field ends the view, the rest of
 * Ultima IV's stops too (a door ahead, a room, a secret door, a wall: dungeonView.ts shownCells); every cell's contents
 * drawn, far to near; Ultima V's dark, the view drawn as if lit and all but what gives its own light put out. What
 * Ultima V's corridor has no picture for - the orb, the altar, seven of Ultima IV's creatures - Remastered's own tiles
 * scaled into 1985's C_AC23 boxes (corridorArt.ts lackingPieces).
 */

import { Colour, DUNGEON_TINTS, OWN_COLOURS, OWN_ROCK_LIGHT } from '../../ui/colours.ts';
import { smallView } from '../../game/dungeonMap.ts';
import { pieceAt, type PieceFile } from '../../ui/skins.ts';
import { lackingFile, lackingIndex, THING_BOXES, type CorridorArt } from '../ui/corridorArt.ts';
import { atDepth, cell } from './dungeon.ts';
import { remastered } from './enhanced.ts';
import type { U4Game } from './game.ts';

/** The corridor's art where the view is Ultima V's corridor: Remastered's, its corridor made. Null: the line view. */
export function corridorOf(g: U4Game): CorridorArt | null {
  return remastered(g)?.corridor ?? null;
}

/** Ultima IV's dungeon as its Ultima V namesake (1 Deceit ... 7 Hythloth; 8 the Abyss, where Ultima V has Doom). */
export function dungeonNumber(g: U4Game): number {
  return g.s.location - 0x10;
}

/**
 * The dungeon's light (0xRRGGBB) as Remastered's walls show it, Ultima V's cellLook's: its namesake's (DUNGEON_TINTS),
 * Hythloth's its own red rock's (OWN_COLOURS, OWN_ROCK_LIGHT), the Abyss Doom's; 0 above ground.
 */
export function dungeonLight(g: U4Game): number {
  return g.inDungeon ? lightOf(dungeonNumber(g)) : 0;
}

/** dungeonLight, of dungeon `n` (1-8, the Abyss the last): the place maps' too (u4/ui/placeMaps.ts). */
export function lightOf(n: number): number {
  return OWN_COLOURS.includes(n) ? OWN_ROCK_LIGHT : DUNGEON_TINTS[n];
}

/** Ultima V's wall set by dungeon (dungeon.ts dungeonLoop's dungeonLook): Deceit, Wrong, Covetous DNG3; Shame, Hythloth DNG2; the rest DNG1. */
export function wallSet(n: number): 'DNG1' | 'DNG2' | 'DNG3' {
  return n === 1 || n === 4 || n === 5 ? 'DNG3' : n === 6 || n === 7 ? 'DNG2' : 'DNG1';
}

/** Ultima IV's creature marks (1-15) Ultima V has a corridor creature for (ultima5DungeonMap.ts DUNGEON_CREATURES): its MON file. */
const MON_OF_MARK: Readonly<Record<number, number>> = { 1: 0, 2: 1, 3: 2, 4: 3, 5: 4, 7: 5, 11: 6, 9: 7 };
/** A creature's first tile by its mark (dungeon.ts creatureOf). */
const creatureTile = (mark: number): number => 0x90 + (mark - 1) * 4;
/** The orb (1985's magic flash) and the altar, as C_AC23 draws them. */
const ORB = 0x4e;
const ALTAR = 0x4a;
/**
 * Ultima IV's cell kinds that are walls as Ultima V's of the same part (the face ahead's table, DATA.OVL 0x2E8A, by
 * Ultima V's kind A-F): a door as its door (0xE), a room as its room's door (0xF), a secret door as its hidden door
 * (0xD), a wall as its wall (0xB).
 */
const AS_ULTIMA_V: Readonly<Record<number, number>> = { 0xc: 0xe, 0xd: 0xf, 0xe: 0xd, 0xf: 0xb };
/** What stands in a cell by Ultima V's kind (the ceiling's and floor's tables, 0x2F16, 0x2F1E): Ultima IV's ladders, chest, hole below and fountain. */
const STANDS_AS: Readonly<Record<number, number>> = { 1: 1, 2: 2, 3: 3, 4: 4, 6: 6, 9: 5 };
/** A field's colour by its kind (poison, energy, fire, sleep), as Ultima V's field draws its own: green, blue, red, magenta. */
const CRACKLE = [Colour.green, Colour.blue, Colour.red, Colour.magenta];
/** The part of the view Ultima V's corridor is drawn in (DUNGEON_1a90's box), which the dark puts out. */
const BOX = [0x10, 0xe, 0xaf, 0xb2] as const;

/** D_2f26: the fountain's sparkle frame (0-2), on at each view; -1 before the first. */
let sparkle = -1;
/** The view's own dice (a field's crackle): not the game's - the corridor drawn more often must not change its rolls. */
let seed = 0x1985;
const dice = (lo: number, hi: number): number => {
  seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
  return lo + ((seed >>> 16) % (hi - lo + 1));
};

/** The view's own dice for what is drawn by chance (a trap's glint): not the game's, as the crackle's (tests may set them). */
export const viewDice = { roll: (mask: number): number => dice(0, 255) & mask };

/** The corridor's tables as read, by address and count. */
interface Tables {
  words(addr: number, n: number): readonly number[];
  bytes(addr: number, n: number): ArrayLike<number>;
}
const read = new WeakMap<CorridorArt, Tables>();
function tablesOf(art: CorridorArt): Tables {
  let t = read.get(art);
  if (!t) {
    const seen = new Map<string, readonly number[] | ArrayLike<number>>();
    const once = <T extends readonly number[] | ArrayLike<number>>(key: string, make: () => T): T => {
      if (!seen.has(key)) seen.set(key, make());
      return seen.get(key) as T;
    };
    t = {
      words: (addr, n) => once(`w${addr}:${n}`, () => art.tables.words(addr, n)),
      bytes: (addr, n) => once(`b${addr}:${n}`, () => art.tables.bytes(addr, n)),
    };
    read.set(art, t);
  }
  return t;
}

/** What one view is drawn with. */
class Corridor {
  private readonly set: PieceFile;

  constructor(
    private readonly g: U4Game,
    private readonly art: CorridorArt,
    private readonly frame: number,
  ) {
    this.set = wallSet(dungeonNumber(g));
  }

  /** The tables, each read made once (DataOvl's reads make an array each time; a view reads them a hundred times). */
  private get t(): Tables {
    return tablesOf(this.art);
  }

  /** DUNGEON_134a: wall piece `n` (DNGn), or item `n` (ITEMS, by depth), `mirror` the right half. */
  piece(n: number, ceiling: number, mirror: number): void {
    const fx = this.g.p.fx;
    if (n < 0x1f) {
      let x = this.t.words(0x2e62, 8)[mirror * 4 + (n & 3)];
      if (mirror !== 0 && ((n & 0xf8) === 8 || (n & 0xfc) === 0x18)) x = 0x60;
      fx.image(this.art.files[this.set], n, x, 0xe, mirror ? 2 : 0, 'dungeon', `${this.set}.16`);
      return;
    }
    const i = ((n + 1) >> 1) - 0x10;
    const depth = ((n + 1) & 6) >> 1;
    const x = mirror !== 0 ? 0x60 : this.t.words(0x2e72, 4)[depth];
    const ys = this.t.words(0x2e7a, 8);
    const y = i < 8 ? (ceiling ? ys[4 + depth] : 0x60) : ys[ceiling * 4 + depth];
    fx.image(this.art.files.ITEMS, i, x, y, ceiling | (mirror ? 2 : 0), 'thing', 'ITEMS.16');
  }

  /** A piece's two halves, the right mirrored. */
  both(n: number, ceiling: number): void {
    this.piece(n, ceiling, 0);
    this.piece(n, ceiling, 1);
  }

  /** The cell at depth `depth`, `side` to the right (-1 left), as it stands. */
  at(depth: number, side: number): number {
    return cell(this.g, this.g.s.z, ...atDepth(this.g, depth, side));
  }

  /**
   * DUNGEON_150a: the wall ahead at `depth`; true if the view goes on past it. An open cell goes on; a field's crackle
   * ends it (Ultima IV's rule); a door ahead, a room, a secret door or a wall ends it - underfoot the doorway the party
   * stands in, a door's view going on through it (Ultima V's 0xE0).
   */
  wallAhead(depth: number): boolean {
    const c = this.at(depth, 0);
    const kind = c >> 4;
    if (kind < 0xa || kind === 0xb) return true;
    if (kind === 0xa) {
      // The field's own cell seen - its sides, as an open cell's - its crackle across it, nothing past it: past it the
      // stone the view ends at, a wall's face (Ultima V's corridor has its floor and ceiling drawn with the face that
      // ends it; 1985's field fills the face, nothing behind it seen).
      this.sideWall(0, depth);
      this.sideWall(1, depth);
      if (depth < 3) this.both(this.t.bytes(0x2e8a, 6)[AS_ULTIMA_V[0xf] - 0xa] + depth + 1, 0);
      this.g.p.fx.emit?.(true); // a field's crackle is a light of its own
      this.field(depth, c & 3);
      this.g.p.fx.emit?.(false);
      return false;
    }
    if (depth === 0) {
      // (Ultima V clips its lines and dots to the doorway then, D_52c4: a fountain's sparkle is never beside a door
      // underfoot in Ultima IV's cells, nor outside the doorway beyond it.)
      this.both(0xc, 0);
      return kind === 0xc;
    }
    this.both(this.t.bytes(0x2e8a, 6)[AS_ULTIMA_V[kind] - 0xa] + depth, 0);
    return false;
  }

  /** A dead end's stone, as the view draws one: the walls at both sides of the party's cell, ahead a wall's face, or a door's. */
  deadEnd(door: boolean): void {
    this.piece(0, 0, 0);
    this.piece(0, 0, 1);
    this.both(this.t.bytes(0x2e8a, 6)[AS_ULTIMA_V[door ? 0xc : 0xf] - 0xa] + 1, 0);
  }

  /** DUNGEON_1682: the side at `depth`, `side` 0 left, 1 right: a passage's far face, a door, or the wall. */
  sideWall(side: number, depth: number): void {
    const kind = this.at(depth, side ? 1 : -1) >> 4;
    this.piece(kind <= 0xb ? depth + 0x10 : kind <= 0xd ? depth + 4 : depth, 0, side);
  }

  /**
   * DUNGEON_1952: what is in the cell at `depth` - a ladder, the chest, a hole above or below, the fountain and its
   * sparkle, a trap's glint (1985's: one draw in 64, the hole above for falling rocks, below for a pit), the orb, the
   * altar - and a creature there.
   */
  contents(depth: number): void {
    const c = this.at(depth, 0);
    const kind = c >> 4;
    const as = STANDS_AS[kind];
    if (as !== undefined) {
      const ceiling = this.t.bytes(0x2f16, 8)[as];
      const floor = this.t.bytes(0x2f1e, 8)[as];
      if (ceiling !== 0) this.both(ceiling + depth * 2, 1);
      if (floor !== 0) this.both(floor + depth * 2, 0);
      if (kind === 9) this.fountain(depth);
    }
    const hole = this.t.bytes(0x2f1e, 8)[6] + depth * 2;
    if (kind === 5) this.both(hole, 1);
    if (kind === 8 && c & 0x0f && viewDice.roll(0x3f) === 0) this.both(hole, (c & 0x0f) < 8 ? 1 : 0);
    if (kind === 7) this.lacking(ORB, depth);
    if (kind === 0xb) this.lacking(ALTAR, depth);
    const mark = c & 0x0f;
    if (depth > 0 && mark && kind !== 8 && kind !== 9 && kind !== 0xa && kind < 0xd) this.creature(mark, depth);
    if (depth === 0 && ++sparkle > 2) sparkle = 0;
  }

  /**
   * DUNGEON_111e: the creature of `mark` at `depth`: Ultima V's own by its halves - the left `frame >> 1`'s, the right
   * `frame & 1`'s, mirrored (Ultima IV's frame for DATA.OVL 0x1744's bits, which the bake has not) - or Remastered's
   * tile of its frame from the lacking pieces.
   */
  creature(mark: number, depth: number): void {
    const mon = MON_OF_MARK[mark];
    if (mon === undefined) return this.lacking(creatureTile(mark) + (this.frame & 3), depth);
    const fx = this.g.p.fx;
    const res = this.art.files[`MON${mon}` as PieceFile];
    const y = this.t.words(0x2e32, 8)[depth];
    const [left, right] = [(this.frame >> 1) & 1, this.frame & 1];
    fx.image(res, left * 3 + depth - 1, this.t.words(0x2e2a, 4)[depth], y, 0, 'creature', `MON${mon}.16`);
    fx.image(res, right * 3 + depth - 1, 0x60, y, 2, 'creature', `MON${mon}.16`);
  }

  /**
   * Ultima IV's `tile` at `depth` from the lacking pieces: the orb or the altar in C_AC23's box across the view's middle,
   * its foot where Ultima V's chest stands at that depth (0x2E7A's floor and ITEMS 12-15's height); a creature where
   * Ultima V's stands (drawMonster: x 0x2E2A, y 0x2E32), in its box (creatureBox).
   */
  lacking(tile: number, depth: number): void {
    const i = lackingIndex(tile, depth);
    const res = this.art.lacking.get(lackingFile(tile));
    if (i < 0 || !res) return;
    const fx = this.g.p.fx;
    if (tile === ORB || tile === ALTAR) {
      const { w, h } = THING_BOXES[depth];
      const foot = this.t.words(0x2e7a, 4)[depth] + pieceAt('ITEMS', 12 + depth)!.h;
      return fx.image(res, i, 0x60 - w / 2, foot - h, 0, 'creature', 'U4LACKING');
    }
    fx.image(res, i, this.t.words(0x2e2a, 4)[depth], this.t.words(0x2e32, 8)[depth], 0, 'creature', 'U4LACKING');
  }

  /** DUNGEON_127e: a field's crackle at `depth` in its kind's colour (by the view's own dice). */
  field(depth: number, kind: number): void {
    const d = this.g.draw;
    d.pen = CRACKLE[kind] + 8;
    const count = this.t.words(0x2e52, 4)[depth];
    const lo = this.t.words(0x2e42, 4)[depth];
    const hi = this.t.words(0x2e4a, 4)[depth];
    const len = this.t.words(0x2e5a, 4)[depth];
    for (let i = 0; i < count; i++) {
      const x = dice(lo, hi - len);
      const y = dice(lo, hi);
      d.line(x, y, len + x, y);
    }
  }

  /** DUNGEON_1786: the fountain's sparkles at `depth`, in its frame. */
  fountain(depth: number): void {
    const f = sparkle;
    const pairs = (addr: number, n: number): [number, number][] => {
      const b = this.t.bytes(addr, n * 2);
      return Array.from({ length: n }, (_, i) => [b[i * 2], b[i * 2 + 1]]);
    };
    const d = this.g.draw;
    d.pen = Colour.blue;
    const mirrored = (pts: [number, number][], ox: number, oy: number, across: number): void => {
      for (const [x, y] of pts) {
        d.plot(x + ox, y + oy);
        d.plot(across - x, y + oy);
      }
    };
    if (depth === 0) {
      d.pen = Colour.blue + 8;
      mirrored(pairs(0x2ea4 + f * 16, 8), 0, 0, 0xbe);
      mirrored(pairs(0x2f10 + f * 2, 1), 0, 0, 0xbe);
    } else if (depth === 1) mirrored(pairs(0x2ed4 + f * 10, 5), 0x48, 0x60, 0x76);
    else if (depth === 2) mirrored(pairs(0x2ef2 + f * 8, 4), 0x50, 0x60, 0x6e);
    else mirrored(pairs(0x2f0a + f * 2, 1), 0x58, 0x60, 0x66);
  }
}

/**
 * Ultima V's drawDungeon (DUNGEON_1a90) in Ultima IV's cells: the dungeon's light told the screen (Effects.dungeonTint),
 * the walls out to three cells ahead - the face ahead, then each side - then what is in them, far to near. With no
 * light, drawn as if lit and all but what gives a light of its own (a field's crackle) put out (Effects.darkenUnlit).
 * `frame` the creatures' (0-3); what is drawn by chance by the view's own dice (viewDice), not the game's.
 */
export function drawCorridor(g: U4Game, art: CorridorArt, frame: number): void {
  const fx = g.p.fx;
  fx.dungeonTint?.(dungeonNumber(g));
  const dark = g.s.flying === 0;
  if (dark && !fx.darkenUnlit) return;
  if (sparkle < 0) sparkle = art.tables.bytes(0x2f26, 1)[0];
  const v = new Corridor(g, art, frame);
  const doorway = cell(g, g.s.z, g.s.x, g.s.y) >> 4 === 0xc;
  let depth = 0;
  for (; depth < 4; depth++) {
    if (!v.wallAhead(depth)) break;
    // Standing in a doorway, its own sides are not seen (Ultima V's 0xE0).
    if (depth === 0 && doorway) continue;
    v.sideWall(0, depth);
    v.sideWall(1, depth);
  }
  for (--depth; depth >= 0; depth--) v.contents(depth);
  if (dark) fx.darkenUnlit?.(...BOX);
}

/**
 * The Codex's chamber in Remastered, behind the Key of Three Parts and the vision (the owner's, 2026-12-13): plain
 * stone, a dead end's walls (both sides and ahead), in the dungeon's set but untinted - the flashes' colours their own
 * over it - and lit, whatever the party's light. `door`: a door ahead in it, once passage is granted (the owner's,
 * 2026-12-13), as the view draws a door ahead.
 */
export function drawStoneWall(g: U4Game, art: CorridorArt, door = false): void {
  g.p.fx.dungeonTint?.(0);
  new Corridor(g, art, 0).deadEnd(door);
}

/** How long the slide takes, in milliseconds, and the frames it is shown in at least (Ultima V's FALL_MS, FALL_FRAMES). */
const FALL_MS = 500;
const FALL_FRAMES = 30;
/** The map's square, in EGA pixels a side from (8, 8): the view's in the Enhanced screen. */
const SQUARE = 0xb0;

/**
 * Ultima V's fall, where Ultima IV's party falls (a pit sprung: dungeonPlay.ts): the view slid up out of its square over
 * half a second, faster as it goes, black rising behind it, then let go to be drawn again. With the whole level's map
 * up, the view as it shows it small beside it, inside its frame (smallView). Only in the corridor.
 */
export async function slide(g: U4Game): Promise<void> {
  const fx = g.p.fx;
  if (!corridorOf(g) || !fx.viewSlide) return;
  let box: [number, number, number, number] = [8, 8, 8 + SQUARE - 1, 8 + SQUARE - 1];
  if (g.options.dungeonView === 'full') {
    const small = smallView(g);
    if (!small) return;
    box = [small[0] + 1, small[1] + 1, small[2] - 1, small[3] - 1];
  }
  // As far as the clock says, or the frames shown, whichever is further: half a second, however slowly frames come.
  const start = g.p.now?.() ?? performance.now();
  for (let i = 0; ; i++) {
    const t = Math.min(1, Math.max(i / FALL_FRAMES, ((g.p.now?.() ?? performance.now()) - start) / FALL_MS));
    fx.viewSlide(...box, t * t);
    if (t >= 1) break;
    await g.p.sleep(FALL_MS / FALL_FRAMES);
  }
  fx.viewSlide(...box, null);
}
