import { beforeAll, describe, expect, it } from 'vitest';
import { K } from '../../src/game/io.ts';
import { waitsForKey } from '../../src/game/speech.ts';
import { Colour } from '../../src/ui/colours.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import type { U4Game } from '../../src/u4/game/game.ts';
import { atoneAll, syncEighths } from '../../src/u4/game/karma/engine.ts';
import { talkTo } from '../../src/u4/game/talk.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { steps, u4Files } from './helpers.ts';
import { atShop, fakeView } from './shopHelpers.ts';
import type { ShopKind } from '../../src/u4/data/shopText.ts';
import { liveMeters } from './karmaHelpers.ts';

const data = loadU4Data(u4Files());
beforeAll(() => useLexicon(u4Lexicon(data)));

const [HONESTY, , , JUSTICE, SACRIFICE, HONOR] = [0, 1, 2, 3, 4, 5];
const MOONGLOW = 5;
const BRITAIN = 6;
const CASTLE = 1;
const KEY = (s: string): number[] => [...s].map((c) => c.charCodeAt(0));

/** A game at `kind`'s counter in place `loc`, Story's rules and its new model live, by letters. */
function shop(loc: number, kind: ShopKind): ReturnType<typeof atShop> {
  const b = atShop(data, loc, kind);
  b.g.options.rules = 'story';
  b.g.options.input = 'letters';
  b.g.s.size = 1;
  syncEighths(b.g);
  return b;
}

/** Three Sulfur Ash (2gp each: 6gp) bought at Moonglow's reagent shop, `pay`gp paid; the shop's captions seen. */
async function buy(b: ReturnType<typeof atShop>, pay: number): Promise<string[]> {
  const captions: string[] = [];
  const typed = [...KEY('YA3'), K.Enter, ...KEY(String(pay)), K.Enter, ...KEY('N')];
  b.p.next = () => {
    if (b.g.menuShown?.title === 'You pay') captions.push(b.g.menuShown.labels[1]);
    return typed.shift();
  };
  await talkTo(b.g, b.dir, fakeView());
  return captions;
}

const debts = (g: U4Game): number[][] => [HONESTY, JUSTICE, HONOR].map((v) => Object.values(g.karma.debt[v]));
const moonglow = (g: U4Game): { owed: number; honest: boolean } => g.karma.vendors[0];

