/**
 * codex.ts
 *
 * The Chamber of the Codex below the Abyss's eighth altar (C_31F4, U4_END.C; the Apple's END.s), reached when that
 * altar is answered with Humility and the black stone (abyss.ts abyssAltar). The party is put aside and shown as one,
 * the key drawn in the view; then the Key of Three Parts, the Word of Passage (C_310F), the party of eight and every
 * virtue at 0 (partial Avatarhood in all eight) - else out to the Abyss's mouth. Then eleven questions, each answered
 * drawing one stroke of the Codex's symbol into the view without clearing it; the floor rumbles and the last question
 * is asked, its answer "infinity"; then the ending (C_3025). A question failed sends the party out (C_2F9D) to the
 * square its table gives (endText.ts returns: B2's Humility row on land), and the Abyss must be gone down again.
 *
 * The port's (docs/u4-endgame-audit.md, the owner's answers in section 8): the Word built from the syllables heard -
 * three lists in turn, each of the syllables the party has heard (the journal's), the order the player's (2(a)); the
 * eleven answered from one list of the eight virtues and the three principles; Classic one try at each (the Apple's),
 * Story and Modern three (the PC's) (4(a)). B never throws the party out: at the list of answers it does nothing, at
 * the Word's lists it rubs out the last syllable picked - but where no syllable has been heard at all, B is 1985's
 * empty answer, a wrong try, so no party is held for ever. Start or Select at the chamber's menus opens the Pause menu
 * (its Cheats' Add word can give the Word), its saving grey: the party is put aside here. Keyboard input types every
 * answer, the Word compared whole (both versions), the rest on four letters (the Apple's, as the shrines). Thrown out,
 * Britannia's creatures and things come back as they were (B1: 1985's PC left the Abyss's in their place, the ship the
 * party came in gone). The pictures are 1985's own (KEY7, HONESTY ... COURAGE), laid into the view as scenes (toned in
 * Remastered, as the story's are), and drawn again by the play screen's every redraw while the party is here (play.ts
 * refresh: drawChamber).
 */

import { chooseTwoColumns, type Item } from '../../game/menu.ts';
import { readLookPicture, readPicture } from '../data/pictures.ts';
import { lookOf, lookPart, lookPicture, upgradeRune } from '../ui/lookPictures.ts';
import { promptKey } from './keyboardPad.ts';
import type { Indexed } from '../data/shapes.ts';
import { asResource } from '../ui/titlePicture.ts';
import { runeLetter, syllables } from '../data/codexText.ts';
import type { U4Data } from './data.ts';
import type { U4Game } from './game.ts';
import { playSetPiece } from './music.ts';
import { noAura } from './aura.ts';
import { voiceView } from './abyss.ts';
import { ITEM } from './search.ts';
import { boxed, matches, paragraph, readWord, rubOut } from './talk.ts';
import * as speech from '../../game/speech.ts';
import type { UseView } from './use.ts';
import { playEffect } from '../audio/effects.ts';
import { logFit } from './logFit.ts';
import { shakeView } from './sounding.ts';
import { knownInk } from './karma/tint.ts';
import {
  FADE_HOLD_MS,
  FADE_MS,
  KEY_FLASH_MS,
  WHITE_PEAK_MS,
  interiorOf,
  keyArms,
  STARS_VIEW,
  starsShown,
  viewMask,
  type CodexStarsEvent,
} from './codexStars.ts';
import { corridorOf, drawStoneWall } from './corridorView.ts';
import { isEighth } from './karma/engine.ts';

/** The chamber's own: the party's size put aside (D_8CCA), the pictures in the view since it was last cleared. */
interface Chamber {
  was: number;
  pictures: string[];
  /**
   * Remastered's vision in the stars (codexStars.ts), from the Key of Three Parts on: the Abyss's corridor behind the
   * key and the strokes until infinity is answered (the view then all stars), the key's arms lit as the Word is said,
   * and the strokes so far as the view's mask, told the screen at each answer. Null in every other look.
   */
  stars: { strokes: Uint8Array; corridor: boolean; keyLit: number; door?: boolean } | null;
}
const chambers = new WeakMap<U4Game, Chamber>();

/** Whether the party is in the Codex's chamber (its size put aside, the view the chamber's). */
export const inChamber = (g: U4Game): boolean => chambers.has(g);

/** u_delay's unit, as the port paces it. */
const UNIT_MS = 250;
const wait = (g: U4Game, units: number): Promise<void> => g.p.sleep(units * UNIT_MS);

