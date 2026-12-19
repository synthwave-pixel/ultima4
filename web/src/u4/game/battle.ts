/**
 * battle.ts
 *
 * A fight begun (U4_COMBC.C): C_7DFE takes the creature off the map, C_7DBC says "**** Combat ****", C_7C65 picks
 * the field by the ground and the water each side stands on, and C_7E7E brings the foes - a town's guards two to a
 * member, anyone else of a town alone, a creature's pack by its group (D_242A, as the Apple II reads it: the owner's
 * rules), now and then with a leader (D_2406) - and places the living members at their own places on the field.
 */

import { readCombatMap } from '../data/combatMaps.ts';
import { worldTile } from '../data/maps.ts';
import { creatureIndex, foeHp } from './blows.ts';
import type { U4Game } from './game.ts';
import { ABYSS, fieldOf, here } from './dungeon.ts';
import type { Room, Trigger } from '../data/dungeons.ts';
import { walkable } from './move.ts';

/** A foe on the field (Fighters, U4.H t_68): what it is, its frame, where it is and was, its hit points. */
export interface Foe {
  tile: number;
  base: number;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  hp: number;
  asleep: boolean;
}

/** A member's place on the field; null for one dead, or fled. */
export interface Place {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  /** Woken in this fight and their slot not yet come (Story and Modern: no foe's sleep takes them till it has; combat.ts wake). */
  woke?: boolean;
}

/** Where the foe came from: its slot in the creatures' table, its square, the ground under it (D_946C). */
export interface FoeFrom {
  slot: number;
  x: number;
  y: number;
  ground: number;
}

export interface Battle {
  /** The 11x11 field (the CON's), row by row; fire and lava left on it as the fight goes. */
  field: Uint8Array;
  /** The 16 foes' slots. */
  foes: (Foe | null)[];
  /** The 8 members', by their number in the party. */
  party: (Place | null)[];
  /** D_9452: what is fought - the pirate's crew (0xC8) for a pirate ship. */
  enemy: number;
  /** D_96F8: what came at the party - the pirate ship itself - by which the end is judged (C_837A, C_8283). */
  foe: number;
  from: FoeFrom | null;
  /** The member whose turn it is, or -1 between the members' turns (the foes', the round's end, before the first). */
  turn: number;
  /** Solo: the one member who acts (the others pass), or null. */
  solo: number | null;
  /** The snap target kept (snap.ts): the foe struck last, or picked with LB and RB. */
  snap: number | null;
  /** A night's ambush, at camp or the inn (CurMode MOD_COM_CAMP), not a wandering creature's fight (MOD_COMBAT). */
  ambush: boolean;
  /** A foe struck by the party (a blow or a spell): fleeing the innocent then pays nothing (Story and Modern). */
  harmed: boolean;
  /** A fight the party began: its own Attack, or a town its attack turned on it (Modern's harm to the innocent). */
  provoked: boolean;
  /** A dungeon's room (C_7FFD, CurMode MOD_COM_ROOM), or null for any other fight. */
  room: RoomState | null;
  /** Won by a development cheat (Slay every foe, Auto kill: cheats.ts): its victory pays no valor. */
  cheated?: boolean;
  /** Ended by the skull held aloft (use.ts): its foes gone, no win of the party's - the new model pays nothing for it. */
  skulled?: boolean;
  /** The field's file (C_7C65's or C_7D50's pick); none for a dungeon's room. A ship's (SHIP_FIELDS) is drawn as one. */
  fieldName?: string;
  /** The foes and the members on the field as it began (muster): a win against more foes than members (a:outnumbered). */
  startFoes: number;
  startMembers: number;
  /** The foes' kinds as it began (their base tiles, each once): the kinds beaten by a win (a:strong, a:outlaw, a:undead). */
  kinds: number[];
  /** A rogue or a gremlin took something from the party (foes.ts): beaten, a thief caught (thiefCaught). */
  thief: boolean;
  /** Auto combat played a turn of the party's (a quick fight's are all its): no karma by hand (combat.ts endFight). */
  auto: boolean;
  /** The foes driven off by the Silver Horn (hornRout.ts): the fight over, nothing given for it. */
  routed?: boolean;
}

/** The field as it begins counted (Battle.startFoes, startMembers, kinds): beginBattle's and beginRoom's, a test's. */
export function muster(b: Battle): void {
  const foes = b.foes.filter((f) => f !== null);
  b.startFoes = foes.length;
  b.startMembers = b.party.filter((p) => p !== null).length;
  b.kinds = [...new Set(foes.map((f) => f.base))];
}

