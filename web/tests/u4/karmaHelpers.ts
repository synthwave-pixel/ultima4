/**
 * Test helpers for Story's and Modern's karma: the record set so a virtue reads as wanted, now that PARTY.SAV's bytes
 * are Classic's alone (karma/engine.ts meterOf).
 */
import type { U4Game } from '../../src/u4/game/game.ts';
import { meterOf } from '../../src/u4/game/karma/engine.ts';
import { readVirtue } from '../../src/u4/game/karma/model.ts';
import { buildSources } from '../../src/u4/game/karma/sources.ts';

/** Virtue v's record full: every source in its offers done (no late or bonus one: the skull not cast) - its meter 99, no Eighth. */
export function fillVirtue(g: U4Game, v: number): void {
  const rec = g.karma;
  for (const s of buildSources(g.data).all)
    if (!s.late && !s.bonus && s.pays.some(([pv]) => pv === v) && !rec.done.includes(s.id) && !rec.forfeit.includes(s.id))
      rec.done.push(s.id);
}

/** The eight meters as the rules read them (Classic's bytes under Classic, the record's under Story and Modern). */
export const liveMeters = (g: U4Game): number[] => [0, 1, 2, 3, 4, 5, 6, 7].map((v) => meterOf(g, v));

/** Virtue v's action points held: its once-only actions' and its repeatables' (model.ts's action part, unweighted by the bar). */
export function actionPoints(g: U4Game, v: number): number {
  const a = readVirtue(g.karma, buildSources(g.data), v, g.s.members[0].cls).action;
  return a.once + a.incidental;
}
