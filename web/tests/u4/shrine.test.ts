import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { readShrineMap } from '../../src/u4/data/combatMaps.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { helpFor } from '../../src/u4/game/lordBritish.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { shrine, type ShrineView } from '../../src/u4/game/shrine.ts';
import { revealRune, type RuneGlowEvent } from '../../src/u4/game/runeReveal.ts';
import { KEY_FLASH_MS } from '../../src/u4/game/codexStars.ts';
import { elevate, syncEighths } from '../../src/u4/game/karma/engine.ts';
import { says, talkTo } from '../../src/u4/game/talk.ts';
import * as speech from '../../src/game/speech.ts';
import { readTalk } from '../../src/u4/data/talk.ts';
import { PLACE_FILES } from '../../src/u4/game/town.ts';
import { TURNED_MANTRA } from '../../src/u4/game/u4Lexicon.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { FakePlatform } from '../helpers.ts';
import { steps } from './helpers.ts';
import { data, memoryStore, party } from './magicHelpers.ts';
import { atShop, fakeView, said } from './shopHelpers.ts';
import { fillVirtue } from './karmaHelpers.ts';

beforeAll(() => useLexicon(u4Lexicon(data)));
beforeEach(memoryStore);
afterEach(() => useStore());

const HONESTY = 0x19;
const SPIRITUALITY = 6;
const SHRINE = readShrineMap(data.files.get('SHRINE.CON'));
const t = data.exe.shrine;

/** A party of one in Britannia on the Shrine of Honesty's square, every rune held, all eight virtues at 50. */
function atShrine(): { g: U4Game; p: FakePlatform; shown: (Uint8Array | null)[]; view: ShrineView; log: () => string } {
  const { g, p } = party(1);
  const s = g.s;
  [s.x, s.y] = data.exe.places[HONESTY - 1];
  s.runes = 0xff;
  s.karma.fill(50);
  s.moves = 250;
  s.lastMeditation = 0;
  for (const m of ['ahm', 'mu', 'summ']) g.words.add(m);
  const shown: (Uint8Array | null)[] = [];
  const view: ShrineView = {
    say: (text) => void g.print(`${text}\n`),
    panel: () => {},
    show: (tiles) => void shown.push(tiles),
    draw: () => {},
  };
  return { g, p, shown, view, log: () => said(p) };
}

/** A line of the player's, as the log shows it (its breaks one space). */
const as = (line: string): string => line.replace(/\s+/g, ' ').trim();

