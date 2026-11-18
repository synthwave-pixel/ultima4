import { describe, expect, it } from 'vitest';
import { creatureName, readAvatarExe } from '../../src/u4/data/avatarExe.ts';
import { readNpcs, type Npcs } from '../../src/u4/data/maps.ts';
import { moveTownsfolk } from '../../src/u4/game/townsfolk.ts';
import { u4Files } from './helpers.ts';

const exe = readAvatarExe(u4Files().get('AVATAR.EXE'));

/** A town of brick floor (0x3e) walled round its edge (0x7f), one townsman at (x, y) moving as `movement`. */
function town(x: number, y: number, movement: number, tile = 0x20): { map: Uint8Array; npcs: Npcs } {
  const map = new Uint8Array(1024).fill(0x3e);
  for (let i = 0; i < 32; i++) map[i] = map[31 * 32 + i] = map[i * 32] = map[i * 32 + 31] = 0x7f;
  const npcs = readNpcs(new Uint8Array(256));
  npcs.baseTile[0] = npcs.tile[0] = tile;
  [npcs.x[0], npcs.y[0], npcs.prevX[0], npcs.prevY[0], npcs.movement[0]] = [x, y, x, y, movement];
  return { map, npcs };
}
/** A seeded random byte, masked. */
function seeded(seed: number): (mask: number) => number {
  let s = seed;
  return (mask) => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return (s >>> 16) & mask;
  };
}

describe('the townsfolk’s moves (C_5293, C_51A7, C_4E94)', () => {
  /** Where townsman 0 goes, wandering 300 turns on `map`; every square it stood on. */
  const wanders = (map: Uint8Array, npcs: Npcs): Set<number> => {
    const stood = new Set<number>();
    const rand = seeded(11);
    for (let i = 0; i < 300; i++) {
      moveTownsfolk(map, npcs, { x: 30, y: 30 }, rand);
      stood.add(map[npcs.y[0] * 32 + npcs.x[0]]);
    }
    return stood;
  };

  it('keeps a sea creature to the water, as C_4E94 does (a serpent: water of either depth)', () => {
    const { map, npcs } = town(10, 10, 1, 0x88);
    for (let y = 5; y < 16; y++) for (let x = 5; x < 16; x++) map[y * 32 + x] = x < 10 ? 0x01 : 0x02;
    map[10 * 32 + 10] = 0x02;
    const stood = wanders(map, npcs);
    expect([...stood].every((t) => t <= 0x02)).toBe(true);
    expect(stood.has(0x01)).toBe(true);
  });

  it('lets a ghost through walls, but not onto 0x45, nor the water', () => {
    const { map, npcs } = town(10, 10, 1, 0x9c);
    for (let x = 1; x < 31; x++) map[9 * 32 + x] = map[11 * 32 + x] = 0x7f; // walls round its row
    map[10 * 32 + 9] = 0x45;
    const stood = wanders(map, npcs);
    expect(stood.has(0x7f)).toBe(true);
    expect(stood.has(0x45)).toBe(false);
  });

  it('lets the Balron and the like cross water as well as land', () => {
    const { map, npcs } = town(10, 10, 1, 0xfc);
    for (let x = 1; x < 31; x++) map[11 * 32 + x] = 0x01; // a channel south of it
    const stood = wanders(map, npcs);
    expect(stood.has(0x01)).toBe(true);
    expect(stood.has(0x3e)).toBe(true);
  });

  it('leaves those who stand (movement 0) where they are', () => {
    const { map, npcs } = town(10, 10, 0);
    for (let i = 0; i < 50; i++) moveTownsfolk(map, npcs, { x: 20, y: 20 }, seeded(i));
    expect([npcs.x[0], npcs.y[0]]).toEqual([10, 10]);
  });

  it('wanders within the town, never onto a wall, another, or the party', () => {
    const { map, npcs } = town(2, 2, 1);
    npcs.baseTile[1] = npcs.tile[1] = 0x22;
    [npcs.x[1], npcs.y[1]] = [3, 2];
    const party = { x: 2, y: 3 };
    const rand = seeded(7);
    let moved = false;
    for (let i = 0; i < 300; i++) {
      moveTownsfolk(map, npcs, party, rand);
      const [x, y] = [npcs.x[0], npcs.y[0]];
      expect(map[y * 32 + x]).not.toBe(0x7f);
      expect([x, y]).not.toEqual([party.x, party.y]);
      expect([x, y]).not.toEqual([npcs.x[1], npcs.y[1]]);
      moved ||= x !== 2 || y !== 2;
    }
    expect(moved).toBe(true);
  });

  it('follows the party when its movement is 0x80 or more, stopping beside it', () => {
    const { map, npcs } = town(5, 5, 0x80);
    const party = { x: 15, y: 12 };
    const rand = seeded(3);
    for (let i = 0; i < 200; i++) moveTownsfolk(map, npcs, party, rand);
    expect(Math.abs(npcs.x[0] - party.x) + Math.abs(npcs.y[0] - party.y)).toBe(1);
  });

  it('says who attacks: a hostile beside the party', () => {
    const { map, npcs } = town(10, 10, 0xff, 0x50);
    expect(moveTownsfolk(map, npcs, { x: 11, y: 10 }, seeded(1)).attacker).toBe(0);
    expect(creatureName(exe, npcs.baseTile[0])).toBe('Guard');
    expect(moveTownsfolk(map, npcs, { x: 20, y: 20 }, seeded(1)).attacker).toBeNull();
  });

  it('is kept from stepping back where it came from when U4_RND1(3) is zero, one time in four', () => {
    // The random numbers chosen: a turn to move (rand(1) 1), the way east (+1), across first; then rand(3) as given.
    const go = (refuse: boolean): [number, number] => {
      const { map, npcs } = town(10, 10, 1);
      [npcs.prevX[0], npcs.prevY[0]] = [11, 10]; // came from the east
      moveTownsfolk(map, npcs, { x: 20, y: 20 }, (mask) => (mask === 3 ? (refuse ? 0 : 1) : mask === 1 ? 1 : 0x01));
      return [npcs.x[0], npcs.y[0]];
    };
    expect(go(true)).toEqual([10, 10]);
    expect(go(false)).toEqual([11, 10]);
  });

  it('keeps every move inside 0-31, whatever the random numbers', () => {
    const map = new Uint8Array(1024).fill(0x3e); // no walls: the edge is all that holds them
    const npcs = readNpcs(new Uint8Array(256));
    for (let i = 0; i < 32; i++) {
      npcs.baseTile[i] = npcs.tile[i] = 0x20;
      [npcs.x[i], npcs.y[i], npcs.movement[i]] = [i % 2 ? 0 : 31, i, 1];
    }
    const rand = seeded(9);
    for (let t = 0; t < 200; t++) {
      moveTownsfolk(map, npcs, { x: 15, y: 40 }, rand);
      for (let i = 0; i < 32; i++) expect(npcs.x[i] <= 31 && npcs.y[i] <= 31).toBe(true);
    }
  });
});

describe('who is who (C_1513)', () => {
  it('names creatures, townsfolk by trade, and a Phantom else', () => {
    expect([creatureName(exe, 0x80), creatureName(exe, 0x90), creatureName(exe, 0xf0)]).toEqual(['Pirate', 'Rat', 'Daemon']);
    expect([creatureName(exe, 0x20), creatureName(exe, 0x5e), creatureName(exe, 0x58)]).toEqual(['Mage', 'Lord British', 'Beggar']);
    expect([creatureName(exe, 0x38), creatureName(exe, 0x40)]).toEqual(['Villager', 'Phantom']);
  });
});