describe('the vendors’ ledger (karma/vendors.ts)', () => {
  it('pays the vendor and the trade at a first full payment', async () => {
    const b = shop(MOONGLOW, 'reagents');
    b.g.s.gold = 100;
    await buy(b, 6);
    expect(b.g.karma.done).toContain('a:vendor:0');
    expect(b.g.karma.done).toContain('a:trade:5');
    expect(moonglow(b.g)).toEqual({ owed: 0, honest: true });
    expect(debts(b.g)).toEqual([[], [], []]);
  });

  it('owes twice the shortfall for a short payment, its penalty one entry however often', async () => {
    const b = shop(MOONGLOW, 'reagents');
    b.g.s.gold = 100;
    await buy(b, 1); // short by 5
    expect(moonglow(b.g)).toEqual({ owed: 10, honest: false });
    expect(debts(b.g)).toEqual([[8], [4], [4]]);
    expect(b.g.karma.done).not.toContain('a:vendor:0');
    await buy(b, 1);
    expect(moonglow(b.g).owed).toBe(20);
    expect(debts(b.g)).toEqual([[8], [4], [4]]);
  });

  it('is repaid by an overpayment: at 0 the entries are gone and the vendor honest again', async () => {
    const b = shop(MOONGLOW, 'reagents');
    b.g.s.gold = 1000;
    await buy(b, 1);
    await buy(b, 1);
    expect(moonglow(b.g).owed).toBe(20);
    await buy(b, 6 + 5); // 5 over: 15 owed still
    expect(moonglow(b.g)).toEqual({ owed: 15, honest: false });
    expect(debts(b.g)).toEqual([[8], [4], [4]]);
    await buy(b, 6 + 15);
    expect(moonglow(b.g)).toEqual({ owed: 0, honest: true });
    expect(debts(b.g)).toEqual([[], [], []]);
    expect(b.g.karma.open).not.toContain('vendor:0');
    expect(b.g.karma.done).toContain('a:vendor:0');
  });

  it('pays nothing for no gold, and never goes negative for a huge overpayment', async () => {
    const poor = shop(MOONGLOW, 'reagents');
    poor.g.s.gold = 0;
    const none = [...KEY('YA3'), K.Enter, ...KEY('N')]; // "not the gold", then no more
    poor.p.next = () => none.shift();
    await talkTo(poor.g, poor.dir, fakeView());
    expect(moonglow(poor.g)).toEqual({ owed: 0, honest: false });
    expect(poor.g.karma.done).not.toContain('a:trade:5');
    const rich = shop(MOONGLOW, 'reagents');
    rich.g.s.gold = 5000;
    await buy(rich, 5); // short by 1: owed 2
    await buy(rich, 6);
    await buy(rich, 6 + 1000);
    expect(moonglow(rich.g)).toEqual({ owed: 0, honest: true });
    expect(rich.g.s.gold).toBe(5000 - 5 - 6 - 1006);
  });

  it('keeps a short payment while owed from a second entry, even when asked as risking an Eighth', async () => {
    const b = shop(MOONGLOW, 'reagents');
    b.g.s.gold = 100;
    await buy(b, 5);
    await buy(b, 5);
    expect(moonglow(b.g).owed).toBe(4);
    expect(debts(b.g)).toEqual([[8], [4], [4]]);
  });

  it('asks in Story before a short payment would lose an Eighth, by the new model', async () => {
    const b = shop(MOONGLOW, 'reagents');
    b.g.s.gold = 100;
    b.g.karma.elevated[HONESTY] = true;
    b.g.s.karma[HONESTY] = 0;
    syncEighths(b.g);
    b.g.s.karma[HONESTY] = 0;
    const seen: string[] = [];
    const typed = [...KEY('YA3'), K.Enter, ...KEY('1'), K.Enter, ...KEY('6'), K.Enter, ...KEY('N')];
    b.p.next = () => {
      if (b.g.menuShown?.title === 'Lose an Eighth?') {
        seen.push('asked');
        return K.Escape; // not agreed: the price is dialled again
      }
      return typed.shift();
    };
    await talkTo(b.g, b.dir, fakeView());
    expect(seen).toEqual(['asked']);
    expect(moonglow(b.g)).toEqual({ owed: 0, honest: true });
    expect(b.g.karma.elevated[HONESTY]).toBe(true);
  });

  it('captions the dial with the real owed', async () => {
    const b = shop(MOONGLOW, 'reagents');
    b.g.s.gold = 100;
    await buy(b, 1); // owed 10
    const captions = await buy(b, 16);
    // typing 1, then 16: Short!, then Square (10 over the 6gp price clears 10)
    expect(captions).toContain('Short!');
    expect(captions.at(-1)).toBe('Square');
    const amends = shop(MOONGLOW, 'reagents');
    amends.g.s.gold = 100;
    await buy(amends, 1);
    expect(await buy(amends, 9)).toContain('Amends');
  });

  it('captions Classic’s dial Short! alone: no Amends or Square, Classic having no ledger', async () => {
    const b = shop(MOONGLOW, 'reagents');
    b.g.options.rules = 'classic';
    syncEighths(b.g);
    b.g.s.gold = 100;
    await buy(b, 1); // the record's ledger owed 10, kept in every mode
    expect(moonglow(b.g).owed).toBe(10);
    const captions = await buy(b, 16);
    expect(captions).toContain('Short!');
    expect(captions).not.toContain('Square');
    expect(captions).not.toContain('Amends');
  });

  it('pays no honest trade for a short payment: the place’s trade is a full payment’s', async () => {
    const b = shop(MOONGLOW, 'reagents');
    b.g.s.gold = 100;
    await buy(b, 1); // short by 5
    expect(b.g.karma.done).not.toContain('a:trade:5');
    await buy(b, 6);
    expect(b.g.karma.done).toContain('a:trade:5');
  });
});

