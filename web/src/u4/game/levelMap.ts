/**
 * levelMap.ts
 *
 * The dungeon map below (the port's, decision 7 of `docs/u4-dungeon-audit.md`: Ultima V's map, game/dungeonMap.ts, in
 * every mode): what the party has seen of each level of each dungeon, kept per dungeon and level beside the save (as
 * the journal is, never inside PARTY.SAV) - a cell SEEN once the view has shown it (dungeonView.ts), and FOUND once a
 * trap in it has sprung (C_9209) or a secret door in it has been walked into. Peer and View (C_C23B's flood) leave the
 * map only its rock in Story and Modern since 547a6492, and nothing in Classic, so they find neither (playtest F27).
 * The map shows a trap or a secret door only once FOUND; till then a trap is the passage it lies in, a secret door the
 * wall it looks.
 */

import { artTile, fighterFigure } from './viewArt.ts';
import {
  dungeonMapSource,
  FIELD_COLOURS,
  passable,
  type CellLook,
  type DungeonMapSource,
  type Kind,
  type MapLevel,
} from '../../game/dungeonMap.ts';
import { Colour } from '../../ui/colours.ts';
import { memberTile } from './battle.ts';
import { ENHANCED_LOG_ROW, enhanced, remastered } from './enhanced.ts';
import { dungeonLight } from './corridorView.ts';
import { cell } from './dungeon.ts';
import { shownCreatures } from './dungeonView.ts';
import type { U4Game } from './game.ts';

/** A cell the view (or a gem) has shown. */
export const SEEN = 1;
/** A cell whose trap or secret door has been found (sprung, walked into, or shown by Peer or View). */
export const FOUND = 2;

/** Per "<location>.<z>": the level's 64 cells (y * 8 + x), each SEEN and FOUND's bits. */
export type MappedState = Record<string, Uint8Array>;

const CELLS = 64;
const KEY = /^\d+\.[0-7]$/;
const DIGITS = /^[0-3]{64}$/;

const keyOf = (location: number, z: number): string => `${location}.${z}`;

/** The record of level `z` (the party's, by default) of the dungeon the party is in, made the first time. */
export function levelRecord(g: U4Game, z = g.s.z): Uint8Array {
  const key = keyOf(g.s.location, z);
  return (g.mapped[key] ??= new Uint8Array(CELLS));
}

/** Cells of the dungeon the party is in, each [z, x, y], given `bits` (SEEN, FOUND). */
export function markCells(g: U4Game, cells: readonly (readonly [number, number, number])[], bits: number): void {
  for (const [z, x, y] of cells) if (z >= 0 && z < 8) levelRecord(g, z)[(y & 7) * 8 + (x & 7)] |= bits;
}

/** The record as the save holds it: a level 64 digits, 0-3. */
export function encodeMapped(m: MappedState): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, cells] of Object.entries(m)) out[key] = Array.from(cells, (c) => String(c & 3)).join('');
  return out;
}

/** A save's record as far as it is sound: a level whose key or digits are not is dropped (older saves have none). */
export function validMapped(d: unknown): MappedState {
  const out: MappedState = {};
  if (!d || typeof d !== 'object') return out;
  for (const [key, text] of Object.entries(d as Record<string, unknown>))
    if (KEY.test(key) && typeof text === 'string' && DIGITS.test(text)) out[key] = Uint8Array.from(text, (c) => Number(c));
  return out;
}

/** What each high nibble is on the map (data/dungeons.ts Cell): a trap (8) and a secret door (E) as they look till found. */
const KINDS: readonly Kind[] = [
  'floor', // corridor
  'up',
  'down',
  'updown',
  'chest',
  'floor', // a hole above: drawn only, in no shipped file
  'pit', // a hole below
  'orb',
  'floor', // a trap, till found
  'fountain',
  'field',
  'altar',
  'door',
  'roomDoor',
  'rock', // a secret door, till found
  'rock',
];
/** A field's colour on the map by its kind (poison 0, energy 1, fire 2, sleep 3): green, blue, red, magenta. */
const FIELD_COLOUR = [1, 3, 2, 0];

/**
 * The Standard look's cells in PC EGA (the Enhanced screen's map, game/dungeonMap.ts CellLook): Ultima IV's own tiles -
 * the rock the brick wall and a passage the tiled floor of DNG0-6.CON's rooms (0x7F, 0x16), and what stands in the
 * passage over it, as the line view draws it (dungeonView.ts: the chest, the orb, the fountain's water, the altar, a
 * field); a pit the original's black box, a trap found a red one.
 */
