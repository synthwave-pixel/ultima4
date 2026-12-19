import { beforeAll, describe, expect, it } from 'vitest';
import { K } from '../../src/game/io.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { talkTo } from '../../src/u4/game/talk.ts';
import { bandWord } from '../../src/u4/game/virtue.ts';
import { bandOf, classicBand } from '../../src/u4/game/karma/bands.ts';
import { statLines } from '../../src/u4/game/karma/hints.ts';
import { meterOf } from '../../src/u4/game/karma/engine.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { steps, u4Files } from './helpers.ts';
import { atShop, fakeView, said } from './shopHelpers.ts';

const data = loadU4Data(u4Files());
beforeAll(() => useLexicon(u4Lexicon(data)));

const CASTLE = 1;
const SPIRITUALITY = 6;

function seer(): ReturnType<typeof atShop> {
  const b = atShop(data, CASTLE, 'hawkwind');
  b.g.s.members[0].name = 'Shamus';
  b.g.s.members[0].status = 'G';
  return b;
}

describe('Hawkwind the Seer (SHP_hawkwind)', () => {
  it('speaks only with the Avatar awake', async () => {
    for (const status of ['S', 'D']) {
      const { g, p, dir } = seer();
      g.s.members[0].status = status;
      await talkTo(g, dir, fakeView());
      expect(said(p)).toMatch(/The Seer says: I will speak only with Shamus\. Return when Shamus is revived!/);
    }
    const { g, p, dir } = seer();
    g.s.members[0].status = 'P';
    steps(g, p, ['Take leave']);
    await talkTo(g, dir, fakeView());
    expect(said(p)).toMatch(/Welcome, Shamus I am Hawkwind, Seer of Souls\./);
  });

  it('counsels each virtue by its band: a partial Avatar at 0, the Shrine at 99', async () => {
    expect([19, 20, 39, 40, 59, 60, 98, 99].map(classicBand)).toEqual([0, 1, 1, 2, 2, 3, 3, 4]);
    const { g, p, dir } = seer();
    g.options.rules = 'classic'; // 1985's bands, on Classic's numbers
    g.s.karma.splice(0, 3, 10, 0, 99);
    steps(g, p, ['Honesty', 'Compassion', 'Valor', 'Take leave']);
    await talkTo(g, dir, fakeView());
    expect(said(p)).toMatch(/For what path dost thou seek enlightenment\? .*Thou art a thief and a scoundrel\./);
    expect(said(p)).toMatch(/Hawkwind asks: What other path seeks clarity\? .*Thou hast become a partial Avatar in that attribute\./);
    expect(said(p)).toMatch(/Thou art a truly valiant warrior\..* Go to the Shrine and meditate for three Cycles!/);
    expect(said(p)).toMatch(/Hawkwind says: Fare thee well and may thou complete the Quest of the Avatar!/);
  });

  it('gives 3 spirituality once in the shrine’s hundred moves', async () => {
    const { g, p, dir } = seer();
    g.options.rules = 'classic'; // (Story and Modern: his own hundred, virtue.test)
    g.s.karma[SPIRITUALITY] = 50;
    g.s.moves = 250;
    g.s.lastMeditation = 1;
    steps(g, p, ['Take leave']);
    await talkTo(g, dir, fakeView());
    expect([g.s.karma[SPIRITUALITY], g.s.lastMeditation]).toEqual([53, 2]);
    steps(g, p, ['Take leave']);
    await talkTo(g, dir, fakeView());
    expect(g.s.karma[SPIRITUALITY]).toBe(53);
  });

  it('hears the virtue typed in Keyboard input, by its first four letters', async () => {
    const { g, p, dir } = seer();
    g.options.input = 'letters';
    g.options.rules = 'classic'; // 1985's band on the byte
    g.s.karma[2] = 45;
    for (const ch of 'valo') p.keys.push(ch.charCodeAt(0));
    p.keys.push(K.Enter);
    for (const ch of 'gold') p.keys.push(ch.charCodeAt(0));
    p.keys.push(K.Enter, K.Enter);
    await talkTo(g, dir, fakeView());
    expect(said(p)).toMatch(/Thou art not yet a valiant warrior\./);
    expect(said(p)).toMatch(/He says: That is not a subject for enlightenment\./);
    expect(said(p)).toMatch(/Fare thee well/);
  });
});

describe('the bands on the new scale (virtue.ts bandOf)', () => {
  /** A Modern game whose virtue v's meter reads n: its start set, a debt for under 0. */
  function at(n: number, v = SPIRITUALITY): ReturnType<typeof seer>['g'] {
    const { g } = seer();
    g.options.rules = 'modern';
    g.karma.starts[v] = Math.max(0, n);
    if (n < 0) g.karma.debt[v] = { lie: -n };
    expect(meterOf(g, v)).toBe(n);
    return g;
  }

  it('bands Story/Modern by its cut-offs: -1 Astray, 0 Wavering, 33 Seeking, 66 Steadfast, 99 Ready', () => {
    const words = [-99, -1, 0, 32, 33, 65, 66, 98, 99].map((n) => bandWord(bandOf(at(n), SPIRITUALITY)!));
    expect(words).toEqual(['Astray', 'Astray', 'Wavering', 'Wavering', 'Seeking', 'Seeking', 'Steadfast', 'Steadfast', 'Ready']);
  });

  it('keeps 1985 bands in Classic: 19 Astray, 20 Wavering', () => {
    const { g } = seer();
    g.options.rules = 'classic';
    const band = (n: number): number | null => {
      g.s.karma[SPIRITUALITY] = n;
      return bandOf(g, SPIRITUALITY);
    };
    expect([1, 19, 20, 39, 40, 59, 60, 98, 99].map(band)).toEqual([0, 0, 1, 1, 2, 2, 3, 3, 4]);
    expect(band(0)).toBeNull();
  });

  it('gives no band for an Eighth in Story and Modern, whatever its number', () => {
    const g = at(99);
    g.s.karma[SPIRITUALITY] = 0;
    expect(bandOf(g, SPIRITUALITY)).toBeNull();
  });

  it('counsels a Modern virtue at 0 as Wavering (band 1), not Astray', async () => {
    const { g, p, dir } = seer();
    g.options.rules = 'modern';
    steps(g, p, ['Valor', 'Take leave']);
    await talkTo(g, dir, fakeView());
    // Band 1's counsel for Valor, read from the game's own files (VALOR 2), and never band 0's.
    const line = (band: number): string => data.exe.shops.hawkwind.counsel[band][2].replace(/\s+/g, ' ').trim();
    expect(said(p)).toContain(line(1));
    expect(said(p)).not.toContain(line(0));
  });
});

describe("Hawkwind's one source (Story and Modern)", () => {
  it('pays Hawkwind once: Spirituality 4 on the first counsel; a:hawkwind:N and a:hawkwindFirst are no sources', async () => {
    const { g, p, dir } = seer();
    g.options.rules = 'modern';
    expect(statLines(g, SPIRITUALITY)).toContain("Hawkwind's counsel heard: no");
    steps(g, p, ['Valor', 'Honesty', 'Take leave']);
    await talkTo(g, dir, fakeView());
    expect(g.karma.done.filter((id) => id.startsWith('a:hawkwind'))).toEqual(['a:hawkwind']);
    expect(statLines(g, SPIRITUALITY)).toContain("Hawkwind's counsel heard: yes");
    steps(g, p, ['Justice', 'Take leave']);
    await talkTo(g, dir, fakeView());
    expect(g.karma.done.filter((id) => id.startsWith('a:hawkwind'))).toEqual(['a:hawkwind']);
  });
});
