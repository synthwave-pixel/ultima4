/**
 * lordBritish.ts
 *
 * Lord British on his throne (U4_LB.C): C_E59B meets the Avatar - the first time with the long welcome, after that
 * raising a dead Avatar, welcoming the party and levelling whoever has earned it (C_E4C3) - then answers what he is
 * asked: help (C_E21E, by the first of its rules that holds), health (C_E442: the party healed if it is not well),
 * and the topics of his list (D_6FF0), each answered from AVATAR.EXE (D_7028), till the party takes its leave.
 *
 * As the townsfolk's talk (talk.ts, the owner's choice, plan 3): his menu is Help, Health, the topics of his list the
 * party has learnt (name, look and job always, as every townsman's), and Take leave; a keyboard player in Keyboard
 * input types, as 1985 did. His pauses (C_E1FC) are the speech box's pages.
 */

import { choose, restoreView, type Item } from '../../game/menu.ts';
import * as speech from '../../game/speech.ts';
import type { Party } from '../state/party.ts';
import type { U4Game } from './game.ts';
import { playSetPiece } from './music.ts';
import { log, matches, readLine, says, unaskedFirst, yesNo } from './talk.ts';
import { playEffect } from '../audio/effects.ts';
import { warble } from './sounding.ts';
import { heardOf } from './topicRules.ts';
import { movedSince, movesMark, pay } from './karma/engine.ts';

/** mItems' bits (U4.H): the bell, book and candle; the key's three parts. */
const BELL = 4;
const BOOK = 3;
const CANDLE = 2;
const KEY_C = 5;
const KEY_L = 6;
const KEY_T = 7;
/** The highest level (C_E4C3 reaches it at 6400 experience; a save's 16 bits would carry it past). */
export const TOP_LEVEL = 8;
/** His list's first three: bye, help, health (C_E59B's 0, 1, 2); from 3 on, D_7028 answers. */
const BYE = 0;
const HELP = 1;
const HEALTH = 2;
const ANSWERED = 3;

/** What he prints, the PC's control bytes (\x12, \b: the cursor's dance round a Y/N) left out. */
const plain = (text: string): string => [...text].filter((c) => c === '\n' || c >= ' ').join('');

/** C_E4C3: the level `xp` earns - 1, and 1 more for each doubling of 100 it holds (100, 200, 400 ...), 8 at most. */
export function levelFor(xp: number): number {
  let level = 1;
  for (let at = 100; at <= xp && level < TOP_LEVEL; at <<= 1) level++;
  return level;
}

/** A member raised: what is said of them, and the levels they were raised through (the last theirs now). */
export interface Raised {
  said: string;
  levels: number[];
  /** Which member: the Avatar is 0. */
  who: number;
}

/**
 * C_E4C3: each member whose hit points are short of their level's (100 a level) raised to it, healed and Good, and
 * their strength, dexterity and intelligence up 1-8 each (C_E498: U4_RND1(7)+1), 50 at most; what is said of each, and
 * the levels each passed (from the one their hit points held: the new model's raisings, karma/engine.ts).
 */
export function levelUp(p: Party, rand: () => number): Raised[] {
  const raised: Raised[] = [];
  for (let i = 0; i < p.size; i++) {
    const m = p.members[i];
    const level = levelFor(m.xp);
    if (m.maxHp >= level * 100) continue;
    const was = Math.max(1, Math.floor(m.maxHp / 100));
    raiseTo(m, level, rand);
    raised.push({
      said: `${m.name}\nThou art now Level ${level}`,
      levels: Array.from({ length: level - was }, (_, k) => was + 1 + k),
      who: i,
    });
  }
  return raised;
}

/**
 * C_E4C3's raising of one member to `level`: their hit points the level's, whole, Good, and strength, dexterity and
 * intelligence up 1-8 each (C_E498: U4_RND1(7)+1), 50 at most.
 */
export function raiseTo(m: Party['members'][number], level: number, rand: () => number): void {
  m.maxHp = m.hp = level * 100;
  m.status = 'G';
  for (const stat of ['str', 'dex', 'int'] as const) m[stat] = Math.min(50, m[stat] + (rand() & 7) + 1);
}

/**
 * C_E21E's rules, the first that holds: 0 a party of fewer than 1000 moves; 1 the Avatar alone; 2 no runes; 3 no
 * virtue elevated; 4 no stones; 5 not elevated in all; 6 no bell, book and candle; 7 no key of three parts; 8 ready.
 * Rule 3 is the Apple II's (none at 0): the PC ANDs the karmas' bits, which two karmas sharing none (32 and 64) end.
 */
export function helpFor(p: Party): number {
  const has = (...bits: number[]): boolean => bits.every((b) => (p.items >> b) & 1);
  if (p.moves < 1000) return 0;
  if (p.size === 1) return 1;
  if (p.runes === 0) return 2;
  if (p.karma.every((k) => k !== 0)) return 3;
  if (p.stones === 0) return 4;
  if (p.karma.some((k) => k !== 0)) return 5;
  if (!has(BELL, BOOK, CANDLE)) return 6;
  if (!has(KEY_C, KEY_L, KEY_T)) return 7;
  return 8;
}

/** C_E408: every member not dead healed and Good. */
function heal(p: Party): void {
  for (let i = 0; i < p.size; i++) {
    const m = p.members[i];
    if (m.status === 'D') continue;
    m.status = 'G';
    m.hp = m.maxHp;
  }
}

/** C_E1FC: his pause, a page of the speech box (the log runs on). */
async function pause(g: U4Game): Promise<void> {
  await speech.pause(g);
}