describe('a reagent seller shorted 100 (karma/vendors.ts refuses, Story and Modern)', () => {
  /** Moonglow's seller owed `owed` (twice the gold she was shorted), the wrong of it landed as a short payment lands it. */
  function shorted(owed: number, gold: number): ReturnType<typeof shop> {
    const b = shop(MOONGLOW, 'reagents');
    b.g.s.gold = gold;
    Object.assign(moonglow(b.g), { owed, honest: false });
    b.g.karma.open.push('vendor:0');
    return b;
  }
  /** The shop talked through by `keys`; each dial's title and value as it opens, and the log. */
  async function visit(b: ReturnType<typeof shop>, keys: number[]): Promise<{ dials: string[]; said: string }> {
    const dials: string[] = [];
    let last = '';
    b.p.next = () => {
      // A dial as it opens: its first showing (each key draws it anew).
      const m = b.g.menuShown;
      if (m && m.title !== last && (m.title === 'You pay' || m.title === 'How many?')) dials.push(`${m.title} ${m.labels[0].trim()}`);
      last = m?.title ?? '';
      return keys.shift();
    };
    await talkTo(b.g, b.dir, fakeView());
    return { dials, said: b.p.log };
  }

  it('refuses to sell at 100 short and offers to take what is owed instead', async () => {
    const b = shorted(200, 500);
    // Y to buy; refused, the owed offered (200, Enter); then three Sulfur Ash at 6gp, paid in full; no more.
    const { dials, said } = await visit(b, [...KEY('Y'), K.Enter, ...KEY('A3'), K.Enter, ...KEY('6'), K.Enter, ...KEY('N')]);
    expect(said).toMatch(/200 gold/);
    expect(dials[0]).toBe('You pay 200');
    expect(moonglow(b.g)).toEqual({ owed: 0, honest: true });
    expect(b.g.karma.open).not.toContain('vendor:0');
    expect(b.g.s.reagents[0]).toBe(3);
    expect(b.g.s.gold).toBe(500 - 200 - 6);
  });

  it('takes part payment from a party with less gold than owed, and sells again under 100', async () => {
    const b = shorted(200, 56);
    // The dial starts at all the party holds (56): down 6 to 50 - 150 owed, 75 short; then 6gp paid of 6.
    const down = Array<number>(6).fill(K.Down);
    const { dials } = await visit(b, [...KEY('Y'), ...down, K.Enter, ...KEY('A3'), K.Enter, ...KEY('6'), K.Enter, ...KEY('N')]);
    expect(dials[0]).toBe('You pay 56');
    expect(moonglow(b.g)).toEqual({ owed: 150, honest: false });
    expect(b.g.s.reagents[0]).toBe(3);
    expect(b.g.s.gold).toBe(0);
  });

  it('never lets one short payment take the shortfall past 100 (the dial floor is total - room)', async () => {
    const b = shorted(180, 100); // 90 short: room for 10 more
    // Ten Sulfur Ash (20gp): the pay dial starts at its floor, 10, and goes no lower.
    const { dials } = await visit(b, [...KEY('YA10'), K.Enter, K.Down, K.Down, K.Enter, ...KEY('N')]);
    expect(dials).toEqual(['How many? 0', 'You pay 10']);
    expect(moonglow(b.g).owed).toBe(200);
    expect(b.g.s.gold).toBe(90);
    // At 100 short now: the next visit is refused, and B leaves the owed as it was.
    const again = await visit(b, [...KEY('Y'), K.Escape]);
    expect(again.said).toMatch(/200 gold/);
    expect(moonglow(b.g).owed).toBe(200);
  });

  it('keeps the pay dial in whole gold when what she is owed is odd (the final review, 2026-12-18)', async () => {
    const b = shorted(199, 100); // 99.5 short: half a gold piece of room, none of it a coin
    // Ten Sulfur Ash (20gp), the dial taken down as far as it goes: never below 20, never a half piece.
    const { dials } = await visit(b, [...KEY('YA10'), K.Enter, K.Down, K.Down, K.Down, K.Enter, ...KEY('N')]);
    expect(dials).toEqual(['How many? 0', 'You pay 20']);
    expect(Number.isInteger(b.g.s.gold)).toBe(true);
    expect(b.g.s.gold).toBe(80);
    expect(moonglow(b.g).owed).toBe(199);
  });

  it('refuses a sale the party cannot pay down to the floor, as it would for no gold', async () => {
    const b = shorted(180, 5);
    const { dials } = await visit(b, [...KEY('YA10'), K.Enter, ...KEY('N')]);
    expect(dials).toEqual(['How many? 0']); // no pay dial: not the gold
    expect(moonglow(b.g).owed).toBe(180);
    expect(b.g.s.reagents[0]).toBe(0);
    expect(b.g.s.gold).toBe(5);
  });

  it('keeps refusing after atonement: the karma cleared, the gold still owed', async () => {
    const b = shorted(200, 500);
    for (const v of [HONESTY, JUSTICE, HONOR]) atoneAll(b.g, v);
    expect(debts(b.g)).toEqual([[], [], []]);
    const { said, dials } = await visit(b, [...KEY('Y'), K.Escape]);
    expect(said).toMatch(/200 gold/);
    expect(dials).toEqual(['You pay 200']);
    expect(moonglow(b.g).owed).toBe(200);
    expect(b.g.s.reagents[0]).toBe(0);
  });

  it('never refuses in Classic', async () => {
    const b = shorted(400, 100);
    b.g.options.rules = 'classic';
    syncEighths(b.g);
    const { said } = await visit(b, [...KEY('YA3'), K.Enter, ...KEY('6'), K.Enter, ...KEY('N')]);
    expect(said).not.toMatch(/400 gold/);
    expect(b.g.s.reagents[0]).toBe(3);
  });
});

