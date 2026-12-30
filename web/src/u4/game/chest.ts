/**
 * chest.ts
 *
 * A chest opened (U4_GET.C): CMD_Get's chest underfoot - a thing a fight left, or a town's own on its map, taken at a
 * cost to honesty, justice and honor (C_722F) - its trap (C_7150) and its gold (C_70F1), by the owner's rules: the
 * trap as the Apple II springs it, half the time and any of the four (acid 9 in 16, sleep and poison 3 each, the bomb
 * 1; the PC's code reached acid and poison alone), evaded by a roll under the opener's dexterity and 25 in 100; the
 * gold 0-99 in Classic (the Apple II's), 10-96 in Story and Modern (the PC's).
 */

import { burn } from './blows.ts';
import type { U4Game } from './game.ts';
import { deed, lowers } from './virtue.ts';
import { atRiskAll, count, movedSince, movesMark, wrong } from './karma/engine.ts';
import { logMark, tintSince } from './karma/tint.ts';
import { harmFor, partyHit } from './wanderers.ts';
import { putToSleep } from './asleep.ts';
import { here, setCell } from './dungeon.ts';
import { playEffect } from '../audio/effects.ts';

export type Trap = 'acid' | 'sleep' | 'poison' | 'bomb';

const CHEST = 0x3c;
const FLOOR = 0x3e;
/** A chest's cell below ground (C_722F's 0x40), and where one in a fight was (C_7337's TIL_16). */
const DUNGEON_CHEST = 0x40;
const TILED_FLOOR = 0x16;

/** The Apple II's trap: the first roll's low two bits and the second's, together. */
export function trapOf(r1: number, r2: number): Trap {
  return (['acid', 'sleep', 'poison', 'bomb'] as const)[r1 & r2 & 3];
}

/** A square of a town's map: x, y. */
export type Square = readonly [number, number];

/**
 * The chest underfoot - or at `at`, one beside the party (chestBeside): a thing on the map's (its slot), a town's own
 * ('map'), a dungeon's cell (0x40 exactly), or none.
 */
export function chestUnder(g: U4Game, at?: Square): number | 'map' | 'dungeon' | null {
  const s = g.s;
  if (g.inDungeon) return here(g) === DUNGEON_CHEST ? 'dungeon' : null;
  const [x, y] = at ?? [s.x, s.y];
  if (g.town && s.location !== 0 && g.town.map[y * 32 + x] === CHEST) return 'map';
  const n = g.monsters;
  for (let i = n.baseTile.length - 1; i >= 0; i--) if (n.baseTile[i] === CHEST && n.x[i] === x && n.y[i] === y) return i;
  return null;
}

/**
 * A chest beside the party, north, east, south or west, where none is underfoot: its square, or null - a town's own, or
 * one a creature left, in a town or in Britannia (playtest F31; the owner's, 2026-12-18). The A menu takes it from where
 * the party stands (Ultima V's Steal from chest; the owner's, 2026-12-08) - 1985's Get, and the keyboard's G, only the
 * chest stood on. Never below, where the chest is the cell's.
 */
export function chestBeside(g: U4Game): Square | null {
  const s = g.s;
  if (g.inDungeon) return null;
  const town = s.location !== 0;
  if (town && !g.town) return null;
  for (const [dx, dy] of [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
  ]) {
    const [x, y] = town ? [s.x + dx, s.y + dy] : [(s.x + dx) & 0xff, (s.y + dy) & 0xff];
    if (town && (x < 0 || y < 0 || x > 31 || y > 31)) continue;
    if (chestUnder(g, [x, y]) !== null) return [x, y];
  }
  return null;
}

/**
 * Who should open a chest ("Who opens?" starts on them; Ultima V's bumpAct.ts, the owner's, 2026-11-27): the most
 * dexterous of those `able`, since a trap is evaded by dexterity (openChest); the first of them where they are even.
 */
export function deftest(g: U4Game, able: (i: number) => boolean): number {
  const s = g.s;
  let best = -1;
  for (let i = 0; i < s.size; i++) if (able(i) && (best < 0 || s.members[i].dex > s.members[best].dex)) best = i;
  return Math.max(0, best);
}

/** A town's chest's wrong (karma/engine.ts): one entry for them all, atoned. */
const TOWN_CHEST = 'townChest';

