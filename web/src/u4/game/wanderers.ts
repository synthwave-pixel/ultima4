/**
 * wanderers.ts
 *
 * Britannia's creatures (U4_NPC.C, U4_COMBB.C, U4_MAP.C, U4_GET.C): spawned one turn in 16 in the 32x32 squares the
 * game holds about the party (C_5851, C_26B6's window), each turn coming at the party - or wandering, the whirlpool,
 * the twister and the creatures not evil three times in four - and attacking from beside it (C_5712); pirates sailing
 * at it and firing broadsides (C_5443 ... C_568F); the serpents' and dragons' fire (C_5569); the whirlpool and the
 * twister on the party (C_7918); the party's cannon (CMD_Fire); and the pirate fleet and Verity's daemons where the
 * party comes (C_280A, C_27D9).
 *
 * The owner's rules: a creature's step turned back to where it came from one time in two, and three tries to step
 * (between the PC's and the Apple II's); the blows on the whole party the Apple II's (damage_party: the ship's hull
 * 10, and each member half the time 0-24); the cannon the PC's.
 */

import { auraIs } from './aura.ts';
import { creatureName } from '../data/avatarExe.ts';
import { worldTile } from '../data/maps.ts';
import { notEvil, partyBlow } from './blows.ts';
import type { Ending } from './combat.ts';
import { partyDead, raised } from './death.ts';
import type { U4Game } from './game.ts';
import { shipHelp } from './shipHelp.ts';
import { isShip, ON_FOOT, SHIP_W, slowGround, windLets, type Dir } from './move.ts';
import { groundFor } from './townsfolk.ts';
import { playEffect } from '../audio/effects.ts';
import { shakeAfter, soundAfter } from './sounding.ts';
import { isCraft } from './slots.ts';
import { atRisk, count, movedSince, movesMark, wrong } from './karma/engine.ts';
import { logMark, tintSince } from './karma/tint.ts';

/** The 32x32 squares the game holds about the party: their corner, in sixteens (D_95A5). */
export interface Window {
  x: number;
  y: number;
}

const PIRATE = 0x80;
const WHIRLPOOL = 0x8c;
const TWISTER = 0x8e;
const CHEST = 0x3c;
const BALLOON = 0x18;
const LORD_BRITISH = 0x5e;
const DAEMON = 0xf0;
/** C_5712's tries to step, the owner's: three, chasing or wandering. */
const TRIES = 3;
const STEP: Record<Dir, [number, number]> = { W: [-1, 0], N: [0, -1], E: [1, 0], S: [0, 1] };

const byte = (n: number): number => n & 0xff;
const signed = (n: number): number => ((n & 0xff) << 24) >> 24;
const rnd = (g: U4Game): number => g.random(0, 255);

/** C_26B6: the window about (x, y) - the party at 8 to 23 of its 32 each way. */
export function windowAt(x: number, y: number): Window {
  const at = (v: number): number => ((v & 15) < 8 ? ((v >> 4) - 1) & 15 : v >> 4);
  return { x: at(x), y: at(y) };
}

/** The window kept about the party as it goes (C_2B19 and its fellows' scrolling), or found afresh after a leap. */
export function follow(w: Window, x: number, y: number): Window {
  const along = (corner: number, v: number): number => {
    const at = byte(v - corner * 16);
    if (at >= 32) return -1;
    if (at < 8) return (corner - 1) & 15;
    if (at >= 24) return (corner + 1) & 15;
    return corner;
  };
  const [nx, ny] = [along(w.x, x), along(w.y, y)];
  return nx < 0 || ny < 0 ? windowAt(x, y) : { x: nx, y: ny };
}

/** C_56D3: whether (x, y) lies in the window. */
export function inWindow(w: Window, x: number, y: number): boolean {
  return byte(x - w.x * 16) < 32 && byte(y - w.y * 16) < 32;
}

