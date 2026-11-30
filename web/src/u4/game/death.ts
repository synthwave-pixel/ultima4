/**
 * death.ts
 *
 * The party's death and Lord British's raising (U4_UTIL.C): C_10FD finds no one left alive, and C_0EB1 - "All is
 * Dark..." - wakes the party on his castle's second floor, everyone Good and whole, but for the weapons and armour
 * carried and not readied, with 200 rations and 200 gold. The PC closed the TLK's handle where it meant the dungeon's
 * (C_0EB1's `File_TLK = 0`): no file is held open here, so nothing of that comes over. Story's and Modern's raising
 * is softer (the owner's): the gold and food are only ever topped up to 1985's 200 each, and the arms and armour
 * carried are kept; a death still costs the place, the dungeon and the aura. Classic takes it all, as 1985. The
 * party's first fall is a misfortune that pays (the new model's).
 */

import type { Party } from '../state/party.ts';
import type { U4Game } from './game.ts';
import { playSetPiece } from './music.ts';
import { isShip, ON_FOOT } from './move.ts';
import { copyNpcs, load } from './town.ts';
import { noAura } from './aura.ts';
import { playEffect } from '../audio/effects.ts';
import { misfortune } from './karma/engine.ts';

/** C_10FD: no member left alive (asleep is alive). */
export function partyDead(p: Party): boolean {
  return p.members.slice(0, p.size).every((m) => m.status === 'D');
}

/**
 * The port's line for a party dead aboard ship in Story and Modern (the owner's, after 12e): the hull never sinks the
 * ship there, so a defeat at sea - the blows or a fight lost aboard - is told as the ship's loss before the raising.
 */
export const SHIP_LOST = 'The ship goes down with all hands!';

/** C_0EB1: the party dead, and raised by Lord British (aboard ship in Story and Modern, the ship told lost first). */
export function raised(g: U4Game, say: (text: string) => void): void {
  const s = g.s;
  const t = g.data.exe;
  const line = (text: string): void => say(text.replace(/\n$/, ''));
  if (g.options.rules !== 'classic' && s.location === 0 && isShip(s.transport)) say(SHIP_LOST);
  void playEffect(g, 'partyDeath');
  playSetPiece(g, 'death'); // silent till the prompt in his castle (music.ts)
  for (let i = 0; i < s.size; i++) [s.members[i].status, s.members[i].hp] = ['D', 0];
  g.battle = null;
  g.dungeon = null; // out of any dungeon (C_0EB1 closes its file)
  g.aura = noAura(); // spell_sta = 7
  t.deathSays.slice(0, 6).forEach(line);
  say(s.members[0].name);
  line(t.deathSays[6]);
  if (s.location === 0) g.outMonsters = copyNpcs(g.monsters);
  s.transport = ON_FOOT;
  g.gallop = false; // D_95C6 = 0
  [s.x, s.y, s.outX, s.outY] = [0x13, 0x08, 0x56, 0x6c];
  s.location = 1;
  s.flying = 0;
  load(g, 'LCB_2', 2);
  line(t.raisedSays);
  misfortune(g, 'a:fell', say);
  for (let i = 0; i < s.size; i++) [s.members[i].status, s.members[i].hp] = ['G', s.members[i].maxHp];
  if (g.options.rules !== 'classic') {
    s.food = Math.max(s.food, 20099);
    s.gold = Math.max(s.gold, 200);
    return;
  }
  s.weapons.fill(0);
  s.armours.fill(0);
  s.food = 20099;
  s.gold = 200;
}
