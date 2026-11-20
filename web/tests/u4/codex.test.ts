import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { localSave } from '../../src/game/storage.ts';
import { K, Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { enter } from '../../src/u4/game/town.ts';
import { ABYSS_MOUTH, useItem, type UseView } from '../../src/u4/game/use.ts';
import { inChamber } from '../../src/u4/game/codex.ts';
import { readPicture } from '../../src/u4/data/pictures.ts';
import { keys } from '../helpers.ts';
import { data, memoryStore, party } from './magicHelpers.ts';
import { script } from './menuScript.ts';

/**
 * The Chamber of the Codex (plan 9d): C_31F4's door - the key, the Word of Passage (C_310F), the party of eight,
 * Avatarhood - and C_2F9D's way out (U4_END.C).
 */

beforeEach(memoryStore);
afterEach(() => useStore());

const ranOut = (play: Promise<unknown>) => expect(play).rejects.toThrow(/ran out of keys/);
const VIRTUES = data.exe.names.slice(151, 159);
const COLOURS = data.exe.items.stoneColours;
const end = data.exe.end;
const c = end.codex;
/** U4.H's ST_ bits: the bell, book and candle held and used; the key's three parts. */
const SIX = [2, 3, 4, 10, 11, 12].reduce((a, b) => a | (1 << b), 0);
const KEY = [5, 6, 7];
const WHOLE_KEY = KEY.reduce((a, b) => a | (1 << b), 0);
/** The right answers to the eighth altar. */
const ALTAR = [VIRTUES[7], COLOURS[7]];
const WORD = ['ver', 'amo', 'cor'];

/** Whether the screen shows `text` on a row (the picks typed into the log's window). */
const onScreen = (p: { rows: string[][] }, text: string): boolean => p.rows.some((r) => r.join('').includes(text));

/** Whether `said` holds each of `lines`, in order. */
function inOrder(said: string[], lines: string[]): boolean {
  let at = 0;
  for (const l of lines) {
    const i = said.indexOf(l, at);
    if (i < 0) return false;
    at = i + 1;
  }
  return true;
}

/** A party of `size` (eight by default) on the Abyss's eighth altar, ready for the Codex; a view keeping what is said. */
export function atCodex(size = 8): ReturnType<typeof party> & { use: UseView } {
  const it = party(size);
  const s = it.g.s;
  [s.x, s.y] = ABYSS_MOUTH;
  s.items = SIX | WHOLE_KEY;
  s.karma.fill(0);
  it.g.journal.syllables = [0, 1, 2];
  enter(it.g, () => {});
  const i = it.g.dungeon!.levels[7].indexOf(0xb0);
  [s.z, s.x, s.y, s.stones, s.flying] = [7, i & 7, i >> 3, 0xff, 99];
  it.said.length = 0;
  const use: UseView = { say: (t) => void it.said.push(t), panel: () => {}, draw: () => {} };
  return { ...it, use };
}

describe('the chamber (C_31F4)', () => {
  it('lets in a party with the key, the Word, eight and Avatarhood - the party shown as one', async () => {
    const { g, p, said, use } = atCodex();
    let size = -1;
    const seen = script(g, p, [...ALTAR, ...WORD]);
    const next = p.next!;
    p.next = () => {
      if (g.menuShown?.title === 'Answer') size = g.s.size;
      return next();
    };
    await ranOut(useItem(g, use, 'stones'));
    expect(inOrder(said, [c.darkness, c.useKey, c.voice, c.word, c.granted, c.asks])).toBe(true);
    expect(onScreen(p, 'veramocor')).toBe(true); // the picks typed into the scroll as made
    expect(size).toBe(1);
    const words = seen.filter((m) => m.title.startsWith('Word'));
    expect(words.map((m) => m.title)).toEqual(['Word:', 'Word: ver', 'Word: veramo']);
    for (const m of words) expect(m.labels).toEqual(WORD);
    expect(inChamber(g)).toBe(true);
  });

  /** After the chamber's door has shut on a failure: out at the mouth, as C_2F9D(12) leaves the party. */
  function outAtMouth(g: ReturnType<typeof atCodex>['g'], size: number, moves: number): void {
    expect([g.s.location, g.s.x, g.s.y]).toEqual([0, ...ABYSS_MOUTH]);
    expect([g.s.size, g.s.flying, g.dungeon, inChamber(g)]).toEqual([size, 0, null, false]);
    expect(g.s.moves).toBe(moves);
  }

  it('sends the party out to the mouth without the key, the Word, eight or Avatarhood', async () => {
    for (const part of KEY) {
      const { g, p, said, use } = atCodex();
      g.s.items &= ~(1 << part);
      const moves = g.s.moves;
      script(g, p, [...ALTAR]);
      await useItem(g, use, 'stones');
      expect(said.slice(-1)).toEqual([c.noKey]);
      expect(said).not.toContain(c.useKey);
      outAtMouth(g, 8, moves);
    }
    const word = atCodex();
    script(word.g, word.p, [...ALTAR, 'cor', 'amo', 'ver', 'cor', 'amo', 'ver', 'cor', 'amo', 'ver']);
    await useItem(word.g, word.use, 'stones');
    expect(word.said.filter((l) => l === c.notPure)).toHaveLength(2);
    expect(word.said.at(-1)).toBe(c.notGranted);
    expect(onScreen(word.p, 'coramover')).toBe(true);
    outAtMouth(word.g, 8, word.g.s.moves);
    const seven = atCodex(7);
    script(seven.g, seven.p, [...ALTAR, ...WORD]);
    await useItem(seven.g, seven.use, 'stones');
    expect(seven.said.slice(-2)).toEqual([c.notEight, c.notGranted]);
    outAtMouth(seven.g, 7, seven.g.s.moves);
    const justice = atCodex();
    justice.g.s.karma[3] = 1;
    script(justice.g, justice.p, [...ALTAR, ...WORD]);
    await useItem(justice.g, justice.use, 'stones');
    expect(justice.said.slice(-2)).toEqual([c.notReady, c.notGranted]);
    outAtMouth(justice.g, 8, justice.g.s.moves);
  });

  it('spends no turn from A’s menu: thrown out, the party plays on in Britannia', async () => {
    const { g, p } = atCodex();
    g.s.items &= ~(1 << KEY[0]);
    const moves = g.s.moves;
    script(g, p, [Pad.A, 'Use stones', ...ALTAR]);
    await ranOut(new U4Play(g).run());
    expect([g.s.location, g.s.x, g.s.y, g.s.moves]).toEqual([0, ...ABYSS_MOUTH, moves]);
  });

  it('gives Classic one try at the Word', async () => {
    const { g, p, said, use } = atCodex();
    g.options.rules = 'classic';
    script(g, p, [...ALTAR, 'cor', 'amo', 'ver']);
    await useItem(g, use, 'stones');
    expect(said).not.toContain(c.notPure);
    expect(said.at(-1)).toBe(c.notGranted);
    expect(g.s.location).toBe(0);
  });

  it('brings Britannia’s creatures and things back, the ship at the isle among them (B1)', async () => {
    const { g, p, use } = atCodex();
    g.outMonsters.tile[20] = g.outMonsters.baseTile[20] = 0x10;
    [g.outMonsters.x[20], g.outMonsters.y[20]] = [0xe8, 0xe9];
    g.s.items &= ~(1 << KEY[1]);
    script(g, p, [...ALTAR]);
    await useItem(g, use, 'stones');
    expect([g.monsters.tile[20], g.monsters.x[20], g.monsters.y[20]]).toEqual([0x10, 0xe8, 0xe9]);
  });

  it('rubs out the last syllable with B', async () => {
    const { g, p, use } = atCodex();
    const seen = script(g, p, [...ALTAR, 'ver', Pad.B, 'amo', Pad.B, Pad.B, ...WORD]);
    await ranOut(useItem(g, use, 'stones'));
    expect(seen.filter((m) => m.title.startsWith('Word')).map((m) => m.title)).toEqual([
      'Word:',
      'Word: ver',
      'Word:',
      'Word: amo',
      'Word:',
      'Word: ver',
      'Word: veramo',
    ]);
    expect(g.s.size).toBe(1); // in: asked the first question
  });

  it('offers only the syllables heard; with none heard, B is the empty answer, a wrong try', async () => {
    const two = atCodex();
    two.g.journal.syllables = [2, 0];
    const seen = script(two.g, two.p, [...ALTAR, 'cor']);
    await ranOut(useItem(two.g, two.use, 'stones'));
    expect(seen.find((m) => m.title === 'Word:')!.labels).toEqual(['ver', 'cor']);
    const none = atCodex();
    none.g.options.rules = 'classic';
    none.g.journal.syllables = [];
    const shown = script(none.g, none.p, [...ALTAR, Pad.B]);
    await useItem(none.g, none.use, 'stones');
    const first = shown.find((m) => m.title === 'Word:')!;
    expect(first.enabled).toEqual([false]);
    expect(none.said.at(-1)).toBe(c.notGranted);
    expect(none.g.s.location).toBe(0);
  });

  it('opens the Pause menu at the Word, its saving grey in the chamber', async () => {
    const { g, p } = atCodex();
    const seen = script(g, p, [Pad.A, 'Use stones', ...ALTAR, Pad.Start, 'Resume', ...WORD]);
    await ranOut(new U4Play(g).run());
    const paused = seen.find((m) => m.title === 'Paused')!;
    expect(paused.enabled[paused.labels.indexOf('Save game')]).toBe(false);
    // The same list, drawn again after, its pick still to make.
    const titles = seen.map((m) => m.title);
    expect(titles.slice(titles.indexOf('Paused') - 1, titles.indexOf('Paused') + 3)).toEqual(['Word:', 'Paused', 'Word:', 'Word: ver']);
    expect(g.s.size).toBe(1);
    expect(inChamber(g)).toBe(true);
  });

  it('takes the Word typed whole in Keyboard input, not on four letters', async () => {
    const right = atCodex();
    right.g.options.input = 'letters';
    right.p.keys.push(...keys('humility', K.Enter, 'black', K.Enter, 'VeRaMoCoR', K.Enter));
    await ranOut(useItem(right.g, right.use, 'stones'));
    expect(right.said).toContain(c.granted);
    const four = atCodex();
    four.g.options.input = 'letters';
    four.p.keys.push(...keys('humility', K.Enter, 'black', K.Enter, 'vera', K.Enter));
    await ranOut(useItem(four.g, four.use, 'stones'));
    expect(four.said.at(-1)).toBe(c.word);
    expect(four.said).toContain(c.notPure);
  });
});

describe('the ending (C_3025)', () => {
  const RIGHT = (): (string | number)[] => [...ALTAR, ...WORD, ...ALL, Pad.A, ...SPELT, 'Done'];

  it('plays the ending’s pages a key each, the pictures in the view, and goes back to the title - nothing saved', async () => {
    const reload = vi.fn();
    vi.stubGlobal('location', { reload });
    try {
      const { g, p, said, use } = atCodex();
      const px = recorder(p);
      const writes = localSave.writes;
      script(g, p, [...RIGHT(), ...Array<number>(11).fill(Pad.A)]);
      const next = p.next!;
      const atKey: string[] = [];
      let reloadsAtKey = -1;
      p.next = () => {
        if (said.includes(end.ending[0])) atKey.push(said.at(-1)!);
        if (atKey.length === 11) reloadsAtKey = reload.mock.calls.length;
        return next();
      };
      await ranOut(useItem(g, use, 'stones'));
      const last = `${end.congratulations[0]}${g.s.moves}${end.congratulations[1]}`;
      expect(atKey.slice(0, 11)).toEqual([...end.ending, last]);
      expect(reloadsAtKey).toBe(0); // not before the press after the congratulations
      expect(reload).toHaveBeenCalledTimes(1);
      expect(localSave.writes).toBe(writes);
      expect(sorted(litView(px))).toEqual(sorted(union(['stoncrcl'])));
    } finally {
      vi.unstubAllGlobals();
    }
  });

  for (const look of ['original', 'standard'] as const)
    it(`walks from the eighth altar to the title by pad alone (${look === 'original' ? 'Retro' : 'Enhanced'})`, async () => {
      const reload = vi.fn();
      vi.stubGlobal('location', { reload });
      try {
        const { g, p } = atCodex();
        g.options.tileSet = look;
        script(g, p, [Pad.A, 'Use stones', ...RIGHT(), ...Array<number>(11).fill(Pad.A)]);
        await ranOut(new U4Play(g).run());
        expect(reload).toHaveBeenCalledTimes(1);
        expect(p.log.replace(/\s+/g, '')).toContain(end.congratulations[1].replace(/\s+/g, ''));
      } finally {
        vi.unstubAllGlobals();
      }
    });
});

/** The eleven's answers: the virtues, then Truth, Love and Courage. */
const ALL = [...VIRTUES, ...data.exe.codex.principles.map((p) => p.charAt(0).toUpperCase() + p.slice(1))];
const SPELT = [...'INFINITY'];
/** A run that may end in the ending's pages (Task 3) or with the keys run out there. */
const played = (run: Promise<unknown>): Promise<void> =>
  run.then(
    () => {},
    (e: unknown) => {
      if (!/ran out of keys/.test(String(e))) throw e;
    },
  );

/** The screen's pixels as drawn (the view's square is what is looked at), in place of the fake's draw. */
function recorder(p: ReturnType<typeof party>['p']): Uint8Array {
  const px = new Uint8Array(320 * 200);
  const d = p.draw;
  // Only the view's own clearing: a menu's box over it is the menu's, drawn again after (codex.ts drawChamber).
  d.fill = (x1, y1, x2, y2) => {
    if ([x1, y1, x2, y2].join() !== '8,8,183,183') return;
    for (let y = y1; y <= y2; y++) px.fill(d.pen, y * 320 + x1, y * 320 + x2 + 1);
  };
  d.plot = (x, y) => void (px[y * 320 + x] = d.pen);
  return px;
}

/** The view's lit pixels, as screen indexes. */
function litView(px: Uint8Array): Set<number> {
  const out = new Set<number>();
  for (let y = 8; y <= 0xb7; y++) for (let x = 8; x <= 0xb7; x++) if (px[y * 320 + x]) out.add(y * 320 + x);
  return out;
}

/** The lit pixels of pictures `names` laid over each other. */
function union(names: string[]): Set<number> {
  const out = new Set<number>();
  for (const n of names) {
    const pic = readPicture(data.files, n, 'ega');
    for (let y = 8; y <= 0xb7; y++) for (let x = 8; x <= 0xb7; x++) if (pic.pixels[y * 320 + x]) out.add(y * 320 + x);
  }
  return out;
}

const sorted = (s: Set<number>): number[] => [...s].sort((a, b) => a - b);

describe('the eleven and infinity', () => {
  it('asks the eleven by pad from one list of eleven, the questions in order, versed after the eighth', async () => {
    const { g, p, said, use } = atCodex();
    const seen = script(g, p, [...ALTAR, ...WORD, ...ALL]);
    await ranOut(useItem(g, use, 'stones'));
    expect(seen.filter((m) => m.title === 'Answer').every((m) => m.labels.join() === ALL.join())).toBe(true);
    expect(inOrder(said, [c.granted, ...end.questions.slice(0, 8), c.versed, ...end.questions.slice(8), c.rumbles, c.din])).toBe(true);
    for (const a of ALL) expect(said).toContain(a); // each echoed
    expect(said).not.toContain(c.notPure);
    expect(said.at(-1)).toBe(c.din); // a key, before the last question
  });

  it('builds the symbol, never clearing between, and draws it again after the Pause menu', async () => {
    const { g, p, said, use } = atCodex();
    const px = recorder(p);
    const shown: Set<number>[] = [];
    script(g, p, [...ALTAR, ...WORD, ...ALL]);
    const next = p.next!;
    p.next = () => {
      const asked = said.filter((l) => end.questions.includes(l)).length;
      if (g.menuShown?.title === 'Answer' && shown.length < asked) {
        shown.push(litView(px));
      }
      return next();
    };
    await ranOut(useItem(g, use, 'stones'));
    expect(shown).toHaveLength(11);
    shown.forEach((v, q) => expect(sorted(v), `before question ${q + 1}`).toEqual(sorted(union(end.pictures.slice(0, q)))));
    expect(sorted(litView(px))).toEqual(sorted(union(end.pictures.slice(0, 11))));
    // Over the sixth question, the Pause menu: the view scribbled on, drawn again on Resume.
    const again = atCodex();
    const px2 = recorder(again.p);
    script(again.g, again.p, [Pad.A, 'Use stones', ...ALTAR, ...WORD, ...ALL.slice(0, 5), Pad.Start, 'Resume']);
    const nextAgain = again.p.next!;
    again.p.next = () => {
      if (again.g.menuShown?.title === 'Paused') px2.fill(3);
      return nextAgain();
    };
    await ranOut(new U4Play(again.g).run());
    expect(sorted(litView(px2))).toEqual(sorted(union(end.pictures.slice(0, 5))));
  });

  it('spells infinity from the runes’ letters, each pick shown, B rubbing out, no ninth', async () => {
    const { g, p, said, use } = atCodex();
    const seen = script(g, p, [...ALTAR, ...WORD, ...ALL, Pad.A, ...SPELT, Pad.B, 'Y', 'Done']);
    await played(useItem(g, use, 'stones'));
    const letters = seen.filter((m) => m.title.startsWith('Answer:'));
    expect(letters[0].labels).toEqual(['I', 'N', 'F', 'T', 'Y', 'Done']);
    expect(letters.map((m) => m.title)).toEqual([
      'Answer:',
      ...SPELT.map((_, i) => `Answer: ${SPELT.slice(0, i + 1).join('')}`),
      'Answer: INFINIT',
      'Answer: INFINITY',
    ]);
    expect(letters[8].enabled).toEqual([false, false, false, false, false, true]);
    expect(inOrder(said, [c.din, c.whole])).toBe(true);
    expect(onScreen(p, 'INFINITY')).toBe(true);
    expect(said).not.toContain(c.notPure);
    expect(said).not.toContain(c.notUniverse);
  });

  it('offers infinity whole at the top once it is known', async () => {
    const { g, p, said, use } = atCodex();
    g.words.add('infinity');
    const seen = script(g, p, [...ALTAR, ...WORD, ...ALL, Pad.A, 'infinity']);
    await played(useItem(g, use, 'stones'));
    expect(seen.find((m) => m.title === 'Answer:')!.labels).toEqual(['infinity', 'I', 'N', 'F', 'T', 'Y', 'Done']);
    expect(said).not.toContain(c.notUniverse);
    expect(said).not.toContain(c.notPure);
  });

  it('sends each failure to its square: the eleven by their rows (Humility’s on land, B2), infinity by Lord British’s castle', async () => {
    for (let q = 0; q < 11; q++) {
      const { g, p, said, use } = atCodex();
      const wrong = ALL[(q + 1) % 11];
      script(g, p, [...ALTAR, ...WORD, ...ALL.slice(0, q), wrong, wrong, wrong]);
      await useItem(g, use, 'stones');
      expect(
        said.filter((l) => l === c.notPure),
        `question ${q + 1}`,
      ).toHaveLength(2);
      expect(said.at(-1)).toBe(c.notComplete);
      expect([g.s.location, g.s.x, g.s.y, g.s.size], `question ${q + 1}`).toEqual([0, ...end.returns[q], 8]);
    }
    expect(end.returns[7]).toEqual([0xba, 0xab]);
    const { g, p, said, use } = atCodex();
    script(g, p, [...ALTAR, ...WORD, ...ALL, Pad.A, 'Done', 'N', 'Done', 'Y', 'Done']);
    await useItem(g, use, 'stones');
    expect(inOrder(said, [c.whole, c.notPure, c.wholeAgain, c.notPure, c.wholeAgain, c.notUniverse])).toBe(true);
    expect([g.s.location, g.s.x, g.s.y]).toEqual([0, 0x59, 0x6a]);
  });

  it('gives Classic one try at a question', async () => {
    const { g, p, said, use } = atCodex();
    g.options.rules = 'classic';
    script(g, p, [...ALTAR, ...WORD, ALL[1]]);
    await useItem(g, use, 'stones');
    expect(said).not.toContain(c.notPure);
    expect([said.at(-1), g.s.x, g.s.y]).toEqual([c.notComplete, ...end.returns[0]]);
  });

  it('takes typed answers on four letters in Keyboard input', async () => {
    const { g, p, said, use } = atCodex();
    g.options.input = 'letters';
    p.keys.push(...keys('humility', K.Enter, 'black', K.Enter, 'veramocor', K.Enter));
    for (const a of ALL) p.keys.push(...keys(a.slice(0, 4).toLowerCase(), K.Enter));
    p.keys.push(K.Enter, ...keys('infi', K.Enter));
    await played(useItem(g, use, 'stones'));
    expect(inOrder(said, [c.granted, c.versed, c.din, c.whole])).toBe(true);
    for (const wrong of [c.notPure, c.notComplete, c.notUniverse]) expect(said).not.toContain(wrong);
  });
});