/** C_0A58: the slot, last to first, of whatever stands at (x, y), or -1: a chest (slots.ts) before a vehicle or a creature. */
function slotAt(g: U4Game, x: number, y: number): number {
  const n = g.monsters;
  for (let i = n.baseTile.length - 1; i >= 0; i--) if (n.baseTile[i] && n.x[i] === x && n.y[i] === y) return i;
  return -1;
}

const clear = (g: U4Game, i: number): void => {
  const n = g.monsters;
  [n.tile[i], n.baseTile[i], n.movement[i], n.talk[i]] = [0, 0, 0, 0];
};

/**
 * C_4E94 in Britannia: may the creature in `slot` step to (x, y)? Not onto ground that slows it this time, nor onto
 * another (a chest aside) or the party (but the whirlpool and the twister), nor back where it came from one time in
 * two (not a pirate: the owner's), and only on the ground its kind may (townsfolk.ts groundFor).
 */
export function worldStep(g: U4Game, slot: number, x: number, y: number): boolean {
  const n = g.monsters;
  const what = n.baseTile[slot];
  const t = worldTile(g.world, x, y);
  if (slowGround(t, (m) => rnd(g) & m)) return false;
  if (what !== WHIRLPOOL && what !== TWISTER) {
    for (let i = 31; i >= 0; i--) if (n.baseTile[i] && n.x[i] === x && n.y[i] === y && n.baseTile[i] !== CHEST) return false;
    if (g.s.x === x && g.s.y === y) return false;
  }
  if (what !== PIRATE && x === n.prevX[slot] && y === n.prevY[slot] && (rnd(g) & 1) === 0) return false;
  return groundFor(what, t);
}

function moveTo(g: U4Game, i: number, x: number, y: number): void {
  const n = g.monsters;
  [n.prevX[i], n.prevY[i], n.x[i], n.y[i]] = [n.x[i], n.y[i], byte(x), byte(y)];
}

/** C_5062: creature `i` tries (dx, dy) - across half the time, down, across - and failing, a random way, three tries in all. */
function wander(g: U4Game, w: Window, i: number, dx: number, dy: number): void {
  const n = g.monsters;
  for (let tries = TRIES; tries > 0; tries--) {
    const [x, y] = [n.x[i], n.y[i]];
    if (inWindow(w, x + dx, y + dy)) {
      const ways: [number, number][] = [];
      if (rnd(g) & 1 && dx) ways.push([x + dx, y]);
      if (dy) ways.push([x, y + dy]);
      ways.push([x + dx, y]);
      for (const [nx, ny] of ways)
        if (worldStep(g, i, byte(nx), byte(ny))) {
          moveTo(g, i, nx, ny);
          return;
        }
    }
    [dx, dy] = [Math.sign(signed(rnd(g))), Math.sign(signed(rnd(g)))];
  }
}

/** What a blow to the whole party may do: hurt the hull, sink the ship, kill a member; take the hull as armour. */
export interface Harm {
  hull: boolean;
  sink: boolean;
  kill: boolean;
  /** The hull as the party's armour (Story and Modern aboard ship): each blow scaled by what the hull lets through. */
  armour?: boolean;
  /** False: the view left still (lava and fire in Britannia, the owner's, 2026-12-14); else shaken, as C_1584 shakes it. */
  shake?: boolean;
}

const ALL: Harm = { hull: true, sink: true, kill: true };

/** C_1584's ship check: not in a fight, the party aboard a ship. */
const aboard = (g: U4Game): boolean => !g.battle && isShip(g.s.transport);

/**
 * The owner's rules for each harm to the whole party. Classic is the Apple II's (a twister never the hull: the Apple's
 * twister strikes with the party's transport set to it, so its ship check fails). Story and Modern aboard ship (the
 * owner's, after 12e): every blow - a broadside, a sea creature's fire, the whirlpool, the twister - comes through the
 * hull as through armour and takes 10 of it, never below 1, so the ship never sinks; Modern's broadsides and fire may
 * still kill, nothing else; Story's never kill at sea. Off a ship, Modern and Story: a broadside or fire as 1985 (but
 * the hull); a whirlpool, a twister or a chest's bomb hurts, never kills.
 */
