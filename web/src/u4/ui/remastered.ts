/**
 * remastered.ts
 *
 * Ultima IV in the Remastered look (docs/u4-remastered-audit.md sections 1-3): Ultima V's Standard art made from
 * Ultima V's tiles as the bake ships them (tools/art/u4bake.ts: public/graphics/u4-u5-tiles.png) and from the
 * player's own Ultima IV tiles where Ultima V has none, as the map (artMap.ts) says. Everything Ultima V's Remastered
 * does to its own tiles - lifted off their ground, toned, the shores and the worn earth painted from the map - is done
 * by its own machinery (ui/standardArt.ts, ui/originals.ts), here as there.
 */

import { EGA_PALETTE } from '../../data/tiles.ts';
import { HI } from '../../ui/framebuffer.ts';
import { TONED, indices, original } from '../../ui/originals.ts';
import { CELL, StandardArt, type Manifest } from '../../ui/standardArt.ts';
import { type Appearance, FIGURES, HAIR, HUES, PEOPLE_SKIN } from '../../game/appearance.ts';
import { addMask, dress, labels } from '../../ui/avatarRegions.ts';
import { ART_MAP, ASHORE, type ArtRow } from './artMap.ts';
import { figureArt } from '../../ui/figureArt.ts';
import { COPIED_FIGURES, FIGURE_ARTS, FIGURE_CELLS_AT, figureCellOf, packed } from './figures.ts';
import { NEW_TILES_FILE, SHOTS, SHOT_TILES, newTilesFrom, type NewTiles, type ShotArt } from './newArt.ts';
import type { CorridorArt } from './corridorArt.ts';
import { decodeSheet } from '../data/png.ts';

/**
 * What deriving and drawing a mapped tile reads besides itself, by Ultima V's numbers: the grounds an original is
 * lifted off (originals.ts GROUNDS: the brick floor, the grass, the desert, the mountains, the wood floor, the hex
 * floor; the grass again for the land's own grass, grassOf) and the waters the map's painters take every shore from
 * (standardArt.ts SHARED).
 */
export const READS: readonly number[] = [0x01, 0x02, 0x03, 0x05, 0x07, 0x0c, 0x40, 0x44, 0x45];

/**
 * The walking figures the mirror walks (plan 8g, game/appearanceMenu.ts), every frame of each, by Ultima V's numbers:
 * the five the Avatar may take (appearance.ts FIGURES), and each class's (the art map's 0x20-0x2F, Ultima V's fighter
 * 0x148 among them) for a companion at the mirror - the screen steps the figure through all four, StandardArt's
 * setAppearance dresses all four.
 */
export const MIRROR_FIGURES: readonly number[] = [
  ...new Set(
    [
      ...FIGURES.flatMap((f) => (f.art === null && f.base !== undefined ? [f.base] : [])), // Ultima V's own: the shared are made
      ...ART_MAP.flatMap((r) => (r.u4 >= 0x20 && r.u4 <= 0x2f && r.source.kind === 'u5' ? [r.source.tile & ~3] : [])),
    ].flatMap((b) => [b, b + 1, b + 2, b + 3]),
  ),
].sort((a, b) => a - b);

/**
 * Ultima V's body asleep (its combat's putToSleep, actor tile 0x1E): a member asleep off a bed - in a fight, at camp -
 * where Ultima IV draws its sleeper (the owner, 2026-11-28: the figure in a bed only in a bed). Ultima V's sleeper in
 * its bed (0x11A, the art map's for TIL_38) is kept for the beds of the towns and inns (u4/game/viewArt.ts).
 */
export const ASLEEP_ART = 0x11e;
/** Ultima V's window (0x4B): a castle's window, which 1985 draws as its one-square board (u4/game/look.ts isWindow). */
export const WINDOW_ART = 0x4b;
/** Ultima V's fireplace (0xBC): Lord British's hearth, which 1985 draws as a campfire (u4/game/look.ts isHearth). */
export const FIREPLACE_ART = 0xbc;
/** The tiles the view draws by Ultima V's number rather than by the map's rows: shipped as the map's are. */
export const DRAWN_BY_NUMBER: readonly number[] = [ASLEEP_ART, WINDOW_ART, FIREPLACE_ART];

