/**
 * dungeonSpells.ts
 *
 * What a dungeon calls for (the owner's, after 12e: the journal's Dungeons page), read at run time from its .DNG as
 * the game reads it, by the port's walk of it (dungeonReach.ts) from level 1 at (1, 1), Dispel allowed, the Abyss's
 * altars answered; only the rooms that walk enters in that dungeon count (a corridor's wandering foes come by chance,
 * and are not counted):
 *
 * - Dispel: a goal - a stone's altar, an altar room of level 8 (the Abyss: each altar, and every level) - is reached
 *   with Dispel and not without (an energy field bars the way, in a corridor or a room).
 * - Negate: a Reaper or a Balron in a room - the two whose sleep over the party Negate stills (foes.ts foeTurn).
 * - Tremor: a ghost or a zorn in a room with ground no blow reaches (combat.ts unstruck): they walk into rock, where
 *   only Tremor finds them (magic.ts tremor).
 * - Undead: one of the undead in a room - ghost, phantom, skeleton, lich (C_636D) - whom Undead frightens.
 */

import type { GameFiles } from '../../data/files.ts';
import { readDungeon, type Dungeon } from '../data/dungeons.ts';
import { roomNumber } from './battle.ts';
import { unstruck } from './combat.ts';
import { ABYSS, DUNGEON_FILES, FIRST_DUNGEON } from './dungeon.ts';
import { node, walkDungeon } from './dungeonReach.ts';

/** A spell a dungeon calls for, in the spell book's order. */
export type CalledSpell = 'dispel' | 'negate' | 'tremor' | 'undead';

/** C_636D's undead: ghost, phantom, skeleton, lich. */
const UNDEAD = new Set([0x9c, 0xbc, 0xc4, 0xe4]);
/** The two that put the party to sleep, Negate's to still: the Reaper and the Balron. */
const SLEEPERS = new Set([0xb0, 0xfc]);
/** The two that walk into rock (foes.ts PHASERS): the ghost and the zorn. */
const PHASERS = new Set([0x9c, 0xec]);
const ALL_LEVELS = [0, 1, 2, 3, 4, 5, 6, 7];

const found = new WeakMap<GameFiles, Map<number, CalledSpell[]>>();

/** What dungeon `place` (17-24) calls for, from the player's files: in the spell book's order. */
export function dungeonSpells(files: GameFiles, place: number): CalledSpell[] {
  let byPlace = found.get(files);
  if (!byPlace) found.set(files, (byPlace = new Map<number, CalledSpell[]>()));
  let spells = byPlace.get(place);
  if (!spells) byPlace.set(place, (spells = called(files, place)));
  return spells;
}

function called(files: GameFiles, loc: number): CalledSpell[] {
  const dungeons = new Map<number, Dungeon>(DUNGEON_FILES.map((n, i) => [FIRST_DUNGEON + i, readDungeon(files.get(`${n}.DNG`))]));
  const d = dungeons.get(loc)!;
  const answered = loc === ABYSS ? ALL_LEVELS : [];
  const start: [number, number, number, number] = [loc, 0, 1, 1];
  const can = walkDungeon(dungeons, start, answered, true);
  const cannot = walkDungeon(dungeons, start, answered, false);
  // The goals: the altars, the eighth level's altar rooms (the Abyss: every level too).
  const goals: ((w: typeof can) => boolean)[] = [];
  for (let z = 0; z < 8; z++)
    for (let i = 0; i < 64; i++) {
      const at = node(loc, z, i & 7, i >> 3);
      if (d.levels[z][i] >> 4 === 0xb) goals.push((w) => w.cells.has(at));
      if (z === 7 && d.levels[z][i] === 0xdf && loc !== ABYSS) goals.push((w) => w.rooms.has(at));
    }
  if (loc === ABYSS) for (const z of ALL_LEVELS) goals.push((w) => [...w.cells].some((k) => k.startsWith(`${loc},${z},`)));
  const spells: CalledSpell[] = [];
  if (goals.some((reached) => reached(can) && !reached(cannot))) spells.push('dispel');
  // The rooms the walk entered in this dungeon, and the foes in them.
  const rooms = [...can.rooms]
    .filter((k) => !k.includes(':'))
    .map((k) => k.split(',').map(Number))
    .filter(([l]) => l === loc)
    .map(([, z, x, y]) => d.rooms[roomNumber(loc, z, d.levels[z][y * 8 + x])]);
  const foes = (r: (typeof rooms)[number]): number[] => [...r.foeTile].filter((t) => t);
  if (rooms.some((r) => foes(r).some((t) => SLEEPERS.has(t)))) spells.push('negate');
  if (rooms.some((r) => foes(r).some((t) => PHASERS.has(t)) && r.map.some(unstruck))) spells.push('tremor');
  if (rooms.some((r) => foes(r).some((t) => UNDEAD.has(t)))) spells.push('undead');
  return spells;
}
