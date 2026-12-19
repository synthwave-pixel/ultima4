/**
 * shrine.ts
 *
 * The eight shrines (U4_SHRIN.C): C_E72C lets in a party that bears the shrine's rune, seats it before the altar
 * (SHRINE.CON), and asks upon what virtue it meditates and for how many cycles; the shrine's own virtue and one to
 * three cycles, once in a hundred moves, are a meditation - a mantra each cycle, the shrine's own, or the party is
 * sent out with 3 spirituality lost. Meditated, spirituality rises 3 a cycle and the vision of that many cycles is
 * granted (D_8332: the PC's - the Apple II showed every meditation the first, a bug fixed in every mode); three cycles
 * with the virtue at 99 are partial Avatarhood in it, the virtue 0 and C_E6DF's vision of the virtue's rune
 * (RUNE_n, its letter of INFINITY). The words, the mantras, the visions and the runes' pictures are the player's
 * (shrineText.ts, the RUNE_n.EGA files).
 *
 * As Ultima V's shrines and the port's talk (the spec's word menus): the virtue is a list of the eight the party knows,
 * the cycles a list of 0-3 by their digits, each mantra a list of the mantras the party has heard; a keyboard player in
 * Keyboard input types the virtue and the mantra, matched on their first four letters (the Apple II's, as the port's
 * talk and Hawkwind), as 1985 did. B at any of them sends the party out with nothing more done (1985's Escape at the
 * cycles; a mantra backed out of costs no spirituality).
 *
 * The owner's rules (docs/u4-virtue-audit.md, decision 7): in Story and Modern a wrong mantra costs its 3 but gives
 * the hundred moves back (Classic spends them before the mantras, as both 1985 versions); Hawkwind's farewell no longer
 * shares them (hawkwind.ts). Story's and Modern's karma (karma/engine.ts) reads the shrine anew: its first entry, its
 * first cycle and two visions pay, each cycle atones 3 of the virtue's own debt, and a wrong mantra costs nothing
 * there (its 3 are Classic's numbers', kept beside).
 */

import type { Item } from '../../game/menu.ts';
import { chooseInPlay } from './playList.ts';
import { readShrineMap } from '../data/combatMaps.ts';
import { lookOf, lookPart, lookPicture, upgradeRune } from '../ui/lookPictures.ts';
import type { U4Game } from './game.ts';
import { playSetPiece } from './music.ts';
import { boxed, log, matches, paragraph, readWord, tell } from './talk.ts';
import * as speech from '../../game/speech.ts';
import { deed, easedKarma, hundred, SPIRITUALITY } from './virtue.ts';
import { atone, elevate, isEighth, meterOf, movedSince, movesMark, pay, type Say } from './karma/engine.ts';
import { QUEST_WEIGHT, questXp } from './questXp.ts';
import { logMark, tintSince } from './karma/tint.ts';
import { cameTo, visionSeen } from './journal.ts';
import { TURNED_MANTRA, turnedMantra } from './u4Lexicon.ts';
import { playEffect } from '../audio/effects.ts';
import { flash } from './sounding.ts';
import { promptKey } from './keyboardPad.ts';
import { enhanced } from './enhanced.ts';
import { revealRune } from './runeReveal.ts';

/** What a shrine needs of the play screen: the log, the panel, SHRINE.CON shown on the view (null: the map), the view. */
export interface ShrineView {
  say(text: string): void;
  panel(): void;
  show(tiles: Uint8Array | null): void;
  draw(): void;
  idle?(): void;
}

