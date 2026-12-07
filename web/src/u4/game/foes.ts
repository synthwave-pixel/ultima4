/**
 * foes.ts
 *
 * The foes' half of a round (U4_AI.C): C_9F7B wakes the sleepers one time in eight, lets the zorn negate magic and
 * the wisp leap about, and gives each foe its turn against the nearest member (C_9CBC) - a mimic posing as a chest,
 * a missile one turn in four (C_9A41, C_978C), the Balron's and the Reaper's sleep one in four, fleeing under 24 hit
 * points, closing in, the gremlin's and the rogue's thieving, and the blow (C_9BE5, C_96B9) - and then the square it
 * stands on acts on it. The owner's rules: the wisp's leap is its turn (the Apple II), a sleep field takes the weak
 * (the Apple II), the rogue takes no more gold than there is; in Story and Modern the gremlin steals only with a blow
 * that lands, and less (gremlinTakes), and sleep in a fight is eased: no foe's sleep takes a member woken till their
 * turn has come (combat.ts sleepable), and a blow that hurts a sleeper wakes them (blow).
 */

import type { Rules } from '../../game/settings.ts';
import { creatureName } from '../data/avatarExe.ts';
import type { Battle } from './battle.ts';
import { armourTurns, creatureIndex, FLEEING, foeBlow, notEvil } from './blows.ts';
import {
  ended,
  foeAt,
  hurtMember,
  memberAt,
  nextStep,
  sleepable,
  strikeFoe,
  strikeShown,
  struck,
  wake,
  type CombatView,
} from './combat.ts';
import { clearLine, distance, flightSquares, foeReach, rangedU5, scatter } from './ranged.ts';
import { BLOW_MS, fall, fly, hurtShown, shownFor, stepBeat } from './fightShow.ts';
import type { U4Game } from './game.ts';
import { deed } from './virtue.ts';
import { count, misfortune, movedSince, movesMark } from './karma/engine.ts';
import { logMark, tintSince } from './karma/tint.ts';
import { manaCap, slowGround, walkable } from './move.ts';
import { auraIs, auraTurn, setAura } from './aura.ts';
import { soundAfter } from './sounding.ts';
import { heedKeys } from './autocombat.ts';

const MIMIC = 0xac;
const REAPER = 0xb0;
const BALRON = 0xfc;
const ZORN = 0xec;
const WISP = 0xdc;
const GREMLIN = 0xa8;
const ROGUE = 0xc8;
const LAVA_LIZARD = 0xe8;
const CHEST = 0x3c;
/** C_9BE5's hit tile: a foe's blow's square. CheckJinx's: a hit. */
const BLOW_TILE = 0x4d;
const HIT_TILE = 0x4f;
/** C_98E4's flyers (over water or land) and those that pass through anything but the energy field. */
const FLYERS = new Set([0xb4, 0x8e, 0x94, 0xf0, 0xf8, 0xfc]);
const PHASERS = new Set([0x9c, 0xec]);
/** C_636D: the undead, whom sleep does not take. */
const UNDEAD = new Set([0x9c, 0xbc, 0xc4, 0xe4]);

const sign = (n: number): number => Math.sign(n);

/** Evil's casters, whose sphere (4E) Enhanced draws red (the owner's, 2026-12-07): the evil mage, the liche, the daemon. */
export const redCaster = (base: number): boolean => base === 0xe0 || base === 0xe4 || base === 0xf0;

/** Whether foe `i`'s shot of `kind` is evil's sphere. */
const evilShot = (g: U4Game, i: number, kind: number): 'evil' | null =>
  kind === 0x4e && redCaster(g.battle!.foes[i]!.base) ? 'evil' : null;

