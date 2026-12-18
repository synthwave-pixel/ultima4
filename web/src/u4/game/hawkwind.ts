/**
 * hawkwind.ts
 *
 * Hawkwind, Seer of Souls, across his counter in Lord British's castle (SHP_hawkwind, U4_SHOPS.C): he speaks only with
 * the Avatar awake, and counsels each virtue asked after by how far the party has come in it (D_3F0C: five bands of
 * the eight) - a partial Avatar needs none, one at 99 is sent to the Shrine. His farewell is worth 3 spirituality,
 * once in the shrine's hundred moves (Classic), or his own (Story and Modern).
 *
 * As the townsfolk's talk (talk.ts): the virtues are a menu (the eight a new Avatar knows), typed in Keyboard input
 * as 1985 did, matched on their first four letters.
 */

import type { U4Game } from './game.ts';
import { pay as earn, isEighth, meterOf } from './karma/engine.ts';
import { ask, mark, say, sayAs, tinted, type Shop } from './shops.ts';
import { asked, merchantPause } from './merchantSpeech.ts';
import { log, matches, readLine } from './talk.ts';
import { deed, easedKarma, hundred } from './virtue.ts';
import { noteSaid } from './journal.ts';

/** D_1E98[151...158]: the virtues' names. */
const VIRTUES = 151;
/** What a bare "none" or "bye" (or nothing) ends, typed. */
const LEAVE = -1;
/** A word that is not a virtue (typed). */
const NOT_A_SUBJECT = -2;

/** SHP_hawkwind's bands: under 20, 40, 60, 99, and 99 itself. */
export function counselBand(karma: number): number {
  return karma < 20 ? 0 : karma < 40 ? 1 : karma < 60 ? 2 : karma < 99 ? 3 : 4;
}

/** The virtue asked after: its number, LEAVE, or NOT_A_SUBJECT. */
async function path(g: U4Game): Promise<number> {
  const virtues = g.data.exe.names.slice(VIRTUES, VIRTUES + 8);
  if (g.options.input !== 'controller') {
    await asked(g);
    const typed = await readLine(g, '', 15);
    if (!typed || /^(none|bye)$/i.test(typed)) return LEAVE;
    const v = virtues.findIndex((name) => matches(name, typed));
    return v < 0 ? NOT_A_SUBJECT : v;
  }
  const i = await ask(g, 'Seek enlightenment', [...virtues.map((label) => ({ label })), { label: 'Take leave' }]);
  return i < 0 || i === virtues.length ? LEAVE : i;
}

/** SHP_hawkwind (C_C922). */
export const hawkwind: Shop = async (g) => {
  const t = g.data.exe.shops.hawkwind;
  const l = t.lines;
  const s = g.s;
  const avatar = s.members[0];
  if (avatar.status !== 'G' && avatar.status !== 'P') {
    await sayAs(g, `${l.onlyWith}${avatar.name}${l.returnWhen}${avatar.name}${l.revived}`);
    return;
  }
  await say(g, `${l.welcome}${avatar.name}`);
  await say(g, l.intro);
  await merchantPause(g);
  for (let first = true; ; first = false) {
    await (first ? say(g, l.firstPath) : sayAs(g, l.otherPath));
    const v = await path(g);
    if (v === LEAVE) break;
    if (v === NOT_A_SUBJECT) {
      await sayAs(g, l.notSubject);
      continue;
    }
    // The virtue asked pays Spirituality's once-only act (a partial Avatar's too: it is the asking).
    const before = mark(g);
    earn(g, `a:hawkwind:${v}`, (t) => log(g, t));
    if (isEighth(g, v)) {
      await tinted(g, before, () => sayAs(g, l.partial));
      continue;
    }
    const band = counselBand(meterOf(g, v));
    // Taken down whole (the journal's, the audit's section 6), his name his own words' (D_3D29's "I am Hawkwind").
    noteSaid(g, /I am (\w+)/.exec(l.intro)?.[1] ?? '', t.counsel[band][v]);
    earn(g, 'a:hawkwindFirst', (t) => log(g, t));
    await tinted(g, before, () => say(g, t.counsel[band][v]));
    if (band === 4) {
      await say(g, l.shrine);
      await merchantPause(g);
    }
  }
  await sayAs(g, l.farewell);
  // Classic's numbers, in every mode: once in the shrine's hundred moves (Party.f_1ea, the shrine's own: the Apple II
  // read the moves' units, a bug), so in Classic a farewell kept a party he sent to the shrines "still weary". Story
  // and Modern keep f_1ea the shrine's alone (decision 7), Classic's throttle its own part of it beside (VirtueState).
  const said = (t: string): void => log(g, t);
  const now = hundred(s);
  if (now !== s.lastMeditation && (!easedKarma(g.options.rules) || now !== g.virtue.hawkwind)) {
    deed(g, 'hawkwind', said);
    if (easedKarma(g.options.rules)) g.virtue.hawkwind = now;
    else s.lastMeditation = now;
  }
};
