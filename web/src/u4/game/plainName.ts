/**
 * plainName.ts
 *
 * A command's name as a controller has it (Ultima V's offers.ts plainName): with no letters shown, the names 1985 spelt
 * for their letters read plainly - Pick lock for Jimmy, Disembark for X-it (Ultima IV's X-it leaves a ship or a balloon
 * landed: Ultima V's Dismount is a horse's or a carpet's, and Ultima IV's horse line is Dismount already). Classic
 * input (letters) keeps 1985's for those. Climb for Klimb and Stats for Ztats in every mode, Classic input too, on the
 * menus and in the log alike (the owner's ruling, 2026-11-22: a wording, not a rule - the keys are still K and Z).
 */

import type { GameCore } from '../../game/gameCore.ts';

/** The words said plainly whatever the input (the owner's ruling, 2026-11-22). */
const ALWAYS: Record<string, string> = { Klimb: 'Climb', Ztats: 'Stats' };
/** The words said plainly by a controller alone. */
const PLAIN: Record<string, string> = { Jimmy: 'Pick lock', 'X-it': 'Disembark' };

export function plainName(g: GameCore, label: string): string {
  return ALWAYS[label] ?? (g.options.input === 'controller' ? (PLAIN[label] ?? label) : label);
}

/** A log line or a title begun with 1985's Klimb or Ztats (AVATAR.EXE's words: "Ztats for:"), begun with Climb or Stats. */
export function plainWord(text: string): string {
  return text.replace(/^(Klimb|Ztats)\b/, (w) => ALWAYS[w]);
}