describe('the shrines (C_E72C)', () => {
  it('keeps out a party without the rune', async () => {
    const { g, shown, view, log } = atShrine();
    g.s.runes = 0xfe; // all but Honesty's (bit 0: TST_MSK's 1 << 0)
    await shrine(g, view, HONESTY);
    expect(log()).toContain(as(t.lines.noRune));
    expect(shown).toEqual([]);
  });

  it('meditates by controller alone: the virtue, the cycles, a mantra each cycle, the vision of that many cycles', async () => {
    for (const cycles of [1, 2, 3]) {
      const { g, p, shown, view, log } = atShrine();
      steps(g, p, ['Honesty', String(cycles), ...Array<string>(cycles).fill('Ahm'), Pad.A, Pad.A]);
      await shrine(g, view, HONESTY);
      expect(log()).toContain(as(t.lines.enter));
      expect(log()).toContain(as(t.lines.begin));
      expect(log()).toContain(as(t.lines.pure));
      // The vision of that many cycles (the PC's: the Apple II always showed the first, a bug).
      expect(log()).toContain(as(t.visions[0][cycles - 1]));
      for (const other of [0, 1, 2].filter((c) => c !== cycles - 1)) expect(log()).not.toContain(as(t.visions[0][other]));
      expect(g.s.karma[SPIRITUALITY]).toBe(50 + 3 * cycles);
      expect(g.s.lastMeditation).toBe(2);
      expect(shown).toContainEqual(SHRINE); // the Avatar seated before the altar (in Enhanced, once walked in)
      expect(shown.at(-1)).toBeNull();
      expect(p.log.match(/\.{16}/g)).toHaveLength(cycles);
    }
  });

  it('is unable to focus on another virtue or 0 cycles, nothing spent', async () => {
    for (const script of [
      ['Compassion', '1'],
      ['Honesty', '0'],
    ]) {
      const { g, p, view, log } = atShrine();
      steps(g, p, script);
      await shrine(g, view, HONESTY);
      expect(log()).toContain(as(t.lines.unable));
      expect([g.s.karma[SPIRITUALITY], g.s.lastMeditation]).toEqual([50, 0]);
    }
    // B at the virtue or the cycles: out, nothing said.
    for (const script of [[K.Escape], ['Honesty', K.Escape]]) {
      const { g, p, shown, view, log } = atShrine();
      steps(g, p, script);
      await shrine(g, view, HONESTY);
      expect(log()).not.toContain(as(t.lines.unable));
      expect(shown.at(-1)).toBeNull();
    }
  });

  it('is weary within the hundred moves', async () => {
    const { g, p, view, log } = atShrine();
    g.s.lastMeditation = 2;
    steps(g, p, ['Honesty', '1']);
    await shrine(g, view, HONESTY);
    expect(log()).toContain(as(t.lines.weary));
    expect(g.s.karma[SPIRITUALITY]).toBe(50);
  });

  it('takes 3 for a wrong mantra; Classic spends the hundred moves, Story and Modern give them back', async () => {
    for (const rules of ['classic', 'story', 'modern'] as const) {
      const { g, p, view, log } = atShrine();
      g.options.rules = rules;
      steps(g, p, ['Honesty', '2', 'Ahm', 'Mu']);
      await shrine(g, view, HONESTY);
      expect(log()).toContain(as(t.lines.wrongMantra));
      expect(g.s.karma[SPIRITUALITY]).toBe(47);
      expect(g.s.lastMeditation).toBe(rules === 'classic' ? 2 : 0);
    }
    // B at a mantra: out, no spirituality lost.
    const { g, p, view } = atShrine();
    steps(g, p, ['Honesty', '1', K.Escape]);
    await shrine(g, view, HONESTY);
    expect(g.s.karma[SPIRITUALITY]).toBe(50);
  });

  it('offers only the mantras heard; types them in Keyboard input', async () => {
    const { g, p, view } = atShrine();
    const lists: string[][] = [];
    steps(g, p, ['Honesty', '1', K.Escape]);
    const next = p.next!;
    p.next = () => {
      lists.push([...(g.menuShown?.labels ?? [])]);
      return next();
    };
    await shrine(g, view, HONESTY);
    expect(lists.at(-1)).toEqual(['Ahm', 'Mu', 'Summ']);
    expect(lists[0]).toEqual(data.exe.names.slice(151, 159));
    // Typed: the virtue, its digit, the mantra (on its first four letters, as the Apple II).
    const kb = atShrine();
    kb.g.options.input = 'letters';
    const type = (word: string): void => void kb.p.keys.push(...[...word].map((c) => c.charCodeAt(0)), K.Enter);
    type('honesty');
    kb.p.keys.push(0x32); // 2
    type('ahm');
    type('AHM');
    kb.p.keys.push(K.Space, K.Space);
    await shrine(kb.g, kb.view, HONESTY);
    expect(kb.g.s.karma[SPIRITUALITY]).toBe(56);
    expect(kb.log()).toContain(as(t.visions[0][1]));
  });

  it('offers Humility’s mantra and pride’s once pride’s is heard, turned about (the owner’s); no other', async () => {
    const lum = t.mantras[7];
    const mul = [...lum].reverse().join('');
    const HUMILITY = 0x20;
    const run = async (script: (string | number)[]): Promise<{ lists: string[][]; g: U4Game; log: () => string }> => {
      const { g, p, view, log } = atShrine();
      [g.s.x, g.s.y] = data.exe.places[HUMILITY - 1];
      g.talkingTo = -1;
      await says(g, `The mantra for pride is '${mul.toUpperCase()}'.`);
      for (const m of t.mantras.slice(1, 7)) await says(g, `'${[...m].reverse().join('')}'`);
      const lists: string[][] = [];
      steps(g, p, script);
      const next = p.next!;
      p.next = () => {
        lists.push([...(g.menuShown?.labels ?? [])]);
        return next();
      };
      await shrine(g, view, HUMILITY);
      return { lists, g, log };
    };
    const cap = (w: string): string => w.charAt(0).toUpperCase() + w.slice(1);
    const right = await run(['Humility', '1', cap(lum), Pad.A, Pad.A]);
    expect(right.lists.find((l) => l.includes(cap(lum)))).toEqual(['Ahm', 'Mu', 'Summ', cap(mul), cap(lum)]);
    expect(right.g.s.karma[SPIRITUALITY]).toBe(53);
    const wrong = await run(['Humility', '1', cap(mul)]);
    expect(wrong.log()).toContain(as(t.lines.wrongMantra));
    expect(wrong.g.s.karma[SPIRITUALITY]).toBe(47);
    // The fact behind it: Magincia's ghost (record 5) says pride's mantra, Humility's turned about, and no record of any
    // place says another mantra turned about.
    const records = PLACE_FILES.flatMap((f) => readTalk(data.files.get(`${f}.TLK`)));
    const said = (r: (typeof records)[number]): string => (r ? [r.answer1, r.answer2, r.yes, r.no, r.job].join(' ') : '');
    expect(said(readTalk(data.files.get('MAGINCIA.TLK'))[4])).toMatch(new RegExp(`'${mul}'`, 'i'));
    expect(TURNED_MANTRA).toBe(7);
    for (const m of t.mantras.slice(0, 7)) {
      const turned = new RegExp(`(^|[^a-z])${[...m].reverse().join('')}([^a-z]|$)`, 'i');
      expect(records.filter((r) => turned.test(said(r)))).toEqual([]);
    }
  });

  it('elevates at 99 after three cycles: the virtue 0, the rune’s picture; Hawkwind and Lord British see it', async () => {
    const { g, p, view, log } = atShrine();
    fillVirtue(g, 0); // Modern's meter at 99
    g.s.size = 2;
    g.s.moves = 2000;
    g.s.lastMeditation = 0;
    expect(helpFor(g.s)).toBe(3); // none elevated: to the Seer
    const plots: number[] = [];
    const plot = g.draw.plot.bind(g.draw);
    g.draw.plot = (x, y) => {
      plots.push(g.draw.pen);
      plot(x, y);
    };
    steps(g, p, ['Honesty', '3', 'Ahm', 'Ahm', 'Ahm', Pad.A, Pad.A]);
    const xp = g.s.members.slice(0, 2).map((m) => m.xp);
    await shrine(g, view, HONESTY);
    expect(log()).toContain(`${as(t.lines.partial)} Honesty`);
    // Experience for the quest (questXp.ts, Modern): 0.12 of a level to each living member for a virtue elevated - 12
    // at 125 (the second level, 100 to the third), 24 at 240 (the third, 200 to the fourth).
    expect(xp).toEqual([125, 240]);
    expect(g.s.members.slice(0, 2).map((m) => m.xp)).toEqual([137, 264]);
    expect(log()).toContain(as(t.lines.vision));
    expect(log()).not.toContain(as(t.lines.pure));
    expect(g.s.karma[0]).toBe(0);
    expect(g.s.karma[SPIRITUALITY]).toBe(50); // no spirituality for it
    // RUNE_1's picture (I, Honesty's letter of INFINITY): its dots in its light grey.
    expect(plots.length).toBeGreaterThan(50);
    expect(new Set(plots)).toEqual(new Set([7]));
    // Lord British's help goes on to the stones (rule 4: an Eighth, but no stone); Hawkwind sees a partial Avatar.
    expect(helpFor(g.s)).toBe(4);
    const seer = atShop(data, 1, 'hawkwind');
    seer.g.s.members[0].status = 'G';
    elevate(seer.g, 0); // an Eighth on both tracks
    steps(seer.g, seer.p, ['Honesty', 'Take leave']);
    await talkTo(seer.g, seer.dir, fakeView());
    expect(said(seer.p)).toMatch(/Thou hast become a partial Avatar in that attribute\./);
    // Meditating there again: the vision and spirituality, the Eighth kept.
    const again = atShrine();
    again.g.s.karma[0] = 0;
    steps(again.g, again.p, ['Honesty', '3', 'Ahm', 'Ahm', 'Ahm', Pad.A, Pad.A]);
    await shrine(again.g, again.view, HONESTY);
    expect([again.g.s.karma[0], again.g.s.karma[SPIRITUALITY]]).toEqual([0, 59]);
    expect(again.log()).toContain(as(t.visions[0][2]));
  });

  it('enters a shrine from A’s Enter, and Spirituality’s by the full moons’ gate', async () => {
    const { g, p } = atShrine();
    g.inPlay = true;
    steps(g, p, [Pad.A, 'Enter', 'Honesty', '1', 'Ahm', Pad.A, Pad.A]);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(said(p)).toContain(`Enter ${t.lines.shrineOf} Honesty`);
    expect(said(p)).toContain(as(t.visions[0][0]));
    expect([g.s.location, g.s.x, g.s.y]).toEqual([0, ...data.exe.places[HONESTY - 1]]);
    // Both moons full (phase 4): the open gate (0x43, at Trammel's) is the Shrine of Spirituality's door (C_2A91).
    const gate = atShrine();
    const s = gate.g.s;
    [s.trammel, s.felucca] = [4, 4];
    const [gx, gy] = data.exe.moongates[4];
    [s.x, s.y] = [gx - 1, gy];
    gate.g.inPlay = true;
    gate.g.random = (_lo, hi) => (hi === 255 ? 0x11 : 1); // no creature, the wind still
    steps(gate.g, gate.p, [K.Space, K.Space, K.Right, 'Spirituality', '1', K.Escape]);
    await expect(new U4Play(gate.g).run()).rejects.toThrow(/ran out of keys/);
    expect(said(gate.p)).toContain(as(t.lines.enter));
    expect([s.location, s.x, s.y]).toEqual([0, gx, gy]);
  });

  it('keeps the rune’s picture till the key, the view’s idle redrawing nothing over it (review)', async () => {
    const { g, p, view } = atShrine();
    fillVirtue(g, 0); // Modern's meter at 99
    const events: string[] = [];
    const plot = g.draw.plot.bind(g.draw);
    g.draw.plot = (x, y) => {
      events.push('rune');
      plot(x, y);
    };
    // An idle as U4Play's: it would redraw SHRINE.CON over the view.
    view.idle = () => void events.push('redraw');
    const waitKey = p.waitKey.bind(p);
    p.waitKey = async (idle?: () => void) => {
      idle?.();
      const k = await waitKey();
      events.push('key');
      return k;
    };
    steps(g, p, ['Honesty', '3', 'Ahm', 'Ahm', 'Ahm', Pad.A, Pad.A]);
    await shrine(g, view, HONESTY);
    expect(g.s.karma[0]).toBe(0);
    // Nothing redrawn over the rune before its key (the walk out in Enhanced comes after it).
    expect(events.slice(events.indexOf('rune'), events.lastIndexOf('key'))).not.toContain('redraw');
  });

  /** Honesty elevated, with Valor before it; what the reveal did, in order, and the word's row as the glow was told. */
  async function revealed(tileSet: 'standard' | 'original', tiles: 'pc-ega' | 'modern-pc' = 'pc-ega') {
    const { g, p, view } = atShrine();
    Object.assign(g.options, { tileSet, tiles });
    fillVirtue(g, 0); // Modern's Honesty meter at 99
    elevate(g, 2); // Valor's Eighth, earned before
    const order: string[] = [];
    const glows: (RuneGlowEvent | null)[] = [];
    let word = '';
    p.fx.runeGlow = (e) => {
      glows.push(e);
      order.push(e ? 'glow' : 'unglow');
      if (e) word = p.rows[21].slice(4, 19).join('');
    };
    p.fx.viewVeil = (to, ms) => void order.push(`veil ${to} ${ms}`);
    view.draw = () => void order.push('draw');
    p.sleep = async (...ms: number[]) => void order.push(`sleep ${ms[0]}`);
    const waitKey = p.waitKey.bind(p);
    p.waitKey = async () => {
      order.push('key');
      return waitKey();
    };
    steps(g, p, ['Honesty', '3', 'Ahm', 'Ahm', 'Ahm', Pad.A, Pad.A]);
    await shrine(g, view, HONESTY);
    expect(g.s.karma[0]).toBe(0);
    return { order, glows, word, after: p.rows[21].slice(4, 19).join('') };
  }

  it('reveals the rune’s letter in Enhanced: the word under it, the glow told, played through before the key (no fades outside Remastered)', async () => {
    const { order, glows, word, after } = await revealed('standard');
    // Honesty's letter new and Valor's earned, each in its virtue's place, a space between; the rest blank.
    const letter = (v: number): string => data.exe.codex.infinity.charAt(v).toUpperCase();
    expect(word).toBe(`${letter(0)}   ${letter(2)}          `);
    // The rune glows (the Remastered look: a rune on black) and the new letter alone strobes.
    expect(glows[0]).toEqual({ rune: true, letters: [[32, 168, 8, 8]] });
    // The strobe played through before the key is read, the glow and the word put away after it.
    const at = order.indexOf('glow');
    expect(order.slice(at, at + 3)).toEqual(['glow', `sleep ${KEY_FLASH_MS}`, 'key']);
    expect(order.indexOf('unglow')).toBeGreaterThan(order.indexOf('key', at));
    expect(order.some((o) => o.startsWith('veil'))).toBe(false);
    expect(after).toBe(' '.repeat(15));
  });

  it('fades the view in Remastered: to black, the rune in, held, the letters in, the key, to black, the shrine back', async () => {
    const { order, glows, word, after } = await revealed('standard', 'modern-pc');
    const letter = (v: number): string => data.exe.codex.infinity.charAt(v).toUpperCase();
    expect(word).toBe(`${letter(0)}   ${letter(2)}          `);
    expect(glows[0]).toEqual({ rune: true, letters: [[32, 168, 8, 8]], reveal: { runeMs: 1000, holdMs: 3000, lettersMs: 1000 } });
    const at = order.indexOf('veil 1 1000');
    expect(order.slice(at)).toEqual([
      'veil 1 1000', // the shrine to black
      'sleep 1000',
      'glow', // the rune in (1 s), held (3 s), the letters in (1 s), the strobe (1 s)
      `sleep ${1000 + 3000 + 1000 + KEY_FLASH_MS}`,
      'key',
      'veil 1 1000', // to black again
      'sleep 1000',
      'unglow',
      'draw', // the shrine drawn again under the black, the Avatar seated
      'veil 0 1000', // and faded back in
      'sleep 1000',
      ...order.slice(at + 11), // the walk out
    ]);
    expect(order.slice(at + 11)).not.toContain('veil 1 1000');
    expect(after).toBe(' '.repeat(15));
  });

  it('lights the whole word at the eighth elevation', async () => {
    const { g, p, view } = atShrine();
    g.options.tileSet = 'standard';
    for (let v = 1; v < 8; v++) elevate(g, v); // seven Eighths before
    fillVirtue(g, 0); // Modern's Honesty meter at 99
    const glows: (RuneGlowEvent | null)[] = [];
    let word = '';
    p.fx.runeGlow = (e) => {
      glows.push(e);
      if (e) word = p.rows[21].slice(4, 19).join('');
    };
    steps(g, p, ['Honesty', '3', 'Ahm', 'Ahm', 'Ahm', Pad.A, Pad.A]);
    await shrine(g, view, HONESTY);
    expect(word.replace(/ /g, '')).toBe(data.exe.codex.infinity.toUpperCase());
    expect(glows[0]?.letters).toHaveLength(8);
  });

  it('glows no rune over the VGA look’s scene, the letters still', async () => {
    const { g, p } = atShrine();
    g.options.tileSet = 'standard';
    const glows: (RuneGlowEvent | null)[] = [];
    p.fx.runeGlow = (e) => void glows.push(e);
    g.options.tiles = 'pc-vga';
    const steps = { draw: () => {}, key: async () => {}, redraw: () => {}, scene: true }; // the Upgrade's scene in the view
    await revealRune(g, 0, steps);
    expect(glows).toEqual([{ rune: false, letters: [[32, 168, 8, 8]] }, null]);
  });

  it('shows Retro’s rune as 1985: no word, no glow', async () => {
    const { glows, word, order } = await revealed('original');
    expect(glows).toEqual([]);
    expect(word).toBe('');
    expect(order).not.toContain(`sleep ${KEY_FLASH_MS}`);
  });

  it('spends nothing where the party has heard no mantra to chant (review)', async () => {
    for (const rules of ['classic', 'modern'] as const) {
      const { g, p, view, log } = atShrine();
      g.options.rules = rules;
      g.words = new (g.words.constructor as new () => typeof g.words)(); // the virtues alone
      steps(g, p, ['Honesty', '1']);
      await shrine(g, view, HONESTY);
      expect(log()).toContain(as(t.lines.unable));
      expect(log()).not.toContain(as(t.lines.begin));
      expect([g.s.karma[SPIRITUALITY], g.s.lastMeditation]).toEqual([50, 0]);
    }
  });

  it('backs out on Escape in Keyboard input: nothing said at the virtue, nothing spent at a mantra (review)', async () => {
    const type = (b: ReturnType<typeof atShrine>, word: string): void =>
      void b.p.keys.push(...[...word].map((c) => c.charCodeAt(0)), K.Enter);
    const atVirtue = atShrine();
    atVirtue.g.options.input = 'letters';
    atVirtue.p.keys.push(K.Escape);
    await shrine(atVirtue.g, atVirtue.view, HONESTY);
    expect(atVirtue.log()).not.toContain(as(t.lines.howMany));
    expect(atVirtue.log()).not.toContain(as(t.lines.unable));
    for (const rules of ['classic', 'story'] as const) {
      const b = atShrine();
      b.g.options.input = 'letters';
      b.g.options.rules = rules;
      b.g.s.karma[SPIRITUALITY] = 0; // an Eighth, not to be lost unasked
      type(b, 'honesty');
      b.p.keys.push(0x31, K.Escape); // 1 cycle; Escape at the mantra
      await shrine(b.g, b.view, HONESTY);
      expect(b.log()).not.toContain(as(t.lines.wrongMantra));
      expect(b.g.s.karma[SPIRITUALITY]).toBe(0);
      expect(b.g.s.lastMeditation).toBe(rules === 'classic' ? 2 : 0);
    }
  });
});

