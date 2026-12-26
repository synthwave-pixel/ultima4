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
import { endTurn, ON_FOOT } from './move.ts';
import { fallAsleep } from './asleep.ts';
import { enhanced } from './enhanced.ts';
import { copyNpcs, leave } from './town.ts';
import { auraTurn } from './aura.ts';
import { partyHit } from './wanderers.ts';
import { FOUND, markCells, SEEN } from './levelMap.ts';
import { playEffect } from '../audio/effects.ts';
import { plainWord } from './plainName.ts';
import { paid, pay, type Say } from './karma/engine.ts';
import { logMark } from './karma/tint.ts';
import { HUMILITY, SPIRITUALITY } from './virtue.ts';

/** D_0894: the dungeons' files, by location 0x11-0x18. */
export const DUNGEON_FILES = ['DECEIT', 'DESPISE', 'DESTARD', 'WRONG', 'COVETOUS', 'SHAME', 'HYTHLOTH', 'ABYSS'] as const;
export const FIRST_DUNGEON = 0x11;
export const ABYSS = 0x18;
/** Each dungeon's virtue, Deceit's Honesty in virtue order but the last two: Hythloth Humility's, the Abyss Spirituality's. */
export const DUNGEON_VIRTUE = [0, 1, 2, 3, 4, 5, HUMILITY, SPIRITUALITY];

/** A dungeon's deepest level (1-8), whose first reaching is Valor's own act besides its deed (the Abyss's none). */
const DEEPEST = 8;

/**
 * The level the party stands on reached (karma/engine.ts, in every mode): each of a dungeon's levels 2-8 first reached
 * pays its deed (`d:depth:<dungeon>:<level>`), and its deepest its act (`a:deepest:<dungeon>`, the owner's, 2026-12-18;
 * no source for the Abyss's), the words said since `since` (logMark) tinted.
 */
export function reached(g: U4Game, say: Say, since: number): void {
  const d = g.s.location - FIRST_DUNGEON;
  paid(g, `d:depth:${d}:${g.s.z + 1}`, say, since);
  if (g.s.z + 1 === DEEPEST) paid(g, `a:deepest:${d}`, say, since);
}

/**
 * The dungeon the party is in: its levels as they now stand, its file (the rooms, read as C_7FFD reads them), and the
 * rooms left with all their foes gone this trip, killed or fled (decision 5: Story and Modern keep them empty till the party
 * leaves).
 */
