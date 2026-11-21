import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { readyArm } from '../../src/u4/game/arms.ts';
import { CHEATS, DEV_CHEATS } from '../../src/u4/game/cheats.ts';
import type { U4Game } from '../../src/u4/game/game.ts';
import { mixCommand } from '../../src/u4/game/mix.ts';
import { search, somethingHere, type SearchView } from '../../src/u4/game/search.ts';
import { makeable } from '../../src/u4/game/spellCard.ts';
import { addStock, room, stockCap, weaponKind } from '../../src/u4/game/stock.ts';
import { talkTo } from '../../src/u4/game/talk.ts';
import { enter } from '../../src/u4/game/town.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { validVirtueState } from '../../src/u4/game/virtue.ts';
import { readParty, writeParty } from '../../src/u4/state/party.ts';
import { steps } from './helpers.ts';
import { data, memoryStore, party } from './magicHelpers.ts';
import { atShop, fakeView } from './shopHelpers.ts';

/**
 * Stocks to 999, one storage for every mode, Classic's 99 a soft cap (the owner's ruling after 12d): the reagents,
 * mixtures, torches, gems, keys, daggers and flasks of oil held to 999 in Story and Modern; Classic adds no further than
 * 99 but never takes away what a switch of rules brought over it (stock.ts). Other arms, armour and sextants stay at 99.
 */

beforeAll(() => useLexicon(u4Lexicon(data)));
beforeEach(memoryStore);
afterEach(() => useStore());

type Rules = 'story' | 'modern' | 'classic';
const [ASH, PEARL, MANDRAKE] = [0, 5, 7];
const [DAGGER, SWORD, OIL] = [2, 6, 9];
const [MOONGLOW, BRITAIN, DEN] = [5, 6, 14];

describe('the caps and the one addition (stock.ts)', () => {
  it('holds a consumable to 999 in Story and Modern, 99 in Classic; a ware to 99 in every mode', () => {
    expect([stockCap('story', 'consumable'), stockCap('modern', 'consumable'), stockCap('classic', 'consumable')]).toEqual([999, 999, 99]);
    expect((['story', 'modern', 'classic'] as const).map((r) => stockCap(r, 'ware'))).toEqual([99, 99, 99]);
    expect([DAGGER, OIL].map(weaponKind)).toEqual(['consumable', 'consumable']);
    expect([0, 1, SWORD, 15].map(weaponKind)).toEqual(['ware', 'ware', 'ware', 'ware']);
  });

  it('never adds past the cap, and never lowers a count already over it', () => {
    expect(addStock(98, 5, 99)).toBe(99);
    expect(addStock(10, 5, 99)).toBe(15);
    expect(addStock(990, 20, 999)).toBe(999);
    expect(addStock(500, 5, 99)).toBe(500);
    expect([room(95, 99), room(99, 99), room(500, 99)]).toEqual([4, 0, 0]);
  });

  it('keeps 999 in PARTY.SAV: nothing on reading clamps it', () => {
    const p = readParty(data.files.get('PARTY.NEW'));
    p.reagents.fill(999);
    p.mixtures.fill(999);
    [p.torches, p.gems, p.keys] = [999, 999, 999];
    p.weapons[DAGGER] = p.weapons[OIL] = 999;
    const back = readParty(writeParty(p));
    expect([back.reagents[ASH], back.mixtures[25], back.torches, back.gems, back.keys, back.weapons[DAGGER], back.weapons[OIL]]).toEqual([
      999, 999, 999, 999, 999, 999, 999,
    ]);
  });
});

/** Talk to the shop of `kind` in `loc` under `rules`, the keys `script`; the game after. */
async function shop(
  loc: number,
  kind: 'reagents' | 'weapons' | 'guild',
  rules: Rules,
  set: (g: U4Game) => void,
  script: (string | number)[],
) {
  const { g, p, dir } = atShop(data, loc, kind);
  g.options.rules = rules;
  g.s.gold = 9000;
  set(g);
  const menus: { title: string; enabled: boolean[]; labels: string[] }[] = [];
  steps(g, p, script);
  const next = p.next!;
  p.next = () => {
    if (g.menuShown) menus.push({ title: g.menuShown.title, enabled: [...g.menuShown.enabled], labels: [...g.menuShown.labels] });
    return next();
  };
  await talkTo(g, dir, fakeView());
  return { g, menus };
}

