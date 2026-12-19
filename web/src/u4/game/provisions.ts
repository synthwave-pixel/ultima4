/**
 * provisions.ts
 *
 * The shops that keep the party going (U4_SHOPS.C): the grocer's rations (SHP_food), the pub's plates, ale and
 * rumours (SHP_pub), the blind women's reagents (SHP_reagent) and the pirates' guild (SHP_guild) - their questions
 * menus and their numbers dialled (shops.ts), the Apple II's design where the two 1985 versions differ
 * (docs/fixing-1985.md, "Shops").
 */

import type { Item } from '../../game/menu.ts';
import { key } from '../../game/words.ts';
import type { U4Game } from './game.ts';
import {
  ask,
  dial,
  dialStart,
  heldCaption,
  letter,
  MOST,
  mark,
  narrate,
  pay,
  priced,
  say,
  sayAs,
  shopIndex,
  tinted,
  trade,
  yesNo,
  type Shop,
  type ShopView,
} from './shops.ts';
import { asked } from './merchantSpeech.ts';
import { heardOf } from './topicRules.ts';
import { atRisk } from './karma/engine.ts';
import { ledger, owedTo, refuses, repay, shortRoom } from './karma/vendors.ts';
import { log, readLine } from './talk.ts';
import { deed, keepsEighth, lowers } from './virtue.ts';
import { addStock, room, stockCap } from './stock.ts';
import { GUILD_USES, REAGENT_USES, stockLines, watchStock } from './stockCard.ts';

/** Food is kept in hundredths of a ration, 9999 rations at most (Party._food). */
const RATION = 100;
const MOST_FOOD = 999900;
/** A grocer's pack: 25 rations. */
const PACK = 25 * RATION;
/** The most a pub serves one visit (D_913E). */
const MOST_ALES = 3;
/** What an ale costs, and what buys a rumour's asking. */
const ALE = 2;
const ASKING = 3;
/**
 * Story and Modern's house spirits (the owner's, 2026-12-18: playtest F02), each pub's by D_5F34's order - Britain,
 * Jhelom, Trinsic, Paws, the Den, Vesper - each name a nod to the rumour it loosens. Poured at the rumour's price
 * (D_5EF8), in place of 1985's tip, question and more gold: the barkeep tells the pub's own rumour over it.
 */
export const HOUSE_SPIRITS: readonly string[] = [
  'Moongate Mead',
  'Celestial Spirits',
  'Stone Wheat Lager',
  'Harvest Cider',
  'Skull Rum',
  'Night Fairy',
];
/** A line the party has not the gold for: greyed, the bar resting on it, its note why. */
const SHORT = 'Not enough gold.';
/* The karma of a purchase (+2 honesty, justice and honor) and of a short payment (-4 each, the Apple II's whatever the
   shortfall, SHP4.s:167-176): virtue.ts's DEEDS, reagents and reagentsShort. */
/** The guild's sextant: item D, which its list does not name (the pub's word for it, D_5F34[1]). */
const SEXTANT = 3;

/**
 * A dial's caption for food (the port's, as Ultima V's rations): what `k` costs at `price`, and the party's rations
 * now and after `k` of `each`.
 */
const foodCaption =
  (g: U4Game, price: number, each: number) =>
  (k: number): string => {
    const now = Math.floor(g.s.food / RATION);
    return `${k * price}gp\nFood: ${now} -> ${now + k * each}`;
  };

/** Capitalised: a pub's topic as a menu's line. */
const capital = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
/** The four letters the Apple II matches a pub's topic on (SHP3.s match_input_inline). */
const stub = (s: string): string => key(s).slice(0, 4);

/** What the "You pay" dial says of the sum under its cursor: Short! under the price; with something owed, Amends over it, Square once it is made good. */
export function payCaption(paid: number, total: number, owed: number): string {
  if (paid < total) return 'Short!';
  if (owed > 0 && paid - total >= owed) return 'Square';
  if (owed > 0 && paid > total) return 'Amends';
  return '';
}

