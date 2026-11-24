import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useStore } from '../../src/game/keyStore.ts';
import { useSaves, saveCodec } from '../../src/game/saveCodec.ts';
import { creatureIndex } from '../../src/u4/game/blows.ts';
import { beginBattle, FIELDS, fieldFor, SHIP_FIELDS, shipField } from '../../src/u4/game/battle.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { ON_FOOT } from '../../src/u4/game/move.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { ultima4Saves } from '../../src/u4/game/saves.ts';
import { enter } from '../../src/u4/game/town.ts';
import { FakePlatform } from '../helpers.ts';
import { steamFiles, u4Files } from './helpers.ts';

const data = loadU4Data(u4Files());
const SHIP = 0x10;
const PIRATE = 0x80;
const ORC = 0xc0;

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

function game(size = 1): U4Game {
  const g = new U4Game(data, new FakePlatform());
  g.s.size = size;
  for (let i = 0; i < 8; i++) g.s.members[i].status = 'G';
  return g;
}

describe('the field (C_7C65)', () => {
  it('fights on the ground the party stands on, and at sea by where each side is', () => {
    const land = (under: number): string => fieldFor(ON_FOOT, under, ORC, 0x04);
    expect([0x04, 0x03, 0x05, 0x06, 0x07, 0x3e, 0x17, 0x19, 0x1a, 0x3f].map(land)).toEqual([
      'GRASS.CON',
      'MARSH.CON',
      'BRUSH.CON',
      'FOREST.CON',
      'HILL.CON',
      'BRICK.CON',
      'BRIDGE.CON',
      'BRIDGE.CON',
      'BRIDGE.CON',
      'BRIDGE.CON',
    ]);
    // The owner's rows: a dungeon's entrance as the PC (DUNGEON.CON), tiled floor as the Apple II's stone ('D', the same).
    expect(land(0x09)).toBe('DUNGEON.CON');
    expect(land(0x16)).toBe('DUNGEON.CON');
    expect(fieldFor(SHIP, 0x00, 0x84, 0x01)).toBe('SHIPSEA.CON'); // a ship against a creature at sea
    expect(fieldFor(SHIP, 0x00, ORC, 0x04)).toBe('SHIPSHOR.CON'); // against one ashore
    expect(fieldFor(SHIP, 0x00, PIRATE, 0x00)).toBe('SHIPSHIP.CON');
    expect(fieldFor(ON_FOOT, 0x04, PIRATE, 0x00)).toBe('SHORSHIP.CON');
    expect(fieldFor(ON_FOOT, 0x04, 0x84, 0x01)).toBe('SHORE.CON');
  });

  it('finds every field in both copies', () => {
    for (const files of [u4Files(), steamFiles()]) for (const f of FIELDS) expect(files.get(f).length).toBe(192);
  });
});

