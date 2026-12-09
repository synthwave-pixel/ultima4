/**
 * stockCard.ts
 *
 * The provision shops' card (the port's, as Ultima V's shopCard.ts drawStockCard): while the bar is on a reagent at a
 * blind woman's counter, or on one of the guild's goods, the party panel shows it - its name, how many the party holds
 * (red at none), what it costs, and a few words on what it is for - as Ready's card shows a ware (wareCard.ts), in
 * every look (panelCard.ts). The panel is drawn again once the bar leaves the list.
 */

import { Colour } from '../../ui/colours.ts';
import type { U4Game } from './game.ts';
import { clearCard, drawCard, type CardLine } from './panelCard.ts';

/**
 * What each reagent goes into, a few words each, in the game's order (Sulfur Ash ... Mandrake): the kinds of spell its
 * recipes are (D_277E: spellCard.ts recipe; tests/u4/stockCard.test.ts holds each to the card's rows). The port's
 * words, the spells left unnamed: which goes into what is the mixing's to find.
 */
export const REAGENT_USES = [
  'Fire and light: in more spells than any other.',
  'Healing: mends wounds, cures, wakes.',
  'Warding: cures, protects, turns the undead.',
  'Binding: fields, sleep, and ways out.',
  'Movement: blinking, haste, up and down.',
  'Force: bolts, missiles and fields.',
  'Curses and far sight; the darker arts.',
  'Power: the mightiest spells call for it.',
];

/** What the guild's goods are for, in its order (torches, gems, keys, the sextant): the port's words. */
export const GUILD_USES = [
  'Light in a dungeon or the dark, for a while.',
  'Peer into one: the land about, or the level.',
  'Unlocks a door, and is used up.',
  'Read the sky: where in the land the party is.',
];

/** The card's lines: how many are held (red at none), what it costs (grey), and what it is for. */
export function stockLines(held: number, cost: string, use: string): CardLine[] {
  return [
    { text: `Held: ${held}`, colour: held === 0 ? Colour.brightRed : undefined },
    { text: cost, colour: Colour.lightGray },
    { text: use },
  ];
}

/** A thing's card: its name, then stockLines. */
export interface StockCard {
  name: string;
  lines: CardLine[];
}

/**
 * While the list titled `title` is up, the card `card` makes of the bar's line (null for none); the panel put back by
 * `panel` once it is left (the function given back), or where the bar moves to a line with no card.
 */
export function watchStock(g: U4Game, title: string, card: (at: number) => StockCard | null, panel: () => void): () => void {
  const was = g.choiceWatch;
  let shown = false;
  g.choiceWatch = (at, t) => {
    was?.(at, t);
    const c = t === title ? card(at) : null;
    if (!c) {
      if (shown) clearCard(g, panel);
      shown = false;
      return;
    }
    drawCard(g, c.name, c.lines);
    shown = true;
  };
  return () => {
    g.choiceWatch = was;
    if (shown) clearCard(g, panel);
  };
}
