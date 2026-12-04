/**
 * questXp.ts
 *
 * Experience for the quest (the owner's, 2026-12-04: docs/superpowers/specs/2026-12-04-u4-quest-xp-design.md), Story
 * and Modern alone: a milestone of the quest done pays each living member once - a rune found (on top of 1985's 100 to
 * the Avatar), a place's clues all heard, the mandrake and the nightshade first found, every moongate travelled, alms
 * to all twelve beggars, every companion joined, a dungeon's deepest level first reached, a virtue elevated, a part of
 * the three-part key, the Word of Passage whole, an altar of the Abyss passed - and a companion who joins comes up to
 * the Avatar's level less two. Computer Gaming World's point in its day (README): Ultima IV's experience should have
 * come from the quest, not almost all from fighting.
 *
 * Each milestone is paid once, its id kept in U4Game.questXp (saved beside the party). Most are the karma's own
 * sources already (karma/engine.ts pay calls paidXp); the rest are called where they are done.
 */

import type { Say } from './karma/engine.ts';
import type { U4Game } from './game.ts';
import { placeCount } from './journalPages.ts';

/** Each milestone's experience, to each living member. */
export const QUEST_XP = {
  rune: 10,
  place: 25,
  reagent: 50,
  moongates: 50,
  beggars: 25,
  companions: 100,
  deepest: 100,
  elevation: 100,
  keyPart: 100,
  word: 100,
  altar: 40,
} as const;

/** The most experience a member holds (XP_inc's cap). */
const MOST_XP = 9999;
/** The moongates (karma/sources.ts GATES), each first travelled `a:gate:<n>`. */
const GATES = 8;
/** The deepest level of a dungeon (dungeon.ts's `d:depth:<d>:<z + 1>`); the Abyss (7) is its altars'. */
const DEEPEST = 8;
const ABYSS = 7;

/** Whether the rules pay experience for the quest: Story's and Modern's; Classic is 1985's. */
export const questRules = (g: U4Game): boolean => g.options.rules !== 'classic';

/**
 * Milestone `id` done: `n` experience to each living member, said ("+25 XP each"; "+25 XP" alone) - once, under Story
 * and Modern alone. Whether it paid.
 */
export function questXp(g: U4Game, id: string, n: number, say: Say): boolean {
  if (!questRules(g) || g.questXp.has(id)) return false;
  g.questXp.add(id);
  const s = g.s;
  let paid = 0;
  for (let i = 0; i < s.size; i++) {
    const m = s.members[i];
    if (m.status === 'D') continue;
    m.xp = Math.min(MOST_XP, m.xp + n);
    paid++;
  }
  if (paid) say(`+${n} XP${paid > 1 ? ' each' : ''}`);
  return true;
}

/**
 * A karma source paid for the first time (karma/engine.ts pay): the milestones that are one - a rune, the mandrake or
 * the nightshade found, a dungeon's deepest level, an altar of the Abyss, the alms to every beggar, the last moongate.
 */
export function paidXp(g: U4Game, id: string, say: Say): void {
  let m: RegExpExecArray | null;
  if ((m = /^d:rune:(\d)$/.exec(id))) questXp(g, `rune:${m[1]}`, QUEST_XP.rune, say);
  else if ((m = /^d:find:(mandrake|nightshade)$/.exec(id))) questXp(g, m[1], QUEST_XP.reagent, say);
  else if ((m = /^d:depth:(\d):(\d)$/.exec(id))) {
    if (Number(m[2]) === DEEPEST && Number(m[1]) < ABYSS) questXp(g, `deepest:${m[1]}`, QUEST_XP.deepest, say);
  } else if ((m = /^d:altar:(\d)$/.exec(id))) questXp(g, `altar:${m[1]}`, QUEST_XP.altar, say);
  else if (id === 'a:almsAll') questXp(g, 'beggars', QUEST_XP.beggars, say);
  else if (/^a:gate:\d$/.test(id)) {
    const done = new Set(g.karma.done);
    if (Array.from({ length: GATES }, (_, n) => `a:gate:${n}`).every((x) => done.has(x))) questXp(g, 'moongates', QUEST_XP.moongates, say);
  }
}

/** Place `place` (1-16) done with - entered, its clues all heard (journalPages.ts's Places tick): its experience. */
export function placeXp(g: U4Game, place: number, say: Say): void {
  if (!questRules(g) || place < 1 || place > 16 || g.questXp.has(`place:${place}`)) return;
  if (!g.journal.entered.includes(place)) return;
  const { heard, all } = placeCount(g, place);
  if (all > 0 && heard === all) questXp(g, `place:${place}`, QUEST_XP.place, say);
}

/** The experience a member needs for level `n` (lordBritish.ts levelFor's: 100, doubled each level from 2). */
export const xpForLevel = (n: number): number => (n <= 1 ? 0 : 100 << (n - 2));
