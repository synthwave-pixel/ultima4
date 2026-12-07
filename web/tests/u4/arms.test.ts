import { beforeAll, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { Colour } from '../../src/ui/colours.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import type { U4Game } from '../../src/u4/game/game.ts';
import { talkTo } from '../../src/u4/game/talk.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import type { FakePlatform } from '../helpers.ts';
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
  it('lists its wares with their prices in a column, right-aligned', async () => {
    const { g, p, dir } = atShop(data, BRITAIN, 'weapons');
    g.s.gold = 100;
    steps(g, p, ['Buy', Pad.B, 'No']);
    let wares: string[] = [];
    const next = p.next!;
    p.next = () => {
      if (g.menuShown?.title === 'Wares' && !wares.length) wares = [...g.menuShown.labels];
      return next();
    };
    await talkTo(g, dir, fakeView()).catch(() => {});
    expect(wares.length).toBeGreaterThan(1);
    expect(new Set(wares.map((w) => w.length)).size).toBe(1);
    expect(new Set(wares.map((w) => w.search(/\S+gp$/) + w.match(/\S+gp$/)![0].length)).size).toBe(1);
    expect(wares.some((w) => /\S  +\d/.test(w))).toBe(true);
  });

  it('echoes the ware chosen in the log by its word, its price left off (Ultima V’s)', async () => {
    const { g, p, dir } = atShop(data, BRITAIN, 'weapons');
    g.s.gold = 100;
    steps(g, p, ['Buy', 'Daggers 2gp', K.Up, Pad.A, 'No']);
    await talkTo(g, dir, fakeView());
    // The echo is the line before the dealer's words on the ware (the fake log runs the menu's drawing into it).
    expect(p.log).toMatch(/Daggers\nWe sell/);
    expect(p.log).not.toMatch(/2gp\nWe sell/);
  });

  it('sells two daggers for 4gp, and never charges for what 99 will not hold (Classic; stock.test for 999)', async () => {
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
    full.g.options.rules = 'classic';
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

  it('titles the party box Damage or Defence while it weighs a ware, in Enhanced (as Cast’s Mana); Retro’s untitled', async () => {
    for (const [kind, ware, word] of [
      ['weapons', 'Daggers 2gp', 'Damage'],
      ['armour', 'Leather 200gp', 'Defence'],
    ] as const)
      for (const tileSet of ['standard', 'original'] as const) {
        const { g, p, dir } = atShop(data, BRITAIN, kind);
        g.options.tileSet = tileSet;
        crew(g, [[2, 1, 0, 'G']]); // a fighter, who may ready either
        g.s.gold = 500;
        g.inPlay = true;
        g.options.dialog = 'log';
        const border: Record<string, string> = {};
        steps(g, p, ['Buy', ware, K.Up, Pad.A, 'Keep it packed', 'No']);
        const next = p.next!;
        p.next = () => {
          const title = g.menuShown?.title;
          if (title === 'Wares' || title === 'Ready it?') border[title] ??= p.rows[0].join('');
          return next();
        };
        await talkTo(g, dir, fakeView());
        const want = tileSet === 'standard' ? word : '';
        expect(Object.keys(border).sort(), `${kind} ${tileSet}`).toEqual(['Ready it?', 'Wares']);
        for (const row of Object.values(border)) expect(row.includes(word), `${kind} ${tileSet}: ${row}`).toBe(want !== '');
        expect(p.rows[0].join(''), `${kind} ${tileSet}`).not.toContain(word); // gone with the weighing
      }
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
    expect(said(p)).toMatch(/Welcome to Windsor Armour Jean says: Welcome friend! Want to Buy or Sell\?/);
    expect(said(p)).toMatch(/What you try'n to pull\? You can't pay! Jean says: Good Bye\./);
    expect(said(p)).not.toMatch(/Anything else/);
  });

  it('sells leather armour, and buys it back at half', async () => {
    const { g, p, dir } = atShop(data, BRITAIN, 'armour');
    g.s.gold = 500;
    steps(g, p, ['Buy', 'Leather 200gp', Pad.A, 'No']);
    await talkTo(g, dir, fakeView());
    expect(said(p)).toMatch(/Leather Armour is both supple and strong/);
    expect(said(p)).toMatch(/Jean says: Good choice!/);
    expect([g.s.gold, g.s.armours[LEATHER]]).toEqual([300, 1]);
    const back = atShop(data, BRITAIN, 'armour');
    back.g.s.gold = 0;
    back.g.s.armours[LEATHER] = 3;
    steps(back.g, back.p, ['Sell', 'Leather (3)', K.Up, Pad.A, 'Yes', Pad.B]);
    await talkTo(back.g, back.dir, fakeView());
    expect(said(back.p)).toMatch(/I'll give ya 200gp for them\. Deal\?/);
    expect([back.g.s.gold, back.g.s.armours[LEATHER]]).toEqual([200, 1]);
  });

  it('sells no more than the gold can take below 9999, in every rule set (Ultima V’s sellMany)', async () => {
    for (const rules of ['classic', 'modern'] as const) {
      const { g, p, dir } = atShop(data, BRITAIN, 'armour');
      g.options.rules = rules;
      g.s.gold = 9850;
      g.s.armours[LEATHER] = 3;
      // 100gp each, room for one: offered as one, no dial.
      steps(g, p, ['Sell', 'Leather (3)', 'Yes', Pad.B]);
      await talkTo(g, dir, fakeView());
      expect(said(p)).not.toMatch(/for them/);
      expect([g.s.gold, g.s.armours[LEATHER]]).toEqual([9950, 2]);
    }
    {
      const { g, p, dir } = atShop(data, BRITAIN, 'armour');
      g.s.gold = 9750;
      g.s.armours[LEATHER] = 3;
      // Room for two: the dial stops at two.
      steps(g, p, ['Sell', 'Leather (3)', K.Up, K.Up, K.Up, Pad.A, 'Yes', Pad.B]);
      await talkTo(g, dir, fakeView());
      expect(said(p)).toMatch(/200gp for them/);
      expect([g.s.gold, g.s.armours[LEATHER]]).toEqual([9950, 1]);
    }
  });

  it('buys nothing where the gold can take none of it, and keeps the ware', async () => {
    const { g, p, dir } = atShop(data, BRITAIN, 'weapons');
    g.s.gold = 9990;
    g.s.weapons[MACE] = 1;
    steps(g, p, ['Sell', 'Mace (1)', Pad.B]);
    await talkTo(g, dir, fakeView());
    expect(said(p)).toMatch(/Thy purse can hold no more gold!/);
    expect(said(p)).not.toMatch(/Deal\?/);
    expect([g.s.gold, g.s.weapons[MACE]]).toEqual([9990, 1]);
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

/** Who stands in the shop: the members as given ([class, weapon, armour, status]), named Iolo, Dupre, ... */
function crew(
  g: { s: { size: number; members: { cls: number; weapon: number; armour: number; status: string; name: string; hp: number }[] } },
  who: [number, number, number, string][],
): void {
  const names = ['Iolo', 'Dupre', 'Jaana'];
  g.s.size = who.length;
  who.forEach(([cls, weapon, armour, status], i) =>
    Object.assign(g.s.members[i], { cls, weapon, armour, status, name: names[i], hp: 100 }),
  );
}

/** Each menu's title and labels as it is first shown, for the script's run. */
function menus(g: U4Game, p: FakePlatform): { title: string; labels: string[]; enabled: boolean[] }[] {
  const seen: { title: string; labels: string[]; enabled: boolean[] }[] = [];
  const next = p.next!;
  p.next = () => {
    const m = g.menuShown;
    if (m && seen.at(-1)?.title !== m.title) seen.push({ title: m.title, labels: [...m.labels], enabled: [...m.enabled] });
    return next();
  };
  return seen;
}

describe('a ware readied as it is bought (Ultima V’s shops.ts offerReady)', () => {
  const STAFF = 1;
  const SWORD = 6;

  it('readies two daggers’ one in a fighter’s hands, the staff back in the pack, by pad', async () => {
    const { g, p, dir } = atShop(data, BRITAIN, 'weapons');
    crew(g, [[2, STAFF, 0, 'G']]);
    g.s.gold = 100;
    steps(g, p, ['Buy', 'Daggers 2gp', K.Up, Pad.A, 'Iolo (Staff)', 'No']);
    const shown = menus(g, p);
    await talkTo(g, dir, fakeView());
    expect(shown.find((m) => m.title === 'Ready it?')?.labels).toEqual(['Keep it packed', 'Iolo (Staff)']);
    expect([g.s.members[0].weapon, g.s.weapons[DAGGER], g.s.weapons[STAFF], g.s.gold]).toEqual([DAGGER, 1, 1, 96]);
    expect(said(p)).toMatch(/Iolo readies it\./);
  });

  it('asks in a box titled Ready it? (Ultima V’s), not a talk’s untitled menu', async () => {
    const { g, p, dir } = atShop(data, BRITAIN, 'weapons');
    crew(g, [[2, STAFF, 0, 'G']]);
    g.s.gold = 100;
    g.inPlay = true; // (out of play a talk's menu is a page, titled)
    g.options.dialog = 'log'; // the merchant's words in the log, no pages to turn
    steps(g, p, ['Buy', 'Daggers 2gp', K.Up, Pad.A, 'Keep it packed', 'No']);
    let titled = false;
    const next = p.next!;
    p.next = () => {
      if (g.menuShown?.title === 'Ready it?') titled ||= p.rows.some((r) => r.join('').includes('Ready it?'));
      return next();
    };
    await talkTo(g, dir, fakeView());
    expect(titled).toBe(true);
  });

  it('greys a member whose class may not ready it, and a dead one: the bar steps to who may', async () => {
    const { g, p, dir } = atShop(data, BRITAIN, 'weapons');
    crew(g, [
      [0, 0, 0, 'G'], // a mage: no sword
      [2, 0, 0, 'D'], // a dead fighter
      [2, 0, 0, 'G'],
    ]);
    g.s.gold = 400;
    steps(g, p, ['Buy', 'Swords 300gp', Pad.A, K.Down, Pad.A, 'No']);
    const shown = menus(g, p);
    await talkTo(g, dir, fakeView());
    expect(shown.find((m) => m.title === 'Ready it?')?.enabled).toEqual([true, false, false, true]);
    expect(g.s.members.slice(0, 3).map((m) => m.weapon)).toEqual([0, 0, SWORD]);
    expect(g.s.weapons[SWORD]).toBe(0);
  });

  it('wears leather bought, Skin before', async () => {
    const { g, p, dir } = atShop(data, BRITAIN, 'armour');
    crew(g, [[2, 0, 0, 'G']]);
    g.s.gold = 500;
    steps(g, p, ['Buy', 'Leather 200gp', Pad.A, `Iolo (${data.exe.armourNames[0]})`, 'No']);
    await talkTo(g, dir, fakeView());
    expect([g.s.members[0].armour, g.s.armours[LEATHER], g.s.armours[0]]).toEqual([LEATHER, 0, 0]);
  });

  it('keeps it packed on B or Keep it packed', async () => {
    for (const keep of [Pad.B, 'Keep it packed'] as const) {
      const { g, p, dir } = atShop(data, BRITAIN, 'weapons');
      crew(g, [[2, STAFF, 0, 'G']]);
      g.s.gold = 100;
      steps(g, p, ['Buy', 'Daggers 2gp', Pad.A, keep, 'No']);
      await talkTo(g, dir, fakeView());
      expect([g.s.members[0].weapon, g.s.weapons[DAGGER]]).toEqual([STAFF, 1]);
      expect(said(p)).toMatch(/Anything else\?/);
    }
  });

  it('asks nothing where no one may ready it (a mage at the swords)', async () => {
    const { g, p, dir } = atShop(data, BRITAIN, 'weapons');
    crew(g, [[0, 0, 0, 'G']]);
    g.s.gold = 400;
    steps(g, p, ['Buy', 'Swords 300gp', Pad.A, 'No']);
    const shown = menus(g, p);
    await talkTo(g, dir, fakeView());
    expect(shown.map((m) => m.title)).not.toContain('Ready it?');
    expect(g.s.weapons[SWORD]).toBe(1);
  });

  it('takes the member’s number with letters', async () => {
    const { g, p, dir } = atShop(data, BRITAIN, 'weapons');
    g.options.input = 'letters';
    crew(g, [
      [2, 0, 0, 'G'],
      [2, 0, 0, 'G'],
    ]);
    g.s.gold = 100;
    p.keys.push(0x42, 0x43, 0x31, K.Enter, 0x32, 0x4e); // B, C (the dagger), 1, Enter, 2 (Dupre), N
    await talkTo(g, dir, fakeView());
    expect(g.s.members.slice(0, 2).map((m) => m.weapon)).toEqual([0, DAGGER]);
  });
});
