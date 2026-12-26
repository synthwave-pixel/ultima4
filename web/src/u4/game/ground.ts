/**
 * ground.ts
 *
 * C_9209's Britannia and towns half (U4_EVT.C; the dungeon's is dungeon.ts cellEffect, a fight's combat.ts): what the
 * square under the party does to it once a turn has passed. Swamp and a poison field poison each Good member one time
 * in eight (C_91D1); lava and a fire field strike the whole party (C_1584); a sleep field puts each conscious member to
 * sleep one time in four (C_919A), each said (asleep.ts). Nothing to a balloon aloft.
 *
 * The owner's (2026-12-14), every rules setting: lava and fire may kill, heard as fire once a step, the view left still
 * (no shake for lava); swamp's poison never kills, a poison field's may - kept on the member (party.ts POISON_FROM), read
 * by the turn (move.ts endTurn). 1985 ran C_9209 before every prompt; the port, as below ground (B3), once a turn has passed (play.ts).
 */

import { playEffect } from '../audio/effects.ts';
import { worldTile } from '../data/maps.ts';
import { POISON_FROM } from '../state/party.ts';
import { isOpenMouth } from './abyssMouth.ts';
import { fallAsleep } from './asleep.ts';
import type { U4Game } from './game.ts';
import { AFTER_STEP_MS, pauseSounds, soundAfter } from './sounding.ts';
import { partyHit } from './wanderers.ts';

const SWAMP = 0x03;
const POISON_FIELD = 0x44;
const FIRE_FIELD = 0x46;
const SLEEP_FIELD = 0x47;
const LAVA = 0x4c;

/** The square the party stands on: its town's, else Britannia's. */
export function underfoot(g: U4Game): number {
  const s = g.s;
  return g.town ? g.town.map[s.y * 32 + s.x] : worldTile(g.world, s.x, s.y);
}

const roll = (g: U4Game, mask: number): number => g.random(0, 255) & mask;

/** C_9209 in Britannia and the towns: the square underfoot's effect on the party (see above). */
export function groundEffect(g: U4Game, say: (text: string) => void): void {
  const s = g.s;
  if (g.battle || g.inDungeon || s.flying) return;
  // The open mouth (abyssMouth.ts): a door, not lava.
  if (!g.town && s.location === 0 && isOpenMouth(g, s.x, s.y)) return;
  const t = underfoot(g);
  if (t === SWAMP || t === POISON_FIELD) {
    const from = t === SWAMP ? POISON_FROM.swamp : POISON_FROM.field;
    for (let i = s.size - 1; i >= 0; i--) {
      const m = s.members[i];
      if (m.status !== 'G' || roll(g, 7) !== 0) continue;
      m.status = 'P';
      m.spare = (m.spare & ~(POISON_FROM.swamp | POISON_FROM.field)) | from;
      void playEffect(g, 'poisonField'); // C_91D1's sound(7)
    }
  } else if (t === SLEEP_FIELD) {
    const slept: number[] = [];
    for (let i = s.size - 1; i >= 0; i--) {
      const m = s.members[i];
      if ((m.status !== 'G' && m.status !== 'P') || roll(g, 3) !== 0) continue;
      slept.push(i);
      void playEffect(g, 'poisonField'); // C_919A's sound(7)
    }
    fallAsleep(g, slept, say);
  } else if (t === FIRE_FIELD || t === LAVA) {
    // Heard as fire, once, after the step's own sound, not lost under it (C_1584's is the Upgrade's).
    pauseSounds(g, AFTER_STEP_MS);
    soundAfter(g, 'groundBurn');
    partyHit(g, say, { hull: true, sink: true, kill: true, shake: false });
  }
}
