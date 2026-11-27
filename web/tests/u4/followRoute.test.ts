/**
 * A follower who finds his way (docs/superpowers/specs/2026-11-27-u4-follower-route-design.md): in Story and Modern one
 * of a place's people who follows the party (movement 0x80) and has a conversation - Jhelom's Nostro - steps along a
 * shortest way to a square beside it, keeping off the line's squares where the ways tie. Classic, the shopkeepers (no
 * conversation) and the hostile keep 1985's straight step (C_51A7).
 */

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { useSaves } from '../../src/game/saveCodec.ts';
import { readNpcs, type Npcs } from '../../src/u4/data/maps.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { ultima4Saves } from '../../src/u4/game/saves.ts';
import { enter } from '../../src/u4/game/town.ts';
import { moveTownsfolk } from '../../src/u4/game/townsfolk.ts';
import { party } from './magicHelpers.ts';
import { steps } from './helpers.ts';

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

type At = { x: number; y: number };
const FLOOR = 0x3e;
const WALL = 0x7f;

/** A place all `fill`, walled round its edge, follower 0 (a merchant's figure, 0x52) at `at`, with a conversation or none. */
function place(fill: number, at: At, talk = 11): { map: Uint8Array; npcs: Npcs } {
  const map = new Uint8Array(1024).fill(fill);
  for (let i = 0; i < 32; i++) map[i] = map[31 * 32 + i] = map[i * 32] = map[i * 32 + 31] = WALL;
  const npcs = readNpcs(new Uint8Array(256));
  npcs.baseTile[0] = npcs.tile[0] = 0x52;
  [npcs.x[0], npcs.y[0], npcs.prevX[0], npcs.prevY[0], npcs.movement[0], npcs.talk[0]] = [at.x, at.y, at.x, at.y, 0x80, talk];
  return { map, npcs };
}
/** Floor laid on `map` from (x0, y0) to (x1, y1), a straight run. */
function carve(map: Uint8Array, x0: number, y0: number, x1: number, y1: number): void {
  for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++)
    for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) map[y * 32 + x] = FLOOR;
}
/** A seeded random byte, masked. */
function seeded(seed: number): (mask: number) => number {
  let s = seed;
  return (mask) => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return (s >>> 16) & mask;
  };
}
const apart = (n: Npcs, i: number, p: At): number => Math.abs(n.x[i] - p.x) + Math.abs(n.y[i] - p.y);

/**
 * Jhelom's stuck place, drawn plain: a passage along row 20 from (5, 20), up column 20, west along row 10 to the party
 * at (10, 10). 1985's step goes east till the party is straight north, then only north, into the wall.
 */
function aroundTheWall(talk = 11): { map: Uint8Array; npcs: Npcs; party: At } {
  const { map, npcs } = place(WALL, { x: 5, y: 20 }, talk);
  carve(map, 5, 20, 20, 20);
  carve(map, 20, 10, 20, 20);
  carve(map, 10, 10, 20, 10);
  return { map, npcs, party: { x: 10, y: 10 } };
}
const turns = (map: Uint8Array, npcs: Npcs, party: At, ways: { line: readonly At[] } | null, n = 200, seed = 5): void => {
  const rand = seeded(seed);
  for (let i = 0; i < n; i++) moveTownsfolk(map, npcs, party, rand, new Set(), ways);
};