export function harmFor(g: U4Game, source: 'broadside' | 'whirlpool' | 'twister' | 'bomb'): Harm {
  const rules = g.options.rules;
  if (rules !== 'classic' && aboard(g))
    return { hull: true, sink: false, kill: rules === 'modern' && source === 'broadside', armour: true };
  if (source === 'twister') return { hull: false, sink: false, kill: rules === 'classic' };
  if (rules === 'classic') return ALL;
  if (source === 'broadside') return { hull: false, sink: true, kill: true };
  return { hull: false, sink: false, kill: false };
}

/**
 * C_1584, the Apple II's damage_party (the owner's): aboard ship the hull takes 10 - none left, "Thy Ship Sinks!" and
 * the party is dead (C_0EB1) - and each member alive, half the time, 0-24; by `harm`, the hull spared, the ship kept
 * afloat at 0, or each member left 1. With `armour` each blow is scaled by (100 - hull) / 100, rounded down, from the
 * hull as it stood before the blow, and the hull lowered to no less than 1 (one a Classic save left at 0 stays 0).
 * True if the ship sank and the party was raised (C_0EB1 does not return: its caller stops).
 */
export function partyHit(g: U4Game, say: (text: string) => void, harm: Harm = ALL): boolean {
  const s = g.s;
  let through = 100;
  if (harm.hull && aboard(g) && harm.armour) {
    through = 100 - Math.min(Math.max(s.hull, 0), 100);
    if (s.hull > 1) s.hull = Math.max(s.hull - 10, 1);
  } else if (harm.hull && aboard(g)) {
    s.hull -= 10;
    if (s.hull < 0) {
      s.hull = 0;
      if (harm.sink) {
        say('Thy Ship Sinks!');
        raised(g, say);
        return true;
      }
    }
  }
  soundAfter(g, 'partyHit'); // C_1584: sound(6), then shakefx
  if (harm.shake !== false) shakeAfter(g);
  for (let i = s.size - 1; i >= 0; i--) {
    const m = s.members[i];
    if (rnd(g) & 0x80 || m.status === 'D') continue;
    const n = Math.floor((partyBlow(() => rnd(g)) * through) / 100);
    if (!harm.kill) m.hp = Math.max(m.hp - n, 1);
    else if (m.hp >= n) m.hp -= n;
    else [m.hp, m.status] = [0, 'D'];
  }
  return false;
}

/**
 * Story and Modern (the owner's, after 12e): a missile met a parked craft at (x, y), which stands - no hull of its own
 * in 1985, but in Modern the ship the party last left (at ship_x, ship_y, the party not aboard) takes 10 off the
 * party's hull, never below 1. Nothing unoccupied ever sinks.
 */
function parkedShipStruck(g: U4Game, x: number, y: number, tile: number): void {
  const s = g.s;
  if (g.options.rules !== 'modern' || !isShip(tile) || isShip(s.transport)) return;
  if (x !== g.shipX || y !== g.shipY || s.hull <= 1) return;
  s.hull = Math.max(s.hull - 10, 1);
}

/**
 * A shot across Britannia's map, kept for the view (playtest F15; the owner's, 2026-12-18): the squares it flew over,
 * its tile there (a cannonball, 0x4D; a sea creature's fire, 0x4F), the square it struck (null, none), and the figure
 * it struck - shown there till the hit, being cleared already (0 for the party, or one not cleared).
 */
export interface Shot {
  path: [number, number][];
  tile: number;
  hit: [number, number] | null;
  struck: number;
}

/**
 * A frame of a shot shown (shotsShown): its tile at a square, and the figure it will strike, still where it stood;
 * `hit`, the hit's flash rather than the shot in flight.
 */