describe('the foes and the party (C_7DBC, C_7E7E)', () => {
  it('brings each creature’s group: never more than the table allows', () => {
    const most = data.exe.monsterGroups[creatureIndex(ORC)];
    expect(most).toBeGreaterThan(1);
    const seen = new Set<number>();
    for (let i = 0; i < 1000; i++) {
      const g = game(8);
      const b = beginBattle(g, ORC, null);
      const n = b.foes.filter((f) => f).length;
      expect(n).toBeGreaterThanOrEqual((most >> 1) + 1);
      expect(n).toBeLessThanOrEqual(most);
      seen.add(n);
    }
    expect(seen.size).toBeGreaterThan(1);
  });

  it('brings no more than twice the party', () => {
    for (let i = 0; i < 200; i++) {
      const g = game(1);
      expect(beginBattle(g, ORC, null).foes.filter((f) => f).length).toBeLessThanOrEqual(2);
    }
  });

  it('brings a leader now and then, from the creature’s partner', () => {
    const partner = data.exe.monsterPartners[creatureIndex(ORC)];
    let led = 0;
    for (let i = 0; i < 400; i++) {
      const b = beginBattle(game(8), ORC, null);
      if (b.foes.some((f) => f && f.base !== ORC)) led++;
      for (const f of b.foes)
        if (f && f.base !== ORC) expect([partner, data.exe.monsterPartners[creatureIndex(partner)]]).toContain(f.base);
    }
    expect(led).toBeGreaterThan(0);
  });

  it('sends a town’s guards two to a member, anyone else alone', () => {
    const g = game(3);
    [g.s.x, g.s.y] = data.exe.places[5];
    enter(g, () => {});
    expect(beginBattle(g, 0x50, null).foes.filter((f) => f).length).toBe(6);
    expect(beginBattle(g, 0x5a, null).foes.filter((f) => f).length).toBe(1);
  });

  it('turns a pirate ship into its crew of rogues', () => {
    const g = game(4);
    g.s.transport = SHIP;
    const b = beginBattle(g, PIRATE, { slot: 0, x: 0, y: 0, ground: 0x00 });
    expect(b.enemy).toBe(0xc8);
    expect(b.foes.filter((f) => f).every((f) => f!.base === 0xc8 || data.exe.monsterPartners.includes(f!.base))).toBe(true);
  });

  it("keeps its field's file: a ship's for a fight aboard or against a pirate, the ground's afoot (2026-11-23)", () => {
    const aboard = game(2);
    aboard.s.transport = SHIP;
    const pirate = beginBattle(aboard, PIRATE, { slot: 0, x: 0, y: 0, ground: 0x00 });
    expect(pirate.fieldName).toBe('SHIPSHIP.CON');
    expect(shipField(pirate)).toBe(true);
    const ashore = game(2);
    ashore.s.transport = ON_FOOT;
    expect(shipField(beginBattle(ashore, PIRATE, { slot: 0, x: 0, y: 0, ground: 0x00 }))).toBe(true); // SHORSHIP.CON
    const grass = beginBattle(game(2), ORC, null);
    expect(grass.fieldName).toBe('GRASS.CON');
    expect(shipField(grass)).toBe(false);
    expect(shipField(null)).toBe(false);
    expect([...SHIP_FIELDS].sort()).toEqual(['SHIPSEA.CON', 'SHIPSHIP.CON', 'SHIPSHOR.CON', 'SHORSHIP.CON']);
  });

  it('places the living members at their CON places, the dead not at all', () => {
    const g = game(3);
    g.s.members[1].status = 'D';
    const b = beginBattle(g, ORC, null);
    const con = data.files.get('GRASS.CON');
    expect(b.party[0]).toMatchObject({ x: con[0x20], y: con[0x28] });
    expect(b.party[1]).toBeNull();
    expect(b.party[2]).toMatchObject({ x: con[0x22], y: con[0x2a] });
    for (const f of b.foes) if (f) expect(con.subarray(0, 16)).toContain(f.x);
    expect(b.field).toEqual(con.subarray(0x40, 0x40 + 121));
  });

  it('gives each foe its hit points from its power', () => {
    const power = data.exe.monsterHp[creatureIndex(ORC)];
    for (let i = 0; i < 100; i++)
      for (const f of beginBattle(game(8), ORC, null).foes)
        if (f && f.base === ORC) {
          expect(f.hp).toBeGreaterThanOrEqual(power >> 1);
          expect(f.hp).toBeLessThan(2 * power);
        }
  });

  it('never autosaves in a fight', () => {
    const g = game(1);
    expect(saveCodec().canAutosave(g)).toBe(true);
    beginBattle(g, ORC, null);
    expect(g.inCombat).toBe(true);
    expect(saveCodec().canAutosave(g)).toBe(false);
  });

  it('draws the field, the foes and the members', () => {
    const g = game(1);
    const play = new U4Play(g);
    const b = beginBattle(g, ORC, null);
    const drawn = new Map<string, number>();
    const tile = g.draw.tile.bind(g.draw);
    g.draw.tile = (t, x, y, ...rest) => {
      drawn.set(`${x},${y}`, t);
      tile(t, x, y, ...rest);
    };
    play.tick();
    const foe = b.foes.find((f) => f)!;
    expect(drawn.get(`${foe.x},${foe.y}`)! & ~1).toBe(foe.base);
    const me = b.party[0]!;
    expect(drawn.get(`${me.x},${me.y}`)).toBe((g.s.members[0].cls << 1) + 0x20);
  });
});
