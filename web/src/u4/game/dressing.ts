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

import { type Appearance, FIGURES, figureBase, LADY, TRADE_FIGURE } from '../../game/appearance.ts';
import { presetLook } from '../../game/companionLooks.ts';
import type { Dressing } from '../../game/io.ts';
import type { U4Game } from './game.ts';

/** Each class's companion (mage, bard, fighter, druid, tinker, paladin, ranger, shepherd), whose colours its members wear. */
export const CLASS_COMPANION: readonly string[] = ['Mariah', 'Iolo', 'Geoffrey', 'Jaana', 'Julia', 'Dupre', 'Shamino', 'Katrina'];

/** Each class's figure (game/figures.ts), as the art map draws its members: the fighter Ultima V's knight. */
export const CLASS_FIGURE: readonly string[] = ['Mage', 'Bard', 'Knight', 'Druid', 'Tinker', 'Paladin', 'Ranger', 'Shepherd'];

/**
 * Companion `name`'s look as they begin (companionLooks.ts presetLook): their class's figure, their hair where that
 * figure's head is bare (game/figures.ts hairShows: the mage's, the tinker's, the shepherd's).
 */
export const companionPreset = (name: string): Appearance =>
  presetLook(name, FIGURES.find((f) => f.name === CLASS_FIGURE[CLASS_COMPANION.indexOf(name)])?.hairShows ?? false);

/**
 * The art's cell a companion in `look` is drawn in, for `cell`, a frame of their class's figure: the same frame of the
 * figure they chose at a mirror, or `cell` itself where their look is their trade's (TRADE_FIGURE).
 */
export const lookCell = (look: Appearance, cell: number): number =>
  look.figure === TRADE_FIGURE ? cell : figureBase(look.figure) + (cell & 3);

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