describe('trades, healers and Hawkwind', () => {
  it('pays the honest trade of a place once', async () => {
    const b = shop(BRITAIN, 'healer');
    b.g.s.gold = 1000;
    b.g.s.size = 2;
    b.g.s.members[1].name = 'Iolo';
    b.g.s.members[1].status = 'P';
    steps(b.g, b.p, ['Yes', 'Curing', 'Yes', 'No']);
    b.g.options.input = 'controller';
    await talkTo(b.g, b.dir, fakeView());
    expect(b.g.karma.done).toContain('a:trade:6');
    expect(b.g.karma.done.filter((d) => d === 'a:healer:cure')).toHaveLength(1);
    b.g.s.members[1].status = 'P';
    steps(b.g, b.p, ['Yes', 'Curing', 'Yes', 'No']);
    await talkTo(b.g, b.dir, fakeView());
    expect(b.g.karma.done.filter((d) => d === 'a:healer:cure')).toHaveLength(1);
    expect(b.g.s.members[1].status).toBe('G');
  });

  it('pays a raise as raised, and as the healer’s raise', async () => {
    const b = shop(BRITAIN, 'healer');
    b.g.options.input = 'controller';
    b.g.s.gold = 1000;
    b.g.s.size = 2;
    b.g.s.members[1].name = 'Iolo';
    b.g.s.members[1].status = 'D';
    steps(b.g, b.p, ['Yes', 'Resurrection', 'Yes', 'No']);
    await talkTo(b.g, b.dir, fakeView());
    expect(b.g.karma.done).toEqual(expect.arrayContaining(['a:raised', 'a:healer:raise']));
    expect(b.g.karma.done).not.toContain('a:healer:cure');
  });

  it('pays blood given once, and costs nothing for blood refused', async () => {
    const give = shop(BRITAIN, 'healer');
    give.g.options.input = 'controller';
    Object.assign(give.g.s.members[0], { hp: 400, maxHp: 400, status: 'G' });
    steps(give.g, give.p, ['No', 'Yes']);
    await talkTo(give.g, give.dir, fakeView());
    expect(give.g.karma.done.filter((d) => d === 'a:bloodFirst')).toHaveLength(1);
    expect(give.g.s.members[0].hp).toBe(300);
    give.g.s.members[0].hp = 400;
    give.g.s.moves += 100;
    steps(give.g, give.p, ['No', 'Yes']);
    await talkTo(give.g, give.dir, fakeView());
    expect(give.g.karma.done.filter((d) => d === 'a:bloodFirst')).toHaveLength(1);
    // Each gift counted for Sacrifice's card (karma/hints.ts statLines), the first paid once.
    expect(give.g.karma.counts.bloodGiven).toBe(2);
    const refuse = shop(BRITAIN, 'healer');
    refuse.g.options.input = 'controller';
    Object.assign(refuse.g.s.members[0], { hp: 400, maxHp: 400, status: 'G' });
    const before = liveMeters(refuse.g);
    steps(refuse.g, refuse.p, ['No', 'No']);
    await talkTo(refuse.g, refuse.dir, fakeView());
    expect(liveMeters(refuse.g)).toEqual(before);
    expect(refuse.g.karma.debt[SACRIFICE]).toEqual({});
    expect(refuse.g.karma.done).not.toContain('a:bloodFirst');
    expect(refuse.g.karma.counts.bloodGiven).toBe(0);
  });

  it('pays Hawkwind’s one source on his first counsel (2026-12-18)', async () => {
    const b = shop(CASTLE, 'hawkwind');
    b.g.options.input = 'controller';
    b.g.s.members[0].status = 'G';
    steps(b.g, b.p, ['Honor', 'Take leave']);
    await talkTo(b.g, b.dir, fakeView());
    expect(b.g.karma.done.filter((id) => id.startsWith('a:hawkwind'))).toEqual(['a:hawkwind']);
  });

  it('pays the inn’s honest trade too', async () => {
    const b = shop(BRITAIN, 'inn');
    b.g.options.input = 'controller';
    b.g.s.gold = 1000;
    steps(b.g, b.p, ['Yes', 'Yes']);
    await talkTo(b.g, b.dir, fakeView()).catch(() => {});
    expect(b.g.karma.done).toContain('a:trade:6');
  });
});

