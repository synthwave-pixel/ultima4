/**
 * dressing.ts
 *
 * Ultima IV's party dressed in Remastered as Ultima V dresses a companion (decision 2(a), docs/u4-remastered-audit.md
 * section 7): Ultima V's figures are by trade, every bard the same bard, so each companion wears colours of their own
 * (game/companionLooks.ts) - and in Ultima IV each class is one companion, so dressed by person is dressed by class:
 * a mage in Mariah's, a bard in Iolo's, and so on, whatever the member is called. The mirror (mirror.ts, plan 8g)
 * changes a companion's colours as Ultima V's does, kept by name as Ultima V keeps them (GameCore.companionLooks,
 * saved beside PARTY.SAV): the name their class's companion's, so the look stays with the companion wherever they
 * stand in the party. The Avatar is drawn in the player's own look (GameCore.appearance), as Ultima V's.
 */

import { type Appearance, LADY } from '../../game/appearance.ts';
import { presetLook } from '../../game/companionLooks.ts';
import type { Dressing } from '../../game/io.ts';
import type { U4Game } from './game.ts';

/** Each class's companion (mage, bard, fighter, druid, tinker, paladin, ranger, shepherd), whose colours its members wear. */
export const CLASS_COMPANION: readonly string[] = ['Mariah', 'Iolo', 'Geoffrey', 'Jaana', 'Julia', 'Dupre', 'Shamino', 'Katrina'];

/** The classes whose figure shows bare hair (the mage, the tinker, the shepherd): their companion's hair shows; a helm, a hat or a hood is kept. */
const HAIR_SHOWS: ReadonlySet<number> = new Set([0, 4, 7]);

/** Companion `name`'s look as they begin (companionLooks.ts presetLook): their hair where their class's figure shows hair. */
export const companionPreset = (name: string): Appearance => presetLook(name, HAIR_SHOWS.has(CLASS_COMPANION.indexOf(name)));

/** The name member `m`'s look is kept by (Ultima V keeps a companion's by name): their class's companion's; none for the Avatar. */
export function companionKey(g: U4Game, m: number): string | undefined {
  return m > 0 && m < g.s.members.length ? CLASS_COMPANION[g.s.members[m].cls] : undefined;
}

/** Member `m`'s look (a companion, m > 0): as the mirror left it, else their class's companion's as they begin. */
export function companionLook(g: U4Game, m: number): Appearance {
  const name = companionKey(g, m) ?? '';
  return g.companionLooks.get(name) ?? companionPreset(name);
}

/** How member `m` is drawn in Remastered: their look (companionLook), a woman without a mage's beard; none for the Avatar (member 0). */
export function memberDressing(g: U4Game, m: number): Dressing | null {
  if (m <= 0 || m >= g.s.size || companionKey(g, m) === undefined) return null;
  return { look: companionLook(g, m), lady: g.s.members[m].sex.charCodeAt(0) === LADY };
}
