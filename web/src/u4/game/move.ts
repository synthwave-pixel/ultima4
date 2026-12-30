/**
 * move.ts
 *
 * Going about Britannia (U4_MAP.C, U4_EXPLO.C, U4_MAIN.C C_1C53): on foot or horseback a step to a square one may
 * stand on (C_2999), slowed in swamp, forest and the like (C_29EF), the Lord's castle's middle entered only from the
 * south; a horse at a gallop (Yell) takes two; a ship turns before it sails, on water alone and slowed against the
 * wind (C_2A38, C_2A5A); a balloon drifts with the wind. A moongate open where the party steps takes it to Felucca's
 * gate (C_2A91). Board and X-it take and leave a horse, a ship or the balloon. The world wraps at 256 squares.
 *
 * And a turn's end (C_1C53): the hull mended a little, the sleeping waking, the poisoned hurt, a hundredth of food
 * eaten by each, the mana coming back, the moves counted. The creatures' own turns come with their plan.
 */

import { poisonKills, starvation, type Rules } from '../../game/settings.ts';
import type { Npcs } from '../data/maps.ts';
import type { EffectName } from '../audio/soundMap.ts';
import { POISON_FROM, type Party } from '../state/party.ts';
import { GATE_OPEN } from './moons.ts';
import type { Around } from './view.ts';
import { townCraftSlot, vehicleSlot } from './slots.ts';

/** The party's own figures (Party.transport): on foot, the ship facing west/north/east/south, the horse, the balloon. */
export const ON_FOOT = 0x1f;
export const SHIP_W = 0x10;
export const SHIP_S = 0x13;
/** A ship, any facing (the one range of its four figures). */
export const isShip = (t: number): boolean => t >= SHIP_W && t <= SHIP_S;
export const HORSE_W = 0x14;
export const HORSE_E = 0x15;
export const BALLOON = 0x18;
/** Lord British's castle's middle (C_2B19): entered from the south only, and never left north - but where MoveWorld.ordinaryCastle. */
const CASTLE_MIDDLE = 0x0e;

/** C_2999's list (D_0904): the squares a party on foot or horse may step onto. */
const WALKABLE = new Set([
  0x03, 0x04, 0x05, 0x06, 0x07, 0x09, 0x0a, 0x0b, 0x0c, 0x10, 0x11, 0x12, 0x13, 0x14, 0x15, 0x16, 0x17, 0x18, 0x19, 0x1a, 0x1b, 0x1c, 0x1d,
  0x1e, 0x3c, 0x3e, 0x3f, 0x43, 0x44, 0x46, 0x47, 0x49, 0x4a, 0x4c, 0x8e, 0x8f,
]);

export type Dir = 'W' | 'N' | 'E' | 'S';
/** The game's direction numbers (U4.H DIR_W...): the wind's, the ship's facing less 0x10. */
const DIR_NUM: Record<Dir, number> = { W: 0, N: 1, E: 2, S: 3 };
const DIR_NAME: Record<Dir, string> = { W: 'West', N: 'North', E: 'East', S: 'South' };
const STEP: Record<Dir, [number, number]> = { W: [-1, 0], N: [0, -1], E: [1, 0], S: [0, 1] };
export const DIRS: readonly Dir[] = ['W', 'N', 'E', 'S'];
export const WIND_NAMES = ['West', 'North', 'East', 'South'];