/** The view's square on the screen (1985's, both looks). */
const VIEW = [8, 8, 0xb7, 0xb7] as const;
/** D_0BF0/D_0BFE's row for the key, the Word, the party and the virtues: the Abyss's mouth. */
const MOUTH = 12;
/** D_1E98[151 + v]: the virtues' names. */
const NAMES = 151;
/** u4_gets' 15 letters. */
const LETTERS = 15;
/** D_0BF0/D_0BFE's row for "infinity" failed: beside Lord British's castle. */
const LAST_QUESTION = 11;
/** The letters spelt at most: INFINITY's eight. */
const MOST_LETTERS = 8;
/** The virtues, Honesty's first. */
const EIGHT = [0, 1, 2, 3, 4, 5, 6, 7];
/** The ending's: the voice's pages before the vertigo; the stone circle's picture among exe.end.pictures. */
const VOICE_PAGES = 6;
/** The voice's box's rows (the Dialog setting's Play): from the view's third text row down to just above the answers' list. */
const VOICE_ROWS = 11;
/**
 * Remastered's six pages beside the infinity (the owner's, 2026-12-13): right of the view, the first at the top, each
 * a line lower than the last, the words in a column clear of the screen's edge; the rows down to the screen's foot.
 */
const BESIDE = { left: 24, width: 15 } as const;
const BESIDE_ROWS = 24;
/** end.pictures' Key of Three Parts, shown as the chamber opens. */
const KEY = 11;
const STONE_CIRCLE = 12;
/** How long the congratulations stand before a press goes back to the title (Ultima V's 0x40 ticks). */
const MOMENT_MS = 1500;

/**
 * A picture's part in the view, as a picture resource (Effects.image's), its black see-through (Gra_16 plots only its
 * lit pixels): read once a picture.
 */
const inView = new WeakMap<U4Data, Map<string, Uint8Array>>();
const ownParts = new WeakMap<Indexed, { res: Uint8Array; colours: Uint32Array }>();
function viewPart(g: U4Game, name: string): Uint8Array | { res: Uint8Array; colours: Uint32Array } {
  let byName = inView.get(g.data);
  if (!byName) inView.set(g.data, (byName = new Map<string, Uint8Array>()));
  // (The look's: the CGA's own in the CGA look, readLookPicture.)
  const key = `${name}:${g.options.tiles}`;
  let out = byName.get(key);
  // A machine's own (the C64's, the Apple's: lookPictures.ts), in its colours.
  const own = lookPicture(g.data.files, name, g.options.tiles);
  if (lookOf(own)) {
    let part = ownParts.get(own);
    if (!part) ownParts.set(own, (part = lookPart(own, g.options.tiles, VIEW)));
    return part;
  }
  if (!out) {
    const p = readLookPicture(g.data.files, name, g.options.tiles);
    const [w, h] = [VIEW[2] - VIEW[0] + 1, VIEW[3] - VIEW[1] + 1];
    const part: Indexed = { width: w, height: h, pixels: new Uint8Array(w * h), palette: p.palette };
    for (let y = 0; y < h; y++)
      part.pixels.set(p.pixels.subarray((VIEW[1] + y) * p.width + VIEW[0], (VIEW[1] + y) * p.width + VIEW[0] + w), y * w);
    byName.set(key, (out = asResource([part], [part.pixels.map((c) => (c ? 0 : 1))])));
  }
  return out;
}

/**
 * Gra_16: a picture's lit pixels over the view as it is (its black leaves what is there) - drawn as a scene, toned in
 * Remastered as the story's pictures are (the owner's, 2026-11-26), the EGA's own in every other look.
 */
function plot(g: U4Game, name: string): void {
  const part = viewPart(g, name);
  if (part instanceof Uint8Array) g.p.fx.image(part, 0, VIEW[0], VIEW[1], 0, 'scene');
  else g.p.fx.image(part.res, 0, VIEW[0], VIEW[1], 0, undefined, undefined, undefined, part.colours);
}

/** The view as the chamber has it: cleared, and every picture since then plotted again in order. */
export function drawChamber(g: U4Game): void {
  const d = g.draw;
  d.pen = 0;
  d.fill(...VIEW);
  const stars = chambers.get(g)?.stars;
  // Behind the key and the vision's first steps, an empty stone chamber: a plain wall, untinted (the owner's, 2026-12-13).
  const art = stars?.corridor ? corridorOf(g) : null;
  if (art) drawStoneWall(g, art, stars?.door);
  // A closed menu's box is gone with the view drawn again: its words are no longer redrawn over the stars.
  if (stars) d.chromeBox?.(null);
  for (const name of chambers.get(g)?.pictures ?? []) plot(g, name);
  // The voice's box, where it is up, over the view drawn again (a syllable picked, an answer chosen, under it).
  speech.redrawBox(g);
}

/** Gra_16 in the chamber: the picture drawn over the view, and kept for its redraws. */
function show(g: U4Game, name: string): void {
  chambers.get(g)?.pictures.push(name);
  plot(g, name);
}

/** The vision in the stars told `e`, once it has begun (Remastered). */
function tell(g: U4Game, e: CodexStarsEvent): void {
  if (chambers.get(g)?.stars) g.p.fx.codexStars?.(e);
}