/** The Eighths a town's chest taken here would lose, in the live system: Classic's column, or the new model's. */
export function chestRisk(g: U4Game): number[] {
  if (g.options.rules === 'classic') return lowers(g, 'townChest');
  return atRiskAll(g, [['townChest', TOWN_CHEST]]);
}

/**
 * C_722F, C_7150, C_70F1: the chest underfoot (or a town's own at `at`, beside the party) opened by member `opener` (-1:
 * no one, every trap evaded).
 */
export function openChest(g: U4Game, opener: number, say: (text: string) => void, at?: Square): void {
  const s = g.s;
  const which = chestUnder(g, at);
  const [x, y] = at ?? [s.x, s.y];
  if (which === null) {
    say('Not Here!');
    return;
  }
  const since = logMark(g);
  const before = movesMark(g);
  if (which === 'dungeon') setCell(g, s.z, s.x, s.y, 0);
  else if (which === 'map') {
    g.town!.map[y * 32 + x] = FLOOR;
    deed(g, 'townChest', say);
    // The new model's (karma/engine.ts, every mode): the town's chest.
    wrong(g, 'townChest', TOWN_CHEST, say);
    count(g, 'townChests');
  } else {
    const n = g.monsters;
    [n.tile[which], n.baseTile[which]] = [0, 0];
  }
  springChest(g, opener, say);
  // The act's words in the tint of what it moved: a town's chest, red.
  tintSince(g, since, movedSince(g, before));
}

/** C_7150 and C_70F1: an opened chest's trap, sprung on `opener` (-1: every trap evaded), and its gold. */
export function springChest(g: U4Game, opener: number, say: (text: string) => void): void {
  const s = g.s;
  const rand = (): number => g.random(0, 255);
  const r = rand();
  if (!(r & 0x80)) {
    const trap = trapOf(r, rand());
    say(`${trap.charAt(0).toUpperCase()}${trap.slice(1)} Trap!`);
    const evaded = opener < 0 || rand() % 100 < s.members[opener].dex + 25;
    // trap_evaded's sound(8); C_09D9's sound(7) on the member struck (the bomb's is C_1584's: partyHit).
    if (evaded || trap !== 'bomb') void playEffect(g, evaded ? 'evaded' : 'chestTrap');
    if (evaded) say('Evaded!');
    else if (trap === 'acid') {
      const m = s.members[opener];
      const n = burn(rand);
      if (m.hp >= n) m.hp -= n;
      else [m.hp, m.status] = [0, 'D'];
    } else if (trap === 'sleep') putToSleep(g, opener);
    else if (trap === 'poison') s.members[opener].status = 'P';
    else partyHit(g, say, harmFor(g, 'bomb'));
    // Opened in a fight (Open, cast on a chest underfoot): whoever the trap killed off the field, as a blow's dead are.
    if (g.battle) s.members.forEach((m, i) => void (m.status === 'D' && (g.battle!.party[i] = null)));
  }
  const gold = g.options.rules === 'classic' ? rand() % 100 : (rand() % 80) + (rand() & 7) + 10;
  say('The Chest Holds:');
  say(`${gold} Gold`);
  s.gold = Math.min(s.gold + gold, 9999);
}

/**
 * C_7337: the chest member `i` stands on in a fight - or, in Story and Modern, the one beside them at `square`
 * (combat.ts getChest) - "Not Here!" for none - its square tiled floor, the corridor's own chest (a chest cell's fight,
 * DNG4.CON) taken with it, its trap sprung on them. Whether there was one.
 */
export function chestInFight(g: U4Game, i: number, say: (text: string) => void, square?: [number, number]): boolean {
  const b = g.battle!;
  const at = b.party[i];
  const [x, y] = square ?? (at ? [at.x, at.y] : [-1, -1]);
  if (!at || x < 0 || b.field[y * 11 + x] !== CHEST) {
    say(g.data.exe.items.common.notHere);
    return false;
  }
  b.field[y * 11 + x] = TILED_FLOOR;
  const s = g.s;
  if (g.inDungeon && here(g) === DUNGEON_CHEST) setCell(g, s.z, s.x, s.y, 0);
  springChest(g, i, say);
  return true;
}