export interface ShotFrame {
  x: number;
  y: number;
  tile: number;
  struck: { x: number; y: number; tile: number } | null;
  hit?: boolean;
}

/** The cannonball (TIL_4D), and the hit flashed on what a shot strikes (TIL_4F, hit_tile). */
const BALL = 0x4d;
const HIT = 0x4f;
/** How long the ball stands on each square, and the hit's flash: about 1985's t_callback and C_36C7 at speed. */
const BALL_MS = 70;
const HIT_MS = 160;

/**
 * The shots of the turn shown, each in turn (U4_GET.C:173-197, U4_NPC.C:296-336, as 1985 drew them): the ball square by
 * square, then the hit flashed on the square struck - on that square alone, no flash of the screen nor a shake added
 * (the owner's, 2026-12-18) - then nothing (`show(null)`). The shots shown are gone.
 */
export async function shotsShown(g: U4Game, show: (frame: ShotFrame | null) => void): Promise<void> {
  const shots = g.shots;
  g.shots = [];
  for (const shot of shots) {
    const struck = shot.hit && shot.struck ? { x: shot.hit[0], y: shot.hit[1], tile: shot.struck } : null;
    for (const [x, y] of shot.path) {
      show({ x, y, tile: shot.tile, struck });
      await g.p.sleep(BALL_MS);
    }
    if (shot.hit) {
      show({ x: shot.hit[0], y: shot.hit[1], tile: HIT, struck: null, hit: true });
      await g.p.sleep(HIT_MS);
    }
    show(null);
  }
}

/**
 * C_5569: a missile `tile` from creature `i` three squares (dx, dy) - the party struck (true), or another (a thing
 * always, a creature one time in four) destroyed; in Story and Modern a parked craft never (parkedShipStruck). Kept for
 * the view (g.shots).
 */
function shootAt(g: U4Game, i: number, dx: number, dy: number, tile: number): boolean {
  const n = g.monsters;
  let [x, y] = [byte(n.x[i] + dx), byte(n.y[i] + dy)];
  void playEffect(g, 'foeFire');
  const shot: Shot = { path: [], tile, hit: null, struck: 0 };
  g.shots.push(shot);
  for (let r = 1; r <= 3; r++, x = byte(x + dx), y = byte(y + dy)) {
    if (g.s.x === x && g.s.y === y) {
      shot.hit = [x, y];
      return true;
    }
    const hit = slotAt(g, x, y);
    if (hit >= 0) {
      void playEffect(g, 'shotHit');
      shot.hit = [x, y];
      const shown = n.tile[hit] || n.baseTile[hit];
      if (g.options.rules !== 'classic' && isCraft(n.baseTile[hit])) parkedShipStruck(g, x, y, n.baseTile[hit]);
      else if (hit >= 8 || (rnd(g) & 3) === 0) {
        shot.struck = shown;
        clear(g, hit);
      }
      return false;
    }
    shot.path.push([x, y]);
  }
  return false;
}

/** C_53AF: pirate `i` sails to (x, y) as the wind lets it, or, blocked, turns a quarter at random. */
function sail(g: U4Game, i: number, x: number, y: number, wind: number): void {
  const n = g.monsters;
  if (worldStep(g, i, byte(x), byte(y))) {
    if (windLets(wind, g.s.moves, n.tile[i] & 3)) moveTo(g, i, x, y);
  } else n.tile[i] = ((Math.sign(signed(rnd(g))) + n.tile[i]) & 3) | PIRATE;
}

/** C_5443: pirate `i` turns toward the party (far off, or one time in four), or sails on the way it faces. */
function turnOrSail(g: U4Game, i: number, wind: number): void {
  const n = g.monsters;
  const [dx, dy] = [signed(g.s.x - n.x[i]), signed(g.s.y - n.y[i])];
  if (Math.abs(dx) + Math.abs(dy) > 5 || (rnd(g) & 3) === 0) {
    n.tile[i] = Math.abs(dx) < Math.abs(dy) ? (dy >= 0 ? 0x83 : 0x81) : dx >= 0 ? 0x82 : 0x80;
    return;
  }
  const [sx, sy] = [
    [-1, 0],
    [0, -1],
    [1, 0],
    [0, 1],
  ][n.tile[i] & 3];
  sail(g, i, n.x[i] + sx, n.y[i] + sy, wind);
}