/** What StandardArt.useOriginals lays under a tile, besides the sheet's manifest: the pier's water, the bridges' rivers. */
const ORIGINALS_UNDER: Readonly<Record<number, number>> = { 0x47: 0x02, 0x6a: 0x60, 0x6b: 0x61 };

/**
 * What Ultima V's animator makes a tile from each tick, besides the water under it (ui/animate.ts TileAnimator: u5d
 * AnimateTileset's storeSrcOrMask): its stone-and-water corners (0xE4-0xE7) the stone of the mask tiles 0xD0-0xD3 over
 * its water, 0x03 - without them a corner is all water.
 */
const ANIMATED_FROM: Readonly<Record<number, number>> = { 0xe4: 0xd0, 0xe5: 0xd1, 0xe6: 0xd2, 0xe7: 0xd3 };

/**
 * The TILES.16 tiles the bake ships (decision 3(a)): those the map points at (`u5` rows, the ship's and ashore's), what
 * deriving them reads (READS), the figures the mirror walks (MIRROR_FIGURES), the view's own (DRAWN_BY_NUMBER), what the animator makes one from
 * (ANIMATED_FROM), and every tile drawn under one of them (the manifest's `under`, useOriginals' own), followed down -
 * sorted.
 */
export function shippedTiles(manifest: Manifest, map: readonly ArtRow[] = ART_MAP): number[] {
  const ship = new Set<number>([...READS, ...MIRROR_FIGURES, ...DRAWN_BY_NUMBER]);
  for (const r of [...map, ...ASHORE]) {
    if (r.source.kind === 'u5') ship.add(r.source.tile);
    // New art in an Ultima V tile's place: that tile too, what it stands in for where the new sheet cannot be had.
    if (r.source.kind === 'new' && r.source.at !== undefined) ship.add(r.source.at);
  }
  for (const t of [...ship]) if (ANIMATED_FROM[t] !== undefined) ship.add(ANIMATED_FROM[t]);
  const under = (t: number): number | undefined => ORIGINALS_UNDER[t] ?? manifest.under?.[String(t)];
  for (const t of [...ship]) for (let u = under(t); u !== undefined && !ship.has(u); u = under(u)) ship.add(u);
  return [...ship].sort((a, b) => a - b);
}

/** The baked sheet's layout: Ultima V's 512 tiles, 32 to a row of 16 pixels. */
const COLUMNS = 32;
const N = 16;

/** Whether tile `t`'s pixel (x, y) of the sheet (RGBA, `width` wide) is clear: a tile not shipped. */
const clearAt = (rgba: Uint8Array, width: number, t: number, x: number, y: number): boolean =>
  rgba[(((t >> 5) * N + y) * width + (t % COLUMNS) * N + x) * 4 + 3] < 128;

/** The tiles the baked sheet (RGBA, `width` wide) ships: those not clear. */
export function shippedIn(rgba: Uint8Array, width: number): number[] {
  const out: number[] = [];
  for (let t = 0; t < 512; t++) if (!clearAt(rgba, width, t, 0, 0)) out.push(t);
  return out;
}

/** The EGA colour nearest (r, g, b): the browser may hand the sheet's colours back a step off. */
export function nearestEga(r: number, g: number, b: number): number {
  let best = 0;
  let least = Infinity;
  EGA_PALETTE.forEach((c, i) => {
    const d = ((c >> 16) - r) ** 2 + (((c >> 8) & 0xff) - g) ** 2 + ((c & 0xff) - b) ** 2;
    if (d < least) [best, least] = [i, d];
  });
  return best;
}

/**
 * The baked sheet (RGBA, `width` wide) as TILES.16 is when expanded: 512 tiles of 128 bytes, two EGA pixels a byte,
 * the left in the high nibble - a tile not shipped all nought - so Ultima V's machinery reads it as it reads its own.
 */
