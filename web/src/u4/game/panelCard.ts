/**
 * panelCard.ts
 *
 * A card on the party panel (the port's, as Ultima V's readyCard.ts and journalScreen.ts drawTextCard): over the
 * members' rows 1-8, while a list's bar rests on a line that has something to say - what the line does, a ware
 * against what the member holds, a journal line's state and its hint's button. Headed by its title (on the party
 * box's top border in Enhanced, as Ultima V's; on the first row in Retro, whose START.EGA border has no room for one),
 * its lines wrapped to the panel's width, a foot on the last row. The panel is drawn again by whoever showed it once
 * the bar leaves (clearCard).
 */

import { wrap } from '../../game/menu.ts';
import { Colour } from '../../ui/colours.ts';
import { boxTitle, clearBoxTitle, enhanced } from './enhanced.ts';
import type { U4Game } from './game.ts';

/** The panel's first column; its first and last rows. */
const LEFT = 0x18;
const TOP = 1;
const LAST = 8;

/** The panel's width in letters: 1985's sixteen, or the Enhanced screen's fifteen (its sixteenth is the frame). */
export const cardWidth = (g: U4Game): number => (enhanced(g) ? 15 : 16);

/** A line of a card's body: its text (wrapped), and its colour (bright white by default). */
export interface CardLine {
  text: string;
  colour?: number | undefined;
}

/** The card drawn over the panel's member rows: `title`, then `body` wrapped, `foot` (grey) on the last row. */
export function drawCard(g: U4Game, title: string, body: CardLine[], foot = ''): void {
  const t = g.text;
  const was = t.current;
  t.select(0);
  const fg = t.win.fg;
  const w = cardWidth(g);
  t.clearArea(LEFT, TOP, LEFT + w - 1, LAST);
  const put = (row: number, text: string, colour: number): void => {
    t.moveTo(LEFT, row);
    t.win.fg = colour;
    g.print(text.slice(0, w));
  };
  let row = TOP;
  if (enhanced(g)) boxTitle(g, title);
  else put(row++, title.slice(0, w).padStart((w + Math.min(w, title.length)) >> 1), Colour.brightWhite);
  const last = foot ? LAST - 1 : LAST;
  for (const line of body)
    for (const l of line.text ? wrap(line.text, w) : ['']) if (row <= last) put(row++, l, line.colour ?? Colour.brightWhite);
  if (foot) put(LAST, foot, Colour.lightGray);
  t.win.fg = fg;
  t.select(was);
}

/** The card taken off: the box's border without its title (Enhanced), and the panel drawn again by `panel`. */
export function clearCard(g: U4Game, panel: () => void): void {
  if (enhanced(g)) clearBoxTitle(g);
  panel();
}
