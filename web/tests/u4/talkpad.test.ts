import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { useSaves } from '../../src/game/saveCodec.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { ultima4Saves } from '../../src/u4/game/saves.ts';
import { enter, klimb } from '../../src/u4/game/town.ts';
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
      K.Down, // nature, learnt from his job's answer: two lines on from Job, where the bar stays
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

/** Britain's Julio east of the party, who never turns away; or, `lb`, Lord British east of it on his castle's floor. */
function beside(lb = false): { g: U4Game; p: FakePlatform } {
  const p = new FakePlatform();
  const g = new U4Game(data, p);
  g.options.input = 'controller';
  g.s.size = 1;
  g.s.metLordBritish = 1;
  [g.s.x, g.s.y] = data.exe.places[lb ? 0 : 5];
  enter(g, () => {});
  if (lb) {
    const ladder = g.town!.map.indexOf(0x1b);
    [g.s.x, g.s.y] = [ladder % 32, ladder >> 5];
    klimb(g, () => {});
  }
  const n = g.monsters;
  for (let i = 0; i < 32; i++) n.movement[i] = 0;
  const who = lb ? n.baseTile.indexOf(0x5e) : n.talk.indexOf(14);
  [g.s.x, g.s.y] = [n.x[who] - 1, n.y[who]];
  g.random = () => 0xfe;
  return { g, p };
}

/**
 * Each talk menu as it opened (title, the bar, the lines dimmed), A's menu's Talk (east) taken, then `keys` in turn:
 * a menu opens at the first key, and after each A.
 */
function talkMenus(g: U4Game, p: FakePlatform, keys: number[]): { title: string; at: number; dim: boolean[] }[] {
  const shown: { title: string; at: number; dim: boolean[] }[] = [];
  let k = 0;
  p.next = () => {
    const m = g.menuShown;
    // The prompt: A's menu (once); a page of the talk's waiting on a key (his words): a key, while any are to come.
    if (!m) return k < keys.length ? Pad.A : undefined;
    if (m.title === 'Commands') return k === 0 ? Pad.A : undefined; // Talk (east), its first line
    if (k === 0 || keys[k - 1] === Pad.A) shown.push({ title: m.title, at: m.at, dim: [...(m.dim ?? [])] });
    return keys[k++];
  };
  return shown;
}

describe('the talk menus keep the bar where the last answer was asked', () => {
  it("a townsman's: Look asked, the next menu opens on Look, dimmed", async () => {
    const { g, p } = beside();
    const shown = talkMenus(g, p, [K.Down, Pad.A, K.Escape]);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    const asks = shown.filter((m) => m.title === 'Your Interest');
    expect(asks[0].at).toBe(0);
    expect(asks[1].at).toBe(1); // Look, where it was chosen - not back on Name
    expect(asks[1].dim[1]).toBe(true);
  });

  it("Lord British's: Health asked, the next opens on Health, dimmed as a townsman's asked topic is", async () => {
    const { g, p } = beside(true);
    // Health; his question whether it is well, Yes; then the topics again, and away.
    const shown = talkMenus(g, p, [K.Down, Pad.A, Pad.A, K.Escape]);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    const asks = shown.filter((m) => m.title === 'Thou asketh');
    expect(asks.length).toBeGreaterThan(1);
    expect(asks[1].at).toBe(1);
    expect(asks[1].dim[1]).toBe(true);
    expect(asks[1].dim[0]).toBe(false); // Help, not yet asked
  });
});