describe('a merchant’s tinted words in the speech box (Dialog: Play, the default)', () => {
  /** Each character written while the game runs: its window and its ink. */
  function inks(g: U4Game): { text: () => string; at: (i: number) => [number, number] } {
    const chars: string[] = [];
    const out: [number, number][] = [];
    const print = g.text.printChar.bind(g.text);
    g.text.printChar = (ch: number) => {
      chars.push(ch >= 0x20 && ch < 0x7f ? String.fromCharCode(ch) : ' ');
      out.push([g.text.current, g.text.win.fg]);
      print(ch);
    };
    return { text: () => chars.join(''), at: (i) => out[i] };
  }

  /** `pay`gp for three Sulfur Ash in Play, each page of the box read: the words written, and where "Very" first is. */
  async function buyPlaying(b: ReturnType<typeof atShop>, pay: number): Promise<{ at: [number, number]; rest: [number, number] }> {
    b.g.options.dialog = 'play';
    b.g.inPlay = true;
    const w = inks(b.g);
    const typed = [...KEY('YA3'), K.Enter, ...KEY(String(pay)), K.Enter, ...KEY('N')];
    b.p.next = () => (waitsForKey(b.g) ? K.Space : typed.shift());
    await talkTo(b.g, b.dir, fakeView());
    const text = w.text();
    // The reply to the payment: its first word, after the price asked ("... You pay:") and the party's sum.
    const i = text.indexOf('Very', text.lastIndexOf('pay'));
    // What the merchant says next ("Anything else?"), in the box's own ink.
    const j = text.indexOf('Anything', i);
    expect(i).toBeGreaterThan(0);
    expect(j).toBeGreaterThan(i);
    return { at: w.at(i), rest: w.at(j) };
  }

  const SPEECH = 4;

  it('tints the reply to a first full payment blue in the box, and leaves the next words white', async () => {
    const b = shop(MOONGLOW, 'reagents');
    b.g.s.gold = 100;
    const { at, rest } = await buyPlaying(b, 6);
    expect(b.g.karma.done).toContain('a:vendor:0');
    expect(at).toEqual([SPEECH, Colour.virtueUp]);
    expect(rest).toEqual([SPEECH, Colour.brightWhite]);
  });

  it('tints the reply to a short payment red in the box', async () => {
    const b = shop(MOONGLOW, 'reagents');
    b.g.s.gold = 100;
    const { at } = await buyPlaying(b, 1);
    expect(moonglow(b.g).owed).toBe(10);
    expect(at).toEqual([SPEECH, Colour.virtueDown]);
  });
});