/** What a move asks of the game around it. */
export interface MoveWorld {
  /** A craft left in a place's slot `slot` (the place keeps it: town.ts TownState.left), or taken from one. */
  leftCraft?(slot: number): void;
  tookCraft?(slot: number): void;
  /** The keys typed ahead let go (at "Blocked!", Ultima V's town.ts): a run held into a wall waits for a fresh press. */
  flushKeys?(): void;
  p: Party;
  npcs: Npcs;
  /** The squares around the party now, the creatures and the gate on them (view.ts around). */
  around(): Around;
  /** The wind's direction (0-3, WindDir). */
  wind: number;
  /** A horse at a gallop (D_95C6). */
  gallop: boolean;
  /** Where the ship was left (ship_x, ship_y): boarding another, its hull is new. */
  shipX: number;
  shipY: number;
  /** The gates, by Felucca's phase (AVATAR.EXE's). */
  gates: readonly [number, number][];
  /** 0 to `mask`, by chance: u_rand_a() & mask (U4_RND1). */
  rand(mask: number): number;
  say(text: string): void;
  /** The clock's call between a gallop's two steps (t_callback): the moons, the view. */
  tick(): void;
  /** In a castle, town or village (32 squares each way, not wrapping): a step past its edge leaves it. */
  inTown?: boolean;
  /**
   * Lord British's castle's gate an ordinary square, walked onto and off any way as a towne's (Story and Modern: the
   * owner's, 2026-12-02); Classic keeps 1985's (C_2B19: in from the south only, never off it north).
   */
  ordinaryCastle?: boolean;
  /**
   * Enhanced's name for the figure standing `d` of the party that a step or a sail was blocked by - a beast, a
   * creature not evil, a ship at anchor ("a rat", look.ts figureWords) - or undefined where none stands (play.ts).
   */
  figure?(d: Dir): string | undefined;
  /** The silver horn sounding (use.ts: spell_sta 1): the Isle of Deeds' daemons kept away (C_27D9). */
  hornSounding?: boolean;
  /** The gate of Felucca's phase `phase` travelled (play.ts: the new model's first, karma/engine.ts). */
  gated?(phase: number): void;
  /**
   * An open gate the step about to be said goes into (play.ts: its line one of its own, never folded with a step said
   * again, so a karma's tint on it stays its own).
   */
  gateAhead?(): void;
  /** An effect the move sounds (audio/soundMap.ts), played once it is made (play.ts, sounding.ts moveSounds). */
  effect?(name: EffectName): void;
  /**
   * Enhanced's words, which fold whole with a count in the fifteen-column log (ui/text.ts): a sail says its way alone, as
   * a step does and as Ultima V's ship does, and the wind's or the ground's hold "Slowed!". Retro keeps 1985's ("Sail
   * South!", "Slow progress!"), which a count cuts to their first word.
   */
  foldWords?: boolean;
  /**
   * A press's slow about to be said, its way already said (play.ts: the way's line a turn of its own in the log, so the
   * slows said again as the step goes on by itself fold with a count: "Slowed! (x2)", ui/text.ts).
   */
  slowing?(): void;
}

/** The hold of the wind or the ground (C_2A5A, C_2B19's slowed), in either interface's words (MoveWorld.foldWords). */
const slow = (w: MoveWorld): string => (w.foldWords ? 'Slowed!' : 'Slow progress!');

/**
 * What came of a move: 'shrine' where both moons were full at the gate (the Shrine of Spirituality, plan to come);
 * 'left' where a step took the party past a place's edge (C_2B19 and its fellows: C_2747 to follow); 'slowed' where the
 * ground or the wind held the party where it stood, the turn spent (play.ts makes the step again by itself).
 */
export type Moved = 'moved' | 'stayed' | 'shrine' | 'left' | 'slowed';

/** C_2999: whether a party on foot or horse, or a townsman, may stand on `t`. */
export const walkable = (t: number): boolean => WALKABLE.has(t);

/** C_29EF: whether the ground slows whoever steps on it this time (the party, or a townsman: C_4E94). */
export function slowGround(t: number, rand: (mask: number) => number): boolean {
  if (t === 0x03) return rand(7) === 0;
  if (t === 0x05 || t === 0x06) return rand(3) === 0;
  if (t === 0x07 || t === 0x46) return rand(1) !== 0;
  return false;
}

const slowed = (w: MoveWorld, t: number): boolean => slowGround(t, (m) => w.rand(m));

/** C_2A38: water a ship may sail onto. */
const sailable = (t: number): boolean => t < 0x02 || (t >= 0x8c && t < 0x90);

/** C_2A5A: whether the wind lets the ship on this time (`d`, the way it sails). */
function windAllows(w: MoveWorld, d: number): boolean {
  return windLets(w.wind, w.p.moves, d);
}

/** C_2A5A by its parts: the wind `wind` lets a ship on `d` this move - into it one move in four, before it three. */
export function windLets(wind: number, moves: number, d: number): boolean {
  if (wind === d) return (moves & 3) === 0;
  if (wind === ((d + 2) & 3)) return (moves & 3) !== 0;
  return true;
}

/** sound(0): a step's click, a horse's on horseback. */
const click = (w: MoveWorld): EffectName => (w.p.transport === HORSE_W || w.p.transport === HORSE_E ? 'hoofstep' : 'footstep');

