/**
 * dressing.ts
 *
 * Ultima IV's party dressed in Remastered as Ultima V dresses a companion (decision 2(a), docs/u4-remastered-audit.md
 * section 7): Ultima V's figures are by trade, every bard the same bard, so each companion wears colours of their own
 * (game/companionLooks.ts) - and in Ultima IV each class is one companion, so dressed by person is dressed by class:
 * a mage in Mariah's, a bard in Iolo's, and so on, whatever the member is called. The Avatar is drawn as the figure is,
 * as Ultima V's Avatar is the player's own look (Ultima IV's mirror is plan 8g's).
 */

import { LADY } from '../../game/appearance.ts';
import { presetLook } from '../../game/companionLooks.ts';
import type { Dressing } from '../../game/io.ts';
import type { U4Game } from './game.ts';

/** Each class's companion (mage, bard, fighter, druid, tinker, paladin, ranger, shepherd), whose colours its members wear. */
export const CLASS_COMPANION: readonly string[] = ['Mariah', 'Iolo', 'Geoffrey', 'Jaana', 'Julia', 'Dupre', 'Shamino', 'Katrina'];
const MAGE = 0;

/** How member `m` is drawn in Remastered: their class's companion's colours, a woman without a mage's beard; none for the Avatar (member 0). */
export function memberDressing(g: U4Game, m: number): Dressing | null {
  if (m <= 0 || m >= g.s.size) return null;
  const p = g.s.members[m];
  const name = CLASS_COMPANION[p.cls];
  if (name === undefined) return null;
  return { look: presetLook(name, p.cls === MAGE), lady: p.sex.charCodeAt(0) === LADY };
}