/** C_5500: pirate `i` sails on where it faces the party's way, else C_5443. */
function sailToward(g: U4Game, i: number, sx: number, sy: number, wind: number): void {
  const n = g.monsters;
  const f = n.tile[i] & 3;
  if ((f === 0 && sx < 0) || (f === 2 && sx > 0)) return sail(g, i, n.x[i] + sx, n.y[i], wind);
  if ((f === 1 && sy < 0) || (f === 3 && sy > 0)) return sail(g, i, n.x[i], n.y[i] + sy, wind);
  turnOrSail(g, i, wind);
}

/**
 * C_5712: Britannia's creatures, the eighth first - those gone from the window let go; one beside the party (not the
 * whirlpool nor the twister) "Attacked by", and its slot is returned for the fight (the rest wait their next turn);
 * pirates sail and fire; the fire-breathers shoot when near; the rest come on, or wander.
 */
export function wanderersTurn(g: U4Game, w: Window, say: (text: string) => void, wind = 1, from = 7): number | null {
  const n = g.monsters;
  for (let i = from; i >= 0; i--) {
    const t = n.baseTile[i];
    if (!t) continue;
    if (!inWindow(w, n.x[i], n.y[i])) {
      clear(g, i);
      continue;
    }
    const dx = signed(g.s.x - n.x[i]);
    const dy = signed(g.s.y - n.y[i]);
    const [sx, sy] = [Math.sign(dx), Math.sign(dy)];
    const dist = Math.abs(dx) + Math.abs(dy);
    if (t !== WHIRLPOOL && t !== TWISTER && dist < 2) {
      say(`Attacked by ${creatureName(g.data.exe, t)}`);
      return i;
    }
    if (t === PIRATE) {
      if (dist < 4) {
        // C_568F: lined up across its bows - a broadside; else it sails.
        const across = (n.tile[i] & 1) === 0 ? sx === 0 : sy === 0;
        if (!across) sailToward(g, i, sx, sy, wind);
        else if (shootAt(g, i, sx, sy, BALL) && partyHit(g, say, harmFor(g, 'broadside'))) return null;
      } else sailToward(g, i, sx, sy, wind);
      continue;
    }
    if ((t === 0x88 || t === 0xe8 || t >= 0xf4) && Math.abs(dx) < 5 && Math.abs(dy) < 5 && rnd(g) & 1)
      if (shootAt(g, i, sx, sy, HIT) && partyHit(g, say, harmFor(g, 'broadside'))) return null;
    if (t === WHIRLPOOL || t === TWISTER || (notEvil(t) && rnd(g) & 3))
      wander(g, w, i, Math.sign(signed(rnd(g))), Math.sign(signed(rnd(g))));
    else wander(g, w, i, sx, sy);
  }
  return null;
}

/**
 * C_5712 for every creature beside the party (the owner's fix: 1985 let one attack a turn, the next waiting): each
 * attacks in its turn, and when the fight is won the creatures after it go on - attacking or moving - from where the
 * turn left off. A fight fled or lost, the party gone from Britannia (sunk, raised) or all dead, ends the turn.
 */
export async function creaturesTurn(
  g: U4Game,
  w: Window,
  say: (text: string) => void,
  wind: number,
  fightWith: (slot: number) => Promise<Ending>,
  shown: () => Promise<void> = async () => void (g.shots = []),
): Promise<void> {
  for (let from = 7; from >= 0; ) {
    const attacker = wanderersTurn(g, w, say, wind, from);
    await shown(); // the shots fired so far (shotsShown), before a fight or the turn's end
    if (attacker === null || g.s.location !== 0 || partyDead(g.s)) return;
    if ((await fightWith(attacker)) !== 'won' || g.s.location !== 0) return;
    from = attacker - 1;
  }
}