/** U4_LOC.H: the shrines' places, Honesty's first (0x19 + the virtue; Spirituality's, 0x1F, by the full moons' gate). */
export const FIRST_SHRINE = 0x19;
/** C_E72C's dots a cycle (u_delay(1, 0) apart). */
const DOTS = 16;
const DOT_MS = 55;
/** How long the elevation's flash (Gra_09) stays. */
const FLASH_MS = 250;
/** D_1E98[151 + v]: the virtues' names. */
const NAMES = 151;
/** SHRINE.CON's Avatar (TIL_1F), seated at column 5, row 6, before the altar; its seat's floor (TIL_04). */
const AVATAR = 0x1f;
const SEAT = { x: 5, y: 6 };
const FLOOR = 0x04;
/** Ultima V's walk (CAST2_0e76_Shrine): in at the shrine's foot, row 10, and up to the seat; a step's moment. */
const FOOT = 10;
const STEP_MS = 180;
/** The moment the shrine stands empty before the Avatar comes in, and after it has gone. */
const EMPTY_MS = 360;
/** A typed word that is none of the list. */
const OTHER = -1;

/**
 * A key pressed (u_kbread), the view going on meanwhile (`idle`: none while a picture is shown), and in Enhanced Ultima
 * V's cursor turning at the log's end (promptKey), as at the command prompt: without it the shrine looked hung (a
 * play-test of 2026-12-09).
 */
const aKey = async (g: U4Game, idle?: () => void): Promise<void> => {
  g.p.flushKeys();
  await promptKey(g, () => idle?.());
};

/**
 * The shrine's vision, spoken as a townsman's words are (the owner's, 2026-12-09): with the Dialog setting's Play, in
 * the play area's box (speech.ts), above the altar and the Avatar, in the frame's trim, its arrow read with A - the
 * box's wait the only one, the pure thoughts before it the log's. With Log, the log's as 1985 printed it, then a key.
 */
async function vision(g: U4Game, view: ShrineView, text: string): Promise<void> {
  if (!speech.speechOn(g)) {
    await tell(g, text);
    await aKey(g, () => view.idle?.());
    return;
  }
  // The altar a square north of the Avatar, and the Avatar a square south of the view's middle: the box clear of both.
  speech.speakFrom(g, { dx: 0, dy: 0 });
  try {
    speech.begin(g);
    await boxed(g, [paragraph(text)]);
    g.words.learn(g, text);
    await speech.end(g, true);
  } finally {
    speech.speakFrom(g, null);
  }
}

/**
 * What meditating at virtue `v`'s shrine would still give now, for the lists' grey (the owner's, 2026-12-09): which of
 * its three visions are seen; whether its mantra is heard; and what else a meditation gives whatever was seen - the
 * Eighth ready (the virtue at 99: three cycles elevate it), Classic's Spirituality still rising (3 a cycle, to 99), Story's
 * and Modern's debt in the virtue still to atone (3 a cycle).
 */
function stillGives(g: U4Game, v: number): { seen: boolean[]; mantra: boolean; eighth: boolean; more: boolean } {
  const seen = [0, 1, 2].map((c) => g.journal.visions.includes(v * 3 + c));
  const mantra = heardMantras(g).some((m) => m.v === v);
  const eighth = meterOf(g, v) === 99 && !isEighth(g, v);
  const spirit = g.options.rules === 'classic' && g.s.karma[SPIRITUALITY] > 0 && g.s.karma[SPIRITUALITY] < 99;
  const atones = g.options.rules !== 'classic' && Object.keys(g.karma.debt[v]).length > 0;
  return { seen, mantra, eighth, more: spirit || atones };
}

/**
 * Upon what virtue: its number, OTHER for a word typed that names none, or null for none (B). The list is the virtues
 * the party knows (a new Avatar knows all eight: the gypsy's reading named them), the bar on the shrine's own (`v`) -
 * greyed, still to be chosen, where a meditation there now gives nothing (stillGives): its three visions seen, its
 * mantra heard, nothing else to gain.
 */