/** The vision over, its stars gone and the corridor with them: at the return home, and every way out of the chamber. */
function endStars(g: U4Game): void {
  const ch = chambers.get(g);
  if (!ch?.stars) return;
  g.p.fx.codexStars?.({ kind: 'end' });
  ch.stars = null;
}

/** The Key of Three Parts' arms (keyArms), read once. */
const armsOf = new WeakMap<U4Data, Uint8Array[]>();

/** The key's first `n` arms lit, as the Word is said (Remastered; the owner's, 2026-12-13): told when it changes. */
function lightKey(g: U4Game, n: number): void {
  const stars = chambers.get(g)?.stars;
  n = Math.min(3, n);
  if (!stars || stars.keyLit === n) return;
  stars.keyLit = n;
  let arms = armsOf.get(g.data);
  if (!arms) armsOf.set(g.data, (arms = keyArms(viewMask(readPicture(g.data.files, g.data.exe.end.pictures[KEY], 'ega')))));
  const lit = new Uint8Array(STARS_VIEW.w * STARS_VIEW.h);
  for (const arm of arms.slice(0, n)) arm.forEach((v, i) => (lit[i] |= v));
  tell(g, { kind: 'key', lit, n });
}

/** Gra_10: the view cleared. */
function clearView(g: U4Game): void {
  const ch = chambers.get(g);
  if (ch) ch.pictures = [];
  drawChamber(g);
}

/** The games the chamber has sent out, till the play screen asks (sentOutOfChamber). */
const sentOut = new WeakSet<U4Game>();

/**
 * Whether the party came out of the dungeon sent out of the Codex's chamber (sendOut), asked once: not saved there, as
 * a dungeon left is (the owner's, 2026-12-13: harsh) - the last save the Abyss's last level's, the altar a step away.
 */
export function sentOutOfChamber(g: U4Game): boolean {
  return sentOut.delete(g);
}

/**
 * C_2F9D: out of the chamber to Britannia, at the square of `row` of D_0BF0/D_0BFE - the size put back, on foot, the
 * light out, no spell at work - and Britannia's creatures and things back as the party left them (B1).
 */
export function sendOut(g: U4Game, row: number): void {
  sentOut.add(g);
  const s = g.s;
  [s.x, s.y] = g.data.exe.end.returns[row];
  s.size = chambers.get(g)?.was ?? s.size;
  endStars(g);
  chambers.delete(g);
  s.location = 0;
  s.flying = 0;
  g.gallop = false; // U4_END.C: D_95C6 = 0
  g.aura = noAura();
  g.monsters = g.outMonsters;
  g.dungeon = null;
  g.town = null;
}

/**
 * C_310F's tries: Classic one (the Apple's), Story and Modern three (the PC's), "I ask again" between - its waits
 * before and after (C_310F's 1 and 2; the last question's none and 3, U4_END.C:234-235).
 */
async function tries(
  g: U4Game,
  view: UseView,
  ask: (again: boolean) => Promise<boolean>,
  [before, after]: [number, number] = [1, 2],
): Promise<boolean> {
  const n = g.options.rules === 'classic' ? 1 : 3;
  for (let i = 0; i < n; i++) {
    if (i > 0) {
      if (before) await wait(g, before);
      // The voice's: with Play in its box, held till A is pressed, so it is read before the question comes again (the
      // owner's, 2026-12-13); in the log, 1985's wait.
      const notPure = g.data.exe.end.codex.notPure;
      if (speech.speechOn(g)) await voice(g, view, notPure, true);
      else {
        view.say(notPure);
        // Remastered: read with a key, as the box's is (the owner's, 2026-12-13); 1985's wait else.
        if (starsShown(g)) await goOn(g, () => aKey(g));
        else await wait(g, after);
      }
    }
    if (await ask(i > 0)) return true;
    void playEffect(g, 'codexWrong'); // (the owner's, 2026-12-13)
  }
  return false;
}

/** A line typed (Keyboard input): Escape asks for it again; an empty line is an answer, a wrong one. */
async function typed(g: U4Game): Promise<string> {
  for (;;) {
    const t = await readWord(g, '', LETTERS);
    if (t !== null) return t;
  }
}

/** The log's text window. */
const LOG = 2;

/** Picks shown in the scroll as they are made, as 1985 echoed the letters typed; a number, that many rubbed out. */
function typeIn(g: U4Game, text: string | number): void {
  const t = g.text;
  const was = t.current;
  t.select(LOG);
  if (typeof text === 'number') rubOut(g, text);
  else g.print(text);
  t.select(was);
}

/** A list of picks as it stands: its lines, the line that ends the word (Done), the line that is it whole, and whether it is full (the bar on Done). */
interface Picks {
  items: Item[];
  done?: number;
  whole?: number;
  full?: boolean;
  /** The line the cursor starts on (the answer marked, `marked`), else the first. */
  at?: number;
}

