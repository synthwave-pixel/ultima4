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
import { fieldOf, here } from './dungeon.ts';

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
  /** The member whose turn it is. */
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
    turn: 0,
    solo: null,
    snap: null,
    ambush: camp !== undefined,
    harmed: false,
    provoked: false,
  };
  g.battle = battle;
  return battle;
}