/** SHP_food: packs of 25 rations, so many a time as the gold and the larder allow. */
export const food: Shop = async (g, view) => {
  const t = g.data.exe.shops.food;
  const l = t.lines;
  const s = g.s;
  const shop = shopIndex(g, t.byPlace);
  const keeper = t.keepers[shop];
  const price = t.prices[shop];
  await narrate(g, `${l.welcome}${t.names[shop]}`); // the shop's sign
  await sayAs(g, `${keeper}${l.good}`);
  const want = await yesNo(g);
  if (want !== true) {
    if (want === false) await say(g, l.no);
    return;
  }
  await say(g, `${l.best}${price}${l.gp}`);
  for (;;) {
    await say(g, l.howMany);
    if (price > s.gold) {
      await say(g, l.cantAfford);
      break;
    }
    // 99 packs at most (the Apple II's two digits), no more than the gold pays for and 9999 rations hold.
    const most = Math.min(MOST, Math.floor(s.gold / price), Math.floor((MOST_FOOD - s.food) / PACK));
    const n = await dial(g, 0, most, dialStart(g), 'Packs', foodCaption(g, price, PACK / RATION));
    if (!n) {
      await say(g, l.tooBad);
      break;
    }
    s.food += PACK * n;
    pay(g, view, price * n);
    const before = mark(g);
    trade(g);
    await tinted(g, before, () => say(g, l.thanks));
    if ((await yesNo(g)) !== true) break;
  }
  await say(g, l.bye);
};

/** C_DD24: plates of the pub's specialty, a ration each; true where the visit ends. */
async function plates(g: U4Game, view: ShopView | null, shop: number): Promise<boolean> {
  const t = g.data.exe.shops.pub;
  const l = t.lines;
  const s = g.s;
  const price = t.plates[shop];
  await say(g, `${l.specialty}${t.dishes[shop]}${l.whichCosts}${price}${l.plates}`);
  if (s.gold < price) {
    await say(g, l.cantAfford);
    return true;
  }
  const most = Math.min(MOST, Math.floor(s.gold / price), Math.floor((MOST_FOOD - s.food) / RATION));
  const n = await dial(g, 0, most, dialStart(g), 'Plates', foodCaption(g, price, 1));
  if (!n) return true;
  s.food += RATION * n;
  pay(g, view, price * n);
  trade(g);
  return false;
}

/**
 * What the party asks after (C_DE35's u4_gets): a menu of the pubs' topics it has heard of, or typed in Keyboard input;
 * the topic's number, or -1 for none of them.
 */
async function topic(g: U4Game): Promise<number> {
  const topics = g.data.exe.shops.pub.topics.slice(0, 6);
  if (g.options.input !== 'controller') {
    await asked(g);
    const typed = await readLine(g, '', 15);
    return typed ? topics.findIndex((t) => stub(t) === stub(typed)) : -1;
  }
  const heard = topics.map((t, i) => (heardOf(g.words, t) ? i : -1)).filter((i) => i >= 0);
  if (heard.length === 0) return -1;
  const i = await ask(
    g,
    'Ask about',
    heard.map((n) => ({ label: capital(topics[n]) })),
  );
  return i < 0 ? -1 : heard[i];
}

/** C_DE35: an ale, and for 3 or more a question - the pub's own rumour, for its price. */
async function ale(g: U4Game, view: ShopView | null, shop: number, drinks: { n: number }): Promise<'again' | 'leave'> {
  const t = g.data.exe.shops.pub;
  const l = t.lines;
  const s = g.s;
  const keeper = t.keepers[shop];
  if (drinks.n === MOST_ALES) {
    await sayAs(g, `${keeper}${l.tooMany}`);
    return 'leave';
  }
  drinks.n++;
  await say(g, l.mug);
  // Less than an ale's price held: 1985's "not the gold" (typed past the gold there; the dial here stops at it).
  if (s.gold < ALE) {
    await say(g, l.notGold);
    return 'leave';
  }
  let paid = await dial(g, 0, Math.min(MOST, s.gold), g.options.input === 'letters' ? 0 : ALE, 'You pay');
  if (paid === null) return 'leave';
  // Nothing paid is not paying (the Apple II's; the PC said nothing).
  if (paid < ALE) {
    await say(g, l.wontPay);
    return 'leave';
  }
  pay(g, view, paid);
  const before = mark(g);
  trade(g);
  if (paid >= ASKING) {
    await tinted(g, before, () => say(g, l.know));
    // Each pub knows its own topic only (the Apple II's: the PC's let a pub answer every topic from its own on).
    if ((await topic(g)) !== shop) await say(g, l.cantHelp);
    else {
      while (t.rumourPrices[shop] > paid) {
        await say(g, l.foggy);
        const more = await dial(g, 0, Math.min(MOST, s.gold), dialStart(g), 'You give');
        if (!more) {
          await say(g, l.sorry);
          return 'leave';
        }
        pay(g, view, more);
        paid += more;
      }
      await sayAs(g, `${keeper}${l.says}${t.rumours[shop]}`);
    }
  }
  await tinted(g, before, () => say(g, l.anythin));
  return (await yesNo(g)) === true ? 'again' : 'leave';
}