const WALL = 0x7f;
const FLOOR = 0x16;
const STANDS: Partial<Record<Kind, number[]>> = {
  up: [0x1b],
  down: [0x1c],
  updown: [0x1c, 0x1b], // the up ladder over the down
  chest: [FLOOR, 0x3c],
  fountain: [FLOOR, 0x02],
  orb: [FLOOR, 0x4e],
  altar: [FLOOR, 0x4a],
  door: [FLOOR, 0x3b],
  roomDoor: [FLOOR, 0x3b],
};
/** A field's tile by its kind on the map (the colour's order, FIELD_COLOUR's inverse): sleep, poison, fire, energy. */
const FIELD_TILE = [0x47, 0x44, 0x46, 0x45];

/**
 * Remastered's cells (Ultima V's cellLook, ultima5DungeonMap.ts), in Ultima IV's tiles through the art (`art`): the
 * rock the brick wall in the dungeon's `light`, a passage the cobbles, a door alone, the ladders, the chest, the
 * fountain's water, the orb and the altar over the cobbles; a pit the cobbles and a black box, a trap found a red one,
 * a field the cobbles and its colour's box.
 */
const COBBLES = 0x3e;
const DOOR = 0x3b;
function remasteredLook(kind: Kind, detail: number, art: (t: number) => number, light: number): CellLook {
  const tiles = (...ts: number[]) => ts.map((t) => ({ tile: art(t) }));
  if (kind === 'rock' || kind === 'rubble') return { tiles: [{ tile: art(WALL), tint: light }] };
  if (kind === 'field') return { tiles: tiles(COBBLES), box: FIELD_COLOURS[detail & 3] + 8 };
  if (kind === 'pit') return { tiles: tiles(COBBLES), box: Colour.black };
  if (kind === 'trap') return { tiles: tiles(COBBLES), box: Colour.red };
  // The ladders over the cobbles, open: their dark shaft lets the floor through (the owner's, 2026-12-11).
  if (kind === 'up' || kind === 'down' || kind === 'updown')
    return { tiles: [{ tile: art(COBBLES) }, ...STANDS[kind]!.map((t) => ({ tile: art(t), open: true }))] };
  if (kind === 'door' || kind === 'roomDoor') return { tiles: tiles(DOOR) };
  return { tiles: tiles(COBBLES, ...(STANDS[kind] ?? [FLOOR]).slice(1)) };
}

function pcEgaLook(kind: Kind, detail: number): CellLook {
  if (kind === 'rock' || kind === 'rubble') return { tiles: [{ tile: WALL }] };
  if (kind === 'field') return { tiles: [{ tile: FLOOR }, { tile: FIELD_TILE[detail & 3] }] };
  if (kind === 'pit') return { tiles: [{ tile: FLOOR }], box: Colour.black };
  if (kind === 'trap') return { tiles: [{ tile: FLOOR }], box: Colour.red };
  return { tiles: (STANDS[kind] ?? [FLOOR]).map((tile) => ({ tile })) };
}

/**
 * A dungeon cell's byte (data/dungeons.ts Cell) as the place maps draw it (u4/ui/placeMaps.ts), in Ultima IV's tiles:
 * the in-view map's look - Remastered's (remasteredLook) where the dungeon's `light` is given, its rock in it, else PC
 * EGA's (pcEgaLook) - a trap and a secret door as they look till `found`.
 */
export function cellLookOf(byte: number, found: boolean, light?: number): CellLook {
  const k = byte >> 4;
  const kind: Kind = found && k === 8 ? 'trap' : found && k === 0xe ? 'door' : KINDS[k];
  const detail = (byte & 0xf0) === 0xa0 ? FIELD_COLOUR[byte & 3] : 0;
  return light === undefined ? pcEgaLook(kind, detail) : remasteredLook(kind, detail, (t) => t, light);
}

/** The record of level `z` of dungeon `location`, if the party has seen any of it. */
export function levelSeen(g: U4Game, location: number, z: number): Uint8Array | undefined {
  const r = g.mapped[keyOf(location, z)];
  return r && r.some((c) => c & SEEN) ? r : undefined;
}

/** What a gem shows of the level: its cells (y * 8 + x, non-zero), and whether the square (i, j) from the party is one. */
export interface GemSight {
  cells: Uint8Array;
  reached: (i: number, j: number) => boolean;
}

/** A gem's sight of the level while it is shown (peer.ts dungeonVision): what the map draws in place of the record. */
const gemSights = new WeakMap<U4Game, GemSight>();

/** The level drawn as `sight` while it is set; null, the record again. */
export function gemSight(g: U4Game, sight: GemSight | null): void {
  if (sight) gemSights.set(g, sight);
  else gemSights.delete(g);
}

