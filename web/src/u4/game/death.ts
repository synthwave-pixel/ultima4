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
import { musicForPlace, playSetPiece } from './music.ts';
import { isShip, ON_FOOT } from './move.ts';
import { copyNpcs } from '../data/maps.ts';
import { load } from './town.ts';
import { noAura } from './aura.ts';
import { playEffect } from '../audio/effects.ts';
import { misfortune } from './karma/engine.ts';
import { choose } from '../../game/menu.ts';
import { localSave, chooseSave, savedWhen, type Kept } from '../../game/storage.ts';
import { fadeView } from './fightShow.ts';
import { restoreU4, type U4SaveData } from './saves.ts';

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
  // Lord British's words wait for All is lost (allIsLost): the view dark till the player chooses.
  g.fallen = true;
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

/**
 * A save taken up after a death (allIsLost) or from Manage Saves (settingsLists.ts): the play screen begun afresh from
 * it (main.ts). Thrown from wherever the player was - a fight, a shop, a menu over a menu - so what each of those puts
 * back as it is left is put back on the game being left, `save` restored only after (takeUp).
 */
export class TakenUp extends Error {
  constructor(readonly save: U4SaveData) {
    super('a save taken up');
  }
}

/** The save of `taken` restored, the play screen it was chosen in left: nothing of that screen's still asked or shown. */
export function takeUp(g: U4Game, taken: TakenUp): void {
  g.draw.chromeBox?.(null);
  g.covers.clear();
  g.menuShown = null;
  g.choiceWatch = g.choiceKey = g.choiceSeen = null;
  g.awaitingCommand = false;
  restoreU4(g, taken.save);
}

/** What All is lost needs of the play screen: the log, and the view drawn again. */
export interface FallenView {
  say(text: string): void;
  redraw(): void;
}

/** Where a save was made, for its note: Britannia, or below ground. */
function savedWhere(d: U4SaveData): string {
  return d.dngmap ? 'below ground' : 'in Britannia';
}

/**
 * The port's, from Ultima V (its story.ts death; the owner's, 2026-12-11): after the party falls (raised), the view
 * faded to black and All is lost put to the player - the last save taken up again, or one of those before it,
 * each greyed where there is none, or Lord British's aid, his words said and his castle shown. A save taken up is
 * handed to a fresh play screen (TakenUp, main.ts). Every rule set: Classic's raising is still 1985's.
 */
export async function allIsLost(g: U4Game, view: FallenView): Promise<void> {
  if (!g.fallen) return;
  await fadeView(g);
  const kept = localSave.all<U4SaveData>();
  const last = kept[0] ?? null;
  const earlier = kept.slice(1);
  const lines = [
    {
      label: 'Load the last save',
      enabled: last !== null,
      note: last
        ? `Back to the game saved ${savedWhen(last.data.written, Date.now(), true)} (${savedWhere(last.data)}), all since undone.`
        : 'No game has been saved yet.',
    },
    {
      label: 'Load an earlier save',
      enabled: earlier.length > 0,
      note:
        earlier.length === 0
          ? 'No save before the last is kept yet.'
          : `Back to one of the ${earlier.length} saves before the last, chosen by when and where each was made.`,
    },
    { label: "Lord British's aid", note: 'Raised in his castle, as in 1985.' },
  ];
  let at = last ? 0 : 2;
  for (;;) {
    const i = await choose(g, 'All is lost', lines, at);
    let chosen: Kept<U4SaveData> | null = i === 0 ? last : null;
    if (i === 1) chosen = (await chooseSave(g, 'Earlier saves', earlier)) as Kept<U4SaveData> | null;
    if (chosen) {
      g.fallen = false;
      throw new TakenUp(chosen.data);
    }
    if (i === 2) break;
    at = i < 0 ? at : i;
  }
  g.fallen = false;
  view.redraw();
  view.say(g.data.exe.raisedSays.replace(/\n$/, ''));
  musicForPlace(g);
}