export function bakedTiles(rgba: Uint8Array, width: number): Uint8Array {
  const out = new Uint8Array(512 * 128);
  for (let t = 0; t < 512; t++) {
    if (clearAt(rgba, width, t, 0, 0)) continue;
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const o = (((t >> 5) * N + y) * width + (t % COLUMNS) * N + x) * 4;
        const v = nearestEga(rgba[o], rgba[o + 1], rgba[o + 2]);
        out[t * 128 + y * 8 + (x >> 1)] |= x & 1 ? v : v << 4;
      }
  }
  return out;
}

/** The art for Ultima IV, and how its tiles are drawn in it. */
export interface U4Remastered {
  art: StandardArt;
  /** What the art is derived from: Ultima V's baked tiles at their numbers, the player's own in their cells past the sheet's. */
  tiles: Uint8Array;
  /** Ultima IV's tile t as the art draws it: an Ultima V number, the sheet's, or a cell of Ultima IV's own. */
  tileOf: Uint16Array;
  /** tileOf away from a ship: the hull's pieces as the stone they are ashore (artMap.ts ASHORE, viewArt.ts sceneTiles). */
  ashoreOf: Uint16Array;
  /** The sphere (4E) as evil's casters cast it: red (the owner's, 2026-12-07; fightShow.ts). */
  redSphere: number;
  /** The remains on a dungeon room's floor (TIL_38 below ground): Ultima V's body asleep, rotted (rottedFrame). */
  remains: number;
  /** The party's shots by kind (newArt.ts SHOTS): each frame's cell; a kind the new sheet lacks, none (4D drawn). */
  shots: Partial<Record<ShotArt, number[]>>;
  /** The figures a townswoman without a trade wears (the robes: figures.ts), each by its first two frames' cells. */
  women: number[][];
  /** How many rows of the moongate are risen, for its tiles (0x40-0x43: StandardArt.rising); undefined for the rest. */
  rows(u4: number): number | undefined;
  /** Ultima V's corridor for the dungeons (corridorArt.ts); null or absent where its sheet was not to be had. */
  corridor?: CorridorArt | null;
  /** Its sheet fetched again where it was not to be had (corridorArt.ts attachCorridor), at the next dungeon entered. */
  retryCorridor?: () => void;
}

/**
 * Evil's mage as the creator dresses it (the owner's, 2026-12-07): Ultima V's mage in a black robe, white hair and beard,
 * red trim - the art map's `u5 <tile> evil` rows.
 */
export const EVIL_LOOK: Appearance = {
  figure: FIGURES.findIndex((f) => f.name === 'Mage'),
  skin: PEOPLE_SKIN,
  hair: HAIR.findIndex((h) => h.name === 'white'),
  main: HUES.indexOf('black'),
  trim: HUES.indexOf(0),
};

/** The EGA's blues and cyans: a mage's magic as Ultima V draws it, made red for evil's. */
const MAGIC_BLUES = new Set([1, 3, 9, 11]);

/** RGBA (memory order) `v` made red at its own brightness: evil's magic. */
function reddened(v: number): number {
  const k = Math.max(v & 0xff, (v >>> 8) & 0xff, (v >>> 16) & 0xff);
  return ((v & 0xff000000) | (Math.round(k * 0.18) << 16) | (Math.round(k * 0.22) << 8) | k) >>> 0;
}

/**
 * The rotted body's colours, by Ultima V's EGA index (the owner's, 2026-12-19): the body asleep's green tunic (2), red
 * legs (4), brown skin (6) and grey hair (8) made a body long dead's - olive rags, dried blood, sickly grey-green skin,
 * dark hair - so the remains on a room's floor read as something no one would step on (they block, as 1985's), and not
 * as Ultima V's own figure.
 */
const ROTTED: Readonly<Record<number, number>> = { 2: 0x4a5a3a, 4: 0x5a2a20, 6: 0x8a9a70, 8: 0x3a3a3a };

/** Ultima V's tile `t` (the body asleep) with its colours rotted (ROTTED), its shape and what is clear kept. */
function rottedFrame(tiles: Uint8Array, t: number): Uint32Array {
  const ega = indices(tiles, t);
  const out = original(tiles, t);
  for (let i = 0; i < CELL * CELL; i++) {
    const c = ROTTED[ega[((i / CELL / HI) | 0) * 16 + (((i % CELL) / HI) | 0)]];
    if (c === undefined || out[i] >>> 24 === 0) continue;
    out[i] = ((out[i] & 0xff000000) | ((c & 0xff) << 16) | (c & 0xff00) | ((c >>> 16) & 0xff)) >>> 0;
  }
  return out;
}

