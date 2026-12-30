/**
 * maps.ts
 *
 * Britannia (WORLD.MAP) and the towns (.ULT), as AVATAR.EXE reads them.
 *
 * - WORLD.MAP is 256x256 tiles, a byte each, stored as 64 chunks of 32x32; the chunks go across and then down,
 *   chunk (cx, cy) at (cy * 8 + cx) * 1024 (C_2399 and C_26B6 in U4_MAP.C page them in). xu4's notes have the chunks
 *   going down first; the places' coordinates in AVATAR.EXE settle it.
 * - A .ULT is a 32x32 map and then the town's people: the 256-byte table U4.H calls struct tNPC, the same layout as
 *   MONSTERS.SAV, eight columns of 32: the tile drawn at rest, x, y, the tile drawn now, the previous x and y, how
 *   each moves (0 stands, 1 wanders, 0x80 follows, 0xFF attacks) and its conversation in the town's .TLK (0 none).
 */

const WORLD = 256;
const CHUNK = 32;

/** WORLD.MAP as 65536 tiles, row by row. */
export function readWorld(data: Uint8Array): Uint8Array {
  if (data.length !== WORLD * WORLD) throw new Error(`WORLD.MAP: ${data.length} bytes, expected ${WORLD * WORLD}`);
  const out = new Uint8Array(WORLD * WORLD);
  for (let cy = 0; cy < 8; cy++)
    for (let cx = 0; cx < 8; cx++) {
      const chunk = (cy * 8 + cx) * CHUNK * CHUNK;
      for (let y = 0; y < CHUNK; y++)
        out.set(data.subarray(chunk + y * CHUNK, chunk + (y + 1) * CHUNK), (cy * CHUNK + y) * WORLD + cx * CHUNK);
    }
  return out;
}

/** The tile at (x, y) of a world read by readWorld. */
export const worldTile = (world: Uint8Array, x: number, y: number): number => world[(y & 0xff) * WORLD + (x & 0xff)];

/** The slots of 1985's table (U4.H struct tNPC): a place's people, or Britannia's creatures (0-7) and vehicles (8-31). */
export const TABLE = 32;
/** The slots after them, the port's own: the chests fights leave, 24 in Britannia and in a town. In no file of 1985's. */
export const CHESTS = 24;

/** A table of people or things: U4.H's struct tNPC, 32 of them, and the port's chests after (slots.ts). */
export interface Npcs {
  /** _gtile (+0x00): the frame shown now. */
  tile: Uint8Array;
  x: Uint8Array;
  y: Uint8Array;
  /** _tile (+0x60): what it is, its frames counted from it (C_3605). */
  baseTile: Uint8Array;
  prevX: Uint8Array;
  prevY: Uint8Array;
  /** _var: how it moves (0 stays, 1-0x7f wanders, 0x80-0xfe follows, 0xff attacks). */
  movement: Uint8Array;
  /** _tlkidx: its conversation in the place's TLK, 1-16 (0 none). */
  talk: Uint8Array;
}

const COLUMNS = ['tile', 'x', 'y', 'baseTile', 'prevX', 'prevY', 'movement', 'talk'] as const;

/** The table of 256 bytes at `offset`, its chests' slots empty. */
export function readNpcs(data: Uint8Array, offset = 0): Npcs {
  if (data.length < offset + 256) throw new Error(`NPC table: ${data.length - offset} bytes, expected 256`);
  const out = {} as Npcs;
  COLUMNS.forEach((c, i) => {
    out[c] = new Uint8Array(TABLE + CHESTS);
    out[c].set(data.subarray(offset + i * TABLE, offset + (i + 1) * TABLE));
  });
  return out;
}

/** 1985's table as its 256 bytes, the chests not among them. */
export function writeNpcs(n: Npcs): Uint8Array {
  const out = new Uint8Array(256);
  COLUMNS.forEach((c, i) => out.set(n[c].subarray(0, TABLE), i * TABLE));
  return out;
}

/** The table again, its chests too. */
export function copyNpcs(n: Npcs): Npcs {
  const out = {} as Npcs;
  for (const c of COLUMNS) out[c] = n[c].slice();
  return out;
}

/** A town's 32x32 map and its people. */
export function readTown(data: Uint8Array): { map: Uint8Array; npcs: Npcs } {
  if (data.length !== 1280) throw new Error(`ULT: ${data.length} bytes, expected 1280`);
  return { map: data.slice(0, 1024), npcs: readNpcs(data, 0x400) };
}