/**
 * C_5851: one turn in 16, each empty slot of the first four a creature somewhere in the window six squares or more
 * off the party each way - at sea one time in eight, of the sea's eight (the pirate twice); on land one of the orcs and
 * their betters by how far the party has come (the moves' tiers).
 */
export function spawn(g: U4Game, w: Window): void {
  if (g.town || g.s.location !== 0) return;
  // Ship help before 1985's roll (shipHelp.ts, Story and Modern): Classic draws no number more.
  if (g.options.rules !== 'classic') shipHelp(g, w);
  if (rnd(g) & 15) return;
  const n = g.monsters;
  const [px, py] = [byte(g.s.x - w.x * 16), byte(g.s.y - w.y * 16)];
  const moves = g.s.moves;
  const tier = moves > 100000 ? 15 : moves < 10000 ? 3 : moves < 20000 ? 7 : moves >= 30000 ? 15 : 7;
  for (let i = 3; i >= 0; i--) {
    if (n.baseTile[i]) continue;
    const [wx, wy] = [rnd(g) & 31, rnd(g) & 31];
    if (Math.abs(wx - px) < 6 || Math.abs(wy - py) < 6) continue;
    const [x, y] = [byte(wx + w.x * 16), byte(wy + w.y * 16)];
    const t = worldTile(g.world, x, y);
    let tile = 0;
    if (t < 0x02) {
      if ((rnd(g) & 7) === 0) {
        tile = PIRATE + (rnd(g) & 7) * 2;
        if (tile === 0x82) tile = PIRATE;
      }
    } else if (t >= 0x04 && t < 0x08) tile = (rnd(g) & (rnd(g) & tier)) * 4 + 0xc0;
    if (!tile) continue;
    [n.tile[i], n.baseTile[i], n.x[i], n.y[i], n.prevX[i], n.prevY[i], n.movement[i], n.talk[i]] = [tile, tile, x, y, x, y, 0, 0];
  }
}

/**
 * C_7821: whatever else stands on the square of `i` swallowed up - but in Story and Modern never a ship, horse or
 * balloon the party left there (the owner's ruling after 12d; Classic's is 1985's), unless it is `carried`: the ship a
 * party on foot stood on, carried off with it to Lock Lake as the party's own. Creatures and chests in every mode.
 */
function swallow(g: U4Game, i: number, carried = false): void {
  const n = g.monsters;
  const spares = g.options.rules !== 'classic' && !carried;
  for (let j = n.baseTile.length - 1; j >= 0; j--)
    if (j !== i && n.baseTile[j] && n.x[j] === n.x[i] && n.y[j] === n.y[i] && !(spares && isCraft(n.baseTile[j]))) {
      clear(g, j);
      void playEffect(g, n.baseTile[i] === WHIRLPOOL ? 'swallowedWhirl' : 'swallowedTwister');
    }
}

/** C_7918: a whirlpool on the party carries it to Lock Lake (0x7F, 0x4E), its blow taken; a twister strikes four times. */
export function hazards(g: U4Game, say: (text: string) => void): void {
  if (g.town || g.s.location !== 0) return;
  const n = g.monsters;
  for (let i = 3; i >= 0; i--) {
    const t = n.baseTile[i];
    if (t !== WHIRLPOOL && t !== TWISTER) continue;
    const on = g.s.x === n.x[i] && g.s.y === n.y[i];
    // On foot on its square (X-it at sea), the party is carried off aboard the ship it stood on (C_7918 sets the ship).
    const carried = on && t === WHIRLPOOL && g.s.transport === ON_FOOT;
    if (on && t === WHIRLPOOL) {
      g.whirled = { x: g.s.x, y: g.s.y, facing: isShip(g.s.transport) ? g.s.transport : SHIP_W };
      [g.s.x, g.s.y] = [0x7f, 0x4e];
      soundAfter(g, 'whirlpool');
      if (partyHit(g, say, harmFor(g, 'whirlpool'))) return;
      g.s.transport = SHIP_W;
    } else if (on) {
      soundAfter(g, 'twister');
      for (let k = 0; k < 4; k++) partyHit(g, say, harmFor(g, 'twister'));
    }
    swallow(g, i, carried);
  }
}