/**
 * Ultima V's figure frame `t` (its block's first `base`) dressed as evil's (EVIL_LOOK), and the magic the dressing leaves
 * as drawn - its blues, out of the regions - made red.
 */
function evilFrame(tiles: Uint8Array, t: number, base: number): Uint32Array {
  const regions = labels(tiles, base, t - base);
  const ega = indices(tiles, t);
  const out = dress(original(tiles, t), ega, regions, EVIL_LOOK);
  for (let i = 0; i < CELL * CELL; i++) {
    const at = ((i / CELL / HI) | 0) * 16 + (((i % CELL) / HI) | 0);
    if (regions[at] === '.' && MAGIC_BLUES.has(ega[at]) && out[i] >>> 24 !== 0) out[i] = reddened(out[i]);
  }
  return out;
}

/** What the art is lettered with (loadStandardArt's): the font, the runes' English, the border's caps. */
export type Lettering = Pick<StandardArt, 'font' | 'runes' | 'caps'>;

/**
 * Whether a row's art is drawn in a cell of its own: the player's own tile (or new art's stand-in), or a plate - not
 * new art drawn in an Ultima V tile's place (`new at`).
 */
const ownCell = (r: ArtRow): boolean =>
  r.source.kind === 'own' || (r.source.kind === 'new' && r.source.at === undefined) || r.source.kind === 'plate';

/** Where a row's new art is drawn in an Ultima V tile's place (`new at`), that tile; else undefined. */
const inPlace = (r: ArtRow): number | undefined => (r.source.kind === 'new' ? r.source.at : undefined);

/**
 * The cells Ultima IV's own tiles and plates are drawn in, from `first`: each of Ultima IV's blocks of four with one
 * in it given a block of four cells, in order, the tile at its own place in it - so a figure's frames are a block
 * of their own, as Ultima V's are (the outline and the smooth motion take a figure's frames by its block).
 */
export function ownCells(first: number, map: readonly ArtRow[] = ART_MAP): Map<number, number> {
  const out = new Map<number, number>();
  const blocks = new Map<number, number>();
  for (const r of map) {
    if (!ownCell(r)) continue;
    if (!blocks.has(r.u4 >> 2)) blocks.set(r.u4 >> 2, first + blocks.size * 4);
    out.set(r.u4, blocks.get(r.u4 >> 2)! + (r.u4 & 3));
  }
  return out;
}

/**
 * Whether Ultima IV's tile `t` is a figure - the ships, the horses, the balloon, the Avatar, the classes, the sleeper,
 * the townsfolk, the sea's creatures and the land's (C_3960 lays them over the map) - not a thing that stands.
 */
const isFigure = (t: number): boolean =>
  (t >= 0x10 && t <= 0x18) || t === 0x1f || (t >= 0x20 && t <= 0x2f) || t === 0x38 || (t >= 0x50 && t <= 0x5f) || t >= 0x80;

/**
 * The cells (ownCells from `first`) of the own and plate rows that are things, not figures: the hull's pieces, the
 * wheel, the ankh, the altar, the bridge's rails, the plates - drawn past the actors' cells, but never outlined as a
 * figure is (StandardArt.furniture).
 */
export function furnitureCells(first: number, map: readonly ArtRow[] = ART_MAP): number[] {
  const own = ownCells(first, map);
  return map.filter((r) => own.has(r.u4) && !isFigure(r.u4)).map((r) => own.get(r.u4)!);
}

/** 0xRRGGBB as RGBA in memory order, opaque. */
const rgba = (c: number): number => (0xff000000 | ((c & 0xff) << 16) | (c & 0xff00) | ((c >> 16) & 0xff)) >>> 0;

/** A plate: Remastered's black (originals.ts TONED), its edges the toned magenta, its letter the toned light cyan - 1985's sign in Remastered's colours. */
const PLATE = TONED[0];
const EDGE = TONED[13];
const INK = TONED[11];
/** The edges' width: a pixel of the original's, at the art's grain. */
const RIM = HI;

