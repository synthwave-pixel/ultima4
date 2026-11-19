/**
 * plainName.ts
 *
 * A command's name as a controller has it (Ultima V's offers.ts plainName): with no letters shown, the names 1985 spelt
 * for their letters read plainly - Climb for Klimb, Stats for Ztats. Classic input (letters) keeps 1985's.
 */

import type { GameCore } from '../../game/gameCore.ts';

const PLAIN: Record<string, string> = { Klimb: 'Climb', Ztats: 'Stats' };

export function plainName(g: GameCore, label: string): string {
  return g.options.input === 'controller' ? (PLAIN[label] ?? label) : label;
}