/**
 * An answer the party knows, marked (the owner's, 2026-12-11): the line in the ink of a deed that raised the karma
 * (karma/tint.ts, the Standard look's) and the cursor started on it - the Word's next syllable heard in Story and
 * Modern, every answer in Story. Classic marks nothing, as 1985.
 */
function marked(g: U4Game, item: Item): Item {
  const ink = knownInk(g);
  return ink === undefined ? item : { ...item, colour: ink };
}

/** Whether Story or Modern marks the Word (its syllables heard), and Story alone the riddles and the last answer. */
const marksWord = (g: U4Game): boolean => g.options.rules !== 'classic';
const marksAll = (g: U4Game): boolean => g.options.rules === 'story';

/**
 * A word picked from a short list in a box low in the view, the view's pictures in sight above it (Ultima V's two
 * columns, as its shrines): each pick typed into the scroll as made, B rubbing out the last. The list is made afresh
 * for each pick (`menu`: a word added from the Pause menu's Cheats is offered once B has come back to it). The word
 * ends at the line `done`, or chosen whole at the line `whole`, or once it is `length` letters. The word, or null
 * where B came with nothing picked.
 */
async function spell(
  g: U4Game,
  view: UseView,
  title: string,
  menu: (picked: string) => Picks,
  length?: number,
  picked?: (n: number) => void,
): Promise<string | null> {
  const picks: string[] = [];
  for (;;) {
    picked?.(picks.length);
    const word = picks.join('');
    const { items, done, whole, full, at } = menu(word);
    const i = await chooseTwoColumns(g, `${title}${word ? ` ${word}` : ''}`, items, full && done !== undefined ? done : (at ?? 0));
    view.draw();
    if (i < 0) {
      const last = picks.pop();
      if (last === undefined) return null;
      typeIn(g, last.length);
      continue;
    }
    if (i === done) {
      typeIn(g, '\n');
      return word;
    }
    if (i === whole) {
      typeIn(g, `${items[i].label}\n`);
      return items[i].label;
    }
    picks.push(items[i].label);
    picked?.(picks.length);
    typeIn(g, items[i].label);
    if (length !== undefined && picks.join('').length >= length) {
      typeIn(g, '\n');
      return picks.join('');
    }
  }
}

/**
 * The Word of Passage answered: by controller three lists in turn of the syllables heard, read from the journal for
 * each list (each titled with the word so far; B rubs out the last, and with nothing picked reads them again - with
 * none heard at all, it is the empty answer); typed in Keyboard input.
 */
async function wordAnswered(g: U4Game, view: UseView): Promise<string> {
  g.p.flushKeys(); // (as answered)
  if (g.options.input !== 'controller') return typed(g);
  const parts = syllables(g.data.exe.codex.passage);
  const heard = (): number[] => [...new Set(g.journal.syllables)].filter((i) => i >= 0 && i < parts.length).sort((a, b) => a - b);
  /** The syllable that comes next after `picked`, where what is picked so far is the Word's start; else -1. */
  const next = (picked: string): number => {
    for (let k = 0; k < parts.length; k++) if (parts.slice(0, k).join('') === picked) return k;
    return -1;
  };
  const lines = (picked: string): Picks => {
    const h = heard();
    if (!h.length) return { items: [{ label: 'None heard', enabled: false }] };
    // The next syllable marked where it was heard (the journal's): only a syllable heard is offered at all.
    const k = marksWord(g) ? next(picked) : -1;
    const at = h.indexOf(k);
    const items = h.map((i, n) => (n === at ? marked(g, { label: parts[i] }) : { label: parts[i] }));
    return at < 0 ? { items } : { items, at };
  };
  for (;;) {
    // Each syllable said lights an arm of the key (Remastered), each rubbed out puts one out.
    const word = await spell(g, view, 'Word:', lines, parts.join('').length, (n) => lightKey(g, n));
    if (word !== null) return word;
    if (!heard().length) return '';
  }
}

/**
 * The voice's words (the owner's, 2026-12-13): with the Dialog setting's Play, in the play area's box across the top
 * of the view, as a shrine's visions are (shrine.ts vision) - the narration and the answers given the log's; with Log,
 * the log's, as 1985 printed them. `read`: a page, read with a key (the box's arrow; in the log, aKey); else the box
 * left up while the answer is chosen below it, put away by voiceDone.
 */
export async function voice(
  g: U4Game,
  view: UseView,
  text: string,
  read: boolean,
  column?: { left: number; top: number; width: number },
): Promise<void> {
  if (!speech.speechOn(g)) {
    view.say(text);
    if (read) await aKey(g);
    return;
  }
  // No one in the view to keep clear of: the box as deep as the answers' list low in the view leaves room for, so a
  // question is whole as it is answered.
  speech.speakFrom(g, column ? { dx: 0, dy: 0, rows: BESIDE_ROWS - column.top, column } : { dx: 0, dy: 0, rows: VOICE_ROWS });
  speech.begin(g);
  await boxed(g, [paragraph(text)]);
  g.words.learn(g, text);
  if (!read) return speech.listen(g);
  await speech.end(g, true);
  speech.speakFrom(g, null);
}