/**
 * A play-test of 2026-12-09: after the meditation the shrine waited for A with nothing at the log's end, as though hung.
 * Each wait for a key there turns Ultima V's cursor in Enhanced (keyboardPad.ts promptKey), as at the command prompt.
 */
describe('the shrine’s waits for a key', () => {
  /** The cursor's glyphs printed at each wait for a key, two idles each. */
  async function cursorsAt(tileSet: 'standard' | 'original', cycles: number, karma = 50): Promise<number[]> {
    const { g, p, view } = atShrine();
    g.options.tileSet = tileSet;
    g.s.karma.fill(karma);
    steps(g, p, ['Honesty', String(cycles), ...Array<string>(cycles).fill('Ahm'), Pad.A, Pad.A]);
    let turned = 0;
    const print = g.text.printChar.bind(g.text);
    g.text.printChar = (c: number) => {
      if (c >= 5 && c <= 8) turned++;
      print(c);
    };
    const waited: number[] = [];
    const read = p.waitKey.bind(p);
    p.waitKey = (async (idle: () => void) => {
      const before = turned;
      idle();
      idle();
      waited.push(turned - before);
      return read();
    }) as FakePlatform['waitKey'];
    await shrine(g, view, HONESTY);
    return waited;
  }

  it('turns the cursor after the meditation and after the vision, in Enhanced', async () => {
    const waited = await cursorsAt('standard', 1);
    expect(waited.slice(-2)).toEqual([2, 2]);
  });

  it('turns it before the rune is shown and while it stands, an Eighth’s elevation', async () => {
    const waited = await cursorsAt('standard', 3, 99);
    expect(waited.slice(-2)).toEqual([2, 2]);
  });

  it('turns none in Retro, as 1985', async () => {
    const waited = await cursorsAt('original', 1);
    expect(waited.slice(-2)).toEqual([0, 0]);
  });
});