/** C_E21E: his help, a part at a time - first asked, the new model's (karma/engine.ts), his words in its tint. */
async function help(g: U4Game): Promise<void> {
  const t = g.data.exe;
  const parts = t.lbHelp[helpFor(g.s)];
  const before = movesMark(g);
  pay(g, 'a:lbHelp', (text) => log(g, text));
  const moved = movedSince(g, before);
  for (let i = 0; i < parts.length; i++) {
    await says(g, i === 0 ? t.lbSays.heSays + parts[i] : parts[i], moved);
    if (i < parts.length - 1) await pause(g);
  }
}

/** C_E442: "Art thou well?" - healed if not. */
async function health(g: U4Game): Promise<void> {
  const t = g.data.exe.lbSays;
  await says(g, plain(t.health));
  const well = await yesNo(g);
  if (well === null) return;
  log(g, `You say: ${well ? 'Yes' : 'No'}`);
  if (well) await says(g, t.good);
  else {
    await says(g, t.heal);
    await playEffect(g, 'lbHeal'); // sound(10, 10), then the blessing flashed
    await warble(g, 'blessing');
    heal(g.s);
  }
}

/**
 * What the party asks: an index of his list (0 bye), or -1 for what he cannot help with (C_E37E). `bar`, the line asked
 * last, where the menu opens again (by what it asks: a topic learnt since moves the lines).
 */
async function asked(g: U4Game, bar: { asks: number | null }): Promise<number> {
  await speech.listen(g);
  const topics = g.data.exe.lbTopics;
  if (g.options.input !== 'controller') {
    const typed = await readLine(g, '', 14);
    if (!typed) return BYE;
    return topics.findIndex((t) => matches(t, typed));
  }
  const heard = (n: number): boolean => g.words.wasHeard(g.s.location, g.talkingTo, `lb.${n}`);
  const named = (i: number): string => topics[i].charAt(0).toUpperCase() + topics[i].slice(1);
  // Help and Health dimmed once asked, as his topics and a townsman's are.
  const lines: (Item & { asks: number })[] = [
    { label: 'Help', asks: HELP, dim: heard(HELP) },
    { label: 'Health', asks: HEALTH, dim: heard(HEALTH) },
  ];
  // (No Look: A's menu's Look says how he looks, in the log - look.ts; the owner's, 2026-12-01. Typed, it is answered.)
  for (let i = ANSWERED; i < topics.length; i++)
    if (topics[i] !== 'look' && (i < ANSWERED + 3 || heardOf(g.words, topics[i]))) lines.push({ label: named(i), asks: i, dim: heard(i) });
  // What has not been asked first, Help and Health leading; the bar on the first line (talk.ts unaskedFirst, Ultima V's).
  const shown = unaskedFirst(
    lines,
    (l) => l.asks === HELP || l.asks === HEALTH,
    () => false,
    { label: 'Take leave', asks: BYE },
  );
  const i = await choose(g, 'Thou asketh', shown, 0, false, speech.talkMenu(g));
  await restoreView(g); // the view put back under it (play.ts restore)
  if (i >= 0) bar.asks = shown[i].asks;
  log(g, i < 0 ? 'Bye' : shown[i].label);
  return i < 0 ? BYE : shown[i].asks;
}

/** C_E59B: the audience with Lord British. */
export async function lordBritish(g: U4Game): Promise<void> {
  const s = g.s;
  const t = g.data.exe.lbSays;
  const avatar = s.members[0];
  playSetPiece(g, 'lordBritish'); // Rule Britannia (music.ts)
  speech.begin(g);
  if (s.metLordBritish === 0) {
    s.metLordBritish = 1;
    await says(g, `${t.rises}${avatar.name},${t.come}`);
    await pause(g);
    await says(g, t.sits);
    await says(g, t.howHelp);
  } else {
    if (avatar.status === 'D') {
      avatar.status = 'G';
      await says(g, `${avatar.name}${t.liveAgain}`);
      await playEffect(g, 'lbRaise'); // sound(10, 20), then the blessing flashed
      await warble(g, 'blessing');
      heal(s);
    }
    const others = s.size >= 3 ? t.worthy : s.size === 2 ? `${t.theeAlso}${s.members[1].name}!` : '';
    await says(g, `${t.welcome}${avatar.name}${others}`);
    // The name a line, its level the next (says reflows a line's breaks).
    const raised = levelUp(s, () => g.random(0, 255));
    for (const { said, levels } of raised) {
      // Each level raised to, the new model's (karma/engine.ts): the words of it in its tint.
      const before = movesMark(g);
      for (const n of levels) pay(g, `a:lbRaise:${n}`, (text) => log(g, text));
      const moved = movedSince(g, before);
      for (const line of said.split('\n')) await says(g, line, moved);
      await warble(g, 'levelUp'); // C_E4C3: each level flashed, sound(9, 0xC0)
    }
    // The Avatar risen a level, and Quick fights off (its default): a tip, each time (Ultima V's combat.ts blessings).
    if (raised.some((r) => r.who === 0) && !g.options.quickFights)
      log(g, 'Tip: Turn on Quick fights in Gameplay to defeat weak monsters at once!');
    await says(g, t.ask);
  }
  /** The line asked last: the menu opens on it again. */
  const bar: { asks: number | null } = { asks: null };
  for (;;) {
    const n = await asked(g, bar);
    if (n === BYE) break;
    if (n > BYE) g.words.markHeard(s.location, g.talkingTo, `lb.${n}`);
    if (n === HELP) await help(g);
    else if (n === HEALTH) await health(g);
    else if (n < 0) await says(g, t.cannot);
    else await says(g, g.data.exe.lbAnswers[n - ANSWERED]);
    await says(g, t.whatElse);
  }
  await says(g, `${t.farewell}${s.size > 1 ? 's' : ''}!`);
}
