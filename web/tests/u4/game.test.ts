import { describe, expect, it } from 'vitest';
import { K } from '../../src/game/io.ts';
import { choose } from '../../src/game/menu.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { FakePlatform } from '../helpers.ts';
import { steamFiles, u4Files } from './helpers.ts';

describe("Ultima IV's data", () => {
  it("reads GOG's copy as it is", () => {
    const data = loadU4Data(u4Files());
    expect(data.patched).toEqual([]);
    expect(data.exe.placeNames[5]).toBe('Britain');
    expect(data.world[107 * 256 + 86]).toBe(0x0e); // Castle Britannia
  });
  it("brings Steam's copy to v1.01, leaving the files it was given untouched", () => {
    const before = steamFiles().get('YEW.TLK').slice();
    const data = loadU4Data(steamFiles());
    expect(data.patched.length).toBe(6);
    expect(data.files.get('YEW.TLK')).toEqual(u4Files().get('YEW.TLK'));
    expect(steamFiles().get('YEW.TLK')).toEqual(before);
  });
});

describe("Ultima IV's game", () => {
  const make = (): { g: U4Game; p: FakePlatform } => {
    const p = new FakePlatform();
    return { g: new U4Game(loadU4Data(u4Files()), p), p };
  };
  it('begins from PARTY.NEW, in Britannia, with no creatures about', () => {
    const { g } = make();
    expect(g.s.members[0].name).toBe('Mariah');
    expect([g.outdoors, g.inTown, g.inDungeon, g.inCombat]).toEqual([true, false, false, false]);
    expect([...g.monsters.tile].every((t) => t === 0)).toBe(true);
    expect([...g.outMonsters.tile].every((t) => t === 0)).toBe(true);
  });
  it('knows a town, a castle and a dungeon by the location', () => {
    const { g } = make();
    g.s.location = 0x06; // Britain
    expect([g.outdoors, g.inTown, g.inDungeon]).toEqual([false, true, false]);
    g.s.location = 0x01; // Lord British's castle
    expect(g.inTown).toBe(true);
    g.s.location = 0x11; // Deceit
    expect([g.inTown, g.inDungeon]).toEqual([false, true]);
    expect(g.placeName()).toBe('Deceit');
    g.s.location = 0;
    expect(g.placeName()).toBe('Britannia');
  });
  it("drives the engine's own menus", async () => {
    const { g, p } = make();
    p.keys.push(K.Down, K.Enter);
    expect(await choose(g, 'Which?', [{ label: 'Honesty' }, { label: 'Compassion' }])).toBe(1);
  });
});
