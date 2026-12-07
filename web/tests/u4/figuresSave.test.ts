import { describe, expect, it } from 'vitest';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { parseU4, restoreU4, serializeU4 } from '../../src/u4/game/saves.ts';
import { FakePlatform } from '../helpers.ts';
import { u4Files } from './helpers.ts';

/** A look naming one of Ultima IV's own figures (figures.ts) kept by a save: the figures known before the look is read. */
describe("a save's look in one of Ultima IV's figures", () => {
  it('loads as the paladin it was saved as, and a companion as the ranger', () => {
    const g = new U4Game(loadU4Data(u4Files()), new FakePlatform());
    g.appearance = { figure: 7, skin: 2, hair: 3, main: 4, trim: 5 };
    g.companionLooks.set('Shamino', { figure: 8, skin: 1, hair: 1, main: 1, trim: 1 });
    const d = parseU4(JSON.stringify(serializeU4(g)));
    g.appearance = { figure: 0, skin: 0, hair: 0, main: 0, trim: 0 };
    restoreU4(g, d);
    expect(g.appearance).toEqual({ figure: 7, skin: 2, hair: 3, main: 4, trim: 5 });
    expect(g.companionLooks.get('Shamino')?.figure).toBe(8);
  });
});
