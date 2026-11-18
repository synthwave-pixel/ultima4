import { beforeAll, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { Colour } from '../../src/ui/colours.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { talkTo } from '../../src/u4/game/talk.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { steps, u4Files } from './helpers.ts';
import { atShop, fakeView, said } from './shopHelpers.ts';

const data = loadU4Data(u4Files());
beforeAll(() => useLexicon(u4Lexicon(data)));

const BRITAIN = 6;
const DAGGER = 2;
const MACE = 4;
const OIL = 9;
const LEATHER = 2;

describe('the weaponsmith (SHP_weapon)', () => {
  it('sells two daggers for 4gp, and never charges for what 99 will not hold', async () => {
    const { g, p, dir } = atShop(data, BRITAIN, 'weapons');
    g.s.gold = 100;
    steps(g, p, ['Buy', 'Daggers 2gp', K.Up, Pad.A, 'No']);
    await talkTo(g, dir, fakeView());
    expect(said(p)).toMatch(/Welcome to Windsor Weaponry Winston says: Welcome friend! Art thou here to Buy or Sell\?/);
    expect(said(p)).toMatch(/We sell the most deadly of daggers/);
    expect(said(p)).toMatch(/Winston says: A fine choice!/);
    expect(said(p)).toMatch(/Winston says: Fare thee well!/);
    expect([g.s.gold, g.s.weapons[DAGGER]]).toEqual([96, 2]);
    const full = atShop(data, BRITAIN, 'weapons');
    full.g.s.gold = 100;
    full.g.s.weapons[DAGGER] = 98;
    steps(full.g, full.p, ['Buy', 'Daggers 2gp', K.Up, K.Up, Pad.A, 'No']);
    await talkTo(full.g, full.dir, fakeView());
    expect([full.g.s.gold, full.g.s.weapons[DAGGER]]).toEqual([98, 99]);
  });

  it('says You have not the funds for even one!', async () => {
    const { g, p, dir } = atShop(data, BRITAIN, 'weapons');
    g.s.gold = 1;
    steps(g, p, ['Buy', 'Swords 300gp', 'No']);
    await talkTo(g, dir, fakeView());
    expect(said(p)).toMatch(/You have not the funds for even one! Anything else\?/);
    expect(g.s.gold).toBe(1);
  });

  it('buys back at half, each piece floored', async () => {
    const { g, p, dir } = atShop(data, BRITAIN, 'weapons');
    g.s.gold = 0;
    g.s.weapons[MACE] = 1;
    g.s.weapons[OIL] = 2;
    steps(g, p, ['Sell', 'Mace (1)', 'Yes', 'Flaming Oil (2)', K.Up, Pad.A, 'Yes', Pad.B]);
    await talkTo(g, dir, fakeView());
    expect(said(p)).toMatch(/I will give you 50gp for that Mace Deal\?/);
    expect(said(p)).toMatch(/I will give you 4gp for them\. Deal\?/);
    expect(said(p)).toMatch(/Fine! What else\?/);
    expect([g.s.gold, g.s.weapons[MACE], g.s.weapons[OIL]]).toEqual([54, 0, 0]);
  });

  it('weighs a ware against what each member has readied', async () => {
    const { g, p, dir } = atShop(data, BRITAIN, 'weapons');
    const view = fakeView();
    g.s.size = 3;
    g.s.gold = 0;
    g.s.members[0].cls = 2; // a fighter, with a staff
    g.s.members[0].weapon = 1;
    g.s.members[1].cls = 0; // a mage, who may not wield a sword
    g.s.members[2].cls = 2; // a fighter with the Mystic Sword
    g.s.members[2].weapon = 15;
    steps(g, p, ['Buy', 'Swords 300gp', 'No']);
    await talkTo(g, dir, view);
    expect(view.weighed).toContainEqual([
      { text: '+48', colour: Colour.brightGreen },
      { text: '--', colour: Colour.darkGray },
      { text: '-191', colour: Colour.brightRed },
      null,
      null,
      null,
      null,
      null,
    ]);
    // A staff against a staff: the same.
    expect(view.weighed[0][0]).toEqual({ text: '=', colour: Colour.brightWhite });
  });

  it('buys by the keyboard’s letters and numbers, as 1985 asked', async () => {
    const { g, p, dir } = atShop(data, BRITAIN, 'weapons');
    g.options.input = 'letters';
    g.s.gold = 100;
    p.keys.push(0x42, 0x43, 0x33, K.Enter, 0x4e); // B, C (the dagger), 3, Enter, N
    await talkTo(g, dir, fakeView());
    expect([g.s.gold, g.s.weapons[DAGGER]]).toEqual([94, 3]);
  });
});

describe('the armourer (SHP_armor)', () => {
  it('ends the visit at You can’t pay! (the Apple II’s)', async () => {
    const { g, p, dir } = atShop(data, BRITAIN, 'armour');
    g.s.gold = 10;
    steps(g, p, ['Buy', 'Leather 200gp']);
    await talkTo(g, dir, fakeView());
    expect(said(p)).toMatch(/Welcome to Windsor Armour Winston says: Welcome friend! Want to Buy or Sell\?/);
    expect(said(p)).toMatch(/What you try'n to pull\? You can't pay! Winston says: Good Bye\./);
    expect(said(p)).not.toMatch(/Anything else/);
  });

  it('sells leather armour, and buys it back at half', async () => {
    const { g, p, dir } = atShop(data, BRITAIN, 'armour');
    g.s.gold = 500;
    steps(g, p, ['Buy', 'Leather 200gp', Pad.A, 'No']);
    await talkTo(g, dir, fakeView());
    expect(said(p)).toMatch(/Leather Armour is both supple and strong/);
    expect(said(p)).toMatch(/Winston says: Good choice!/);
    expect([g.s.gold, g.s.armours[LEATHER]]).toEqual([300, 1]);
    const back = atShop(data, BRITAIN, 'armour');
    back.g.s.gold = 0;
    back.g.s.armours[LEATHER] = 3;
    steps(back.g, back.p, ['Sell', 'Leather (3)', K.Up, Pad.A, 'Yes', Pad.B]);
    await talkTo(back.g, back.dir, fakeView());
    expect(said(back.p)).toMatch(/I'll give ya 200gp for them\. Deal\?/);
    expect([back.g.s.gold, back.g.s.armours[LEATHER]]).toEqual([200, 1]);
  });

  it('weighs armour by what each member wears, and who may wear it', async () => {
    const { g, p, dir } = atShop(data, BRITAIN, 'armour');
    const view = fakeView();
    g.s.size = 2;
    g.s.gold = 0;
    g.s.members[0].cls = 0; // a mage in cloth: chain is not for a mage
    g.s.members[0].armour = 1;
    g.s.members[1].cls = 2; // a fighter in skin
    g.s.members[1].armour = 0;
    steps(g, p, ['Buy', 'Chain Mail 600gp']);
    await talkTo(g, dir, view);
    expect(view.weighed).toContainEqual([
      { text: '--', colour: Colour.darkGray },
      { text: '+64', colour: Colour.brightGreen },
      null,
      null,
      null,
      null,
      null,
      null,
    ]);
  });
});
