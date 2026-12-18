/**
 * Test helpers for Story's and Modern's karma: the record set so a virtue reads as wanted, now that PARTY.SAV's bytes
 * are Classic's alone (karma/engine.ts meterOf).
 */
import type { U4Game } from '../../src/u4/game/game.ts';
import { meterOf } from '../../src/u4/game/karma/engine.ts';
import { buildSources } from '../../src/u4/game/karma/sources.ts';

/** Virtue v's record full: every source paying it done, the action virtues' earned full - its meter 99, no Eighth. */
export function fillVirtue(g: U4Game, v: number): void {
  const rec = g.karma;
  for (const s of buildSources(g.data).all)
    if (s.pays.some(([pv]) => pv === v) && !rec.done.includes(s.id) && !rec.forfeit.includes(s.id)) rec.done.push(s.id);
  rec.earned[v] = 37;
}

/** The eight meters as the rules read them (Classic's bytes under Classic, the record's under Story and Modern). */
export const liveMeters = (g: U4Game): number[] => [0, 1, 2, 3, 4, 5, 6, 7].map((v) => meterOf(g, v));