/** The party's level as the dungeon map reads it (game/dungeonMap.ts MapLevel). */
function u4Level(g: U4Game): MapLevel {
  const at = (x: number, y: number): number => cell(g, g.s.z, x, y);
  const found = (x: number, y: number): boolean => ((g.mapped[keyOf(g.s.location, g.s.z)]?.[(y & 7) * 8 + (x & 7)] ?? 0) & FOUND) !== 0;
  const kind = (x: number, y: number): Kind => {
    const k = at(x, y) >> 4;
    if (found(x, y) && k === 8) return 'trap';
    if (found(x, y) && k === 0xe) return 'door';
    return KINDS[k];
  };
  return {
    get scene() {
      return keyOf(g.s.location, g.s.z);
    },
    get x() {
      return g.s.x;
    },
    get y() {
      return g.s.y;
    },
    // Party.facing (W 0, N 1, E 2, S 3) as the map's pointer reads it (N 0, E 1, S 2, W 3).
    get facing() {
      return (g.s.facing + 3) & 3;
    },
    kind,
    detail: (x, y) => ((at(x, y) & 0xf0) === 0xa0 ? FIELD_COLOUR[at(x, y) & 3] : 0),
    // A secret door joins the level up, found or not: 1985 walks through it.
    joins: (x, y) => (at(x, y) & 0xf0) === 0xe0 || passable(kind(x, y)),
    known: () => gemSights.get(g)?.cells ?? g.mapped[keyOf(g.s.location, g.s.z)],
    // No light: nothing is seen (the view's "It's Dark!"), and the eight round are felt, not kept (game/dungeonMap.ts) -
    // but a gem's sight, which needs none.
    get dark() {
      return g.s.flying === 0 && !gemSights.has(g);
    },
    // A gem's sight is 22 squares a side (C_C23B), and the map is drawn as far.
    get sight() {
      return gemSights.get(g)?.reached ?? null;
    },
    // Each the view shows (dungeonView.ts shownCreatures), walking as its slot in the level's table where one stands there.
    creatures: () =>
      shownCreatures(g).map((c, k) => {
        const n = g.monsters;
        const slot = n.tile.findIndex((t, i) => t !== 0 && n.movement[i] === g.s.z && n.x[i] === c.x && n.y[i] === c.y);
        return { ...c, tile: artTile(g, c.tile), mover: slot >= 0 ? `a${slot}` : `c${k}` };
      }),
    // The Enhanced screen's map in PC EGA's tiles (pcEgaLook), in Remastered as Ultima V's Remastered map draws its own
    // (remasteredLook); Retro's draws the map's own shapes.
    look: (kind, detail) => {
      if (!enhanced(g)) return { tiles: [] };
      if (remastered(g)) return remasteredLook(kind, detail, (t) => artTile(g, t), dungeonLight(g));
      return pcEgaLook(kind, detail);
    },
  };
}

/**
 * Ultima IV's dungeon as the dungeon map reads it (game/dungeonMap.ts DungeonMapSource): the line view's box (8-0xB7,
 * the Enhanced screen's map square too); in Retro the map over the view (the corner or the whole view, Settings'
 * "Dungeon map"), in Enhanced the Standard look's - the small map round the party over the log under the panel for
 * eight (from row 11: enhanced.ts), or the whole level in the view's place (Change view), the leader's figure on it;
 * the party's level while below, and not while a fight has the view.
 */
export function u4DungeonMap(g: U4Game): DungeonMapSource {
  const level = u4Level(g);
  return {
    view: { x1: 8, y1: 8, x2: 0xb7, y2: 0xb7 },
    standard: () => enhanced(g),
    compact: () => enhanced(g),
    slotRow: ENHANCED_LOG_ROW,
    leader: () => fighterFigure(g, 0, memberTile(g, 0)).tile,
    level: () => (g.inDungeon && g.dungeon && g.s.z >= 0 && !g.battle ? level : null),
  };
}

/**
 * Whether the dungeon is walked by the compass (the port's, as Ultima V's dungeonMap.ts byCompass): the whole map up -
 * the Standard look's whole-level map, or the map over the whole view.
 */
export function byCompass(g: U4Game): boolean {
  return dungeonMapSource(g)?.standard() ? g.options.dungeonView === 'full' : g.options.dungeonMap === 'full';
}

/** The map's settings as A's Map line names them (menu.ts's Appearance's "Dungeon map"). */
export const MAP_NAMES = { off: 'Off', small: 'Corner', full: 'Whole view' } as const;
