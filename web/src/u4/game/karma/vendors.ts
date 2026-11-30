/**
 * karma/vendors.ts
 *
 * The reagent vendors' ledger (the spec's "The vendors' ledger"): a payment dealt with. Short, the vendor is owed twice
 * the shortfall and the fixed penalty stands (one entry, whatever is owed); over the price, the overpayment comes off
 * what is owed, and at 0 the vendor is honest again and the penalty gone. A full payment pays the vendor's once-only
 * act (`a:vendor:<shop>`, Honesty +2); overpaying a vendor owed nothing is a gift, worth nothing.
 */

import type { U4Game } from '../game.ts';
import { pay, putRight, wrong, type Say } from './engine.ts';

/** The amount owed to reagent vendor `shop` (0-3, the shops' order), 0 for one that is not. */
export const owedTo = (g: U4Game, shop: number): number => g.karma.vendors[shop]?.owed ?? 0;

/**
 * `paid` gold against a price `total` at reagent vendor `shop` (0-3): the ledger kept, the karma it moves - the wrong
 * of a short payment, the once-only act of a full one, the penalty put right once the vendor is owed nothing.
 */
export function ledger(g: U4Game, shop: number, paid: number, total: number, say: Say): void {
  const v = g.karma.vendors[shop];
  if (!v) return;
  const key = `vendor:${shop}`;
  if (paid < total) {
    v.owed += 2 * (total - paid);
    v.honest = false;
    wrong(g, 'vendor', key, say);
    return;
  }
  v.owed = Math.max(0, v.owed - (paid - total));
  pay(g, `a:vendor:${shop}`, say);
  if (v.owed === 0) {
    v.honest = true;
    putRight(g, key, say);
  }
}
