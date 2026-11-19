import { describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { readPicture } from '../../src/u4/data/pictures.ts';
import type { Indexed } from '../../src/u4/data/shapes.ts';
import { readTitleExe, str } from '../../src/u4/data/titleExe.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { consultGypsy, threadBeads, U4_CHOICE } from '../../src/u4/game/gypsyCards.ts';
import { gypsy, readingFor, rounds } from '../../src/u4/game/newGame.ts';
import { farewell } from '../../src/u4/game/storyPages.ts';
import { StoryScreen } from '../../src/u4/game/storyScreen.ts';
import { CARD_RECTS, pagePicture, storyArt } from '../../src/u4/ui/storyPicture.ts';
import { MockRandom } from '../mockRandom.ts';
import { FakePlatform } from '../helpers.ts';
import { u4Files } from './helpers.ts';

const files = u4Files();
const t = readTitleExe(files.get('TITLE.EXE'));
const abacus = readPicture(files, 'ABACUS', 'ega');

/** A seeded chance, 0 to n - 1. */
function seeded(seed: number): (n: number) => number {
  let s = seed;
  return (n) => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return (s >>> 16) % n;
  };
}

describe('the rounds asked one by one (C_2C12)', () => {
  it('end as gypsy() does, every question kept', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const pick = (a: number, b: number): number => ((a + b + seed) & 1 ? a : b);
      const gen = rounds(t, seeded(seed));
      let r = gen.next(0);
      while (!r.done) r = gen.next(pick(...r.value));
      const whole = gypsy(t, pick, seeded(seed));
      expect(r.value).toEqual(whole);
      expect(whole.asked).toHaveLength(7);
      expect(whole.asked.at(-1)!.won).toBe(whole.virtue);
    }
  });
});

/** Whether `pic`'s 8 by 12 at (x, y) is ABACUS's bead at its row 187 (white from x 8, black from x 24). */
function bead(pic: Indexed, x: number, y: number, white: boolean): boolean {
  for (let dy = 0; dy < 12; dy++)
    for (let dx = 0; dx < 8; dx++)
      if (pic.pixels[(y + dy) * pic.width + x + dx] !== abacus.pixels[(187 + dy) * 320 + (white ? 8 : 24) + dx]) return false;
  return true;
}

/**
 * The reading on the cards, in Classic, by `keys`: each a key, 0 for none polled; what each wait found at row 19; the
 * choices and the stage's fires the look was asked for.
 */
function consult(keys: number[], look: { enhanced?: boolean; choice?: boolean; input?: 'controller' | 'letters' } = {}) {
  const p = new FakePlatform();
  const g = new U4Game(loadU4Data(files), p);
  g.rng = new MockRandom(9);
  g.options.rules = 'classic';
  g.options.input = look.input ?? 'controller';
  g.options.tileSet = look.enhanced ? 'standard' : 'original';
  const rows: string[] = [];
  const choices: { lit: number; layout: unknown }[] = [];
  const fires: (number[] | null)[] = [];
  let n = 0;
  const key = (): number => {
    if (n >= keys.length) throw new Error('spent');
    return keys[n++];
  };
  p.next = () => {
    rows.push(p.rows[19].join('').trimEnd());
    return key();
  };
  p.pollKey = key;
  if (look.enhanced) {
    p.fx.prose = () => true;
    p.fx.proseMore = () => false;
    p.fx.choice = (_q, _a, _b, lit, layout) => {
      choices.push({ lit, layout });
      return look.choice !== false;
    };
    p.fx.stage = (scene) => void fires.push(scene?.fire ? [...scene.fire] : null);
  }
  return { g, p, rows, choices, fires, run: () => consultGypsy(g, t, new StoryScreen(g)) };
}

