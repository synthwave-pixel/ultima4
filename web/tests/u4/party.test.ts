import { describe, expect, it } from 'vitest';
import { readDungeonState, readObjects, writeDungeonState, writeObjects } from '../../src/u4/state/objects.ts';
import { readParty, writeParty } from '../../src/u4/state/party.ts';
import { steamFiles, u4Files } from './helpers.ts';

describe('PARTY.SAV', () => {
  it('reads a new game (PARTY.NEW)', () => {
    const p = readParty(u4Files().get('PARTY.NEW'));
    const m = p.members[0];
    expect([m.name, m.hp, m.maxHp, m.xp, m.str, m.dex, m.int, m.mp, m.weapon, m.armour, m.status]).toEqual([
      'Mariah',
      200,
      200,
      125,
      9,
      12,
      20,
      20,
      1,
      1,
      'G',
    ]);
    expect([p.moves, p.food, p.gold, p.x, p.y, p.size, p.transport, p.location]).toEqual([0, 30099, 200, 86, 108, 0, 0x1f, 0]);
    expect(p.karma).toEqual(Array(8).fill(50));
    expect([p.members.length, p.armours.length, p.weapons.length, p.reagents.length, p.mixtures.length]).toEqual([8, 8, 16, 8, 26]);
  });
  it('writes every party back byte for byte', () => {
    for (const data of [u4Files().get('PARTY.NEW'), u4Files().get('PARTY.SAV'), steamFiles().get('PARTY.SAV')])
      expect(writeParty(readParty(data))).toEqual(data);
  });
  it('writes a changed field where it belongs', () => {
    const p = readParty(u4Files().get('PARTY.NEW'));
    p.gold = 0x1234;
    p.members[0].name = 'Shamino';
    const out = writeParty(p);
    expect([out[0x144], out[0x145]]).toEqual([0x34, 0x12]);
    expect(readParty(out).members[0].name).toBe('Shamino');
  });
  it('refuses a short party', () => {
    expect(() => readParty(new Uint8Array(501))).toThrow(/PARTY/);
  });
});

describe('the creatures and the dungeon', () => {
  it('writes MONSTERS.SAV, OUTMONST.SAV and DNGMAP.SAV back byte for byte', () => {
    for (const files of [u4Files(), steamFiles()]) {
      for (const name of ['MONSTERS.SAV', 'OUTMONST.SAV'])
        expect(writeObjects(readObjects(files.get(name))), name).toEqual(files.get(name));
      expect(writeDungeonState(readDungeonState(files.get('DNGMAP.SAV')))).toEqual(files.get('DNGMAP.SAV'));
    }
  });
});
