import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Pad } from '../../src/game/io.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { readTalk } from '../../src/u4/data/talk.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import type { U4Game } from '../../src/u4/game/game.ts';
import { talkTo } from '../../src/u4/game/talk.ts';
import { PLACE_FILES } from '../../src/u4/game/town.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { memoryStore } from './magicHelpers.ts';
import { u4Files } from './helpers.ts';
import { fakeView, inPlace } from './shopHelpers.ts';

/**
 * The words the party learns, heard as 1985's C_A4B4 hears a typed word (talk.ts matches): by the first four letters,
 * a keyword shorter than four only whole - not Ultima V's rule (any word beginning with a stub of three letters on).
 */

const data = loadU4Data(u4Files());
beforeAll(() => useLexicon(u4Lexicon(data)));
beforeEach(memoryStore);
afterEach(() => useStore());

const BRITAIN = 6;
const DEN = PLACE_FILES.indexOf('DEN') + 1;

/** The labels of townsman `name`'s Your Interest menu in place `loc`, after `heard` was heard; B leaves. */
async function topics(loc: number, name: string, heard: string[]): Promise<string[]> {
  const { g, p } = inPlace(data, loc);
  const records = g.town!.talk;
  const at = records.findIndex((r) => r?.name.replace(/\s+/g, ' ') === name);
  expect(at, name).toBeGreaterThanOrEqual(0);
  const n = g.monsters;
  const slot = [...n.talk].findIndex((t, i) => t === at + 1 && n.baseTile[i] !== 0);
  expect(slot, name).toBeGreaterThanOrEqual(0);
  [g.s.x, g.s.y] = [n.x[slot] - 1, n.y[slot]];
  g.random = () => 0xfe; // never turns away, never names themself
  for (const h of heard) g.words.learn(g, h);
  let shown: string[] = [];
  p.next = () => {
    if (g.menuShown?.title === 'Your Interest') shown = [...g.menuShown.labels];
    return Pad.B;
  };
  await talkTo(g, 'E', fakeView(g));
  return shown;
}

const learnt = (g: U4Game, text: string): string[] => {
  g.words.learn(g, text);
  return g.words.all();
};

describe('words heard as C_A4B4 hears them', () => {
  it('learns no word that only begins with a keyword of three letters', () => {
    const { g } = inPlace(data, BRITAIN);
    const before = new Set(g.words.all());
    // (Beggars, items and lumber are words of their own: BEGG, ITEM and LUMB are four-letter keywords.)
    const now = learnt(g, 'Begone! It is useful in itself, behind the rum barrels.').filter((w) => !before.has(w));
    for (const w of ['begone', 'useful', 'itself', 'behind', 'barrels']) expect(now, w).not.toContain(w);
    expect(now).toEqual(expect.arrayContaining(['it', 'rum']));
    expect(learnt(g, 'Thou mayst beg; use it.')).toEqual(expect.arrayContaining(['beg', 'use', 'it']));
  });

  it('offers Sprite’s BEG only once beg itself is heard, as beg', async () => {
    const sprite = readTalk(data.files.get('BRITAIN.TLK')).find((r) => r?.keyword1.trim() === 'BEG' || r?.keyword2.trim() === 'BEG')!;
    const name = sprite.name.replace(/\s+/g, ' ');
    const early = await topics(BRITAIN, name, ['Beggars, begone!']);
    expect(early.filter((l) => /^beg/i.test(l))).toEqual([]);
    expect(await topics(BRITAIN, name, ['Beggars, begone! Thou mayst beg.'])).toContain('beg');
  });

  it('offers Brigant’s IT as it, never items', async () => {
    expect(await topics(DEN, 'Brigant', ['Such items, and it.'])).toContain('it');
    expect(await topics(DEN, 'Brigant', ['Such items as these.'])).not.toContain('items');
  });

  it('hears a long word by its first four letters (Lord British’s health by heal), a four-letter keyword as before', () => {
    const { g } = inPlace(data, BRITAIN);
    g.words.learn(g, 'They heal; the secrets.');
    expect(g.words.forStub('HEALTH')).toBe('heal');
    expect(g.words.forStub('SECR')).toBe('secrets');
  });

  it('keeps the mantras whole', () => {
    const { g } = inPlace(data, BRITAIN);
    g.words.learn(g, 'Behind the summons.');
    expect([g.words.forStub('BEH', true), g.words.forStub('SUMM', true)]).toEqual([null, null]);
  });
});