/** C_9A41: what a creature shoots, or 0. */
export function missileOf(tile: number, rand: () => number): number {
  switch (tile) {
    case 0x20:
    case 0x5e:
    case 0x8a:
    case 0xe0:
    case 0xe4:
    case 0xf0:
      return 0x4e; // a magic sphere
    case 0x84:
    case 0xa4:
      return 0x4d;
    case 0x86:
      return 0x45; // lightning
    case 0x88:
    case 0xf4:
    case 0xf8:
      return 0x4f;
    case 0x98:
    case 0xac:
    case 0xcc:
      return 0x44; // poison
    case 0xb8:
      return 0x47; // sleep
    case 0xd0:
    case 0xd8:
      return 0x37; // rocks
    case 0xe8:
      return 0x4c; // lava
    case REAPER:
    case BALRON:
      return (rand() & 3) + 0x44; // a field: poison, lightning, fire or sleep (the PC's; the Apple's Balron is a bug)
    default:
      return 0;
  }
}

/**
 * C_98E4: may foe `i` step to (x, y)? Not onto ground that slows it this time, nor back where it came from three times
 * in four, nor onto another; off the field only fleeing; by its kind - a townsman where the party may stand, a sea
 * creature on water, a flyer over water or land, a ghost or a zorn anywhere but the energy field.
 */
export function foeStep(g: U4Game, i: number, x: number, y: number): boolean {
  const b = g.battle!;
  const f = b.foes[i]!;
  const rand = (mask: number): number => g.random(0, 255) & mask;
  if (x < 0 || y < 0 || x > 10 || y > 10) return f.hp < FLEEING;
  const t = b.field[y * 11 + x];
  if (slowGround(t, rand)) return false;
  if (f.prevX === x && f.prevY === y && rand(3)) return false;
  if (foeAt(b, x, y) >= 0 || memberAt(b, x, y) >= 0) return false;
  if (f.base < 0x80) return walkable(t);
  if (f.base < 0x8e) return t < 3;
  if (FLYERS.has(f.base)) return t < 3 || walkable(t);
  if (PHASERS.has(f.base)) return t >= 3 && t !== 0x45;
  return walkable(t);
}

/**
 * C_96B9: foe `i`'s blow lands on member `m` - their row flashed about the hurt, with the missile's `tile` on them
 * (fightShow.ts) - killed, "<name> is Killed!" and sacrifice up one (a member's first death a misfortune that pays,
 * the new model's). In Story and Modern a sleeper it hurts and leaves alive wakes (the owner's ruling, "Sleep in a
 * fight"); 1985's hitChara never wakes one.
 */
async function blow(g: U4Game, view: CombatView, m: number, i: number, tile = 0): Promise<void> {
  const f = g.battle!.foes[i]!;
  const damage = foeBlow(g.data.exe.monsterHp[creatureIndex(f.base)], () => g.random(0, 255));
  soundAfter(g, 'memberHurt'); // player_injured's sound(7)
  await hurtShown(g, view, m, tile, damage > 0, evilShot(g, i, tile) ? { kind: 'evil', frame: 0 } : undefined);
  const { x, y } = g.battle!.party[m]!;
  if (hurtMember(g, m, damage)) {
    view.say(`${g.s.members[m].name} is Killed!`);
    soundAfter(g, 'death', g.s.members[m].sex.charCodeAt(0));
    deed(g, 'memberKilled', (t) => view.say(t));
    misfortune(g, 'a:diedFirst', (t) => view.say(t));
    await fall(g, view, x, y, false);
  } else if (damage > 0 && g.s.members[m].status === 'S' && g.options.rules !== 'classic') wake(g, m);
  view.panel();
}

/**
 * C_9BE5: foe `i` strikes member `m` - its square drawn (0x4D) while the blow sounds - turned by Protection one time in
 * two, or by the member's armour. True if it landed.
 */
async function melee(g: U4Game, view: CombatView, i: number, m: number): Promise<boolean> {
  soundAfter(g, 'foeBlow'); // do_foe_melee_attack's sound(5), whether or not the blow is turned
  const at = g.battle!.party[m]!;
  view.show?.tile(at.x, at.y, BLOW_TILE);
  await shownFor(g, view, BLOW_MS);
  view.show?.clear();
  if (auraIs(g, 'P') && g.random(0, 255) & 1) return false;
  if (armourTurns(g.data.exe.armourValues[g.s.members[m].armour], g.random(0, 255))) return false;
  await blow(g, view, m, i);
  return true;
}

