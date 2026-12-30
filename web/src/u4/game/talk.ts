/**
 * talk.ts
 *
 * Talking to the people of a place (U4_TALK.C): CMD_Talk finds who stands that way, C_A4B4 holds the conversation from
 * their record (u4/data/talk.ts) - "You meet <look>", half the time their name, then "Your Interest:" round and round:
 * Name, Look, Job, Health, their own two words, Join, Give, Bye, each answered as the 1985 game prints it, the
 * record's question after its topic (C_A163: Yes or No, humility weighed), and every answer first a chance to turn
 * away, or to cry "On guard! Fool!" and turn hostile.
 *
 * As Ultima V talks (the owner's choice, plan 3): the topics are a menu of what the party may say - the standard ones
 * always, the townsman's own two once the party has learnt them (game/words.ts, matched on four letters as C_A4B4
 * matches typed words, labelled as heard), answered lines dimmed - in the speech box beside the townsman with the
 * Dialog setting on Play, in the log else (game/speech.ts). A keyboard player in Keyboard input types, as 1985 did.
 * What is said is learnt from as it is shown.
 */

import { keeperAnswered } from './keptDoors.ts';
import { choose, chooseAcross, amount, restoreView, type Item } from '../../game/menu.ts';
import * as speech from '../../game/speech.ts';
import { K, Pad } from '../../game/io.ts';
import type { Rules } from '../../game/settings.ts';
import { key } from '../../game/words.ts';
import { heardBy, type TalkRecord, type Topic } from '../data/talk.ts';
import type { U4Game } from './game.ts';
import { levelFor, lordBritish, raiseTo } from './lordBritish.ts';
import { placeXp, QUEST_WEIGHT, questRules, questXp, xpForLevel } from './questXp.ts';
import type { Dir } from './move.ts';
import { openShop, shopAt, type ShopView } from './shops.ts';
import { deed, keepsEighth } from './virtue.ts';
import { answered, answerRisk, isPlea, leadOf, pleaMark } from './karma/answers.ts';
import { isEighth, meterOf, misfortune, movedSince, movesMark, paid, pay } from './karma/engine.ts';
import { addOnce } from './karma/record.ts';
import { buildSources, isKarmaAsker } from './karma/sources.ts';
import { inTint, logMark } from './karma/tint.ts';
import { answerTells, heard, journalNotice, mantrasHeard, refused, refusedNoMore } from './journal.ts';
import { learnSpaced, learnTurned, matches, STANDARD_TOPICS } from './u4Lexicon.ts';
import { learnPhrases, offeredWord, ownWords, RIDDLES, TOPIC_RULES, type Riddle } from './topicRules.ts';
import { playEffect } from '../audio/effects.ts';
import { enhanced, mirrorOffered } from './enhanced.ts';
import { lookAt } from './look.ts';

/** The message log (play.ts's window 2). */
const LOG = 2;
/** The virtues in order, their adjectives for a refused companion (TLK_join's D_2BB2). */
export const VIRTUES = ['honest', 'compassionate', 'valiant', 'just', 'sacrificial', 'honorable', 'spiritual', 'humble'];
const STEP: Record<Dir, [number, number]> = { W: [-1, 0], N: [0, -1], E: [1, 0], S: [0, 1] };

/** The margins a refusal must clear to be a fight: the PC's (C_A4B4) and the Apple II's (TALK.s talk_prompt). */
const PC_MARGIN = 0x40;
const APPLE_MARGIN = 0x80;
/** Those who keep the PC's margin under the eased rules, by location and record: Brigant always, Vorpal in Modern. */
const BRIGANT = { location: 14, record: 9 };
const VORPAL = { location: 8, record: 9 };

/**
 * How far under a townsman's turn-away chance the roll must fall for "On guard! Fool!" (the owner's choice,
 * docs/fixing-1985.md): Classic the PC's 0x40; Story and Modern the Apple II's 0x80, but Buccaneer's Den's Brigant
 * the PC's in both, and Yew's Vorpal the PC's in Modern. `record` is the place's TLK entry (0-15).
 */
export function angerMargin(rules: Rules, location: number, record: number): number {
  const is = (who: { location: number; record: number }): boolean => location === who.location && record === who.record;
  if (rules === 'classic' || is(BRIGANT) || (rules === 'modern' && is(VORPAL))) return PC_MARGIN;
  return APPLE_MARGIN;
}

/** karma_inc and karma_dec, virtue.ts's (where every deed's karma is). */
export { karmaDown, karmaUp } from './virtue.ts';

/** What the party may say, in C_A4B4's order (D_2A90): its own two words in their place. */
type Said = 'none' | 'bye' | 'name' | 'look' | 'job' | 'health' | 'keyword1' | 'keyword2' | 'join' | 'give';

/** A record's text as one paragraph: the 1985 breaks (for the PC's sixteen columns) are spaces here (the reflow). */
const flow = (text: string): string => text.replace(/\s*\n\s*/g, ' ').trim();
/** The keyword as C_A47F leaves it, its trailing spaces gone. */
const trimmed = (k: string): string => k.replace(/ +$/, '');

/** The log, chosen. */
function toLog(g: U4Game): void {
  g.text.select(LOG);
}

/** Printed to the log. */
export function log(g: U4Game, text: string): void {
  toLog(g);
  g.print(`${text}\n`);
}

