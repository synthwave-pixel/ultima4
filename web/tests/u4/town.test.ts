import { describe, expect, it } from 'vitest';
import { worldTile } from '../../src/u4/data/maps.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { parseU4, restoreU4, serializeU4 } from '../../src/u4/game/saves.ts';
import { enter, leave, PLACE_FILES, placeAt } from '../../src/u4/game/town.ts';
import { townWindow } from '../../src/u4/game/view.ts';
import { FakePlatform } from '../helpers.ts';
import { steamFiles, u4Files } from './helpers.ts';

const data = loadU4Data(u4Files());
const { places, placeNames } = data.exe;

/** A game with the party on location `loc`'s square in Britannia (1-32), Britannia's creatures marked. */
function at(loc: number): { g: U4Game; said: string[] } {
  const g = new U4Game(data, new FakePlatform());
  [g.s.x, g.s.y] = places[loc - 1];
  g.s.location = 0;
  g.s.size = 1;
  g.monsters.tile[5] = 0x80;
  g.monsters.x[5] = 7;
  return { g, said: [] };
}

describe('the places (CMD_Enter, U4_LOC.H)', () => {
  it('names every place file and finds it in both copies', () => {
    expect(PLACE_FILES.length).toBe(16);
    for (const files of [u4Files(), steamFiles()])
      for (const base of PLACE_FILES) {
        // Lord British's castle has a map for each floor (CMD_Klimb), and one conversation file for both.
        for (const ult of base === 'LCB' ? ['LCB_1.ULT', 'LCB_2.ULT'] : [`${base}.ULT`]) expect(files.has(ult), ult).toBe(true);
        expect(files.has(`${base}.TLK`), `${base}.TLK`).toBe(true);
      }
  });

  it('finds the place whose square the party stands on', () => {
    const [x, y] = places[5];
    expect(placeAt(data.exe, x, y)).toBe(6); // Britain
    expect(placeAt(data.exe, (x + 1) & 0xff, y)).toBe(0);
  });
});

describe('entering and leaving (C_3F4A, C_3E30, C_2747)', () => {
  it('enters Britain from its square: on its west edge at 1,15, Britannia’s creatures kept', () => {
    const { g, said } = at(6);
    const [x, y] = places[5];
    expect(enter(g, (t) => said.push(t))).toBe(true);
    expect([g.s.location, g.s.x, g.s.y, g.s.outX, g.s.outY]).toEqual([6, 1, 15, x, y]);
    expect(g.town?.floor).toBe(1);
    expect(g.outMonsters.tile[5]).toBe(0x80);
    expect(g.monsters.talk.some((t) => t > 0)).toBe(true); // Britain's people, from BRITAIN.ULT
    expect(said.join('\n')).toContain('Enter towne!');
    // The place's name centred in the log in capitals, as Ultima V's (its fifteen columns).
    const name = placeNames[5].toUpperCase();
    expect(said.join('\n')).toContain(`\n${' '.repeat((15 - name.length) >> 1)}${name}\n`);
  });

  it('enters Lord British’s castle at 15,30 on its first floor', () => {
    const { g, said } = at(1);
    expect(worldTile(data.world, g.s.x, g.s.y)).toBe(0x0e);
    expect(enter(g, (t) => said.push(t))).toBe(true);
    expect([g.s.location, g.s.x, g.s.y, g.s.z]).toEqual([1, 15, 30, 0]);
    expect(said.join('\n')).toContain('Enter castle!');
  });

  it('says a shrine is not open here, and stays in Britannia (shrines are U4Play’s, dungeon.test the dungeons, abyss.test the Abyss)', () => {
    for (const loc of [0x19]) {
      const { g, said } = at(loc);
      expect(enter(g, (t) => said.push(t))).toBe(false);
      expect(g.s.location).toBe(0);
      expect(g.town).toBeNull();
      expect(said.join('\n')).toMatch(/Not open yet\./);
    }
  });

  it('says What? where there is no place', () => {
    const { g, said } = at(6);
    g.s.x = (g.s.x + 3) & 0xff;
    expect(enter(g, (t) => said.push(t))).toBe(false);
    expect(said).toEqual(['Enter What?']);
  });

  it('leaves back to the place’s square, Britannia’s creatures as they were', () => {
    const { g, said } = at(6);
    const [x, y] = places[5];
    enter(g, (t) => said.push(t));
    leave(g, (t) => said.push(t));
    expect([g.s.location, g.s.x, g.s.y]).toEqual([0, x, y]);
    expect(g.town).toBeNull();
    expect([g.monsters.tile[5], g.monsters.x[5]]).toEqual([0x80, 7]);
    expect(said.at(-1)).toBe('Leaving...');
  });

  it('clears the companion’s place in a town whose companion is in the party already', () => {
    const { g } = at(5); // Moonglow: Mariah the mage, class 0
    g.s.size = 2;
    g.s.members[1].cls = 0;
    enter(g, () => {});
    expect([g.monsters.tile[31], g.monsters.baseTile[31], g.monsters.movement[31]]).toEqual([0, 0, 0]);
    const { g: alone } = at(5);
    enter(alone, () => {});
    expect(alone.monsters.baseTile[31]).not.toBe(0);
  });

  it('takes up a save made in a town outside the place, as the 1985 game does', () => {
    const { g } = at(6);
    enter(g, () => {});
    const d = parseU4(JSON.stringify(serializeU4(g)));
    const { g: back } = at(1);
    [back.shipX, back.shipY] = [40, 50]; // where another game left its ship this session: forgotten (not saved)
    restoreU4(back, d);
    expect([back.shipX, back.shipY]).toEqual([0, 0]);
    expect([back.s.location, back.s.x, back.s.y]).toEqual([0, ...places[5]]);
    expect(back.monsters.tile[5]).toBe(0x80); // Britannia's creatures, not the town's people
    expect(back.town).toBeNull();
  });
});

describe('the town view (C_3B83)', () => {
  it('shows grass beyond the town’s edge', () => {
    const map = new Uint8Array(1024).fill(0x3e);
    const w = townWindow(map, 1, 15);
    expect(w[5 * 11 + 0]).toBe(0x04); // x -4
    expect(w[5 * 11 + 3]).toBe(0x04); // x -1
    expect(w[5 * 11 + 4]).toBe(0x3e); // x 0
    expect(townWindow(map, 31, 31)[10 * 11 + 10]).toBe(0x04);
  });
});