describe('the shops add through stock.ts', () => {
  it('sells reagents to 999 in Modern; in Classic to 99, and greys one held over it, untouched', async () => {
    const modern = await shop(MOONGLOW, 'reagents', 'modern', (g) => (g.s.reagents[PEARL] = 997), [
      'Yes',
      'Black Pearl 9gp',
      K.Right,
      Pad.A,
      Pad.A,
      'No',
    ]);
    expect(modern.g.s.reagents[PEARL]).toBe(999);
    const classic = await shop(MOONGLOW, 'reagents', 'classic', (g) => (g.s.reagents[PEARL] = 500), ['Yes', Pad.B]);
    const list = classic.menus.find((m) => m.title === 'Your Interest')!;
    expect(list.enabled[PEARL]).toBe(false);
    expect(classic.g.s.reagents[PEARL]).toBe(500);
  });

  it('sells daggers to 999 in Modern and a sword to 99; Classic greys daggers held over 99', async () => {
    const modern = await shop(BRITAIN, 'weapons', 'modern', (g) => (g.s.weapons[DAGGER] = 990), [
      'Buy',
      'Daggers 2gp',
      K.Right,
      K.Right,
      Pad.A,
      'No',
    ]);
    expect(modern.g.s.weapons[DAGGER]).toBe(999);
    const swords = await shop(BRITAIN, 'weapons', 'modern', (g) => (g.s.weapons[SWORD] = 98), ['Buy', Pad.B]);
    expect(swords.menus.find((m) => m.title === 'Wares')!.enabled).toContain(true);
    const sword = await shop(BRITAIN, 'weapons', 'modern', (g) => (g.s.weapons[SWORD] = 99), ['Buy', Pad.B]);
    const wares = sword.menus.find((m) => m.title === 'Wares')!;
    expect(wares.enabled[wares.labels.findIndex((l) => l.startsWith('Swords'))]).toBe(false);
    const classic = await shop(BRITAIN, 'weapons', 'classic', (g) => (g.s.weapons[DAGGER] = 500), ['Buy', Pad.B]);
    const c = classic.menus.find((m) => m.title === 'Wares')!;
    expect(c.enabled[c.labels.findIndex((l) => l.startsWith('Daggers'))]).toBe(false);
    expect(classic.g.s.weapons[DAGGER]).toBe(500);
  });

  it('sells the guild’s packs to 999 in Modern; in Classic greys a good held over 99', async () => {
    const modern = await shop(DEN, 'guild', 'modern', (g) => (g.s.torches = 997), ['Yes', 'Torches 50gp', 'Yes', 'No']);
    expect(modern.g.s.torches).toBe(999);
    const classic = await shop(DEN, 'guild', 'classic', (g) => (g.s.gems = 500), ['Yes', Pad.B]);
    expect(classic.menus.find((m) => m.title === "Wat'l it be")!.enabled[1]).toBe(false);
    expect(classic.g.s.gems).toBe(500);
  });
});

/** A party on the mandrake's (or nightshade's) square at the new moons, under `rules`. */
function onReagent(what: 'mandrake' | 'nightshade', rules: Rules) {
  const { g, said } = party();
  g.options.rules = rules;
  const at = data.exe.items.search.finds.find((f) => f.what === what)!;
  if (at.place) {
    [g.s.x, g.s.y] = data.exe.places[at.place - 1];
    enter(g, () => {});
  }
  [g.s.x, g.s.y] = [at.x, at.y];
  [g.s.trammel, g.s.felucca, g.s.moves, g.s.lastFound] = [0, 0, 0x1234, 0];
  const view: SearchView = { say: (t) => void said.push(t), panel: () => {}, draw: () => {} };
  return { g, said, view };
}