async function virtueAsked(g: U4Game, v: number): Promise<number | null> {
  const names = g.data.exe.names.slice(NAMES, NAMES + 8);
  if (g.options.input !== 'controller') {
    // Escape backs out, as B; an empty line is no virtue (1985's: the cycles still asked, then "unable to focus").
    const typed = await readWord(g, '', 15);
    if (typed === null) return null;
    return typed ? names.findIndex((n) => matches(n, typed)) : OTHER;
  }
  const known = names.map((name, n) => ({ name, v: n })).filter(({ name }) => g.words.forStub(name, true) !== null);
  const gives = stillGives(g, v);
  const done = gives.mantra && gives.seen.every(Boolean) && !gives.eighth && !gives.more;
  const i = await chooseInPlay(
    g,
    'Virtue',
    known.map(({ name, v: n }) => ({ label: name, dim: n === v && done })),
    Math.max(
      0,
      known.findIndex((k) => k.v === v),
    ),
  );
  if (i < 0) return null;
  log(g, known[i].name);
  return known[i].v;
}

/**
 * "Cycles (0-3)?": a list of the four, by their digits (AskLetter's '0'-'3'); null for none (Escape, B). A count whose
 * vision at virtue `v`'s shrine is seen greyed, still to be chosen, where nothing else is to gain by it (stillGives):
 * three white while the Eighth is ready.
 */
async function cyclesAsked(g: U4Game, prompt: string, v: number): Promise<number | null> {
  const gives = stillGives(g, v);
  const done = (n: number): boolean => n > 0 && gives.mantra && gives.seen[n - 1] && !gives.more && !(n === 3 && gives.eighth);
  const items: Item[] = [0, 1, 2, 3].map((n) => ({ label: String(n), key: 0x30 + n, dim: done(n) }));
  const i = await chooseInPlay(g, prompt.replace(/\?$/, ''), items);
  if (i < 0) return null;
  log(g, `${prompt} ${i}`);
  return i;
}

/**
 * The mantras the party has heard, whole (Mu is not "much"), each with its virtue; and Humility's turned about, heard as
 * pride's (u4Lexicon.ts learnTurned): the owner's - that word as it was heard, a wrong mantra (OTHER), and Humility's
 * own beside it, as one who heard "the opposite of pride" might chant either.
 */
function heardMantras(g: U4Game): { word: string; v: number }[] {
  const mantras = g.data.exe.shrine.mantras;
  const out: { word: string; v: number }[] = [];
  mantras.forEach((m, v) => {
    const turned = v === TURNED_MANTRA ? g.words.forStub(turnedMantra(g.data), true) : null;
    if (turned) out.push({ word: turned, v: OTHER });
    const word = g.words.forStub(m, true) ?? (turned ? m : null);
    if (word) out.push({ word, v });
  });
  return out;
}

/**
 * "Mantra:": the mantra's virtue, OTHER for a word that is none of them, or null for none (B). The list is the mantras
 * the party has heard, whole (Mu is not "much"), the bar on the shrine's own (`want`) where heard, else the first (the
 * owner's, 2026-12-09).
 */
async function mantraAsked(g: U4Game, prompt: string, want: number): Promise<number | null> {
  const mantras = g.data.exe.shrine.mantras;
  if (g.options.input !== 'controller') {
    // Escape backs out, as B (nothing lost); an empty line is a wrong mantra, as 1985's.
    const typed = await readWord(g, `${prompt} `, 15);
    if (typed === null) return null;
    return typed ? mantras.findIndex((m) => matches(m, typed)) : OTHER;
  }
  const heard = heardMantras(g);
  const i = await chooseInPlay(
    g,
    prompt.replace(/:$/, ''),
    heard.map(({ word }) => ({ label: word.charAt(0).toUpperCase() + word.slice(1).toLowerCase() })),
    Math.max(
      0,
      heard.findIndex(({ v }) => v === want),
    ),
  );
  if (i < 0) return null;
  log(g, `${prompt} ${heard[i].word.toLowerCase()}`);
  return heard[i].v;
}