/** 1985's sign letter, SHAPES.EGA's tile `t`: whether its pixel (x, y) is the letter's (its cyan), not its black or rims. */
function letter1985(shapes: Uint8Array, t: number): (x: number, y: number) => boolean {
  return (x, y) => x >= 0 && y >= 0 && x < 16 && y < 16 && ((shapes[t * 128 + y * 8 + (x >> 1)] >> (x & 1 ? 0 : 4)) & 15) === 3;
}

/** Each of 1985's pixels CELL / 16 a side: a square's pixel `i`'s place in 1985's tile. */
const SCALE = CELL / 16;
const at1985 = (i: number): [number, number] => [Math.floor((i % CELL) / SCALE), Math.floor(i / CELL / SCALE)];

/** A sign's plate (CELL x CELL, opaque), its letter 1985's own (SHAPES.EGA's tile `t`), each pixel SCALE a side. */
function plate(p: { glyph: string; left: boolean; right: boolean }, shapes: Uint8Array, t: number): Uint32Array {
  const out = new Uint32Array(CELL * CELL).fill(rgba(PLATE));
  const on = p.glyph ? letter1985(shapes, t) : () => false;
  for (let i = 0; i < CELL * CELL; i++) {
    const [x, y] = [i % CELL, Math.floor(i / CELL)];
    const edge = y < RIM || y >= CELL - RIM || (p.left && x < RIM) || (p.right && x >= CELL - RIM);
    if (edge) out[i] = rgba(EDGE);
    else if (on(...at1985(i))) out[i] = rgba(INK);
  }
  return out;
}

/**
 * The letters' ink on the board: bone, as a painted inn sign's (the owner's, 2026-12-07: 1985's letters, the gilt too
 * garish beside the rest of the tiles) - its top and left edges lit, its foot and right edges in shade, and the board
 * under a letter's lower right in its shadow (the owner's, 2026-12-01: the letters were flat).
 */
export const LETTER_INK = 0xd2c8b0;
export const LETTER_LIGHT = 0xebe4d2;
export const LETTER_SHADE = 0x8f8672;
/** How much of the board's light its letters' shadow leaves. */
const SHADOW = 0.45;

/**
 * A colour (RGBA in memory order) darkened to `k` of its light - never quite black, the figures' outline's colour
 * (standardArt.ts OUTLINE_COLOUR), which a sign has none of.
 */
const dimmed = (c: number, k: number): number =>
  (0xff000000 |
    (Math.max(1, Math.round(((c >>> 16) & 0xff) * k)) << 16) |
    (Math.max(1, Math.round(((c >>> 8) & 0xff) * k)) << 8) |
    Math.max(1, Math.round((c & 0xff) * k))) >>>
  0;

/** A sign's letter, 1985's own (SHAPES.EGA's tile `t`), on the plain board's square (`board`, CELL x CELL), each pixel SCALE a side. */
function lettered(board: Uint32Array, shapes: Uint8Array, t: number): Uint32Array {
  const out = board.slice();
  const on = letter1985(shapes, t);
  for (let i = 0; i < CELL * CELL; i++) {
    const [x, y] = at1985(i);
    if (on(x, y)) {
      const ink = !on(x, y - 1) || !on(x - 1, y) ? LETTER_LIGHT : !on(x, y + 1) || !on(x + 1, y) ? LETTER_SHADE : LETTER_INK;
      out[i] = rgba(ink);
    } else if (out[i] >>> 24 === 0xff && (on(x - 1, y - 1) || on(x, y - 1) || on(x - 1, y))) out[i] = dimmed(out[i], SHADOW); // the wood, not the clear about it
  }
  return out;
}

/** The plain board's place in the map: the square the signs' letters are lettered on. */
const BOARD = 0x7a;

