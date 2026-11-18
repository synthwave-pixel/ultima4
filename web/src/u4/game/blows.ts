/**
 * blows.ts
 *
 * The arithmetic of Ultima IV's fights: a creature's index and power (C_7C25, D_23D2), a member's blow (TryDamage, the
 * hit as the Apple II reckons it), a foe's wounds and death (COM_DoDamage), a creature's blow on a member (C_9BE5,
 * C_96B9), the burns and the blows on the whole party, and the experience a kill earns - each as the owner's rules for
 * combat have it (docs/superpowers/plans/2026-11-18-u4-combat.md): the Apple II's design, the PC's bugs fixed.
 *
 * `rand` is a byte, 0-255, as the game's u_rand_a.
 */

import type { Rules } from '../../game/settings.ts';
import type { Party } from '../state/party.ts';

/** The 8 sea creatures (0x80-0x8E, two tiles each), then the 28 of land and air (0x90-0xFC, four each). */
const SEA = 8;
/** The townsfolk after the 36 creatures in the power table (D_23D2). */
const TOWNSFOLK = 0x24;
const XP_CAP = 9999;
/** A foe under this many hit points runs (C_9CBC) and is "Fleeing!" (COM_DoDamage). */
export const FLEEING = 24;

/**
 * C_7C25: a tile's place in the creatures' tables - the sea's by two tiles, the rest by four, and a townsman's after
 * them by his pair of tiles. The PC added a townsman's tile unhalved (`(t & 0x1f) + 0x24`), past the table's end into
 * the next: wrong strength for all but the mage and the fighter (a bug, fixed; its WIN32 build halves it).
 */
export function creatureIndex(tile: number): number {
  if (tile >= 0x80) {
    const t = tile & 0x7f;
    return t >> 1 < SEA ? t >> 1 : (t >> 2) + 4;
  }
  return ((tile & 0x1f) >> 1) + TOWNSFOLK;
}

/** C_0AFE: not evil - a townsman, or one of the six creatures 0x8A, 0x90, 0x94, 0x98, 0xB4, 0xCC. */
export function notEvil(tile: number): boolean {
  return tile < 0x80 || [0x8a, 0x90, 0x94, 0x98, 0xb4, 0xcc].includes(tile);
}

/** C_7E7E: a foe's hit points from its power: half of it, or'd with a roll below it. */
export function foeHp(power: number, rand: () => number): number {
  return (power >> 1) | (power ? rand() % power : 0);
}

/**
 * TryDamage's hit, as the Apple II rolls it: under 128 + 2 dex in 256 (always, from 64). The PC's never missed from
 * 40 dexterity on and hit 129 + dex in 256 below it (the owner's rules: the Apple's in every mode).
 */
export function memberHits(dex: number, roll: number): boolean {
  const chance = 128 + 2 * dex;
  return chance > 255 || roll < chance;
}

/** TryDamage's damage: a roll modulo strength and the weapon's (D_2450), 255 at most: 0 to one less. */
export function memberDamage(str: number, weaponValue: number, rand: () => number): number {
  return rand() % Math.min(str + weaponValue, 255);
}

/**
 * COM_DoDamage: a foe dies when the blow is more than its hit points. The PC kept them in a signed byte, so a foe
 * left above 127 read as dead and one struck more than 128 past 0 read as standing; the Apple II's borrow, as meant.
 */
export function foeKilled(hp: number, damage: number): boolean {
  return damage > hp;
}

/**
 * C_96B9: a creature's blow on a member, 0 to a quarter of its power less one (U4_RND4). The PC read the roll as if
 * it were BCD, (x >> 4) * 10 + x % 10: 39 at most, some values never; the Apple II's is the roll (a bug, fixed).
 */
export function foeBlow(power: number, rand: () => number): number {
  const most = power >> 2;
  return most ? rand() % most : 0;
}

/** C_9BE5: the member's armour (D_2460's value) turns the blow when it is the roll or more - the PC's reading. */
export function armourTurns(armourValue: number, roll: number): boolean {
  return armourValue >= roll;
}

/**
 * What Story and Modern add to a member's armour before a foe's blow is rolled (as Ultima V's ARMOUR_BONUS): Classic
 * none, the Apple II's armour alone; Modern 16, as if each wore the next armour up (the table goes up by 16); Story 48,
 * three up. Weighed by the fight simulator (tools/sim/u4fights.ts): a fight costs Modern about 5% less than Classic,
 * Story 7-20% less by the stage of the game - armour turns blows alone, not spells, breath or missiles.
 */
export const U4_ARMOUR_BONUS: Record<Rules, number> = { story: 48, modern: 16, classic: 0 };

/** The rules' armour bonus for a party with `food` rations: Story's falls to Modern's when there are none (Ultima V's). */
export const armourBonus = (rules: Rules, food: number): number =>
  rules === 'story' && food === 0 ? U4_ARMOUR_BONUS.modern : U4_ARMOUR_BONUS[rules];

/** Fire or lava under a member: 0-29 (the Apple II's burn_player; the PC's 16-47). */
export function burn(rand: () => number): number {
  return rand() % 30;
}

/** A blow on the whole party (a broadside, a twister, a whirlpool): 0-24 each (the Apple II's damage_party). */
export function partyBlow(rand: () => number): number {
  return rand() % 25;
}

/** COM_DoDamage: the experience a kill is worth. */
export function killXp(power: number): number {
  return Math.floor(power / 16) + 1;
}

/**
 * XP_inc: the experience to the killer, 9999 at most (Classic, as both 1985 versions); with Story and Modern shared
 * among the living, the odd points to the killer, as Ultima V's balancedXp shares it (combat.ts addExp).
 */
export function giveXp(p: Party, killer: number, n: number, rules: Rules): void {
  const give = (i: number, amount: number): void => {
    p.members[i].xp = Math.min(p.members[i].xp + amount, XP_CAP);
  };
  const alive: number[] = [];
  for (let i = 0; i < p.size; i++) if (p.members[i].status !== 'D') alive.push(i);
  if (rules === 'classic' || alive.length < 2) {
    give(killer, n);
    return;
  }
  const each = Math.floor(n / alive.length);
  for (const i of alive) give(i, each);
  if (n > each * alive.length) give(killer, n - each * alive.length);
}

/** COM_DoDamage: how a foe left standing is hurt, by its hit points against its power's half, quarter, three quarters. */
export function woundWord(hp: number, power: number): string {
  const half = power >> 1;
  const quarter = half >> 1;
  if (hp < FLEEING) return 'Fleeing!';
  if (hp < quarter) return 'Critical!';
  if (hp < half) return 'Heavily Wounded!';
  if (hp < quarter + half) return 'Lightly Wounded!';
  return 'Barely Wounded!';
}
