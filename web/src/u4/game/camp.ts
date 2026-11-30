/**
 * camp.ts
 *
 * Hole up & Camp (U4_HOLE.C): in Britannia, on foot ("Not Here!" in a place, "Only on foot!"), the party lies down on
 * CAMP.CON's field - each member alive asleep at their place - and rests ("Resting..."). One time in eight it is
 * ambushed (C_8A5A: "Ambushed!", one of D_26B8's eight creatures, those Good put to sleep, a fight on the camp's field);
 * else, once in each hundred moves (Party.f_1e6), each member alive is woken and healed and their magic made full
 * ("Players Healed!") - and in the same hundred moves, "No effect.". Both 1985 versions alike, but for the night's
 * hit points, the Apple II's (docs/fixing-1985.md, "Items"): 99 and a roll of BCD 0x77 (0-77 by its digits), the PC
 * having read the Apple's 0x77 as binary (0-119). The poisoned stay poisoned, the dead dead (both).
 *
 * After an ambush won, both 1985 versions leave a chest where the camp was, from a ground byte the camp never set
 * (C_8283's D_946C; the Apple's pre_combat_tile): the port judges the camp's own square, for a creature that carries
 * one. In a dungeon 1985 camps on CAMP.DNG (plan 7).
 */

import { readCombatMap } from '../data/combatMaps.ts';
import { underParty } from './battle.ts';
import { startFight, type CombatView } from './combat.ts';
import { foesTurn } from './foes.ts';
import type { U4Game } from './game.ts';
import { paid } from './karma/engine.ts';
import { logMark } from './karma/tint.ts';
import { playSetPiece } from './music.ts';
import { manaCap, ON_FOOT } from './move.ts';

/** What the camp needs of the play screen: the log, the panel, a still view in place of the map, a fight's screen. */
export interface CampView {
  say(text: string): void;
  panel(): void;
  /** The view shows `tiles` (11x11) till it is given back (null); `ground` the field under its sleepers. */
  show(tiles: Uint8Array | null, ground?: Uint8Array): void;
  combat: CombatView;
}

/**
 * Whether a camp now would mend anyone (Ultima V's targets.ts campWanted; the owner's, 2026-11-27): where one may be
 * made - Britannia or below, on foot, out of a fight - a new hundred moves since the last (a camp within the same says
 * "No effect."), and someone hurt, short of magic, or asleep. A's menu then leads with Hole up.
 */
export function campWanted(g: U4Game): boolean {
  const s = g.s;
  if (g.battle !== null || (!g.inDungeon && s.location !== 0) || s.transport !== ON_FOOT) return false;
  if (!campRested(g)) return false;
  for (let i = 0; i < s.size; i++) {
    const m = s.members[i];
    if (!alive(m.status)) continue;
    if (m.status === 'S' || m.hp < m.maxHp || m.mp < manaCap(m.cls, m.int)) return true;
  }
  return false;
}

/** Whether a camp now would be a rest at all: a new hundred moves since the last (else "No effect."). */
export const campRested = (g: U4Game): boolean => hundred(g.s.moves) !== g.s.lastCamp;

/** A's menu's note on Hole up where a camp now would heal nothing (the rest taken this hundred moves). */
export const NO_REST_YET = 'Rested lately: a camp now would heal no one.';

/** TIL_38: a member asleep. */
const SLEEPER = 0x38;
/** How long "Resting..." is shown, in ms (u_delay; the Apple's 0x4B passes of the view). */
const REST_MS = 1000;
/** The Apple's mask on the night's roll, read as BCD (HOLE.s increase_hp). */
const NIGHT_MASK = 0x77;
const NIGHT = 99;

const alive = (status: string): boolean => status === 'G' || status === 'P' || status === 'S';
/** A BCD byte's value (the Apple's sums). */
const bcd = (b: number): number => (b >> 4) * 10 + (b & 15);
/** Party.f_1e6: the hundred of the moves the party last rested in (a 16-bit field). */
const hundred = (moves: number): number => Math.floor(moves / 100) & 0xffff;

/** CMD_HoleUp: the camp - its rest, or its ambush. */
export async function holeUp(g: U4Game, view: CampView): Promise<void> {
  const s = g.s;
  const t = g.data.exe.items;
  const l = t.camp.lines;
  const say = (text: string): void => view.say(text);
  say(l.holeUp);
  if (!g.inDungeon && s.location !== 0) return say(t.common.notHere);
  if (s.transport !== ON_FOOT) return say(t.common.onlyOnFoot);
  // CAMP.DNG in a dungeon: plan 7's.
  const field = g.inDungeon ? t.camp.fields.dungeon : t.camp.fields.outdoors;
  const con = readCombatMap(g.data.files.get(field));
  const tiles = con.map.slice();
  for (let i = 0; i < s.size; i++) if (alive(s.members[i].status)) tiles[con.partyY[i] * 11 + con.partyX[i]] = SLEEPER;
  view.show(tiles, con.map);
  playSetPiece(g, 'camp'); // silent while camped (music.ts)
  view.panel();
  say(l.resting);
  await g.p.sleep(REST_MS);
  if ((g.random(0, 255) & 7) === 0) return ambush(g, view, field);
  if (hundred(s.moves) === s.lastCamp) say(l.noEffect);
  else {
    s.lastCamp = hundred(s.moves);
    for (let i = s.size - 1; i >= 0; i--) {
      const m = s.members[i];
      if (!alive(m.status)) continue;
      if (m.status === 'S') m.status = 'G';
      // The Apple's BCD roll in Classic; the PC's binary one (0-119) in Story and Modern (the owner's).
      const roll = g.random(0, 255) & NIGHT_MASK;
      m.hp = Math.min(m.maxHp, m.hp + (g.options.rules === 'classic' ? bcd(roll) : roll) + NIGHT);
      m.mp = manaCap(m.cls, m.int);
    }
    const since = logMark(g);
    say(l.healed);
    paid(g, 'a:camp', say, since); // the first camp that rested the party (karma/engine.ts)
  }
  view.show(null);
  view.panel();
}

/**
 * C_8A5A: "Ambushed!", a creature of D_26B8's eight, those Good asleep, and the fight on the camp's field (C_7FD7) -
 * won, a chest left at the camp for a creature that carries one (C_8283); lost, Lord British's raising.
 */
async function ambush(g: U4Game, view: CampView, field: string): Promise<void> {
  const s = g.s;
  const t = g.data.exe.items.camp;
  view.say(t.lines.ambushed);
  const foe = t.ambushers[g.random(0, 255) & 7];
  for (let i = s.size - 1; i >= 0; i--) if (s.members[i].status === 'G') s.members[i].status = 'S';
  view.panel();
  view.show(null);
  await startFight(g, view.combat, foe, { slot: -1, x: s.x, y: s.y, ground: underParty(g) }, foesTurn, field);
  view.combat.draw();
  view.panel();
}
