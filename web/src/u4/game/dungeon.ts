/**
 * dungeon.ts
 *
 * Ultima IV's dungeons (U4_DNG.C, U4_EXPLO.C, U4_EVT.C, U4_AI.C): a level of 8x8 cells that wraps at its edges, eight
 * levels, the map as it now stands on the game (`U4Game.dungeon`, DNGMAP.SAV's), read afresh from the .DNG file on
 * every entry (C_3E94) - each cell's high nibble what it is (data/dungeons.ts Cell), its low a creature's mark, a
 * room's number, a field's kind. The party walks it facing one of four ways (Party.facing: W 0, N 1, E 2, S 3), on
 * its level `z` (0-7; -1 is the way out), with `flying` its light (Party.f_1dc).
 *
 * The moves (C_88E8 ... C_8A1F), light (CMD_Ignite, SPL_Light: the owner's decision 2 - Classic the Apple II's, a
 * torch or Light sets 100 turns; Story and Modern the PC's, 100 added), entering (C_3F03, C_3EE4, and Lord British's
 * ladder) and leaving (C_2747). The turn, the creatures and the cell's effect follow (task 3).
 */

import { readDungeon, type Dungeon } from '../data/dungeons.ts';
import { readNpcs } from '../data/maps.ts';
import type { U4Game } from './game.ts';
import { entered } from './journal.ts';
import { ON_FOOT } from './move.ts';
import { copyNpcs, leave } from './town.ts';

/** D_0894: the dungeons' files, by location 0x11-0x18. */
export const DUNGEON_FILES = ['DECEIT', 'DESPISE', 'DESTARD', 'WRONG', 'COVETOUS', 'SHAME', 'HYTHLOTH', 'ABYSS'] as const;
export const FIRST_DUNGEON = 0x11;
export const ABYSS = 0x18;

/** The dungeon the party is in: its levels as they now stand, and its file (the rooms, read as C_7FFD reads them). */
export interface DungeonState {
  levels: Uint8Array[];
  file: Dungeon;
}

/** Party.facing. */
export const WEST = 0;
export const NORTH = 1;
export const EAST = 2;
export const SOUTH = 3;
/** D_080C, D_0810: a step's x and y, by facing. */
const DX = [-1, 0, 1, 0];
const DY = [0, -1, 0, 1];

/** A torch's or Light's turns. */
const LIGHT_TURNS = 100;
/** Party.f_1dc is 16 bits. */
const MOST_LIGHT = 0xffff;

/** The harm of a dungeon's traps, fire, orbs and foul fountains (wanderers.ts Harm): 1985's for now (decision 3: 7b). */
export function dungeonHarm(_g: U4Game): { hull: boolean; sink: boolean; kill: boolean } {
  return { hull: false, sink: false, kill: true };
}

/** The cells the party has seen (the view, Peer's flood), as [z, x, y]: nothing yet (decision 7's map: 7b). */
export function seen(_g: U4Game, _cells: [number, number, number][]): void {}

/** DNG_X_p, DNG_Y_p: `n` cells from (x, y) the way `facing` (negative `n`, DNG_X_m: back), wrapping. */
export function stepFrom(x: number, y: number, facing: number, n = 1): [number, number] {
  return [(x + DX[facing & 3] * n) & 7, (y + DY[facing & 3] * n) & 7];
}

/** The cell at (x, y) of level z as it now stands. */
export function cell(g: U4Game, z: number, x: number, y: number): number {
  return g.dungeon!.levels[z][(y & 7) * 8 + (x & 7)];
}

/** Sets the cell at (x, y) of level z. */
export function setCell(g: U4Game, z: number, x: number, y: number, v: number): void {
  g.dungeon!.levels[z][(y & 7) * 8 + (x & 7)] = v;
}

/** C_AE41's tile_cur: the party's cell. */
export function here(g: U4Game): number {
  return cell(g, g.s.z, g.s.x, g.s.y);
}

/** C_AE41's tile_forward (and STA_A, STA_B): the cell `n` ahead. */
export function ahead(g: U4Game, n = 1): number {
  const [x, y] = stepFrom(g.s.x, g.s.y, g.s.facing, n);
  return cell(g, g.s.z, x, y);
}

/** C_AE41's tile_back: the cell behind. */
export function behind(g: U4Game): number {
  return ahead(g, -1);
}

/** C_88E8 for Advance: anything under 0xC0 but an energy field (0xA1), or a door, a room or a secret door. */
export function canAdvance(c: number): boolean {
  const kind = c & 0xf0;
  return kind === 0xc0 || kind === 0xd0 || kind === 0xe0 || canRetreat(c);
}

/** C_88E8 for Retreat: anything under 0xC0 but an energy field - never back through a door or room. */
export function canRetreat(c: number): boolean {
  return c !== 0xa1 && c < 0xc0;
}

const words = (g: U4Game) => g.data.exe.dungeon.lines;

/** C_891E: Advance, a cell on - or "Blocked!". */
export function advance(g: U4Game, say: (text: string) => void): boolean {
  say(words(g).advance);
  if (!canAdvance(ahead(g))) {
    say(words(g).blocked);
    return false;
  }
  [g.s.x, g.s.y] = stepFrom(g.s.x, g.s.y, g.s.facing);
  return true;
}

