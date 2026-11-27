import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import type { U4Game } from '../../src/u4/game/game.ts';
import { noteScene } from '../../src/u4/game/keyboardPad.ts';
import { walkable } from '../../src/u4/game/move.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { enter } from '../../src/u4/game/town.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import type { FakePlatform } from '../helpers.ts';
import { data, memoryStore, party } from './magicHelpers.ts';

/**
 * Keys held stop at a new scene (Ultima V's input.ts noteScene, the owner's, 2026-11-27): a direction held does not walk
 * on out of a town into Britannia, nor into what comes next - a place entered or left, a floor, a level, a fight, a
 * jump of more than a square. A step within a place leaves them held.
 */

beforeEach(() => {
  memoryStore();
  useLexicon(u4Lexicon(data));
});
afterEach(() => useStore());

/** Britain, nobody about, the party on its west edge where the ground is open; `keys`, the holds broken counted. */
async function britain(keys: number[]): Promise<{ g: U4Game; p: FakePlatform; breaks: number[] }> {
  const { g, p } = party();
  g.options.tileSet = 'original'; // Retro: off the edge at once, no question (leaveTown.test.ts)
  [g.s.x, g.s.y] = g.data.exe.places[5];
  enter(g, () => {});
  for (let i = 0; i < 32; i++) g.monsters.baseTile[i] = 0;
  const t = g.town!;
  let y = 0;
  while (!(walkable(t.map[y * 32]) && walkable(t.map[y * 32 + 1]))) y++;
  [g.s.x, g.s.y] = [1, y];
  const breaks: number[] = [];
  let read = 0;
  (p as { breakHolds?: () => void }).breakHolds = () => void breaks.push(read);
  let i = 0;
  p.next = () => {
    read++;
    return i < keys.length ? keys[i++] : undefined;
  };
  await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
  return { g, p, breaks };
}

describe('keys held, at a new scene', () => {
  it('a step within the town: still held', async () => {
    const { g, breaks } = await britain([K.Left, Pad.B]);
    expect(g.s.location).not.toBe(0);
    expect(breaks).toEqual([]);
  });

  it('walked out of the town into Britannia: let go before the next command', async () => {
    const { g, breaks } = await britain([K.Left, K.Left, Pad.B]);
    expect(g.s.location).toBe(0);
    expect(breaks.length).toBe(1);
  });
});

describe('noteScene', () => {
  const at = () => {
    const { g, p } = party();
    [g.s.x, g.s.y] = [100, 100];
    let breaks = 0;
    (p as { breakHolds?: () => void }).breakHolds = () => void breaks++;
    noteScene(g);
    return { g, count: () => breaks };
  };

  it('a fight begun and ended lets them go; a step does not', () => {
    const { g, count } = at();
    g.s.x++;
    noteScene(g);
    expect(count()).toBe(0);
    (g as unknown as { battle: object | null }).battle = {};
    noteScene(g);
    expect(count()).toBe(1);
    (g as unknown as { battle: object | null }).battle = null;
    noteScene(g);
    expect(count()).toBe(2);
  });

  it('a jump of more than a square lets them go - but not a step over the wrap of Britannia', () => {
    const { g, count } = at();
    [g.s.x, g.s.y] = [140, 60]; // a moongate
    noteScene(g);
    expect(count()).toBe(1);
    [g.s.x, g.s.y] = [0, 60];
    noteScene(g);
    [g.s.x, g.s.y] = [255, 60];
    noteScene(g);
    expect(count()).toBe(2);
  });
});
