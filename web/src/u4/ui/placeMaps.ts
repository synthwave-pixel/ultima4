/**
 * placeMaps.ts
 *
 * The maps of the places the party goes inside, for Ultima V's map (ui/worldMapView.ts WorldMapPlace; Ultima V's #84,
 * the owner's for Ultima IV: docs/superpowers/specs/2026-11-29-u4-place-maps-design.md): a town's floor drawn square by
 * square from its file - every square the party has seen of it (U4Game.fog's place record, marked as the view shows
 * them: britFog.ts seeTown), the rest dark - and a dungeon's level as Ultima V's maps draw its own (ui/interiorMap.ts
 * dungeonPicture): each cell the party has seen (U4Game.mapped, levelMap.ts) in the in-view map's own look - Remastered's
 * its cobbles and its rock in the dungeon's light - a trap or a secret door only once found; where the party is on it,
 * its passages unrolled round it, the party in the middle. Ultima IV's own, beside its world map (worldMap.ts): Ultima
 * V's pictures read Ultima V's files.
 */

import { EGA_PALETTE as EGA } from '../../data/tiles.ts';
import { levelCells as cellsRound, unrolled } from '../../game/dungeonMap.ts';
import { tinted } from '../../ui/colours.ts';
import type { TileFigures, WorldMapLevel, WorldMapPlace } from '../../ui/worldMapView.ts';
import { readDungeon } from '../data/dungeons.ts';
import { readTown } from '../data/maps.ts';
import { lightOf } from '../game/corridorView.ts';
import { DUNGEON_FILES } from '../game/dungeon.ts';
import { remastered } from '../game/enhanced.ts';
import type { U4Game } from '../game/game.ts';
import { cellLookOf, FOUND, levelSeen } from '../game/levelMap.ts';
import { PLACE_FILES } from '../game/town.ts';

/** Both maps are drawn this many pixels square, as Ultima V's are (interiorMap.ts INTERIOR_PIXELS). */
export const PLACE_PIXELS = 512;
const TOWN = 32;
const TOWN_CELL = PLACE_PIXELS / TOWN; // 16
const LEVEL = 8;
const DARK = 0xff0a0a0a;
/** The places that are townes, castles and villages (1-16), and the dungeons (17-24, the Abyss the last). */
const LAST_TOWN = 16;
const LAST_DUNGEON = 24;
/** Lord British's castle: its second floor (town.ts klimb, LCB_2), the only place with two. */
const CASTLE = 1;

/** An EGA colour (0xRRGGBB) as a page's pixel (0xAABBGGRR). */
const pixel = (rgb: number): number => (0xff000000 | ((rgb & 0xff) << 16) | (rgb & 0xff00) | (rgb >> 16)) >>> 0;

/**
 * Tile `tile` drawn `size` pixels square at (ox, oy) of `out`, nearest: the look's figure where it has one (Remastered's,
 * scaled), its clear pixels left as they were, else the screen's own tile (16 by 16, four bits a pixel) - `over` what is
 * there, its black left. In `tint` where given (Remastered's dungeon light, as Ultima V's).
 */
function drawTile(
  tiles: Uint8Array,
  art: TileFigures | null,
  tile: number,
  out: Uint32Array,
  ox: number,
  oy: number,
  size: number,
  over = false,
  tint?: number,
): void {
  const figure = art?.figure(tile);
  const cell = figure ? Math.round(Math.sqrt(figure.length)) : 16;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const [sx, sy] = [Math.floor(((x + 0.5) * cell) / size), Math.floor(((y + 0.5) * cell) / size)];
      let v: number;
      if (figure) {
        v = figure[sy * cell + sx];
        if (v >>> 24 < 128) continue;
      } else {
        const byte = tiles[tile * 128 + sy * 8 + (sx >> 1)];
        const c = sx & 1 ? byte & 15 : byte >> 4;
        if (over && c === 0) continue;
        v = pixel(EGA[c]);
      }
      if (tint !== undefined) v = pixel(tinted(((v & 0xff) << 16) | (v & 0xff00) | ((v >> 16) & 0xff), tint));
      out[(oy + y) * PLACE_PIXELS + ox + x] = v;
    }
}

