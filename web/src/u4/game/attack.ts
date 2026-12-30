/**
 * attack.ts
 *
 * Fights begun outside a fight: CMD_Attack (U4_COMBA.C) - a creature or a townsman beside the party attacked, every
 * guard and Lord British turned on the party in a town, and the karma the owner's rules take for attacking the
 * innocent (the Apple II's: compassion 5, justice 3, honor 3); C_7DFE taking the foe off the map; and the trolls
 * under a bridge (C_9209), who never come at a balloon (the remaster's fix: the PC let them).
 */

import type { FoeFrom } from './battle.ts';
import { notEvil } from './blows.ts';
import type { U4Game } from './game.ts';
import { worldTile } from '../data/maps.ts';
import type { Dir } from './move.ts';
import { deed, lowers } from './virtue.ts';
import { atRisk, count, wrong } from './karma/engine.ts';
import { playEffect } from '../audio/effects.ts';

const STEP: Record<Dir, [number, number]> = { W: [-1, 0], N: [0, -1], E: [1, 0], S: [0, 1] };
const GUARD = 0x50;
const LORD_BRITISH = 0x5e;
/** What no attack reaches: the whirlpool, the shallows' figure, the twister - and a chest (the remaster's fix: the PC fought one). */
const UNTOUCHABLE = new Set([0x8c, 0x02, 0x8e, 0x3c]);
const BRIDGE = 0x17;

/** C_0A8B: the slot at (x, y) - Britannia's creatures (0-7), or in a place any of its 32, else a chest left there - or -1. */
export function slotAt(g: U4Game, x: number, y: number): number {
  const n = g.monsters;
  const there = (i: number): boolean => n.baseTile[i] !== 0 && n.x[i] === x && n.y[i] === y;
  for (let i = g.town ? 31 : 7; i >= 0; i--) if (there(i)) return i;
  if (g.town) for (let i = 32; i < n.baseTile.length; i++) if (there(i)) return i;
  return -1;
}

/** The slot `d` of the party an attack would reach (CMD_Attack's), or -1. */
export function attackable(g: U4Game, d: Dir): number {
  const s = g.s;
  const [dx, dy] = STEP[d];
  const wrap = g.town ? (v: number) => v : (v: number) => v & 0xff;
  const i = slotAt(g, wrap(s.x + dx), wrap(s.y + dy));
  return i >= 0 && !UNTOUCHABLE.has(g.monsters.baseTile[i]) ? i : -1;
}

/**
 * CMD_Attack: the slot of the one attacked `d` of the party, or null - "Drift Only!" aloft, "Nothing to Attack!".
 * In a town every guard and Lord British turn on the party (and talk no more); in a town, or a creature not evil,
 * compassion down 5, justice 3, honor 3 (Classic's), the new model's attack on the innocent, and the record's count.
 */
export function attackAt(g: U4Game, d: Dir, say: (text: string) => void): number | null {
  const s = g.s;
  if (s.flying) {
    say('Drift Only!');
    return null;
  }
  const i = attackable(g, d);
  if (i < 0) {
    say('Nothing to Attack!');
    return null;
  }
  const n = g.monsters;
  if (g.town) {
    if (!g.town.turnedOn) void playEffect(g, 'alarm');
    for (let j = 31; j >= 0; j--) if (n.baseTile[j] === GUARD || n.baseTile[j] === LORD_BRITISH) [n.movement[j], n.talk[j]] = [0xff, 0];
    g.town.turnedOn = true;
  }
  if (costsKarma(g, i)) {
    deed(g, 'attackInnocent', say);
    wrong(g, 'attackInnocent', ATTACK, say);
    count(g, 'innocentAttacks');
  }
  return i;
}

/** The debt's key for attacking the innocent (atoned, so one entry the attacks add to). */
const ATTACK = 'attackInnocent';

/** The virtues attacking the innocent would lose an Eighth of, by the live system (Story's question: virtue.ts keepsEighth). */
export function attackRisk(g: U4Game): number[] {
  return g.options.rules === 'classic' ? lowers(g, 'attackInnocent') : atRisk(g, 'attackInnocent', ATTACK);
}

/**
 * C_7DFE: the one in `slot` taken off the map for the fight - its talk too (the remaster's fix: the PC kept it, and a
 * chest left in its place could be talked to); where it stood, and the ground under it (D_946C). The party's own horse
 * left in the place, fought, is gone for good, won or fled, as every foe fought: no longer waiting by the gate
 * (town.ts outsideWith; playtest F17).
 */
export function takeFromMap(g: U4Game, slot: number): { tile: number; from: FoeFrom } {
  const n = g.monsters;
  const [x, y] = [n.x[slot], n.y[slot]];
  const ground = g.town ? g.town.map[y * 32 + x] : worldTile(g.world, x, y);
  const tile = n.baseTile[slot];
  [n.tile[slot], n.baseTile[slot], n.movement[slot], n.talk[slot]] = [0, 0, 0, 0];
  if (g.town?.left?.slot === slot) g.town.left = null;
  return { tile, from: { slot, x, y, ground } };
}

/** Whether attacking the one in `slot` costs karma: anyone in a town, or a creature that is not evil. */
export function costsKarma(g: U4Game, slot: number): boolean {
  return !!g.town || notEvil(g.monsters.baseTile[slot]);
}

/**
 * C_9209: trolls under the bridge the party stands on in Britannia, one time in eight - never at the balloon aloft (the
 * remaster's fix); landed on the bridge with the party aboard, as on foot (the owner's).
 */
export function trollAt(g: U4Game): boolean {
  const s = g.s;
  if (g.town || s.location !== 0 || s.flying) return false;
  return worldTile(g.world, s.x, s.y) === BRIDGE && (g.random(0, 255) & 7) === 0;
}
