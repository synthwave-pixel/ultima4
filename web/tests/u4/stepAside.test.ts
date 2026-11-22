/**
 * Someone in the way steps aside at two Passes (Ultima V's ultima5 5f1dd61, npc.ts passAside, stepAside), in Ultima
 * IV's places by its own townsfolk (townsfolk.ts): a person wandering (movement 1-0x7f), beside the party at two
 * Passes in a row, takes one step at the second to a square not beside it - Story and Modern; Classic is 1985's.
 */

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { useSaves } from '../../src/game/saveCodec.ts';
import { readNpcs, type Npcs } from '../../src/u4/data/maps.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { ultima4Saves } from '../../src/u4/game/saves.ts';
import { enter, type TownState } from '../../src/u4/game/town.ts';
import { besideParty, moveTownsfolk, movesAside, passAside, stepAside } from '../../src/u4/game/townsfolk.ts';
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

/** A town of brick floor (0x3e) walled round its edge (0x7f), one townsman at (x, y) moving as `movement`. */
function town(x: number, y: number, movement = 1, tile = 0x20): { map: Uint8Array; npcs: Npcs; place: TownState } {
  const map = new Uint8Array(1024).fill(0x3e);
  for (let i = 0; i < 32; i++) map[i] = map[31 * 32 + i] = map[i * 32] = map[i * 32 + 31] = 0x7f;
  const npcs = readNpcs(new Uint8Array(256));
  npcs.baseTile[0] = npcs.tile[0] = tile;
  [npcs.x[0], npcs.y[0], npcs.prevX[0], npcs.prevY[0], npcs.movement[0]] = [x, y, x, y, movement];
  return { map, npcs, place: { map, talk: [], floor: 1, door: null } };
}
const apart = (n: Npcs, i: number, p: { x: number; y: number }): number => Math.abs(n.x[i] - p.x) + Math.abs(n.y[i] - p.y);
const first = (): number => 0;

describe('who steps aside', () => {
  it('a person who wanders; not one posted, following, hostile, a horse, the bull, Lord British or a creature', () => {
    const at = (movement: number, tile: number): boolean => movesAside(town(5, 5, movement, tile).npcs, 0);
    for (const tile of [0x20, 0x22, 0x2e, 0x50, 0x52, 0x54, 0x56, 0x58, 0x5a]) expect(at(1, tile), tile.toString(16)).toBe(true);
    expect(at(0x7f, 0x24)).toBe(true);
    for (const movement of [0, 0x80, 0xff]) expect(at(movement, 0x24), movement.toString(16)).toBe(false);
    for (const tile of [0x14, 0x15, 0x5c, 0x5e, 0x9c, 0xc4, 0xe0]) expect(at(1, tile), tile.toString(16)).toBe(false);
  });

  it('is beside the party: on one of the four squares a step reaches', () => {
    const { npcs } = town(5, 5);
    expect(besideParty(npcs, { x: 5, y: 6 })).toEqual([0]);
    expect(besideParty(npcs, { x: 6, y: 6 })).toEqual([]); // the slant is not beside
    expect(besideParty(npcs, { x: 5, y: 7 })).toEqual([]);
  });
});

describe('a step aside (stepAside)', () => {
  it('goes to a square not beside the party, onto nobody and onto what a person stands on', () => {
    // In a corridor running north from the party: one square open, the one away from it.
    const { map, npcs } = town(5, 5);
    for (let y = 1; y < 31; y++) for (const x of [4, 6]) map[y * 32 + x] = 0x7f;
    const p = { x: 5, y: 6 };
    expect(stepAside(map, npcs, 0, p, first)).toBe(true);
    expect([npcs.x[0], npcs.y[0]]).toEqual([5, 4]);
    expect([npcs.prevX[0], npcs.prevY[0]]).toEqual([5, 5]);
  });

  it('stays where there is nowhere to go: walled in, or another person there', () => {
    const { map, npcs } = town(5, 5);
    for (let y = 1; y < 31; y++) for (const x of [4, 6]) map[y * 32 + x] = 0x7f;
    npcs.baseTile[1] = npcs.tile[1] = 0x22;
    [npcs.x[1], npcs.y[1]] = [5, 4];
    expect(stepAside(map, npcs, 0, { x: 5, y: 6 }, first)).toBe(false);
    expect([npcs.x[0], npcs.y[0]]).toEqual([5, 5]);
  });

  it('picks among the squares open by the chance it is given', () => {
    const picked = new Set<string>();
    for (const n of [0, 1, 2]) {
      const { map, npcs } = town(5, 5);
      const counts: number[] = [];
      stepAside(map, npcs, 0, { x: 5, y: 6 }, (count) => (counts.push(count), n));
      expect(counts).toEqual([3]); // north, east and west: south is the party's own square
      picked.add(`${npcs.x[0]},${npcs.y[0]}`);
    }
    expect(picked).toEqual(new Set(['5,4', '6,5', '4,5']));
  });
});