/**
 * Story and Modern's drinks (the owner's, 2026-12-18): an ale at 2gp, or the house spirit at the rumour's price and the
 * pub's rumour told over it - no dial, no question, no more gold; three a visit, as 1985's ales.
 */
async function poured(g: U4Game, view: ShopView | null, shop: number, drinks: { n: number }, spirit: boolean): Promise<'again' | 'leave'> {
  const t = g.data.exe.shops.pub;
  const l = t.lines;
  const keeper = t.keepers[shop];
  if (drinks.n === MOST_ALES) {
    await sayAs(g, `${keeper}${l.tooMany}`);
    return 'leave';
  }
  drinks.n++;
  pay(g, view, spirit ? t.rumourPrices[shop] : ALE);
  const before = mark(g);
  trade(g);
  if (spirit) {
    await tinted(g, before, () => narrate(g, `A glass of ${HOUSE_SPIRITS[shop]} is poured, and the barkeep leans close.`));
    // As 1985 told it, after the keeper's name and "says" (journal.ts takes it down by them).
    await sayAs(g, `${keeper}${l.says}${t.rumours[shop]}`);
  } else await tinted(g, before, () => narrate(g, 'A mug of ale is poured, with a grin.'));
  await say(g, l.anythin);
  return (await yesNo(g)) === true ? 'again' : 'leave';
}

/** The drinks' menu in Story and Modern: Food, Ale and the house spirit, priced, what the gold does not reach greyed. */
function drinkLines(g: U4Game, shop: number): Item[] {
  const price = g.data.exe.shops.pub.rumourPrices[shop];
  const spirit = HOUSE_SPIRITS[shop];
  const [ale, house] = priced(
    g,
    [
      ['Ale', ALE],
      [spirit, price],
    ],
    true,
  );
  const short = (cost: number): Partial<Item> => (g.s.gold < cost ? { enabled: false, note: SHORT } : {});
  return [
    { label: 'Food', key: letter('F') },
    { label: ale, key: letter('A'), ...short(ALE) },
    { label: house, key: letter(spirit[0]), ...short(price) },
  ];
}

/**
 * SHP_pub: Food or Ale, round again till the party has had enough - in Story and Modern, Food, Ale or the house spirit
 * and its rumour (poured).
 */
export const pub: Shop = async (g, view) => {
  const t = g.data.exe.shops.pub;
  const l = t.lines;
  const shop = shopIndex(g, t.byPlace);
  const keeper = t.keepers[shop];
  const drinks = { n: 0 };
  const house = g.options.rules !== 'classic';
  await sayAs(g, `${keeper}${l.welcome}${t.names[shop]}`);
  for (;;) {
    await sayAs(g, `${keeper}${l.whatll}`);
    const i = house
      ? await ask(g, 'Food or Drink', drinkLines(g, shop))
      : await ask(g, 'Food or Ale', [
          { label: 'Food', key: letter('F') },
          { label: 'Ale', key: letter('A') },
        ]);
    // Space or Escape: gone without a word (as the PC).
    if (i < 0) return;
    if (i === 0) {
      if (await plates(g, view, shop)) break;
      await say(g, l.hereYe);
      if ((await yesNo(g)) !== true) break;
    } else if ((house ? await poured(g, view, shop, drinks, i === 2) : await ale(g, view, shop, drinks)) === 'leave') break;
  }
  await say(g, l.bye);
};

