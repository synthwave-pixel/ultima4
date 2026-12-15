/**
 * A townsman's keyword as the PC's TLK writes it (the pilot's find, plan 12b): Britain's child's second, two letters, a
 * space and one ("HO E": the song's first words, which typed "ho eyo" matched on its four characters in 1985, and still
 * does in Keyboard input) - by controller never offered, its words heard one at a time.
 */

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { useSaves } from '../../src/game/saveCodec.ts';
import { readTalk } from '../../src/u4/data/talk.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { ultima4Saves } from '../../src/u4/game/saves.ts';
import { enter } from '../../src/u4/game/town.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { FakePlatform } from '../helpers.ts';
import { u4Files } from './helpers.ts';
import { script } from './menuScript.ts';

const data = loadU4Data(u4Files());
const BRITAIN = 6;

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

/** A game in place `loc`, the party beside the townsman of conversation `record` (west of them), no one moving. */
function beside(loc: number, record: number, input: 'controller' | 'letters'): { g: U4Game; p: FakePlatform } {
  const p = new FakePlatform();
  const g = new U4Game(data, p);
  g.options.input = input;
  g.s.size = 1;
  [g.s.x, g.s.y] = data.exe.places[loc - 1];
  enter(g, () => {});
  const n = g.monsters;
  for (let i = 0; i < 32; i++) n.movement[i] = 0;
  const who = n.talk.indexOf(record);
  [g.s.x, g.s.y] = [n.x[who] - 1, n.y[who]];
  g.random = () => 0xfe; // never turned away, nor named
  return { g, p };
}

describe('a keyword as the TLK writes it', () => {
  it("offers Britain's child's song by controller once it is heard, and answers it", async () => {
    const child = readTalk(data.files.get('BRITAIN.TLK'))[2]!;
    expect(child.keyword2).toBe('HO E');
    const { g, p } = beside(BRITAIN, 3, 'controller');
    // (A after the song's answer: its question a page of its own.)
    const seen = script(g, p, [Pad.A, 'Talk (east)', 'Job', 'Singing', 'Ho eyo', Pad.A, 'Yes', 'Take leave']);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(seen.some((m) => m.title === 'Your Interest' && m.labels.includes('Ho eyo'))).toBe(true);
    // Its answer, and its question after it (questionAfter keyword2).
    expect(p.log.replace(/\s+/g, ' ')).toContain(child.answer2.replace(/\s+/g, ' ').slice(0, 12));
    expect(p.log).toMatch(/You say: Yes/);
  });
});