/**
 * What bars the way, said as "Blocked by ..." in Enhanced (the port's words, the owner's, 2026-12-01; "Blocked by
 * mountains!", the owner's, 2026-12-06): the terrain and the fittings a party walks into (artMap.ts's names). A figure
 * in the way is named by the caller (MoveWorld.figure) - walking into someone talks or attacks (play.ts command), so
 * a figure is named only where it does neither - and anything else is left unsaid.
 */
const IN_THE_WAY: Record<number, string> = {
  0x00: 'deep water',
  0x01: 'water',
  0x02: 'shallows',
  0x08: 'mountains',
  0x0d: 'a castle wall',
  0x0f: 'a castle wall',
  0x30: 'a pillar',
  0x37: 'boulders',
  // A sleeper drawn in a bed, no townsman (Britain's healer's, Jhelom's, Yew's): what the port's Look would say.
  0x38: 'someone asleep',
  0x39: 'a wall',
  0x3a: 'a locked door',
  0x3b: 'a door',
  0x3d: 'an ankh',
  0x45: 'an energy field',
  0x4b: 'a campfire',
  0x7a: 'a counter',
  0x7b: 'a counter',
  0x7c: 'a counter',
  0x7d: 'a counter',
  0x7f: 'a wall',
};
for (let t = 0x60; t <= 0x79; t++) IN_THE_WAY[t] = 'a sign';
// The Lycaeum's dark corner (Look's "darkness"), and the phantoms drawn into Minoc's map (the owner's, 2026-12-07).
IN_THE_WAY[0x7e] = 'darkness';
IN_THE_WAY[0xbc] = IN_THE_WAY[0xbd] = 'a phantom';

/**
 * "Blocked!", in Enhanced "Blocked by" what is in the way where the port can name it - the `figure` there, else the
 * square (IN_THE_WAY) - the log wrapping it by its words; Retro's 1985's alone.
 */
export function blockedWords(tile: number, enhanced: boolean, figure?: string): string {
  const what = enhanced ? (figure ?? IN_THE_WAY[tile]) : undefined;
  return what ? `Blocked by ${what}!` : 'Blocked!';
}

/**
 * w_Blocked (C_29C3): said - with what is there (`tile`, blockedWords; the figure `d` of the party, MoveWorld.figure)
 * - and sound(1). A ship's: what it cannot sail into is shallows, or else land (the owner's, 2026-12-06).
 */
function blocked(w: MoveWorld, tile = -1, d?: Dir, ship = false): void {
  const figure = d ? w.figure?.(d) : undefined;
  w.say(blockedWords(tile, !!w.foldWords, figure ?? (ship ? (tile === 0x02 ? 'shallows' : 'land') : undefined)));
  w.effect?.('blocked');
  w.flushKeys?.();
}

function go(w: MoveWorld, d: Dir): void {
  const [dx, dy] = STEP[d];
  w.p.x = (w.p.x + dx) & 0xff;
  w.p.y = (w.p.y + dy) & 0xff;
}

/** C_2A91: an open gate stepped into. */
function moongate(w: MoveWorld, t: number): Moved | null {
  if (t !== GATE_OPEN) return null;
  if (w.p.trammel === 4 && w.p.felucca === 4) return 'shrine';
  [w.p.x, w.p.y] = w.gates[w.p.felucca];
  w.gated?.(w.p.felucca);
  w.effect?.('moongate');
  return 'moved';
}

/** A party camped on an open gate, through it once the wait is over (camp.ts): as a step into it. */
export const throughGate = (w: MoveWorld): Moved | null => moongate(w, GATE_OPEN);

/** The press's slow said: its way's line a turn of its own first, but for a step made again (MoveWorld.slowing). */
function slowedSay(w: MoveWorld, again: boolean): void {
  if (!again) w.slowing?.();
  w.say(slow(w));
}

