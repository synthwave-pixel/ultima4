import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FIGURES, HAIR, HUES, SKIN } from '../../src/game/appearance.ts';
import { presetLook } from '../../src/game/companionLooks.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { useSaves } from '../../src/game/saveCodec.ts';
import { ultima4Saves } from '../../src/u4/game/saves.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { enter } from '../../src/u4/game/town.ts';
import { townLook, townsfolkFigure } from '../../src/u4/game/townLooks.ts';
import { FIGURE_CELLS_AT } from '../../src/u4/ui/figures.ts';
import { FakePlatform } from '../helpers.ts';
import { testArt } from './remasteredHelpers.ts';
import { data, drawOnce, seen } from './viewHelpers.ts';

/**
 * Ultima IV's townsfolk in Remastered (townLooks.ts; docs/superpowers/specs/2026-12-07-u4-figures-design.md): each
 * person of a trade and each townsman dressed in a look of their own, chosen from their place and slot.
 */

/** A game in place `loc` (1-16), as entered. */
function inPlace(loc: number): U4Game {
  const g = new U4Game(data, new FakePlatform());
  [g.s.x, g.s.y] = data.exe.places[loc - 1];
  enter(g, () => {});
  return g;
}

interface Person {
  g: U4Game;
  slot: number;
}

/** Every person in the sixteen places (first floors), with their conversation's pronoun and name. */
const everyone = ((): (Person & { base: number; she: boolean; name: string; talks: boolean })[] => {
  const out = [];
  for (let loc = 1; loc <= 16; loc++) {
    const g = inPlace(loc);
    const n = g.monsters;
    for (let slot = 0; slot < 32; slot++) {
      if (!n.baseTile[slot]) continue;
      const rec = n.talk[slot] ? g.town!.talk[n.talk[slot] - 1] : null;
      out.push({ g, slot, base: n.baseTile[slot], she: /^she/i.test(rec?.pronoun ?? ''), name: rec?.name ?? '', talks: !!rec });
    }
  }
  return out;
})();

const find = (test: (p: (typeof everyone)[number]) => boolean): Person => {
  const p = everyone.find(test);
  if (!p) throw new Error('nobody so');
  return p;
};

const r = testArt();
const isTrade = (t: number): boolean => t >= 0x20 && t <= 0x2f;
/** The robes' standing and striding cells (figures.ts: the fifth of the shared figures). */
const WOMEN = [FIGURE_CELLS_AT + 16, FIGURE_CELLS_AT + 17];

describe('townLook', () => {
  it('is the same for the same place, floor and slot', () => {
    expect(townLook(6, 1, 12)).toEqual(townLook(6, 1, 12));
    expect(townLook(1, 1, 12)).not.toEqual(townLook(1, 2, 12));
  });

  it('varies over a town: skins, hues and hair', () => {
    const looks = Array.from({ length: 32 }, (_, k) => townLook(6, 1, k));
    expect(new Set(looks.map((l) => l.skin)).size).toBeGreaterThanOrEqual(5);
    expect(new Set(looks.map((l) => l.main)).size).toBeGreaterThanOrEqual(5);
    expect(new Set(looks.map((l) => l.hair)).size).toBeGreaterThanOrEqual(4);
  });

  it('keeps to SKIN, HUES and hair of the town (never green or purple)', () => {
    const odd = [HAIR.findIndex((h) => h.name === 'green'), HAIR.findIndex((h) => h.name === 'purple')];
    for (let loc = 1; loc <= 16; loc++)
      for (let k = 0; k < 32; k++) {
        const l = townLook(loc, 1, k);
        expect(l.skin).toBeLessThan(SKIN.length);
        expect(l.main).toBeLessThan(HUES.length);
        expect(l.trim).toBeLessThan(HUES.length);
        expect(odd).not.toContain(l.hair);
      }
  });
});

