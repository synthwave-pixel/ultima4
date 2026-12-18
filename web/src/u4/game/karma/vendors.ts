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

/** The most gold a reagent seller is shorted before she sells no more (the owner's, 2026-12-18): stolen goods capped. */
export const VENDOR_LIMIT = 100;

/** The gold vendor `shop` was shorted and not yet paid back: half what she is owed (owed is twice the shortfall). */
export const shortOf = (g: U4Game, shop: number): number => owedTo(g, shop) / 2;

/** Whether vendor `shop` refuses to sell till paid: shorted VENDOR_LIMIT or more, in Story and Modern (Classic never). */
export const refuses = (g: U4Game, shop: number): boolean => g.options.rules !== 'classic' && shortOf(g, shop) >= VENDOR_LIMIT;

/**
 * How much more vendor `shop` may be shorted before she refuses: the room one short payment has, in whole gold (an odd
 * owed leaves half a piece of room, and no coin is half a piece: the final review's, 2026-12-18).
 */
export const shortRoom = (g: U4Game, shop: number): number => Math.max(0, Math.floor(VENDOR_LIMIT - shortOf(g, shop)));

/**
 * `paid` gold given vendor `shop` against what she is owed, nothing bought (her refusal's): the owed less it; at 0 she
 * is honest again and the short payment's penalty put right.
 */
export function repay(g: U4Game, shop: number, paid: number, say: Say): void {
  const v = g.karma.vendors[shop];
  if (!v || paid <= 0) return;
  v.owed = Math.max(0, v.owed - paid);
  if (v.owed === 0) {
    v.honest = true;
    putRight(g, `vendor:${shop}`, say);
  }
}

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
