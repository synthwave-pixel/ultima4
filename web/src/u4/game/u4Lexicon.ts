/**
 * u4Lexicon.ts
 *
 * Ultima IV's words (game/lexicon.ts): what its townsfolk answer to - every place's conversations' two words (the
 * TLKs, cut to four letters as C_A4B4 matches them) - the standard topics (D_2A90: name, look, job, health, join,
 * give, bye), the pubs' six topics (D_5F34: black stone, sextant...), the eight mantras (D_8322: a shrine's menu offers those
 * heard, whole), and the eight virtues (AVATAR.EXE's shrines' names); a new Avatar knows the virtues, which the gypsy's
 * reading named; and Lord British's topics (D_6FF0: truth, love, the abyss, the evil lords...).
 */

import type { Lexicon } from '../../game/lexicon.ts';
import { key } from '../../game/words.ts';
import { readTalk } from '../data/talk.ts';
import type { U4Data } from './data.ts';
import { PLACE_FILES } from './town.ts';

/** The standard topics every townsman answers (D_2A90). */
export const STANDARD_TOPICS = ['name', 'look', 'job', 'health', 'join', 'give', 'bye'];

const cached = new WeakMap<U4Data, Lexicon>();

export function u4Lexicon(data: U4Data, more: readonly string[] = []): Lexicon {
  const had = cached.get(data);
  if (had && more.length === 0) return had;
  const answers = new Set<string>();
  for (const base of PLACE_FILES)
    for (const r of readTalk(data.files.get(`${base}.TLK`)))
      if (r) for (const k of [r.keyword1, r.keyword2]) if (key(k)) answers.add(key(k));
  for (const w of [...STANDARD_TOPICS, ...data.exe.lbTopics, ...more]) answers.add(key(w));
  // The pubs' topics (D_5F34), by the four letters the Apple II's pubs match them on.
  for (const t of data.exe.shops.pub.topics) answers.add(key(t).slice(0, 4));
  for (const m of data.exe.shrine.mantras) answers.add(key(m));
  const virtues = data.exe.placeNames.slice(24, 32);
  for (const v of virtues) answers.add(key(v));
  const lexicon: Lexicon = { answerable: () => answers, startingWords: virtues };
  if (more.length === 0) cached.set(data, lexicon);
  return lexicon;
}