function fillRect(px: Uint32Array, x0: number, y0: number, w: number, h: number, v: number): void {
  for (let y = Math.max(0, y0); y < Math.min(PLACE_PIXELS, y0 + h); y++)
    px.fill(v, y * PLACE_PIXELS + Math.max(0, x0), y * PLACE_PIXELS + Math.min(PLACE_PIXELS, x0 + w));
}

/** Where the party stands: a white square about a red heart (Ultima V's markParty), a quarter of `cell` across. */
function markParty(px: Uint32Array, cx: number, cy: number, cell: number): void {
  const [outer, inner] = [Math.max(8, cell >> 2), Math.max(4, cell >> 3)];
  fillRect(px, cx - (outer >> 1), cy - (outer >> 1), outer, outer, 0xfffefefe);
  fillRect(px, cx - (inner >> 1), cy - (inner >> 1), inner, inner, 0xff5050ff);
}

/** A town's floor as its file has it (`<PLACE>.ULT`; the castle's floors LCB_1.ULT and LCB_2.ULT, as town.ts loads them). */
function townMap(g: U4Game, location: number, floor: number): Uint8Array {
  const file = location === CASTLE ? `LCB_${floor}` : PLACE_FILES[location - 1];
  return readTown(g.data.files.get(`${file}.ULT`)).map;
}

/** Floor `floor` (1, or the castle's 2) of town `location`: the squares seen, the rest dark; the party where it stands, where `lit`. */
export function townPicture(
  g: U4Game,
  location: number,
  floor: number,
  tiles: Uint8Array,
  art: TileFigures | null,
  lit = true,
): Uint32Array {
  const px = new Uint32Array(PLACE_PIXELS * PLACE_PIXELS).fill(DARK);
  const seen = g.fog.placeSeen(location, floor - 1);
  if (!seen) return px;
  const map = townMap(g, location, floor);
  for (let y = 0; y < TOWN; y++)
    for (let x = 0; x < TOWN; x++)
      if (seen[y * TOWN + x]) drawTile(tiles, art, map[y * TOWN + x], px, x * TOWN_CELL, y * TOWN_CELL, TOWN_CELL);
  const s = g.s;
  if (lit && g.town && s.location === location && g.town.floor === floor)
    markParty(px, s.x * TOWN_CELL + TOWN_CELL / 2, s.y * TOWN_CELL + TOWN_CELL / 2, 32);
  return px;
}

/** Level `z` of dungeon `location` as it stands: the party's dungeon's live (secret doors opened), else its file's. */
function levelBytes(g: U4Game, location: number, z: number): Uint8Array {
  if (g.inDungeon && g.dungeon && g.s.location === location) return g.dungeon.levels[z];
  return readDungeon(g.data.files.get(`${DUNGEON_FILES[location - 17]}.DNG`)).levels[z];
}

/**
 * Level `z` of dungeon `location` as Ultima V's maps draw a level (interiorMap.ts dungeonPicture): each cell seen in the
 * in-view map's look (Remastered's where the screen draws it: its rock in the dungeon's light), the rest dark. Where the
 * party is on it (out of a fight), its passages unrolled from where it stands (game/dungeonMap.ts levelCells), as many
 * cells out as they reach - seven where the level loops round - the party's mark in the middle, steady; else the
 * level's own eight by eight in the same nine cells' frame.
 */
