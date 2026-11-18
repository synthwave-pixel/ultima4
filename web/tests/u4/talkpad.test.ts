import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { useSaves } from '../../src/game/saveCodec.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { ultima4Saves } from '../../src/u4/game/saves.ts';
import { enter } from '../../src/u4/game/town.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { FakePlatform } from '../helpers.ts';
import { u4Files } from './helpers.ts';

const data = loadU4Data(u4Files());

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
  useLexicon(u4Lexicon(data));
});
afterEach(() => useStore());

describe('talk, by controller alone', () => {
  it('talks: Talk from A, Job, a learnt word, the question answered, Take leave', async () => {
    const p = new FakePlatform();
    const g = new U4Game(data, p);
    g.options.input = 'controller';
    g.s.size = 1;
    [g.s.x, g.s.y] = data.exe.places[5];
    enter(g, () => {});
    const n = g.monsters;
    for (let i = 0; i < 32; i++) n.movement[i] = 0;
    const julio = n.talk.indexOf(14);
    [g.s.x, g.s.y] = [n.x[julio] - 1, n.y[julio]];
    g.random = () => 0xfe; // he never turns away, nor names himself
    g.s.karma[7] = 50;
    g.s.moves = 64;
    g.s.lastKarmaTalk = 0;
    const menus: string[][] = [];
    const keys = [
      Pad.A, // what can be done: Talk (east), first
      Pad.A,
      K.Down, // Your Interest: Job
      K.Down,
      Pad.A,
      K.Down, // nature, learnt from his job's answer
      K.Down,
      K.Down,
      K.Down,
      Pad.A,
      K.Down, // his question: No
      Pad.A,
      K.Escape, // Take leave
    ];
    let k = 0;
    p.next = () => {
      menus.push([...(g.menuShown?.labels ?? [])]);
      return keys[k++];
    };
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(menus.find((m) => m.length)?.[0]).toBe('Talk (east)'); // the first key is the play loop's, no menu up
    expect(menus.some((m) => m.includes('nature'))).toBe(true);
    expect(p.log).toMatch(/You say: No/);
    expect(g.s.karma[7]).toBe(60);
    expect(p.log).toMatch(/Bye\./);
  });
});