/**
 * Remastered's art for Ultima IV (one buffer, one derive: the audit's section 2.11). The Standard sheet (`sheet`,
 * `sheetWidth` wide, `manifest`) grown by rows of cells past its own for Ultima IV's own tiles and plates; Ultima V's
 * originals from the baked tiles (`baked`, bakedTiles) by useOriginals, as Ultima V's are from its TILES.16; a `new`
 * row's new tile (`fresh`, newArt.ts: plan 8f) where its sheet has one, else - and for an `own` row - the player's own
 * tile (`shapes`, SHAPES.EGA), put in their cells of the same buffer and drawn by the same original(), lifted off
 * black; a `new at` row's new tile over its Ultima V tile's bytes, drawn as that tile is (Ultima V's own where the
 * sheet has none); the signs' letters 1985's own (the player's SHAPES.EGA) on the new board's square where the new
 * sheet draws it, else on 8c's opaque plate (plate()) - never on 1985's plain plate lifted off its black.
 */
export function remasteredArt(
  sheet: Uint32Array,
  sheetWidth: number,
  manifest: Manifest,
  baked: Uint8Array,
  shapes: Uint8Array,
  lettering: Lettering | null,
  map: readonly ArtRow[] = ART_MAP,
  fresh: NewTiles | null = null,
): U4Remastered {
  const first = sheet.length / (CELL * CELL);
  const own = ownCells(first, map);
  // ASHORE's rows drawn from Ultima V's original in a cell of their own (`u5 <tile> original`), past the own cells - from
  // a block of four of their own, never in a block whose frames a four-frame figure goes through.
  const whole = new Map<number, number>();
  const past = (Math.max(first - 1, ...own.values()) + 4) & ~3;
  for (const r of ASHORE) if (r.source.kind === 'u5' && r.source.original) whole.set(r.u4, past + whole.size);
  // Evil's dressed frames (`u5 <tile> evil`) from a block of four of their own, and the red sphere past them.
  const evilRows = map.filter((r) => r.source.kind === 'u5' && r.source.evil);
  const evilFirst = (Math.max(first - 1, ...own.values(), ...whole.values()) + 4) & ~3;
  const evil = new Map(evilRows.map((r, k) => [r.u4, evilFirst + k]));
  const redSphere = evilFirst + Math.ceil(evilRows.length / 4) * 4;
  // The party's shots (newArt.ts SHOTS) past it, a cell each, from the new sheet where it has them.
  const shotCell = (t: number): number => redSphere + 1 + SHOT_TILES.indexOf(t);
  // The rotted remains past the shots.
  const remains = redSphere + 1 + SHOT_TILES.length;
  // Ultima IV's own mirror figures at their fixed cells (figures.ts), past everything else.
  if (remains >= FIGURE_CELLS_AT) throw new Error("remasteredArt: Ultima IV's cells reach the figures'");
  const last = FIGURE_CELLS_AT + 4 * FIGURE_ARTS.length - 1;
  const rowCells = sheetWidth / CELL;
  const grown = new Uint32Array(Math.ceil((last + 1) / rowCells) * rowCells * CELL * CELL);
  grown.set(sheet);
  const art = new StandardArt(grown, sheetWidth, manifest);
  if (lettering) [art.font, art.runes, art.caps] = [lettering.font, lettering.runes, lettering.caps];
  const tiles = new Uint8Array((last + 1) * 128);
  tiles.set(baked.subarray(0, 512 * 128));
  // New art in an Ultima V tile's place (the shallows: the owner, 2026-11-22) over that tile's bytes, so it is drawn,
  // rolled and painted from as that tile is (Ultima V's own where the new sheet has none).
  for (const r of map) {
    const at = inPlace(r);
    if (at !== undefined && fresh?.drawn.has(r.u4)) tiles.set(fresh.tiles.subarray(r.u4 * 128, r.u4 * 128 + 128), at * 128);
  }
  const standIns: number[] = [];
  for (const r of map)
    if (ownCell(r) && r.source.kind !== 'plate') {
      const cell = own.get(r.u4)!;
      const from = r.source.kind === 'new' && fresh?.drawn.has(r.u4) ? fresh.tiles : shapes;
      tiles.set(from.subarray(r.u4 * 128, r.u4 * 128 + 128), cell * 128);
      standIns.push(cell);
    }
  const shots: Partial<Record<ShotArt, number[]>> = {};
  for (const [kind, [from, n]] of Object.entries(SHOTS) as [ShotArt, readonly [number, number]][]) {
    const frames = Array.from({ length: n }, (_, k) => from + k);
    if (!fresh || !frames.every((t) => fresh.drawn.has(t))) continue;
    for (const t of frames) {
      tiles.set(fresh.tiles.subarray(t * 128, t * 128 + 128), shotCell(t) * 128);
      standIns.push(shotCell(t));
    }
    shots[kind] = frames.map(shotCell);
  }
  // The shared figures (figures.ts) in their cells, made from the baked Ultima V figures (ui/figureArt.ts), each frame
  // with its mask.
  const masks: [number, string[][]][] = [];
  for (const [key, frames] of figureArt(baked)) {
    const base = figureCellOf(key);
    frames.forEach(({ px }, n) => {
      tiles.set(packed(px), (base + n) * 128);
      standIns.push(base + n);
    });
    masks.push([base, frames.map((d) => d.mask)]);
  }
  // Ultima V's figures the map draws from copies (figures.ts COPIED_FIGURES), each frame with its regions as a mask.
  for (const [key, from] of Object.entries(COPIED_FIGURES)) {
    const base = figureCellOf(key);
    for (let n = 0; n < 4; n++) {
      tiles.set(baked.subarray((from + n) * 128, (from + n + 1) * 128), (base + n) * 128);
      standIns.push(base + n);
    }
    const mask = (n: number): string[] => {
      const regions = labels(baked, from, n);
      return Array.from({ length: 16 }, (_, y) => regions.slice(16 * y, 16 * y + 16).join(''));
    };
    masks.push([base, [0, 1, 2, 3].map(mask)]);
  }
  for (const r of ASHORE) {
    const cell = whole.get(r.u4);
    if (cell === undefined || r.source.kind !== 'u5') continue;
    tiles.set(baked.subarray(r.source.tile * 128, r.source.tile * 128 + 128), cell * 128);
    standIns.push(cell);
  }
  art.useOriginals(tiles);
  // Shores where the forest meets the water, as where the grass does (shore.ts ShoreStyle forest; the owner's,
  // 2026-12-09): the waterline wandering through the trees, a beach of grass and sand before them.
  art.shoreForest(true);
  // A stand-in lifted off black alone: original() lifts a tile off whichever of Ultima V's grounds its edge matches
  // most (originals.ts GROUNDS), and those are not Ultima IV's - the white hull side would lose the hex floor's lines.
  // So it is derived from a buffer holding it alone, the grounds' places empty; Ultima V's own as before.
  const alone = new Uint8Array(tiles.length);
  art.useDerived(tiles, standIns, (from, t, tick) => {
    if (t < first) return original(from, t, tick);
    alone.set(from.subarray(t * 128, t * 128 + 128), t * 128);
    return original(alone, t, tick);
  });
  for (const c of furnitureCells(first, map)) art.furniture.add(c);
  const tileOf = Uint16Array.from(map, (r) =>
    r.source.kind === 'u5' || r.source.kind === 'sheet'
      ? r.source.tile
      : r.source.kind === 'figure'
        ? figureCellOf(r.source.name) + r.source.frame - 1
        : (inPlace(r) ?? own.get(r.u4)!),
  );
  // Each figure dressed through its mask (figures.ts).
  for (const [base, frames] of masks) addMask(base, frames);
  const board = map[BOARD]?.source.kind === 'new' && fresh?.drawn.has(BOARD) ? art.figure(tileOf[BOARD]) : null;
  for (const r of map)
    if (r.source.kind === 'plate')
      art.put(own.get(r.u4)!, board ? (r.source.glyph ? lettered(board, shapes, r.u4) : board.slice()) : plate(r.source, shapes, r.u4));
  for (const r of evilRows)
    if (r.source.kind === 'u5') {
      const c = evil.get(r.u4)!;
      art.put(c, evilFrame(tiles, r.source.tile, r.source.tile & ~3));
      tileOf[r.u4] = c;
    }
  art.put(redSphere, art.figure(tileOf[0x4e]).map(reddened));
  art.put(remains, rottedFrame(tiles, ASLEEP_ART));
  const ashoreOf = tileOf.slice();
  for (const r of ASHORE) if (r.source.kind === 'u5' || r.source.kind === 'sheet') ashoreOf[r.u4] = whole.get(r.u4) ?? r.source.tile;
  // A thing, never outlined as a figure is.
  for (const c of whole.values()) art.furniture.add(c);
  return {
    art,
    tiles,
    tileOf,
    ashoreOf,
    redSphere,
    remains,
    shots,
    women: [[figureCellOf('robes'), figureCellOf('robes') + 1]],
    rows: (u4) => (map[u4]?.source.kind === 'u5' ? (map[u4].source as { rows?: number }).rows : undefined),
  };
}