/**
 * The owner's, 2026-12-09: the shrine's vision shown in the play area as a townsman's words are (the Dialog setting's
 * Play: speech.ts), its box in the frame's trim, read with A at its arrow; the line before it, and the rest, the log's.
 */
describe('the shrine’s vision in the dialog box', () => {
  /** A meditation of one cycle in play, the Dialog setting `dialog`: the box's text at each wait for a key, and the log. */
  async function meditated(dialog: 'play' | 'log'): Promise<{ boxes: string[]; waits: number; log: string; g: U4Game }> {
    const { g, p, view, log } = atShrine();
    g.inPlay = true;
    g.options.dialog = dialog;
    steps(g, p, ['Honesty', '1', 'Ahm', ...(dialog === 'play' ? [Pad.A] : [Pad.A, Pad.A])]);
    const boxes: string[] = [];
    let waits = 0;
    const read = p.waitKey.bind(p);
    p.waitKey = async () => {
      const b = speech.boxShown(g);
      if (b && speech.waitsForKey(g)) {
        const was = g.text.current;
        g.text.select(2); // the screen's cells, not the window written off it
        boxes.push(Array.from({ length: b.height }, (_, r) => g.text.screenText(b.top + r, b.left, b.left + b.width - 1).trim()).join(' '));
        g.text.select(was);
      }
      if (!g.menuShown) waits++;
      return read();
    };
    await shrine(g, view, HONESTY);
    return { boxes, waits, log: log(), g };
  }

  it('shows the vision in the box, not the log, one A reading it after the pure thoughts', async () => {
    const { boxes, waits, log, g } = await meditated('play');
    expect(log).toContain(as(t.lines.pure));
    const w = g.text.windows[2]; // the log's window, as the screen shows it
    const onLog = Array.from({ length: w.bottom - w.top + 1 }, (_, r) => g.text.screenText(w.top + r, w.left, w.right)).join(' ');
    expect(as(onLog)).toContain(as(t.lines.pure).slice(-12));
    expect(as(onLog)).not.toContain(as(t.visions[0][0]).slice(0, 12));
    expect(boxes).toHaveLength(1);
    expect(boxes[0].replace(/\s+/g, ' ')).toBe(as(t.visions[0][0]));
    expect(waits).toBe(1);
    expect(speech.boxShown(g)).toBeNull(); // put away after
    expect(g.text.stageWindow).toBe(-1);
  });

  it('keeps the vision in the log with the Dialog setting’s Log, as ever', async () => {
    const { boxes, log } = await meditated('log');
    expect(boxes).toEqual([]);
    expect(log).toContain(as(t.visions[0][0]));
  });
});

