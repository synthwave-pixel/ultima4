/**
 * dungeons.ts
 *
 * The dungeons (.DNG), as U4_DNG.C walks them and C_7FFD (U4_COMBC.C) opens their rooms.
 *
 * - First, 8 levels of 8x8 cells, a byte each: the high nibble what the cell is (Cell), the low nibble its detail
 *   (a room's number, which orb, which field...).
 * - Then the rooms, 256 bytes each: 16 in a dungeon, 64 in the Abyss (four to each pair of levels). A room is four
 *   triggers of 4 bytes (the tile to put, where stepping sets it off, and two places it changes, each packed
 *   x << 4 | y), the 16 foes' tiles, x and y, where the party's 8 stand for each of the four ways in, and the 11x11
 *   field at 0x80.
 */

export enum Cell {
  Corridor = 0,
  LadderUp,
  LadderDown,
  LadderBoth,
  Chest,
  HoleUp,
  HoleDown,
  Orb,
  Trap,
  Fountain,
  Field,
  Altar,
  Door,
  Room,
  SecretDoor,
  Wall,
}

export interface Trigger {
  tile: number;
  at: [number, number];
  to1: [number, number];
  to2: [number, number];
}

export interface Room {
  triggers: Trigger[];
  foeTile: Uint8Array;
  foeX: Uint8Array;
  foeY: Uint8Array;
  /** Where the party stands, by the way it came in (0-3): 8 places each. */
  partyX: Uint8Array[];
  partyY: Uint8Array[];
  /** 11x11 tiles, row by row. */
  map: Uint8Array;
}

export interface Dungeon {
  levels: Uint8Array[];
  rooms: Room[];
}

const LEVELS = 8 * 64;
const ROOM = 0x100;

const place = (b: number): [number, number] => [b >> 4, b & 0x0f];

function readRoom(r: Uint8Array): Room {
  return {
    triggers: Array.from({ length: 4 }, (_, i) => ({
      tile: r[i * 4],
      at: place(r[i * 4 + 1]),
      to1: place(r[i * 4 + 2]),
      to2: place(r[i * 4 + 3]),
    })),
    foeTile: r.slice(0x10, 0x20),
    foeX: r.slice(0x20, 0x30),
    foeY: r.slice(0x30, 0x40),
    partyX: Array.from({ length: 4 }, (_, d) => r.slice(0x40 + d * 16, 0x48 + d * 16)),
    partyY: Array.from({ length: 4 }, (_, d) => r.slice(0x48 + d * 16, 0x50 + d * 16)),
    map: r.slice(0x80, 0x80 + 121),
  };
}

export function readDungeon(data: Uint8Array): Dungeon {
  const rooms = data.length === LEVELS + 64 * ROOM ? 64 : 16;
  if (data.length !== LEVELS + rooms * ROOM)
    throw new Error(`DNG: ${data.length} bytes, expected ${LEVELS + 16 * ROOM} (or the Abyss's ${LEVELS + 64 * ROOM})`);
  return {
    levels: Array.from({ length: 8 }, (_, z) => data.slice(z * 64, (z + 1) * 64)),
    rooms: Array.from({ length: rooms }, (_, i) => readRoom(data.subarray(LEVELS + i * ROOM, LEVELS + (i + 1) * ROOM))),
  };
}

/** What the cell at (x, y) of level z is, and its detail. */
export function cellAt(d: Dungeon, z: number, x: number, y: number): { cell: Cell; low: number } {
  const b = d.levels[z][(y & 7) * 8 + (x & 7)];
  return { cell: (b >> 4) as Cell, low: b & 0x0f };
}