/** A sheet in public/graphics as RGBA, its width; `exact`, its colours as stored (the baked sheet's EGA values). */
export async function fetchSheet(file: string, exact = false): Promise<{ px: Uint8ClampedArray; width: number }> {
  const res = await fetch(`${import.meta.env.BASE_URL}graphics/${file}`);
  if (!res.ok) throw new Error(`${file}: ${res.status}`);
  const blob = await res.blob();
  // Its colours as stored, from its own bytes (data/png.ts): no canvas, whose read back a browser guarding against
  // fingerprinting (Brave's farbling) nudges - a dot in every hidden square on the //e (the owner's report, 2026-12-15).
  if (exact)
    try {
      return await decodeSheet(new Uint8Array(await blob.arrayBuffer()));
    } catch {
      // A PNG it does not read (or no DecompressionStream): through a canvas, as before, its noise filtered.
    }
  const bitmap = await createImageBitmap(blob, exact ? { colorSpaceConversion: 'none', premultiplyAlpha: 'none' } : {});
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(bitmap, 0, 0);
  const px = ctx.getImageData(0, 0, bitmap.width, bitmap.height).data;
  if (exact) sixBits(px);
  return { px, width: bitmap.width };
}

/**
 * The owner's filter for a canvas's farbling (2026-12-15): each colour to six bits and back, the noise in its low bits
 * gone - black left black - at the cost of a colour that was not six bits to begin with moving a step.
 */
