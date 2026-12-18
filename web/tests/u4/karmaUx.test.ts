import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import type { Rules } from '../../src/game/settings.ts';
import { talkMenu } from '../../src/game/speech.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { syncEighths } from '../../src/u4/game/karma/engine.ts';
import { talkTo } from '../../src/u4/game/talk.ts';
import { FakePlatform, keys } from '../helpers.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { payCaption } from '../../src/u4/game/provisions.ts';
import { enter } from '../../src/u4/game/town.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { data, memoryStore, party } from './magicHelpers.ts';

beforeEach(() => {
  memoryStore();
  useLexicon(u4Lexicon(data));
});
afterEach(() => useStore());

describe('payCaption (the reagents\' "You pay" dial)', () => {
  it('says Short! under the price, nothing at or over it', () => {
    expect(payCaption(9, 10, 0)).toBe('Short!');
    expect(payCaption(10, 10, 0)).toBe('');
    expect(payCaption(15, 10, 0)).toBe('');
  });

  it('says Amends over the price with something owed, Square once it is made good', () => {
    expect(payCaption(14, 10, 8)).toBe('Amends');
    expect(payCaption(18, 10, 8)).toBe('Square');
  });
});

describe('walking into a locked door with a key, every mode', () => {
  for (const rules of ['classic', 'story', 'modern'] as const)
    it(`${rules}: leaves the door locked and the key kept`, async () => {
      const { g, p } = party();
      g.options.rules = rules;
      [g.s.x, g.s.y] = g.data.exe.places[5]; // Britain
      enter(g, () => {});
      for (let i = 0; i < 32; i++) {
        g.monsters.movement[i] = 0;
        g.monsters.baseTile[i] = 0;
      }
      g.random = () => 0xfe;
      const t = g.town!;
      let at = -1;
      for (let i = 0; i < 32 * 32 && at < 0; i++) if (t.map[i] === 0x3b && i % 32 > 0 && [0x3e, 0x3f, 0x04].includes(t.map[i - 1])) at = i;
      expect(at).toBeGreaterThan(0);
      t.map[at] = 0x3a;
      [g.s.x, g.s.y] = [(at % 32) - 1, Math.floor(at / 32)];
      g.s.keys = 2;
      const keys = [K.Right];
      let i = 0;
      let bs = 0;
      p.next = () => (i < keys.length ? keys[i++] : bs++ < 1 ? Pad.B : undefined);
      await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
      expect(t.map[at]).toBe(0x3a);
      expect(g.s.keys).toBe(2);
    });
});