/** The fields fought aboard or against a pirate: their hull pieces are a ship's (viewArt.ts sceneTiles). */
export const SHIP_FIELDS: ReadonlySet<string> = new Set(['SHIPSEA.CON', 'SHIPSHIP.CON', 'SHIPSHOR.CON', 'SHORSHIP.CON']);

/** Whether `b` is fought on a ship's field. */
export const shipField = (b: Battle | null): boolean => SHIP_FIELDS.has(b?.fieldName ?? '');

/**
 * TIL_38 on a dungeon room's floor: 1985's sleeper, Ultima IV's only stand-in for remains (Covetous, Deceit, Destard,
 * Hythloth, Shame), drawn below ground as Ultima V's bones (viewArt.ts).
 */
export const REMAINS = 0x38;

/**
 * Whether one may stand on `t` in fight `b`: the ground a party walks (move.ts walkable), and in a dungeon's room the
 * remains too, in every rule set (the owner's, 2026-12-19: playtest F12 - none of them closes a way through its room).
 * A bed elsewhere (the inn's) still blocks.
 */
export function standable(b: Battle, t: number): boolean {
  return walkable(t) || (b.room !== null && t === REMAINS);
}

/**
 * A room fought in: its number, its triggers (C_7A15's D_95B2), the side the first member left by (D_96EE, D_96F4: -1
 * west or north, 1 east or south, 0 none yet), and the altar room's principle (D_943E: Truth 0, Love 1, Courage 2;
 * -1 none).
 */
export interface RoomState {
  number: number;
  triggers: Trigger[];
  exitX: number;
  exitY: number;
  altar: -1 | 0 | 1 | 2;
  /** The foes it began with (their tiles), and whether one fled (C_9C56): decision 6 reads them as it is left. */
  began: number[];
  fled: boolean;
}

/** C_7C65's fields, by its index (D_2512). */
export const FIELDS = [
  'GRASS.CON',
  'BRIDGE.CON',
  'BRICK.CON',
  'DUNGEON.CON',
  'HILL.CON',
  'FOREST.CON',
  'BRUSH.CON',
  'MARSH.CON',
  'SHIPSEA.CON',
  'SHIPSHOR.CON',
  'SHORE.CON',
  'SHIPSHIP.CON',
  'SHORSHIP.CON',
] as const;

const PIRATE = 0x80;
const CREW = 0xc8;
const GUARD = 0x50;
const SHIP_LAST = 0x13;
/** The ground's field (C_7C65's switch): the owner's rows for a dungeon's entrance (the PC) and tiled floor (the Apple II's stone). */
const BY_GROUND: Partial<Record<number, string>> = {
  0x03: 'MARSH.CON',
  0x05: 'BRUSH.CON',
  0x06: 'FOREST.CON',
  0x07: 'HILL.CON',
  0x09: 'DUNGEON.CON',
  0x16: 'DUNGEON.CON',
  0x3e: 'BRICK.CON',
  0x17: 'BRIDGE.CON',
  0x19: 'BRIDGE.CON',
  0x1a: 'BRIDGE.CON',
  0x3f: 'BRIDGE.CON',
};

/**
 * C_7C65: the field - aboard ship, against a pirate, a creature at sea or one ashore; afoot, against a pirate, a
 * creature in the water, or by the ground underfoot.
 */
export function fieldFor(transport: number, under: number, foe: number, foeGround: number): string {
  const water = foeGround < 0x03;
  if (transport <= SHIP_LAST) return foe === PIRATE ? 'SHIPSHIP.CON' : water ? 'SHIPSEA.CON' : 'SHIPSHOR.CON';
  if (foe === PIRATE) return 'SHORSHIP.CON';
  if (water) return 'SHORE.CON';
  return BY_GROUND[under] ?? 'GRASS.CON';
}

/** The tile under the party (tile_cur): Britannia's, the place's, or the dungeon's cell. */
export function underParty(g: U4Game): number {
  const s = g.s;
  if (g.inDungeon) return here(g);
  return g.town ? g.town.map[s.y * 32 + s.x] : worldTile(g.world, s.x, s.y);
}

/** C_0ACF: a member's figure on the field - their class's, or the sleeper's. */
export function memberTile(g: U4Game, i: number): number {
  const m = g.s.members[i];
  return m.status === 'S' ? 0x38 : (m.cls << 1) + 0x20;
}