/** C_E6DF: the vision of virtue `v`'s rune - its picture (D_8362's RUNE_n) in the view, cleared first (Gra_10). */
export function drawRune(g: U4Game, v: number): void {
  // (The Upgrade's own scene in the VGA look, as its AVATAR.EXE names it: upgradeRune.)
  const name = upgradeRune(g.data.files, g.options.tiles, v) ?? g.data.exe.shrine.runes[v];
  const picture = lookPicture(g.data.files, name, g.options.tiles);
  const d = g.draw;
  d.pen = 0;
  d.fill(8, 8, 0xb7, 0xb7);
  // A machine's own rune (the C64's, the Apple's: lookPictures.ts), in its colours.
  if (lookOf(picture)) {
    const { res, colours } = lookPart(picture, g.options.tiles, [8, 8, 0xb7, 0xb7]);
    return g.p.fx.image(res, 0, 8, 8, 0, undefined, undefined, undefined, colours);
  }
  for (let y = 8; y <= 0xb7; y++)
    for (let x = 8; x <= 0xb7; x++) {
      const c = picture.pixels[y * picture.width + x];
      if (!c) continue;
      d.pen = c;
      d.plot(x, y);
    }
}

/**
 * `cycles` meditated at virtue `v`'s own shrine, in the new model (karma/engine.ts; kept in every mode): the shrine's
 * first cycle (`a:shrine:<v>`), the debt atoned 3 a cycle (never an earning, so never an Eighth lost), and the first
 * and second of its visions seen (`d:vision1:<v>`, `d:vision2:<v>`), counting the one this meditation grants
 * (`vision`; none at an elevation, its rune shown instead). Which way the meters moved (movedSince), for the tint.
 */
function meditated(g: U4Game, v: number, cycles: number, vision: boolean, say: Say): -1 | 0 | 1 {
  const before = movesMark(g);
  pay(g, `a:shrine:${v}`, say);
  atone(g, v, cycles, say);
  const seen = new Set(g.journal.visions.filter((n) => Math.floor(n / 3) === v));
  if (vision) seen.add(v * 3 + cycles - 1);
  if (seen.size >= 1) pay(g, `d:vision1:${v}`, say);
  if (seen.size >= 2) pay(g, `d:vision2:${v}`, say);
  return movedSince(g, before);
}

/** C_E72C's meditation, the party seated before the altar of virtue `v`. */
async function meditate(g: U4Game, view: ShrineView, v: number, arrive: () => Promise<void>): Promise<void> {
  const t = g.data.exe.shrine;
  const l = t.lines;
  const s = g.s;
  const say = (text: string): void => view.say(text);
  await tell(g, l.enter);
  await arrive();
  const named = await virtueAsked(g, v);
  if (named === null) return;
  await tell(g, l.howMany);
  const cycles = await cyclesAsked(g, l.cycles, v);
  if (cycles === null) return;
  if (cycles === 0 || named !== v) return tell(g, l.unable);
  if (hundred(s) === s.lastMeditation) return tell(g, l.weary);
  // No mantra heard, a controller has none to chant (an empty list): unable to focus, nothing spent (the port's: 1985's
  // typist could chant any word, and lost 3 for it).
  if (g.options.input === 'controller' && heardMantras(g).length === 0) return tell(g, l.unable);
  // The hundred moves spent now, before the mantras (both 1985 versions); Story and Modern give them back to a wrong
  // mantra, or one backed out of (decision 7).
  const was = s.lastMeditation;
  s.lastMeditation = hundred(s);
  const giveBack = (): void => {
    if (easedKarma(g.options.rules)) s.lastMeditation = was;
  };
  await tell(g, l.begin);
  for (let c = 0; c < cycles; c++) {
    for (let d = 0; d < DOTS; d++) {
      await g.p.sleep(DOT_MS);
      g.print('.');
    }
    g.print('\n');
    const said = await mantraAsked(g, l.mantra, v);
    if (said === null) return giveBack();
    if (said !== v) {
      await tell(g, l.wrongMantra);
      deed(g, 'wrongMantra', say);
      view.panel();
      return giveBack();
    }
  }
  if (cycles !== 3 || meterOf(g, v) !== 99 || isEighth(g, v)) {
    // Story's and Modern's karma first (karma/engine.ts), so the words of it are tinted as it moved.
    const since = logMark(g);
    const moved = meditated(g, v, cycles, true, say);
    await tell(g, l.pure);
    tintSince(g, since, moved);
    deed(g, 'meditation', say, cycles);
    view.panel();
    // With Play the box's arrow is the wait; with Log, 1985's key before the vision.
    if (!speech.speechOn(g)) await aKey(g, () => view.idle?.());
    await vision(g, view, t.visions[v][cycles - 1]);
    visionSeen(g, v, cycles);
  } else {
    // Partial Avatarhood: the screen flashed (Gra_09, twice), the virtue 0 (an Eighth: no spirituality for it).
    await tell(g, `${l.partial}\n${g.data.exe.names[NAMES + v]}`);
    // sound(9, 0xFF) while the view is flashed (sounding.ts flash: in Enhanced a moment's pulse, the sound going on)
    await flash(g, async () => {
      await playEffect(g, 'avatarhood');
      await g.p.sleep(FLASH_MS);
    });
    meditated(g, v, cycles, false, say);
    elevate(g, v); // an Eighth both systems share (karma/engine.ts)
    questXp(g, `elevation:${v}`, QUEST_WEIGHT.elevation, say); // experience for the quest (Story and Modern)
    view.panel();
    await aKey(g, () => view.idle?.());
    await tell(g, l.vision);
    // The rune stays till the key: no idle (the play's would draw SHRINE.CON over it). In Enhanced it glows and its letter
    // joins the word under it; in Remastered the view fades round it (runeReveal.ts).
    await revealRune(g, v, {
      draw: () => drawRune(g, v),
      key: () => aKey(g),
      redraw: () => view.draw(),
      scene: upgradeRune(g.data.files, g.options.tiles, v) !== null,
    });
  }
}

