import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { useStore } from '../../src/game/keyStore.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { worldTile } from '../../src/u4/data/maps.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { onCoast, PIRATE_REACH, PIRATE_WAIT, shipHelp } from '../../src/u4/game/shipHelp.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { inWindow, spawn, windowAt } from '../../src/u4/game/wanderers.ts';
import { FakePlatform } from '../helpers.ts';
import { u4Files } from './helpers.ts';
import { memoryStore } from './magicHelpers.ts';

/**
 * Ship help (the owner's, 2026-12-19: Ultima III's port's pirates.ts, brought to Ultima IV - discussion #29, F36;
 * docs/superpowers/specs/2026-12-19-u4-remains-ship-help-design.md): with the Story and Modern rules, a party on the
 * coast with no ship near is sent a pirate to take one from; Classic spawns as 1985.
 */
const data = loadU4Data(u4Files());
beforeAll(() => useLexicon(u4Lexicon(data)));
beforeEach(memoryStore);
afterEach(() => useStore());

const PIRATE = 0x80;
const ORC = 0xc0;
const SHIP_N = 0x11;
const water = (x: number, y: number): boolean => worldTile(data.world, x, y) < 0x02;

/** A grass square beside the sea with open water reaching twelve squares out east, well inside the map. */
function coast(): [number, number] {
  for (let y = 40; y < 216; y++)
    for (let x = 40; x < 216; x++) {
      if (worldTile(data.world, x, y) !== 0x04 || !water(x + 1, y)) continue;
      let open = true;
      for (let d = 1; d <= 13 && open; d++) for (let dy = -2; dy <= 2 && open; dy++) open = water(x + d, y + dy);
      if (open) return [x, y];
    }
  throw new Error('no coast');
}
/** A grass square with no water for twenty squares. */
function inland(): [number, number] {
  for (let y = 40; y < 216; y++)
    for (let x = 40; x < 216; x++) {
      let dry = worldTile(data.world, x, y) === 0x04;
      for (let dy = -20; dy <= 20 && dry; dy++) for (let dx = -20; dx <= 20 && dry; dx++) dry = !water(x + dx, y + dy);
      if (dry) return [x, y];
    }
  throw new Error('no inland');
}
const shore = coast();

function game(at: [number, number] = shore, rules: 'story' | 'modern' | 'classic' = 'modern'): U4Game {
  const g = new U4Game(data, new FakePlatform());
  g.options.rules = rules;
  g.s.size = 2;
  for (let i = 0; i < 2; i++) Object.assign(g.s.members[i], { status: 'G', hp: 300, maxHp: 300 });
  [g.s.x, g.s.y] = at;
  g.s.location = 0;
  g.s.transport = 0x1f;
  return g;
}
const put = (g: U4Game, slot: number, tile: number, x: number, y: number): void => {
  const n = g.monsters;
  [n.baseTile[slot], n.tile[slot], n.x[slot], n.y[slot], n.prevX[slot], n.prevY[slot]] = [tile, tile, x, y, x, y];
};
const pirates = (g: U4Game): number[] => [0, 1, 2, 3].filter((i) => g.monsters.baseTile[i] === PIRATE);
const help = (g: U4Game): void => shipHelp(g, windowAt(g.s.x, g.s.y));