/** SHP_reagent: the six reagents, each at the shop's price, paid what the party chooses to pay. */
export const reagents: Shop = async (g, view) => {
  const t = g.data.exe.shops.reagents;
  const l = t.lines;
  const s = g.s;
  const shop = shopIndex(g, t.byPlace);
  const keeper = t.keepers[shop];
  const names = g.data.exe.reagentNames;
  const prices = t.prices[shop];
  await sayAs(g, `${l.blind}${t.names[shop]}`); // its lead who speaks, told
  await say(g, `${l.iAm}${keeper}${l.need}`);
  if ((await yesNo(g)) === true) {
    await say(g, l.veryWell);
    for (;;) {
      // Shorted 100 or more (Story and Modern): she sells nothing till paid, and takes what is owed - or what the party
      // has of it - instead; still owed 100 after, the shop is done.
      if (refuses(g, shop)) {
        const owed = owedTo(g, shop);
        await say(g, `I'll sell thee nothing more till the ${owed} gold owed me is paid.`);
        const most = Math.min(s.gold, owed);
        const paid = most > 0 ? await dial(g, 1, most, most, 'You pay') : null;
        if (paid) {
          pay(g, view, paid);
          const before = mark(g);
          repay(g, shop, paid, (text) => log(g, text));
          await tinted(g, before, () => say(g, l.veryGood));
        }
        if (refuses(g, shop)) break;
      }
      const labels = priced(
        g,
        prices.map((price, i) => [names[i], price]),
        true,
      ); // prices in a column (shops.ts priced)
      const items: Item[] = prices.map((_, i) => ({
        label: labels[i],
        key: letter('A') + i,
        enabled: s.reagents[i] < stockCap(g.options.rules, 'consumable'),
      }));
      // The bar's reagent a card on the panel (stockCard.ts): how many the party holds, its price, what it is for.
      const unwatch = view
        ? watchStock(
            g,
            'Your Interest',
            (at) =>
              at < prices.length ? { name: names[at], lines: stockLines(s.reagents[at], `${prices[at]}gp each`, REAGENT_USES[at]) } : null,
            () => view.panel(),
          )
        : () => {};
      let i: number;
      try {
        i = await ask(g, 'Your Interest', items);
      } finally {
        unwatch();
      }
      if (i < 0) break;
      const price = prices[i];
      await say(g, `${l.weSell}${names[i]}${l.for}${price}${l.howMany}`);
      const n = await dial(
        g,
        0,
        room(s.reagents[i], stockCap(g.options.rules, 'consumable')),
        dialStart(g),
        'How many?',
        heldCaption(s.reagents[i], price),
      );
      if (n) {
        const total = n * price;
        await say(g, `${l.thatWillBe}${total}${l.youPay}`);
        // No short payment takes her past 100 shorted (Story and Modern): the dial's floor, and the gold it needs.
        const floor = g.options.rules === 'classic' ? 0 : Math.max(0, total - shortRoom(g, shop));
        if (s.gold < 1 || s.gold < floor) await say(g, l.notGold);
        else {
          // The price offered first; nothing paid is asked again (the Apple II's: the PC took nothing for nothing).
          const start = Math.max(floor, g.options.input === 'letters' ? 0 : Math.min(total, s.gold));
          // Story asks before a short payment would lose an Eighth (decision 5), the price dialled again on No.
          let paid: number | null;
          for (;;) {
            // What is owed is the new model's ledger: Classic has none, so its dial says Short! alone.
            const owed = g.options.rules === 'classic' ? 0 : owedTo(g, shop);
            do paid = await dial(g, floor, s.gold, start, 'You pay', (k) => payCaption(k, total, owed));
            while (paid === 0);
            // Classic's numbers lose the Eighth (virtue.ts lowers); Story and Modern's, the new model's (karma/engine.ts).
            const risk = g.options.rules === 'classic' ? lowers(g, 'reagentsShort') : atRisk(g, 'vendor', `vendor:${shop}`);
            if (paid === null || paid >= total || (await keepsEighth(g, risk))) break;
          }
          if (paid !== null) {
            const said = (text: string): void => log(g, text);
            if (paid < total) deed(g, 'reagentsShort', said);
            // Classic's numbers, in every mode: every purchase, a short one too (1985's).
            deed(g, 'reagents', said);
            pay(g, view, paid);
            // The new model's: the vendor's ledger and the place's trade, the merchant's words in the tint of the move.
            const before = mark(g);
            ledger(g, shop, paid, total, said);
            // The place's honest trade is a full payment's: a short one is no honest trade.
            if (paid >= total) trade(g);
            s.reagents[i] = addStock(s.reagents[i], n, stockCap(g.options.rules, 'consumable'));
            await tinted(g, before, () => say(g, l.veryGood));
          }
        }
      } else await say(g, l.iSee);
      await say(g, l.anythingElse);
      if ((await yesNo(g)) !== true) break;
    }
  }
  view?.panel();
  // Her goodbye's last sentence, after its ellipsis, told of her: the log's.
  await sayAs(g, `${keeper}${l.bye}`, true);
};