describe("the karma questions' picker (game/menu.ts chooseAcross, talk.ts karmaYesNo)", () => {
  type Shown = NonNullable<U4Game['menuShown']>;
  /** A game beside townsman `who` of place `where`, him to the east, under `rules`; typed input, the log for words. */
  function asker(where: number, who: number, rules: Rules = 'modern'): { g: U4Game; p: FakePlatform; topic: string } {
    const p = new FakePlatform();
    const g = new U4Game(data, p);
    g.options.input = 'letters';
    g.options.dialog = 'log';
    g.options.rules = rules;
    g.s.size = 1;
    [g.s.x, g.s.y] = data.exe.places[where - 1];
    enter(g, () => {});
    for (let i = 0; i < 32; i++) g.monsters.movement[i] = 0;
    const slot = g.monsters.talk.indexOf(who);
    if (slot < 0) throw new Error(`no ${where}.${who} on this floor`);
    [g.s.x, g.s.y] = [g.monsters.x[slot] - 1, g.monsters.y[slot]];
    g.random = () => 0xfe;
    syncEighths(g);
    const r = g.town!.talk[who - 1]!;
    const q = r.questionAfter!;
    const topic = (q === 'keyword1' ? r.keyword1 : q === 'keyword2' ? r.keyword2 : q).trim().toLowerCase();
    return { g, p, topic };
  }

  /** The question asked, then `after`'s keys, then Enter to leave; each menu shown kept as it stood, and the menu's cover. */
  async function ask(a: ReturnType<typeof asker>, after: number[]): Promise<{ shown: Shown[]; covers: number[][] }> {
    const script = [...keys(`${a.topic}\r`), ...after, K.Enter, K.Enter];
    const shown: Shown[] = [];
    const covers: number[][] = [];
    a.p.next = () => {
      if (a.g.menuShown) {
        shown.push({ ...a.g.menuShown });
        const c = a.g.covers.get('menu');
        if (c) covers.push([...c]);
      }
      return script.shift();
    };
    await talkTo(a.g, 'E');
    return { shown, covers };
  }

  it('asks a karma question (8.15) with the side-by-side picker in Modern, nothing chosen', async () => {
    const a = asker(8, 15);
    const { shown } = await ask(a, [K.Left, Pad.A]);
    expect(shown[0]).toMatchObject({ title: 'You say', labels: ['Yes', 'No'], at: -1, across: true });
    expect(shown.at(-1)!.at).toBe(0);
    expect(a.g.karma.forfeit).toContain('w:8.15'); // Yes: the always/never question's word gone, nothing more
  });

  it("draws the picker in the play area's talk rows under the Avatar (speech.talkMenu), not a centred box", async () => {
    const a = asker(8, 15);
    const rows = talkMenu(a.g);
    const { covers } = await ask(a, [K.Right, Pad.A]);
    const [x1, y1, x2, y2] = covers[0];
    // One row, its foot at the talk rows' last: talkBox's frame, four pixels round the text.
    expect([y1, y2]).toEqual([rows.last * 8 - 4, (rows.last + 1) * 8 + 3]);
    expect(rows.first).toBeGreaterThan(11); // below the party's square
    // As wide as its row - an arrow, Yes, No, an arrow - and no wider than the view.
    expect((x2 - x1 + 1 - 8) / 8).toBeGreaterThanOrEqual('\x1b Yes  No \x1a'.length);
    expect(x1).toBeGreaterThanOrEqual(8);
    expect(x2).toBeLessThanOrEqual(0xb7);
  });

  it('refuses A with nothing chosen, then takes Right+A as No', async () => {
    const a = asker(8, 15);
    const { shown } = await ask(a, [Pad.A, K.Right, Pad.A]);
    // Still asking after the first A, nothing chosen; then No.
    expect(shown.filter((s) => s.title === 'You say').map((s) => s.at)).toEqual([-1, -1, 1]);
    expect(a.g.karma.done).toContain('w:8.15');
    expect(a.p.log).toContain('You say: No');
  });

  it('takes Y and N typed in keyboard input', async () => {
    const y = asker(8, 15);
    await ask(y, keys('y\r'));
    expect(y.p.log).toContain('You say: Yes');
    expect(y.g.karma.forfeit).toContain('w:8.15');
    const n = asker(8, 15);
    await ask(n, keys('n\r'));
    expect(n.p.log).toContain('You say: No');
    expect(n.g.karma.done).toContain('w:8.15');
  });

  it('returns null on B: the question left unanswered', async () => {
    const a = asker(8, 15);
    await ask(a, [K.Left, Pad.B]);
    expect(a.p.log).not.toContain('You say:');
    expect([a.g.karma.done.includes('w:8.15'), a.g.karma.forfeit.includes('w:8.15')]).toEqual([false, false]);
  });

  it('keeps the ordinary Yes/No for a plain question and for intent askers (1.14), and everywhere in Classic', async () => {
    for (const [where, who, rules] of [
      [1, 1, 'modern'],
      [1, 14, 'modern'],
      [8, 15, 'classic'],
    ] as const) {
      const a = asker(where, who, rules);
      const { shown } = await ask(a, keys('y\r'));
      expect(
        shown.some((s) => s.across),
        `${where}.${who} ${rules}`,
      ).toBe(false);
      expect(a.p.log, `${where}.${who} ${rules}`).toContain('You say: Yes');
    }
  });
});