describe('townsfolkFigure', () => {
  it('dresses a man of a trade in his trade’s figure, frame as his tile', () => {
    const { g, slot } = find((p) => isTrade(p.base) && p.talks && !p.she);
    const n = g.monsters;
    for (const tile of [n.baseTile[slot], n.baseTile[slot] | 1]) {
      n.tile[slot] = tile;
      expect(townsfolkFigure(g, r, slot)).toEqual({
        tile: r.tileOf[tile],
        tint: 0,
        dress: { look: townLook(g.s.location, g.town!.floor, slot), lady: false },
      });
    }
  });

  it('dresses a woman of a trade as a lady', () => {
    const { g, slot } = find((p) => isTrade(p.base) && p.she);
    expect(townsfolkFigure(g, r, slot)?.dress?.lady).toBe(true);
    expect(townsfolkFigure(g, r, slot)?.tile).toBe(r.tileOf[g.monsters.tile[slot]]);
  });

  it('dresses a townsman who talks in the shepherd’s figure', () => {
    const { g, slot } = find((p) => p.base === 0x52 && p.talks && !p.she);
    const n = g.monsters;
    n.tile[slot] = 0x53;
    expect(townsfolkFigure(g, r, slot)).toMatchObject({ tile: r.tileOf[0x2f], dress: { lady: false } });
  });

  it('dresses a woman townsman in the robes', () => {
    const women = everyone.filter((p) => p.base === 0x52 && p.she);
    expect(women.length).toBeGreaterThan(3);
    for (const { g, slot } of women) {
      const f = townsfolkFigure(g, r, slot)!;
      expect(WOMEN).toContain(f.tile);
      expect(f.dress?.lady).toBe(true);
    }
  });

  it('puts a woman townsman in the shepherd’s figure where the art has no women’s', () => {
    const { g, slot } = find((p) => p.base === 0x52 && p.she);
    g.monsters.tile[slot] = 0x52;
    expect(townsfolkFigure(g, { ...r, women: [] }, slot)).toMatchObject({ tile: r.tileOf[0x2e], dress: { lady: true } });
  });

  it.each([
    // The Frasiers (the Lycaeum) in purple and gold; Lord Robert and Lady Marcy (the Empath Abbey) in blue and white;
    // Sentri (Serpent's Hold) in crimson and grey (the owner's, 2026-12-14: each house in colours of its own).
    { name: 'Robert Frasier', loc: 2, figure: 'Knight', main: 270, trim: 60 },
    { name: 'Beth Frasier', loc: 2, figure: null, main: 270, trim: 60 },
    { name: 'Lord Robert', loc: 3, figure: 'Knight', main: 240, trim: 'white' },
    { name: 'Lady Marcy', loc: 3, figure: null, main: 240, trim: 'white' },
    { name: 'Sentri', loc: 4, figure: 'Paladin', main: 0, trim: 'grey' },
  ])('dresses $name, a noble on the Avatar’s own tile, in their house’s colours', (c) => {
    const { g, slot } = find((p) => p.base === 0x1f && p.name.split('\n')[0].trim() === c.name);
    const f = townsfolkFigure(g, r, slot)!;
    expect(f).not.toBeNull();
    expect(f.dress!.look.main).toBe(HUES.indexOf(c.main));
    expect(f.dress!.look.trim).toBe(HUES.indexOf(c.trim as (typeof HUES)[number]));
    if (c.figure) {
      expect(f.dress!.look.figure).toBe(FIGURES.findIndex((k) => k.name === c.figure));
      expect(f.dress!.lady).toBe(false);
    } else {
      expect(WOMEN).toContain(f.tile); // a lady, as the townswomen are
      expect(f.dress!.lady).toBe(true);
    }
  });

  it('leaves the merchants (townsmen with no conversation) as drawn', () => {
    const merchants = everyone.filter((p) => p.base === 0x52 && !p.talks);
    expect(merchants.length).toBeGreaterThan(40);
    for (const { g, slot } of merchants) expect(townsfolkFigure(g, r, slot)).toBeNull();
  });

  it('leaves guards, children, beggars, jesters, minstrels and creatures as drawn', () => {
    for (const base of [0x50, 0x5a, 0x58, 0x56, 0x54, 0x5c, 0x9c]) {
      const { g, slot } = find((p) => p.base === base);
      expect(townsfolkFigure(g, r, slot)).toBeNull();
    }
  });

  it('dresses Julia waiting in her town with her hair showing, as in the party', () => {
    const { g, slot } = find((p) => p.name === 'Julia');
    expect(townsfolkFigure(g, r, slot)?.dress?.look).toEqual(presetLook('Julia', true));
  });

  it('dresses a companion waiting in their town in their own colours', () => {
    const { g, slot } = find((p) => p.name === 'Jaana');
    expect(townsfolkFigure(g, r, slot)?.dress).toEqual({ look: presetLook('Jaana', false), lady: true });
    const chosen = { ...presetLook('Jaana', false), main: 3, trim: 7 };
    g.companionLooks.set('Jaana', chosen);
    expect(townsfolkFigure(g, r, slot)?.dress?.look).toEqual(chosen);
  });
});

describe('the town’s view', () => {
  beforeEach(() => {
    const m = new Map<string, string>();
    useStore({
      get length() {
        return m.size;
      },
      key: (i) => [...m.keys()][i] ?? null,
      getItem: (k) => m.get(k) ?? null,
      setItem: (k, v) => void m.set(k, String(v)),
      removeItem: (k) => void m.delete(k),
      clear: () => m.clear(),
    });
    useSaves(ultima4Saves);
  });
  afterEach(() => useStore());

  it('draws a person of a trade dressed in Remastered, as drawn in Retro', async () => {
    for (const remastered of [true, false]) {
      const s = seen(remastered);
      if (!remastered) s.g.options.tileSet = 'original';
      [s.g.s.x, s.g.s.y] = data.exe.places[5];
      enter(s.g, () => {});
      const n = s.g.monsters;
      const slot = n.baseTile.findIndex((t, i) => isTrade(t) && n.talk[i] > 0);
      // The person beside the party, who stands in an open square of the town.
      const [x, y] = [s.g.s.x + 1, s.g.s.y];
      s.g.town!.map[y * 32 + x] = 0x3e;
      [n.x[slot], n.y[slot]] = [x, y];
      n.movement[slot] = 0;
      await drawOnce(s);
      const dress = s.at(6, 5).dress;
      if (remastered) expect(dress?.look).toEqual(townLook(s.g.s.location, 1, slot));
      else expect(dress).toBeNull();
    }
  });
});
