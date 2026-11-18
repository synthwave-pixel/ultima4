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

/** spell_sta as dspl_Stats prints it: the spell's letter, the horn's 1, or 7 (a blank) for none. */
export function auraSign(g: U4Game): number {
  if (g.aura.kind === 'H') return HORN_SIGN;
  return g.aura.kind ? g.aura.kind.charCodeAt(0) : 7;
}
