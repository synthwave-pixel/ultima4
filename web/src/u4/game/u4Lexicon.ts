/**
 * u4Lexicon.ts
 *
 * Ultima IV's words (game/lexicon.ts): what its townsfolk answer to - every place's conversations' two words (the
 * TLKs, cut to four letters as C_A4B4 matches them) - the standard topics (D_2A90: name, look, job, health, join,
 * give, bye), the pubs' six topics (D_5F34: black stone, sextant...), the eight mantras (D_8322: a shrine's menu offers those
 * heard, whole), and the eight virtues (AVATAR.EXE's shrines' names); a new Avatar knows the virtues, which the gypsy's
 * reading named; and Lord British's topics (D_6FF0: truth, love, the abyss, the evil lords...). A word heard says one of
 * them as C_A4B4 matches a typed word (`matches`): by the first four letters, one shorter only whole - "beggars" is not
 * a beggar's BEG, nor "behind" Honor's BEH - not by Ultima V's rule (words.ts: any word beginning with the stub).
 */

import type { Lexicon } from '../../game/lexicon.ts';
import { key } from '../../game/words.ts';
import { readTalk } from '../data/talk.ts';
import type { U4Data } from './data.ts';
import type { U4Game } from './game.ts';
import { PLACE_FILES } from './town.ts';

/** The standard topics every townsman answers (D_2A90). */
export const STANDARD_TOPICS = ['name', 'look', 'job', 'health', 'join', 'give', 'bye'];

const cached = new WeakMap<U4Data, Lexicon>();

/** strnicmp(topic, typed, 4) == 0: the first four letters, a shorter topic the whole of it (C_A4B4). */
export function matches(topic: string, typed: string): boolean {
  const [a, b] = [`${topic.toLowerCase()}\0`.slice(0, 4), `${typed.toLowerCase()}\0`.slice(0, 4)];
  for (let i = 0; i < 4; i++) {
    if (a[i] !== b[i]) return false;
    if (a[i] === '\0') return true;
  }
  return true;
}

export function u4Lexicon(data: U4Data, more: readonly string[] = []): Lexicon {
  const had = cached.get(data);
  if (had && more.length === 0) return had;
  const answers = new Set<string>();
  for (const base of PLACE_FILES)
    for (const r of readTalk(data.files.get(`${base}.TLK`)))
      if (r) for (const k of [r.keyword1, r.keyword2]) if (key(k)) answers.add(key(k));
  const spaced = new Set(spacedKeywords(data).map(([k]) => key(k)));
  for (const w of [...STANDARD_TOPICS, ...data.exe.lbTopics, ...more]) answers.add(key(w));
  // The pubs' topics (D_5F34), by the four letters the Apple II's pubs match them on.
  for (const t of data.exe.shops.pub.topics) answers.add(key(t).slice(0, 4));
  for (const m of data.exe.shrine.mantras) answers.add(key(m));
  const virtues = data.exe.placeNames.slice(24, 32);
  for (const v of virtues) answers.add(key(v));
  // The Codex's two words nobody says whole (the Word of Passage, "infinity": the audit's O17), for Cheats' Add word -
  // answered whole only: no "veranda" or "infinite" heard says them.
  const whole = new Set([key(data.exe.codex.passage), key(data.exe.codex.infinity)]);
  for (const w of whole) answers.add(w);
  // A keyword with a space in it is said by the phrase it begins (learnSpaced): "ho eyo" is "HO E".
  const says = (word: string, heard: string): boolean =>
    whole.has(word) ? word === heard : spaced.has(word) ? heard.startsWith(word) : matches(word, heard);
  const lexicon: Lexicon = { answerable: () => answers, startingWords: virtues, says };
  if (more.length === 0) cached.set(data, lexicon);
  return lexicon;
}

/**
 * The one mantra 1985 has said only turned about: Humility's, which Magincia's ghost gives as pride's ("...is 'MUL'")
 * and Vesper's Gem as its opposite (a fact of the TLKs, pinned in shrine.test). Heard so, the word heard is kept as it
 * was said (the owner's: the shrine then offers it and Humility's own; the journal shows it as heard, never the
 * mantra). No other word or mantra is ever learnt turned about here (Goeth's words are words.ts's own rule).
 */
export const TURNED_MANTRA = 7;

/** Learn the turned mantra from what was said: the word heard whole, as it was said (game/words.ts Vocabulary.add). */
export function learnTurned(g: U4Game, text: string): void {
  const turned = turnedMantra(g.data);
  if (new RegExp(`(^|[^a-z])${turned}([^a-z]|$)`, 'i').test(text)) g.words.add(turned);
}

/** Humility's mantra turned about, as it was said. */
export const turnedMantra = (data: U4Data): string => [...data.exe.shrine.mantras[TURNED_MANTRA]].reverse().join('');

const spacedCache = new WeakMap<U4Data, [string, RegExp][]>();

/**
 * The townsfolk's keywords with a space within them (the PC's TLKs have one: Britain's child's "HO E", the first four
 * letters of the song), each with what says it - its words in turn, the last begun ("ho eyo"): 1985 matched a typed
 * line on four characters, the space among them.
 */
export function spacedKeywords(data: U4Data): [string, RegExp][] {
  let out = spacedCache.get(data);
  if (out) return out;
  out = [];
  for (const base of PLACE_FILES)
    for (const r of readTalk(data.files.get(`${base}.TLK`)))
      if (r)
        for (const k of [r.keyword1, r.keyword2]) {
          const words = k.trim().split(/ +/);
          if (words.length < 2 || !words.every((w) => /^[a-z]+$/i.test(w))) continue;
          const last = words.length - 1;
          out.push([k, new RegExp(`(?<![a-z])${words.map((w, i) => (i < last ? `${w}(?![a-z])` : `${w}[a-z']*`)).join('\\s+')}`, 'i')]);
        }
  spacedCache.set(data, out);
  return out;
}

/**
 * A keyword with a space in it learnt from what was said: the phrase it begins kept as one word, as it was said
 * (lower case), which the talk menu then offers for it - its words one at a time are no word of the game's.
 */
export function learnSpaced(g: U4Game, text: string): void {
  const flat = text.replace(/\s+/g, ' ');
  for (const [, re] of spacedKeywords(g.data)) {
    const m = re.exec(flat);
    if (m) g.words.add(m[0].toLowerCase());
  }
}
