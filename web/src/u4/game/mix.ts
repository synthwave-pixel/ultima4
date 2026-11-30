/**
 * mix.ts
 *
 * Mix (CMD_Mix, U4_MIX.C): a spell, then its reagents, and the mixture made - "Success!" where they are the spell's
 * recipe (D_277E), "It Fizzles!" else, the reagents spent either way - spell after spell until none is asked for.
 *
 * As Ultima V's port mixes: a controller by the spell and a dial (how many, no more than the reagents make or a
 * mixture holds), the recipe's reagents taken - never wrong; the keyboard as 1985's, the reagents ticked by their
 * letters (A-H) and Enter to mix. A reagent the party has none of is greyed (the Apple II's "NONE OWNED!" asked
 * again; the PC's "None left!" lost what was already put in, a bug). Escape puts the reagents back (the PC's; the
 * Apple had no way out but Enter). Either way the spell's card (spellCard.ts) shows its recipe and the stock of each.
 */

import { amount, type Item } from '../../game/menu.ts';
import { chooseInPlay } from './playList.ts';
import { Colour } from '../../ui/colours.ts';
import type { U4Game } from './game.ts';
import { chooseSpell, drawSpellCard, makeable, recipe, type MagicView } from './spellCard.ts';
import { addStock, stockCap } from './stock.ts';
import { paid } from './karma/engine.ts';
import { logMark } from './karma/tint.ts';

/** The eight reagents, a bit each in a recipe's mask (0x80 >> r: Sulfur Ash the top). */
const REAGENTS = 8;

/**
 * The mixture made of `mask`'s reagents (already spent): "Success!" for `spell`'s recipe, "It Fizzles!" else. A
 * success pays each of its reagents first mixed (`a:mix:<r>`, karma/engine.ts: every mode), its words tinted.
 */
function made(g: U4Game, view: MagicView, spell: number, mask: number, n: number): void {
  const l = g.data.exe.magic.lines;
  const since = logMark(g);
  view.say(l.youMix);
  if (g.data.exe.magic.recipes[spell] !== mask) {
    view.say(l.fizzles);
    return;
  }
  view.say(l.success);
  g.s.mixtures[spell] = addStock(g.s.mixtures[spell], n, stockCap(g.options.rules, 'consumable'));
  for (let r = 0; r < REAGENTS; r++) if (mask & (0x80 >> r)) paid(g, `a:mix:${r}`, (t) => view.say(t), since);
}

/** The keyboard's way (CMD_Mix's "Reagent:"): letters A-H put one in, Enter mixes. False for Escape (all put back). */
async function byHand(g: U4Game, view: MagicView, spell: number): Promise<boolean> {
  const s = g.s;
  const exe = g.data.exe;
  const kept = [...s.reagents];
  let mask = 0;
  const title = exe.magic.titles.reagents; // the PC's own heading (Z-stats' "Reagents")
  const watch = g.choiceWatch;
  g.choiceWatch = (_bar, shown) => {
    if (shown === title) drawSpellCard(g, spell, -1);
  };
  try {
    for (;;) {
      const items: Item[] = exe.reagentNames.map((name, r) => ({
        label: `${name} ${s.reagents[r]}`,
        key: 0x41 + r,
        enabled: s.reagents[r] > 0,
        rest: true,
        colour: mask & (0x80 >> r) ? Colour.brightGreen : undefined,
      }));
      items.push({ label: 'Mix' });
      const i = await chooseInPlay(g, title, items, items.length - 1);
      if (i < 0) {
        kept.forEach((n, r) => (s.reagents[r] = n));
        return false;
      }
      if (i < 8) {
        s.reagents[i]--;
        mask |= 0x80 >> i;
        continue;
      }
      if (mask === 0) view.say(exe.magic.lines.nothingMixed);
      else made(g, view, spell, mask, 1);
      return true;
    }
  } finally {
    g.choiceWatch = watch;
    view.draw();
    view.panel();
  }
}

/** CMD_Mix: spell after spell; true if anything was mixed (or fizzled). */
export async function mixCommand(g: U4Game, view: MagicView): Promise<boolean> {
  const s = g.s;
  const l = g.data.exe.magic.lines;
  view.say(l.mixReagents);
  let mixed = false;
  for (;;) {
    const spell = await chooseSpell(g, view, -1, g.lastMix);
    if (spell < 0) break;
    view.say(`${l.forSpell} ${g.data.exe.spellNames[spell]}`);
    g.lastMix = spell;
    if (g.options.input !== 'controller') {
      if (!(await byHand(g, view, spell))) break;
      mixed = true;
      continue;
    }
    const most = makeable(g, spell);
    if (most === 0) continue;
    const n = await amount(g, 1, most, 1, { title: 'How many?' });
    view.draw();
    if (n <= 0) continue;
    for (const r of recipe(g, spell)) s.reagents[r] -= n;
    made(g, view, spell, g.data.exe.magic.recipes[spell], n);
    mixed = true;
    view.panel();
    if (!g.data.exe.spellNames.some((_, i) => makeable(g, i) > 0)) break;
  }
  view.panel();
  return mixed;
}