/** The voice's box put away, its question answered. */
export async function voiceDone(g: U4Game): Promise<void> {
  if (!speech.speechOn(g)) return;
  await speech.end(g, false);
  speech.speakFrom(g, null);
}

/** The eleven's answers: the virtues, then the principles, capitalised as the virtues are. */
function answers(g: U4Game): string[] {
  const exe = g.data.exe;
  return [...exe.names.slice(NAMES, NAMES + 8), ...exe.codex.principles.map((p) => p.charAt(0).toUpperCase() + p.slice(1))];
}

/** Question `q` answered, right or not: one list of the eleven (B does nothing), or typed (four letters). */
async function answered(g: U4Game, view: UseView, q: number): Promise<boolean> {
  const all = answers(g);
  g.p.flushKeys(); // (no press made while the voice spoke: a play-test of 2026-12-13)
  if (g.options.input !== 'controller') {
    const t = await typed(g);
    return t !== '' && matches(all[q], t);
  }
  for (;;) {
    const mark = marksAll(g);
    const i = await chooseTwoColumns(
      g,
      'Answer',
      all.map((label, n) => (mark && n === q ? marked(g, { label }) : { label })),
      mark ? q : 0,
    );
    view.draw();
    if (i < 0) continue;
    view.say(all[i]);
    return i === q;
  }
}

/** shakefx: the view shaken (sounding.ts shakeView), the stars moved with it, to the quake's clicks. */
async function shake(g: U4Game): Promise<void> {
  void playEffect(g, 'quake'); // the clicks as the lines scroll (Gra_03, Gra_04)
  await shakeView(g, (dy) => tell(g, { kind: 'shake', dy }));
}

/**
 * C_2F7E: a key (the port's: no time limit, O9) - the view kept as it is meanwhile, and in Enhanced Ultima V's cursor
 * turning at the log's end (promptKey): without it a page looked hung (a play-test of 2026-12-09).
 */
/**
 * The chamber waiting for a key to go on (Remastered's, after a line said: the owner's, 2026-12-13): A or any key, as
 * speech.waitsForKey is the box's (the tests' scripts press it).
 */
const goingOn = new WeakSet<U4Game>();
export const waitsToGoOn = (g: U4Game): boolean => goingOn.has(g);
async function goOn(g: U4Game, wait: () => Promise<void>): Promise<void> {
  goingOn.add(g);
  try {
    await wait();
  } finally {
    goingOn.delete(g);
  }
}

async function aKey(g: U4Game): Promise<void> {
  g.p.flushKeys();
  await promptKey(g, () => {});
}

/**
 * The last answer: by controller spelt from the letters the runes have shown (each virtue at 0's rune, INFINITY's
 * letters - I, N, F, T, Y - in the virtues' order), up to eight picks, each shown in the list's title as made, and
 * Done; "infinity" itself first where it is known whole (Cheats' Add word). B rubs out the last letter. Typed in
 * Keyboard input.
 */
async function infinityAnswered(g: U4Game, view: UseView): Promise<string> {
  g.p.flushKeys(); // (as answered)
  if (g.options.input !== 'controller') return typed(g);
  if (g.options.rules !== 'classic') return infinityChosen(g, view);
  const codex = g.data.exe.codex;
  const letters = [...new Set(EIGHT.filter((v) => isEighth(g, v)).map((v) => runeLetter(codex, v)))];
  const menu = (picked: string): Picks => {
    // Known whole now (Cheats' Add word, from the Pause menu over this list): offered first.
    const whole = g.words.forStub(codex.infinity, true);
    const full = picked.length >= MOST_LETTERS;
    const items: Item[] = [...(whole ? [{ label: whole }] : []), ...letters.map((label) => ({ label, enabled: !full })), { label: 'Done' }];
    // Story's mark: the next letter of the answer while what is picked is its start, Done once it is whole.
    const answer = codex.infinity.toUpperCase();
    const so = picked.toUpperCase();
    let at = -1;
    if (marksAll(g) && answer.startsWith(so)) {
      at =
        so === answer ? items.length - 1 : items.findIndex((it, n) => n >= (whole ? 1 : 0) && it.label.toUpperCase() === answer[so.length]);
    }
    if (at >= 0) items[at] = marked(g, items[at]);
    return { items, done: items.length - 1, full, ...(whole ? { whole: 0 } : {}), ...(at >= 0 ? { at } : {}) };
  };
  for (;;) {
    const word = await spell(g, view, 'Answer:', menu);
    if (word !== null) return word;
  }
}

