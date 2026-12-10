import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { GameFiles } from '../../src/data/files.ts';
import { K, Pad } from '../../src/game/io.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { applyPatches, TALK_FIXES } from '../../src/u4/data/patches.ts';
import { heardBy, readTalk } from '../../src/u4/data/talk.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import type { U4Game } from '../../src/u4/game/game.ts';
import { healthLeads, talkTo } from '../../src/u4/game/talk.ts';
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
async function topics(loc: number, name: string, heard: string[], asked: string[] = []): Promise<string[]> {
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
  for (const t of asked) g.words.markHeard(loc, heardBy(at + 1), t);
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

  it('offers Sprite’s BEG only once beg itself is heard, as Beg', async () => {
    const sprite = readTalk(data.files.get('BRITAIN.TLK')).find((r) => r?.keyword1.trim() === 'BEG' || r?.keyword2.trim() === 'BEG')!;
    const name = sprite.name.replace(/\s+/g, ' ');
    const early = await topics(BRITAIN, name, ['Beggars, begone!']);
    expect(early.filter((l) => /^beg/i.test(l))).toEqual([]);
    expect(await topics(BRITAIN, name, ['Beggars, begone! Thou mayst beg.'])).toContain('Beg');
  });

  it('offers Brigant’s IT as It once his health has said "Shove it!" - not for any "it" heard - never Items', async () => {
    expect(await topics(DEN, 'Brigant', ['Such items, and it.'])).not.toContain('It');
    expect(await topics(DEN, 'Brigant', ['Shove it!'], ['health'])).toContain('It');
    expect(await topics(DEN, 'Brigant', ['Such items as these.'])).not.toContain('Items');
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

/** Where townsman `name` is: the place (1-16) and his record (talk.ts). */
function whereIs(name: string): { loc: number; r: NonNullable<ReturnType<typeof readTalk>[number]> } {
  for (const [i, base] of PLACE_FILES.entries()) {
    const r = readTalk(data.files.get(`${base}.TLK`)).find((t) => t?.name === name);
    if (r) return { loc: i + 1, r };
  }
  throw new Error(name);
}

/** Townsman `name` asked `word` in Keyboard input (typed; then N, to a question it brings, and an empty line): what was said. */
async function typedTo(name: string, word: string): Promise<string> {
  const { loc } = whereIs(name);
  const { g, p } = inPlace(data, loc);
  g.options.input = 'letters';
  const at = g.town!.talk.findIndex((r) => r?.name === name);
  const n = g.monsters;
  const slot = [...n.talk].findIndex((t, i) => t === at + 1 && n.baseTile[i] !== 0);
  [g.s.x, g.s.y] = [n.x[slot] - 1, n.y[slot]];
  g.random = () => 0xfe;
  for (const ch of word) p.keys.push(ch.charCodeAt(0));
  p.keys.push(K.Enter, 'n'.charCodeAt(0), K.Enter, K.Enter);
  const before = p.log.length;
  await talkTo(g, 'E', fakeView(g));
  return p.log.slice(before).replace(/\s+/g, ' ');
}

const said = (text: string): string => text.replace(/\s+/g, ' ').trim();

describe('a keyword the health topic masked (C_A4B4 matches name, look, job and health first, on four letters)', () => {
  // Calabrini's and Michelle's second keyword is HEAL - health's four letters - so typed in either 1985 version it
  // was never answered (the remasters rename it: the Apple's "masking HEALTH", the C64's "conflict with health").
  for (const name of ['Calabrini', 'Michelle']) {
    it(`answers ${name}’s HEAL to heal and healing typed, the health to health`, async () => {
      const { r } = whereIs(name);
      expect(r.keyword2.trim()).toBe('HEAL');
      for (const w of ['heal', 'healing']) expect(await typedTo(name, w), w).toContain(said(r.answer2));
      for (const w of ['health', 'healthy', 'health?']) {
        const health = await typedTo(name, w);
        expect(health, w).toContain(said(r.health));
        expect(health, w).not.toContain(said(r.answer2));
      }
    });
  }

  it('offers Calabrini’s HEAL by controller on a line of its own, once healing is heard - not Health, which says only how she is (talk.ts healthLeads)', async () => {
    const { loc, r } = whereIs('Calabrini');
    const lines = await topics(loc, 'Calabrini', [r.question]);
    expect(lines).toContain('Healing');
    expect(lines).not.toContain('Health');
  });

  it('hears Estro’s first keyword by the research he names (RESE: the PC’s REAS a slip, the remasters’ fix)', async () => {
    const { loc, r } = whereIs('Estro');
    expect(r.keyword1).toBe('RESE');
    expect(await topics(loc, 'Estro', [r.job])).toContain('Research');
    expect(await typedTo('Estro', 'research')).toContain(said(r.answer1));
    // A file with another byte there (a mod's) is left as it is, as every patch leaves one.
    const tlk = u4Files().get('LYCAEUM.TLK').slice();
    tlk[2256] = 0x58;
    const mod = new GameFiles([['LYCAEUM.TLK', tlk]]);
    expect(applyPatches(mod, TALK_FIXES)).toEqual([]);
    expect(mod.get('LYCAEUM.TLK')[2257]).toBe(0x53);
  });

  it('still gives the health of anyone with no such keyword to heal typed', async () => {
    const { r } = whereIs('Shawn');
    expect(await typedTo('Shawn', 'heal')).toContain(said(r.health));
  });
});

describe('Health offered where it leads somewhere (talk.ts healthLeads; the owner’s, 2026-12-01)', () => {
  const all = PLACE_FILES.flatMap((base) => readTalk(data.files.get(`${base}.TLK`)).filter((r) => r !== null));
  it('offers it to the 33 whose question follows it or whose answer says a keyword of theirs, of the 256', () => {
    expect(all).toHaveLength(256);
    const leads = all.filter(healthLeads);
    expect(leads).toHaveLength(33);
    for (const r of all.filter((x) => x.questionAfter === 'health')) expect(healthLeads(r), r.name).toBe(true);
    // Sprite's health is her starving, a keyword of hers.
    expect(healthLeads(all.find((r) => r.name.trim() === 'Sprite')!)).toBe(true);
  });
});
