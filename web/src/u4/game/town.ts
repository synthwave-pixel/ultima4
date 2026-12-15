/**
 * town.ts
 *
 * Britannia's sixteen castles, towns and villages (U4_LOC.H: 1-4 castles, 1 Lord British's; 5-12 towns; 13-16 the
 * villages): entering one from its square (CMD_Enter, U4_EXPLO.C), its map and people (the .ULT: a 32x32 map and its
 * table of 32) and its conversations (the .TLK) taken up while Britannia's creatures wait (OUTMONST, C_3E30), and
 * leaving it by any edge (C_2747). The dungeons and the Abyss (C_3FB9, abyss.ts) are entered here and played in
 * dungeon.ts.
 */

import { openKept } from './keptDoors.ts';
import type { AvatarTables } from '../data/avatarExe.ts';
import { readNpcs, readTown, worldTile, type Npcs } from '../data/maps.ts';
import { readTalk, type TalkRecord } from '../data/talk.ts';
import type { U4Game } from './game.ts';
import { BALLOON, type Dir } from './move.ts';
import { entered } from './journal.ts';
import { ABYSS, enterDungeon, intoHythloth } from './dungeon.ts';
import { abyssOpen } from './abyss.ts';
import { playEffect } from '../audio/effects.ts';
import { craftSlot, isCraft, spareSlot } from './slots.ts';
import { paid } from './karma/engine.ts';
import { logMark } from './karma/tint.ts';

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
  /** The party's attack has turned the town's guards on it (CMD_Attack): their fights after are the party's own. */
  turnedOn?: boolean;
  /** Those beside the party at the last Pass, when the turn before was one (townsfolk.ts passAside); a new visit, none. */
  passedBeside?: number[] | null;
  /**
   * The craft the party left here (a horse: no other comes in), its slot in the place's people (-1 once another floor
   * is loaded) - waiting outside by the gate when the party leaves, or a save made here is taken up (outsideWith).
   */
  left?: { slot: number; tile: number } | null;
}

/**
 * Britannia's creatures and things as the party will find them outside (the owner's, 2026-11-27: no craft lost by the
 * party's comings and goings): the place's way out's, with the craft the party left in the place (TownState.left)
 * waiting at its square - 1985 lost it, the place read afresh from its file at the next visit.
 */
export function outsideWith(g: U4Game): Npcs {
  const left = g.town?.left;
  if (!left) return g.outMonsters;
  const n = copyNpcs(g.outMonsters);
  let i = 31;
  while (i >= 8 && n.baseTile[i] !== 0) i--;
  if (i < 8) i = craftSlot(n, 0x10 | (g.random(0, 255) & 15), [g.s.outX, g.s.outY]);
  [n.tile[i], n.baseTile[i], n.x[i], n.y[i], n.movement[i], n.talk[i]] = [left.tile, left.tile, g.s.outX, g.s.outY, 0, 0];
  return n;
}

/** The location (1-32) whose square is (x, y) in Britannia (CMD_Enter's search, last first), or 0. */
export function placeAt(exe: AvatarTables, x: number, y: number): number {
  for (let i = 31; i >= 0; i--) if (exe.places[i][0] === x && exe.places[i][1] === y) return i + 1;
  return 0;
}

export const copyNpcs = (n: Npcs): Npcs =>
  readNpcs(Uint8Array.from([...n.tile, ...n.x, ...n.y, ...n.baseTile, ...n.prevX, ...n.prevY, ...n.movement, ...n.talk]));

/** C_3E30: Britannia's creatures kept, the place's map, people and conversations taken up (floor 1's for the castle). */
export function load(g: U4Game, file: string, floor: 1 | 2): void {
  const town = readTown(g.data.files.get(`${file}.ULT`));
  g.monsters = town.npcs;
  g.town = { map: town.map, talk: readTalk(g.data.files.get(`${PLACE_FILES[g.s.location - 1]}.TLK`)), floor, door: null };
  openKept(g); // the doors kept for the Avatar (keptDoors.ts; Story and Modern)
}

/** U4_LOC.H: Moonglow, the first of the eight towns, each its virtue's (Honesty's first). */
const FIRST_TOWN = 5;

/** The log's width in either interface (play.ts, enhanced.ts LOG_RIGHT: columns 0x18 to 0x26). */
const LOG_WIDTH = 15;

/**
 * CMD_Enter: the place whose square the party stands on, by what stands there - a towne, a village or Magincia's ruin
 * entered on its west edge's middle (C_3F4A), a castle at the middle of its south edge, on its first floor. True if
 * the party went in. `before`, once the place is named and before the party moves into it (play.ts saves there).
 */