/**
 * The rations a gremlin takes, in hundredths: Classic 1985's 25 (C_9CBC: each turn beside a member, no roll, before
 * its blow); Modern 15 and Story 5, and only with a blow that lands - past Protection and the armour (the owner's,
 * after 12e).
 */
export function gremlinTakes(rules: Rules): number {
  return rules === 'classic' ? 2500 : rules === 'modern' ? 1500 : 500;
}

/** The gremlin's theft: the 'stolen' sound, and its rations gone (never below none). */
function steal(g: U4Game, view: CombatView): void {
  soundAfter(g, 'stolen');
  const had = g.s.food;
  g.s.food = Math.max(g.s.food - gremlinTakes(g.options.rules), 0);
  if (g.s.food < had) robbed(g, view);
}

/** Something taken from the party: the thief marked on the battle (thiefCaught, if beaten), the first a misfortune. */
function robbed(g: U4Game, view: CombatView): void {
  g.battle!.thief = true;
  misfortune(g, 'a:robbed', (t) => view.say(t));
}

/** C_978C: foe `i`'s missile `kind` flies (dx, dy), drawn square by square, till it is stopped or finds a member. */
async function missile(g: U4Game, view: CombatView, i: number, kind: number, dx: number, dy: number): Promise<void> {
  const b = g.battle!;
  const f = b.foes[i]!;
  let [x, y] = [f.x, f.y];
  soundAfter(g, 'foeFire'); // do_foe_range_attack's sound(3)
  let hit = -1;
  const flown: [number, number][] = [];
  for (;;) {
    const n = nextStep(b, x, y, dx, dy);
    if (!n) break;
    [x, y] = n;
    flown.push(n);
    hit = memberAt(b, x, y);
    if (hit >= 0) break;
  }
  await fly(g, view, flown, kind, evilShot(g, i, kind));
  if (hit < 0) {
    if (kind === 0x4c) b.field[y * 11 + x] = 0x4c; // lava where it fell
    view.show?.clear();
    return;
  }
  await shotLands(g, view, i, kind, hit);
}

/** Foe `i`'s shot of `kind` landed on member `hit` (C_9764's): poisoned, slept, or struck by its blow, as the kind is. */
async function shotLands(g: U4Game, view: CombatView, i: number, kind: number, hit: number): Promise<void> {
  const m = g.s.members[hit];
  // Resisted one time in two, or not Good; the sleep too by one woken with their turn to come (sleepable).
  const fails = (good: () => boolean): boolean => (g.random(0, 255) & 1) !== 0 || !good();
  struck(g);
  if (kind === 0x44 || kind === 0x47) soundAfter(g, 'memberStruck');
  if (kind === 0x44) {
    view.say(`${m.name} Poisoned!`);
    await hurtShown(g, view, hit, kind, false); // C_9764: the row flashed, the field on them, whether it takes or not
    if (fails(() => m.status === 'G')) view.say('Failed.');
    else {
      m.status = 'P';
      misfortune(g, 'a:poisoned', (t) => view.say(t));
    }
  } else if (kind === 0x47) {
    view.say(`${m.name} Slept!`);
    await hurtShown(g, view, hit, kind, false);
    if (fails(() => sleepable(g, hit))) view.say('Failed.');
    else {
      m.status = 'S';
      misfortune(g, 'a:slept', (t) => view.say(t));
    }
  } else {
    const what: Partial<Record<number, string>> = { 0x45: 'Electrified!', 0x46: 'Fiery Hit!', 0x4c: 'Lava Hit!', 0x4e: 'Magical Hit!' };
    view.say(`${m.name} ${what[kind] ?? 'Hit!'}`);
    await blow(g, view, hit, i, kind);
  }
  view.panel();
}

/**
 * Ranged: Ultima V: the member foe `i` shoots at - the nearest within its reach (ranged.ts foeReach) with a clear line
 * to them - or -1.
 */
