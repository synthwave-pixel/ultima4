import { beforeAll, describe, expect, it } from 'vitest';
import { K } from '../../src/game/io.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { counselBand } from '../../src/u4/game/hawkwind.ts';
import { talkTo } from '../../src/u4/game/talk.ts';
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
    expect([19, 20, 39, 40, 59, 60, 98, 99].map(counselBand)).toEqual([0, 1, 1, 2, 2, 3, 3, 4]);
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
