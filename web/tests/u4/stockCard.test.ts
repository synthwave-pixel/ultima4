import { beforeAll, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { wrap } from '../../src/game/menu.ts';
import { Colour } from '../../src/ui/colours.ts';
import type { ShopKind } from '../../src/u4/data/shopText.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { enhanced, enhancedPanel } from '../../src/u4/game/enhanced.ts';
import type { U4Game } from '../../src/u4/game/game.ts';
import type { ShopView } from '../../src/u4/game/shops.ts';
import { GUILD_USES, REAGENT_USES, stockLines } from '../../src/u4/game/stockCard.ts';
import { talkTo } from '../../src/u4/game/talk.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { steps, u4Files } from './helpers.ts';
import { atShop, fakeView } from './shopHelpers.ts';

const data = loadU4Data(u4Files());
beforeAll(() => useLexicon(u4Lexicon(data)));

const MOONGLOW = 5;
const BRITAIN = 6;
const DEN = 14;
const DAGGER = 2;
const OIL = 9;
const LEATHER = 2;

/** The panel's rows 0-10 (the box's top border, the members, food and gold) as text, column 0x18 on. */
const panelRows = (p: { rows: string[][] }): string[] => p.rows.slice(0, 11).map((r) => r.slice(0x18).join(''));

/**
 * A shop's view whose panel draws as the game's does: Enhanced's own (enhanced.ts), and Retro's food and gold line as
 * play.ts draws it (row 10, four figures each, the spell's sign between).
 */
function drawnView(g: U4Game): ShopView {
  const v = fakeView(g);
  return {
    ...v,
    panel: (weigh) => {
      v.panel(weigh);
      if (enhanced(g)) return enhancedPanel(g, weigh);
      const four = (n: number): string => String(n).padStart(4, '0');
      g.text.select(0);
      g.text.moveTo(0x18, 10);
      g.print(`F:${four(Math.floor(g.s.food / 100))} * G:${four(g.s.gold)}`);
    },
  };
}

/**
 * A visit to `kind`'s counter in place `loc` in `tileSet`'s look, played by `script` (steps): the panel's rows each
 * time a menu titled `title` waits on a key, by the bar's line; every dial's lines (the number, its caption) by title.
 */
async function visit(
  loc: number,
  kind: ShopKind,
  tileSet: 'standard' | 'original',
  script: (string | number)[],
  set: (g: U4Game) => void,
  title = '',
): Promise<{ panels: Map<number, string[]>; dials: [string, string[]][]; end: string[] }> {
  const { g, p, dir } = atShop(data, loc, kind);
  g.options.tileSet = tileSet;
  g.inPlay = true;
  g.options.dialog = 'log';
  set(g);
  const panels = new Map<number, string[]>();
  const dials: [string, string[]][] = [];
  steps(g, p, script);
  const next = p.next!;
  p.next = () => {
    const m = g.menuShown;
    if (m?.title === title) panels.set(m.at, panelRows(p));
    if (m && m.labels.length > 1 && m.enabled.length === 1) dials.push([m.title, [...m.labels]]);
    return next();
  };
  await talkTo(g, dir, drawnView(g));
  return { panels, dials, end: panelRows(p) };
}

describe('the reagents’ and the guild’s words on the card (stockCard.ts)', () => {
  it('has a use for each of the eight reagents and the guild’s four goods, each in four of the card’s rows', () => {
    expect(REAGENT_USES).toHaveLength(8);
    expect(GUILD_USES).toHaveLength(4);
    // The narrower panel's (Enhanced's fifteen): Retro's title on the first row leaves Held, the price and four.
    for (const use of [...REAGENT_USES, ...GUILD_USES]) expect(wrap(use, 15).length, use).toBeLessThanOrEqual(4);
  });

  it('says what is held red at none, the price grey', () => {
    expect(stockLines(0, '2gp each', 'x')).toEqual([
      { text: 'Held: 0', colour: Colour.brightRed },
      { text: '2gp each', colour: Colour.lightGray },
      { text: 'x' },
    ]);
    expect(stockLines(7, '2gp each', 'x')[0]).toEqual({ text: 'Held: 7', colour: undefined });
  });
});

describe('the reagent shop’s card and dial', () => {
  for (const tileSet of ['standard', 'original'] as const)
    it(`shows the bar’s reagent on the panel: held, price, use (${tileSet})`, async () => {
      const { panels, end } = await visit(
        MOONGLOW,
        'reagents',
        tileSet,
        ['Yes', K.Down, Pad.B],
        (g) => {
          g.s.reagents[0] = 7;
          g.s.reagents[1] = 0;
        },
        'Your Interest',
      );
      const ash = panels.get(0)!.join('|');
      const ginseng = panels.get(1)!.join('|');
      expect(ash).toContain('Sulfur Ash');
      expect(ash).toContain('Held: 7');
      expect(ash).toContain('2gp each');
      expect(ash).toContain('Fire and light');
      expect(ginseng).toContain('Ginseng');
      expect(ginseng).toContain('Held: 0');
      // Enhanced's title on the box's top border, Retro's on the panel's first row.
      expect(panels.get(1)![tileSet === 'standard' ? 0 : 1]).toContain('Ginseng');
      // The border's title gone with the card.
      expect(end[0]).not.toContain('Ginseng');
    });

  it('captions the How many? dial with what is held now and after', async () => {
    const { dials } = await visit(MOONGLOW, 'reagents', 'standard', ['Yes', 'Sulfur Ash 2gp', K.Up, K.Up, Pad.A, Pad.A, 'No'], (g) => {
      g.s.gold = 100;
      g.s.reagents[0] = 7;
    });
    const many = dials.filter(([t]) => t === 'How many?').map(([, l]) => l);
    expect(many[0]).toEqual(['1', '2gp', 'Held: 7 -> 8']);
    expect(many.at(-1)).toEqual(['3', '6gp', 'Held: 7 -> 10']);
  });
});

describe('the guild’s card', () => {
  it('shows the bar’s good: held, a lot’s size and price, its use; the sextant’s one at its price', async () => {
    const { panels } = await visit(
      DEN,
      'guild',
      'original',
      ['Yes', K.Down, K.Down, K.Down, Pad.B],
      (g) => {
        g.s.torches = 3;
        g.s.gems = 0;
        g.s.sextants = 0;
        g.words.add('sextant');
      },
      "Wat'l it be",
    );
    const torches = panels.get(0)!.join('|');
    expect(torches).toContain('Torches');
    expect(torches).toContain('Held: 3');
    expect(torches).toContain('5 for 50gp');
    expect(torches).toContain('Light in a');
    expect(panels.get(1)!.join('|')).toContain('Held: 0');
    const sextant = panels.get(3)!.join('|');
    expect(sextant).toContain('Sextant');
    expect(sextant).toContain('900gp');
    expect(sextant).not.toContain('1 for');
  });
});

describe('the food’s dials', () => {
  it('captions the grocer’s Packs with the rations now and after', async () => {
    const { dials } = await visit(BRITAIN, 'food', 'standard', ['Yes', K.Up, K.Up, Pad.A, 'No'], (g) => {
      g.s.gold = 100;
      g.s.food = 1050; // 10 rations and a half
    });
    expect(dials.filter(([t]) => t === 'Packs').at(-1)![1]).toEqual(['2', '80gp', 'Food: 10 -> 60']);
  });

  it('captions the pub’s Plates with the rations now and after', async () => {
    const { dials } = await visit(BRITAIN, 'pub', 'standard', ['Food', K.Up, Pad.A, 'No'], (g) => {
      g.s.gold = 10;
      g.s.food = 500;
    });
    expect(dials.filter(([t]) => t === 'Plates').at(-1)![1]).toEqual(['2', '8gp', 'Food: 5 -> 7']);
  });
});

describe('the armouries: what is held', () => {
  for (const tileSet of ['standard', 'original'] as const)
    it(`says on the panel how many of the bar’s ware the party holds, beside the weighing (${tileSet})`, async () => {
      const { panels, end } = await visit(
        BRITAIN,
        'weapons',
        tileSet,
        ['Buy', K.Down, Pad.B, 'No'],
        (g) => {
          g.s.gold = 100;
          g.s.food = 4200;
          g.s.weapons[DAGGER] = 4;
        },
        'Wares',
      );
      const row = tileSet === 'standard' ? 9 : 10;
      const first = panels.get(0)![row];
      expect(first).toMatch(/^Held:\d+/);
      expect(panels.get(1)![row]).toMatch(/^Held:4\b/); // Daggers, the weaponsmith's second
      expect(first).toMatch(/G:0*100/); // the gold left beside it
      expect(end[row]).toMatch(/^F:0*42/); // the food back after
    });

  it('captions the buying dial with what is held now and after', async () => {
    const { dials } = await visit(BRITAIN, 'weapons', 'standard', ['Buy', 'Daggers 2gp', K.Up, Pad.A, 'No'], (g) => {
      g.s.gold = 100;
      g.s.weapons[DAGGER] = 4;
    });
    expect(dials.filter(([t]) => t === 'How many?').at(-1)![1]).toEqual(['2', '4gp', 'Held: 4 -> 6']);
  });

  it('captions the selling dial with what is held now and after', async () => {
    const { dials } = await visit(BRITAIN, 'weapons', 'standard', ['Sell', 'Flaming Oil (3)', K.Up, Pad.A, 'Yes', Pad.B], (g) => {
      g.s.gold = 0;
      g.s.weapons[OIL] = 3;
    });
    expect(dials.filter(([t]) => t === 'How many?').at(-1)![1]).toEqual(['2', '4gp', 'Held: 3 -> 1']);
  });

  it('captions the armourer’s dial too', async () => {
    const { dials } = await visit(BRITAIN, 'armour', 'standard', ['Buy', 'Leather 200gp', Pad.A, 'No'], (g) => {
      g.s.gold = 500;
      g.s.armours[LEATHER] = 1;
    });
    expect(dials.filter(([t]) => t === 'How many?').at(-1)![1]).toEqual(['1', '200gp', 'Held: 1 -> 2']);
  });
});
