/**
 * merchantSpeech.ts
 *
 * A merchant's words in the Dialog setting's box (the port's), as Ultima V's are (game/merchantSpeech.ts): with Play,
 * what a merchant says is shown in the speech box beside them, in quotation marks, and the rest - the shop's sign
 * ("Welcome to ..." before anyone is said to speak), who says it ("Winston says:"), what is told of them ("and slowly
 * turns away.") and the party's answers - stays in the log. With the Dialog setting's Log, every line goes to the log
 * as 1985 printed it, no marks added.
 *
 * 1985's shop lines have no quotation marks to part them by (1988's have), so each shop says which of its lines are
 * the merchant's words (say), which begin with who speaks (sayAs: parted at the line's own "says:" or "asks:"), and
 * which are told (narrate). No word of 1985's is changed; a line is only split, and its words framed in marks.
 *
 * Their words are held until the party is asked something (asked), a lead or a told line comes, a pause, or the
 * visit's end, and are then written for the box as one quotation - each line of theirs its own line in it, the
 * opening mark before the first, the closing mark after the last - wrapped and paged as a townsman's are (talk.ts).
 */

import * as speech from '../../game/speech.ts';
import type { U4Game } from './game.ts';
import { heldInk } from './karma/tint.ts';
import { boxed, capitalised, learnFrom, logged, paragraph, says } from './talk.ts';

/**
 * The merchant's lines said and not yet written for the box, each one paragraph, with the ink it was said in: a
 * karma's tint (karma/tint.ts inTint, shops.ts tinted) is over before the words are written, so each keeps its own.
 */
const held = new WeakMap<U4Game, { words: string; ink: number | null }[]>();

/** A line's lead, who speaks - to the first "says:" or "asks:" on its first line - and the words after it. */
const LEAD = /^(.*?\b(?:says|asks):)\s*([\s\S]*)$/;

/** A last sentence after an ellipsis, told of the merchant rather than said by them. */
const TOLD = /^([\s\S]*?\.{3,})\s+(\S[\s\S]*)$/;

/** `line` parted at its lead: who speaks ('' for none) and their words (the empty lines before it 1985's spacing). */
export function parted(line: string): { lead: string; words: string } {
  const m = LEAD.exec(line.replace(/^\s+/, ''));
  return m ? { lead: m[1].trim(), words: m[2] } : { lead: '', words: line };
}

/** `words` held for the box. */
function hold(g: U4Game, words: string): void {
  const w = paragraph(words);
  if (!w) return;
  const h = held.get(g) ?? [];
  h.push({ words: w, ink: heldInk(g) });
  held.set(g, h);
}

/** The merchant's words held, written for the box as one quotation (shown when the party is next asked). */
async function close(g: U4Game): Promise<void> {
  const h = held.get(g);
  held.delete(g);
  if (!h || h.length === 0) return;
  const lines = h.map((l) => l.words);
  lines[0] = `"${lines[0]}`;
  lines[lines.length - 1] += '"';
  await boxed(
    g,
    lines,
    h.map((l) => l.ink),
  );
}

/** Their words closed, and the box's window chosen where it holds some not yet shown: for speech.ts to show them. */
async function ready(g: U4Game): Promise<void> {
  await close(g);
  if (speech.unshownWords(g)) g.text.select(speech.SPEECH);
}

/** The merchant's words: the box's with Play, the log's (talk.ts says) with Log. */
export async function say(g: U4Game, words: string): Promise<void> {
  if (!speech.speechOn(g)) return says(g, words);
  learnFrom(g, words);
  hold(g, capitalised(words));
}

/**
 * A line that begins with who speaks ("Winston says: ...", "The Innkeeper says: ..."): with Play the lead the log's and
 * the words after it the box's - `told`, a last sentence after an ellipsis the log's too, after them. With Log, the
 * line whole to the log as ever.
 */
export async function sayAs(g: U4Game, line: string, told = false): Promise<void> {
  if (!speech.speechOn(g)) return says(g, line);
  learnFrom(g, line);
  const { lead, words } = parted(capitalised(line));
  let spoken = words;
  let after = '';
  if (told) {
    const m = TOLD.exec(words);
    if (m) [spoken, after] = [m[1], m[2]];
  }
  if (lead) {
    await close(g);
    await logged(g, lead);
  }
  hold(g, spoken);
  if (after) await tell(g, after);
}

/** What is told, not said (the shop's sign, the inn's stroll): the log's, with either setting. */
export async function narrate(g: U4Game, text: string): Promise<void> {
  if (!speech.speechOn(g)) return says(g, text);
  learnFrom(g, text);
  await tell(g, capitalised(text));
}

/** A told line to the log, the box's words before it shown and read first (a key): the log's order the story's. */
async function tell(g: U4Game, text: string): Promise<void> {
  await ready(g);
  if (speech.unshownWords(g)) await speech.pause(g);
  await logged(g, text);
}

/** The party asked something (a menu, a dial, a typed word): what the merchant has said shown, the log chosen. */
export async function asked(g: U4Game): Promise<void> {
  await ready(g);
  await speech.listen(g);
}

/** One of the merchant's pauses (Hawkwind's): what they have said shown, and read (a key). */
export async function merchantPause(g: U4Game): Promise<void> {
  await ready(g);
  await speech.pause(g);
}

/** The visit over: what the merchant last said written for the box, for the talk's end to show and read. */
export const visitEnds = (g: U4Game): Promise<void> => ready(g);

/** The visit broken off (an error): their words not yet written let go. */
export function visitDropped(g: U4Game): void {
  held.delete(g);
}
