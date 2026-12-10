import { beforeAll, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { talkTo } from '../../src/u4/game/talk.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { steps, u4Files } from './helpers.ts';
import { atShop, fakeView, said } from './shopHelpers.ts';

const data = loadU4Data(u4Files());
beforeAll(() => useLexicon(u4Lexicon(data)));

const MOONGLOW = 5;
const BRITAIN = 6;
const DEN = 14;
const [HONESTY, JUSTICE, HONOR] = [0, 3, 5];

describe('the grocer (SHP_food)', () => {
  it('sells packs of 25 rations, no more than the gold and 9999 allow', async () => {
    const { g, p, dir } = atShop(data, BRITAIN, 'food');
    g.s.gold = 100;
    g.s.food = 0;
    steps(g, p, ['Yes', K.Up, K.Up, K.Up, Pad.A, 'No']);
    await talkTo(g, dir, fakeView());
    expect(said(p)).toMatch(/Welcome to Adventure Food Windrick says: Good day, and Welcome friend\./);
    expect(said(p)).toMatch(/We have the best adventure rations, 25 for only 40gp\./);
    expect(said(p)).toMatch(/Thank you\. Anything else\?.*Goodbye\. Come again!/);
    expect([g.s.gold, g.s.food]).toEqual([20, 5000]);
    const full = atShop(data, BRITAIN, 'food');
    full.g.s.gold = 1000;
    full.g.s.food = 999900 - 2500;
    steps(full.g, full.p, ['Yes', K.Up, K.Up, Pad.A, 'No']);
    await talkTo(full.g, full.dir, fakeView());
    expect([full.g.s.gold, full.g.s.food]).toEqual([960, 999900]);
  });

  it('says You cannot afford any! to the poor, and goodbye', async () => {
    const { g, p, dir } = atShop(data, BRITAIN, 'food');
    g.s.gold = 10;
    steps(g, p, ['Yes']);
    await talkTo(g, dir, fakeView());
    expect(said(p)).toMatch(/You cannot afford any! Goodbye\. Come again!/);
  });
});

describe('the pub (SHP_pub)', () => {
  it('serves plates of its specialty, a ration each', async () => {
    const { g, p, dir } = atShop(data, BRITAIN, 'pub');
    g.s.gold = 10;
    g.s.food = 0;
    steps(g, p, ['Food', K.Up, K.Up, Pad.A, 'No']);
    await talkTo(g, dir, fakeView());
    expect(said(p)).toMatch(/Sam says: Welcome to Jolly Spirits/);
    expect(said(p)).toMatch(/Our specialty is Lamb Chops, which costs 4gp\. How many plates would you like\?/);
    expect(said(p)).toMatch(/Here ye arr\. Somethin' else\?.*See ya mate!/);
    expect([g.s.gold, g.s.food]).toEqual([2, 200]);
  });

  it('tells its own rumour for its price, to a party that knows to ask', async () => {
    const { g, p, dir } = atShop(data, BRITAIN, 'pub');
    g.s.gold = 100;
    // Not yet heard of: not offered.
    steps(g, p, ['Ale', K.Right, K.Right, Pad.A, Pad.B, 'No']);
    await talkTo(g, dir, fakeView());
    expect(g.menuShown).toBeNull();
    expect(said(p)).toMatch(/'Fraid I can't help ya there friend!/);
    const known = atShop(data, BRITAIN, 'pub');
    known.g.s.gold = 100;
    known.g.words.add('black stone');
    steps(known.g, known.p, ['Ale', K.Right, K.Right, Pad.A, 'Black stone', 'No']);
    await talkTo(known.g, known.dir, fakeView());
    expect(said(known.p)).toMatch(/Here's a mug of our best\. That'll be 2gp\. You pay\?/);
    expect(said(known.p)).toMatch(/What'd ya like to know friend\?/);
    expect(said(known.p)).toMatch(/Sam says: Ah, the Black Stone\..*the wizard Merlin\./);
    expect(said(known.p)).toMatch(/Anythin' else\?.*See ya mate!/);
    expect(known.g.s.gold).toBe(78);
  });

  it('asks more gold where the rumour costs more', async () => {
    const { g, p, dir } = atShop(data, BRITAIN, 'pub');
    g.s.gold = 100;
    g.words.add('black stone');
    steps(g, p, ['Ale', K.Up, K.Up, K.Up, Pad.A, 'Black stone', K.Right, K.Up, K.Up, K.Up, K.Up, Pad.A, 'No']);
    await talkTo(g, dir, fakeView());
    expect(said(p)).toMatch(/That subject is a bit foggy, perhaps more gold will refresh my memory\. You give:/);
    expect(said(p)).toMatch(/Ah, the Black Stone/);
    expect(g.s.gold).toBe(80);
  });

  it('cannot help with another pub’s topic, the gold spent (the Apple II’s)', async () => {
    const { g, p, dir } = atShop(data, BRITAIN, 'pub');
    g.s.gold = 100;
    g.words.add('sextant');
    steps(g, p, ['Ale', K.Right, K.Right, K.Right, Pad.A, 'Sextant', 'No']);
    await talkTo(g, dir, fakeView());
    expect(said(p)).toMatch(/'Fraid I can't help ya there friend!/);
    expect(said(p)).not.toMatch(/For navigation/);
    expect(g.s.gold).toBe(68);
  });

  it('says Won’t pay for an ale under 2, and serves three at most', async () => {
    const { g, p, dir } = atShop(data, BRITAIN, 'pub');
    g.s.gold = 100;
    steps(g, p, ['Ale', K.Down, Pad.A]);
    await talkTo(g, dir, fakeView());
    expect(said(p)).toMatch(/Won't pay, eh\. Ya scum, be gone fore ey call the guards!/);
    expect(g.s.gold).toBe(100);
    const drunk = atShop(data, BRITAIN, 'pub');
    drunk.g.s.gold = 100;
    steps(drunk.g, drunk.p, ['Ale', Pad.A, 'Yes', 'Ale', Pad.A, 'Yes', 'Ale', Pad.A, 'Yes', 'Ale']);
    await talkTo(drunk.g, drunk.dir, fakeView());
    expect(said(drunk.p)).toMatch(/Sam says: Sorry, you seem to have too many\. Bye!/);
    expect(said(drunk.p).match(/Somethin' else/g)).toBeNull(); // after ale, one Anythin' else (the Apple II's)
    expect(drunk.g.s.gold).toBe(94);
  });

  it('says the party has not the gold for an ale under 2gp held, not that it will not pay', async () => {
    const { g, p, dir } = atShop(data, BRITAIN, 'pub');
    g.s.gold = 1;
    steps(g, p, ['Ale']);
    await talkTo(g, dir, fakeView());
    expect(said(p)).toMatch(/It seems that you have not the gold\. Good Day!/);
    expect(said(p)).not.toMatch(/Won't pay/);
    expect(g.s.gold).toBe(1);
  });
});

describe('the reagents (SHP_reagent)', () => {
  it('costs 4 honesty, justice and honor for paying short, and gives 2 each for the purchase', async () => {
    const { g, p, dir } = atShop(data, MOONGLOW, 'reagents');
    g.options.rules = 'classic'; // (Story and Modern pay nothing for a short payment: virtue.test)
    g.s.gold = 100;
    for (const v of [HONESTY, JUSTICE, HONOR]) g.s.karma[v] = 50;
    steps(g, p, ['Yes', 'Sulfur Ash 2gp', K.Up, K.Up, Pad.A, K.Down, Pad.A, 'No']);
    await talkTo(g, dir, fakeView());
    expect(said(p)).toMatch(/A blind woman turns to you and says: Welcome to Magical Herbs I am Margot Are you in need of Reagents\?/);
    expect(said(p)).toMatch(/Very well, we sell Sulfur Ash for 2gp\. How many would you like\?/);
    expect(said(p)).toMatch(/Very good, that will be 6gp\. You pay:/);
    expect(said(p)).toMatch(/Margot says: Perhaps another time then\.\.\.\. and slowly turns away\./);
    expect([g.s.gold, g.s.reagents[0]]).toEqual([95, 3]);
    expect([HONESTY, JUSTICE, HONOR].map((v) => g.s.karma[v])).toEqual([48, 48, 48]);
    const honest = atShop(data, MOONGLOW, 'reagents');
    honest.g.s.gold = 100;
    for (const v of [HONESTY, JUSTICE, HONOR]) honest.g.s.karma[v] = 50;
    steps(honest.g, honest.p, ['Yes', 'Sulfur Ash 2gp', K.Up, K.Up, Pad.A, Pad.A, 'No']);
    await talkTo(honest.g, honest.dir, fakeView());
    expect([HONESTY, JUSTICE, HONOR].map((v) => honest.g.s.karma[v])).toEqual([52, 52, 52]);
    expect(honest.g.s.gold).toBe(94);
  });

  it('caps the reagents at 99 in Classic (stock.test: 999 in Story and Modern)', async () => {
    const { g, p, dir } = atShop(data, MOONGLOW, 'reagents');
    g.options.rules = 'classic';
    g.s.gold = 100;
    g.s.reagents[5] = 98;
    steps(g, p, ['Yes', 'Black Pearl 9gp', K.Up, K.Up, Pad.A, Pad.A, 'No']);
    await talkTo(g, dir, fakeView());
    expect([g.s.gold, g.s.reagents[5]]).toEqual([91, 99]);
  });

  it('buys by the keyboard’s letters and numbers, as 1985 asked', async () => {
    const { g, p, dir } = atShop(data, MOONGLOW, 'reagents');
    g.options.input = 'letters';
    g.s.gold = 100;
    g.s.reagents[1] = 0;
    p.keys.push(0x59, 0x42, 0x32, K.Enter, 0x31, 0x30, K.Enter, 0x4e); // Y, B (ginseng), 2, 10, N
    await talkTo(g, dir, fakeView());
    expect([g.s.gold, g.s.reagents[1]]).toEqual([90, 2]);
  });
});

describe('the guild (SHP_guild)', () => {
  it('sells torches, gems and keys, and the sextant once heard of', async () => {
    const { g, p, dir } = atShop(data, DEN, 'guild');
    g.s.gold = 1000;
    g.s.torches = 0;
    steps(g, p, ['Yes', 'Torches 50gp', 'Yes', 'No']);
    await talkTo(g, dir, fakeView());
    expect(said(p)).toMatch(/Avast ye mate! Shure ye wishes to buy from ol' One Eyed Willey\?/);
    expect(said(p)).toMatch(/One Eyed Willey says: Welcome to Pirate's Guild Like to see my goods\?/);
    expect(said(p)).toMatch(/Fine\.\.\.fine\.\.\. One Eyed Willey says: See more\?/);
    expect(said(p)).toMatch(/One Eyed Willey says: See ya matie!/);
    expect([g.s.gold, g.s.torches]).toEqual([950, 5]);
    const menus: string[][] = [];
    const sextant = atShop(data, DEN, 'guild');
    sextant.g.s.gold = 1000;
    sextant.g.words.add('sextant');
    steps(sextant.g, sextant.p, ['Yes', 'Sextant 900gp', 'Yes', 'No']);
    await talkTo(sextant.g, sextant.dir, fakeView());
    expect([sextant.g.s.gold, sextant.g.s.sextants]).toEqual([100, 1]);
    const unheard = atShop(data, DEN, 'guild');
    let k = 0;
    unheard.p.next = () => {
      menus.push([...(unheard.g.menuShown?.labels ?? [])]);
      return [Pad.A, Pad.B, Pad.B][k++];
    };
    await talkTo(unheard.g, unheard.dir, fakeView());
    expect(menus[1]).toEqual(['Torches    50gp', 'Magic Gems 60gp', 'Magic Keys 60gp']); // the prices in a column
  });

  it('grumbles at a No and shows more; says Buzz off swine! to the poor', async () => {
    const { g, p, dir } = atShop(data, DEN, 'guild');
    g.s.gold = 1000;
    steps(g, p, ['Yes', 'Magic Keys 60gp', 'No', 'No']);
    await talkTo(g, dir, fakeView());
    expect(said(p)).toMatch(/Hmmm\.\.\.Grmbl\.\.\. One Eyed Willey says: See more\?/);
    expect(g.s.gold).toBe(1000);
    const poor = atShop(data, DEN, 'guild');
    poor.g.s.gold = 10;
    steps(poor.g, poor.p, ['Yes', 'Torches 50gp', 'Yes']);
    await talkTo(poor.g, poor.dir, fakeView());
    expect(said(poor.p)).toMatch(/What\? Can't pay! Buzz off swine!/);
    expect(said(poor.p)).not.toMatch(/See ya matie/);
  });
});