describe('two Passes in a row (passAside)', () => {
  it('the second moves who stood beside at both; the first, nobody', () => {
    const { npcs, place } = town(5, 5);
    const p = { x: 5, y: 6 };
    expect([...passAside(place, npcs, p, true, first)]).toEqual([]);
    expect([npcs.x[0], npcs.y[0]]).toEqual([5, 5]);
    expect([...passAside(place, npcs, p, true, first)]).toEqual([0]);
    expect(apart(npcs, 0, p)).toBeGreaterThanOrEqual(2);
  });

  it('anything else between starts the count again', () => {
    const { npcs, place } = town(5, 5);
    const p = { x: 5, y: 6 };
    passAside(place, npcs, p, true, first);
    passAside(place, npcs, p, false, first); // a step, a look, anything but a Pass
    expect([...passAside(place, npcs, p, true, first)]).toEqual([]);
    expect([npcs.x[0], npcs.y[0]]).toEqual([5, 5]);
  });

  it('one who came beside only at the second Pass stays', () => {
    const { npcs, place } = town(5, 3);
    const p = { x: 5, y: 6 };
    passAside(place, npcs, p, true, first);
    [npcs.x[0], npcs.y[0]] = [5, 5];
    expect([...passAside(place, npcs, p, true, first)]).toEqual([]);
  });

  it('the one who stepped aside takes no other step that turn (moveTownsfolk still)', () => {
    const { map, npcs } = town(5, 5);
    moveTownsfolk(map, npcs, { x: 20, y: 20 }, () => 1, new Set([0]));
    expect([npcs.x[0], npcs.y[0]]).toEqual([5, 5]);
  });
});

/** Britain, the party at its gate, a wanderer just north of it, played by Pad.B alone. */
function inBritain(rules: 'classic' | 'modern' | 'story') {
  const { g, p } = party();
  g.options.rules = rules;
  const britain = g.data.exe.placeNames.indexOf('Britain') + 1;
  [g.s.x, g.s.y] = g.data.exe.places[britain - 1];
  expect(enter(g, () => {})).toBe(true);
  const n = g.monsters;
  // Nobody else in the place, the wanderer one of its own: a fighter (0x24) who wanders, just east of the party.
  for (let i = 0; i < 32; i++) n.baseTile[i] = n.tile[i] = 0;
  n.baseTile[1] = n.tile[1] = 0x24;
  [n.x[1], n.y[1], n.prevX[1], n.prevY[1], n.movement[1], n.talk[1]] = [g.s.x + 1, g.s.y, g.s.x + 1, g.s.y, 1, 0];
  // Every random byte 0: the townsfolk keep still of their own accord (C_5293's rand(1)), the first square is taken.
  const picks: string[] = [];
  g.random = (lo, hi) => (picks.push(`${lo}-${hi}`), lo);
  return { g, p, n, picks };
}

describe('in play, by the pad alone', () => {
  for (const rules of ['modern', 'story'] as const)
    it(`${rules}: B twice beside a wanderer, and at the second they step aside`, async () => {
      const { g, p, n } = inBritain(rules);
      const where: number[] = [];
      steps(g, p, [Pad.B, Pad.B]);
      const next = p.next!;
      p.next = () => (where.push(apart(n, 1, g.s)), next());
      await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
      expect(where.slice(0, 3)).toEqual([1, 1, 2]); // before the first Pass, after it, after the second
    });

  it('classic: 1985 - they stay, and no chance is spent on it', async () => {
    const { g, p, n, picks } = inBritain('classic');
    const modern = inBritain('modern');
    for (const [game, plat] of [
      [g, p],
      [modern.g, modern.p],
    ] as const) {
      steps(game, plat, [Pad.B, Pad.B]);
      await expect(new U4Play(game).run()).rejects.toThrow(/ran out of keys/);
    }
    expect(apart(n, 1, g.s)).toBe(1);
    expect(apart(modern.n, 1, modern.g.s)).toBe(2);
    // Modern rolled for the step aside's square, among those open; Classic's rolls are 1985's alone.
    const squares = (rolls: string[]): number => rolls.filter((r) => /^0-[123]$/.test(r)).length;
    expect(squares(modern.picks)).toBe(1);
    expect(squares(picks)).toBe(0);
  });
});
