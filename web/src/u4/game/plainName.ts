/**
 * plainName.ts
 *
 * A command's name as a controller has it (Ultima V's offers.ts plainName): with no letters shown, the names 1985 spelt
 * for their letters read plainly - Climb for Klimb, Stats for Ztats, Pick lock for Jimmy, Disembark for X-it (Ultima IV's
 * X-it leaves a ship or a balloon landed: Ultima V's Dismount is a horse's or a carpet's, and Ultima IV's horse line is
 * Dismount already). Classic input (letters) keeps 1985's.
 */

import type { GameCore } from '../../game/gameCore.ts';

const PLAIN: Record<string, string> = { Klimb: 'Climb', Ztats: 'Stats', Jimmy: 'Pick lock', 'X-it': 'Disembark' };

export function plainName(g: GameCore, label: string): string {
  return g.options.input === 'controller' ? (PLAIN[label] ?? label) : label;
}