export function shotAt(g: U4Game, i: number): number {
  const b = g.battle!;
  const f = b.foes[i]!;
  const reach = foeReach(f.base);
  let best = -1;
  let bestD = Infinity;
  for (let j = g.s.size - 1; j >= 0; j--) {
    const at = b.party[j];
    if (!at || g.s.members[j].status === 'D') continue;
    const d = distance(f.x, f.y, at.x, at.y);
    if (d <= reach && d < bestD && clearLine(b, f.x, f.y, at.x, at.y)) [best, bestD] = [j, d];
  }
  return best;
}

/** Ranged: Ultima V: the member beside foe `i` on any of its eight sides, the nearest by steps first, or -1. */
function besideAny(g: U4Game, i: number): number {
  const b = g.battle!;
  const f = b.foes[i]!;
  for (let j = g.s.size - 1; j >= 0; j--) {
    const at = b.party[j];
    if (at && g.s.members[j].status !== 'D' && distance(f.x, f.y, at.x, at.y) <= 1 && (at.x === f.x || at.y === f.y)) return j;
  }
  for (let j = g.s.size - 1; j >= 0; j--) {
    const at = b.party[j];
    if (at && g.s.members[j].status !== 'D' && distance(f.x, f.y, at.x, at.y) <= 1) return j;
  }
  return -1;
}

/**
 * Ranged: Ultima V: foe `i`'s shot of `kind` at member `j` (Ultima V's COMBAT_014e and missileAt): in Story turned by
 * the member's armour (C_9BE5's roll), it lands on a square beside (ranged.ts scatter); flown there, up to ground that
 * stops it - a member there struck as aimed at (shotLands), another foe struck by the shooter's blow (a sleep shot puts
 * it to sleep), no one: lava where it fell.
 */
async function shotAtMember(g: U4Game, view: CombatView, i: number, kind: number, j: number): Promise<void> {
  const b = g.battle!;
  const f = b.foes[i]!;
  const at = b.party[j]!;
  soundAfter(g, 'foeFire'); // do_foe_range_attack's sound(3)
  // The armour's roll on a shot: Story's alone (the owner's, 2026-12-02: the balance run's); in Modern and Classic a
  // shot that reaches a member lands, as 1985's do.
  const turned = g.options.rules === 'story' && armourTurns(g.data.exe.armourValues[g.s.members[j].armour], g.random(0, 255));
  const [tx, ty] = turned ? scatter(b, at.x, at.y, f.x, f.y, () => g.random(0, 255)) : [at.x, at.y];
  const flown = flightSquares(b, f.x, f.y, tx, ty);
  await fly(g, view, flown, kind, evilShot(g, i, kind));
  const [x, y] = flown.at(-1) ?? [f.x, f.y];
  const member = memberAt(b, x, y);
  if (member >= 0) return shotLands(g, view, i, kind, member);
  const other = foeAt(b, x, y);
  if (other >= 0 && other !== i) {
    if (kind === 0x47) b.foes[other]!.asleep = true;
    else
      strikeFoe(
        g,
        view,
        other,
        -1,
        foeBlow(g.data.exe.monsterHp[creatureIndex(f.base)], () => g.random(0, 255)),
      );
    view.show?.clear();
    return;
  }
  if (kind === 0x4c && flown.length) b.field[y * 11 + x] = 0x4c; // lava where it fell
  view.show?.clear();
}

/**
 * C_9C56: foe `i` off the field - "Flees!"; compassion and justice up one for a creature not evil (Classic's, and the
 * new model's, the words tinted for it); a room's marked fled.
 */
function flees(g: U4Game, view: CombatView, i: number): void {
  const b = g.battle!;
  const f = b.foes[i]!;
  const since = logMark(g);
  const before = movesMark(g);
  view.say(`${creatureName(g.data.exe, f.base)} Flees!`);
  soundAfter(g, 'flees');
  if (notEvil(f.base)) {
    deed(g, 'foeFlees', (t) => view.say(t));
    count(g, 'foeFlees'); // the new model pays nothing for it (the owner's, 2026-12-04): counted
  }
  tintSince(g, since, movedSince(g, before));
  if (b.room) b.room.fled = true; // a room a foe fled pays no valor (decision 6)
  b.foes[i] = null;
}