/** C_2B19 and its fellows: a step on foot or horse (`again`: made again by itself, after a slow). */
function step(w: MoveWorld, d: Dir, again: boolean): Moved {
  const a = w.around();
  const t = d === 'N' ? a.north : d === 'S' ? a.south : d === 'E' ? a.east : a.west;
  // C_2B19: the castle's middle entered from the south only and never left north; an ordinary square where the rules
  // make it one (MoveWorld.ordinaryCastle), as any towne's.
  const gateNorth = d === 'N' && a.here === CASTLE_MIDDLE && !w.ordinaryCastle;
  const walkable = WALKABLE.has(t) || (t === CASTLE_MIDDLE && (d === 'N' || !!w.ordinaryCastle));
  if (gateNorth || !walkable) {
    blocked(w, gateNorth ? -1 : t, d);
    return 'stayed';
  }
  if (slowed(w, t)) {
    slowedSay(w, again);
    return 'slowed';
  }
  w.effect?.(click(w));
  go(w, d);
  if (w.inTown) return w.p.x > 0x1f || w.p.y > 0x1f ? 'left' : 'moved';
  // C_2941: the pirates' ships, sailing east past the Isle of the Abyss's way.
  if (d === 'E' && w.p.x === 0xdd && w.p.y === 0xe0) pirates(w.npcs);
  return moongate(w, t) ?? 'moved';
}

/**
 * A direction pressed (CMDDIR_Up and its fellows). The turn passes whatever came of it. `again`: the step or sail a slow
 * held made again by itself (play.ts, every mode: the owner's, 2026-11-30) - its chance taken afresh, as a press would,
 * but its way and the command's click unsaid, so the log shows the way once and the slows folded below it.
 */
export function move(w: MoveWorld, d: Dir, again = false): Moved {
  const p = w.p;
  const n = DIR_NUM[d];
  if (p.transport === BALLOON) {
    w.say('Drift Only!');
    return 'stayed';
  }
  if (isShip(p.transport)) {
    if (p.transport !== SHIP_W + n) {
      p.transport = SHIP_W + n;
      w.say(`Turn ${DIR_NAME[d]}!`);
      return 'stayed';
    }
    if (!again) w.say(w.foldWords ? DIR_NAME[d] : `Sail ${DIR_NAME[d]}!`);
    const a = w.around();
    const t = d === 'N' ? a.north : d === 'S' ? a.south : d === 'E' ? a.east : a.west;
    if (!sailable(t)) blocked(w, t, d, true);
    else if (!windAllows(w, n)) {
      slowedSay(w, again);
      return 'slowed';
    } else {
      go(w, d);
      if (d === 'E' && p.x === 0xdd && p.y === 0xe0) pirates(w.npcs);
      return 'moved';
    }
    return 'stayed';
  }
  // A horse faces the way it last went east or west.
  if (d === 'W' && p.transport === HORSE_E) p.transport = HORSE_W;
  if (d === 'E' && p.transport === HORSE_W) p.transport = HORSE_E;
  if (!again) w.effect?.(click(w)); // the command's click (U4_MAP.C:372), the step's to come
  const a = w.around();
  if ((d === 'N' ? a.north : d === 'S' ? a.south : d === 'E' ? a.east : a.west) === GATE_OPEN) w.gateAhead?.();
  if (!again) w.say(DIR_NAME[d]);
  const [x, y] = [p.x, p.y];
  let moved = step(w, d, again);
  if ((moved === 'moved' || moved === 'slowed') && w.gallop) {
    w.tick();
    w.effect?.(click(w));
    moved = step(w, d, true);
  }
  // A gallop slowed on one of its two steps but through on the other has moved.
  if (moved === 'slowed' && (p.x !== x || p.y !== y)) moved = 'moved';
  // C_2C8A: the daemons on the Isle of Deeds' way south, but where the horn is sounding (C_27D9).
  if (d === 'S' && !w.inTown && !w.hornSounding && p.x >= 0xe5 && p.x < 0xea && p.y >= 0xd4 && p.y < 0xd9) daemons(w.npcs, p.y);
  return moved;
}

/** C_280A: eight pirate ships about the party (D_08EC, D_08F4, D_08FC). */
function pirates(n: Npcs): void {
  const xs = [0xe0, 0xe0, 0xe2, 0xe3, 0xe4, 0xe5, 0xe5, 0xe4];
  const ys = [0xdc, 0xe4, 0xdc, 0xe4, 0xe3, 0xe1, 0xdf, 0xde];
  const faces = [0x82, 0x82, 0x82, 0x82, 0x83, 0x83, 0x81, 0x81];
  for (let i = 7; i >= 0; i--) {
    n.x[i] = xs[i];
    n.y[i] = ys[i];
    n.baseTile[i] = 0x80;
    n.tile[i] = faces[i];
  }
}

