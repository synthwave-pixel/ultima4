/**
 * aura.ts
 *
 * The spell at work (spell_sta and spell_cnt, U4_VAR.ASM; the Apple II's magic_aura and aura_duration): Jinx, Negate,
 * Protection or Quickness - or the silver horn's eerie tone (use.ts C_0553, its sign spell_sta 1) - one at a time - a new one in the old one's place - for ten turns (the zorn's Negate for
 * two). Counted down each round of a fight (C_9F7B) and, as the Apple II counts it (end_turn), each turn in Britannia
 * and the towns too; the PC counted it only in fights and dungeons. Neither version saves it; Lord British's raising
 * ends it (C_0EB1). Its letter is shown beside the food (dspl_Stats).
 */

import type { U4Game } from './game.ts';

/** The spells' letters, and the horn's (H). */
export type AuraKind = 'J' | 'N' | 'P' | 'Q' | 'H';

/** spell_sta's sign for the horn (C_0553). */
const HORN_SIGN = 1;

export interface Aura {
  kind: AuraKind | null;
  turns: number;
}

/** No spell at work. */
export const noAura = (): Aura => ({ kind: null, turns: 0 });

/** spell_sta and spell_cnt set: `kind` for `turns`, whatever was up before. */
export function setAura(g: U4Game, kind: AuraKind, turns: number): void {
  g.aura = { kind, turns };
}

/** Whether `kind` is at work. */
export function auraIs(g: U4Game, kind: AuraKind): boolean {
  return g.aura.kind === kind && g.aura.turns > 0;
}

/** spell_cnt counted down: at 0 the spell is over (spell_sta 7). */
export function auraTurn(g: U4Game): void {
  if (g.aura.turns > 0 && --g.aura.turns === 0) g.aura = noAura();
}

/**
 * The ankh (U4_OWN's 0), shown with no spell at work. 1985's PC prints CHARSET's 7 there (spell_sta), an ankh with two
 * of its rows blank that never changes: masked, it could show neither Valor nor Sacrifice. The whole ankh is its 0.
 */
export const ANKH_SIGN = 0;

/**
 * The ankh at pixel (x, y) (as text drew it there) masked as the 8-bit versions' panel shows it (and xu4's): its row
 * `v` of eight kept only where virtue `v` is raised to partial Avatarhood (karma 0), the rest blacked out - none
 * raised, no ankh (playtest F33).
 */
export function maskAnkh(g: U4Game, x: number, y: number): void {
  const d = g.draw;
  const pen = d.pen;
  d.pen = 0;
  for (let v = 0; v < 8; v++) if (g.s.karma[v] !== 0) d.fill(x, y + v, x + 7, y + v);
  d.pen = pen;
}

/** spell_sta as dspl_Stats prints it: the spell's letter, the horn's 1, or - for its 7, none - the ankh (maskAnkh). */
export function auraSign(g: U4Game): number {
  if (g.aura.kind === 'H') return HORN_SIGN;
  return g.aura.kind ? g.aura.kind.charCodeAt(0) : ANKH_SIGN;
}
