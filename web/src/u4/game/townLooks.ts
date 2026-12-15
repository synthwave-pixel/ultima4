/**
 * townLooks.ts
 *
 * Ultima IV's townsfolk dressed by the creator in Remastered (the owner's, 2026-12-07;
 * docs/superpowers/specs/2026-12-07-u4-figures-design.md, "Townsfolk dressed for variety"): each person of a trade
 * (20-2F) in their trade's figure, each townsman (52/53) with a conversation in the shepherd's - a woman in the robes
 * (figures.ts) - every one in a look of their own, chosen from their place, its floor and their slot in it, so the same on
 * every visit and never saved. A woman (her conversation's "she") is dressed as a lady: a mage without a beard.
 *
 * A townsman with no conversation is a merchant (all fifty in the sixteen places keep a shop's counter: they follow the
 * party along it or step about behind it), drawn as Ultima V's merchant is; a companion waiting in their town wears
 * their own colours, as in the party (dressing.ts); the few nobles 1985 stood on the Avatar's tile in their houses'
 * colours (NOBLES). Guards, minstrels, jesters, beggars, children, Lord British and every creature are drawn as ever.
 */

import { type Appearance, FIGURES, HAIR, HUES, SKIN, TRADE_FIGURE } from '../../game/appearance.ts';
import type { Figure } from '../../game/io.ts';
import type { U4Remastered } from '../ui/remastered.ts';
import { CLASS_COMPANION, companionPreset } from './dressing.ts';
import type { U4Game } from './game.ts';

/** The townsman's tile (52), and the shepherd's (2E) whose figure the townsmen who talk walk in. */
const TOWNSMAN = 0x52;
const SHEPHERD = 0x2e;
/** The Avatar's own tile, which 1985's few nobles stand on in their towns (NOBLES). */
const AVATAR = 0x1f;

const figureNamed = (name: string): number => FIGURES.findIndex((f) => f.name === name);
const hue = (h: (typeof HUES)[number]): number => HUES.indexOf(h);

/**
 * The nobles 1985 stood on the Avatar's own tile, by place and conversation, each house in colours of its own (the
 * owner's, 2026-12-14): a lord in his figure, a lady as the townswomen are. Drawn as the Avatar, they were all the
 * default fighter.
 */
const NOBLES: Readonly<Record<string, { figure: string | null; main: number; trim: number }>> = {
  // The Frasiers, at the Lycaeum: purple and gold.
  '2.1': { figure: 'Knight', main: hue(270), trim: hue(60) },
  '2.2': { figure: null, main: hue(270), trim: hue(60) },
  // Lord Robert and Lady Marcy, at the Empath Abbey: blue and white.
  '3.1': { figure: 'Knight', main: hue(240), trim: hue('white') },
  '3.2': { figure: null, main: hue(240), trim: hue('white') },
  // Sentri, at Serpent's Hold: crimson and grey.
  '4.1': { figure: 'Paladin', main: hue(0), trim: hue('grey') },
};

/** Hair in town: as drawn, and the colours people have (no green, no purple). */
const TOWN_HAIR: readonly number[] = ['default', 'blonde', 'brown', 'brunette', 'black', 'white', 'auburn'].map((name) =>
  HAIR.findIndex((h) => h.name === name),
);

/** An integer mixed (a 32-bit finaliser): each bit of the result turns on every bit of `n`. */
function mix(n: number): number {
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  return (n ^ (n >>> 16)) >>> 0;
}

/** The hash of slot `slot` on `floor` of place `place`, the `k`th of its draws. */
const draw = (place: number, floor: number, slot: number, k: number): number => mix(((place * 4 + floor) * 32 + slot) * 8 + k + 1);

/**
 * The look of the person in slot `slot` on `floor` (1, or 2 in Lord British's castle) of place `place` (1-16): their
 * trade's figure (or the shepherd's, the robes' - townsfolkFigure), in colours of their own.
 */
export function townLook(place: number, floor: number, slot: number): Appearance {
  const d = (k: number, of: number): number => draw(place, floor, slot, k) % of;
  return {
    figure: TRADE_FIGURE,
    skin: d(0, SKIN.length),
    hair: TOWN_HAIR[d(1, TOWN_HAIR.length)],
    main: d(2, HUES.length),
    trim: d(3, HUES.length),
  };
}

/**
 * How the person in slot `slot` of the town is drawn in Remastered art `r`: their figure's cell (the frame their tile
 * is) and their dressing; null for one drawn as ever (see above).
 */
export function townsfolkFigure(g: U4Game, r: U4Remastered, slot: number): Figure | null {
  const town = g.town;
  if (!town) return null;
  const n = g.monsters;
  const tile = n.tile[slot];
  const trade = tile >= 0x20 && tile <= 0x2f;
  const record = n.talk[slot] ? (town.talk[n.talk[slot] - 1] ?? null) : null;
  const noble = tile === AVATAR ? NOBLES[`${g.s.location}.${n.talk[slot]}`] : undefined;
  if (noble) {
    const look = { ...townLook(g.s.location, town.floor, slot), main: noble.main, trim: noble.trim };
    const women = r.women[draw(g.s.location, town.floor, slot, 4) % Math.max(1, r.women.length)];
    if (noble.figure === null) return { tile: women ? women[0] : r.tileOf[SHEPHERD], tint: 0, dress: { look, lady: true } };
    return { tile: r.tileOf[SHEPHERD], tint: 0, dress: { look: { ...look, figure: figureNamed(noble.figure) }, lady: false } };
  }
  if (!trade && ((tile & ~1) !== TOWNSMAN || !record)) return null;
  const lady = /^she/i.test(record?.pronoun ?? '');
  const companion = trade && record && CLASS_COMPANION.includes(record.name) ? record.name : null;
  const look = companion ? (g.companionLooks.get(companion) ?? companionPreset(companion)) : townLook(g.s.location, town.floor, slot);
  const frame = tile & 1;
  const women = r.women[draw(g.s.location, town.floor, slot, 4) % Math.max(1, r.women.length)];
  const cell = trade ? r.tileOf[tile] : lady && women ? women[frame] : r.tileOf[SHEPHERD + frame];
  return { tile: cell, tint: 0, dress: { look, lady } };
}

/**
 * The town's walkers in sight dressed (townsfolkFigure), by their squares: `movers` is the view's, each square's
 * creature as play.ts names it (`a` and its slot).
 */
export function townsfolkFigures(g: U4Game, r: U4Remastered, movers: ReadonlyMap<number, string>): Map<number, Figure> {
  const out = new Map<number, Figure>();
  for (const [square, who] of movers) {
    const f = townsfolkFigure(g, r, Number(who.slice(1)));
    if (f) out.set(square, f);
  }
  return out;
}