/** C_895F: Retreat, a cell back - or "Blocked!". */
export function retreat(g: U4Game, say: (text: string) => void): boolean {
  say(words(g).retreat);
  if (!canRetreat(behind(g))) {
    say(words(g).blocked);
    return false;
  }
  [g.s.x, g.s.y] = stepFrom(g.s.x, g.s.y, g.s.facing, -1);
  return true;
}

/** C_899F, C_89BD: Turn Left (-1) or Right (1) - free, no turn passing (D_07F8 = 0). */
export function turn(g: U4Game, by: -1 | 1, say: (text: string) => void): void {
  say(by < 0 ? words(g).turnLeft : words(g).turnRight);
  g.s.facing = (g.s.facing + by) & 3;
}

/** A ladder up (1) or both (3) underfoot; a ladder down (2) or both. */
export const ladderUp = (c: number): boolean => (c & 0xf0) === 0x10 || (c & 0xf0) === 0x30;
export const ladderDown = (c: number): boolean => (c & 0xf0) === 0x20 || (c & 0xf0) === 0x30;

/** C_89DB: Klimb up a ladder - "To level n", or, from level 1, out (z -1: DNG_main leaves); else "What?". */
export function klimb(g: U4Game, say: (text: string) => void): boolean {
  const w = words(g);
  if (!ladderUp(here(g))) {
    say(`${w.klimb} ${g.data.exe.items.common.what}`);
    return false;
  }
  say(`${w.klimb} ${w.up}`);
  if (--g.s.z >= 0) say(`${w.toLevel} ${g.s.z + 1}`);
  return true;
}

/** C_8A1F: Descend a ladder - "down to level n"; else "What?". */
export function descend(g: U4Game, say: (text: string) => void): boolean {
  const w = words(g);
  if (!ladderDown(here(g))) {
    say(`${w.descend} ${g.data.exe.items.common.what}`);
    return false;
  }
  g.s.z++;
  say(`${w.descend} ${w.downToLevel} ${g.s.z + 1}`);
  return true;
}

/**
 * SPL_Light and CMD_Ignite's light: 100 turns - set, in Classic (the Apple II's `light_duration`, a second torch
 * wasting the first's rest), or added, in Story and Modern (the PC's Party.f_1dc += 100: decision 2).
 */
export function light(g: U4Game): void {
  const s = g.s;
  s.flying = g.options.rules === 'classic' ? LIGHT_TURNS : Math.min(s.flying + LIGHT_TURNS, MOST_LIGHT);
}

/** CMD_Ignite: "Ignite Torch!" - "Not Here!" outside a dungeon, "None left!" with none - a torch's light. */
export function ignite(g: U4Game, say: (text: string) => void): void {
  say(words(g).ignite);
  if (!g.inDungeon) return say(g.data.exe.items.common.notHere);
  if (g.s.torches === 0) return say(g.data.exe.magic.lines.noneLeft);
  g.s.torches--;
  light(g);
}

/** C_3E94: the dungeon's levels read afresh from its file, the creatures' table emptied. */
export function loadDungeon(g: U4Game): void {
  const file = readDungeon(g.data.files.get(`${DUNGEON_FILES[g.s.location - FIRST_DUNGEON]}.DNG`));
  g.dungeon = { levels: file.levels.map((l) => l.slice()), file };
  g.monsters = readNpcs(new Uint8Array(256));
}

/** C_3EE4: the dungeon taken up, level 1, facing east. */
function begin(g: U4Game): void {
  loadDungeon(g);
  g.s.facing = EAST;
  g.s.z = 0;
  entered(g, g.s.location);
}

/**
 * C_3F03: into the dungeon whose square the party stands on (CMD_Enter has set the location and the way out) - on
 * foot only ("Only on foot!", and Britannia still); Britannia's creatures kept (OUTMONST.SAV), at (1,1).
 */
export function enterDungeon(g: U4Game, say: (text: string) => void): boolean {
  const s = g.s;
  if (s.transport !== ON_FOOT) {
    s.location = 0;
    say(g.data.exe.items.common.onlyOnFoot);
    return false;
  }
  [s.x, s.y] = [1, 1];
  g.outMonsters = copyNpcs(g.monsters);
  begin(g);
  return true;
}

/**
 * CMD_Descend at the ladder on the second row of Lord British's castle (U4_EXPLO.C:425-432): "into the depths!",
 * Hythloth at (5,5), its way out Hythloth's mouth (0xEF, 0xF0). Britannia's creatures are kept from the castle's door.
 */
export function intoHythloth(g: U4Game, say: (text: string) => void): void {
  const s = g.s;
  say(`${words(g).descend} ${words(g).intoDepths}`);
  [s.outX, s.outY] = [0xef, 0xf0];
  [s.x, s.y] = [5, 5];
  s.location = 0x17;
  g.town = null;
  begin(g);
}

/** C_2747: out of the dungeon to its square (town.ts leave: "Leaving...", the light out, the balloon by Hythloth). */
export function leaveDungeon(g: U4Game, say: (text: string) => void): void {
  leave(g, say);
}