export interface DungeonState {
  levels: Uint8Array[];
  file: Dungeon;
  cleared: Set<number>;
  /**
   * Every dungeon's rooms left cleared this trip, by location, this one's `cleared` among them: kept through an altar
   * room's sides, into the same dungeon read afresh or another and back (playtest F21), till the party climbs out.
   */
  trip: Map<number, Set<number>>;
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

/**
 * The harm of a dungeon's traps, fire, orbs and foul fountains (wanderers.ts Harm): 1985's in Classic; in Story and
 * Modern it hurts, never kills - a member left at 1, as a chest's bomb (the owner's decision 3).
 */
export function dungeonHarm(g: U4Game): { hull: boolean; sink: boolean; kill: boolean } {
  return { hull: false, sink: false, kill: g.options.rules === 'classic' };
}

/**
 * The cells the party has seen, as [z, x, y] (decision 7's map: levelMap.ts) - the view's (dungeonView.ts), and Peer's
 * and View's flood, which `found` too: a trap or secret door there shown on the map.
 */
export function seen(g: U4Game, cells: readonly (readonly [number, number, number])[], found = false): void {
  markCells(g, cells, found ? SEEN | FOUND : SEEN);
}

/** A trap sprung, or a secret door walked into, where the party stands: found (the map shows it). */
function foundHere(g: U4Game): void {
  markCells(g, [[g.s.z, g.s.x, g.s.y]], SEEN | FOUND);
}

/** DNG_X_p, DNG_Y_p: `n` cells from (x, y) the way `facing` (negative `n`, DNG_X_m: back), wrapping. */
export function stepFrom(x: number, y: number, facing: number, n = 1): [number, number] {
  return [(x + DX[facing & 3] * n) & 7, (y + DY[facing & 3] * n) & 7];
}

/** C_AF36: the cell at depth `e` ahead of the party, `side` cells to the right (-1 left) - what both views walk. */
export function atDepth(g: U4Game, e: number, side: number): [number, number] {
  const s = g.s;
  const [x, y] = stepFrom(s.x, s.y, s.facing, e);
  return stepFrom(x, y, (s.facing + 1) & 3, side);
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

/** The energy field's cell, which neither Advance nor Retreat goes into (C_88E8). */
const ENERGY_FIELD = 0xa1;

/** C_88E8 for Advance: anything under 0xC0 but an energy field (0xA1), or a door, a room or a secret door. */
export function canAdvance(c: number): boolean {
  const kind = c & 0xf0;
  return kind === 0xc0 || kind === 0xd0 || kind === 0xe0 || canRetreat(c);
}

/** C_88E8 for Retreat: anything under 0xC0 but an energy field - never back through a door or room. */
export function canRetreat(c: number): boolean {
  return c !== ENERGY_FIELD && c < 0xc0;
}

const words = (g: U4Game) => g.data.exe.dungeon.lines;

/**
 * "Blocked!" at cell `c`: in Enhanced, an energy field named, as Britannia's (move.ts blockedWords; the owner's,
 * 2026-12-06); rock, and Retro, 1985's word alone.
 */
const blockedAt = (g: U4Game, c: number): string => (enhanced(g) && c === ENERGY_FIELD ? 'Blocked by an energy field!' : words(g).blocked);

/** C_891E: Advance, a cell on - or "Blocked!". */
export function advance(g: U4Game, say: (text: string) => void): boolean {
  say(words(g).advance);
  if (!canAdvance(ahead(g))) {
    say(blockedAt(g, ahead(g)));
    void playEffect(g, 'blocked');
    g.p.flushKeys(); // the keys typed ahead let go, as Britannia's Blocked (move.ts)
    return false;
  }
  void playEffect(g, 'dungeonStep');
  [g.s.x, g.s.y] = stepFrom(g.s.x, g.s.y, g.s.facing);
  if ((here(g) & 0xf0) === 0xe0) foundHere(g); // a secret door walked into: found
  return true;
}

/** C_895F: Retreat, a cell back - or "Blocked!". */
export function retreat(g: U4Game, say: (text: string) => void): boolean {
  say(words(g).retreat);
  if (!canRetreat(behind(g))) {
    say(blockedAt(g, behind(g)));
    void playEffect(g, 'blocked');
    g.p.flushKeys(); // the keys typed ahead let go, as Britannia's Blocked (move.ts)
    return false;
  }
  void playEffect(g, 'dungeonStep');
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

/** C_89DB: Klimb up a ladder - "To level n", or, from level 1, out (z -1: DNG_main leaves); else "What?". Said as Climb. */
export function klimb(g: U4Game, say: (text: string) => void): boolean {
  const w = words(g);
  if (!ladderUp(here(g))) {
    say(`${plainWord(w.klimb)} ${g.data.exe.items.common.what}`);
    return false;
  }
  const since = logMark(g);
  say(`${plainWord(w.klimb)} ${w.up}`);
  void playEffect(g, 'ladderUp');
  if (--g.s.z >= 0) {
    say(`${w.toLevel} ${g.s.z + 1}`);
    reached(g, say, since);
  }
  return true;
}

/** C_8A1F: Descend a ladder - "down to level n"; else "What?". */
export function descend(g: U4Game, say: (text: string) => void): boolean {
  const w = words(g);
  if (!ladderDown(here(g))) {
    say(`${w.descend} ${g.data.exe.items.common.what}`);
    return false;
  }
  const since = logMark(g);
  g.s.z++;
  say(`${w.descend} ${w.downToLevel} ${g.s.z + 1}`);
  reached(g, say, since);
  void playEffect(g, 'ladderDown');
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
  const since = logMark(g);
  say(words(g).ignite);
  if (!g.inDungeon) return say(g.data.exe.items.common.notHere);
  if (g.s.torches === 0) return say(g.data.exe.magic.lines.noneLeft);
  g.s.torches--;
  light(g);
  paid(g, 'a:torch', say, since); // the first torch lit below (karma/engine.ts)
  void playEffect(g, 'torch');
}

/**
 * C_3E94: the dungeon's levels read afresh from its file, the creatures' table emptied (and every room filled again) -
 * but for the rooms left cleared this `trip` (an altar room's side into a dungeon: combat.ts leaveRoom), kept.
 */
export function loadDungeon(g: U4Game, trip: Map<number, Set<number>> = new Map()): void {
  const file = readDungeon(g.data.files.get(`${DUNGEON_FILES[g.s.location - FIRST_DUNGEON]}.DNG`));
  const cleared = trip.get(g.s.location) ?? new Set<number>();
  trip.set(g.s.location, cleared);
  g.dungeon = { levels: file.levels.map((l) => l.slice()), file, cleared, trip };
  g.monsters = readNpcs(new Uint8Array(256));
}

/** C_3EE4: the dungeon taken up, level 1, facing east; the words of its entry since `since` (logMark) tinted. */
function begin(g: U4Game, since?: number): void {
  // Remastered's corridor fetched again if its sheet was not to be had (corridorArt.ts attachCorridor).
  g.remastered?.retryCorridor?.();
  loadDungeon(g);
  g.s.facing = EAST;
  g.s.z = 0;
  entered(g, g.s.location);
  dungeonEntered(g, since);
}

/**
 * The dungeon the party is in entered (karma/engine.ts, every mode): its virtue's deed the first time (the Abyss's,
 * late, in no offer, but paid whenever it is done); given `since` (logMark), the entry's words since then tinted.
 */
export function dungeonEntered(g: U4Game, since?: number): void {
  const id = `d:dungeon:${DUNGEON_VIRTUE[g.s.location - FIRST_DUNGEON]}`;
  if (since === undefined) pay(g, id, () => {});
  else paid(g, id, () => {}, since);
}

/**
 * C_3F03: into the dungeon whose square the party stands on (CMD_Enter has set the location and the way out) - on
 * foot only ("Only on foot!", and Britannia still); Britannia's creatures kept (OUTMONST.SAV), at (1,1).
 */
export function enterDungeon(g: U4Game, say: (text: string) => void, since?: number): boolean {
  const s = g.s;
  if (s.transport !== ON_FOOT) {
    s.location = 0;
    say(g.data.exe.items.common.onlyOnFoot);
    return false;
  }
  [s.x, s.y] = [1, 1];
  g.outMonsters = copyNpcs(g.monsters);
  begin(g, since);
  return true;
}

/**
 * CMD_Descend at the ladder on the second row of Lord British's castle (U4_EXPLO.C:425-432): "into the depths!",
 * Hythloth at (5,5), its way out Hythloth's mouth (0xEF, 0xF0). Britannia's creatures are kept from the castle's door.
 */
export function intoHythloth(g: U4Game, say: (text: string) => void): void {
  const s = g.s;
  const since = logMark(g);
  say(`${words(g).descend} ${words(g).intoDepths}`);
  [s.outX, s.outY] = [0xef, 0xf0];
  [s.x, s.y] = [5, 5];
  s.location = 0x17;
  g.town = null;
  begin(g, since);
}

/** C_2747: out of the dungeon to its square (town.ts leave: "Leaving...", the light out, the balloon by Hythloth). */
export function leaveDungeon(g: U4Game, say: (text: string) => void): void {
  leave(g, say);
}

// --- The turn, the cell, the creatures (U4_DNG.C C_87E2, U4_EVT.C C_9209, U4_AI.C) -------------------------------

const roll = (g: U4Game, mask: number): number => g.random(0, 255) & mask;
/** (char)u_rand_a()'s sign: -1, 0 or 1. */
const signOf = (b: number): number => (b === 0 ? 0 : b & 0x80 ? -1 : 1);
const conscious = (status: string): boolean => status === 'G' || status === 'P';

/** TIL_90: the first of the dungeons' creatures; a creature's mark in its cell is `(tile - 0x90) / 4 + 1`. */
const FIRST_CREATURE = 0x90;
const REAPER = 0xb0;
const MIMIC = 0xac;
export const markOf = (tile: number): number => ((tile - FIRST_CREATURE) >> 2) + 1;
/** A creature's mark in cell `c` (1-15), or 0: not a trap's, a fountain's or a field's low nibble, nor a door's, room's or wall's. */
export function creatureMark(c: number): number {
  const kind = c & 0xf0;
  return kind !== 0x80 && kind !== 0x90 && kind !== 0xa0 && kind < 0xd0 ? c & 0x0f : 0;
}
export const creatureOf = (mark: number): number => FIRST_CREATURE + (mark - 1) * 4;

/**
 * C_87E2, up to the meeting and the rooms (dungeonPlay.ts): sleepers waking one in eight and poison's 2 (move.ts
 * endTurn, poison and hunger by the rules; no hull mended), food ("Starving!!!"), magic back, the moves; the creatures'
 * steps (C_9414) and new ones (C_95AA); the light down one; the spell's count; "It's Dark!" with no light.
 */
export function dungeonTurn(g: U4Game, say: (text: string) => void): void {
  const s = g.s;
  const w = words(g);
  const { starved, hurt } = endTurn(s, (m) => roll(g, m), g.options.rules, false);
  if (starved) say(w.starving);
  if (hurt.length && !starved) void playEffect(g, 'poisoned');
  if (starved) void playEffect(g, 'starving');
  creaturesMove(g);
  spawnCreatures(g);
  if (s.flying) s.flying--;
  auraTurn(g);
  if (s.flying === 0) say(w.dark);
}

/**
 * C_9209's dungeon half: what the party's cell does to it - a poison field poisons each Good member one time in eight
 * (C_91D1, the PC's: the Apple II's loop stopped at the first member not Good, O9), a fire field burns the party
 * (C_1584), a sleep field puts each conscious member to sleep one time in four (C_919A); the winds put the light out,
 * falling rocks and a pit strike the party. 1985 ran it before every prompt, so a turn in place or a bad key sprang it
 * again (B3): the port runs it once a turn has passed (dungeonPlay.ts). An energy field is never stood in.
 */
export function cellEffect(g: U4Game, say: (text: string) => void): void {
  const s = g.s;
  const c = here(g);
  const w = words(g);
  if ((c & 0xf0) === 0xa0) {
    const kind = c & 3;
    if (kind === 0) {
      for (let i = s.size - 1; i >= 0; i--)
        if (s.members[i].status === 'G' && roll(g, 7) === 0) {
          s.members[i].status = 'P';
          void playEffect(g, 'poisonField'); // C_91D1's sound(7)
        }
    } else if (kind === 2) {
      void playEffect(g, 'fireTrap');
      partyHit(g, say, dungeonHarm(g));
    } else if (kind === 3) {
      const slept: number[] = [];
      for (let i = s.size - 1; i >= 0; i--)
        if (conscious(s.members[i].status) && roll(g, 3) === 0) {
          slept.push(i);
          void playEffect(g, 'poisonField'); // C_919A's sound(7)
        }
      fallAsleep(g, slept, say);
    }
  } else if ((c & 0xf0) === 0x80) {
    foundHere(g); // sprung: the map shows it
    if (c === 0x80) {
      say(w.winds);
      s.flying = 0;
    } else {
      say(c < 0x88 ? w.rocks : w.pit);
      void playEffect(g, 'rockTrap');
      partyHit(g, say, dungeonHarm(g));
    }
  }
}

/** C_93A5: whether creature `slot` may step to (x, y): a cell with no mark, not a trap, fountain, field, room or wall - and not back where it came from but one time in eight. */
function mayStep(g: U4Game, slot: number, x: number, y: number): boolean {
  const c = cell(g, g.s.z, x, y);
  if ((c & 0x0f) !== 0 || (c & 0xe0) === 0x80 || (c & 0xf0) === 0xa0 || (c & 0xf0) === 0xd0 || (c & 0xf0) === 0xf0) return false;
  const n = g.monsters;
  return roll(g, 7) === 0 || n.prevX[slot] !== x || n.prevY[slot] !== y;
}

/**
 * C_9414: each creature of the party's level, but reapers and mimics, not in the party's cell, a step at random - eight
 * tries of a random way (east-west, half the time first, then north-south, then east-west), never toward the party
 * by intent; its mark carried with it.
 */
export function creaturesMove(g: U4Game): void {
  const s = g.s;
  const n = g.monsters;
  for (let i = 31; i >= 0; i--) {
    const t = n.tile[i];
    if (!t || n.movement[i] !== s.z || t === REAPER || t === MIMIC) continue;
    if (s.x === n.x[i] && s.y === n.y[i]) continue;
    let to: [number, number] | null = null;
    for (let k = 0; k < 8 && !to; k++) {
      const dx = signOf(g.random(0, 255));
      const dy = signOf(g.random(0, 255));
      if (roll(g, 1) && dx && mayStep(g, i, (n.x[i] + dx) & 7, n.y[i])) to = [(n.x[i] + dx) & 7, n.y[i]];
      else if (dy && mayStep(g, i, n.x[i], (n.y[i] + dy) & 7)) to = [n.x[i], (n.y[i] + dy) & 7];
      else if (mayStep(g, i, (n.x[i] + dx) & 7, n.y[i])) to = [(n.x[i] + dx) & 7, n.y[i]];
    }
    if (!to) continue;
    const level = g.dungeon!.levels[s.z];
    level[to[1] * 8 + to[0]] |= markOf(t);
    level[n.y[i] * 8 + n.x[i]] &= 0xf0;
    [n.prevX[i], n.prevY[i], n.x[i], n.y[i]] = [n.x[i], n.y[i], to[0], to[1]];
  }
}

/**
 * C_95AA: the level's two slots (z*4+1, z*4), each empty one trying a random bare cell (exactly 0) not in the party's
 * row or column, for a creature of the level's depth - `(rand(4) + z) * 4 + 0x90`, never a mimic.
 */
export function spawnCreatures(g: U4Game): void {
  const s = g.s;
  const n = g.monsters;
  for (let i = s.z * 4 + 1; i >= s.z * 4; i--) {
    if (n.tile[i]) continue;
    const x = roll(g, 7);
    const y = roll(g, 7);
    if (s.x === x || s.y === y || cell(g, s.z, x, y) !== 0) continue;
    const t = (roll(g, 3) + s.z) * 4 + FIRST_CREATURE;
    if (t === MIMIC) continue;
    [n.tile[i], n.baseTile[i], n.x[i], n.y[i], n.prevX[i], n.prevY[i], n.movement[i]] = [t, t, x, y, x, y, s.z];
    setCell(g, s.z, x, y, markOf(t));
  }
}

/**
 * C_8743: a creature's mark in the party's cell (it stepped in, or the party did) - not a trap's, fountain's,
 * field's, room's or wall's low nibble - is a fight: its tile, its mark and its slot cleared. Null for none.
 */
export function meets(g: U4Game): number | null {
  const s = g.s;
  const c = here(g);
  const kind = c & 0xf0;
  if ((c & 0x0f) === 0 || kind === 0x80 || kind === 0x90 || kind === 0xa0 || kind === 0xd0 || kind === 0xf0) return null;
  const tile = creatureOf(c & 0x0f);
  setCell(g, s.z, s.x, s.y, kind);
  const n = g.monsters;
  for (let i = 31; i >= 0; i--)
    if (n.movement[i] === s.z && n.x[i] === s.x && n.y[i] === s.y && n.tile[i]) {
      [n.movement[i], n.tile[i], n.baseTile[i], n.x[i], n.y[i]] = [0, 0, 0, 0, 0];
      break;
    }
  return tile;
}

/** D_256E, D_258E: a corridor fight's field by the party's cell - ladders DNG1-3, a chest DNG4, a door DNG5, a secret door DNG6, the rest DNG0. */
const FIELD_BY_KIND = [0, 1, 2, 3, 4, 0, 0, 0, 0, 0, 0, 0, 5, 0, 6, 0];
export const fieldOf = (c: number): string => `DNG${FIELD_BY_KIND[c >> 4]}.CON`;