/** CheckJinx: under Jinx, a foe stepping onto another strikes it for 0-63 (0x4F on it) - and that is its turn. */
async function jinxed(g: U4Game, view: CombatView, x: number, y: number): Promise<boolean> {
  const b = g.battle!;
  if (!auraIs(g, 'J')) return false;
  const other = foeAt(b, x, y);
  if (other < 0) return false;
  await strikeShown(g, view, other, -1, g.random(0, 255) & 0x3f, HIT_TILE, false);
  return true;
}

/** C_9CBC: foe `i`'s turn against member `m`, `dist` squares off. */
async function foeTurn(g: U4Game, view: CombatView, i: number, m: number, dist: number): Promise<void> {
  const b = g.battle!;
  const f = b.foes[i]!;
  const at = b.party[m]!;
  let dx = sign(at.x - f.x);
  let dy = sign(at.y - f.y);
  const rand = (): number => g.random(0, 255);
  let shoots = true;
  if (f.base === MIMIC) {
    f.tile = dist >= 5 ? CHEST : MIMIC;
    shoots = dist < 5;
  }
  const u5 = rangedU5(g);
  if (u5) {
    // Ranged: Ultima V: a shot only at a member in its reach, past nothing that blocks; melee on all eight sides.
    const target = shotAt(g, i);
    if (shoots && target >= 0 && (rand() & 3) === 0) {
      const kind = missileOf(f.base, rand);
      if (kind && (kind !== 0x4e || !auraIs(g, 'N'))) return shotAtMember(g, view, i, kind, target);
    }
  } else if (shoots && (rand() & 3) === 0) {
    const kind = missileOf(f.base, rand);
    if (kind && (kind !== 0x4e || !auraIs(g, 'N'))) return missile(g, view, i, kind, dx, dy);
  }
  const beside = u5 ? besideAny(g, i) : dist < 2 ? m : -1;
  if ((rand() & 3) === 0 && (f.base === BALRON || f.base === REAPER) && !auraIs(g, 'N')) {
    soundAfter(g, 'foeSleep'); // no_range_attack's flash and sound(9, 0x80)
    let slept = false;
    for (let j = g.s.size - 1; j >= 0; j--)
      if (b.party[j] && sleepable(g, j) && rand() & 1) {
        g.s.members[j].status = 'S';
        struck(g);
        slept = true;
      }
    if (slept) misfortune(g, 'a:slept', (t) => view.say(t));
    view.panel();
    return;
  }
  if (f.hp < FLEEING) [dx, dy] = [-dx, -dy];
  else if (beside >= 0) {
    m = beside;
    const classic = g.options.rules === 'classic';
    if (f.base === GREMLIN && classic) steal(g, view);
    if (f.base === ROGUE && (rand() & 3) === 0) {
      soundAfter(g, 'stolen');
      const had = g.s.gold;
      g.s.gold = Math.max(g.s.gold - (rand() & 0x3f), 0);
      if (g.s.gold < had) robbed(g, view);
    }
    if ((await melee(g, view, i, m)) && f.base === GREMLIN && !classic) steal(g, view);
    return;
  }
  if (f.base === MIMIC || f.base === REAPER) return;
  let to: [number, number] | null = null;
  for (let tries = 2; tries > 0 && !to; tries--) {
    const steps: [number, number][] = [];
    if (rand() & 1 && dx) steps.push([f.x + dx, f.y]);
    if (dy) steps.push([f.x, f.y + dy]);
    if (dx) steps.push([f.x + dx, f.y]);
    for (const [x, y] of steps) {
      if (await jinxed(g, view, x, y)) return;
      if (foeStep(g, i, x, y)) {
        to = [x, y];
        break;
      }
    }
    dx = sign((rand() << 24) >> 24);
    dy = sign((rand() << 24) >> 24);
  }
  if (to) {
    [f.prevX, f.prevY, f.x, f.y] = [f.x, f.y, to[0], to[1]];
    if (to[0] < 0 || to[1] < 0 || to[0] > 10 || to[1] > 10) flees(g, view, i);
    return;
  }
  if (beside >= 0) await melee(g, view, i, beside);
}