/** `text` printed a word at a time where the text is being written, each word wrapped to the window. */
async function wrapped(g: U4Game, text: string): Promise<void> {
  const t = g.text;
  for (const word of text.split(' ')) {
    if (!word) continue;
    const w = t.win;
    const width = w.right - w.left + 1;
    const wrap = w.x !== 0 && w.x + word.length >= width;
    await speech.room(g, wrap ? 1 : 0);
    if (wrap) g.printChar('\n');
    g.print(word);
    if (t.win.x !== 0 && t.win.x < width) g.printChar(' ');
  }
  g.printChar('\n');
}

/**
 * The townsman's words: in the speech box with Dialog on Play (paged as it fills), else the log - each word wrapped to
 * the window, learnt from, and heard by the journal (journal.ts: a clue taken down). `moved`: Story's and Modern's
 * karma moved by what they answer (karma/engine.ts movedSince), the words written in its tint (karma/tint.ts inTint),
 * the journal's line after them in its own.
 */
export async function says(g: U4Game, text: string, moved = 0): Promise<void> {
  if (speech.speechOn(g)) speech.speak(g);
  else toLog(g);
  // Its words learnt first: a mantra heard in them pays its deed now, the words written in its tint.
  const before = movesMark(g);
  learnWords(g, text);
  await inTint(g, moved !== 0 ? moved : movedSince(g, before), () => wrapped(g, capitalised(flow(text))));
  takenDown(g, text);
}

