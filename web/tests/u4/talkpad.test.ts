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
import { steps, u4Files } from './helpers.ts';
import { classicKarma } from '../../src/u4/game/karma/engine.ts';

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
    // Each line by its name, as the menus order them now (what is not asked first): Talk (east), Job, the word his
    // job's answer teaches, No to his question, then away.
    steps(g, p, [Pad.A, 'Talk (east)', 'Job', 'Nature', 'No', K.Escape]);
    const next = p.next!;
    p.next = () => {
      menus.push([...(g.menuShown?.labels ?? [])]);
      return next();
    };
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(menus.find((m) => m.length)?.[0]).toBe('Talk (east)'); // the first key is the play loop's, no menu up
    expect(menus.some((m) => m.includes('Nature'))).toBe(true);
    expect(p.log).toMatch(/You say: No/);
    expect(classicKarma(g)[7]).toBe(60); // Classic's humility 10, in every mode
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

/** Each talk menu as it opened, its lines too. */
function talkMenusLabelled(g: U4Game, p: FakePlatform, keys: number[]): { title: string; at: number; labels: string[]; dim: boolean[] }[] {
  const shown: { title: string; at: number; labels: string[]; dim: boolean[] }[] = [];
  let k = 0;
  p.next = () => {
    const m = g.menuShown;
    if (!m) return k < keys.length ? Pad.A : undefined;
    if (m.title === 'Commands') return k === 0 ? Pad.A : undefined;
    if (k === 0 || keys[k - 1] === Pad.A) shown.push({ title: m.title, at: m.at, labels: [...m.labels], dim: [...(m.dim ?? [])] });
    return keys[k++];
  };
  return shown;
}

describe('the talk menus put what has not been asked first (Ultima V’s sayMenu, the owner’s, 2026-11-27)', () => {
  it("a townsman's: Look asked, the next opens on the first not asked, Look dimmed below them; no Health that says only he is well, no Give for one not a beggar (the owner's, 2026-12-01)", async () => {
    const { g, p } = beside();
    const shown = talkMenusLabelled(g, p, [K.Down, Pad.A, K.Escape]);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    const asks = shown.filter((m) => m.title === 'Your Interest');
    expect(asks[0].labels.slice(0, 3)).toEqual(['Name', 'Look', 'Job']);
    for (const m of asks) expect(m.labels).not.toEqual(expect.arrayContaining(['Health']));
    for (const m of asks) expect(m.labels).not.toEqual(expect.arrayContaining(['Give']));
    const next = asks[1];
    expect(next.at).toBe(0);
    expect(next.labels.slice(0, 2)).toEqual(['Name', 'Job']);
    const look = next.labels.indexOf('Look');
    expect(next.dim[look]).toBe(true);
    expect(look).toBeGreaterThan(next.dim.indexOf(false));
    expect(next.labels.at(-1)).toBe('Take leave');
    // Nothing dimmed above anything not.
    const firstDim = next.dim.indexOf(true);
    expect(next.dim.slice(firstDim, -1).every((d) => d)).toBe(true);
  });

  it("a townsman's, all heard: Take leave first", async () => {
    const { g, p } = beside();
    const slot = g.monsters.talk.indexOf(14);
    for (const n of ['name', 'look', 'job', 'health', 'keyword1', 'keyword2']) g.words.markHeard(g.s.location, slot, n);
    const shown = talkMenusLabelled(g, p, [K.Escape]);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    const ask = shown.find((m) => m.title === 'Your Interest')!;
    expect(ask.labels[0]).toBe('Take leave');
    expect(ask.at).toBe(0);
  });

  it("Lord British's: Health asked, the next opens on Help, Health dimmed after what is not asked", async () => {
    const { g, p } = beside(true);
    // Health; his question whether it is well, Yes; then the topics again, and away.
    const shown = talkMenusLabelled(g, p, [K.Down, Pad.A, Pad.A, K.Escape]);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    const asks = shown.filter((m) => m.title === 'Thou asketh');
    expect(asks.length).toBeGreaterThan(1);
    const next = asks[1];
    expect(next.at).toBe(0);
    expect(next.labels[0]).toBe('Help');
    const health = next.labels.indexOf('Health');
    expect(next.dim[health]).toBe(true);
    expect(health).toBe(next.labels.length - 2); // the last of his topics, before Take leave
  });
});