/** Where a whirlpool took the party from (hazards): its square, and the ship's facing there. */
export interface Whirled {
  x: number;
  y: number;
  facing: number;
}

/** A quarter turn of the ship in the whirlpool, and the least it turns: once round, a sound or none. */
const SPIN_MS = 90;
const SPIN_LEAST = 4;

/**
 * Enhanced: the ship taken by a whirlpool spins where it was (the owner's, 2026-12-10), clockwise from its facing - its
 * four figures in turn, `show`n - while the whirlpool's sound plays (g.sounding), and once round at the least.
 */
export async function whirlSpin(g: U4Game, from: Whirled, show: (tile: number) => void): Promise<void> {
  let done = false;
  const sound = g.sounding.then(() => void (done = true));
  for (let k = 0; !done || k < SPIN_LEAST; k++) {
    show(SHIP_W + ((from.facing - SHIP_W + k) & 3));
    await g.p.sleep(SPIN_MS);
  }
  await sound;
}

/**
 * CMD_Fire: the ship's cannon `d`, broadsides only (across the way she faces): three squares, through a whirlpool and
 * the balloon (the PC's), the first thing struck destroyed - a creature one time in four, never Lord British, and in
 * Story and Modern never a parked ship or horse (the owner's, after 12e: nothing unoccupied is shot away). A creature
 * not evil destroyed is an attack on the innocent (the spec's "Warnings and feedback"): the new model's, kept in every
 * mode as both systems run, the words tinted for it where it is live.
 */
export function fire(g: U4Game, d: Dir, say: (text: string) => void): void {
  const s = g.s;
  if (!isShip(s.transport)) {
    say('Fire What?');
    return;
  }
  const facesAcross = across(s.transport, d);
  const since = logMark(g);
  say('Fire Cannon!');
  if (!facesAcross) {
    say('Broadsides Only!');
    void playEffect(g, 'broadsidesOnly');
    return;
  }
  void playEffect(g, 'cannon');
  const n = g.monsters;
  const { hit, path } = inLineOfFire(g, d);
  // Kept for the view (shotsShown): the ball over the squares it crossed, the hit where it struck.
  const shot: Shot = { path, tile: BALL, hit: hit < 0 ? null : [n.x[hit], n.y[hit]], struck: 0 };
  g.shots.push(shot);
  if (hit < 0) return;
  void playEffect(g, 'shotHit');
  if ((hit < 8 && rnd(g) & 3) || n.baseTile[hit] === LORD_BRITISH) return;
  // Story and Modern (the owner's, after 12e): a parked ship or horse is never shot away - the shot stops there.
  if (g.options.rules !== 'classic' && isCraft(n.baseTile[hit])) return;
  const struck = n.baseTile[hit];
  shot.struck = n.tile[hit] || struck;
  clear(g, hit);
  if (innocent(struck)) innocentShot(g, say, since);
}

/** Whether a ship (`transport`) fires `d` broadside on: across the way she faces. */
const across = (transport: number, d: Dir): boolean => (d === 'E' || d === 'W' ? (transport & 1) === 1 : (transport & 1) === 0);

/**
 * The slot the cannon's shot `d` meets first (fire): three squares, through a whirlpool and the balloon; -1 none - and
 * the squares the ball crossed before it.
 */