/** The first letter of `text` a capital, past any spaces, quotes or apostrophe before it ("'tis" as "'Tis"). */
const upFirst = (text: string): string => text.replace(/^([\s'"(]*)([a-z])/, (_, before: string, c: string) => before + c.toUpperCase());

/**
 * What is said, its first letter a capital, and the first of the words after its lead ("He says:", "The smith asks:")
 * too: 1985's own lines begin some with a lowercase "'tis" or "'bout", and the game's built-in speech is pieced
 * together from fragments - a part said after a pause, a line of several - some beginning lowercase (the owner's,
 * 2026-11-30). A line begun with an ellipsis goes on from the last, lowercase as it is.
 */
export function capitalised(text: string): string {
  const m = /^(.*?\b(?:says|asks):\s*)([\s\S]*)$/.exec(text);
  return m ? upFirst(m[1]) + upFirst(m[2]) : upFirst(text);
}

/** What is said learnt from: its words heard (learnWords), and the journal's clue taken down (takenDown). */
export function learnFrom(g: U4Game, text: string): void {
  learnWords(g, text);
  takenDown(g, text);
}

/** Its words heard (game/words.ts, u4Lexicon.ts), and a mantra heard in them its deed (journal.ts mantrasHeard). */
function learnWords(g: U4Game, text: string): void {
  g.words.learn(g, text);
  learnTurned(g, text);
  learnSpaced(g, text);
  learnPhrases(g.words, text, g.data.exe.shops.pub.topics);
  mantrasHeard(g);
}

/** The journal's clue taken down, and said in the log. */
function takenDown(g: U4Game, text: string): void {
  heard(g, text);
  // A clue taken down (by anyone's words: the townsfolk's, a merchant's, Hawkwind's, Lord British's): said in the log,
  // so the player knows to look (Ultima V's). The window being written to is left as it was.
  if (journalNotice(g)) {
    const was = g.text.current;
    toLog(g);
    if (g.text.win.x !== 0) g.print('\n');
    g.print('Journal updated\n');
    g.text.select(was);
  }
}

/** `text` to the log as `says` prints it there - one paragraph, wrapped - whatever the Dialog setting; not learnt from. */
export async function logged(g: U4Game, text: string): Promise<void> {
  toLog(g);
  await wrapped(g, flow(text));
}

/**
 * Lines to the speech box as `says` writes them there, each its own paragraph, wrapped and paged as the box fills
 * (merchantSpeech.ts: a merchant's words, their quotation marks about them); not learnt from. `inks`: each line's own
 * ink where it has one (a karma's tint, karma/tint.ts heldInk, taken as the merchant said it), the box's after it.
 */
export async function boxed(g: U4Game, lines: string[], inks: readonly (number | null)[] = []): Promise<void> {
  speech.speak(g);
  for (const [i, line] of lines.entries()) {
    const w = g.text.win;
    const was = w.fg;
    const ink = inks[i] ?? null;
    if (ink !== null) w.fg = ink;
    try {
      await wrapped(g, line);
    } finally {
      w.fg = was;
    }
  }
}

/** A record's or a shop's text as one paragraph (the reflow, `flow`). */
export const paragraph = (text: string): string => flow(text);

/** Words to the log that are no townsman's (a shrine's): each of their lines wrapped to the window, and learnt from. */
export async function tell(g: U4Game, text: string): Promise<void> {
  toLog(g);
  for (const line of text.split('\n')) await wrapped(g, line.trim());
  g.words.learn(g, text);
}

/** Who the townsman is called, as C_A4B4's anger names them: "a guard" and "the child" by their pronoun. */
const calledBy = (r: TalkRecord, name: string): string => (/^(a |the )/i.test(name) ? r.pronoun : flow(name));

/**
 * The two conversations whose name is only their job, given to four figures each: Buccaneer's Den's sailors and
 * Vesper's hulking gate guards ("I am Sailor") - called by it as "a guard" is (the owner's, 2026-12-09, every mode). By
 * place and record (the TLK's, 1-16).
 */
const ROLES: Readonly<Record<string, string>> = { '14.3': 'a sailor', '15.2': 'a guard' };

/** Townsman `slot`'s name as they say it: their record's, or their job where that is all the name is (ROLES). */
const nameOf = (g: U4Game, slot: number, r: TalkRecord): string => ROLES[`${g.s.location}.${g.monsters.talk[slot]}`] ?? r.name;

/**
 * Whether townsman `slot` has answered topic `n`, or anyone given the same conversation has (the owner's, 2026-12-09):
 * kept by the record (heardBy), so Yew's gate guards are asked once, and on the castle's other floor someone else in
 * the same slot is not; an older save's, kept by the figure, still counts for that figure's conversation.
 */
function topicHeard(g: U4Game, slot: number, n: string): boolean {
  const record = g.monsters.talk[slot];
  if (g.words.wasHeard(g.s.location, heardBy(record), n)) return true;
  return [...g.monsters.talk].some((t, i) => t === record && g.words.wasHeard(g.s.location, i, n));
}

/** Topic `n` answered by townsman `slot`: heard for everyone of their conversation (topicHeard). */
const topicSaid = (g: U4Game, slot: number, n: string): void => g.words.markHeard(g.s.location, heardBy(g.monsters.talk[slot]), n);

/** The talk timer's tier (Party.f_1ec): the moves by sixteen, as the PC holds it (the Apple II's tens digit). */
const talkTier = (g: U4Game): number => (g.s.moves >>> 4) & 0xffff;
/** Whether the tier has turned since the timer was last set (the PC compares the moves unmasked). */
const tierTurned = (g: U4Game): boolean => g.s.moves >> 4 !== g.s.lastKarmaTalk;

/** Townsman `slot`'s asker id in the karma's source table (karma/sources.ts): "<place>.<record>". */
const askerOf = (g: U4Game, slot: number): string => `${g.s.location}.${g.monsters.talk[slot]}`;

/**
 * C_A163: the record's question, and the party's Yes or No - humility weighed where the record says: a boast -5, a
 * humble answer +10 once in the tier (Classic's numbers, in every mode). The timer is the Apple II's (TALK.s:633-659,
 * decision 9 of the virtue audit, every mode): a boast sets it, and a humble answer that pays; any other answer leaves
 * it (the PC reset it after every answer, so a plain question answered kept the next alms back). And Story's and
 * Modern's karma (karma/answers.ts): truth, or a lie and then the truth, the reply tinted for the karma it moved; a
 * beggar's plea answered Yes kept for the alms that follow.
 */
async function question(g: U4Game, r: TalkRecord, slot: number): Promise<boolean | null> {
  // In the speech box, the topic's answer read first and the question a page of its own (the owner's, 2026-12-14):
  // run on, it broke wherever the box filled, the question's last words alone on the next page.
  if (speech.unshownWords(g)) await speech.pause(g);
  await says(g, r.question);
  const id = askerOf(g, slot);
  // Story asks before a boast or a lie would lose an Eighth (decision 5), the question asked again on No.
  let yes: boolean | null;
  for (;;) {
    // A karma question side by side, neither answer chosen (Story and Modern, the owner's, 2026-12-18).
    yes = g.options.rules !== 'classic' && isKarmaAsker(id) ? await karmaYesNo(g) : await yesNo(g);
    if (yes === null) return null;
    if (await keepsEighth(g, answerRisk(g, id, yes))) break;
  }
  log(g, `You say: ${yes ? 'Yes' : 'No'}`);
  const s = g.s;
  const say = (t: string): void => log(g, t);
  const before = movesMark(g);
  answered(g, id, yes, say);
  if (yes && isPlea(g, id, r.humility)) addOnce(g.karma.done, pleaMark(id));
  const moved = movedSince(g, before);
  if (yes) {
    if (r.humility) {
      deed(g, 'boast', say);
      s.lastKarmaTalk = talkTier(g);
    }
    await says(g, r.yes, moved);
  } else {
    if (r.humility && tierPays(g)) deed(g, 'humble', say);
    await says(g, r.no, moved);
  }
  return yes;
}

/** Where townsman `slot`'s answer `said` opens doors they keep (keptDoors.ts), the doors opened and their line said. */
async function keptBy(g: U4Game, r: TalkRecord, slot: number, said: string): Promise<void> {
  const line = keeperAnswered(g, slot, said);
  if (line) await says(g, `${r.pronoun} says: ${line}`);
}

/**
 * A riddle's guess (topicRules.ts RIDDLES), where townsman `slot` has one asked `at` this point and the menus are the
 * input: the right guess the topic it answers (said as the conversation says a topic), another the riddler's line, B
 * none. Typed, as 1985, the guess is the word typed at "Your Interest:".
 */
async function guess(g: U4Game, r: TalkRecord, slot: number, at: Riddle['at']): Promise<Said | null> {
  const riddle = RIDDLES[`${g.s.location}.${g.monsters.talk[slot]}`];
  if (!riddle || g.options.input !== 'controller') return null;
  if (riddle.at !== at && !(riddle.at === 'question' && at === 'yes')) return null;
  const names = riddle.options === 'reagents' ? g.data.exe.reagentNames : riddle.options;
  // What they asked shown in the box over the guesses, as Yes and No's (yesNo): left unshown, it ran on into the
  // answer, the riddler seeming to answer himself.
  await speech.listen(g);
  const i = await choose(
    g,
    riddle.title,
    names.map((label) => ({ label })),
    0,
    false,
    speech.talkMenu(g),
  );
  await restoreView(g);
  if (i < 0) return null;
  log(g, names[i]);
  const right = riddle.right[names[i]];
  if (right) return right;
  await says(g, `${r.pronoun} says: ${riddle.wrong}`);
  return null;
}

/**
 * Whether a humble answer or alms pay Classic's numbers now: once in the tier, the timer then set - Classic's
 * throttle, in every mode (Story's and Modern's karma is the new model's).
 */
function tierPays(g: U4Game): boolean {
  if (!tierTurned(g)) return false;
  g.s.lastKarmaTalk = talkTier(g);
  return true;
}

/** Yes or No: a menu, or typed (Y, N) in Keyboard input; null for none (B, or nothing typed). */
export async function yesNo(g: U4Game): Promise<boolean | null> {
  await speech.listen(g);
  if (g.options.input !== 'controller') {
    for (;;) {
      const typed = (await readLine(g, 'You say: ', 3)).toUpperCase();
      if (!typed) return null;
      if (typed[0] === 'Y' || typed[0] === 'N') return typed[0] === 'Y';
      log(g, 'Yes or no!');
    }
  }
  const i = await choose(g, 'You say', [{ label: 'Yes' }, { label: 'No' }], 0, false, speech.talkMenu(g));
  await restoreView(g); // the view put back under it (play.ts restore)
  return i < 0 ? null : i === 0;
}

/**
 * A karma question's answer (talk.ts question): Yes and No side by side in the talk's menu under the Avatar, neither
 * chosen (menu.ts chooseAcross), in both inputs - Y and N typed choose too. True for Yes, null for B.
 */
export async function karmaYesNo(g: U4Game): Promise<boolean | null> {
  await speech.listen(g);
  const i = await chooseAcross(g, 'You say', 'Yes', 'No', { left: [0x59], right: [0x4e] }, speech.talkMenu(g));
  await restoreView(g); // the view put back under it (play.ts restore)
  return i === null ? null : i === 0;
}

/** A line typed, up to `max` letters (u4_gets): Enter ends it; Backspace rubs out; B or Escape is nothing. */
export async function readLine(g: U4Game, prompt: string, max: number): Promise<string> {
  return (await readWord(g, prompt, max)) ?? '';
}

/**
 * `n` letters rubbed out before the cursor in the window being written: back a column and a space put there, the
 * cursor staying (Ultima V's input.ts backspace, ULTIMA_1fa0, which is typed to its Game).
 */
export function rubOut(g: U4Game, n: number): void {
  const t = g.text;
  for (let i = 0; i < n; i++) {
    if (t.win.x > 0) t.win.x--;
    const was = t.advance;
    t.advance = false;
    g.printChar(' ');
    t.advance = was;
  }
}

/** A line typed, as readLine, but null where B or Escape backed out of it (an empty line is ''). */
export async function readWord(g: U4Game, prompt: string, max: number): Promise<string | null> {
  toLog(g);
  g.print(prompt);
  let s = '';
  for (;;) {
    const k = await g.p.waitKey(() => g.play.animating?.()?.());
    if (k === K.Enter) break;
    if (k === K.Escape || k === Pad.B) {
      g.printChar('\n');
      return null;
    }
    if (k === K.Backspace && s.length) {
      s = s.slice(0, -1);
      rubOut(g, 1);
    } else if (k >= 0x20 && k < 0x7f && s.length < max) {
      s += String.fromCharCode(k);
      g.printChar(k);
    } else if (k) void playEffect(g, 'refused'); // u4_gets: sound(1) for a key it cannot take
  }
  g.printChar('\n');
  return s.trim();
}

/** C_A4B4's match of a typed word (u4Lexicon.ts, where the words heard are matched by it too). */
export { matches };

/**
 * A talk menu's lines as Ultima V's sayMenu orders them (game/talkMenus.ts; the owner's, 2026-11-27): what has not
 * been asked first, the topics everyone answers (`lead`: Name, Look, Job, Health; Lord British's Help and Health)
 * before the rest; then what is always there to do (`kept`: Join, Give); then what has been heard, dimmed; Take leave
 * (`leave`) last - or first, where every topic has been heard and nothing is left to ask. In order within each.
 */
export function unaskedFirst<T extends Item>(lines: T[], lead: (l: T) => boolean, kept: (l: T) => boolean, leave: T): T[] {
  const rank = (l: T): number => (l.dim ? 3 : kept(l) ? 2 : lead(l) ? 0 : 1);
  const sorted = lines
    .map((l, i) => ({ l, i }))
    .sort((a, b) => rank(a.l) - rank(b.l) || a.i - b.i)
    .map(({ l }) => l);
  const done = lines.filter((l) => !kept(l)).every((l) => l.dim);
  return done ? [leave, ...sorted] : [...sorted, leave];
}

/**
 * "Your Interest:": the topic chosen from the menu, or typed in Keyboard input; 'bye' for Take leave or "bye" typed,
 * 'none' for nothing said (B, or an empty line: C_A4B4 leaves before its roll).
 */
async function interest(g: U4Game, r: TalkRecord, slot: number, bar: { said: Said | null }): Promise<Said> {
  await speech.listen(g);
  log(g, '\nYour Interest:');
  const k1 = trimmed(r.keyword1);
  const k2 = trimmed(r.keyword2);
  if (g.options.input !== 'controller') {
    const typed = await readLine(g, '', 11);
    if (!typed) return 'none';
    const topics: [string, Said][] = [
      ['bye', 'bye'],
      ['name', 'name'],
      ['look', 'look'],
      ['job', 'job'],
      ['health', 'health'],
      [k1, 'keyword1'],
      [k2, 'keyword2'],
      ['join', 'join'],
      ['give', 'give'],
    ];
    // A keyword that is a standard topic's four letters (Calabrini's and Michelle's HEAL, health's) was never answered
    // typed in either 1985 version (both versions' slip, the remasters' "masking HEALTH": a keyword renamed there):
    // here it is, to anything typed that says it but the topic's own word (its first word begun so: "health",
    // "healthy", "health?" are the health still).
    const word = typed.toLowerCase().match(/^[a-z]*/)![0];
    const masked = topics.find(
      ([t, said]) => t && /^keyword/.test(said) && matches(t, typed) && STANDARD_TOPICS.some((s) => matches(t, s) && !word.startsWith(s)),
    );
    return (masked ?? topics.find(([t]) => t && matches(t, typed)))?.[1] ?? ('' as Said);
  }
  const own = ownWords(r);
  const place = `${g.s.location}.${g.monsters.talk[slot]}`;
  const heard = (n: string): boolean => topicHeard(g, slot, n);
  // No Look: A's menu's Look says how anyone looks, in the log (look.ts; the owner's, 2026-12-01). Typed, LOOK is
  // answered still, as 1985.
  const lines: (Item & { said: Said })[] = [
    { label: 'Name', said: 'name', dim: heard('name') },
    { label: 'Job', said: 'job', dim: heard('job') },
  ];
  // Health where it leads somewhere (healthLeads): most answer only that they are well (the owner's, 2026-12-01); nor
  // where it only says again a word the job has said (HEALTH_ECHOES).
  if (healthLeads(r) && !HEALTH_ECHOES.has(`${g.s.location}.${g.monsters.talk[slot]}`))
    lines.push({ label: 'Health', said: 'health', dim: heard('health') });
  for (const [k, said] of [
    [k1, 'keyword1'],
    [k2, 'keyword2'],
  ] as const) {
    // What the menu offers it as, and when (topicRules.ts): its rule, the townsman's own word, or any that fits.
    const word = key(k) ? offeredWord(g.words, k, own, TOPIC_RULES[`${place}.${key(k)}`], heard, said) : null;
    if (word) lines.push({ label: capitalWord(word), said, dim: heard(said) });
  }
  // Join for the place's companion alone, once his Job has been asked (the owner's, 2026-11-28, every mode: 8 of the
  // 256 conversations can join; Job, which everyone answers, keeps a little of the mystery) - lit, a refusal for want
  // of virtue or experience may go otherwise later. Typed, as 1985, anyone may be asked.
  // (Once anything of his has been asked - his Job, or the question that offers to join (Iolo's) - and for the
  // companion of the Avatar's own class too, whose refusal says why: the owner's, 2026-12-01 - dimmed once asked, as
  // any topic heard, his refusal being for good: the owner's, 2026-12-08.)
  if (placeCompanion(g, slot) && (heard('job') || heard('keyword1') || heard('keyword2')))
    lines.push({ label: 'Join', said: 'join', dim: heard('join') && !companion(g, slot) });
  // Give for a beggar alone, whose gold is his (give): to anyone else it is only refused (the owner's, 2026-12-01).
  if (g.monsters.baseTile[slot] === BEGGAR) lines.push({ label: 'Give', said: 'give' });
  const shown = unaskedFirst(
    lines,
    (l) => STANDARD_TOPICS.includes(l.said),
    (l) => l.said === 'join' || l.said === 'give',
    { label: 'Take leave', said: 'bye' },
  );
  // The bar on the first line: what has not been asked, or Take leave where all has (Ultima V's).
  const i = await choose(g, 'Your Interest', shown, 0, false, speech.talkMenu(g));
  await restoreView(g); // the view put back under it (play.ts restore)
  const said = i < 0 ? 'none' : shown[i].said;
  if (i >= 0) bar.said = said;
  log(g, i < 0 ? 'Bye' : shown[i].label);
  return said;
}

/**
 * Story's and Modern's join gate (the owner's; Story's since 2026-12-19): the level the party's experience in all would
 * give the Avatar, as if every fight's had gone to them as in 1985 - both share it, so each companion would otherwise
 * slow the next one's joining.
 */
const partyLevel = (s: U4Game['s']): number => levelFor(s.members.slice(0, s.size).reduce((n, m) => n + m.xp, 0));

/** Townsman `slot` is the place's companion: its record the first, in one of the eight classes' towns. */
function placeCompanion(g: U4Game, slot: number): boolean {
  const cls = g.s.location - 5;
  return g.monsters.talk[slot] === 1 && cls >= 0 && cls < 8;
}

/** TLK_join's first test: townsman `slot` is the place's companion, of a class not the Avatar's. */
function companion(g: U4Game, slot: number): boolean {
  return placeCompanion(g, slot) && g.s.location - 5 !== g.s.members[0].cls;
}

/**
 * A keyword as a menu's line: its first letter a capital, the rest small, as Ultima V's (talkMenus.ts sayMenu) - the
 * words are kept small as heard (words.ts learn); a name spelt with full stops as it is written.
 */
export const capitalWord = (word: string): string =>
  word.includes('.') ? word.toUpperCase() : word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();

/**
 * Whether a townsman's Health is worth a line of the menu: their question follows it, or the answer says one of
 * their own keywords (Sprite's starving, Shazom's dying) - 33 of the 256 conversations; the rest answer that they
 * are well, and Health is still theirs to type.
 */
/**
 * The four whose Health answer says one of their keywords only as their Job already did, so leads nowhere new (the
 * owner's, 2026-12-09, every mode): Yew's Silent ("Beh..."), Vesper's hulk, Britain's Cricket, Trinsic's guard of
 * record 16. By place and record (1-16); typed, Health is answered still.
 */
const HEALTH_ECHOES: ReadonlySet<string> = new Set(['8.7', '15.2', '6.8', '10.16']);

export function healthLeads(r: TalkRecord): boolean {
  if (r.questionAfter === 'health') return true;
  const words = flow(r.health)
    .split(/[^A-Za-z']+/)
    .filter(Boolean);
  return [trimmed(r.keyword1), trimmed(r.keyword2)].some((k) => k && words.some((w) => matches(k, w)));
}

/** A beggar's tile: Give's gold is his (TLK_give). */
const BEGGAR = 0x58;

/**
 * TLK_join: the town's companion (their record the place's first) into the party, if the Avatar is fit for them: the
 * Avatar's hit points (1985's and Classic's), or in Story and Modern the party's experience too (partyLevel).
 */
async function join(g: U4Game, r: TalkRecord, slot: number): Promise<boolean> {
  const s = g.s;
  const cls = s.location - 5;
  if (!companion(g, slot)) {
    await says(g, `${r.pronoun} says: I cannot join thee.`);
    // The place's companion of the Avatar's own class (the port's words, the owner's, 2026-12-01): the Avatar took
    // that place in the party when the reading made them one (newGame.ts newParty), and 1985 says no more why.
    // Written where the refusal was - the speech box with Dialog on Play, its pages after it, else the log - never
    // the log behind an open box, whose page would carry it on into the next answer.
    if (placeCompanion(g, slot)) {
      const why = `Thou art the party's ${g.data.exe.classNames[cls].toLowerCase()} thyself.`;
      if (speech.speechOn(g)) await boxed(g, [why]);
      else await logged(g, why);
    }
    return false;
  }
  const say = (t: string): void => log(g, t);
  // Classic's 40 on PARTY.SAV's byte (an Eighth's 0 aside); Story's and Modern's 0 on their own meter.
  const unworthy = g.options.rules === 'classic' ? g.s.karma[cls] < 40 && !isEighth(g, cls) : meterOf(g, cls) < 0;
  if (unworthy) {
    await says(g, `Thou art not ${VIRTUES[cls]} enough for me to join thee.`);
    refused(g, cls);
    misfortune(g, 'a:refused', say);
    return false;
  }
  // (Not refused for the virtue now, whatever the journal kept of before.)
  refusedNoMore(g, cls);
  if (100 * s.size + 100 > s.members[0].maxHp && !(g.options.rules !== 'classic' && 100 * partyLevel(s) >= 100 * s.size + 100)) {
    await says(g, 'Thou art not experienced enough for me to join thee.');
    return false;
  }
  const before = movesMark(g);
  pay(g, `d:companion:${cls}`, say);
  await says(g, 'I am honored to join thee!', movedSince(g, before));
  const n = g.monsters;
  n.baseTile[31] = n.tile[31] = n.movement[31] = n.talk[31] = 0;
  let from = 7;
  while (from >= 0 && s.members[from].cls !== cls) from--;
  if (from !== -1) [s.members[s.size], s.members[from]] = [s.members[from], s.members[s.size]];
  s.size++;
  // Experience for the quest (questXp.ts, Story and Modern): the companion comes up to the Avatar's level less two at
  // the least, as Lord British raises one; the party whole, each member's due; the place, its companion gone, done.
  if (questRules(g)) {
    const m = s.members[s.size - 1];
    const floor = Math.floor(s.members[0].maxHp / 100) - 2;
    if (floor > Math.floor(m.maxHp / 100)) {
      m.xp = Math.max(m.xp, xpForLevel(floor));
      raiseTo(m, floor, () => g.random(0, 255));
    }
  }
  if (s.size === 8) questXp(g, 'companions', QUEST_WEIGHT.companions, say);
  placeXp(g, s.location, say);
  return true;
}

/** The alms' sources (karma/sources.ts): a beggar's gift `a:alms:<asker>`. */
const ALMS = 'a:alms:';

/**
 * TLK_give: gold to a beggar (0x58), 99 at most - compassion up 2 once in the tier (the timer then set: the Apple
 * II's, TALK.s:561-565); and the last of the party's gold, sacrifice up 3 (the vision's "To give thy last gold piece
 * unto the needy", and HINTS.TXT's: the PC gave nothing, the Apple honor - both versions' bug, fixed in every mode).
 * Classic's numbers, in every mode; and Story's and Modern's karma, each once: the beggar's alms (as promised too where
 * his plea was answered Yes before them), the last gold, and alms to every beggar - the thanks tinted for it.
 */
async function give(g: U4Game, r: TalkRecord, slot: number): Promise<void> {
  if (g.monsters.baseTile[slot] !== BEGGAR) {
    await says(g, `${r.pronoun} says: I do not need thy gold.  Keep it!`);
    return;
  }
  await speech.listen(g);
  const n = await amount(g, 0, 99, 0, { title: 'How much?' });
  if (n <= 0) return;
  const s = g.s;
  if (s.gold < n) {
    log(g, 'Thou hast not that much gold!');
    return;
  }
  s.gold -= n;
  const say = (t: string): void => log(g, t);
  const id = askerOf(g, slot);
  const rec = g.karma;
  const before = movesMark(g);
  // As promised: the plea's Yes before the first gift, the one that pays the alms.
  if (pay(g, ALMS + id, say) && rec.done.includes(pleaMark(id))) pay(g, `a:almsPromised:${id}`, say);
  if (s.gold === 0) pay(g, 'a:lastGold', say);
  const alms = buildSources(g.data).all.filter((x) => x.id.startsWith(ALMS));
  if (alms.every((x) => rec.done.includes(x.id))) pay(g, 'a:almsAll', say);
  await says(g, `${r.pronoun} says: Oh, Thank thee! I shall never forget thy kindness!`, movedSince(g, before));
  if (s.gold === 0) deed(g, 'lastGold', say);
  if (tierPays(g)) deed(g, 'alms', say);
}

/** The answer to a topic, as its TLK_ handler prints it; `moved` the karma it moved (a lead's: says). */
async function answer(
  g: U4Game,
  r: TalkRecord,
  name: string,
  said: Exclude<Said, 'none' | 'bye' | 'join' | 'give'>,
  moved = 0,
): Promise<void> {
  if (said === 'name') await says(g, `${r.pronoun} says: I am ${flow(name)}`, moved);
  else if (said === 'look') await says(g, `You see ${r.look.charAt(0).toLowerCase()}${r.look.slice(1)}`, moved);
  else if (said === 'job') await says(g, r.job, moved);
  else if (said === 'health') await says(g, r.health, moved);
  else await says(g, said === 'keyword1' ? r.answer1 : r.answer2, moved);
}

const TOPIC_OF: Partial<Record<Said, Topic>> = { job: 'job', health: 'health', keyword1: 'keyword1', keyword2: 'keyword2' };

/**
 * C_A4B4: the conversation with townsman `slot`, whose record is `r`. Story's and Modern's karma: a beggar or a prisoner
 * heard as he is met, a lead's keyword asked of the one who gives it - each once, the words tinted for it.
 */
async function conversation(g: U4Game, slot: number, r: TalkRecord): Promise<void> {
  const look = flow(r.look);
  const id = askerOf(g, slot);
  const say = (t: string): void => log(g, t);
  const met = logMark(g);
  log(g, `\nYou meet ${look.charAt(0).toLowerCase()}${look.slice(1)}`);
  // (Sources not in the table pay nothing: only a beggar's and a prisoner's ids are there.)
  if (g.monsters.baseTile[slot] === BEGGAR) paid(g, `a:beggarHeard:${id}`, say, met);
  paid(g, `a:prisoner:${id}`, say, met);
  g.words.learn(g, r.look);
  speech.begin(g);
  if (g.random(0, 255) & 1) {
    await says(g, `${r.pronoun} says: I am ${flow(nameOf(g, slot, r))}`);
    topicSaid(g, slot, 'name'); // his name said: Name greyed, as asked (the owner's, 2026-11-27)
  }
  /** The topic asked last: the menu opens on it again, not back on Name. */
  const bar: { said: Said | null } = { said: null };
  /** A topic chosen otherwise than from the menu: a riddle's guess (topicRules.ts RIDDLES). */
  let guessed: Said | null = null;
  for (;;) {
    const said = guessed ?? (await interest(g, r, slot, bar));
    guessed = null;
    if (said === 'none') break;
    // Every answer first a chance the townsman will have none of it: turned away, or angered.
    const roll = g.random(0, 255);
    if (roll < r.turnAway) {
      if (r.turnAway - roll >= angerMargin(g.options.rules, g.s.location, g.monsters.talk[slot] - 1)) {
        await says(g, `${calledBy(r, nameOf(g, slot, r))} says: On guard! Fool!`);
        g.monsters.movement[slot] = 0xff;
      } else await says(g, `${r.pronoun} turns away!`);
      return;
    }
    if (said === 'bye') break;
    if ((said as string) === '') {
      log(g, 'That I cannot help thee with.');
      continue;
    }
    // The topic that asks a clue's question heard only on the answer that tells it (below; the owner's, 2026-12-18).
    const asks = !!r.questionAfter && TOPIC_OF[said] === r.questionAfter;
    if (!asks) topicSaid(g, slot, said);
    if (said === 'join') {
      if (await join(g, r, slot)) return;
    } else if (said === 'give') await give(g, r, slot);
    else {
      const before = movesMark(g);
      const lead = TOPIC_OF[said] && leadOf(g, id, TOPIC_OF[said]);
      if (lead) pay(g, lead, say);
      await answer(g, r, nameOf(g, slot, r), said, movedSince(g, before));
      // Jhelom's housekeeper on the strange room: its doors left unbarred (keptDoors.ts; Story and Modern).
      await keptBy(g, r, slot, said);
    }
    // A riddle asked in a topic's answer (Publius's), else after the question, or its Yes (topicRules.ts RIDDLES).
    if (said === 'keyword1') guessed = await guess(g, r, slot, 'keyword1');
    if (asks && guessed) topicSaid(g, slot, said); // a riddle guessed in its stead: the question not asked
    if (!guessed && asks) {
      const yes = await question(g, r, slot);
      if (yes !== null && answerTells(g, r, yes)) topicSaid(g, slot, said);
      // Lady Beth's library, Sir Simon's grove: opened on Yes (keptDoors.ts; Story and Modern).
      if (yes) await keptBy(g, r, slot, 'yes');
      if (yes !== null) guessed = await guess(g, r, slot, yes ? 'yes' : 'question');
    }
  }
  await says(g, 'Bye.');
}

/**
 * CMD_Talk: whoever stands `dir` of the party with a conversation; across a counter, a merchant, whose shop is the
 * counter's row's (shops.ts, C_A686); one with nothing to say, in Enhanced, what Look sees; else "Funny, no response!".
 * `view` is the play screen's, for a shop's panel and the inn's fight.
 */
/**
 * The stand-ins: where 1985 gives one named conversation to two figures or more, the first (the lowest slot) keeps it
 * and the rest are someone else, with no name, a look and a line each of the port's and no more - Britain's two other
 * Joes (the owner's, 2026-12-08), and Yew's four other Druids, its other Pinrod and Silent, the Den's other two
 * Rankbreaths and Roofus, the Lycaeum's other Jon and the castle's other Le Chef (the owner's, 2026-12-09); every mode.
 * Not the pairs named as pairs (the Jester Twins, Vesper's Twin Gates), nor Magincia's ghosts, nor ROLES. By place and
 * figure, where the figure has that record still (so the castle's other floor, whose figure is someone else, is not).
 * Their words teach no keyword anyone answers to (sharedTalk.test).
 */
const STAND_INS: Readonly<Record<string, readonly [record: number, look: string, line: string]>> = {
  '6.14': [7, 'You meet a fighter at the bar, deep in his cups.', 'He says: Joe? Yonder. I drink with him - I do not speak for him.'],
  '6.17': [7, 'You meet a fighter, unsteady on his feet.', 'He says: The tavern is that way, I am certain. Or nearly so.'],
  '8.2': [16, 'You meet a druid gathering herbs.', 'She says: The forest gives freely to those who take only what they need.'],
  '8.3': [16, 'You meet a druid in a mossy cloak.', 'She says: Seek the eldest of our circle; she will answer thee better than I.'],
  '8.4': [16, 'You meet a druid, eyes closed in thought.', 'She says: Hush. The trees are speaking, if thou wouldst but listen.'],
  '8.5': [16, 'You meet a young druid.', 'She says: I am but a novice; the elders could tell thee more.'],
  '8.9': [14, 'You meet a scribe with ink-stained fingers.', 'He says: I only set down in ink what is decided here.'],
  '8.21': [7, 'You meet a druid, humming softly.', 'He says: Mmm... mmm...'],
  '14.22': [2, 'You meet a watchman picking his teeth.', 'He says: Move along, stranger.'],
  '14.23': [2, 'You meet a watchman leaning on his spear.', 'He says: Our sergeant does the talking. I do the standing.'],
  '14.31': [1, 'You meet a surly watchman.', 'He says: Go on, then, and be quick.'],
  '2.25': [6, 'You meet a watchman standing at attention.', 'He says: I may not speak while on watch.'],
  '1.22': [5, 'You meet a scullion, flour to the elbows.', 'He says: Out of the way, if thou please! There is bread to bake.'],
};

/** Whether townsman `slot` is a stand-in (STAND_INS): a look and a line, no conversation of their own. */
export const standIn = (g: U4Game, slot: number): boolean => STAND_INS[`${g.s.location}.${slot}`]?.[0] === g.monsters.talk[slot];

export async function talkTo(g: U4Game, dir: Dir, view: ShopView | null = null): Promise<void> {
  const town = g.town;
  const [dx, dy] = STEP[dir];
  let [x, y] = [g.s.x + dx, g.s.y + dy];
  const nobody = (): void => log(g, 'Funny, no response!');
  if (!town || x < 0 || y < 0 || x > 31 || y > 31) return nobody();
  const n = g.monsters;
  const at = (ax: number, ay: number): number => {
    for (let i = 0; i < n.baseTile.length; i++) if (n.baseTile[i] && n.x[i] === ax && n.y[i] === ay) return i;
    return -1;
  };
  const counter = town.map[y * 32 + x];
  if (counter >= 0x60 && counter <= 0x7e) {
    [x, y] = [x + dx, y + dy];
    const merchant = x >= 0 && y >= 0 && x <= 31 && y <= 31 ? at(x, y) : -1;
    if (merchant < 0 || n.baseTile[merchant] !== 0x52) return nobody();
    const kind = shopAt(g, y - dy);
    if (kind < 0) return nobody();
    g.talkingTo = merchant;
    try {
      await openShop(g, kind, view);
    } finally {
      await speech.end(g, true);
      g.talkingTo = -1;
    }
    return;
  }
  const slot = at(x, y);
  const drinker = slot >= 0 ? STAND_INS[`${g.s.location}.${slot}`] : undefined;
  if (drinker && n.talk[slot] === drinker[0]) {
    g.talkingTo = slot;
    try {
      await says(g, drinker[1]);
      await says(g, drinker[2]);
    } finally {
      await speech.end(g, true);
      g.talkingTo = -1;
    }
    return;
  }
  const record = slot < 0 || n.talk[slot] === 0 ? null : town.talk[n.talk[slot] - 1];
  // Someone there with nothing to say: in Enhanced, what Look sees of them ("You see a child.", the owner's,
  // 2026-12-07); Retro, and no one there, 1985's "Funny, no response!".
  if (!record) return slot >= 0 && enhanced(g) ? log(g, lookAt(g, dir)) : nobody();
  g.talkingTo = slot;
  const size = g.s.size;
  try {
    // His throne's figure (0x5E): Lord British, his own audience (lordBritish.ts, C_E59B).
    if (n.baseTile[slot] === 0x5e) await lordBritish(g);
    else await conversation(g, slot, record);
  } finally {
    await speech.end(g, true);
    g.talkingTo = -1;
  }
  // A companion joined: in Remastered, their looks offered at once, the armourer's screen for them (mirror.ts lookFor;
  // the owner's, 2026-12-14) - B leaves them as they came.
  if (g.s.size > size && mirrorOffered(g)) {
    const { lookFor } = await import('./mirror.ts');
    await lookFor(g, g.s.size - 1);
  }
}
