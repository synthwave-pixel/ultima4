/**
 * karma/eighths.ts
 *
 * The Eighths, shared by both tracks (the owner's, 2026-12-18: a rule switch keeps them). PARTY.SAV's 0 is an Eighth in
 * every mode, as in 1985: engine.ts elevate sets it and the record's flag together, and a lost one is taken from both
 * (Classic's karma_dec under Classic; engine.ts change() under Story and Modern, Classic's byte made 99). The record's
 * `elevated` mirrors the bytes at a sync. Apart from engine.ts so virtue.ts may read them without an import cycle
 * (sources.ts reads virtue.ts's numbers as it loads).
 */

import type { U4Game } from '../game.ts';

const VIRTUES = 8;

/** Whether virtue v is an Eighth: PARTY.SAV's 0, in every mode. */
export const isEighth = (g: U4Game, v: number): boolean => g.s.karma[v] === 0;

/** The record's Eighths made what PARTY.SAV's bytes say (a 0 an Eighth): after a Classic loss, a load, a cheat. */
export function syncEighths(g: U4Game): void {
  for (let v = 0; v < VIRTUES; v++) g.karma.elevated[v] = g.s.karma[v] === 0;
}