/**
 * Story's and Modern's last answer by controller (the owner's, 2026-12-11): one of six words, each one a player could
 * believe of what the three principles join into - the answer among a world, a teaching, a foe and a home - rather
 * than spelt; Story marks the answer and starts the cursor on it. B asks again (nothing lost); the word chosen is typed
 * into the scroll, as a spelt one is.
 */
const LAST_WORDS = ['Sosaria', 'Karma', '', 'Eternity', 'Home', 'Mondain'];
/** The port's line where the last answer sends the party Home or to Mondain (the owner's words, 2026-12-13). */
const EMPTY_INSIDE = 'You feel... empty inside, that you missed something...\n';

async function infinityChosen(g: U4Game, view: UseView): Promise<string> {
  const word = g.data.exe.codex.infinity;
  const answer = word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
  const at = LAST_WORDS.indexOf('');
  const words = LAST_WORDS.map((w) => w || answer);
  const mark = marksAll(g);
  for (;;) {
    const i = await chooseTwoColumns(
      g,
      'Answer:',
      words.map((label, n) => (mark && n === at ? marked(g, { label }) : { label })),
      mark ? at : 0,
    );
    view.draw();
    if (i < 0) continue;
    typeIn(g, `${words[i]}\n`);
    return words[i];
  }
}

/**
 * Where the last answer, wrong, sends the party (D_0BF0/D_0BFE's row): beside Lord British's castle, as 1985; but in
 * Story and Modern (the owner's, 2026-12-13) Mondain to the volcanic isle, at the Abyss's mouth (the skull's square is
 * the sea's), and Home to where the game began - the start of the Avatar's virtue, their class (newGame.ts: the rows
 * for the eight virtues are TITLE.EXE's starts).
 */
function wrongWay(g: U4Game, answer: string): number {
  if (g.options.rules === 'classic' || !answer) return LAST_QUESTION;
  if (matches('mondain', answer)) return MOUTH;
  if (matches('home', answer)) return g.s.members[0].cls & 7;
  return LAST_QUESTION;
}

/**
 * C_3025: the ending - four shakes; the infinity symbol (Gra_17's RUNE_5) in the view and the voice's six pages; the
 * view dark and the vertigo; the circle of stones (STONCRCL) and its three pages; the congratulations with the moves.
 * Each page waits for a key (the Apple's; the PC's a time or a key, O9). 1985 then looped for ever, nothing saved; the
 * port's next press, once the last page has had a moment, goes back to the title (decision 6(a), as Ultima V's
 * story.ts proclamation) - the save as it last was, on the Abyss's last level.
 */
async function ending(g: U4Game, view: UseView): Promise<void> {
  const end = g.data.exe.end;
  const symbol = (): void => {
    clearView(g);
    // (The Upgrade's own, rune_0, in the VGA look: upgradeRune.)
    show(g, upgradeRune(g.data.files, g.options.tiles, 'symbol') ?? end.symbol);
    const outline = viewMask(readPicture(g.data.files, end.symbol, 'ega'));
    // The log's words hidden under it where the voice speaks in its box (the owner's, 2026-12-13); kept where they are its.
    tell(g, { kind: 'infinity', outline, interior: interiorOf(outline, STARS_VIEW.w, STARS_VIEW.h), quietLog: speech.speechOn(g) });
    playSetPiece(g, 'infinity'); // the Fanfare, played through, then Rule Britannia (music.ts)
  };
  if (chambers.get(g)?.stars) {
    // Remastered: Infinity's white over the whole screen, the Codex turned to the infinity under it at its peak (the
    // owner's, 2026-12-13); the shakes then, the infinity in the view.
    await g.p.sleep(WHITE_PEAK_MS);
    symbol();
    await wait(g, 2);
    for (let n = 0; n < 4; n++) await shake(g);
  } else {
    await wait(g, 2);
    for (let n = 0; n < 4; n++) await shake(g);
    await wait(g, 3);
    symbol();
  }
  await wait(g, 3);
  const beside = !!chambers.get(g)?.stars;
  for (const [i, text] of end.ending.slice(0, VOICE_PAGES).entries())
    await voice(g, view, text, true, beside ? { ...BESIDE, top: 1 + i } : undefined);
  // Their boxes, beside the view, were framed over the screen's own frame (speech.ts frameBox), which putting them away
  // does not draw again: the screen laid out again, the log kept, while the stars still cover it (the owner's, 2026-12-13).
  if (beside) await g.play.relayout?.();
  // Home again: the stars into the black, held a moment; then, in Remastered, a story page out of it - the view and the
  // voice's pages beside it, from the top, each a line lower, no frame and no log where the box speaks (the owner's,
  // 2026-12-13: the plain screen read as sent back to Britannia). 1985's plain screen else.
  let top = 0;
  const story = beside;
  if (story) {
    tell(g, { kind: 'fade' });
    await g.p.sleep(FADE_MS + FADE_HOLD_MS);
    clearView(g);
    tell(g, { kind: 'story', quietLog: speech.speechOn(g) });
  } else {
    endStars(g);
    clearView(g);
  }
  const told = async (text: string, read: boolean): Promise<void> => {
    if (story) return voice(g, view, text, read, { ...BESIDE, top: ++top });
    view.say(text);
    if (read) await aKey(g);
  };
  await told(end.ending[VOICE_PAGES], true);
  show(g, end.pictures[STONE_CIRCLE]);
  for (const text of end.ending.slice(VOICE_PAGES + 1)) await told(text, true);
  // (Its first word one letter longer than the log is wide with its mark: fitted, logFit.ts.)
  await told(logFit(`${end.congratulations[0]}${g.s.moves}${end.congratulations[1]}`), false);
  await g.p.sleep(MOMENT_MS);
  await aKey(g);
  if (typeof location !== 'undefined') location.reload();
  for (;;) await g.p.waitKey(() => {});
}

