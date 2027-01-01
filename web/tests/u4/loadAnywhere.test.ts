/**
 * A save loaded from anywhere (the owner's, 2027-01-01: "I should be able to load a game anywhere"): at a fight's prompt,
 * while auto combat plays, and over the menus of a fight, Britannia, a town and a dungeon. What each of those puts back as
 * it is left is put back on the game being left; the save is whole, and a fresh play screen goes on from it.
 */

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { localSave } from '../../src/game/storage.ts';
import { cell } from '../../src/u4/game/dungeon.ts';
import { takeUp, TakenUp } from '../../src/u4/game/death.ts';
import type { U4Game } from '../../src/u4/game/game.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { enter } from '../../src/u4/game/town.ts';
import type { FakePlatform } from '../helpers.ts';
import { DECEIT, inDungeon } from './dungeonHelpers.ts';
import { script } from './menuScript.ts';
import { data, memoryStore, party } from './magicHelpers.ts';
import { atShop } from './shopHelpers.ts';

beforeEach(memoryStore);
afterEach(() => useStore());

const LOAD = [Pad.Start, 'Manage Saves', 'Load a save'];
const SAVED = { x: 40, y: 50, gold: 777 };

/** A save in Britannia kept, then the party where `place` puts it, poorer. */
function kept(size: number, place: (g: U4Game) => void): { g: U4Game; p: FakePlatform } {
  const { g, p } = party(size);
  Object.assign(g.s, SAVED);
  expect(localSave.write(g)).toBe(true);
  [g.s.x, g.s.y, g.s.gold] = [86, 109, 5];
  place(g);
  return { g, p };
}

/** Played with `keys` till the save is taken up; then a fresh play screen from it, at its prompt. */
async function loads(g: U4Game, p: FakePlatform, keys: (string | number)[], back: number, fought = false): Promise<void> {
  script(g, p, [...keys, ...LOAD, ...Array<number>(back).fill(K.Down), Pad.A, 'Yes']);
  // Where it is chosen from: a fight's case is in a fight.
  const next = p.next!;
  let inFight = false;
  p.next = () => ((inFight ||= g.menuShown?.title === 'Manage Saves' && g.battle !== null), next());
  const taken = await new U4Play(g).run().catch((e: unknown) => e);
  expect(taken).toBeInstanceOf(TakenUp);
  expect(inFight).toBe(fought);
  takeUp(g, taken as TakenUp);
  expect(g.s).toMatchObject({ ...SAVED, location: 0 });
  expect([g.battle, g.town, g.dungeon, g.paused, g.menuShown, g.covers.size, g.casting]).toEqual([null, null, null, false, null, 0, false]);
  expect([g.choiceWatch, g.choiceKey, g.choiceSeen, g.talkingTo, g.picked]).toEqual([null, null, null, -1, -1]);
  // The fresh screen: a menu opened and left, then the prompt again.
  script(g, p, [Pad.A, Pad.B]);
  await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
  expect(g.s).toMatchObject({ ...SAVED, location: 0 });
}

/** A party of two before Deceit's room 1 (level 2), a step from it, going west. */
function beforeRoom(auto: 'off' | 'all' = 'off'): { g: U4Game; p: FakePlatform } {
  return kept(2, (g) => {
    const it = inDungeon(DECEIT, 2);
    g.dungeon = it.g.dungeon;
    Object.assign(g.s, { location: DECEIT, z: 1, x: 1, y: 1, facing: 0, outX: it.g.s.outX, outY: it.g.s.outY });
    g.options.autoCombat = auto;
    expect(cell(g, 1, 0, 1) & 0xf0).toBe(0xd0);
  });
}

describe('a save loaded', () => {
  for (const [where, keys] of [
    ['at a member’s prompt', []],
    ['over the Commands menu', [Pad.A]],
    ['over Ready weapon', [Pad.A, 'Ready weapon']],
    ['over the spells', [Pad.Y]],
  ] as const)
    it(`in a fight, ${where}`, async () => {
      const { g, p } = beforeRoom();
      // (Up: a step west into the room.)
      await loads(g, p, [K.Up, ...keys], 1, true);
    });

  it('in a fight auto combat is playing', async () => {
    const { g, p } = beforeRoom('all');
    p.keys.length = 0;
    await loads(g, p, [K.Up], 1, true);
  });

  it('in a dungeon’s corridor, over the Commands menu and the spells', async () => {
    for (const keys of [[Pad.A], [Pad.A, 'Cast']]) {
      const { g, p } = beforeRoom();
      await loads(g, p, keys, 1);
    }
  });

  for (const [where, place] of [
    ['in Britannia', () => {}],
    ['in a town', (g: U4Game) => void (([g.s.x, g.s.y] = g.data.exe.places[5]), enter(g, () => {}))],
  ] as const)
    it(`${where}, over the Commands menu and the spells`, async () => {
      for (const keys of [[Pad.A], [Pad.A, 'Cast']]) {
        const { g, p } = kept(2, place);
        await loads(g, p, keys, 1);
      }
    });

  it('in a talk, over the townsman’s menu', async () => {
    const { g, p } = kept(1, (g) => {
      [g.s.x, g.s.y] = g.data.exe.places[5];
      enter(g, () => {});
      const n = g.monsters;
      for (let i = 0; i < 32; i++) n.movement[i] = 0;
      const julio = n.talk.indexOf(14);
      [g.s.x, g.s.y] = [n.x[julio] - 1, n.y[julio]];
      g.random = () => 0xfe; // he never turns away, nor names himself
    });
    await loads(g, p, [Pad.A, 'Talk (east)'], 1);
  });

  it('in a shop, over its counter’s menu', async () => {
    const shop = atShop(data, 13, 'horses');
    const way = { N: 'north', E: 'east', S: 'south', W: 'west' }[shop.dir];
    const { g, p } = kept(1, (g) => {
      g.town = shop.g.town;
      g.monsters = shop.g.monsters;
      g.monsters.movement.fill(0);
      for (const k of ['location', 'x', 'y', 'outX', 'outY'] as const) g.s[k] = shop.g.s[k];
      g.s.gold = 500;
    });
    await loads(g, p, [Pad.A, `Talk (${way})`], 1);
  });
});
