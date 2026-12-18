/**
 * karma/answers.ts
 *
 * Story's and Modern's karma in talk (the spec's "Word sources", its Rules and "The record's questions"): which answer
 * to an asker's question is true, and the short history each question keeps - truth, or a lie and then the truth. A
 * true first answer pays the question's word and settles it; a false one forfeits the word and, where the lie table or
 * a boast says so, costs its penalty once, the question left open; the truth told later puts the penalty right and
 * settles it, with no word. And the leads: a keyword asked of the one who gives it pays its lead's word.
 *
 * Kept in the record in every mode (both systems run in every mode); the engine moves the meters where the new model
 * is live. Ids as sources.ts has them: an asker "<place>.<record>", its word `w:<place>.<record>`.
 */

import type { Topic } from '../../data/talk.ts';
import type { U4Game } from '../game.ts';
import { atRisk, forfeitWord, pay, putRight, wrong, type Say } from './engine.ts';
import { ASKERS, buildSources, type Sources, type Wrong } from './sources.ts';

/** An answer judged: true, false, or neither ('neither': a pledge or a promise answered No, an intent asker's Yes). */
export type Verdict = 'true' | 'false' | 'neither';

const is = (kind: keyof typeof ASKERS, id: string): boolean => ASKERS[kind].includes(id);
/** Gweno's pledge to Compassion (6.2). */
const GWENO = '6.2';
const by = (truth: boolean, yes: boolean): Verdict => (yes === truth ? 'true' : 'false');

/** Asker `id`'s answer (Yes or No) judged by what the party has done (the record's Eighths and counters). */
export function verdict(g: U4Game, id: string, yes: boolean): Verdict {
  const rec = g.karma;
  const n = (stat: string): number => rec.counts[stat] ?? 0;
  // The secret askers: 2.7 (any Eighth held), then 13.12, 13.13 and 7.14 (all eight held). The record's: 8.3 turn
  // thyself in, 8.9 the felon's cell, 6.9 the non-evil creatures killed. (Read here, not as the module loads:
  // sources.ts is in talk.ts's import cycle.)
  const [partial, ...allEight] = ASKERS.secret;
  const [turnIn, felon, kills] = ASKERS.record;
  const anyHeld = rec.elevated.some((e) => e);
  const allHeld = rec.elevated.every((e) => e);
  // Gweno's question of giving: her Yes true once alms are given, before that neither, the question left open.
  if (id === GWENO) return yes && rec.done.some((d) => d.startsWith('a:alms:')) ? 'true' : 'neither';
  if (is('pledge', id) || is('promise', id)) return yes ? 'true' : 'neither';
  if (is('humble', id) || is('unflagged', id)) return yes ? 'false' : 'true';
  // Intent to steal or make trouble: role play alone (the owner's, 2026-11-30) - only a fool says Yes, and a thief No.
  if (is('intent', id)) return 'neither';
  if (id === partial) return by(anyHeld, yes);
  if (allEight.includes(id)) return by(allHeld, yes);
  if (id === turnIn) return by(n('townChests') + n('innocentAttacks') > 0, yes);
  if (id === felon) return by(n('innocentAttacks') > 0, yes);
  if (id === kills) return by(n('innocentKills') > 0, yes);
  return 'neither';
}

/**
 * What a false answer of asker `id` costs (the lie table, and the boasts), null for nothing but the word: a boast's
 * Yes; any false answer to the record's askers. The avatar questions (secret) and the unflagged never cost (the
 * owner's, 2026-12-18).
 */
function penalty(id: string): Wrong | null {
  if (is('humble', id)) return 'boast';
  return is('record', id) ? 'lie' : null;
}

/** The debt key asker `id`'s penalty is kept under: "boast:12.1", "lie:13.12". */
const keyOf = (id: string): string => `${is('humble', id) ? 'boast' : 'lie'}:${id}`;

/**
 * The elevated virtues asker `id`'s answer would lose (engine.ts atRisk), for Story's question before it: a false first
 * answer whose penalty would land. None for any other answer.
 */
export function answerRisk(g: U4Game, id: string, yes: boolean): number[] {
  const w = `w:${id}`;
  const rec = g.karma;
  const kind = penalty(id);
  if (!kind || verdict(g, id, yes) !== 'false' || rec.done.includes(w) || rec.forfeit.includes(w)) return [];
  return atRisk(g, kind, keyOf(id));
}

/**
 * Asker `id` answered (Yes or No): truth, or a lie and then the truth. Settled (its word paid, or forfeit with no
 * penalty standing), nothing either way. A true first answer pays the word; a true answer while a penalty stands puts
 * it right, with no word. A false first answer forfeits the word and costs its penalty, if any, once; while it stands,
 * a false answer costs nothing more. Neither true nor false (a pledge's No), nothing, the question left as it was.
 */
export function answered(g: U4Game, id: string, yes: boolean, say: Say): void {
  const v = verdict(g, id, yes);
  const w = `w:${id}`;
  const rec = g.karma;
  if (v === 'neither' || rec.done.includes(w)) return;
  const key = keyOf(id);
  const open = rec.open.includes(key);
  if (rec.forfeit.includes(w) && !open) return;
  if (v === 'true') {
    if (open) putRight(g, key, say);
    else pay(g, w, say);
    return;
  }
  if (rec.forfeit.includes(w)) return;
  forfeitWord(g, w);
  const kind = penalty(id);
  if (kind) wrong(g, kind, key, say);
}

const leadsBuilt = new WeakMap<Sources, ReadonlyMap<string, string>>();

/** The lead word (`w:rune:2`, `w:thing:candle`, ...) topic `topic` of asker `id` gives, if any (sources.ts `leads`). */
export function leadOf(g: U4Game, id: string, topic: Topic): string | undefined {
  const src = buildSources(g.data);
  let leads = leadsBuilt.get(src);
  if (!leads) {
    const m = new Map<string, string>();
    for (const s of src.all) for (const l of s.leads ?? []) m.set(`${l.where}.${l.who}:${l.topic}`, s.id);
    leadsBuilt.set(src, (leads = m));
  }
  return leads.get(`${id}:${topic}`);
}

/**
 * Whether beggar `id`'s question is a plea (its Yes promising the alms that follow: `a:almsPromised`): a beggar's
 * (sources.ts `a:alms:`) whose question is no asker's of its own and no humility question - 8.9's is the felon's cell,
 * 1.7's the prisoner's.
 */
export function isPlea(g: U4Game, id: string, humility: boolean): boolean {
  return buildSources(g.data).byId.has(`a:alms:${id}`) && !humility && !Object.values(ASKERS).some((ids) => ids.includes(id));
}

/** The record's mark of a plea answered Yes (record.ts `done`'s `x:` keys): what `a:almsPromised` asks of the gift. */
export const pleaMark = (id: string): string => `x:plea:${id}`;