/** C_31F4: into the Codex's chamber, from the eighth altar answered. */
export async function codexChamber(g: U4Game, use: UseView): Promise<void> {
  const s = g.s;
  const end = g.data.exe.end;
  const c = end.codex;
  const view = voiceView(g, use);
  const say = (t: string): void => view.say(t);
  chambers.set(g, { was: s.size, pictures: [], stars: null });
  s.size = 1;
  // Start or Select at the chamber's menus: the Pause menu (game/input.ts menuKey), till the party leaves the chamber.
  const playWas = g.play;
  if (use.pause)
    g.play = {
      ...playWas,
      pause: async () => {
        tell(g, { kind: 'hidden', on: true });
        try {
          await use.pause?.();
        } finally {
          // The Look or the Interface changed from Remastered at the Pause menu: the vision is over.
          if (starsShown(g)) tell(g, { kind: 'hidden', on: false });
          else endStars(g);
        }
      },
    };
  /**
   * C_2F9D after a wait: out to the square of `row`. Remastered waits for a key to go on instead, the line before it
   * read (the owner's, 2026-12-13) - unless `read` already.
   */
  const out = async (row: number, read = false): Promise<void> => {
    if (!starsShown(g)) await wait(g, 5);
    else if (!read) await goOn(g, () => aKey(g));
    await voiceDone(g); // a box the voice left up ("not granted"), put away
    sendOut(g, row);
    view.panel();
  };
  /** C_3010: "Passage is not granted." and out to the mouth. */
  const notGranted = async (): Promise<void> => {
    // Remastered: read with a key (the box's page, with Play).
    const read = starsShown(g);
    if (read) await goOn(g, () => voice(g, view, c.notGranted, true));
    else await voice(g, view, c.notGranted, false);
    await out(MOUTH, read);
  };
  try {
    view.panel();
    clearView(g);
    say(c.darkness);
    // The empty chamber quiet, the dungeon's tune gone with the darkness (the owner's, 2026-12-13).
    playSetPiece(g, 'emptyChamber');
    // Remastered: a key to go on, after the darkness and after the key used (the owner's, 2026-12-13); 1985's waits else.
    if (starsShown(g)) await goOn(g, () => aKey(g));
    else await wait(g, 4);
    // Remastered's vision begun: the key over the Abyss's corridor, its arms to light as the Word is said.
    if (starsShown(g)) {
      chambers.get(g)!.stars = { strokes: new Uint8Array(STARS_VIEW.w * STARS_VIEW.h), corridor: true, keyLit: 0 };
      g.p.fx.codexStars?.({ kind: 'start' });
      clearView(g);
    }
    show(g, end.pictures[KEY]);
    if (![ITEM.keyC, ITEM.keyT, ITEM.keyL].every((b) => s.items & (1 << b))) {
      say(c.noKey);
      return await out(MOUTH);
    }
    say(c.useKey);
    if (starsShown(g)) await goOn(g, () => aKey(g));
    else await wait(g, 3);
    if (!starsShown(g)) say(c.voice); // Remastered shows who speaks without it (the owner's, 2026-12-13)
    void playEffect(g, 'codexVoice');
    const passage = g.data.exe.codex.passage.toLowerCase();
    const word = await tries(g, view, async () => {
      await voice(g, view, c.word, false);
      const right = (await wordAnswered(g, view)).toLowerCase() === passage;
      await voiceDone(g);
      if (!right) lightKey(g, 0);
      else if (g.options.input !== 'controller') {
        // Typed whole: the arms lit one after the other.
        for (let n = 1; n <= 3; n++) {
          lightKey(g, n);
          await wait(g, 2);
        }
      }
      return right;
    });
    if (!word) return await notGranted();
    if (chambers.get(g)!.was !== 8) {
      say(c.notEight);
      if (starsShown(g)) await goOn(g, () => aKey(g));
      else await wait(g, 8);
      return await notGranted();
    }
    if (EIGHT.some((v) => !isEighth(g, v))) {
      say(c.notReady);
      return await notGranted();
    }
    // Remastered: a door in the stone as passage is granted, the room no longer empty (the owner's, 2026-12-13).
    const vision = chambers.get(g)?.stars;
    if (vision) {
      vision.door = true;
      drawChamber(g);
    }
    // The shrine tune, looped, begun with the grant (the owner's, 2026-12-13); the Upgrade's silence (music.ts).
    playSetPiece(g, 'chamber');
    // The voice's (the box's, with Play: the owner's, 2026-12-13); in Remastered read with a key, then the lit key's
    // strobe a second before it goes.
    if (vision) {
      await goOn(g, () => voice(g, view, c.granted, true));
      tell(g, { kind: 'keyFlash' });
      void playEffect(g, 'codexKey'); // a twister's rush with it (the owner's, 2026-12-13)
      await g.p.sleep(KEY_FLASH_MS);
    } else {
      await voice(g, view, c.granted, false);
      await wait(g, 5);
      await voiceDone(g);
    }
    lightKey(g, 0);
    clearView(g);
    for (let q = 0; q < 11; q++) {
      await wait(g, 2);
      // Remastered asks without the label, the voice's question its own (the box's, with Play); the classic look keeps it.
      if (!starsShown(g)) say(c.asks);
      await wait(g, 2);
      const right = await tries(g, view, async () => {
        await voice(g, view, end.questions[q], false);
        const right = await answered(g, view, q);
        await voiceDone(g);
        return right;
      });
      if (!right) {
        await wait(g, 1);
        say(c.notComplete);
        return await out(q);
      }
      show(g, end.pictures[q]);
      const stars = chambers.get(g)!.stars;
      if (stars) {
        viewMask(readPicture(g.data.files, end.pictures[q], 'ega')).forEach((v, i) => (stars.strokes[i] |= v));
        tell(g, { kind: 'answer', q, strokes: stars.strokes.slice() });
        // Heard with it: the answer's own sound (soundMap.ts codexFlash; the owner's, 2026-12-13).
        void playEffect(g, 'codexFlash', q);
      }
      if (q === 7) {
        await wait(g, 3);
        // The voice's too (the box's, with Play): in Remastered read with a key (the owner's, 2026-12-13); else up as
        // long as the log's line waited.
        if (starsShown(g)) await goOn(g, () => voice(g, view, c.versed, true));
        else {
          await voice(g, view, c.versed, false);
          await wait(g, 5);
          await voiceDone(g);
        }
      }
    }
    say(c.rumbles);
    await shake(g);
    await shake(g);
    // Remastered: a key to go on once the floor is still (the owner's, 2026-12-13); 1985's wait else.
    if (starsShown(g)) await goOn(g, () => aKey(g));
    else await wait(g, 5);
    // Above the din: the narration the log's, what the voice asks a page of its own (the box's, with Play).
    const [din, ...asks] = c.din.split('\n\n');
    // With the voice in its box, the log hidden from its question through Infinity's (the owner's, 2026-12-13).
    const quiet = speech.speechOn(g);
    if (quiet) tell(g, { kind: 'quietLog', on: true });
    if (speech.speechOn(g) && asks.length) {
      say(din);
      await voice(g, view, asks.join('\n\n'), true);
    } else {
      say(c.din);
      await aKey(g);
    }
    const infinity = g.data.exe.codex.infinity.toLowerCase();
    let last = '';
    const known = await tries(
      g,
      view,
      async (again) => {
        await voice(g, view, again ? c.wholeAgain : c.whole, false);
        const t = (last = await infinityAnswered(g, view));
        await voiceDone(g);
        return g.options.input === 'controller' ? t.toLowerCase() === infinity : t !== '' && matches(infinity, t);
      },
      [0, 3],
    );
    if (!known) {
      // The log back for the way out; where Infinity is right it stays hidden through the flash, the infinity's own
      // quiet (its event) taking over (the owner's, 2026-12-13).
      if (quiet) tell(g, { kind: 'quietLog', on: false });
      await wait(g, 1);
      say(c.notUniverse);
      const row = wrongWay(g, last);
      await out(row);
      // Sent Home or to Mondain rather than to the end (Story and Modern): the world drawn again, through a moongate's
      // sound, and a line that something was missed, read with a key (the owner's, 2026-12-13).
      if (row !== LAST_QUESTION) {
        view.draw();
        await playEffect(g, 'moongate');
        say(EMPTY_INSIDE);
        await goOn(g, () => aKey(g));
      }
      return;
    }
    tell(g, { kind: 'whole' });
    const stars = chambers.get(g)?.stars;
    if (stars) stars.corridor = false;
    await ending(g, view);
  } finally {
    g.play = playWas;
    endStars(g);
  }
}
