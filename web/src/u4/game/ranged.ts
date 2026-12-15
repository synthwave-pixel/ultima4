/**
 * ranged.ts
 *
 * Ranged (the owner's, 2026-12-02: docs/superpowers/specs/2026-12-02-u4-ranged-u5-design.md): a Gameplay line - Ultima
 * IV, 1985's fights, a blow or a shot north, south, east or west; or Ultima V, its fights' way for the party and the
 * foes alike: aimed at any square in reach, past nothing that blocks, a miss landing beside, melee on all eight sides.
 * Here the setting, Ultima V's ranges (DATA.OVL D_1664) and reach (D_159c) matched to Ultima IV's by name, and the
 * geometry: Ultima V's distance, the squares of a shot's line, what blocks it (Ultima IV's own ground, combat.ts
 * unstruck), and where a miss lands (Ultima V's nearSquare).
 */

import type { GameCore } from '../../game/gameCore.ts';
import type { Setting } from '../../game/menu.ts';
import type { Options } from '../../game/settings.ts';
import type { Battle } from './battle.ts';
import { foeAt, memberAt, unstruck } from './combat.ts';

export type Ranged = 'u4' | 'u5';

type RangedOptions = Options & { ranged?: Ranged };

/** Whether fights aim Ultima V's way (the Ranged line): read afresh each time, so a change mid-fight takes. */
export const rangedU5 = (g: GameCore): boolean => (g.options as RangedOptions).ranged === 'u5';

const NOTES: Record<Ranged, string> = {
  u4: "Fights as 1985's: a weapon or spell strikes north, south, east or west.",
  u5: "Fights as Ultima V's: aim at any square in range, past nothing that blocks; a miss may land beside.",
};

/** The Gameplay line (settingsLists.ts u4GameplayLines): Ranged: Ultima IV or Ultima V, a press going round both. */
export function rangedLine(g: GameCore): Setting {
  const o = g.options as RangedOptions;
  const now: Ranged = o.ranged === 'u5' ? 'u5' : 'u4';
  return {
    label: `Ranged: ${now === 'u5' ? 'Ultima V' : 'Ultima IV'}`,
    note: NOTES[now],
    act: () => void (o.ranged = now === 'u5' ? 'u4' : 'u5'),
  };
}

/**
 * Each weapon's reach, by Ultima IV's weapon (Hands to Mystic Sword): Ultima V's for the same name - a blow 1 (its eight
 * neighbours), the dagger 3, the sling 4, the oil 4, the halberd 2, the bow 7, the crossbow 8, the magic axe and bow 15
 * (anywhere on the field) - and the magic wand, none of Ultima V's, 15 as the magic bow (the owner's).
 */
export const WEAPON_RANGE: readonly number[] = [1, 1, 3, 4, 1, 1, 1, 7, 8, 4, 2, 15, 1, 15, 15, 1];

/** An attack spell's reach (Magic Missile, Fireball, Iceball, Kill, Energy Field): Ultima V's spells', 15. */
export const SPELL_RANGE = 15;

/**
 * Each shooting foe's reach, by its tile: Ultima V's for the same name, and for those with none the owner's (the Nixie
 * as Ultima V's spear, the Liche as the Mage, the Hydra as the Dragon, the Cyclops as the Ettin, the Lava Lizard as
 * the Troll, the Balron as the Daemon, the Spider - which in Ultima V shoots nothing - as the Python).
 */
const FOE_REACH: Partial<Record<number, number>> = {
  0x5e: 9, // Lord British
  0x88: 9, // Serpent
  0xf0: 9, // Daemon
  0xf8: 9, // Dragon
  0xb0: 9, // Reaper
  0xf4: 9, // Hydra
  0xfc: 9, // Balron
  0x20: 7, // Mage (a townsman)
  0xe0: 7, // Mage
  0x86: 7, // Squid
  0xe4: 7, // Liche
  0x8a: 5, // Seahorse
  0xa4: 5, // Troll
  0xb8: 5, // Gazer
  0xd0: 5, // Ettin
  0x84: 5, // Nixie
  0xd8: 5, // Cyclops
  0xe8: 5, // Lava Lizard
  0xcc: 3, // Python
  0x98: 3, // Spider
  0xac: 2, // Mimic
};

/** How far foe `base` shoots in Ultima V's way: 0 for one that shoots nothing. */
export const foeReach = (base: number): number => FOE_REACH[base] ?? 0;

/** Ultima V's distance (combat.ts distance): the whole of the square root of dx² + dy² - a diagonal neighbour 1. */
export function distance(x1: number, y1: number, x2: number, y2: number): number {
  return Math.floor(Math.sqrt((x1 - x2) ** 2 + (y1 - y2) ** 2));
}

/** The squares a shot crosses from (x1, y1) to (x2, y2), square by square: the start left out, the end the last. */
export function lineSquares(x1: number, y1: number, x2: number, y2: number): [number, number][] {
  const out: [number, number][] = [];
  const [dx, dy] = [Math.abs(x2 - x1), -Math.abs(y2 - y1)];
  const [sx, sy] = [Math.sign(x2 - x1), Math.sign(y2 - y1)];
  let err = dx + dy;
  let [x, y] = [x1, y1];
  while (x !== x2 || y !== y2) {
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
    out.push([x, y]);
  }
  return out;
}

/** Whether ground on (x, y) stops a shot passing over it: what no blow enters, a secret door with no one on it. */
function stops(b: Battle, x: number, y: number): boolean {
  const t = b.field[y * 11 + x];
  if (t === 0x49) return foeAt(b, x, y) < 0 && memberAt(b, x, y) < 0;
  return unstruck(t);
}

/** The squares a shot flies from (x1, y1) toward (x2, y2), up to the first whose ground stops it: the last its landing. */
export function flightSquares(b: Battle, x1: number, y1: number, x2: number, y2: number): [number, number][] {
  const out: [number, number][] = [];
  for (const [x, y] of lineSquares(x1, y1, x2, y2)) {
    if (stops(b, x, y)) break;
    out.push([x, y]);
  }
  return out;
}

/**
 * Whether a shot from (x1, y1) reaches (x2, y2) (Ultima V's clearShot): no square between it stopped by, and the end
 * itself ground a blow enters. Those standing between never block it: it flies over them.
 */
export function clearLine(b: Battle, x1: number, y1: number, x2: number, y2: number): boolean {
  const squares = lineSquares(x1, y1, x2, y2);
  for (let k = 0; k < squares.length - 1; k++) if (stops(b, squares[k][0], squares[k][1])) return false;
  const end = b.field[y2 * 11 + x2];
  return end === 0x49 || !unstruck(end);
}

/**
 * Where a missed shot at (x, y) lands (Ultima V's nearSquare): one of the nine squares round it, its own among them,
 * on the field and not the shooter's at (fromX, fromY) - each way by `roll() % 3 - 1`.
 */
export function scatter(b: Battle, x: number, y: number, fromX: number, fromY: number, roll: () => number): [number, number] {
  void b;
  for (let tries = 0; tries < 64; tries++) {
    const nx = x + (roll() % 3) - 1;
    const ny = y + (roll() % 3) - 1;
    if (nx < 0 || ny < 0 || nx > 10 || ny > 10 || (nx === fromX && ny === fromY)) continue;
    return [nx, ny];
  }
  return [x, y];
}
