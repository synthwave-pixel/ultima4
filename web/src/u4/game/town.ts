/**
 * town.ts
 *
 * Britannia's sixteen castles, towns and villages (U4_LOC.H: 1-4 castles, 1 Lord British's; 5-12 towns; 13-16 the
 * villages): entering one from its square (CMD_Enter, U4_EXPLO.C), its map and people (the .ULT: a 32x32 map and its
 * table of 32) and its conversations (the .TLK) taken up while Britannia's creatures wait (OUTMONST, C_3E30), and
 * leaving it by any edge (C_2747). The dungeons, the shrines and the Abyss are not open yet (their plans).
 */

import type { AvatarTables } from '../data/avatarExe.ts';
import { readNpcs, readTown, worldTile, type Npcs } from '../data/maps.ts';
import { readTalk, type TalkRecord } from '../data/talk.ts';
import type { U4Game } from './game.ts';

/** The places' files, by location 1-16 (C_3E30's D_0824, EXPLO's D_1738): NAME.ULT and NAME.TLK. */
export const PLACE_FILES: readonly string[] = [
  'LCB',
  'LYCAEUM',
  'EMPATH',
  'SERPENT',
  'MOONGLOW',
  'BRITAIN',
  'JHELOM',
  'YEW',
  'MINOC',
  'TRINSIC',
  'SKARA',
  'MAGINCIA',
  'PAWS',
  'DEN',
  'VESPER',
  'COVE',
];

/** A place the party is in: its map as it now stands, its conversations, Lord British's floor, the door held open. */
export interface TownState {
  map: Uint8Array;
  talk: (TalkRecord | null)[];
  floor: 1 | 2;
  door: { x: number; y: number; turns: number } | null;
}

/** The location (1-32) whose square is (x, y) in Britannia (CMD_Enter's search, last first), or 0. */
export function placeAt(exe: AvatarTables, x: number, y: number): number {
  for (let i = 31; i >= 0; i--) if (exe.places[i][0] === x && exe.places[i][1] === y) return i + 1;
  return 0;
}

const copy = (n: Npcs): Npcs =>
  readNpcs(Uint8Array.from([...n.tile, ...n.x, ...n.y, ...n.baseTile, ...n.prevX, ...n.prevY, ...n.movement, ...n.talk]));

/** C_3E30: Britannia's creatures kept, the place's map, people and conversations taken up (floor 1's for the castle). */
export function load(g: U4Game, file: string, floor: 1 | 2): void {
  const town = readTown(g.data.files.get(`${file}.ULT`));
  g.monsters = town.npcs;
  g.town = { map: town.map, talk: readTalk(g.data.files.get(`${PLACE_FILES[g.s.location - 1]}.TLK`)), floor, door: null };
}

/**
 * CMD_Enter: the place whose square the party stands on, by what stands there - a towne, a village or Magincia's ruin
 * entered on its west edge's middle (C_3F4A), a castle at the middle of its south edge, on its first floor. True if
 * the party went in.
 */
export function enter(g: U4Game, say: (text: string) => void): boolean {
  const s = g.s;
  const loc = s.location === 0 && s.transport !== 0x18 ? placeAt(g.data.exe, s.x, s.y) : 0;
  if (loc === 0) {
    say('Enter What?');
    return false;
  }
  const name = g.data.exe.placeNames[loc - 1];
  const tile = worldTile(g.data.world, s.x, s.y);
  const kind =
    tile === 0x0a ? 'towne' : tile === 0x0c ? 'village' : tile === 0x1d ? 'ruin' : tile === 0x0b || tile === 0x0e ? 'castle' : null;
  if (kind === null || loc > 16) {
    // The dungeons, the shrines and the Abyss have their plans: said as CMD_Enter says them, and not gone into.
    if (tile === 0x09) say(`Enter dungeon!\n\n${name}\n\nNot open yet.`);
    else if (tile === 0x1e) say(`Enter the Shrine of\n${name}\n\nNot open yet.`);
    else if (tile === 0x46 || tile === 0x4c) say('Enter\n\nNot open yet.');
    else say('Enter What?');
    return false;
  }
  s.location = loc;
  s.outX = s.x;
  s.outY = s.y;
  g.outMonsters = copy(g.monsters);
  say(`Enter ${kind}!\n\n${name}\n`);
  if (kind === 'castle') {
    [s.x, s.y, s.z] = [15, 30, 0];
    load(g, loc === 1 ? 'LCB_1' : PLACE_FILES[loc - 1], 1);
    return true;
  }
  [s.x, s.y] = [1, 15];
  load(g, PLACE_FILES[loc - 1], 1);
  // C_3F4A: a town's companion already in the party is not met again there (the joining one is slot 31).
  if (loc >= 5 && loc <= 12)
    for (let i = s.size - 1; i >= 1; i--)
      if (s.members[i].cls === loc - 5) g.monsters.tile[31] = g.monsters.baseTile[31] = g.monsters.movement[31] = 0;
  return true;
}

/** C_2747: out of the place to its square in Britannia, Britannia's creatures as they were. */
export function leave(g: U4Game, say: (text: string) => void): void {
  const s = g.s;
  say('Leaving...');
  g.monsters = g.outMonsters;
  [s.x, s.y] = [s.outX, s.outY];
  s.location = 0;
  s.flying = 0;
  g.town = null;
  // Out of Hythloth by Lord British's castle's way down: a balloon waits by its mouth (the dungeons' plan comes by it).
  if (s.x === 0xef && s.y === 0xf0) {
    g.monsters.tile[31] = g.monsters.baseTile[31] = 0x18;
    [g.monsters.x[31], g.monsters.y[31]] = [0xe9, 0xf2];
  }
}