/**
 * The owner's, 2026-12-09: Ultima V's walk (CAST2_0e76_Shrine) in Enhanced - the shrine shown empty, the Avatar coming
 * in at its foot and up to the seat before the altar, and after the meditation back down and out; Retro 1985's, the
 * Avatar seated from the first.
 */
describe('the walk to the altar and back', () => {
  /** Where SHRINE.CON's Avatar (TIL_1F) is in each view shown: its row, or -1 for none; null for the map. */
  const rows = (shown: (Uint8Array | null)[]): (number | null)[] =>
    shown.map((v) => {
      if (!v) return null;
      const i = v.indexOf(0x1f);
      expect(i < 0 || i % 11 === 5).toBe(true);
      return i < 0 ? -1 : Math.floor(i / 11);
    });

  it('walks in from the foot to the seat, and back out after, in Enhanced', async () => {
    const { g, p, shown, view, log } = atShrine();
    g.options.tileSet = 'standard';
    steps(g, p, ['Honesty', '1', 'Ahm', Pad.A, Pad.A]);
    await shrine(g, view, HONESTY);
    const r = rows(shown);
    const seated = r.indexOf(6);
    expect(r.slice(0, seated + 1)).toEqual([-1, 10, 9, 8, 7, 6]);
    expect(r.slice(seated)).toEqual([6, 7, 8, 9, 10, -1, null]);
    expect(log()).toContain(as(t.lines.pure));
    // Every other square of the shrine as SHRINE.CON has it, the Avatar's seat its floor.
    for (const v of shown) if (v) v.forEach((tile, i) => tile !== 0x1f && expect(tile).toBe(i === 6 * 11 + 5 ? 0x04 : SHRINE[i]));
  });

  it('walks out after one backs out of the virtue too', async () => {
    const { g, p, shown, view } = atShrine();
    g.options.tileSet = 'standard';
    steps(g, p, [Pad.B]);
    await shrine(g, view, HONESTY);
    expect(rows(shown)).toEqual([-1, 10, 9, 8, 7, 6, 7, 8, 9, 10, -1, null]);
  });

  it('seats the Avatar from the first in Retro, as 1985', async () => {
    const { g, p, shown, view } = atShrine();
    g.options.tileSet = 'original';
    steps(g, p, [Pad.B]);
    await shrine(g, view, HONESTY);
    expect(shown).toEqual([SHRINE, null]);
  });
});