describe('the gypsy’s cards in Retro (C_2C12), by controller alone', () => {
  it('answers A with Pad.A and B with Pad.B, after each question’s cards are laid', async () => {
    const answers = [Pad.A, Pad.B, Pad.A, Pad.A, Pad.B, Pad.B, Pad.A];
    const s = consult(answers.flatMap((a) => [Pad.A, a]));
    const { reading } = await s.run();
    reading.asked.forEach((q, i) => expect(q.won).toBe(answers[i] === Pad.A ? q.a : q.b));
    expect(s.rows[0]).toBe('The gypsy places the first two cards');
    expect(s.rows[6]).toBe('The gypsy places two more of the cards');
    expect(s.rows[12]).toBe('The gypsy places the last two cards');
    const [a, b] = [reading.asked[0].a, reading.asked[0].b];
    expect(s.rows[1]).toBe(str(t, t.dilemmaAt[a] + b).split('\n')[0]);
    expect(reading.virtue).toBe(reading.asked[6].won);
  });

  it('draws a white bead for the chosen and a black for the other, in the question’s row', async () => {
    const s = consult(Array<number>(14).fill(Pad.A));
    const { reading, pic } = await s.run();
    reading.asked.forEach((q, i) => {
      const lost = q.won === q.a ? q.b : q.a;
      expect(bead(pic, 128 + 8 * q.won, t.beadRows[i], true), `question ${i}`).toBe(true);
      expect(bead(pic, 128 + 8 * lost, t.beadRows[i], false), `question ${i}`).toBe(true);
    });
  });

  it('takes A and B typed', async () => {
    const answers = [0x42, 0x41, 0x62, 0x61, 0x42, 0x42, 0x41];
    const s = consult(
      answers.flatMap((a) => [0x20, a]),
      { input: 'letters' },
    );
    const { reading } = await s.run();
    reading.asked.forEach((q, i) => expect(q.won).toBe((answers[i] | 0x20) === 0x61 ? q.a : q.b));
  });
});

describe('the gypsy’s cards in Enhanced, by controller alone', () => {
  it('the d-pad lights a card, its fire on it, and A takes it', async () => {
    const s = consult([Pad.A, 0, K.Right, 0, Pad.A, ...Array<number[]>(6).fill([Pad.A, K.Left, Pad.A]).flat()], { enhanced: true });
    const { reading } = await s.run();
    expect(reading.asked[0].won).toBe(reading.asked[0].b);
    expect(reading.asked.slice(1).every((q) => q.won === q.a)).toBe(true);
    expect(s.choices[0]).toEqual({ lit: -1, layout: U4_CHOICE });
    expect(s.choices[1].lit).toBe(1);
    expect(s.fires).toContainEqual([...CARD_RECTS[1]]);
    expect(s.fires.at(-1)).toBeNull();
    expect(s.rows.every((r) => r === '')).toBe(true); // nothing printed: the look set it all
  });

  it('does nothing with B at a card', async () => {
    const s = consult([Pad.A, Pad.B, Pad.A, K.Left, Pad.A, ...Array<number[]>(6).fill([Pad.A, K.Right, Pad.A]).flat()], {
      enhanced: true,
    });
    const { reading } = await s.run();
    expect(reading.asked[0].won).toBe(reading.asked[0].a);
    expect(reading.asked.slice(1).every((q) => q.won === q.b)).toBe(true);
  });

  it('takes A or B typed at once with letters input', async () => {
    const s = consult([0x20, 0x62, ...Array<number[]>(6).fill([0x20, 0x41]).flat()], { enhanced: true, input: 'letters' });
    const { reading } = await s.run();
    expect(reading.asked[0].won).toBe(reading.asked[0].b);
    expect(reading.asked.slice(1).every((q) => q.won === q.a)).toBe(true);
  });

  it('answers with Retro’s keys where fx.choice sets nothing', async () => {
    const s = consult(Array<number[]>(7).fill([Pad.A, Pad.B]).flat(), { enhanced: true, choice: false });
    const { reading } = await s.run();
    expect(reading.asked.every((q) => q.won === q.b)).toBe(true);
  });
});

describe('a reading made without the cards (Choose thy virtue)', () => {
  it('threads the abacus with the beads its questions give', () => {
    const reading = readingFor(t, 2, seeded(4));
    const pic = threadBeads(abacus, t, reading);
    reading.asked.forEach((q, i) => {
      const lost = q.won === q.a ? q.b : q.a;
      expect(bead(pic, 128 + 8 * q.won, t.beadRows[i], true)).toBe(true);
      expect(bead(pic, 128 + 8 * lost, t.beadRows[i], false)).toBe(true);
    });
  });
});

describe('the farewell (C_271D: STR(0x42), STR(0x43))', () => {
  it('reads its two pages over the abacus, a key each', async () => {
    const p = new FakePlatform();
    const g = new U4Game(loadU4Data(files), p);
    g.options.input = 'controller';
    g.options.tileSet = 'original';
    const rows: string[] = [];
    const keys = [Pad.A, Pad.B];
    p.next = () => {
      rows.push(p.rows[19].join('').trimEnd());
      return keys.shift();
    };
    await farewell(t, new StoryScreen(g), pagePicture(storyArt(files), 23));
    expect(rows).toEqual(['With the final choice, the incense', 'There is a moment of intense, wrenching']);
  });
});