describe('ship help', () => {
  it('sends a pirate to a party on the coast with no ship near: on the sea, out of sight, in the window', () => {
    for (const rules of ['modern', 'story'] as const) {
      const g = game(shore, rules);
      expect(onCoast(g)).toBe(true);
      help(g);
      const [i] = pirates(g);
      expect(i, rules).toBeDefined();
      const n = g.monsters;
      expect(water(n.x[i], n.y[i])).toBe(true);
      expect(Math.max(Math.abs(n.x[i] - g.s.x), Math.abs(n.y[i] - g.s.y))).toBeGreaterThan(5);
      expect(inWindow(windowAt(g.s.x, g.s.y), n.x[i], n.y[i])).toBe(true);
      expect(n.tile[i] & 0xfc).toBe(PIRATE); // a pirate's facing in its low bits
      expect(g.pirateWait).toBe(PIRATE_WAIT);
    }
  });

  // A pirate sails only west, north, east or south (wanderers.ts sailToward), and fights only beside the party: water
  // met at a corner alone is no coast, and the pirate is put where water joins the party's side by those four ways.
  it('sends it only where it can sail to the party: four ways, no corner of water', () => {
    const FOUR = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ];
    // A grass square whose only water touches it at a corner.
    let corner: [number, number] | null = null;
    for (let y = 40; y < 216 && !corner; y++)
      for (let x = 40; x < 216 && !corner; x++) {
        if (worldTile(data.world, x, y) !== 0x04 || FOUR.some(([dx, dy]) => water(x + dx, y + dy))) continue;
        if (
          [
            [-1, -1],
            [1, -1],
            [-1, 1],
            [1, 1],
          ].some(([dx, dy]) => water(x + dx, y + dy))
        )
          corner = [x, y];
      }
    expect(corner).not.toBeNull();
    const cornered = game(corner!);
    expect(onCoast(cornered)).toBe(false);
    help(cornered);
    expect(pirates(cornered)).toEqual([]);
    // From the coast: the pirate's square joined by water, four ways, to a square beside the party.
    for (let n = 0; n < 20; n++) {
      const g = game();
      g.random = (lo: number, hi: number) => lo + ((n * 7919) % (hi - lo + 1));
      help(g);
      const [i] = pirates(g);
      const start = [g.monsters.x[i], g.monsters.y[i]];
      const seen = new Set([start.join()]);
      const queue = [start];
      let joined = false;
      while (queue.length && !joined) {
        const [x, y] = queue.shift()!;
        if (FOUR.some(([dx, dy]) => x + dx === g.s.x && y + dy === g.s.y)) joined = true;
        for (const [dx, dy] of FOUR) {
          const k = [x + dx, y + dy];
          if (!water(k[0], k[1]) || seen.has(k.join()) || Math.abs(k[0] - g.s.x) > 16 || Math.abs(k[1] - g.s.y) > 16) continue;
          seen.add(k.join());
          queue.push(k);
        }
      }
      expect(joined, `try ${n}`).toBe(true);
    }
  });

  it('then sends none for a while', () => {
    const g = game();
    help(g);
    g.monsters.baseTile.fill(0);
    g.monsters.tile.fill(0);
    help(g);
    expect(pirates(g)).toEqual([]);
    expect(g.pirateWait).toBe(PIRATE_WAIT - 1);
    g.pirateWait = 1;
    help(g);
    expect(pirates(g).length).toBe(1);
  });

  it('sends none with a ship or a pirate near, inland, aboard a ship, to a beginner, or under Classic', () => {
    expect(PIRATE_REACH).toBe(16);
    const [x, y] = shore;
    const parked = game();
    put(parked, 8, SHIP_N, x + PIRATE_REACH, y);
    help(parked);
    expect(pirates(parked)).toEqual([]);
    const farShip = game();
    put(farShip, 8, SHIP_N, x + PIRATE_REACH + 1, y);
    help(farShip);
    expect(pirates(farShip).length).toBe(1);
    const sailing = game();
    put(sailing, 0, PIRATE, x + 10, y);
    help(sailing);
    expect(pirates(sailing)).toEqual([0]);
    const dry = game(inland());
    expect(onCoast(dry)).toBe(false);
    help(dry);
    expect(pirates(dry)).toEqual([]);
    const aboard = game();
    aboard.s.transport = SHIP_N;
    help(aboard);
    expect(pirates(aboard)).toEqual([]);
    const beginner = game();
    beginner.s.members[0].maxHp = 200; // the Avatar under the third level
    help(beginner);
    expect(pirates(beginner)).toEqual([]);
    const classic = game(shore, 'classic');
    help(classic);
    expect(pirates(classic)).toEqual([]);
  });

  it('with the four wanderers’ slots taken, puts the pirate in place of the one farthest off', () => {
    const g = game();
    const [x, y] = shore;
    [2, 3, 9, 4].forEach((d, i) => put(g, i, ORC, x - d, y - d));
    help(g);
    expect(pirates(g)).toEqual([2]);
    expect([0, 1, 3].map((i) => g.monsters.baseTile[i])).toEqual([ORC, ORC, ORC]);
  });

  it('comes before 1985’s one turn in sixteen in Story and Modern; Classic’s spawn is 1985’s alone', () => {
    const modern = game();
    modern.random = () => 1; // 1 & 15: 1985's spawn not this turn
    spawn(modern, windowAt(modern.s.x, modern.s.y));
    expect(pirates(modern).length).toBe(1);
    const classic = game(shore, 'classic');
    classic.random = () => 1;
    spawn(classic, windowAt(classic.s.x, classic.s.y));
    expect(classic.monsters.baseTile.slice(0, 4).every((t) => t === 0)).toBe(true);
  });
});