export function enter(g: U4Game, say: (text: string) => void, before: () => void = () => {}): boolean {
  const s = g.s;
  const loc = s.location === 0 && s.transport !== 0x18 ? placeAt(g.data.exe, s.x, s.y) : 0;
  if (loc === 0) {
    say('Enter What?');
    return false;
  }
  const name = g.data.exe.placeNames[loc - 1];
  const tile = worldTile(g.world, s.x, s.y);
  const kind =
    tile === 0x0a ? 'towne' : tile === 0x0c ? 'village' : tile === 0x1d ? 'ruin' : tile === 0x0b || tile === 0x0e ? 'castle' : null;
  // C_3FB9: the Abyss's mouth (TIL_46; TIL_4C there falls through to it) - the bell, book and candle held and used (abyss.ts), its name and C_3F03; else
  // "Can't!" and Britannia still.
  if (loc === ABYSS && (tile === 0x46 || tile === 0x4c)) {
    if (!abyssOpen(g)) {
      say(`Enter ${g.data.exe.items.common.cant}`);
      return false;
    }
    const since = logMark(g);
    say(`Enter ${name}\n`);
    before();
    s.location = loc;
    [s.outX, s.outY] = [s.x, s.y];
    return enterDungeon(g, say, since);
  }
  // A dungeon (TIL_09): CMD_Enter's "dungeon!", its name, and C_3F03 (dungeon.ts).
  if (tile === 0x09 && loc > 16 && loc < ABYSS) {
    // Its deed the first time (karma/engine.ts), these words tinted.
    const since = logMark(g);
    say(`Enter ${g.data.exe.dungeon.lines.enterDungeon}\n\n${name}\n`);
    before();
    s.location = loc;
    [s.outX, s.outY] = [s.x, s.y];
    return enterDungeon(g, say, since);
  }
  if (kind === null || loc > 16) {
    // A shrine is U4Play's to enter (shrine.ts), before this is called: here it is only said.
    if (tile === 0x1e) say(`Enter the Shrine of\n${name}\n\nNot open yet.`);
    else say('Enter What?');
    return false;
  }
  // The place's name centred in the log in capitals, as Ultima V names a town it enters (LOG_WIDTH: either interface's).
  const shown = name.toUpperCase();
  const since = logMark(g);
  say(`Enter ${kind}!\n\n${' '.repeat(Math.max(0, (LOG_WIDTH - shown.length) >> 1))}${shown}\n`);
  before();
  s.location = loc;
  entered(g, loc);
  // A virtue's town first entered (Moonglow, Honesty's, to Magincia): its deed, the words tinted (karma/engine.ts).
  if (loc >= FIRST_TOWN && loc < FIRST_TOWN + 8) paid(g, `d:town:${loc - FIRST_TOWN}`, say, since);
  s.outX = s.x;
  s.outY = s.y;
  g.outMonsters = copyNpcs(g.monsters);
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

/** C_2747: out of the place or dungeon to its square in Britannia, Britannia's creatures as they were. */
export function leave(g: U4Game, say: (text: string) => void): void {
  const s = g.s;
  say('Leaving...');
  g.monsters = g.outMonsters = outsideWith(g);
  [s.x, s.y] = [s.outX, s.outY];
  s.location = 0;
  s.flying = 0; // the balloon landed, or the dungeon's light out (Party.f_1dc)
  g.town = null;
  g.dungeon = null;
  // Out of Hythloth by Lord British's castle's way down: a balloon waits by its mouth - in slot 31 as 1985 put it, but
  // never over another craft the party left (the owner's ruling after 12d): then the first free slot, else the next
  // holding no craft, else none.
  if (s.x === 0xef && s.y === 0xf0) {
    const n = g.monsters;
    let i = 31;
    if (isCraft(n.baseTile[31]) && n.baseTile[31] !== BALLOON) {
      i = n.baseTile.lastIndexOf(0);
      if (i < 8) i = spareSlot(n, 31, 8, 31);
    }
    if (i >= 0) {
      n.tile[i] = n.baseTile[i] = BALLOON;
      [n.x[i], n.y[i]] = [0xe9, 0xf2];
    }
  }
}

// --- Doors, keys and the castle's floors (U4_EXPLO.C) -----------------------------------------------------------

const DOOR = 0x3b;
const LOCKED = 0x3a;
const OPEN = 0x3e;
const UP = 0x1b;
const DOWN = 0x1c;
/** The door's square east or west (dx), or null north and south: the PC opens and jimmies sideways only. */
const STEP: Record<Dir, number | null> = { W: -1, E: 1, N: null, S: null };

/** The square the party stands on: the place's, or Britannia's (C_39BA's tile_cur, people aside). */
function under(g: U4Game): number {
  const s = g.s;
  return g.town ? g.town.map[s.y * 32 + s.x] : worldTile(g.world, s.x, s.y);
}

/** C_431D, at each turn's end: the door held open shuts when its turns are up, whoever stands in it. */
export function closeDoor(t: TownState): void {
  const d = t.door;
  if (!d) return;
  if (--d.turns === 0) {
    t.map[d.y * 32 + d.x] = DOOR;
    t.door = null;
  }
}

/** CMD_Open: a door east or west of the party opened for five turns (a door still open shut first). */
export function open(g: U4Game, dir: Dir, say: (text: string) => void): void {
  const t = g.town;
  if (!t) {
    say('Open; Not Here!');
    return;
  }
  while (t.door) closeDoor(t);
  const dx = STEP[dir];
  const x = g.s.x + (dx ?? 0);
  if (dx === null || x < 0 || x > 0x1f) {
    say('Not Here!');
    return;
  }
  const at = g.s.y * 32 + x;
  if (t.map[at] === LOCKED) say("Can't!");
  else if (t.map[at] === DOOR) {
    t.map[at] = OPEN;
    t.door = { x, y: g.s.y, turns: 5 };
    say('Opened!');
    void playEffect(g, 'doorOpen');
  } else say('Not Here!');
}

/** CMD_Jimmy: a locked door east or west of the party unlocked with a key (it stays so while the place is loaded). */
export function jimmy(g: U4Game, dir: Dir, say: (text: string) => void): void {
  const t = g.town;
  const dx = STEP[dir];
  const x = g.s.x + (dx ?? 0);
  if (!t || dx === null || x < 0 || x > 0x1f || t.map[g.s.y * 32 + x] !== LOCKED) {
    say('Not Here!');
    return;
  }
  if (g.s.keys === 0) {
    say('No keys left!');
    return;
  }
  g.s.keys--;
  t.map[g.s.y * 32 + x] = DOOR;
}

/** A floor of Lord British's castle taken up: its map and people (the conversations are the castle's, LCB.TLK). */
function floor(g: U4Game, n: 1 | 2): void {
  const town = readTown(g.data.files.get(`LCB_${n}.ULT`));
  g.monsters = town.npcs;
  const left = g.town?.left;
  g.town = { ...g.town!, map: town.map, floor: n, door: null, left: left ? { ...left, slot: -1 } : null };
  openKept(g); // Landri's door, the prison's corridor (Story and Modern)
}

/**
 * CMD_Klimb: in Britannia, the balloon up; in Lord British's castle, on foot up its ladder (0x1B) to the second floor.
 * Said as Climb, in every mode (the owner's ruling, 2026-11-22; plainName.ts).
 */
export function klimb(g: U4Game, say: (text: string) => void): void {
  const s = g.s;
  if (s.location === 0) {
    if (s.transport !== 0x18) say('Climb What?');
    else {
      s.flying = 1;
      say('Climb altitude');
    }
    return;
  }
  if (s.location !== 1 || under(g) !== UP) {
    say('Climb What?');
    return;
  }
  if (s.transport !== 0x1f) {
    say('Climb Only on foot!');
    return;
  }
  floor(g, 2);
  say('Climb to second floor!');
  void playEffect(g, 'ladderUp');
}

/**
 * CMD_Descend: the balloon landed on grass; in Lord British's castle, on foot down its ladder (0x1C) to the first
 * floor - or, at the ladder on its second row, into Hythloth (the dungeons' plan: not open yet).
 */
export function descend(g: U4Game, say: (text: string) => void): void {
  const s = g.s;
  if (s.transport === 0x18) {
    if (under(g) !== 0x04) {
      say('Land Balloon\nNot Here!');
      void playEffect(g, 'landHere'); // U4_EXPLO.C:398
    } else if (s.flying === 0) say('Land Balloon\nAlready Landed!');
    else {
      s.flying = 0;
      say('Land Balloon');
    }
    return;
  }
  if (s.location !== 1) {
    say('Descend What?');
    return;
  }
  if (s.transport !== 0x1f) {
    say('Only on foot!');
    return;
  }
  if (under(g) !== DOWN) {
    say('Descend What?');
    return;
  }
  if (s.y === 2) {
    void playEffect(g, 'ladderDown');
    intoHythloth(g, say);
    return;
  }
  floor(g, 1);
  say('Descend to first floor!');
  void playEffect(g, 'ladderDown');
}