function inLineOfFire(g: U4Game, d: Dir): { hit: number; path: [number, number][] } {
  const n = g.monsters;
  const [dx, dy] = STEP[d];
  let [x, y] = [g.s.x, g.s.y];
  const path: [number, number][] = [];
  for (let r = 1; r <= 3; r++) {
    [x, y] = [byte(x + dx), byte(y + dy)];
    const hit = slotAt(g, x, y);
    if (hit >= 0 && n.baseTile[hit] !== WHIRLPOOL && n.baseTile[hit] !== BALLOON) return { hit, path };
    path.push([x, y]);
  }
  return { hit: -1, path };
}

/** A creature not evil (not a townsman, a craft or a chest). */
const innocent = (tile: number): boolean => tile >= 0x80 && notEvil(tile);

/** The debt's key for attacking the innocent (attack.ts's own). */
const ATTACK = 'attackInnocent';

/**
 * The virtues a Fire `d` would lose an Eighth of, where the new model is live (Story's question: virtue.ts
 * keepsEighth): attacking the innocent, where a creature not evil is the first thing in the line of fire of a
 * broadside. None in Classic, which never charged the cannon.
 */
export function fireRisk(g: U4Game, d: Dir): number[] {
  const s = g.s;
  if (g.options.rules === 'classic' || !isShip(s.transport)) return [];
  const hit = across(s.transport, d) ? inLineOfFire(g, d).hit : -1;
  return hit >= 0 && innocent(g.monsters.baseTile[hit]) ? atRisk(g, 'attackInnocent', ATTACK) : [];
}

/**
 * Whether a Fire `d` costs karma, for its line's "!" (play.ts): aboard ship, across the way she faces, the first thing
 * in the line of fire a creature not evil - never Lord British, nor a craft (which Story and Modern never shoot away).
 */
export function cannonCosts(g: U4Game, d: Dir): boolean {
  const s = g.s;
  if (!isShip(s.transport) || !across(s.transport, d)) return false;
  const { hit } = inLineOfFire(g, d);
  if (hit < 0) return false;
  const tile = g.monsters.baseTile[hit];
  return tile !== LORD_BRITISH && !isCraft(tile) && innocent(tile);
}

/**
 * A creature not evil shot away (fire): counted as attacked and killed, and the attack on the innocent - and in Modern
 * the creature killed too, as a fight's (combat.ts innocentKilled).
 */
function innocentShot(g: U4Game, say: (text: string) => void, since: number): void {
  count(g, 'innocentAttacks');
  count(g, 'innocentKills');
  const before = movesMark(g);
  wrong(g, 'attackInnocent', ATTACK, say);
  if (g.options.rules === 'modern') wrong(g, 'killCreature', 'killCreature', say);
  tintSince(g, since, movedSince(g, before));
}

/**
 * After the party's step `d` in Britannia: east onto (0xDD, 0xE0), the pirate fleet (C_280A); south into Verity's
 * isle (0xE5-0xE9, 0xD4-0xD8), its eight daemons (C_27D9), but not while the silver horn sounds (use.ts).
 */
export function afterStep(g: U4Game, d: Dir): void {
  const s = g.s;
  const n = g.monsters;
  if (g.town || s.location !== 0) return;
  if (d === 'E' && s.x === 0xdd && s.y === 0xe0)
    g.data.exe.pirateFleet.forEach((f, i) => {
      [n.baseTile[i], n.tile[i], n.x[i], n.y[i], n.prevX[i], n.prevY[i]] = [PIRATE, f.facing, f.x, f.y, f.x, f.y];
    });
  // Not while the silver horn sounds (use.ts, C_27D9's test of spell_sta).
  if (d === 'S' && !auraIs(g, 'H') && s.x >= 0xe5 && s.x < 0xea && s.y >= 0xd4 && s.y < 0xd9)
    for (let i = 7; i >= 0; i--) {
      [n.baseTile[i], n.tile[i], n.x[i], n.y[i]] = [DAEMON, DAEMON, 0xe7, byte(s.y + 1)];
      [n.prevX[i], n.prevY[i]] = [n.x[i], n.y[i]];
    }
}