/**
 * C_7E7E's count, one less than the foes it brings: in a town the guards two to a member, anyone else alone; a
 * creature its group's (D_242A: a roll under it, and it, halved, as the Apple II's set_foe_count); never so many that
 * half is the party's size or more.
 */
function foeCount(g: U4Game, enemy: number, camp: boolean): number {
  const rand = (): number => g.random(0, 255);
  const size = g.s.size;
  let n: number;
  if (g.town && !camp) n = enemy === GUARD ? size * 2 - 1 : 0;
  else if (enemy >= 0x80) {
    const most = g.data.exe.monsterGroups[creatureIndex(enemy)];
    n = most ? ((rand() % most) + most) >> 1 : 0;
  } else n = rand() & 7;
  while (n >> 1 >= size) n = rand() % (size * 2);
  return n;
}

/**
 * C_7E7E's leader, as the Apple II rolls it: one roll, 1 in 32 the leader's own leader, 3 in 32 the leader (not for the
 * last foe placed, and only among creatures).
 */
function leaderOf(g: U4Game, enemy: number, last: boolean): number {
  if (enemy < 0x80 || last) return enemy;
  const partner = (t: number): number => g.data.exe.monsterPartners[creatureIndex(t)];
  const r = g.random(0, 255);
  if ((r & 0x1f) === 0) return partner(partner(enemy));
  if ((r & 7) === 0) return partner(enemy);
  return enemy;
}

/**
 * C_7DBC and C_7E7E: the fight with `foeTile` begun, on the field C_7C65 picks; the game's battle set. `camp` is a
 * night's ambush's field (C_7D92: INN.CON), whose foes come as a creature's group though the party is in a town
 * (CurMode MOD_COM_CAMP).
 */
export function beginBattle(g: U4Game, foeTile: number, from: FoeFrom | null, camp?: string): Battle {
  const s = g.s;
  const enemy = foeTile === PIRATE ? CREW : foeTile;
  // C_7D50: below ground, the field by the party's cell (DNG0-6.CON); else C_7C65's.
  const name = camp ?? (g.inDungeon ? fieldOf(here(g)) : fieldFor(s.transport, underParty(g), foeTile, from?.ground ?? underParty(g)));
  const con = readCombatMap(g.data.files.get(name));
  const foes: (Foe | null)[] = Array<Foe | null>(16).fill(null);
  for (let left = foeCount(g, enemy, camp !== undefined); left >= 0; left--) {
    let slot: number;
    do slot = g.random(0, 255) & 15;
    while (foes[slot]);
    const base = leaderOf(g, enemy, left === 0);
    const [x, y] = [con.foeX[slot], con.foeY[slot]];
    const hp = foeHp(g.data.exe.monsterHp[creatureIndex(base)], () => g.random(0, 255));
    foes[slot] = { tile: base, base, x, y, prevX: x, prevY: y, hp, asleep: false };
  }
  const party = s.members.map((m, i): Place | null => {
    if (i >= s.size || m.status === 'D') return null;
    const [x, y] = [con.partyX[i], con.partyY[i]];
    return { x, y, prevX: x, prevY: y };
  });
  const battle: Battle = {
    field: con.map,
    foes,
    party,
    enemy,
    foe: foeTile,
    from,
    turn: -1,
    solo: null,
    snap: null,
    ambush: camp !== undefined,
    harmed: false,
    provoked: false,
    room: null,
    fieldName: name,
    startFoes: 0,
    startMembers: 0,
    kinds: [],
    thief: false,
    auto: false,
  };
  muster(battle);
  g.battle = battle;
  return battle;
}

// --- A dungeon's rooms (U4_COMBC.C C_7FFD) ------------------------------------------------------------------------

/** TIL_AC, shown as a chest (TIL_3C) till it moves. */
const MIMIC = 0xac;
const CHEST = 0x3c;
const TILED_FLOOR = 0x16;
/** The altar rooms' room. */
const ALTAR_ROOM = 15;

/**
 * D_261A: where an altar room's sides lead, by its principle (Truth, Love, Courage) and the side (N, E, S, W): north
 * the principle's own dungeon, south Hythloth, east and west the dungeons of two principles.
 */
export const ALTAR_LINKS: readonly (readonly number[])[] = [
  [0x11, 0x16, 0x17, 0x14],
  [0x12, 0x14, 0x17, 0x15],
  [0x13, 0x15, 0x17, 0x16],
];

