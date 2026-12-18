/**
 * A virtue's band, as Hawkwind's counsel and the journal read it. Classic keeps 1985's cut-offs (SHP_hawkwind: under
 * 20, 40, 60, 99, and 99) on PARTY.SAV's byte; Story and Modern cut their own meter, -99..99 (the spec's "Hawkwind's
 * bands"): under 0, 33, 66, 99, and 99. Kept apart from virtue.ts, which the engine's source table imports.
 */
import type { U4Game } from '../game.ts';
import { isEighth, meterOf } from './engine.ts';

export type Band = 0 | 1 | 2 | 3 | 4;

/** Classic's band of a karma byte (1-99). */
export const classicBand = (karma: number): Band => (karma < 20 ? 0 : karma < 40 ? 1 : karma < 60 ? 2 : karma < 99 ? 3 : 4);

/** Story's and Modern's band of a meter (-99..99). */
export const storyBand = (meter: number): Band => (meter < 0 ? 0 : meter < 33 ? 1 : meter < 66 ? 2 : meter < 99 ? 3 : 4);

/** Virtue v's band under the game's rules; null for an Eighth (the ankh). */
export function bandOf(g: U4Game, v: number): Band | null {
  if (isEighth(g, v)) return null;
  return g.options.rules === 'classic' ? classicBand(g.s.karma[v]) : storyBand(meterOf(g, v));
}
