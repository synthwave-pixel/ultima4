/**
 * wareCard.ts
 *
 * Ready's and Wear's card (the port's, as Ultima V's readyCard.ts): while the bar is on a ware in the list, the party
 * panel shows it - its name, what the member holds now, and how it weighs against that, by the shop's own weighing
 * (shops.ts weigh: its worth less the held one's, green better, red worse, white the same) - or, where the member's
 * class may not ready it, 1985's refusal (C_75DC), grey. The shop's own marks on its panel are left as they are.
 */

import { Colour } from '../../ui/colours.ts';
import { classMay, type ArmKind } from './arms.ts';
import type { U4Game } from './game.ts';
import { clearCard, drawCard, type CardLine } from './panelCard.ts';
import { armsOf, weigh } from './shops.ts';

/** The card of ware `w` of `kind` for member `m`. */
export function drawWareCard(g: U4Game, kind: ArmKind, m: number, w: number): void {
  const a = armsOf(g, kind);
  const t = g.data.exe.arms;
  const now = a.readied(m);
  const body: CardLine[] = [{ text: `Now: ${a.names[now]}` }];
  if (!classMay(g, kind, m, w)) {
    const art = kind === 'weapon' ? 'a ' : '';
    body.push(
      { text: '' },
      { text: `${t.a}${g.data.exe.classNames[g.s.members[m].cls]}${t.mayNot}${art}${a.names[w]}`, colour: Colour.lightGray },
    );
  } else {
    const mark = weigh(g, a, w)(m);
    const word = !mark || mark.text === '=' ? 'the same' : mark.text.startsWith('+') ? 'better' : 'worse';
    body.push({
      text: mark && mark.text !== '=' ? `${mark.text} ${word}` : `${word[0].toUpperCase()}${word.slice(1)}`,
      colour: mark?.colour,
    });
  }
  drawCard(g, a.names[w], body);
}

/**
 * While the list titled `title` is up, the bar's ware (`wares[at]`) for member `m` as its card; the panel put back by
 * `panel` once it is left (the function given back).
 */
export function watchWares(g: U4Game, kind: ArmKind, m: number, title: string, wares: number[], panel: () => void): () => void {
  const was = g.choiceWatch;
  let shown = false;
  g.choiceWatch = (at, t) => {
    was?.(at, t);
    if (t !== title || wares[at] === undefined) return;
    drawWareCard(g, kind, m, wares[at]);
    shown = true;
  };
  return () => {
    g.choiceWatch = was;
    if (shown) clearCard(g, panel);
  };
}