/** C_7FFD's switch: which of the room's four sets of places, by the way the party faced coming in - from the north 0, east 1, south 2, west 3. */
export const entryBlock = (facing: number): number => ((facing - 1) ^ 2) & 3;

/** The room in its file of `cell` on level z of `location`: the low nibble; the Abyss's 16 rooms a pair of levels (U4_COMBC.C:428-431). */
export function roomNumber(location: number, z: number, cell: number): number {
  const n = cell & 0x0f;
  return location === ABYSS ? (z >> 1) * 16 + n : n;
}

/** The room of the party's cell. */
export function roomIndex(g: U4Game): number {
  return roomNumber(g.s.location, g.s.z, here(g));
}

/** D_943E: room 15 outside the Abyss is an altar room - x 3 Love, less Truth, more Courage (the maps are authored so). */
export function altarOf(g: U4Game): -1 | 0 | 1 | 2 {
  if ((here(g) & 0x0f) !== ALTAR_ROOM || g.s.location >= ABYSS) return -1;
  return g.s.x === 3 ? 1 : g.s.x < 3 ? 0 : 2;
}

/** The party's room left with all its foes gone this trip, and kept so (decision 5: Story and Modern). */
const keptCleared = (g: U4Game): boolean => g.options.rules !== 'classic' && g.dungeon!.cleared.has(roomIndex(g));

/**
 * The room's own field: its file's, but a room kept cleared has no chests (Story and Modern; the owner's, 2026-12-10) -
 * a room chest holds only gold (chest.ts springChest), gone with its foes rather than laid again to be taken on every
 * return. Classic lays them every time, as 1985.
 */
function roomField(g: U4Game, room: Room): Uint8Array {
  const field = room.map.slice();
  return keptCleared(g) ? field.map((t) => (t === CHEST ? TILED_FLOOR : t)) : field;
}

/**
 * The room's foes as its file has them, by slot - but none in a room left with all its foes gone this trip, under Story
 * and Modern (decision 5: it stays empty till the party leaves the dungeon); Classic fills it every time, as 1985.
 */
export function roomFoes(g: U4Game, room: Room): { tile: number; x: number; y: number }[] {
  const empty = keptCleared(g);
  return Array.from(room.foeTile, (tile, i) => ({ tile: empty ? 0 : tile, x: room.foeX[i], y: room.foeY[i] }));
}

/**
 * C_7FFD: the room of the party's cell begun - "The Altar Room of ..." for one; the members alive at the eight places
 * of the side they came in by; each foe of a slot with a tile (B5: 1985's test was of the table, always true, an
 * empty slot given hit points), its hit points as C_7E7E's, a mimic shown as a chest; the room's own field.
 */
export function beginRoom(g: U4Game, say: (text: string) => void): Battle {
  const s = g.s;
  const room = g.dungeon!.file.rooms[roomIndex(g)];
  const altar = altarOf(g);
  const w = g.data.exe.dungeon.lines;
  if (altar >= 0) say(`${w.altarRoomOf} ${[w.truth, w.love, w.courage][altar]}`);
  const block = entryBlock(s.facing);
  const party = s.members.map((m, i): Place | null => {
    if (i >= s.size || m.status === 'D') return null;
    const [x, y] = [room.partyX[block][i], room.partyY[block][i]];
    return { x, y, prevX: x, prevY: y };
  });
  const foes = roomFoes(g, room).map(({ tile, x, y }): Foe | null => {
    if (!tile) return null;
    const hp = foeHp(g.data.exe.monsterHp[creatureIndex(tile)], () => g.random(0, 255));
    return { tile: tile === MIMIC ? CHEST : tile, base: tile, x, y, prevX: x, prevY: y, hp, asleep: false };
  });
  const battle: Battle = {
    field: roomField(g, room),
    foes,
    party,
    enemy: 0,
    foe: 0,
    from: null,
    turn: -1,
    solo: null,
    snap: null,
    ambush: false,
    harmed: false,
    provoked: false,
    room: {
      number: roomIndex(g),
      triggers: room.triggers.map((t) => ({ ...t })),
      exitX: 0,
      exitY: 0,
      altar,
      began: foes.flatMap((f) => (f ? [f.base] : [])),
      fled: false,
    },
    startFoes: 0,
    startMembers: 0,
    kinds: [],
    thief: false,
    auto: false,
  };
  muster(battle);
  g.battle = battle;
  return battle;
}
