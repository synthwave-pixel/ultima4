/**
 * stock.ts
 *
 * How much of a thing the party may hold (the owner's ruling after 12d): the consumables - the eight reagents, the 26
 * mixtures, torches, gems, keys, and the daggers and flasks of oil (Ultima IV's thrown arms, its only ammunition) - to
 * 999 in Story and Modern, each reagent its own count; the other weapons, armour and the sextants to 99, 1985's caps,
 * in every mode. One storage for every mode (PARTY.SAV's counts are 16 bits): Classic's 99 is a soft cap - nothing adds
 * past it, but a count a switch of rules brought over it is never taken down. Food and gold keep their own caps.
 */

import type { Rules } from '../../game/settings.ts';

/** A consumable (999 in Story and Modern) or a ware kept (99 in every mode). */
export type StockKind = 'consumable' | 'ware';

/** 1985's caps, Classic's soft one and every mode's for the wares. */
const CLASSIC = 99;
/** Story's and Modern's for the consumables: three figures. */
const EASED = 999;
/** The thrown arms: their stock is spent as they are thrown (combat.ts shoot). */
const DAGGER = 2;
const OIL = 9;

/** The most of `kind` an addition may bring the party to under `rules`. */
export const stockCap = (rules: Rules, kind: StockKind): number => (kind === 'consumable' && rules !== 'classic' ? EASED : CLASSIC);

/** A weapon's kind: the dagger and the flask of oil consumable, the rest wares. */
export const weaponKind = (w: number): StockKind => (w === DAGGER || w === OIL ? 'consumable' : 'ware');

/** `held` with `n` added, no further than `cap` - and never lowered where it is over it already. */
export const addStock = (held: number, n: number, cap: number): number => (held >= cap ? held : Math.min(cap, held + n));

/** How many more an addition may bring: none at or over the cap. */
export const room = (held: number, cap: number): number => Math.max(0, cap - held);