export function dungeonPicture(g: U4Game, location: number, z: number, tiles: Uint8Array, art: TileFigures | null): Uint32Array {
  const px = new Uint32Array(PLACE_PIXELS * PLACE_PIXELS).fill(DARK);
  const seen = levelSeen(g, location, z);
  if (!seen) return px;
  const levelOf = levelBytes(g, location, z);
  const s = g.s;
  const here = g.inDungeon && !g.battle && s.location === location && s.z === z;
  let cells = here ? cellsRound(g, seen, 12) : [];
  const round = cells.length > 0;
  let r = 4;
  if (round) {
    r = unrolled(g) ? Math.max(4, ...cells.map((c) => Math.max(Math.abs(c.i), Math.abs(c.j)))) : 7;
    cells = cells.filter((c) => Math.abs(c.i) <= r && Math.abs(c.j) <= r);
  } else
    for (let y = 0; y < LEVEL; y++) for (let x = 0; x < LEVEL; x++) if (seen[y * LEVEL + x] & 1) cells.push({ i: x - 4, j: y - 4, x, y });
  const size = Math.floor(PLACE_PIXELS / (r * 2 + 1));
  const at = (PLACE_PIXELS - size * (r * 2 + 1)) >> 1;
  const light = art && remastered(g) ? lightOf(location - 16) : undefined;
  for (const { i, j, x, y } of cells) {
    const k = y * LEVEL + x;
    const look = cellLookOf(levelOf[k], (seen[k] & FOUND) !== 0, light);
    const [ox, oy] = [at + (i + r) * size, at + (j + r) * size];
    look.tiles.forEach((t, n) => drawTile(tiles, art, t.tile, px, ox, oy, size, n > 0, t.tint));
    if (look.box !== undefined) {
      const b = Math.max(2, Math.round((size * 2) / 5));
      fillRect(px, ox + ((size - b) >> 1), oy + ((size - b) >> 1), b, b, pixel(EGA[look.box & 15]));
    }
  }
  if (round) markParty(px, at + r * size + (size >> 1), at + r * size + (size >> 1), size);
  return px;
}

/** A place's name from the player's files (the Abyss's "!" left off, as the journal and the world map leave it). */
const nameOf = (g: U4Game, location: number): string => g.data.exe.placeNames[location - 1].replace(/!+$/, '');

/**
 * The levels of place `location` (1-24) the party has seen, the highest first - the castle's second floor over its
 * first, a dungeon's first level down to its eighth - and the one its map opens on: the party's, where it is there,
 * else a town's ground floor, a dungeon's first seen.
 */
export function placeLevels(
  g: U4Game,
  location: number,
  tiles: Uint8Array,
  art: TileFigures | null,
): { levels: WorldMapLevel[]; opensOn: number } {
  const name = nameOf(g, location);
  const s = g.s;
  if (location <= LAST_TOWN) {
    const floors = (location === CASTLE ? [2, 1] : [1]).filter((f) => g.fog.placeSeen(location, f - 1));
    const levels = floors.map((f) => ({
      name: floors.length > 1 || location === CASTLE ? `${name}, level ${f}` : name,
      picture: (lit: boolean) => townPicture(g, location, f, tiles, art, lit),
    }));
    const on = g.town && s.location === location ? floors.indexOf(g.town.floor) : floors.indexOf(1);
    return { levels, opensOn: Math.max(0, on) };
  }
  const zs = [0, 1, 2, 3, 4, 5, 6, 7].filter((z) => levelSeen(g, location, z));
  const levels = zs.map((z) => ({ name: `${name}, level ${z + 1}`, picture: () => dungeonPicture(g, location, z, tiles, art) }));
  const on = g.inDungeon && s.location === location ? zs.indexOf(s.z) : 0;
  return { levels, opensOn: Math.max(0, on) };
}

/** The map of place `location` (1-24) where the party has seen any of it (A on its mark: worldMapView.ts placeMap). */
export function placeMap(g: U4Game, location: number, tiles: Uint8Array, art: TileFigures | null): WorldMapPlace | null {
  if (!Number.isInteger(location) || location < 1 || location > LAST_DUNGEON) return null;
  const { levels, opensOn } = placeLevels(g, location, tiles, art);
  return levels.length ? { size: PLACE_PIXELS, levels, opensOn, blinks: location <= LAST_TOWN } : null;
}

/** The map of the town or dungeon the party is in, out of a fight - its first page (worldMapView.ts here). */
export function herePlace(g: U4Game, tiles: Uint8Array, art: TileFigures | null): WorldMapPlace | null {
  if (g.battle) return null;
  const loc = g.s.location;
  if (!(g.town && loc >= 1 && loc <= LAST_TOWN) && !(g.inDungeon && loc > LAST_TOWN && loc <= LAST_DUNGEON)) return null;
  return placeMap(g, loc, tiles, art);
}