describe('Search’s reagents', () => {
  it('finds to 999 in Modern, dropping what passes it; Classic never lowers 500', async () => {
    const m = onReagent('mandrake', 'modern');
    m.g.s.reagents[MANDRAKE] = 995;
    await search(m.g, m.view);
    expect(m.g.s.reagents[MANDRAKE]).toBe(999);
    expect(m.said).toContain('Dropped some!');
    const c = onReagent('mandrake', 'classic');
    c.g.s.reagents[MANDRAKE] = 500;
    await search(c.g, c.view);
    expect(c.g.s.reagents[MANDRAKE]).toBe(500);
    expect(c.said).toContain('Dropped some!');
  });

  for (const rules of ['story', 'modern'] as const)
    it(`${rules}: holds each reagent to its own sixteen moves, kept beside the save`, async () => {
      const m = onReagent('mandrake', rules);
      await search(m.g, m.view);
      expect(m.said).toContain('Mandrake Root!');
      // The nightshade in the same sixteen moves: found too (one shared tier held it back).
      const n = onReagent('nightshade', rules);
      n.g.virtue = m.g.virtue;
      n.g.s.lastFound = m.g.s.lastFound;
      expect(somethingHere(n.g)).toBe(true);
      await search(n.g, n.view);
      expect(n.said).toContain('Nightshade!');
      expect(m.g.virtue.found).toEqual([0x1234 & 0xf0, 0x1234 & 0xf0]);
      // Each again in its own tier: refused, then found the next.
      m.said.length = 0;
      expect(somethingHere(m.g)).toBe(false);
      await search(m.g, m.view);
      expect(m.said.at(-1)).toBe('Nothing Here!');
      m.g.s.moves += 16;
      await search(m.g, m.view);
      expect(m.said).toContain('Mandrake Root!');
    });

  it('classic: one tier for both, in PARTY.SAV as 1985', async () => {
    const m = onReagent('mandrake', 'classic');
    await search(m.g, m.view);
    expect(m.g.s.lastFound).toBe(0x1234 & 0xf0);
    const n = onReagent('nightshade', 'classic');
    n.g.s.lastFound = m.g.s.lastFound;
    expect(somethingHere(n.g)).toBe(false);
    await search(n.g, n.view);
    expect(n.said.at(-1)).toBe('Nothing Here!');
  });

  it('an older save’s virtue state has both reagents free', () => {
    expect(validVirtueState({}).found).toEqual([-1, -1]);
    expect(validVirtueState({ found: [16, 'x'] }).found).toEqual([16, -1]);
  });
});

describe('mixing, readying and the cheats add through stock.ts', () => {
  it('mixes to 999 in Modern; Classic makes none past 99 and keeps 500', async () => {
    const { g, p, view } = party();
    g.options.rules = 'modern';
    g.s.reagents[3] = g.s.reagents[4] = 50; // spider silk, blood moss: Blink
    g.s.mixtures[1] = 990;
    expect(makeable(g, 1)).toBe(9);
    p.keys.push(Pad.A, K.Right, Pad.A, Pad.B);
    await mixCommand(g, view);
    expect(g.s.mixtures[1]).toBe(999);
    g.options.rules = 'classic';
    g.s.mixtures[1] = 500;
    expect(makeable(g, 1)).toBe(0);
  });

  it('puts a readied dagger back to 999 in Modern; Classic never lowers 500', () => {
    const { g } = party();
    g.options.rules = 'modern';
    g.s.weapons[DAGGER] = 998;
    g.s.members[0].weapon = DAGGER;
    readyArm(g, 'weapon', 0, 0);
    expect(g.s.weapons[DAGGER]).toBe(999);
    g.options.rules = 'classic';
    g.s.weapons[DAGGER] = 500;
    g.s.members[0].weapon = DAGGER;
    readyArm(g, 'weapon', 0, 0);
    expect(g.s.weapons[DAGGER]).toBe(500);
  });

  it('cheats to 999 in Modern, 99 in Classic, never lowering', async () => {
    const cheat = (label: string) => [...CHEATS, ...DEV_CHEATS].find((c) => c.label === label)!;
    const { g } = party();
    g.options.rules = 'modern';
    [g.s.gems, g.s.keys, g.s.torches] = [995, 0, 999];
    await cheat('Gems, keys, torches').apply(g);
    expect([g.s.gems, g.s.keys, g.s.torches]).toEqual([999, 10, 999]);
    g.s.reagents = [980, 0, 0, 0, 0, 0, 990, 0];
    await cheat('Reagents').apply(g);
    await cheat('Nightshade, mandrake').apply(g);
    expect(g.s.reagents).toEqual([999, 30, 30, 30, 30, 30, 999, 30]);
    g.s.mixtures[4] = 995;
    await cheat('Mix 10 of every spell').apply(g);
    expect(g.s.mixtures[4]).toBe(999);
    g.options.rules = 'classic';
    [g.s.gems, g.s.keys] = [500, 95];
    await cheat('Gems, keys, torches').apply(g);
    expect([g.s.gems, g.s.keys]).toEqual([500, 99]);
  });
});