/** C_27D9: eight daemons, on the square below the party's row. */
function daemons(n: Npcs, y: number): void {
  for (let i = 7; i >= 0; i--) {
    n.baseTile[i] = n.tile[i] = 0xf0;
    n.x[i] = 0xe7;
    n.y[i] = (y + 1) & 0xff;
  }
}

/**
 * The lowest slot a craft is left in or taken from: Britannia's vehicles' 8-31 (0-7 are its creatures), a town's 0-31.
 * C_4164 searched 31 down to 8 in a town too, so with 8-31 full (Minoc's, Jhelom's and eight more places' people) a
 * horse left there took a townsman's slot - he was gone (both versions' bug, the Apple's remaster's "dismounting horse
 * in certain townes"): a town's free slots are all its 32, every mode.
 */
const lowest = (w: MoveWorld): number => (w.inTown ? 0 : 8);

/**
 * C_4164: the horse, ship or balloon left where the party stands: in Britannia among its 24 vehicles (slots.ts
 * vehicleSlot), in a town in the first free of its 32 - all full, one of 16-31 at random, never over another craft.
 */
function leave(w: MoveWorld): void {
  const n = w.npcs;
  let i = w.inTown ? 31 : vehicleSlot(n, w.p.x, w.p.y);
  if (w.inTown) while (i >= 0 && n.baseTile[i] !== 0) i--;
  if (i < 0) i = townCraftSlot(n, w.rand(15) | 0x10);
  n.tile[i] = n.baseTile[i] = w.p.transport;
  if (w.inTown) w.leftCraft?.(i);
  n.x[i] = w.p.x;
  n.y[i] = w.p.y;
  n.movement[i] = n.talk[i] = 0;
  w.p.transport = ON_FOOT;
}

/** CMD_X_it: off the horse, ship or (landed) balloon. False where there is nothing to leave ("X-it What?"). */
export function xit(w: MoveWorld): boolean {
  const p = w.p;
  if (p.transport < HORSE_W) {
    w.shipX = p.x;
    w.shipY = p.y;
  } else if (p.transport < 0x16) w.gallop = false;
  else if (p.transport !== BALLOON || p.flying !== 0) {
    w.say('X-it What?');
    return false;
  }
  leave(w);
  w.say('X-it');
  return true;
}

/**
 * C_4206: the thing boarded taken off the map (among the vehicles' 24, a town's 32: at the party's square, of its kind);
 * its slot, or -1 where none was there.
 */
function take(w: MoveWorld, kind: number, here: number): number {
  const n = w.npcs;
  let i = 31;
  while (i >= lowest(w) && !(n.x[i] === w.p.x && n.y[i] === w.p.y && kind === (n.baseTile[i] & ~3))) i--;
  if (i >= lowest(w)) {
    n.tile[i] = n.baseTile[i] = 0;
    if (w.inTown) w.tookCraft?.(i);
  }
  w.p.transport = here;
  return i >= lowest(w) ? i : -1;
}

/**
 * CMD_Board: a horse, the balloon or a ship where the party stands on foot - the one drawn there (1985's), or `want`,
 * the craft chosen from A's menu where two share the square (a horse left on a ship's, the balloon's). A ship boarded,
 * its slot (-1 none found: combat.ts shipBoarded); else null.
 */
export function board(w: MoveWorld, want?: number): number | null {
  const p = w.p;
  const here = want ?? w.around().here;
  if (p.transport !== ON_FOOT) {
    w.say("Board: Can't!");
    return null;
  }
  if (here === HORSE_W || here === HORSE_E) {
    take(w, HORSE_W, here);
    w.say('Mount Horse!');
    w.effect?.('mountHorse');
  } else if (here === BALLOON) {
    take(w, BALLOON, here);
    w.say('Board Balloon!');
    p.flying = 0;
  } else if (isShip(here)) {
    const slot = take(w, SHIP_W, here);
    w.say('Board Frigate!');
    if (w.shipX !== p.x || w.shipY !== p.y) p.hull = 50;
    return slot;
  } else w.say('Board What?');
  return null;
}