/**
 * The owner's, 2026-12-09: the shrine's lists opened where the answer is likely - its own virtue, its own mantra where
 * heard (else the first) - and greyed (still to be chosen) where meditating there now gives nothing more: a cycle count
 * whose vision is seen, the virtue once its three visions are seen and its mantra heard. White again while a benefit
 * remains: the Eighth ready (99, three cycles), Classic's Spirituality still rising (3 a cycle), Story's and Modern's
 * debt in the virtue to atone (3 a cycle).
 */
describe('the shrine’s lists: where they open, and what is greyed', () => {
  const COMPASSION = 0x1a;
  /** Each list shown in a meditation at virtue `v`'s shrine: where its bar opened, and its grey lines' labels. */
  async function lists(
    set: (g: U4Game) => void,
    script: (string | number)[],
    loc = COMPASSION,
  ): Promise<Record<string, { at: string; dim: string[] }>> {
    const { g, p, view } = atShrine();
    set(g);
    steps(g, p, script);
    const next = p.next!;
    const out: Record<string, { at: string; dim: string[] }> = {};
    p.next = () => {
      const m = g.menuShown;
      if (m && !(m.title in out)) out[m.title] = { at: m.labels[m.at], dim: m.labels.filter((_, i) => m.dim[i]) };
      return next();
    };
    await shrine(g, view, loc);
    return out;
  }
  const modern = (g: U4Game): void => {
    g.options.rules = 'modern';
    syncEighths(g);
  };
  const seen = (g: U4Game, v: number, ...cycles: number[]): void => void g.journal.visions.push(...cycles.map((c) => v * 3 + c - 1));

  it('opens on the shrine’s own virtue and, heard, its own mantra', async () => {
    const out = await lists(() => {}, ['Compassion', '1', 'Mu', Pad.A, Pad.A]);
    expect(out.Virtue.at).toBe('Compassion');
    expect(out.Mantra.at).toBe('Mu');
  });

  it('opens on the first mantra where the shrine’s is not heard', async () => {
    const out = await lists(
      (g) => {
        g.words = new (g.words.constructor as new () => typeof g.words)();
        for (const m of ['summ', 'ahm']) g.words.add(m);
      },
      ['Compassion', '1', Pad.B],
    );
    expect(out.Mantra.at).toBe('Ahm');
  });

  it('greys a cycle count whose vision is seen, the virtue still white while one is not (Modern, nothing owed)', async () => {
    const out = await lists(
      (g) => {
        modern(g);
        seen(g, 1, 1);
      },
      ['Compassion', Pad.B],
    );
    expect(out[Object.keys(out)[1]]).toMatchObject({ dim: ['1'] });
    expect(out.Virtue.dim).toEqual([]);
  });

  it('greys the virtue once all three visions are seen and its mantra heard, nothing more to gain (Modern)', async () => {
    const out = await lists(
      (g) => {
        modern(g);
        seen(g, 1, 1, 2, 3);
      },
      [Pad.B],
    );
    expect(out.Virtue.dim).toEqual(['Compassion']);
    expect(out.Virtue.at).toBe('Compassion'); // greyed, still the bar's, still to be chosen
  });

  it('keeps it white with the mantra unheard', async () => {
    const out = await lists(
      (g) => {
        modern(g);
        seen(g, 1, 1, 2, 3);
        g.words = new (g.words.constructor as new () => typeof g.words)();
      },
      [Pad.B],
    );
    expect(out.Virtue.dim).toEqual([]);
  });

  it('turns it white again, and three cycles, where the Eighth is ready (99; Classic, Spirituality full)', async () => {
    const out = await lists(
      (g) => {
        g.options.rules = 'classic';
        seen(g, 1, 1, 2, 3);
        g.s.karma[1] = 99;
        g.s.karma[6] = 99;
      },
      ['Compassion', Pad.B],
    );
    expect(out.Virtue.dim).toEqual([]);
    expect(out[Object.keys(out)[1]].dim).toEqual(['1', '2']);
  });

  it('keeps it white where the virtue owes a debt to atone (Modern)', async () => {
    const out = await lists(
      (g) => {
        modern(g);
        seen(g, 1, 1, 2, 3);
        g.karma.debt[1] = { 'w:test': 5 };
      },
      [Pad.B],
    );
    expect(out.Virtue.dim).toEqual([]);
  });

  it('keeps it white in Classic while Spirituality still rises, grey once it is 99', async () => {
    const classic = (g: U4Game): void => void (g.options.rules = 'classic');
    const rising = await lists((g) => (classic(g), seen(g, 1, 1, 2, 3)), [Pad.B]);
    expect(rising.Virtue.dim).toEqual([]);
    const full = await lists(
      (g) => {
        classic(g);
        seen(g, 1, 1, 2, 3);
        g.s.karma[6] = 99;
      },
      [Pad.B],
    );
    expect(full.Virtue.dim).toEqual(['Compassion']);
  });
});