/** C_9F7B's square: fire and lava burn a foe 0-127 (not the lava lizard, nor the great ones from 0xF0); poison too; sleep takes one weaker than a roll (the Apple II), never the undead. */
export function fieldOnFoe(g: U4Game, view: CombatView, i: number): void {
  const b = g.battle!;
  const f = b.foes[i];
  if (!f) return;
  const t = b.field[f.y * 11 + f.x];
  const burns = (t === 0x46 || t === 0x4c) && f.base !== LAVA_LIZARD && f.base < 0xf0;
  if (burns || t === 0x44) strikeFoe(g, view, i, -1, g.random(0, 255) & 0x7f);
  else if (t === 0x47 && !UNDEAD.has(f.base) && g.random(0, 255) >= f.hp) f.asleep = true;
}

/** The nearest member on the field and alive, by steps: [member, distance], or null. */
function nearest(g: U4Game, b: Battle, x: number, y: number): [number, number] | null {
  let best: [number, number] | null = null;
  for (let j = g.s.size - 1; j >= 0; j--) {
    const at = b.party[j];
    if (!at || g.s.members[j].status === 'D') continue;
    const d = Math.abs(at.x - x) + Math.abs(at.y - y);
    if (!best || d < best[1]) best = [j, d];
  }
  return best;
}

/** C_9F7B: the foes, the sixteenth first; then the members' magic back, and the spells counted down. */
export async function foesTurn(g: U4Game, view: CombatView): Promise<void> {
  const b = g.battle!;
  const rand = (): number => g.random(0, 255);
  // Each foe's step seen before the next's (with the screen's show): their sounds alone paced them, and none with the
  // effects off.
  const beat = stepBeat(b.foes.filter((f) => f !== null).length);
  for (let i = 15; i >= 0; i--) {
    const f = b.foes[i];
    if (!f) continue;
    const [fromX, fromY] = [f.x, f.y];
    if (!f.asleep || (rand() & 7) === 0) {
      f.asleep = false;
      if (f.base === ZORN) setAura(g, 'N', 2);
      if (f.base === WISP && (rand() & 7) === 0) {
        let x: number, y: number;
        do [x, y] = [rand() % 11, rand() % 11];
        while (!foeStep(g, i, x, y));
        [f.prevX, f.prevY, f.x, f.y] = [f.x, f.y, x, y];
      } else {
        const near = nearest(g, b, f.x, f.y);
        if (near) await foeTurn(g, view, i, near[0], near[1]);
      }
    }
    // Burnt to death where it stands (C_9F7B's fields): it falls (fightShow.ts), as one a blow kills.
    const burning = b.foes[i];
    fieldOnFoe(g, view, i);
    if (burning && !b.foes[i]) await fall(g, view, burning.x, burning.y, false);
    view.draw();
    const stepped = burning !== null && (burning.x !== fromX || burning.y !== fromY);
    // The foe's sounds, each after the last (sounding.ts) - and its step, a beat at the least.
    await Promise.all([g.sounding, view.show && stepped ? g.p.sleep(beat) : undefined]);
    if (b.party.every((p) => p === null)) break;
    // The keys pressed meanwhile, where auto combat plays every turn: heard after each foe's (autocombat.ts heedKeys),
    // while the fight goes on.
    if (!ended(b)) await heedKeys(g, view);
  }
  recoverMagic(g);
  auraTurn(g);
  await Promise.resolve();
}

/** MP_recover: a point of magic back for each member alive, up to what their class and intelligence hold. */
function recoverMagic(g: U4Game): void {
  for (let i = 0; i < g.s.size; i++) {
    const m = g.s.members[i];
    if (m.status !== 'D') m.mp = Math.min(m.mp + 1, manaCap(m.cls, m.int));
  }
}
