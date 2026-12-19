import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { useStore } from '../../src/game/keyStore.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { useSaves } from '../../src/game/saveCodec.ts';
import { worldTile } from '../../src/u4/data/maps.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { ultima4Saves } from '../../src/u4/game/saves.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import {
  whirlSpin,
  afterStep,
  shotsShown,
  type ShotFrame,
  creaturesTurn,
  fire,
  harmFor,
  hazards,
  partyHit,
  spawn,
  wanderersTurn,
  windowAt,
  worldStep,
} from '../../src/u4/game/wanderers.ts';
import type { Rules } from '../../src/game/settings.ts';
import { Pad } from '../../src/game/io.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { FakePlatform } from '../helpers.ts';
import { steps, u4Files } from './helpers.ts';

const data = loadU4Data(u4Files());
beforeAll(() => useLexicon(u4Lexicon(data)));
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

const SHIP_N = 0x11;
const ORC = 0xc0;
const lcg = (seed = 7): (() => number) => {
  let s = seed;
  return () => (s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff) >> 23;
};

/** The centre of a block of `r` squares each way of `tile`-like ground (`ok`). */
function block(ok: (t: number) => boolean, r: number): [number, number] {
  for (let y = 16; y < 240; y++)
    for (let x = 16; x < 240; x++) {
      let all = true;
      for (let dy = -r; dy <= r && all; dy++) for (let dx = -r; dx <= r && all; dx++) all = ok(worldTile(data.world, x + dx, y + dy));
      if (all) return [x, y];
    }
  throw new Error('no block');
}
const grass = block((t) => t === 0x04, 4);
const sea = block((t) => t === 0x00, 4);

function game(at: [number, number], transport = 0x1f): { g: U4Game; said: string[] } {
  const g = new U4Game(data, new FakePlatform());
  g.s.size = 2;
  for (let i = 0; i < 2; i++) Object.assign(g.s.members[i], { status: 'G', hp: 100, maxHp: 100 });
  [g.s.x, g.s.y] = at;
  g.s.transport = transport;
  g.s.hull = 50;
  return { g, said: [] };
}
const put = (g: U4Game, slot: number, tile: number, x: number, y: number, shown = tile): void => {
  const n = g.monsters;
  [n.baseTile[slot], n.tile[slot], n.x[slot], n.y[slot], n.prevX[slot], n.prevY[slot]] = [tile, shown, x, y, x, y];
};