/**
 * C_E72C: the shrine at place `loc` (0x19-0x20) - kept out without its rune (Party.mRunes' bit, TST_MSK), else seated
 * before the altar and the meditation; then back outside where the party stood (MOD_OUTDOORS), the map in the view.
 */
export async function shrine(g: U4Game, view: ShrineView, loc: number): Promise<void> {
  const v = loc - FIRST_SHRINE;
  cameTo(g, v);
  if (!(g.s.runes & (1 << v))) {
    await tell(g, g.data.exe.shrine.lines.noRune);
    return;
  }
  pay(g, `d:shrine:${v}`, (t) => view.say(t)); // its shrine first entered (karma/engine.ts)
  const map = readShrineMap(g.data.files.get('SHRINE.CON'));
  // Ultima V's walk in Enhanced (the owner's, 2026-12-09): the shrine empty, the Avatar in at its foot and up to the
  // seat, and after the meditation back down and out. Retro seats the Avatar from the first, as 1985.
  const walks = enhanced(g);
  const at = (y: number): Uint8Array => {
    const m = map.slice();
    m[SEAT.y * 11 + SEAT.x] = FLOOR;
    if (y >= 0) m[y * 11 + SEAT.x] = AVATAR;
    return m;
  };
  const step = async (y: number): Promise<void> => {
    view.show(at(y));
    view.idle?.();
    view.idle?.();
    await g.p.sleep(STEP_MS);
  };
  view.show(walks ? at(-1) : map);
  playSetPiece(g, 'shrine'); // the shrine's tune as the meditation opens, the Apple II's (music.ts)
  try {
    await meditate(g, view, v, async () => {
      if (!walks) return;
      await g.p.sleep(EMPTY_MS);
      for (let y = FOOT; y >= SEAT.y; y--) await step(y);
    });
    if (walks) {
      for (let y = SEAT.y + 1; y <= FOOT; y++) await step(y);
      view.show(at(-1));
      await g.p.sleep(EMPTY_MS);
    }
  } finally {
    view.show(null);
    view.draw();
    view.panel();
  }
}