export function sixBits(px: Uint8ClampedArray): void {
  for (let i = 0; i < px.length; i++) {
    if ((i & 3) === 3) continue; // alpha as it is
    const v = Math.round((px[i] * 63) / 255);
    px[i] = (v << 2) | (v >> 4);
  }
}

/** The new art's tiles (newArt.ts), fetched as the app runs; null where its sheet cannot be had (the stand-ins then). */
export async function loadNewTiles(): Promise<NewTiles | null> {
  try {
    const sheet = await fetchSheet(NEW_TILES_FILE, true);
    return newTilesFrom(new Uint8Array(sheet.px.buffer, sheet.px.byteOffset, sheet.px.length), sheet.width);
  } catch {
    return null;
  }
}

/**
 * Remastered's art for Ultima IV, fetched as the app runs: the Standard sheet and its manifest, the baked tiles, the
 * new art's (where it cannot be had, its rows' stand-ins), and the player's `shapes` (SHAPES.EGA); by `map` (the dev
 * pages give standIns() for the art before the new). Null where a sheet but the new art's cannot be had (offline, its
 * cache not yet filled), as loadStandardArt's is.
 */
export async function loadRemastered(
  shapes: Uint8Array,
  lettering: Lettering | null,
  map: readonly ArtRow[] = ART_MAP,
): Promise<U4Remastered | null> {
  try {
    const base = `${import.meta.env.BASE_URL}graphics/`;
    const [sheet, manifest, baked, fresh] = await Promise.all([
      fetchSheet('standard-tiles.png'),
      fetch(`${base}standard-tiles.json`).then((r) => r.json() as Promise<Manifest>),
      fetchSheet('u4-u5-tiles.png', true),
      loadNewTiles(),
    ]);
    const px = new Uint8Array(baked.px.buffer, baked.px.byteOffset, baked.px.length);
    // Read only: remasteredArt copies the sheet into its own, grown.
    const rgba = new Uint32Array(sheet.px.buffer, sheet.px.byteOffset, sheet.px.length / 4);
    return remasteredArt(rgba, sheet.width, manifest, bakedTiles(px, baked.width), shapes, lettering, map, fresh);
  } catch {
    return null;
  }
}
