import { describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { readPicture } from '../../src/u4/data/pictures.ts';
import type { Indexed } from '../../src/u4/data/shapes.ts';
import { readTitleExe, str } from '../../src/u4/data/titleExe.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { consultGypsy, threadBeads, U4_CHOICE } from '../../src/u4/game/gypsyCards.ts';
import { readingFor, rounds } from '../../src/u4/game/newGame.ts';
import { picture } from '../../src/data/images.ts';
import { splitQuestion } from '../../src/game/intro.ts';
import { GREY, setChoice, WHITE, type Run } from '../../src/ui/storyText.ts';
import { farewell } from '../../src/u4/game/storyPages.ts';
import { StoryScreen } from '../../src/u4/game/storyScreen.ts';
import { CARD_RECTS, greyOf, pagePicture, storyArt } from '../../src/u4/ui/storyPicture.ts';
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
  it('ask all eight once, then two of the first four winners twice, then the last two', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const gen = rounds(t, seeded(seed));
      const asked: [number, number, number][] = [];
      let r = gen.next(0);
      while (!r.done) {
        const [a, b] = r.value;
        const won = (a + b + seed) & 1 ? a : b;
        asked.push([a, b, won]);
        r = gen.next(won);
      }
      expect(asked).toHaveLength(7);
      expect(asked.every(([a, b]) => a < b)).toBe(true);
      const virtues = (qs: [number, number, number][]): number[] => qs.flatMap(([a, b]) => [a, b]).sort();
      const winners = (qs: [number, number, number][]): number[] => qs.map(([, , w]) => w).sort();
      expect(virtues(asked.slice(0, 4))).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
      expect(virtues(asked.slice(4, 6))).toEqual(winners(asked.slice(0, 4)));
      expect(virtues(asked.slice(6))).toEqual(winners(asked.slice(4, 6)));
      expect(r.value.virtue).toBe(asked[6][2]);
      expect(r.value.asked.map((q) => [q.a, q.b, q.won])).toEqual(asked);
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
  // The picture (320 by 152) on show at each wait, as drawn.
  const pics: (Indexed | null)[] = [];
  let shown: Indexed | null = null;
  p.fx.image = (res, i) => {
    const v = picture(res, i);
    if (v?.width !== 320 || v.height !== 152) return;
    const pixels = new Uint8Array(320 * 152);
    for (let y = 0; y < 152; y++)
      for (let x = 0; x < 320; x++) pixels[y * 320 + x] = (v.pixels[y * v.stride + (x >> 1)] >> (x & 1 ? 0 : 4)) & 15;
    shown = { width: 320, height: 152, pixels, palette: abacus.palette };
  };
  const choices: { lit: number; layout: unknown }[] = [];
  const fires: (number[] | null)[] = [];
  let n = 0;
  const key = (): number => {
    if (n >= keys.length) throw new Error('spent');
    return keys[n++];
  };
  p.next = () => {
    rows.push(p.rows[19].join('').trimEnd());
    pics.push(shown);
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
  return { g, p, rows, pics, choices, fires, run: () => consultGypsy(g, t, new StoryScreen(g)) };
}

describe('the gypsy’s cards in Retro (C_2C12), by controller alone', () => {
  it('answers A with Pad.A and B with Pad.B, after each question’s cards are laid', async () => {
    const answers = [Pad.A, Pad.B, Pad.A, Pad.A, Pad.B, Pad.B, Pad.A];
    const s = consult(answers.flatMap((a) => [Pad.A, a]));
    const { reading } = await s.run();
    reading.asked.forEach((q, i) => expect(q.won).toBe(answers[i] === Pad.A ? q.a : q.b));
    // The first, the fourth and the seventh question's page: STR(0x35), STR(0x36), STR(0x37) on its first row.
    expect([s.rows[0], s.rows[6], s.rows[12]]).toEqual([0x35, 0x36, 0x37].map((i) => str(t, i).trimEnd()));
    const [a, b] = [reading.asked[0].a, reading.asked[0].b];
    expect(s.rows[1]).toBe(str(t, t.dilemmaAt[a] + b).split('\n')[0]);
    expect(reading.virtue).toBe(reading.asked[6].won);
    // Each question's page shows its two cards: the lower virtue's at the left, the other's at the right (C_2B6D).
    reading.asked.forEach((q, i) => {
      const pic = s.pics[i * 2]!;
      for (const [v, side] of [
        [q.a, 0],
        [q.b, 1],
      ]) {
        const file = readPicture(files, t.cardFiles[v >> 1].replace('.EGA', ''), 'ega');
        const [fx, px] = [v & 1 ? 216 : 8, side ? 216 : 8];
        let same = true;
        for (let y = 12; y < 136 && same; y++)
          for (let x = 0; x < 96; x++) if (pic.pixels[y * 320 + px + x] !== file.pixels[y * 320 + fx + x]) same = false;
        expect(same, `question ${i}, virtue ${v}`).toBe(true);
      }
    });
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

  it('lights a card with the d-pad, the other in greys, and A takes it; B at a lit card nothing (the owner’s, 2026-12-15)', async () => {
    const s = consult([
      ...[Pad.A, K.Right, Pad.A], // the right card lit, taken
      ...[Pad.A, K.Right, K.Left, Pad.A], // lit again, the left taken
      ...[Pad.A, K.Left, Pad.B, K.Right, Pad.A], // B at the lit left card nothing; the right taken
      ...Array<number[]>(4).fill([Pad.A, Pad.B]).flat(), // none lit: B the right card, as 1985's
    ]);
    const { reading } = await s.run();
    expect(reading.asked.map((q) => (q.won === q.a ? 'a' : 'b'))).toEqual(['b', 'a', 'b', 'b', 'b', 'b', 'b']);
    // Card `side` of the first question in its own colours on `pic`, as its file has it.
    const q = reading.asked[0];
    const inColour = (pic: Indexed, side: 0 | 1): boolean => {
      const v = side ? q.b : q.a;
      const file = readPicture(files, t.cardFiles[v >> 1].replace('.EGA', ''), 'ega');
      const [fx, [px, py, w, h]] = [v & 1 ? 216 : 8, CARD_RECTS[side]];
      for (let y = py; y < py + h; y++)
        for (let x = 0; x < w; x++) if (pic.pixels[y * 320 + px + x] !== file.pixels[y * 320 + fx + x]) return false;
      return true;
    };
    // The question asked: both cards in colour; the right lit: the left in greys.
    expect([inColour(s.pics[1]!, 0), inColour(s.pics[1]!, 1)]).toEqual([true, true]);
    expect([inColour(s.pics[2]!, 0), inColour(s.pics[2]!, 1)]).toEqual([false, true]);
    // The question's words kept under the cards as they are lit.
    expect(s.rows[2]).toBe(s.rows[1]);
  });

  it('lights a card with the arrows in letters input too', async () => {
    const s = consult([...[0x20, K.Right, K.Enter], ...Array<number[]>(6).fill([0x20, 0x61]).flat()], { input: 'letters' });
    const { reading } = await s.run();
    expect(reading.asked.map((q) => (q.won === q.a ? 'a' : 'b'))).toEqual(['b', 'a', 'a', 'a', 'a', 'a', 'a']);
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

describe('the gypsy’s cards in Retro, the keyboard read as a controller (the owner’s, 2026-11-20)', () => {
  it('Z or Enter answers A and X answers B; the letters A and B the page names answer as typed', async () => {
    // The first question X (B), the second Enter (A), the third A typed (the page's own letter, kept as Ultima V's
    // yes-or-no keeps Y and N), the fourth B typed, the rest Z (A); W, a d-pad's up, does nothing before the first.
    const s = consult([Pad.A, 0x77, 0x78, Pad.A, K.Enter, Pad.A, 0x61, Pad.A, 0x62, ...Array<number[]>(3).fill([Pad.A, 0x7a]).flat()]);
    const { reading } = await s.run();
    expect(reading.asked.map((q) => (q.won === q.a ? 'a' : 'b'))).toEqual(['b', 'a', 'a', 'b', 'a', 'a', 'a']);
  });
});

describe('the card question’s layout (U4_CHOICE: the owner’s, 2026-11-27, larger)', () => {
  it('sets every dilemma in the band under the cards: the answers each half of it, the question above as tall as it needs', () => {
    // A stand-in for the lettering: about as wide a letter as the game's at each size.
    const measure = (text: string, size: number): number => text.length * size * 1.05;
    expect(U4_CHOICE.columns[0][1]).toBeGreaterThan(150);
    expect(U4_CHOICE.columns[1][0]).toBeLessThan(170);
    let sets = 0;
    for (let a = 0; a < 8; a++)
      for (let b = a + 1; b < 8; b++) {
        const split = splitQuestion(str(t, t.dilemmaAt[a] + b).replace(/\n/g, ' '));
        if (!split) continue;
        const runs = setChoice(split.question, split.a, split.b, -1, measure, U4_CHOICE);
        const words = runs.filter((r) => !r.panel);
        const panel = runs.find((r) => r.panel)!.panel!;
        const question = words.filter((r) => r.colour === WHITE);
        const answers = words.filter((r) => r.colour === GREY);
        const right = (r: Run): number => r.x + measure(r.text, r.size);
        for (const r of words) {
          expect(r.y - r.size).toBeGreaterThanOrEqual(152 * 4);
          expect(r.y).toBeLessThanOrEqual(199 * 4);
          expect(r.x).toBeGreaterThanOrEqual(0);
          expect(right(r)).toBeLessThanOrEqual(320 * 4);
        }
        // The answers below the question's panel, each in its half.
        for (const r of answers) {
          expect(r.y - r.size, `${a}-${b}`).toBeGreaterThan(panel[3]);
          const half = r.x + measure(r.text, r.size) / 2 < 160 * 4 ? 0 : 1;
          expect(r.x).toBeGreaterThanOrEqual(U4_CHOICE.columns[half][0] * 4);
          expect(right(r)).toBeLessThanOrEqual(U4_CHOICE.columns[half][1] * 4);
        }
        expect(question.length).toBeGreaterThan(0);
        // Larger than the old layout's: no dilemma below 20.
        expect(words[0].size, `${a}-${b}`).toBeGreaterThanOrEqual(20);
        sets++;
      }
    expect(sets).toBe(28);
  });
});

describe('the gypsy’s cards in Enhanced, by controller alone', () => {
  it('the d-pad lights a card, and A takes it - no fire on it (the owner’s, 2026-11-27)', async () => {
    const s = consult([Pad.A, 0, K.Right, 0, Pad.A, ...Array<number[]>(6).fill([Pad.A, K.Left, Pad.A]).flat()], { enhanced: true });
    const { reading } = await s.run();
    expect(reading.asked[0].won).toBe(reading.asked[0].b);
    expect(reading.asked.slice(1).every((q) => q.won === q.a)).toBe(true);
    expect(s.choices[0]).toEqual({ lit: -1, layout: U4_CHOICE });
    expect(s.choices[1].lit).toBe(-1); // the question set, none lit (the cards in greys)
    expect(s.choices[2].lit).toBe(1);
    expect(s.fires.every((f) => f === null)).toBe(true);
    expect(s.rows.every((r) => r === '')).toBe(true); // nothing printed: the look set it all
  });

  it('shows both cards in greys while none is lit; the one lit in colour (the owner’s, 2026-11-27)', async () => {
    const s = consult([Pad.A, 0, K.Right, 0, K.Left, 0, Pad.A, ...Array<number[]>(6).fill([Pad.A, K.Left, Pad.A]).flat()], {
      enhanced: true,
    });
    // The picture as the PC's pass draws it (no mask: not the toned pass over it), at each choice the band shows.
    let shown: Indexed | null = null;
    s.p.fx.image = (res, i) => {
      const v = picture(res, i);
      if (v?.width !== 320 || v.height !== 152 || v.mask) return;
      const pixels = new Uint8Array(320 * 152);
      for (let y = 0; y < 152; y++)
        for (let x = 0; x < 320; x++) pixels[y * 320 + x] = (v.pixels[y * v.stride + (x >> 1)] >> (x & 1 ? 0 : 4)) & 15;
      shown = { width: 320, height: 152, pixels, palette: abacus.palette };
    };
    const seen: { lit: number; pic: Indexed }[] = [];
    const choice = s.p.fx.choice!.bind(s.p.fx);
    s.p.fx.choice = (q, a, b, lit, layout) => (seen.push({ lit, pic: shown! }), choice(q, a, b, lit, layout));
    const { reading } = await s.run();
    const q = reading.asked[0];
    /** Card `side`'s rect on `pic` against its virtue's card: 'colour', 'grey' (each pixel its colour's grey, or the table's margin), or 'other'. */
    const how = (pic: Indexed, side: 0 | 1): string => {
      const v = side ? q.b : q.a;
      const file = readPicture(files, t.cardFiles[v >> 1].replace('.EGA', ''), 'ega');
      const [fx, [px, py, w, h]] = [v & 1 ? 216 : 8, CARD_RECTS[side]];
      let [colour, grey, changed] = [true, true, 0];
      for (let y = py; y < py + h; y++)
        for (let x = 0; x < w; x++) {
          const [got, want] = [pic.pixels[y * 320 + px + x], file.pixels[y * 320 + fx + x]];
          if (got !== want) colour = false;
          if (got !== want && got !== greyOf(want)) grey = false;
          if (got !== want) changed++;
        }
      return colour ? 'colour' : grey && changed > 1000 ? 'grey' : 'other';
    };
    // The first question: none lit as the question is set (after the look is asked whether it sets one), then the
    // right, then the left.
    const first = seen.slice(1, 4);
    expect(first.map((c) => c.lit)).toEqual([-1, 1, 0]);
    expect([how(first[0].pic, 0), how(first[0].pic, 1)]).toEqual(['grey', 'grey']);
    expect([how(first[1].pic, 0), how(first[1].pic, 1)]).toEqual(['grey', 'colour']);
    expect([how(first[2].pic, 0), how(first[2].pic, 1)]).toEqual(['colour', 'grey']);
  });

  it('lays each pair in greys already on the page that tells of them, before the question (the exploratory pass, 2026-11-27)', async () => {
    const s = consult([Pad.A, 0, K.Right, 0, Pad.A, ...Array<number[]>(6).fill([Pad.A, K.Left, Pad.A]).flat()], { enhanced: true });
    let shown: Indexed | null = null;
    s.p.fx.image = (res, i) => {
      const v = picture(res, i);
      if (v?.width !== 320 || v.height !== 152 || v.mask) return;
      const pixels = new Uint8Array(320 * 152);
      for (let y = 0; y < 152; y++)
        for (let x = 0; x < 320; x++) pixels[y * 320 + x] = (v.pixels[y * v.stride + (x >> 1)] >> (x & 1 ? 0 : 4)) & 15;
      shown = { width: 320, height: 152, pixels, palette: abacus.palette };
    };
    // The picture on show as the page telling of the cards waits for its key (the first wait: the cards' choice polls).
    const told: Indexed[] = [];
    const next = s.p.next!;
    s.p.next = () => (told.push(shown!), next());
    const { reading } = await s.run();
    const q = reading.asked[0];
    const greyAt = (pic: Indexed, side: 0 | 1): boolean => {
      const v = side ? q.b : q.a;
      const file = readPicture(files, t.cardFiles[v >> 1].replace('.EGA', ''), 'ega');
      const [fx, [px, py, w, h]] = [v & 1 ? 216 : 8, CARD_RECTS[side]];
      let changed = 0;
      for (let y = py; y < py + h; y++)
        for (let x = 0; x < w; x++) if (pic.pixels[y * 320 + px + x] !== file.pixels[y * 320 + fx + x]) changed++;
      return changed > 1000;
    };
    expect(told.length).toBeGreaterThan(0);
    expect([greyAt(told[0], 0), greyAt(told[0], 1)]).toEqual([true, true]);
  });

  it('greys a colour by its brightness: black, dark grey, light grey or white', () => {
    expect([0, 1, 4, 2, 6, 9, 8, 7, 12, 10, 11, 14, 15].map((c) => greyOf(c))).toEqual([0, 0, 8, 8, 8, 8, 8, 7, 7, 7, 7, 15, 15]);
  });

  it('lights no card first (no answer chosen for the player), the answers as they are lit or not; A with none lit a hint', async () => {
    const s = consult([Pad.A, 0, Pad.A, 0, K.Left, 0, Pad.A, ...Array<number[]>(6).fill([Pad.A, K.Left, Pad.A]).flat()], {
      enhanced: true,
    });
    const said: { q: string; a: string; b: string; lit: number }[] = [];
    const choice = s.p.fx.choice!.bind(s.p.fx);
    s.p.fx.choice = (q, a, b, lit, layout) => (said.push({ q, a, b, lit }), choice(q, a, b, lit, layout));
    const { reading } = await s.run();
    expect(reading.asked[0].won).toBe(reading.asked[0].a);
    const first = said[0]; // (it asks too whether the look sets the choice at all)
    expect(first.lit).toBe(-1);
    // No arrows (the owner's, 2026-11-27): the answers' words the same lit or not, so they don't move as a card is.
    expect([first.a.includes('<'), first.b.includes('>')]).toEqual([false, false]);
    const hint = said.find((c) => /left or right/i.test(c.q));
    expect(hint?.lit).toBe(-1);
    const lit = said.find((c) => c.lit === 0)!;
    expect([lit.a, lit.b]).toEqual([first.a, first.b]);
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

/**
 * A press carried from the story's pages into the cards (the tester's report: A pressed through the story answered the
 * first dilemma): a press made as the dilemma appears, within CARD_SETTLE_MS, is let go - the page's A must be a fresh
 * one. `timed`: each key with the time it was pressed, the clock standing at it as it is read.
 */
function timed(s: ReturnType<typeof consult>, presses: [number, number][]): void {
  let clock = 0;
  let pressed = 0;
  let n = 0;
  s.p.now = () => clock;
  Object.assign(s.p, { pressedAt: () => pressed }); // (Platform.pressedAt: the fake has none of its own)
  const next = (): number => {
    if (n >= presses.length) throw new Error('spent');
    const [key, at] = presses[n++];
    [clock, pressed] = [Math.max(clock, at), at];
    return key;
  };
  s.p.next = next;
  s.p.pollKey = next;
}

describe('the first card takes a fresh press', () => {
  it('lets go an A pressed as the dilemma appears (Retro), and answers the press after', async () => {
    const s = consult([]);
    // The cards' page read at 0; an A 100 ms after its dilemma appears; B a second on; then the rest, A, slowly.
    const rest = Array.from({ length: 12 }, (_, i): [number, number] => [Pad.A, 2000 + i * 1000]);
    timed(s, [[Pad.A, 0], [Pad.A, 100], [Pad.B, 1000], ...rest]); // prettier-ignore
    const { reading } = await s.run();
    expect(reading.asked[0].won).toBe(reading.asked[0].b);
  });

  it('lets go a letter A typed as the cards appear (Enhanced), and takes the press after', async () => {
    const s = consult([], { enhanced: true, input: 'letters' });
    const rest = Array.from({ length: 12 }, (_, i): [number, number] => [0x41, 2000 + i * 1000]);
    timed(s, [[Pad.A, 0], [0x41, 100], [0x42, 1000], ...rest]); // prettier-ignore
    const { reading } = await s.run();
    expect(reading.asked[0].won).toBe(reading.asked[0].b);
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
    expect(rows).toEqual([0x42, 0x43].map((i) => str(t, i).split('\n')[0]));
  });

  it('goes back to its first page with Left, and on again', async () => {
    const p = new FakePlatform();
    const g = new U4Game(loadU4Data(files), p);
    g.options.input = 'controller';
    g.options.tileSet = 'original';
    const rows: string[] = [];
    const keys = [Pad.A, K.Left, Pad.A, Pad.A];
    p.next = () => {
      rows.push(p.rows[19].join('').trimEnd());
      return keys.shift();
    };
    await farewell(t, new StoryScreen(g), pagePicture(storyArt(files), 23));
    const [first, second] = [0x42, 0x43].map((i) => str(t, i).split('\n')[0]);
    expect(rows).toEqual([first, second, first, second]);
  });
});
