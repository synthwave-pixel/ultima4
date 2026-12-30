/**
 * objects.ts
 *
 * The saves beside PARTY.SAV: MONSTERS.SAV (the creatures and things where the party is: outdoors slots 0-7 are
 * creatures and 8-31 things, the port's chests kept apart (game/slots.ts); in a dungeon the movement column holds each
 * one's level) and OUTMONST.SAV (Britannia's, kept while the party is in a town or dungeon), both the 256-byte struct
 * tNPC table (maps.ts Npcs); and DNGMAP.SAV, the dungeon the party is in as it now stands, 8 levels of 8x8 cells with a
 * creature in a cell's low nibble.
 */

import { readNpcs, writeNpcs, type Npcs } from '../data/maps.ts';

export function readObjects(data: Uint8Array): Npcs {
  if (data.length !== 256) throw new Error(`MONSTERS.SAV: ${data.length} bytes, expected 256`);
  return readNpcs(data);
}

export const writeObjects = (n: Npcs): Uint8Array => writeNpcs(n);

export function readDungeonState(data: Uint8Array): Uint8Array[] {
  if (data.length !== 512) throw new Error(`DNGMAP.SAV: ${data.length} bytes, expected 512`);
  return Array.from({ length: 8 }, (_, z) => data.slice(z * 64, (z + 1) * 64));
}

export function writeDungeonState(levels: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(512);
  levels.slice(0, 8).forEach((l, z) => out.set(l.subarray(0, 64), z * 64));
  return out;
}
