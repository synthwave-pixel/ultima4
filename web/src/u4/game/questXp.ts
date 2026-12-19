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
 * Each milestone is a fraction of a level (the owner's, 2026-12-19: docs/superpowers/specs/
 * 2026-12-19-u4-quest-xp-levels-design.md): a member is paid that fraction of the experience from the level theirs
 * earns to the next, so the quest is worth about three levels to each member whenever it is done, the later deeds more
 * than the early ones. Nothing past the cap (experience.ts).
 *
 * Each milestone is paid once, its id kept in U4Game.questXp (saved beside the party). Most are the karma's own
 * sources already (karma/engine.ts pay calls paidXp); the rest are called where they are done.
 */

import type { Say } from './karma/engine.ts';
import type { U4Game } from './game.ts';
import { placeCount } from './journalPages.ts';
import { addXp, capped, levelFor, TOP_LEVEL, xpForLevel } from './experience.ts';

/** Each milestone's worth: a fraction of a level, to each living member (about three levels in all). */
export const QUEST_WEIGHT = {
  rune: 0.02,
  place: 0.03,
  reagent: 0.05,
  moongates: 0.05,
  beggars: 0.05,
  companions: 0.1,
  deepest: 0.1,
  elevation: 0.12,
  keyPart: 0.05,
  word: 0.05,
  altar: 0.03,
} as const;

/** The moongates (karma/sources.ts GATES), each first travelled `a:gate:<n>`. */
const GATES = 8;
/** The deepest level of a dungeon (dungeon.ts's `d:depth:<d>:<z + 1>`); the Abyss (7) is its altars'. */
const DEEPEST = 8;
const ABYSS = 7;

/** Whether the rules pay experience for the quest: Story's and Modern's; Classic is 1985's. */
export const questRules = (g: U4Game): boolean => g.options.rules !== 'classic';

/** The experience from level `level` to the next: 100 from the first, then the level's own (100, 200 ... 3200); none from the eighth. */
export const levelGap = (level: number): number => (level >= TOP_LEVEL ? 0 : level <= 1 ? 100 : 100 << (level - 2));

/** What a milestone of weight `weight` pays a member of experience `xp`: its fraction of their level's gap; none at the cap. */
export const milestoneXp = (xp: number, weight: number): number => (capped({ xp }) ? 0 : Math.round(weight * levelGap(levelFor(xp))));

/**
 * Milestone `id` done: each living member paid `weight` of their own level (milestoneXp), to the cap - once, under Story
 * and Modern alone. Said as the average of what was added among those who gained ("+11 XP"); nothing said when no one
 * did (all at the cap, or dead). Whether it was marked paid.
 */
export function questXp(g: U4Game, id: string, weight: number, say: Say): boolean {
  if (!questRules(g) || g.questXp.has(id)) return false;
  g.questXp.add(id);
  const s = g.s;
  let added = 0;
  let gainers = 0;
  for (let i = 0; i < s.size; i++) {
    const m = s.members[i];
    if (m.status === 'D') continue;
    const n = addXp(m, milestoneXp(m.xp, weight));
    if (n > 0) {
      added += n;
      gainers++;
    }
  }
  if (gainers) say(`+${Math.round(added / gainers)} XP`);
  return true;
}

/**
 * A karma source paid for the first time (karma/engine.ts pay): the milestones that are one - a rune, the mandrake or
 * the nightshade found, a dungeon's deepest level, an altar of the Abyss, the alms to every beggar, the last moongate.
 */
export function paidXp(g: U4Game, id: string, say: Say): void {
  let m: RegExpExecArray | null;
  if ((m = /^d:rune:(\d)$/.exec(id))) questXp(g, `rune:${m[1]}`, QUEST_WEIGHT.rune, say);
  else if ((m = /^d:find:(mandrake|nightshade)$/.exec(id))) questXp(g, m[1], QUEST_WEIGHT.reagent, say);
  else if ((m = /^d:depth:(\d):(\d)$/.exec(id))) {
    if (Number(m[2]) === DEEPEST && Number(m[1]) < ABYSS) questXp(g, `deepest:${m[1]}`, QUEST_WEIGHT.deepest, say);
  } else if ((m = /^d:altar:(\d)$/.exec(id))) questXp(g, `altar:${m[1]}`, QUEST_WEIGHT.altar, say);
  else if (id === 'a:almsAll') questXp(g, 'beggars', QUEST_WEIGHT.beggars, say);
  else if (/^a:gate:\d$/.test(id)) {
    const done = new Set(g.karma.done);
    if (Array.from({ length: GATES }, (_, n) => `a:gate:${n}`).every((x) => done.has(x)))
      questXp(g, 'moongates', QUEST_WEIGHT.moongates, say);
  }
}

/** Place `place` (1-16) done with - entered, its clues all heard (journalPages.ts's Places tick): its experience. */
export function placeXp(g: U4Game, place: number, say: Say): void {
  if (!questRules(g) || place < 1 || place > 16 || g.questXp.has(`place:${place}`)) return;
  if (!g.journal.entered.includes(place)) return;
  const { heard, all } = placeCount(g, place);
  if (all > 0 && heard === all) questXp(g, `place:${place}`, QUEST_WEIGHT.place, say);
}

/** The levels' arithmetic (experience.ts), its old name here still answering. */
export { xpForLevel };