describe('a follower with a conversation finds his way (Story and Modern)', () => {
  it('round the wall to beside the party, where 1985 sticks below it', () => {
    const story = aroundTheWall();
    turns(story.map, story.npcs, story.party, { line: [] });
    expect(apart(story.npcs, 0, story.party)).toBe(1);
    const classic = aroundTheWall();
    turns(classic.map, classic.npcs, classic.party, null);
    expect([classic.npcs.x[0], classic.npcs.y[0]]).toEqual([10, 20]);
  });

  it('leaves a shopkeeper (following, no conversation) to 1985’s step', () => {
    const shop = aroundTheWall(0);
    turns(shop.map, shop.npcs, shop.party, { line: [] });
    expect([shop.npcs.x[0], shop.npcs.y[0]]).toEqual([10, 20]);
  });

  it('leaves the hostile to 1985’s step', () => {
    const foe = aroundTheWall();
    foe.npcs.movement[0] = 0xff;
    turns(foe.map, foe.npcs, foe.party, { line: [] });
    expect(apart(foe.npcs, 0, foe.party)).toBeGreaterThan(1);
  });

  it('where two first steps are as short, takes the one off the line, whatever the dice', () => {
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      for (const [line, to] of [
        [{ x: 11, y: 10 }, [10, 11]],
        [{ x: 10, y: 11 }, [11, 10]],
      ] as const) {
        const { map, npcs } = place(FLOOR, { x: 10, y: 10 });
        moveTownsfolk(map, npcs, { x: 12, y: 12 }, seeded(seed), new Set(), { line: [line] });
        expect([npcs.x[0], npcs.y[0]], `seed ${seed}`).toEqual(to);
      }
    }
  });

  it('still goes to his goal where the only square beside the party is on the line', () => {
    const { map, npcs } = place(WALL, { x: 2, y: 5 });
    carve(map, 2, 5, 20, 5);
    const party = { x: 10, y: 5 };
    turns(
      map,
      npcs,
      party,
      {
        line: [
          { x: 9, y: 5 },
          { x: 8, y: 5 },
          { x: 7, y: 5 },
        ],
      },
      30,
    );
    expect([npcs.x[0], npcs.y[0]]).toEqual([9, 5]);
  });

  it('goes round someone standing in the near way, by the far one', () => {
    const { map, npcs } = place(FLOOR, { x: 5, y: 6 });
    for (let y = 1; y < 31; y++) if (y !== 5 && y !== 20) map[y * 32 + 10] = WALL;
    npcs.baseTile[1] = npcs.tile[1] = 0x50; // a guard at his post in the near gap
    [npcs.x[1], npcs.y[1], npcs.movement[1]] = [10, 5, 0];
    const party = { x: 15, y: 6 };
    turns(map, npcs, party, { line: [] }, 120);
    expect(apart(npcs, 0, party)).toBe(1);
  });

  it('walled in (an energy field the only way), stays where he is', () => {
    const { map, npcs } = place(WALL, { x: 5, y: 5 });
    map[5 * 32 + 6] = 0x45;
    carve(map, 7, 5, 20, 5);
    turns(map, npcs, { x: 15, y: 5 }, { line: [] }, 50);
    expect([npcs.x[0], npcs.y[0]]).toEqual([5, 5]);
  });
});

/** Jhelom, the party in the inn's corridor (7, 23), Nostro (slot 11) in the wall's passage at (3, 23), nobody else. */
function inJhelom(rules: 'classic' | 'modern' | 'story') {
  const { g, p } = party();
  g.options.rules = rules;
  const jhelom = g.data.exe.placeNames.indexOf('Jhelom') + 1;
  [g.s.x, g.s.y] = g.data.exe.places[jhelom - 1];
  expect(enter(g, () => {})).toBe(true);
  const n = g.monsters;
  expect(n.movement[11]).toBe(0x80);
  expect(n.talk[11]).not.toBe(0);
  for (let i = 0; i < 32; i++) if (i !== 11) n.baseTile[i] = n.tile[i] = 0;
  [n.x[11], n.y[11], n.prevX[11], n.prevY[11]] = [3, 23, 3, 23];
  [g.s.x, g.s.y] = [7, 23];
  return { g, p, n };
}

describe('in play, by the pad alone', () => {
  for (const rules of ['modern', 'story'] as const)
    it(`${rules}: Nostro comes round through the inn's secret doors to beside the party`, async () => {
      const { g, p, n } = inJhelom(rules);
      steps(
        g,
        p,
        Array.from({ length: 14 }, () => Pad.B),
      );
      await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
      expect(apart(n, 11, g.s)).toBe(1);
    });

  it('classic: 1985 - he stays in the passage', async () => {
    const { g, p, n } = inJhelom('classic');
    steps(
      g,
      p,
      Array.from({ length: 14 }, () => Pad.B),
    );
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(apart(n, 11, g.s)).toBeGreaterThan(1);
  });
});