describe('Britannia’s creatures (C_5851, C_5712)', () => {
  it('spawns a creature one turn in 16, six squares off, by the moves’ tiers on land', () => {
    const { g } = game(grass);
    g.random = () => 1; // 1 & 15: not this turn
    spawn(g, windowAt(g.s.x, g.s.y));
    expect(g.monsters.baseTile.slice(0, 4).every((t) => t === 0)).toBe(true);
    const seen = new Set<number>();
    for (let n = 0; n < 300; n++) {
      const { g: h } = game(grass);
      h.random = lcg(n);
      const w = windowAt(h.s.x, h.s.y);
      spawn(h, w);
      for (let i = 0; i < 4; i++) {
        const t = h.monsters.baseTile[i];
        if (!t) continue;
        seen.add(t);
        expect(Math.abs(h.monsters.x[i] - h.s.x)).toBeGreaterThanOrEqual(6);
        expect(Math.abs(h.monsters.y[i] - h.s.y)).toBeGreaterThanOrEqual(6);
        const ground = worldTile(data.world, h.monsters.x[i], h.monsters.y[i]);
        if (t >= 0xc0)
          expect(t).toBeLessThanOrEqual(0xcc); // under 10000 moves: orcs to trolls, a mask of 3
        else expect([0x80, 0x84, 0x86, 0x88, 0x8a, 0x8c, 0x8e]).toContain(t);
        if (t >= 0xc0) expect(ground >= 0x04 && ground < 0x08).toBe(true);
        else expect(ground).toBeLessThan(0x02);
      }
    }
    expect(seen.size).toBeGreaterThan(1);
  });

  it('chases the party, turned back one time in two, three tries to step', () => {
    const { g } = game(grass);
    put(g, 0, ORC, g.s.x + 3, g.s.y);
    g.random = () => 0;
    wanderersTurn(g, windowAt(g.s.x, g.s.y), () => {});
    expect(g.monsters.x[0]).toBe(g.s.x + 2);
    // Back where it came from: refused when the roll's low bit is 0 (one in two), let be when 1.
    g.monsters.prevX[0] = g.s.x + 3;
    g.random = () => 0;
    expect(worldStep(g, 0, g.s.x + 3, g.s.y)).toBe(false);
    g.random = () => 1;
    expect(worldStep(g, 0, g.s.x + 3, g.s.y)).toBe(true);
  });

  it('attacks when beside the party', () => {
    const { g, said } = game(grass);
    put(g, 2, ORC, g.s.x, g.s.y - 1);
    expect(wanderersTurn(g, windowAt(g.s.x, g.s.y), (t) => said.push(t))).toBe(2);
    expect(said.join(' ')).toMatch(/Attacked by Orc/);
  });

  it('lets each creature beside the party attack in the same turn while the fights are won', async () => {
    const turn = async (end: 'won' | 'fled'): Promise<{ fought: number[]; g: U4Game }> => {
      const { g } = game(grass);
      put(g, 5, ORC, g.s.x + 1, g.s.y);
      put(g, 2, ORC, g.s.x, g.s.y - 1);
      put(g, 0, ORC, g.s.x - 3, g.s.y);
      g.random = () => 0;
      const fought: number[] = [];
      await creaturesTurn(
        g,
        windowAt(g.s.x, g.s.y),
        () => {},
        1,
        async (slot) => {
          fought.push(slot);
          g.monsters.baseTile[slot] = 0; // taken off the map for the fight
          return end;
        },
      );
      return { fought, g };
    };
    const won = await turn('won');
    expect(won.fought).toEqual([5, 2]);
    expect(won.g.monsters.x[0]).toBe(won.g.s.x - 2); // the rest still move
    const fled = await turn('fled');
    expect(fled.fought).toEqual([5]);
    expect(fled.g.monsters.x[0]).toBe(fled.g.s.x - 3); // the turn over with the fight fled
    // A party struck dead on the way (Story's broadsides kill but never sink): no fight with no one.
    const { g } = game(grass);
    for (let i = 0; i < 2; i++) Object.assign(g.s.members[i], { status: 'D', hp: 0 });
    put(g, 5, ORC, g.s.x + 1, g.s.y);
    const fought: number[] = [];
    await creaturesTurn(
      g,
      windowAt(g.s.x, g.s.y),
      () => {},
      1,
      async (slot) => {
        fought.push(slot);
        return 'won';
      },
    );
    expect(fought).toEqual([]);
  });

  it('keeps sea creatures on the water, flyers anywhere', () => {
    const { g } = game(grass);
    put(g, 0, 0x84, g.s.x + 2, g.s.y);
    g.random = () => 1;
    expect(worldStep(g, 0, g.s.x + 3, g.s.y)).toBe(false);
    put(g, 1, 0x94, g.s.x + 2, g.s.y + 2);
    expect(worldStep(g, 1, g.s.x + 3, g.s.y + 2)).toBe(true);
    const wet = game(sea);
    put(wet.g, 0, 0x84, sea[0] + 2, sea[1]);
    wet.g.random = () => 1;
    expect(worldStep(wet.g, 0, sea[0] + 3, sea[1])).toBe(true);
  });

  it('sails a pirate at the party and fires a broadside lined up', () => {
    const { g, said } = game(sea, SHIP_N);
    put(g, 0, 0x80, g.s.x, g.s.y - 2, 0x82); // facing east, the party due south of it
    g.random = () => 1;
    wanderersTurn(g, windowAt(g.s.x, g.s.y), (t) => said.push(t));
    expect(g.s.hull).toBe(40); // the broadside struck the ship
    const far = game(sea, SHIP_N);
    put(far.g, 0, 0x80, far.g.s.x + 3, far.g.s.y - 5, 0x81); // facing north, far: it turns toward the party
    far.g.random = () => 1;
    wanderersTurn(far.g, windowAt(far.g.s.x, far.g.s.y), () => {});
    expect(far.g.monsters.tile[0]).toBe(0x83);
  });

  it('chases the party in a straight line only, as 1985’s C_5443 and C_5500: land between leaves a pirate turning where it is (plan 12d’s hunts)', () => {
    // Verity Isle's east shore (230, 133), a pirate due west of it beyond the isle (220, 133): it never comes nearer.
    const { g } = game([230, 133]);
    put(g, 0, 0x80, 220, 133, 0x82);
    const rand = lcg(3);
    g.random = (lo, hi) => lo + (rand() % (hi - lo + 1));
    const w = windowAt(230, 133);
    let nearest = Infinity;
    for (let t = 0; t < 2000; t++) {
      g.s.moves = t;
      wanderersTurn(g, w, () => {}, t & 3);
      nearest = Math.min(nearest, Math.abs(g.monsters.x[0] - 230) + Math.abs(g.monsters.y[0] - 133));
    }
    expect(g.monsters.baseTile[0]).toBe(0x80);
    expect(nearest).toBeGreaterThanOrEqual(9);
    // Open water between: the same chase comes within a broadside's reach (where it lies off and fires).
    const open = game(sea);
    put(open.g, 0, 0x80, open.g.s.x - 3, open.g.s.y + 2, 0x81);
    open.g.random = (lo, hi) => lo + (rand() % (hi - lo + 1));
    let met = false;
    for (let t = 0; t < 400 && !met; t++) {
      open.g.s.moves = t;
      wanderersTurn(open.g, windowAt(open.g.s.x, open.g.s.y), () => {}, t & 3);
      met = Math.abs(open.g.monsters.x[0] - open.g.s.x) + Math.abs(open.g.monsters.y[0] - open.g.s.y) < 4;
    }
    expect(met).toBe(true);
  });

  it('hurts the whole party 0-24 each from a broadside, and sinks the ship at hull 0', () => {
    const afoot = game(grass);
    afoot.g.random = () => 24; // 24 & 0x80: hurt; 24 % 25 = 24
    partyHit(afoot.g, () => {});
    expect(afoot.g.s.members.slice(0, 2).map((m) => m.hp)).toEqual([76, 76]);
    const sinking = game(sea, SHIP_N);
    sinking.g.s.hull = 5;
    const said: string[] = [];
    partyHit(sinking.g, (t) => said.push(t));
    expect(said.join(' ')).toMatch(/Thy Ship Sinks!/);
    expect(sinking.g.s.location).toBe(1); // raised by Lord British
  });

  it('shakes the view when the party is struck, as 1985’s shakefx: four times up and down, the page put back each time', async () => {
    const { g } = game(grass);
    const moved: number[] = [];
    let saved = 0;
    let restored = 0;
    g.p.draw.scroll = (_x1, _y1, _x2, _y2, by) => void moved.push(by);
    g.p.draw.savePage = () => void saved++;
    g.p.draw.restorePage = () => void restored++;
    partyHit(g, () => {});
    await g.sounding;
    expect(moved).toEqual([-2, 2, -2, 2, -2, 2, -2, 2]);
    expect([saved, restored]).toEqual([1, 8]);
  });

  it('harms ship and crew by the owner’s rules: broadsides, whirlpools and twisters', () => {
    const at = (rules: Rules, where = sea, transport = SHIP_N): U4Game => {
      const { g } = game(where, transport);
      g.options.rules = rules;
      g.s.hull = 5;
      for (let i = 0; i < 2; i++) g.s.members[i].hp = 5;
      g.random = () => 24; // 24 & 0x80: struck; 24 % 25 = 24
      return g;
    };
    const crew = (g: U4Game): string[] => g.s.members.slice(0, 2).map((m) => `${m.status}${m.hp}`);
    // A broadside (or a sea serpent's fire) aboard at hull 5: Story never kills at sea, the hull 1 at least; Modern's
    // blows may kill (5 hit points, 22 of 24 through a hull of 5), the ship afloat; Classic sinks her.
    const story = at('story');
    partyHit(story, () => {}, harmFor(story, 'broadside'));
    expect([story.s.location, story.s.hull, crew(story)]).toEqual([0, 1, ['G1', 'G1']]);
    const modern = at('modern');
    partyHit(modern, () => {}, harmFor(modern, 'broadside'));
    expect([modern.s.hull, crew(modern)]).toEqual([1, ['D0', 'D0']]);
    const classic = at('classic');
    partyHit(classic, () => {}, harmFor(classic, 'broadside'));
    expect(classic.s.location).toBe(1); // sunk, and raised
    // A whirlpool aboard: Story and Modern the hull its armour, never sunk, the crew never killed; Classic as 1985.
    const pool = (rules: Rules): U4Game => {
      const g = at(rules);
      put(g, 0, 0x8c, g.s.x, g.s.y);
      hazards(g, () => {});
      return g;
    };
    for (const rules of ['modern', 'story'] as const) {
      const g = pool(rules);
      expect([g.s.location, g.s.hull, crew(g)]).toEqual([0, 1, ['G1', 'G1']]);
    }
    expect(pool('classic').s.location).toBe(1);
    // A twister on foot: never the hull; in Story and Modern the crew hurt, never killed.
    const twister = (rules: Rules): U4Game => {
      const g = at(rules, grass, 0x1f);
      put(g, 0, 0x8e, g.s.x, g.s.y);
      hazards(g, () => {});
      return g;
    };
    expect(crew(twister('story'))).toEqual(['G1', 'G1']);
    expect(crew(twister('modern'))).toEqual(['G1', 'G1']);
    expect(crew(twister('classic'))).toEqual(['D0', 'D0']);
  });

  it('takes the hull as the party’s armour aboard ship in Story and Modern, 10 a blow, never below 1, never sunk (the owner’s, after 12e)', () => {
    const aboard = (rules: Rules, hull: number): U4Game => {
      const { g } = game(sea, SHIP_N);
      g.options.rules = rules;
      g.s.hull = hull;
      g.random = () => 24; // 24 & 0x80: struck; 24 % 25 = 24
      return g;
    };
    const hp = (g: U4Game): number[] => g.s.members.slice(0, 2).map((m) => m.hp);
    for (const rules of ['story', 'modern'] as const) {
      // The blow scaled by what the hull lets through, (100 - hull) / 100, rounded down, from the hull before the blow.
      for (const [hull, left, after] of [
        [99, 100, 89], // 1%: 0
        [89, 98, 79], // 11%: 2
        [50, 88, 40], // 50%: 12
        [5, 78, 1], // 95%: 22
        [1, 77, 1], // 99%: 23
      ]) {
        const g = aboard(rules, hull);
        expect(
          partyHit(g, () => {}, harmFor(g, 'broadside')),
          `${rules} ${hull}`,
        ).toBe(false);
        expect([g.s.location, g.s.hull, hp(g)], `${rules} ${hull}`).toEqual([0, after, [left, left]]);
      }
      // The twister's four blows aboard: each through the hull, each 10 off it.
      const twisted = aboard(rules, 50);
      put(twisted, 0, 0x8e, twisted.s.x, twisted.s.y);
      hazards(twisted, () => {});
      expect([twisted.s.hull, hp(twisted)]).toEqual([10, [100 - 12 - 14 - 16 - 19, 100 - 12 - 14 - 16 - 19]]);
      // A hull a Classic save left at 0: the whole blow, the hull no lower and not raised.
      const bare = aboard(rules, 0);
      partyHit(bare, () => {}, harmFor(bare, 'whirlpool'));
      expect([bare.s.hull, hp(bare)]).toEqual([0, [76, 76]]);
    }
    // Classic: 1985's - the whole blow and 10 off the hull, sunk below 0.
    const classic = aboard('classic', 50);
    partyHit(classic, () => {}, harmFor(classic, 'broadside'));
    expect([classic.s.hull, hp(classic)]).toEqual([40, [76, 76]]);
    // On foot (X-it at sea) the hull is no armour, and untouched.
    const { g: afoot } = game(sea);
    afoot.random = () => 24;
    partyHit(afoot, () => {}, harmFor(afoot, 'broadside'));
    expect([afoot.s.hull, hp(afoot)]).toEqual([50, [76, 76]]);
  });

  it('carries the ship to Lock Lake in a whirlpool (Classic: a ship parked on its square swallowed)', () => {
    const { g } = game(sea, SHIP_N);
    g.options.rules = 'classic';
    put(g, 0, 0x8c, g.s.x, g.s.y);
    put(g, 9, 0x10, g.s.x, g.s.y); // a ship on its square: swallowed
    g.random = () => 1;
    hazards(g, () => {});
    expect([g.s.x, g.s.y, g.s.transport]).toEqual([0x7f, 0x4e, 0x10]);
    expect(g.monsters.baseTile[9]).toBe(0);
  });

  it('notes where the whirlpool took the ship from, and the ship spins there till its sound ends (Enhanced, the owner’s)', async () => {
    const { g } = game(sea, SHIP_N);
    const from = [g.s.x, g.s.y];
    put(g, 0, 0x8c, g.s.x, g.s.y);
    g.random = () => 1;
    hazards(g, () => {});
    expect(g.whirled).toEqual({ x: from[0], y: from[1], facing: SHIP_N });
    // The sound longer than a turn: the ship turns clockwise from its facing (north, east, south, west) till it ends.
    let end!: () => void;
    g.sounding = new Promise<void>((r) => (end = r));
    const shown: number[] = [];
    await whirlSpin(g, g.whirled!, (t) => {
      shown.push(t);
      if (shown.length === 6) end();
    });
    expect(shown.slice(0, 6)).toEqual([0x11, 0x12, 0x13, 0x10, 0x11, 0x12]);
    // No sound (or a short one): a whole turn all the same.
    g.sounding = Promise.resolve();
    const quiet: number[] = [];
    await whirlSpin(g, { x: 0, y: 0, facing: 0x10 }, (t) => void quiet.push(t));
    expect(quiet).toEqual([0x10, 0x11, 0x12, 0x13]);
  });

  it('leaves a parked ship, horse or balloon alone under a whirlpool or twister in Story and Modern; Classic swallows it (the owner’s)', () => {
    for (const rules of ['story', 'modern', 'classic'] as const)
      for (const hazard of [0x8c, 0x8e]) {
        const { g } = game(sea, SHIP_N);
        g.options.rules = rules;
        const [x, y] = [g.s.x + 3, g.s.y];
        put(g, 0, hazard, x, y);
        put(g, 20, 0x12, x, y); // a ship left
        put(g, 21, 0x14, x, y); // a horse
        put(g, 22, 0x18, x, y); // the balloon
        put(g, 23, 0x3c, x, y); // a chest: swallowed in every mode
        put(g, 1, 0x84, x, y); // a creature: swallowed in every mode
        hazards(g, () => {});
        const n = g.monsters;
        const kept = rules !== 'classic';
        expect([rules, hazard, n.baseTile[20], n.baseTile[21], n.baseTile[22]]).toEqual(
          kept ? [rules, hazard, 0x12, 0x14, 0x18] : [rules, hazard, 0, 0, 0],
        );
        expect([n.baseTile[23], n.baseTile[1]]).toEqual([0, 0]);
      }
    // The party itself is carried in every mode, aboard its ship - a second ship parked under it kept.
    const { g } = game(sea, SHIP_N);
    g.options.rules = 'modern';
    put(g, 0, 0x8c, g.s.x, g.s.y);
    put(g, 20, 0x11, g.s.x, g.s.y);
    g.random = () => 1;
    hazards(g, () => {});
    expect([g.s.x, g.s.y, g.s.transport, g.monsters.baseTile[20]]).toEqual([0x7f, 0x4e, 0x10, 0x11]);
    // On foot on the ship it left (X-it at sea): that ship is the one carried with it - no second ship made.
    const foot = game(sea, 0x1f).g;
    foot.options.rules = 'modern';
    put(foot, 0, 0x8c, foot.s.x, foot.s.y);
    put(foot, 20, 0x11, foot.s.x, foot.s.y);
    foot.random = () => 1;
    hazards(foot, () => {});
    expect([foot.s.x, foot.s.y, foot.s.transport, foot.monsters.baseTile[20]]).toEqual([0x7f, 0x4e, 0x10, 0]);
  });

  it('fires the party’s cannon through a whirlpool and the balloon', () => {
    const { g, said } = game(sea, SHIP_N);
    put(g, 0, 0x8c, g.s.x + 1, g.s.y);
    put(g, 31, 0x18, g.s.x + 2, g.s.y);
    put(g, 2, 0x84, g.s.x + 3, g.s.y);
    g.random = () => 0; // 0 & 3: a creature's slot struck down
    fire(g, 'E', (t) => said.push(t));
    expect([g.monsters.baseTile[0], g.monsters.baseTile[31], g.monsters.baseTile[2]]).toEqual([0x8c, 0x18, 0]);
    const across = game(sea, SHIP_N);
    fire(across.g, 'N', (t) => across.said.push(t));
    expect(across.said).toContain('Broadsides Only!');
  });

  it('never shoots away a parked craft in Story and Modern: the shot stops there, Modern’s docking the hull of the ship the party left, never below 1 (the owner’s, after 12e)', () => {
    /** A pirate due north, broadside on, a craft between it and the party (on foot), the ship left at (shipX, shipY) or not. */
    const shot = (rules: Rules, craft: number, hull = 50, left = true): U4Game => {
      const { g } = game(sea);
      g.options.rules = rules;
      g.s.hull = hull;
      put(g, 0, 0x80, g.s.x, g.s.y - 2, 0x82);
      put(g, 20, craft, g.s.x, g.s.y - 1);
      [g.shipX, g.shipY] = left ? [g.s.x, g.s.y - 1] : [g.s.x + 5, g.s.y];
      g.random = () => 1;
      wanderersTurn(g, windowAt(g.s.x, g.s.y), () => {}, 0, 0);
      return g;
    };
    const after = (g: U4Game): [number, number, number] => [g.monsters.baseTile[20], g.s.hull, g.s.members[0].hp];
    expect(after(shot('modern', 0x10))).toEqual([0x10, 40, 100]);
    expect(after(shot('modern', 0x10, 5))).toEqual([0x10, 1, 100]);
    expect(after(shot('modern', 0x10, 1))).toEqual([0x10, 1, 100]);
    expect(after(shot('modern', 0x10, 50, false))).toEqual([0x10, 50, 100]); // another ship: the shot stops, no hull
    expect(after(shot('story', 0x10))).toEqual([0x10, 50, 100]);
    for (const rules of ['story', 'modern'] as const) expect(after(shot(rules, 0x14))).toEqual([0x14, 50, 100]); // a horse
    expect(after(shot('classic', 0x10))).toEqual([0, 50, 100]); // 1985: the thing struck cleared
    // The party's own cannon stops at a parked craft too in Story and Modern; Classic's clears it.
    for (const rules of ['story', 'modern', 'classic'] as const) {
      const { g } = game(sea, SHIP_N);
      g.options.rules = rules;
      put(g, 9, 0x10, g.s.x + 2, g.s.y);
      fire(g, 'E', () => {});
      expect([rules, g.monsters.baseTile[9]]).toEqual([rules, rules === 'classic' ? 0 : 0x10]);
    }
  });

  it('fires the cannon by controller alone, from A’s menu aboard ship', async () => {
    const { g } = game(sea, SHIP_N);
    const p = g.p as FakePlatform;
    g.options.input = 'controller';
    put(g, 9, 0x3c, g.s.x + 2, g.s.y); // a chest two squares east (a parked craft stands in Story and Modern)
    steps(g, p, [Pad.A, 'Fire (east)']);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(g.monsters.baseTile[9]).toBe(0);
  });

  it('keeps each shot for the view: the party’s ball square by square to what it strikes, or its three squares (playtest F15)', () => {
    const { g } = game(sea, SHIP_N);
    put(g, 2, 0x84, g.s.x + 2, g.s.y);
    g.random = () => 0; // struck down
    fire(g, 'E', () => {});
    expect(g.shots).toEqual([{ path: [[g.s.x + 1, g.s.y]], tile: 0x4d, hit: [g.s.x + 2, g.s.y], struck: 0x84 }]);
    const miss = game(sea, SHIP_N).g;
    fire(miss, 'W', () => {});
    const [x, y] = [miss.s.x, miss.s.y];
    expect(miss.shots).toEqual([
      {
        path: [
          [x - 1, y],
          [x - 2, y],
          [x - 3, y],
        ],
        tile: 0x4d,
        hit: null,
        struck: 0,
      },
    ]);
    // Broadsides only: nothing fired, nothing shown.
    const bows = game(sea, SHIP_N).g;
    fire(bows, 'N', () => {});
    expect(bows.shots).toEqual([]);
  });

  it('keeps a pirate’s broadside and a sea creature’s fire for the view: a ball, or fire, to the party (U4_NPC.C C_564B)', () => {
    const { g } = game(sea, SHIP_N);
    put(g, 0, 0x80, g.s.x, g.s.y - 2, 0x82); // a pirate due north, broadside on
    g.random = () => 1;
    wanderersTurn(g, windowAt(g.s.x, g.s.y), () => {}, 0, 0);
    expect(g.shots).toEqual([{ path: [[g.s.x, g.s.y - 1]], tile: 0x4d, hit: [g.s.x, g.s.y], struck: 0 }]);
    const serpent = game(sea, SHIP_N).g;
    put(serpent, 0, 0x88, serpent.s.x + 3, serpent.s.y);
    serpent.random = () => 1;
    wanderersTurn(serpent, windowAt(serpent.s.x, serpent.s.y), () => {}, 0, 0);
    expect(serpent.shots[0]?.tile).toBe(0x4f);
  });

  it('shows each shot square by square, then the hit flashed on what it struck - no more (playtest F15)', async () => {
    const { g } = game(sea, SHIP_N);
    put(g, 2, 0x84, g.s.x + 2, g.s.y);
    g.random = () => 0;
    fire(g, 'E', () => {});
    const frames: (ShotFrame | null)[] = [];
    await shotsShown(g, (f) => void frames.push(f));
    const [x, y] = [g.s.x, g.s.y];
    expect(frames).toEqual([
      { x: x + 1, y, tile: 0x4d, struck: { x: x + 2, y, tile: 0x84 } },
      { x: x + 2, y, tile: 0x4f, struck: null, hit: true },
      null,
    ]);
    expect(g.shots).toEqual([]); // shown once
  });

  it('brings the pirate fleet and Verity’s daemons where the 1985 game does', () => {
    const { g } = game([0xdd, 0xe0], SHIP_N);
    afterStep(g, 'E');
    expect([...g.monsters.baseTile.slice(0, 8)].every((t) => t === 0x80)).toBe(true);
    expect([g.monsters.x[0], g.monsters.y[0], g.monsters.tile[0]]).toEqual([0xe0, 0xdc, 0x82]);
    const isle = game([0xe7, 0xd5]);
    afterStep(isle.g, 'S');
    expect([...isle.g.monsters.baseTile.slice(0, 8)].every((t) => t === 0xf0)).toBe(true);
    expect([isle.g.monsters.x[3], isle.g.monsters.y[3]]).toEqual([0xe7, 0xd6]);
  });
});