/** SHP_guild: torches, gems and keys by the pack, and the sextant (item D) for a party that has heard of it. */
export const guild: Shop = async (g, view) => {
  const t = g.data.exe.shops.guild;
  const l = t.lines;
  const s = g.s;
  const shop = shopIndex(g, t.byPlace);
  const keeper = t.keepers[shop];
  const held = (): number[] => [s.torches, s.gems, s.keys, s.sextants];
  // Torches, gems and keys consumable (stock.ts), the sextant a ware.
  const caps = (['consumable', 'consumable', 'consumable', 'ware'] as const).map((k) => stockCap(g.options.rules, k));
  const sextant = capital(g.data.exe.shops.pub.topics[1]);
  view?.panel();
  await say(g, `${l.avast}${keeper}${l.asks}`);
  await sayAs(g, `${keeper}${l.welcome}${t.names[shop]}`);
  await say(g, l.seeGoods);
  while ((await yesNo(g)) === true) {
    // The list's heading; its lines are the menu's.
    await sayAs(g, `${keeper}${l.goodMate.split('\n')[0]}`);
    const goods = [...t.goods];
    if (g.words.forStub(stub(sextant)) !== null) goods.push(sextant);
    const labels = priced(
      g,
      goods.map((name, i) => [name, t.prices[i]]),
      true,
    ); // prices in a column (shops.ts priced)
    const items: Item[] = goods.map((_, i) => ({
      label: labels[i],
      key: letter('A') + i,
      enabled: held()[i] < caps[i],
    }));
    // The bar's good a card on the panel (stockCard.ts): how many the party holds, a lot's size and price, its use.
    const lot = (at: number): string => (t.amounts[at] > 1 ? `${t.amounts[at]} for ${t.prices[at]}gp` : `${t.prices[at]}gp`);
    const unwatch = view
      ? watchStock(
          g,
          "Wat'l it be",
          (at) => (at < goods.length ? { name: goods[at], lines: stockLines(held()[at], lot(at), GUILD_USES[at]) } : null),
          () => view.panel(),
        )
      : () => {};
    let i: number;
    try {
      i = await ask(g, "Wat'l it be", items);
    } finally {
      unwatch();
    }
    if (i < 0) break;
    await say(g, t.describe[i]);
    await say(g, l.willBuy);
    // Anything but Yes: grumbled at, and more shown (the Apple II's; the PC's No left).
    if ((await yesNo(g)) !== true) await say(g, l.grmbl);
    else {
      if (s.gold < t.prices[i]) {
        await say(g, l.buzz);
        return;
      }
      const n = addStock(held()[i], t.amounts[i], caps[i]);
      if (i === 0) s.torches = n;
      else if (i === 1) s.gems = n;
      else if (i === 2) s.keys = n;
      else if (i === SEXTANT) s.sextants = n;
      pay(g, view, t.prices[i]);
      const before = mark(g);
      trade(g);
      await tinted(g, before, () => say(g, l.fine));
    }
    await sayAs(g, `${keeper}${l.seeMore}`);
  }
  view?.panel();
  await sayAs(g, `${keeper}${l.bye}`);
};