/** CMD_Yell: on horseback, a gallop begun or ended. */
export function yell(w: MoveWorld): void {
  if (w.p.transport === HORSE_W || w.p.transport === HORSE_E) {
    w.gallop = !w.gallop;
    w.say(w.gallop ? 'Yell Giddyup!' : 'Yell Whoa!');
  } else w.say('Yell What?');
}

/** C_35C7: the wind may turn a quarter, one time in 64 (U4_RND1(0xfc): the random byte's top six bits all clear). */
export function windTurn(wind: number, rand: (mask: number) => number): number {
  return rand(0xfc) === 0 ? (rand(2) + wind - 1) & 3 : wind;
}

/** C_3C08: a balloon in the air goes with the wind, and the moves are counted. */
export function drift(w: MoveWorld): void {
  w.p.moves = (w.p.moves + 1) >>> 0;
  go(w, (['E', 'S', 'W', 'N'] as const)[w.wind]);
}

const isAlive = (status: string): boolean => status === 'G' || status === 'P' || status === 'S';

/** MP_recover's cap by class: mages twice their intelligence, druids half again, and so on, 99 at most. */
export function manaCap(cls: number, int: number): number {
  const c = cls === 0 ? int * 2 : cls === 1 || cls === 5 || cls === 6 ? int : cls === 3 ? int + (int >> 1) : cls === 4 ? int >> 1 : 0;
  return Math.min(c, 99);
}

/**
 * C_1C53, less the creatures' turns: true where the party starved this turn ("Starving!!!"). Poison and hunger by the
 * rules (the owner's, as Ultima V's settings.ts poisonKills and starvation): Classic's kill as 1985's; Story's and
 * Modern's poison stops at 1 hit point, Modern's hunger at half the member's hit points, Story's never hurts.
 */
export function endTurn(
  p: Party,
  rand: (mask: number) => number,
  rules: Rules = 'classic',
  mends = true,
): { starving: boolean; starved: boolean; hurt: number[] } {
  // The hull mended now and then (C_1C53); a dungeon's turn (C_87E2) mends none: `mends` false.
  if (mends && p.hull < 50 && rand(3) === 0) p.hull++;
  const hurt: number[] = [];
  const o = { rules };
  const hit = (i: number, n: number, floor = 0): void => {
    const m = p.members[i];
    if (floor > 0) {
      n = Math.min(n, Math.max(0, m.hp - floor));
      if (n === 0) return;
    }
    if (m.hp >= n) m.hp -= n;
    else {
      m.hp = 0;
      m.status = 'D';
    }
    hurt.push(i);
  };
  for (let i = 0; i < p.size; i++) {
    const m = p.members[i];
    // Where the poison came from forgotten once cured (ground.ts): poison caught after is the rules' again.
    if (m.status !== 'P') m.spare &= ~(POISON_FROM.swamp | POISON_FROM.field);
    // Swamp's never kills, a poison field's kills under any rules (the owner's, 2026-12-14); the rest by the rules.
    const fatal = m.spare & POISON_FROM.swamp ? false : m.spare & POISON_FROM.field ? true : poisonKills(o);
    if (m.status === 'S' && rand(7) === 0) m.status = 'G';
    else if (m.status === 'P') hit(i, 2, fatal ? 0 : 1);
  }
  p.food -= p.size;
  const starving = p.food < 0;
  // `starved`: hunger hurt someone this turn - "Starving!!!" said only then (the owner's, 2026-11-27): never in Story,
  // where it is harmless; in Modern not once all are at its floor, half.
  const before = hurt.length;
  if (starving) {
    p.food = 0;
    const hunger = starvation(o);
    if (hunger !== 'harmless')
      for (let i = 0; i < p.size; i++) if (isAlive(p.members[i].status)) hit(i, 2, hunger === 'damage' ? p.members[i].maxHp >> 1 : 0);
  }
  const starved = hurt.length > before;
  for (let i = p.size - 1; i >= 0; i--) {
    const m = p.members[i];
    if (!isAlive(m.status)) continue;
    m.mp = Math.min(m.mp + 1, manaCap(m.cls, m.int));
  }
  p.moves = (p.moves + 1) >>> 0;
  return { starving, starved, hurt };
}

/** C_10FD: someone in the party awake to act (else "Zzzzz"). */
export function awake(p: Party): boolean {
  return p.members.slice(0, p.size).some((m) => m.status === 'G' || m.status === 'P');
}
