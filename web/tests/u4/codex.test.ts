import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Colour } from '../../src/ui/colours.ts';
import { localSave } from '../../src/game/storage.ts';
import { K, Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { logFit } from '../../src/u4/game/logFit.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { enter } from '../../src/u4/game/town.ts';
import { ABYSS_MOUTH, useItem, type UseView } from '../../src/u4/game/use.ts';
import { drawChamber, inChamber, waitsToGoOn } from '../../src/u4/game/codex.ts';
import {
  FADE_HOLD_MS,
  FADE_MS,
  KEY_FLASH_MS,
  WHITE_PEAK_MS,
  interiorOf,
  keyArms,
  viewMask,
  type CodexStarsEvent,
} from '../../src/u4/game/codexStars.ts';
import { readPicture } from '../../src/u4/data/pictures.ts';
import { picture } from '../../src/data/images.ts';
import { keys } from '../helpers.ts';
import { data, memoryStore, party } from './magicHelpers.ts';
import { testCorridor } from './remasteredHelpers.ts';
import { pickerKeys, script } from './menuScript.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import * as speech from '../../src/game/speech.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { readWord } from '../../src/u4/game/talk.ts';

/**
 * The Chamber of the Codex (plan 9d): C_31F4's door - the key, the Word of Passage (C_310F), the party of eight,
 * Avatarhood - and C_2F9D's way out (U4_END.C).
 */

beforeEach(memoryStore);
afterEach(() => {
  useStore();
  useLexicon(null);
});

const ranOut = (play: Promise<unknown>) => expect(play).rejects.toThrow(/ran out of keys/);
/** Each page of the voice's box read with A as it waits (the Dialog setting's Play), the script's keys kept for the rest. */
const readsPages = (g: ReturnType<typeof atCodex>['g'], p: ReturnType<typeof atCodex>['p']): void => {
  const next = p.next!;
  p.next = () => (speech.waitsForKey(g) ? Pad.A : next());
};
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
/** The voice's pages before the return home (codex.ts VOICE_PAGES). */
const VOICE_PAGES_SEEN = 6;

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
    g.options.tileSet = 'original'; // the classic look, which says "The voice asks:" (Remastered doesn't)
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

  it('offers no cheat that moves the party, or brings the companions, in the chamber (plan 12a)', async () => {
    const { g, p } = atCodex();
    const seen = script(g, p, [Pad.A, 'Use stones', ...ALTAR, Pad.Start, 'Cheats', Pad.B, Pad.B, ...WORD]);
    await ranOut(new U4Play(g).run());
    const cheats = seen.find((m) => m.title === 'Cheats')!.labels;
    expect(cheats).toContain('Full restore');
    for (const moving of ['Return to castle', 'Exit dungeon', 'Go to...', 'The companions']) expect(cheats).not.toContain(moving);
  });

  it('takes the Word typed whole in Keyboard input, not on four letters', async () => {
    const right = atCodex();
    right.g.options.input = 'letters';
    // A key to go on after the darkness and the key used, and after passage granted (codex.ts goOn).
    right.p.keys.push(...keys('humility', K.Enter, 'black', K.Enter, K.Enter, K.Enter, 'VeRaMoCoR', K.Enter, K.Enter));
    await ranOut(useItem(right.g, right.use, 'stones'));
    expect(right.said).toContain(c.granted);
    const four = atCodex();
    four.g.options.input = 'letters';
    // (The darkness and the key used gone on from; the wrong Word's line read with a key, then the Word asked again.)
    four.p.keys.push(...keys('humility', K.Enter, 'black', K.Enter, K.Enter, K.Enter, 'vera', K.Enter, K.Enter));
    await ranOut(useItem(four.g, four.use, 'stones'));
    expect(four.said.at(-1)).toBe(c.word);
    expect(four.said).toContain(c.notPure);
  });
});

describe('the ending (C_3025)', () => {
  const RIGHT = (): (string | number)[] => [...ALTAR, ...WORD, ...ALL, Pad.A, 'Infinity'];

  it('waits for A after each line the chamber says before going on, in Remastered; 1985’s waits in Retro (the owner’s, 2026-12-13)', async () => {
    vi.stubGlobal('location', { reload: vi.fn() });
    try {
      type Run = { size?: number; set?: (g: ReturnType<typeof atCodex>['g']) => void; retro?: boolean };
      /** The lines on screen as the chamber waited to go on, running `keys`. */
      const stops = async (keys: (string | number)[], { size = 8, set, retro }: Run = {}): Promise<string[]> => {
        const { g, p, said, use } = atCodex(size);
        if (retro) g.options.tileSet = 'original';
        set?.(g);
        const at: string[] = [];
        script(g, p, [...keys, ...Array<number>(11).fill(Pad.A)]);
        const next = p.next!;
        p.next = () => {
          if (waitsToGoOn(g) && said.length) at.push(said.at(-1)!);
          return next();
        };
        await ranOut(useItem(g, use, 'stones')).catch(() => {});
        return at;
      };
      const right = await stops(RIGHT());
      expect(right).toContain(c.versed);
      expect(right).toContain(c.rumbles);
      const word = await stops([...ALTAR, 'cor', 'amo', 'ver', 'cor', 'amo', 'ver', 'cor', 'amo', 'ver']);
      expect(word.filter((l) => l === c.notPure)).toHaveLength(2);
      expect(word.at(-1)).toBe(c.notGranted);
      expect((await stops([...ALTAR, ...WORD], { size: 7 })).slice(-2)).toEqual([c.notEight, c.notGranted]);
      expect((await stops([...ALTAR, ...WORD], { set: (g) => (g.s.karma[3] = 1) })).at(-1)).toBe(c.notGranted);
      const question = await stops([...ALTAR, ...WORD, ALL[1], ALL[1], ALL[1]]);
      expect(question.filter((l) => l === c.notPure)).toHaveLength(2);
      expect(question.at(-1)).toBe(c.notComplete);
      const infinity = await stops([...ALTAR, ...WORD, ...ALL, Pad.A, 'Karma', 'Home', 'Eternity']);
      expect(infinity.filter((l) => l === c.notPure)).toHaveLength(2);
      expect(infinity.at(-1)).toBe(c.notUniverse);
      // Retro: as 1985 had it, each going on by itself.
      expect(await stops(RIGHT(), { retro: true })).toEqual([]);
      expect(await stops([...ALTAR, ...WORD, ALL[1], ALL[1], ALL[1]], { retro: true })).toEqual([]);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('lets no press made while the voice speaks answer the next question (a play-test of 2026-12-13)', async () => {
    const { g, p, said, use } = atCodex();
    g.options.rules = 'classic'; // the cursor on the first answer, never the right one past the first question
    p.flushKeys = () => void (p.keys.length = 0);
    // A press in every pause once the questions have begun: as the voice asks, as the strokes are drawn.
    p.sleep = async () => {
      if (said.includes(ALL[0])) p.keys.push(Pad.A);
    };
    script(g, p, [...ALTAR, ...WORD, ...ALL]);
    await ranOut(useItem(g, use, 'stones'));
    expect(said.filter((l) => ALL.includes(l)).slice(-11)).toEqual(ALL);
  });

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
      const last = logFit(`${end.congratulations[0]}${g.s.moves}${end.congratulations[1]}`); // fitted to the log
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
        readsPages(g, p);
        await ranOut(new U4Play(g).run());
        expect(reload).toHaveBeenCalledTimes(1);
        expect(p.log.replace(/\s+/g, '')).toContain(end.congratulations[1].replace(/\s+/g, ''));
        // The first word whole on its row - of the log's fifteen, or of the story page's box beside the view (Remastered,
        // the box speaking: the owner's, 2026-12-13) - no mark left alone on the next (logFit.ts).
        const rows = p.rows.slice(1, 0x18).map((r) => r.slice(0x18, 0x27).join('').trim());
        expect(rows).toContain('CONGRATULATIONS');
        expect(rows).not.toContain('!');
      } finally {
        vi.unstubAllGlobals();
      }
    });
});

/** The eleven's answers: the virtues, then Truth, Love and Courage. */
const ALL = [...VIRTUES, ...data.exe.codex.principles.map((p) => p.charAt(0).toUpperCase() + p.slice(1))];
const SPELT = [...'INFINITY'];
/** Story's and Modern's last list by pad (codex.ts infinityChosen). */
const LAST = ['Sosaria', 'Karma', 'Infinity', 'Eternity', 'Home', 'Mondain'];
/** A run that may end in the ending's pages (Task 3) or with the keys run out there. */
const played = (run: Promise<unknown>): Promise<void> =>
  run.then(
    () => {},
    (e: unknown) => {
      if (!/ran out of keys/.test(String(e))) throw e;
    },
  );

/** The screen's pixels as drawn (the view's square is what is looked at), in place of the fake's draw. */
function recorder(p: ReturnType<typeof party>['p'], styles?: (string | undefined)[]): Uint8Array {
  const px = new Uint8Array(320 * 200);
  const d = p.draw;
  // Only the view's own clearing: a menu's box over it is the menu's, drawn again after (codex.ts drawChamber).
  d.fill = (x1, y1, x2, y2) => {
    if ([x1, y1, x2, y2].join() !== '8,8,183,183') return;
    for (let y = y1; y <= y2; y++) px.fill(d.pen, y * 320 + x1, y * 320 + x2 + 1);
  };
  d.plot = (x, y) => void (px[y * 320 + x] = d.pen);
  // A picture laid over it (the ending's, as a scene): its pixels but where its mask leaves what is there.
  p.fx.image = (res, i, x, y, _flags, style) => {
    const v = picture(res, i);
    if (!v) return;
    styles?.push(style);
    for (let yy = 0; yy < v.height; yy++)
      for (let xx = 0; xx < v.width; xx++) {
        if (v.mask && (v.mask.bits[yy * v.mask.stride + (xx >> 3)] & (0x80 >> (xx & 7))) !== 0) continue;
        px[(y + yy) * 320 + x + xx] = (v.pixels[yy * v.stride + (xx >> 1)] >> (xx & 1 ? 0 : 4)) & 15;
      }
  };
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

describe('the ending’s waits for a key', () => {
  const RIGHT = (): (string | number)[] => [...ALTAR, ...WORD, ...ALL, Pad.A, 'Infinity'];

  it('turns the cursor at each page’s, in Enhanced (a play-test of 2026-12-09: a wait with none looked hung)', async () => {
    vi.stubGlobal('location', { reload: vi.fn() });
    try {
      const { g, p, said, use } = atCodex();
      g.options.tileSet = 'standard';
      script(g, p, [...RIGHT(), ...Array<number>(11).fill(Pad.A)]);
      let turned = 0;
      const print = g.text.printChar.bind(g.text);
      g.text.printChar = (ch: number) => {
        if (ch >= 5 && ch <= 8) turned++;
        print(ch);
      };
      const atPages: number[] = [];
      const read = p.waitKey.bind(p);
      p.waitKey = (async (idle: () => void) => {
        const before = turned;
        idle();
        if (said.includes(end.ending[0])) atPages.push(turned - before);
        return read();
      }) as typeof p.waitKey;
      await ranOut(useItem(g, use, 'stones'));
      expect(atPages.length).toBeGreaterThanOrEqual(11);
      expect(atPages.slice(0, 11)).toEqual(Array<number>(11).fill(1));
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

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
    const styles: (string | undefined)[] = [];
    const px = recorder(p, styles);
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
    // Each a scene, toned in Remastered as the story's pages are (the owner's, 2026-11-26).
    expect(styles.length).toBeGreaterThanOrEqual(11);
    expect(styles.every((st) => st === 'scene')).toBe(true);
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
    g.options.rules = 'classic'; // spelt by pad in Classic alone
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
    g.options.rules = 'classic'; // spelt by pad in Classic alone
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
    script(g, p, [...ALTAR, ...WORD, ...ALL, Pad.A, 'Karma', 'Home', 'Eternity']);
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
    p.keys.push(...keys('humility', K.Enter, 'black', K.Enter, K.Enter, K.Enter, 'veramocor', K.Enter, K.Enter));
    // A key to go on after "well versed" and the rumbling floor (codex.ts goOn), and the din's page.
    for (const [q, a] of ALL.entries()) p.keys.push(...keys(a.slice(0, 4).toLowerCase(), K.Enter), ...(q === 7 ? [K.Enter] : []));
    p.keys.push(K.Enter, K.Enter, ...keys('infi', K.Enter));
    await played(useItem(g, use, 'stones'));
    expect(inOrder(said, [c.granted, c.versed, c.din, c.whole])).toBe(true);
    for (const wrong of [c.notPure, c.notComplete, c.notUniverse]) expect(said).not.toContain(wrong);
  });
});

/** The view's pixels as drawn, and as pictures `names` laid over each other would have them (their black leaving what is there). */
const viewOf = (px: Uint8Array): number[] => VIEW_INDEXES.map((i) => px[i]);
const VIEW_INDEXES = Array.from({ length: 176 * 176 }, (_, i) => (8 + Math.trunc(i / 176)) * 320 + 8 + (i % 176));
function pictured(names: string[]): number[] {
  const out = new Array<number>(VIEW_INDEXES.length).fill(0);
  for (const n of names) {
    const pic = readPicture(data.files, n, 'ega').pixels;
    VIEW_INDEXES.forEach((at, i) => {
      if (pic[at]) out[i] = pic[at];
    });
  }
  return out;
}
/** How many pixels of the view differ from `want`. */
const differ = (px: Uint8Array, want: number[]): number => viewOf(px).filter((v, i) => v !== want[i]).length;

describe('the review (plan 9d)', () => {
  const RIGHT = (): (string | number)[] => [...ALTAR, ...WORD, ...ALL, Pad.A, 'Infinity'];

  it('takes a Word added in the chamber: B with nothing picked reads the syllables heard again (I1)', async () => {
    useLexicon(u4Lexicon(data));
    try {
      const { g, p } = atCodex();
      g.options.rules = 'classic';
      g.journal.syllables = [0, 2];
      const seen = script(g, p, [
        Pad.A,
        'Use stones',
        ...ALTAR,
        Pad.Start,
        'Cheats',
        'Add word',
        ...pickerKeys('VERAMOCOR'),
        Pad.A,
        Pad.B,
        Pad.B, // the Pause menu left: Resume
        Pad.B,
        ...WORD,
      ]);
      await ranOut(new U4Play(g).run());
      const words = seen.filter((m) => m.title === 'Word:');
      expect(words[0].labels).toEqual(['ver', 'cor']);
      expect(words.at(-1)!.labels).toEqual(WORD);
      expect(p.log.replace(/\s+/g, '')).toContain(c.granted.replace(/\s+/g, ''));
      expect(p.log.replace(/\s+/g, '')).not.toContain(c.notGranted.replace(/\s+/g, ''));
    } finally {
      useLexicon(null);
    }
  });

  it('rubs a pick out with a real backspace, as a typed word (I2)', async () => {
    const { g, p, use } = atCodex();
    script(g, p, [...ALTAR, 'ver', Pad.B, 'amo']);
    await ranOut(useItem(g, use, 'stones'));
    const lines = p.rows.map((r) => r.join(''));
    expect(lines.some((l) => l.trimEnd() === 'amo')).toBe(true);
    expect(lines.every((l) => [...l].every((ch) => ch.charCodeAt(0) >= 0x20))).toBe(true);
    const typed = party(1);
    typed.p.keys.push(...keys('ab'), K.Backspace, ...keys('c'), K.Enter);
    expect(await readWord(typed.g, '', 15)).toBe('ac');
    const shown = typed.p.rows.map((r) => r.join(''));
    expect(shown.some((l) => l.trimEnd() === 'ac')).toBe(true);
    expect(shown.every((l) => [...l].every((ch) => ch.charCodeAt(0) >= 0x20))).toBe(true);
  });

  it('never throws the party out for B at the eleven', async () => {
    const { g, p, said, use } = atCodex();
    script(g, p, [...ALTAR, ...WORD, Pad.B, Pad.B, ALL[0]]);
    await ranOut(useItem(g, use, 'stones'));
    expect(said).not.toContain(c.notPure);
    expect(said.at(-1)).toBe(end.questions[1]);
    expect(inChamber(g)).toBe(true);
  });

  it('shows the key, the symbol, the stone circle as their own pixels; shakes twice at the rumble and four times at the end', async () => {
    const reload = vi.fn();
    vi.stubGlobal('location', { reload });
    try {
      const { g, p, said, use } = atCodex();
      const px = recorder(p);
      let shakes = 0;
      p.draw.savePage = () => void shakes++;
      const at: Record<string, [number, number]> = {};
      script(g, p, [...RIGHT(), ...Array<number>(11).fill(Pad.A)]);
      const next = p.next!;
      p.next = () => {
        const now = said.at(-1)!;
        if (g.menuShown?.title === 'Word:' && !at.key) at.key = [differ(px, pictured(['key7'])), shakes];
        if (now === c.din) at.din = [0, shakes];
        if (now === end.ending[0]) at.symbol = [differ(px, pictured([end.symbol])), shakes];
        if (now === end.ending[7]) at.stones = [differ(px, pictured(['stoncrcl'])), shakes];
        return next();
      };
      await ranOut(useItem(g, use, 'stones'));
      expect(at).toEqual({ key: [0, 0], din: [0, 2], symbol: [0, 6], stones: [0, 6] });
      expect(pictured(['stoncrcl']).some((v) => v === 0)).toBe(true); // its black too: no picture is all lit
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('lets the congratulations stand a moment, a key held through the last page dropped (no reload at once)', async () => {
    const reload = vi.fn();
    vi.stubGlobal('location', { reload });
    try {
      const { g, p, said, use } = atCodex();
      p.flushKeys = () => void (p.keys.length = 0);
      const sleeps: number[] = [];
      p.sleep = async (ms?: number) => {
        if (!said.some((l) => l.startsWith('CONGRATULATIONS'))) return;
        sleeps.push(ms ?? 0);
        p.keys.push(Pad.A); // pressed while the congratulations stand
      };
      script(g, p, [...RIGHT(), ...Array<number>(10).fill(Pad.A)]);
      const next = p.next!;
      let held = false;
      p.next = () => {
        if (said.at(-1) === end.ending[9] && !held) {
          held = true;
          p.keys.push(Pad.A); // still down as the page goes
        }
        return next();
      };
      await ranOut(useItem(g, use, 'stones'));
      expect(held).toBe(true);
      expect(reload).not.toHaveBeenCalled();
      expect(Math.max(...sleeps)).toBeGreaterThanOrEqual(1000);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('gives the Pause menu back to play once the party is out: Start in Britannia’s menus is play’s own', async () => {
    const { g, p } = atCodex();
    g.s.items &= ~(1 << KEY[0]);
    const seen = script(g, p, [Pad.A, 'Use stones', ...ALTAR, Pad.A, Pad.Start]);
    await ranOut(new U4Play(g).run());
    expect(g.s.location).toBe(0);
    // Play's Pause over a menu (pause.ts overMenu): its Cheats grey, where the chamber's offers them.
    const paused = seen.filter((m) => m.title === 'Paused');
    expect(paused.length).toBe(1);
    expect(paused[0].enabled[paused[0].labels.indexOf('Cheats')]).toBe(false);
  });

  it('puts out any spell at work, lets go a place, and draws the panel again as it sends the party out', async () => {
    const { g, p, said, use } = atCodex();
    g.aura = { kind: 'P', turns: 5 };
    const panels: number[] = [];
    use.panel = () => void panels.push(said.length);
    script(g, p, [...ALTAR, 'cor', 'amo', 'ver', 'cor', 'amo', 'ver', 'cor', 'amo', 'ver']);
    const next = p.next!;
    p.next = () => {
      g.town = {} as never; // (no place below: let go all the same)
      return next();
    };
    await useItem(g, use, 'stones');
    expect([g.aura.kind, g.town, g.s.location]).toEqual([null, null, 0]);
    expect(panels.at(-1)).toBe(said.length);
  });

  it('takes no four letters for infinity by pad: INFI and Done is wrong', async () => {
    const { g, p, said, use } = atCodex();
    g.options.rules = 'classic';
    script(g, p, [...ALTAR, ...WORD, ...ALL, Pad.A, 'I', 'N', 'F', 'I', 'Done']);
    await useItem(g, use, 'stones');
    expect(said.at(-1)).toBe(c.notUniverse);
  });

  it('rests the bar on Done after eight letters, infinity known whole or not (M3)', async () => {
    for (const known of [false, true]) {
      const { g, p, use } = atCodex();
      g.options.rules = 'classic';
      if (known) g.words.add('infinity');
      const seen = script(g, p, [...ALTAR, ...WORD, ...ALL, Pad.A, ...SPELT]);
      await ranOut(useItem(g, use, 'stones'));
      const full = seen.find((m) => m.title === 'Answer: INFINITY')!;
      expect(full.at, `known ${known}`).toBe(full.labels.length - 1);
    }
  });

  it('counts the dead among the eight', async () => {
    const { g, p, said, use } = atCodex();
    for (const m of g.s.members.slice(5, 8)) m.status = 'D';
    script(g, p, [...ALTAR, ...WORD]);
    await ranOut(useItem(g, use, 'stones'));
    expect(said).toContain(c.granted);
  });

  it('learns the principles the eighth altar names', async () => {
    useLexicon(u4Lexicon(data));
    const { g, p, use } = atCodex();
    g.s.items &= ~(1 << KEY[0]);
    expect(g.words.knows('truth')).toBe(false);
    script(g, p, [...ALTAR]);
    await useItem(g, use, 'stones');
    for (const w of data.exe.codex.principles) expect(g.words.knows(w), w).toBe(true);
    useLexicon(null);
  });

  it('gives Story three tries at the Word', async () => {
    const { g, p, said, use } = atCodex();
    g.options.rules = 'story';
    script(g, p, [...ALTAR, 'cor', 'amo', 'ver', 'amo', 'ver', 'cor', ...WORD]);
    await ranOut(useItem(g, use, 'stones'));
    expect(said.filter((l) => l === c.notPure)).toHaveLength(2);
    expect(said).toContain(c.granted);
  });

  it('paces infinity’s second asking as 1985 in Retro: no wait before "I ask again", three after (M2)', async () => {
    const { g, p, said, use } = atCodex();
    g.options.tileSet = 'original'; // (Remastered reads the line with a key: the owner's, 2026-12-13)
    const events: string[] = [];
    p.sleep = async (ms?: number) => void events.push(`sleep:${ms}`);
    use.say = (t) => {
      events.push(t);
      said.push(t);
    };
    script(g, p, [...ALTAR, ...WORD, ...ALL, Pad.A, 'Eternity', 'Infinity']);
    await played(useItem(g, use, 'stones'));
    const i = events.indexOf(c.notPure, events.indexOf(c.whole));
    expect(events.slice(i - 1, i + 3)).toEqual([c.whole, c.notPure, 'sleep:750', c.wholeAgain]);
    expect(said).not.toContain(c.notUniverse);
  });
});

describe('the answers the party knows, marked (the owner’s, 2026-12-11)', () => {
  /** Each menu titled `prefix...` as first shown: where the bar stood, and the ink of each line's first letter. */
  function marks(
    g: Parameters<typeof script>[0],
    p: Parameters<typeof script>[1],
    prefix: string,
  ): { title: string; at: number; ink: (number | undefined)[]; inMark: string }[] {
    const out: { title: string; at: number; ink: (number | undefined)[]; inMark: string }[] = [];
    const next = p.next!;
    p.next = () => {
      const m = g.menuShown;
      if (m && m.title.startsWith(prefix) && out.at(-1)?.title !== m.title) {
        // (The bar's line inverse: its ink the background.)
        const cells = (g.text as unknown as { cells: { ch: string; fg: number; bg: number }[][] }).cells;
        const inkOf = (label: string): number | undefined => {
          for (const r of cells) {
            const at = r
              .map((c) => c.ch)
              .join('')
              .indexOf(label);
            if (at >= 0) return r[at].fg || r[at].bg;
          }
          return undefined;
        };
        // Every letter on the screen in the mark's ink, read across: the marked line's label alone where one is marked.
        const inMark = cells
          .flat()
          .filter((c) => c.fg === Colour.virtueUp || c.bg === Colour.virtueUp)
          .map((c) => c.ch)
          .join('')
          .trim();
        out.push({ title: m.title, at: m.at, ink: m.labels.map(inkOf), inMark });
      }
      return next();
    };
    return out;
  }

  it('marks the Word’s next syllable heard in Modern, the bar on it', async () => {
    const { g, p, use } = atCodex();
    g.journal.syllables = [2, 0, 1]; // heard out of order: offered in the Word's
    script(g, p, [...ALTAR, ...WORD]);
    const shown = marks(g, p, 'Word:');
    await ranOut(useItem(g, use, 'stones'));
    expect(shown.map((m) => [m.title, m.at])).toEqual([
      ['Word:', 0],
      ['Word: ver', 1],
      ['Word: veramo', 2],
    ]);
    shown.forEach((m) => expect(m.ink[m.at]).toBe(Colour.virtueUp));
    expect(shown[0].ink[1]).not.toBe(Colour.virtueUp);
  });

  it('marks nothing where the next syllable was never heard', async () => {
    const { g, p, use } = atCodex();
    g.journal.syllables = [1, 2]; // "ver" never heard: the Word cannot be said
    script(g, p, [...ALTAR, 'amo']);
    const shown = marks(g, p, 'Word:');
    await ranOut(useItem(g, use, 'stones'));
    expect(shown.length).toBeGreaterThan(0);
    expect(shown.every((m) => m.ink.every((i) => i !== Colour.virtueUp))).toBe(true);
  });

  it('marks nothing in Classic, as 1985', async () => {
    const { g, p, use } = atCodex();
    g.options.rules = 'classic';
    script(g, p, [...ALTAR, ...WORD]);
    const shown = marks(g, p, 'Word:');
    await ranOut(useItem(g, use, 'stones'));
    expect(shown.every((m) => m.ink.every((i) => i !== Colour.virtueUp))).toBe(true);
  });

  it('marks every answer in Story - the eleven and infinity among the six - and none of the eleven in Modern', async () => {
    const story = atCodex();
    story.g.options.rules = 'story';
    script(story.g, story.p, [...ALTAR, ...WORD, ...ALL, Pad.A, 'Infinity']);
    const answers = marks(story.g, story.p, 'Answer');
    await played(useItem(story.g, story.use, 'stones'));
    const eleven = answers.filter((m) => m.title === 'Answer');
    expect(eleven).toHaveLength(1); // one list, the same title: its first showing
    expect(eleven[0].at).toBe(0);
    expect(eleven[0].inMark).toContain(ALL[0]);
    const last = answers.find((m) => m.title === 'Answer:')!;
    expect(last.at).toBe(2);
    expect(last.inMark).toContain('Infinity');

    const modern = atCodex();
    const seen = script(modern.g, modern.p, [...ALTAR, ...WORD, ...ALL, Pad.A, 'Infinity']);
    const none = marks(modern.g, modern.p, 'Answer');
    await played(useItem(modern.g, modern.use, 'stones'));
    expect(seen.find((m) => m.title === 'Answer:')!.labels).toEqual(LAST);
    expect(none.every((m) => m.ink.every((ink) => ink !== Colour.virtueUp))).toBe(true);
  });
});

describe('the voice in the play area’s box (the Dialog setting’s Play; the owner’s, 2026-12-13)', () => {
  const RIGHT = (): (string | number)[] => [...ALTAR, ...WORD, ...ALL, Pad.A, 'Infinity'];
  const flat = (t: string): string => t.replace(/\s+/g, ' ').trim();

  it('asks the Word, the eleven and infinity, and speaks its six pages, in the box: none of it in the log', async () => {
    vi.stubGlobal('location', { reload: vi.fn() });
    try {
      const { g, p, said, use } = atCodex();
      g.inPlay = true;
      g.options.dialog = 'play';
      const boxAt: Record<string, boolean> = {};
      let asked: string | null = null;
      // The view drawn again as the play screen draws it (the chamber's), the box drawn again over it each time.
      let framed = false;
      let wiped = 0;
      p.draw.chromeSpeech = (r) => void (framed ||= r !== null);
      use.draw = () => {
        framed = false;
        drawChamber(g);
        if (speech.boxShown(g) && !framed) wiped++;
      };
      // The six pages read in the box, not as the log's (aKey): their keys the box's.
      script(g, p, [...RIGHT(), ...Array<number>(11 - VOICE_PAGES_SEEN).fill(Pad.A)]);
      readsPages(g, p);
      const next = p.next!;
      p.next = () => {
        const m = g.menuShown;
        if (m && !(m.title in boxAt)) boxAt[m.title] = speech.boxShown(g) !== null;
        // The question whole in the box as it is answered, none of it paged away (the last's the longest).
        const b = speech.boxShown(g);
        if (m?.title === 'Answer:' && b && asked === null)
          asked = p.rows
            .slice(b.top, b.top + b.height)
            .map((r) => r.slice(b.left, b.left + b.width).join(''))
            .join(' ');
        return next();
      };
      await ranOut(useItem(g, use, 'stones'));
      // Up while each is answered: the Word's syllables, the eleven's list, the last answer's.
      expect(boxAt).toMatchObject({ 'Word:': true, Answer: true, 'Answer:': true });
      expect(flat(asked ?? '')).toBe(flat(c.whole));
      // Drawn again over the view each time it is redrawn under it (a syllable picked, an answer chosen).
      expect(wiped).toBe(0);
      // Above the din: the narration the log's, what the voice asks the box's first page.
      const [din, dinAsks] = c.din.split('\n\n');
      const voiced = [c.word, c.granted, ...end.questions, dinAsks, c.whole, ...end.ending.slice(0, VOICE_PAGES_SEEN)];
      for (const text of voiced) {
        expect(said.map(flat)).not.toContain(flat(text));
        expect(flat(p.log)).toContain(flat(text));
      }
      // The rest is the log's, as at a shrine: the narration, the answers given.
      expect(said).toContain(c.darkness);
      expect(said).toContain(din);
      expect(said).toContain(ALL[0]);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('says “Passage is not granted” in the box too, then out to the mouth with the box put away', async () => {
    const { g, p, said, use } = atCodex();
    g.inPlay = true;
    g.options.dialog = 'play';
    script(g, p, [...ALTAR, 'amo', 'ver', 'cor', 'amo', 'ver', 'cor', 'amo', 'ver', 'cor']);
    readsPages(g, p);
    await useItem(g, use, 'stones');
    expect(said).not.toContain(c.notGranted);
    expect(flat(p.log)).toContain(flat(c.notGranted));
    expect([g.s.location, speech.boxShown(g)]).toEqual([0, null]);
  });

  it('holds “I ask again” in the box till A, the question not asked again before (the owner’s, 2026-12-13)', async () => {
    const { g, p, said, use } = atCodex();
    g.inPlay = true;
    g.options.dialog = 'play';
    let held = false;
    // A wrong answer to the first question, A on the voice's reply, then the right one.
    script(g, p, [...ALTAR, ...WORD, 'Truth', Pad.A, ALL[0]]);
    const next = p.next!;
    p.next = () => {
      if (flat(p.log).includes(flat(c.notPure)) && speech.boxShown(g) && !g.menuShown) held = true;
      return next();
    };
    await ranOut(useItem(g, use, 'stones'));
    expect(held).toBe(true);
    expect(said).not.toContain(c.notPure);
  });

  it('speaks “well versed” in the box too, the view waiting as long, no key asked', async () => {
    vi.stubGlobal('location', { reload: vi.fn() });
    try {
      const { g, p, said, use } = atCodex();
      g.inPlay = true;
      g.options.dialog = 'play';
      let shown = false;
      let pressedAt = -1;
      script(g, p, [...RIGHT(), ...Array<number>(11 - VOICE_PAGES_SEEN).fill(Pad.A)]);
      readsPages(g, p);
      const sleep = p.sleep.bind(p);
      p.sleep = () => {
        // Its box up while the view waits, the eighth answer's picture shown under it.
        if (p.log.includes(c.versed.split(' ')[0]) && speech.boxShown(g)) shown = true;
        return sleep();
      };
      const next = p.next!;
      p.next = () => {
        if (waitsToGoOn(g) && speech.waitsForKey(g) && p.log.includes(c.versed.split(' ')[0]) && pressedAt < 0) pressedAt = said.length;
        return next();
      };
      await ranOut(useItem(g, use, 'stones'));
      expect(said).not.toContain(c.versed);
      expect(p.log.replace(/\s+/g, ' ')).toContain(c.versed.replace(/\s+/g, ' '));
      expect(shown).toBe(true);
      // Its page read with A before the questions go on (the owner's, 2026-12-13).
      expect(pressedAt).toBeGreaterThan(-1);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('keeps it all in the log with the Dialog setting’s Log', async () => {
    const { g, p, said, use } = atCodex();
    g.inPlay = true;
    g.options.dialog = 'log';
    script(g, p, [...ALTAR, ...WORD, ...ALL.slice(0, 2)]);
    await ranOut(useItem(g, use, 'stones'));
    expect(said).toContain(c.word);
    expect(said).toContain(end.questions[1]);
  });
});

describe('the last answer wrong: where the party is sent (the owner’s, 2026-12-13)', () => {
  /** The party's square once sent out, answering `word` each time the infinity is asked. */
  const sentFor = async (word: string, rules: 'story' | 'classic' = 'story', cls = 3): Promise<[number, number, number]> => {
    const { g, p, use } = atCodex();
    g.options.rules = rules;
    g.s.members[0].cls = cls;
    const tries = rules === 'classic' ? 1 : 3;
    script(g, p, [...ALTAR, ...WORD, ...ALL, Pad.A, ...Array<string>(tries).fill(word)]);
    await useItem(g, use, 'stones').catch((e: unknown) => {
      if (!(e instanceof Error && /ran out of keys/.test(e.message))) throw e;
    });
    return [g.s.location, g.s.x, g.s.y];
  };
  const returns = data.exe.end.returns;

  it('sends Mondain to the volcanic isle, at the Abyss’s mouth', async () => {
    expect(await sentFor('Mondain')).toEqual([0, ...returns[12]]);
  });

  it('sends Home to where the game began: the start of the Avatar’s virtue (their class)', async () => {
    for (const cls of [0, 3, 7]) expect(await sentFor('Home', 'story', cls), `class ${cls}`).toEqual([0, ...returns[cls]]);
  });

  it('says, sent Home or to Mondain, that the party missed something, waiting for a key; through a moongate', async () => {
    const EMPTY = 'You feel... empty inside, that you missed something...';
    for (const word of ['Home', 'Mondain', 'Sosaria']) {
      const { g, p, said, use } = atCodex();
      g.options.rules = 'story';
      const heard: string[] = [];
      p.sound.named = (name) => (heard.push(`${name} ${g.s.location}`), Promise.resolve());
      let waited = false;
      script(g, p, [...ALTAR, ...WORD, ...ALL, Pad.A, word, word, word]);
      const next = p.next!;
      p.next = () => {
        if (waitsToGoOn(g) && said.at(-1)?.trim() === EMPTY) waited = true;
        return next();
      };
      await useItem(g, use, 'stones').catch((e: unknown) => {
        if (!(e instanceof Error && /ran out of keys/.test(e.message))) throw e;
      });
      const away = word !== 'Sosaria';
      expect(said.at(-1)?.trim() === EMPTY, word).toBe(away);
      expect(waited, word).toBe(away);
      // The gate's sound as the party stands in Britannia again, Home or Mondain (the owner's, 2026-12-13).
      expect(heard.includes('moongate 0'), word).toBe(away);
    }
  });

  it('sends the rest beside Lord British’s castle, as 1985', async () => {
    for (const word of ['Sosaria', 'Karma', 'Eternity']) expect(await sentFor(word), word).toEqual([0, ...returns[11]]);
  });
});

describe('the ending’s sounds (the owner’s, 2026-12-13)', () => {
  /** The Codex's effects asked for, in order. */
  const heard = (p: ReturnType<typeof atCodex>['p']): string[] => {
    const names: string[] = [];
    p.sound.named = (name, arg) => (name.startsWith('codex') && names.push(arg === undefined ? name : `${name} ${arg}`), Promise.resolve());
    return names;
  };

  it('sounds each right answer with its own sound (Remastered), and each wrong one (any look)', async () => {
    for (const look of ['remastered', 'classic'] as const) {
      const { g, p, use } = atCodex();
      if (look === 'classic') g.options.tileSet = 'original';
      const names = heard(p);
      script(g, p, [...ALTAR, ...WORD, ALL[0], ALL[1], 'Truth', 'Truth', 'Truth']);
      await useItem(g, use, 'stones').catch((e: unknown) => {
        if (!(e instanceof Error && /ran out of keys/.test(e.message))) throw e;
      });
      // Each right answer its own sound, by the answer (soundMap.ts codexFlash); the fire no more (the owner's, 2026-12-13).
      const right = look === 'remastered' ? ['codexFlash 0', 'codexFlash 1'] : [];
      // Remastered: the key's flash, passage granted, with the twister's rush (the owner's, 2026-12-13).
      const key = look === 'remastered' ? ['codexKey'] : [];
      expect(names, look).toEqual(['codexVoice', ...key, ...right, 'codexWrong', 'codexWrong', 'codexWrong']);
    }
  });

  it('sounds a wrong Word', async () => {
    const { g, p, use } = atCodex();
    const names = heard(p);
    script(g, p, [...ALTAR, 'amo', 'ver', 'cor']);
    await ranOut(useItem(g, use, 'stones'));
    expect(names).toEqual(['codexVoice', 'codexWrong']);
  });
});

describe('the vision in the stars (Remastered)', () => {
  const RIGHT = (): (string | number)[] => [...ALTAR, ...WORD, ...ALL, Pad.A, 'Infinity'];
  const remasteredOn = (g: ReturnType<typeof atCodex>['g']): void => {
    g.options.tileSet = 'standard';
    g.options.tiles = 'modern-pc';
  };
  it('asks the eleven without “The voice asks:” in the log, the classic look keeping it', async () => {
    for (const look of ['remastered', 'classic'] as const) {
      const { g, p, said, use } = atCodex();
      if (look === 'remastered') remasteredOn(g);
      else g.options.tileSet = 'original';
      script(g, p, [...ALTAR, ...WORD, ...ALL.slice(0, 3)]);
      await ranOut(useItem(g, use, 'stones'));
      expect(said.filter((t) => t === c.asks).length, look).toBe(look === 'remastered' ? 0 : 4);
      expect(said, look).toContain(end.questions[2]);
    }
  });

  /** The events the ending tells the screen's overlay. */
  const told = (p: ReturnType<typeof atCodex>['p']): CodexStarsEvent[] => {
    const events: CodexStarsEvent[] = [];
    p.fx.codexStars = (e) => void events.push(e);
    return events;
  };

  it('starts after the Word, steps at each answer with the strokes so far, turns to the story page at the return home', async () => {
    vi.stubGlobal('location', { reload: vi.fn() });
    try {
      const { g, p, said, use } = atCodex();
      remasteredOn(g);
      const events = told(p);
      // What had been said when the story page came: the voice's six pages, not yet the return home.
      let saidAtEnd: string[] = [];
      // The time slept between the fade to black and the story page: the black settled first.
      let sinceFade: number | null = null;
      const sleep = p.sleep.bind(p);
      p.sleep = async (ms?: number) => {
        if (sinceFade !== null) sinceFade += ms ?? 0;
        return sleep();
      };
      let slept = -1;
      p.fx.codexStars = (e) => {
        if (e.kind === 'fade') sinceFade = 0;
        if (e.kind === 'story') [saidAtEnd, slept] = [[...said], sinceFade ?? -1];
        events.push(e);
      };
      script(g, p, [...RIGHT(), ...Array<number>(11).fill(Pad.A)]);
      await ranOut(useItem(g, use, 'stones'));
      expect(events.map((e) => e.kind).filter((k) => k !== 'shake' && k !== 'key')).toEqual([
        'start',
        'keyFlash',
        ...Array<string>(11).fill('answer'),
        'whole',
        'infinity',
        'fade',
        // The return home a story page (the owner's, 2026-12-13); the vision ended only as the game goes to the title.
        'story',
        'end',
      ]);
      expect(slept).toBeGreaterThanOrEqual(FADE_MS + FADE_HOLD_MS);
      // The story page by the page of the return home, the stone circle on it.
      expect(saidAtEnd).toContain(end.ending[VOICE_PAGES_SEEN - 1]);
      expect(saidAtEnd).not.toContain(end.ending[VOICE_PAGES_SEEN]);
      events
        .filter((e) => e.kind === 'answer')
        .forEach((e, q) => {
          if (e.kind !== 'answer') return;
          expect(e.q).toBe(q);
          const want = new Uint8Array(176 * 176);
          for (const name of end.pictures.slice(0, q + 1))
            viewMask(readPicture(data.files, name, 'ega')).forEach((v, at) => (want[at] |= v));
          expect(e.strokes).toEqual(want);
        });
      const inf = events.find((e) => e.kind === 'infinity')!;
      if (inf.kind !== 'infinity') throw new Error('no infinity');
      expect(inf.outline).toEqual(viewMask(readPicture(data.files, end.symbol, 'ega')));
      expect(inf.interior).toEqual(interiorOf(inf.outline, 176, 176));
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('ends the vision when a question is failed', async () => {
    const { g, p, use } = atCodex();
    remasteredOn(g);
    const events = told(p);
    const wrong = ALL[3];
    script(g, p, [...ALTAR, ...WORD, ...ALL.slice(0, 2), wrong, wrong, wrong]);
    await useItem(g, use, 'stones');
    expect(events.map((e) => e.kind).filter((k) => k !== 'key' && k !== 'keyFlash')).toEqual(['start', 'answer', 'answer', 'end']);
  });

  it('draws a plain stone wall behind the key, untinted, not the corridor (the owner’s, 2026-12-13)', async () => {
    const { g, p, use } = atCodex();
    remasteredOn(g);
    g.remastered = testCorridor();
    let started = false;
    const tints: number[] = [];
    p.fx.codexStars = (e) => void (started ||= e.kind === 'start');
    p.fx.dungeonTint = (n) => void (started && tints.push(n));
    script(g, p, [...ALTAR, ...WORD]);
    await ranOut(useItem(g, use, 'stones'));
    expect(tints.length).toBeGreaterThan(0);
    expect(new Set(tints)).toEqual(new Set([0]));
  });

  it('waits for a key after the darkness, the key used and passage granted, in Remastered (the owner’s, 2026-12-13)', async () => {
    const { g, p, said, use } = atCodex();
    remasteredOn(g);
    const waited: string[] = [];
    script(g, p, [...ALTAR, ...WORD]);
    const next = p.next!;
    p.next = () => {
      if (!g.menuShown && said.length) waited.push(said.at(-1)!);
      return next();
    };
    await ranOut(useItem(g, use, 'stones'));
    expect(waited.slice(0, 3)).toEqual([c.darkness, c.useKey, c.granted]);
  });

  it('flashes the lit key for a second once passage is granted, then it is gone (the owner’s, 2026-12-13)', async () => {
    const { g, p, use } = atCodex();
    remasteredOn(g);
    const seen: string[] = [];
    let since: number | null = null;
    const sleep = p.sleep.bind(p);
    p.sleep = async (ms?: number) => {
      if (since !== null) since += ms ?? 0;
      return sleep();
    };
    p.fx.codexStars = (e) => {
      if (e.kind === 'keyFlash') [since, seen[seen.length]] = [0, 'flash'];
      if (e.kind === 'key' && e.n === 0 && since !== null) seen.push(`gone ${since}`);
    };
    script(g, p, [...ALTAR, ...WORD]);
    await ranOut(useItem(g, use, 'stones'));
    expect(seen).toEqual(['flash', `gone ${KEY_FLASH_MS}`]);
  });

  it('puts a door in the stone as passage is granted, the plain wall before (the owner’s, 2026-12-13)', async () => {
    const { g, p, said, use } = atCodex();
    remasteredOn(g);
    g.remastered = testCorridor();
    // The face ahead each time the stone is drawn (9 a wall's, 13 a door's), and how far the voice had got.
    const faces: string[] = [];
    const image = p.fx.image.bind(p.fx);
    p.fx.image = (res, i, ...rest) => {
      if (rest[3] === 'dungeon' && rest[0] === 40) faces.push(`${i}${said.includes(c.granted) ? ' granted' : ''}`);
      image(res, i, ...rest);
    };
    script(g, p, [...ALTAR, ...WORD]);
    await ranOut(useItem(g, use, 'stones'));
    const first = faces.findIndex((f) => f.startsWith('13'));
    expect(first).toBeGreaterThan(0);
    expect(faces.slice(0, first).every((f) => f === '9')).toBe(true);
    expect(faces.slice(first).every((f) => f.startsWith('13'))).toBe(true);
    expect(faces.at(-1)).toBe('13 granted');
  });

  it('begins at the Key of Three Parts, an arm lit at each syllable said, the arms gone as the questions begin', async () => {
    const { g, p, use } = atCodex();
    remasteredOn(g);
    const events: CodexStarsEvent[] = [];
    let menuAtStart: string | null | undefined;
    p.fx.codexStars = (e) => {
      if (e.kind === 'start') menuAtStart = g.menuShown?.title ?? null;
      events.push(e);
    };
    script(g, p, [...ALTAR, ...WORD]);
    await ranOut(useItem(g, use, 'stones'));
    // Begun before the Word is asked: the key over the corridor.
    expect(events[0].kind).toBe('start');
    expect(menuAtStart).toBeNull();
    const arms = keyArms(viewMask(readPicture(data.files, end.pictures[11], 'ega')));
    const keys = events.flatMap((e) => (e.kind === 'key' ? [e] : []));
    expect(keys.map((e) => e.n)).toEqual([1, 2, 3, 0]);
    keys.slice(0, 3).forEach((e, k) => {
      const want = new Uint8Array(176 * 176);
      arms.slice(0, k + 1).forEach((a) => a.forEach((v, i) => (want[i] |= v)));
      expect(e.lit).toEqual(want);
    });
  });

  it('puts the key’s arms out at a wrong Word, and ends the vision when the Word is refused', async () => {
    const { g, p, use } = atCodex();
    remasteredOn(g);
    const events = told(p);
    script(g, p, [...ALTAR, 'cor', 'amo', 'ver', 'cor', 'amo', 'ver', 'cor', 'amo', 'ver']);
    await useItem(g, use, 'stones');
    const once = ['key 1', 'key 2', 'key 3', 'key 0'];
    expect(events.map((e) => (e.kind === 'key' ? `key ${e.n}` : e.kind))).toEqual(['start', ...once, ...once, ...once, 'end']);
  });

  it('hides it under the Pause menu and brings it back on Resume', async () => {
    const { g, p } = atCodex();
    remasteredOn(g);
    const events = told(p);
    script(g, p, [Pad.A, 'Use stones', ...ALTAR, ...WORD, ...ALL.slice(0, 5), Pad.Start, 'Resume']);
    await ranOut(new U4Play(g).run());
    expect(
      events.filter((e) => e.kind !== 'key' && e.kind !== 'keyFlash').map((e) => (e.kind === 'hidden' ? `hidden ${e.on}` : e.kind)),
    ).toEqual(['start', ...Array<string>(5).fill('answer'), 'hidden true', 'hidden false', 'end']);
  });

  it('lets no closed menu’s box stand: none is left when an answer is shown (its words redrawn over the stars)', async () => {
    const { g, p } = atCodex();
    remasteredOn(g);
    let box: [number, number, number, number] | null = null;
    let boxes = 0;
    p.draw.chromeBox = (r) => {
      box = r;
      if (r) boxes++;
    };
    const atAnswers: ([number, number, number, number] | null)[] = [];
    p.fx.codexStars = (e) => void (e.kind === 'answer' && atAnswers.push(box));
    script(g, p, [Pad.A, 'Use stones', ...ALTAR, ...WORD, ...ALL.slice(0, 3)]);
    await ranOut(new U4Play(g).run());
    expect(boxes).toBeGreaterThan(3);
    expect(atAnswers).toEqual([null, null, null]);
  });

  it('ends the vision when the Look is changed from Remastered at the Pause menu', async () => {
    const { g, p } = atCodex();
    remasteredOn(g);
    const events = told(p);
    script(g, p, [Pad.A, 'Use stones', ...ALTAR, ...WORD, ...ALL.slice(0, 2), Pad.Start, 'Resume']);
    const next = p.next!;
    p.next = () => {
      if (g.menuShown?.title === 'Paused') g.options.tiles = 'pc-ega';
      return next();
    };
    await ranOut(new U4Play(g).run());
    expect(
      events.filter((e) => e.kind !== 'key' && e.kind !== 'keyFlash').map((e) => (e.kind === 'hidden' ? `hidden ${e.on}` : e.kind)),
    ).toEqual(['start', 'answer', 'answer', 'hidden true', 'end']);
  });

  it('speaks the six pages right of the infinity, each a line lower than the last, from the top (the owner’s, 2026-12-13)', async () => {
    vi.stubGlobal('location', { reload: vi.fn() });
    try {
      const { g, p, use } = atCodex();
      remasteredOn(g);
      [g.inPlay, g.options.dialog] = [true, 'play'];
      let shown = false;
      p.fx.codexStars = (e) => void (e.kind === 'infinity' && (shown = true));
      const boxes: { left: number; top: number; width: number; height: number }[] = [];
      script(g, p, [...RIGHT(), ...Array<number>(11).fill(Pad.A)]);
      const next = p.next!;
      p.next = () => {
        if (!speech.waitsForKey(g)) return next();
        const b = speech.boxShown(g);
        if (shown && b) boxes.push(b);
        return Pad.A;
      };
      await ranOut(useItem(g, use, 'stones')).catch(() => {});
      const six = boxes.slice(0, 6);
      expect(six.map((b) => b.top)).toEqual([1, 2, 3, 4, 5, 6]);
      // Right of the view (24 columns), on the screen (40), clear of its edge.
      for (const b of six) {
        expect(b.left).toBe(24);
        expect(b.left + b.width).toBeLessThanOrEqual(39);
        expect(b.top + b.height).toBeLessThanOrEqual(24);
      }
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('lays the screen out again under the stars once the pages beside the infinity are read: their boxes ate the frame (the owner’s, 2026-12-13)', async () => {
    vi.stubGlobal('location', { reload: vi.fn() });
    try {
      const { g, p, use } = atCodex();
      remasteredOn(g);
      [g.inPlay, g.options.dialog] = [true, 'play'];
      const seen: string[] = [];
      let pages = 0;
      g.play = { ...g.play, relayout: () => (seen.push(`relayout after ${pages}`), Promise.resolve()) };
      p.fx.codexStars = (e) => void (e.kind === 'fade' && seen.push('fade'));
      script(g, p, [...RIGHT(), ...Array<number>(11).fill(Pad.A)]);
      const next = p.next!;
      p.next = () => {
        if (!speech.waitsForKey(g)) return next();
        if (speech.boxShown(g)?.left === 24) pages++;
        return Pad.A;
      };
      await ranOut(useItem(g, use, 'stones')).catch(() => {});
      expect(seen.slice(0, 2)).toEqual(['relayout after 6', 'fade']);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('hides the log’s words under the infinity where the voice speaks in its box, not where they are its (the owner’s, 2026-12-13)', async () => {
    vi.stubGlobal('location', { reload: vi.fn() });
    try {
      for (const play of [true, false]) {
        const { g, p, use } = atCodex();
        remasteredOn(g);
        if (play) [g.inPlay, g.options.dialog] = [true, 'play'];
        let quiet: boolean | undefined;
        p.fx.codexStars = (e) => void (e.kind === 'infinity' && (quiet = e.quietLog));
        script(g, p, [...RIGHT(), ...Array<number>(11).fill(Pad.A)]);
        if (play) readsPages(g, p);
        await ranOut(useItem(g, use, 'stones')).catch(() => {});
        expect(quiet).toBe(play);
      }
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('hides the log from the din’s question through the Infinity question, and on through its flash into the infinity where it is right, where the voice speaks in its box (the owner’s, 2026-12-13)', async () => {
    vi.stubGlobal('location', { reload: vi.fn() });
    try {
      for (const last of ['Infinity', 'Home'] as const) {
        for (const play of [true, false]) {
          const { g, p, said, use } = atCodex();
          remasteredOn(g);
          g.options.rules = 'story';
          if (play) [g.inPlay, g.options.dialog] = [true, 'play'];
          const seen: string[] = [];
          p.fx.codexStars = (e) => {
            if (e.kind === 'quietLog') seen.push(`quiet ${e.on}${said.includes(c.notUniverse) ? ' after' : ''}`);
            if (e.kind === 'whole') seen.push('whole');
            if (e.kind === 'infinity') seen.push(`infinity ${e.quietLog}`);
          };
          const ask = Array<string>(last === 'Home' ? 3 : 1).fill(last);
          // The din's page read with A: the log's wait, or the box's (readsPages).
          script(g, p, [...ALTAR, ...WORD, ...ALL, ...(play ? [] : [Pad.A]), ...ask, ...Array<number>(11).fill(Pad.A)]);
          if (play) readsPages(g, p);
          await ranOut(useItem(g, use, 'stones')).catch(() => {});
          const why = `${last}, ${play ? 'Play' : 'Log'}`;
          if (!play)
            expect(
              seen.filter((s) => s.startsWith('quiet')),
              why,
            ).toEqual([]);
          // Right, the log not back for the flash's blink: kept hidden till the infinity's own quiet takes it over.
          else expect(seen, why).toEqual(last === 'Infinity' ? ['quiet true', 'whole', 'infinity true'] : ['quiet true', 'quiet false']);
        }
      }
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('tells the return home as a story page: its pages beside the view, from the top, a line lower each, the log hidden (the owner’s, 2026-12-13)', async () => {
    vi.stubGlobal('location', { reload: vi.fn() });
    try {
      for (const play of [true, false]) {
        const { g, p, said, use } = atCodex();
        remasteredOn(g);
        if (play) [g.inPlay, g.options.dialog] = [true, 'play'];
        let story: boolean | null = null;
        p.fx.codexStars = (e) => void (e.kind === 'story' && (story = e.quietLog));
        const tops: number[] = [];
        const look = (): void => {
          const b = speech.boxShown(g);
          if (story !== null && b && b.top !== tops.at(-1)) {
            expect(b.left, 'beside the view').toBe(24);
            tops.push(b.top);
          }
        };
        script(g, p, [...RIGHT(), ...Array<number>(11).fill(Pad.A)]);
        const next = p.next!;
        p.next = () => {
          look();
          return speech.waitsForKey(g) ? Pad.A : next();
        };
        await ranOut(useItem(g, use, 'stones')).catch(() => {});
        expect(story, play ? 'Play' : 'Log').toBe(play);
        // The vertigo, the stone circle's pages, and the congratulations.
        const pages = end.ending.length - VOICE_PAGES_SEEN + 1;
        if (play) expect(tops).toEqual(Array.from({ length: pages }, (_, i) => 1 + i));
        else expect(said).toContain(end.ending.at(-1));
      }
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('turns the Codex to the infinity under Infinity’s white, at its peak, the ending’s shakes after (the owner’s, 2026-12-13)', async () => {
    vi.stubGlobal('location', { reload: vi.fn() });
    try {
      const { g, p, use } = atCodex();
      remasteredOn(g);
      const seen: string[] = [];
      let sinceWhite: number | null = null;
      const sleep = p.sleep.bind(p);
      p.sleep = async (ms?: number) => {
        if (sinceWhite !== null) sinceWhite += ms ?? 0;
        return sleep();
      };
      p.fx.codexStars = (e) => {
        if (e.kind === 'whole') sinceWhite = 0;
        if (e.kind === 'infinity') seen.push(`infinity ${sinceWhite}`);
        else if (sinceWhite !== null && e.kind === 'shake' && seen.length === 0) seen.push('shake');
      };
      script(g, p, [...RIGHT(), ...Array<number>(11).fill(Pad.A)]);
      await ranOut(useItem(g, use, 'stones'));
      expect(seen).toEqual([`infinity ${WHITE_PEAK_MS}`]);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('shakes the stars with the view: twice at the rumble, four times at the end, put back after each', async () => {
    vi.stubGlobal('location', { reload: vi.fn() });
    try {
      const { g, p, use } = atCodex();
      remasteredOn(g);
      const events = told(p);
      script(g, p, [...RIGHT(), ...Array<number>(11).fill(Pad.A)]);
      await ranOut(useItem(g, use, 'stones'));
      const shakes = events.flatMap((e) => (e.kind === 'shake' ? [e.dy] : []));
      expect(shakes.filter((dy) => dy !== 0)).toEqual(
        Array<number[]>(6 * 4)
          .fill([-2, 2])
          .flat(),
      );
      expect(shakes.at(-1)).toBe(0);
      // Each step put back: no two moves without a return between.
      shakes.forEach((dy, i) => {
        if (dy !== 0) expect(shakes[i + 1]).toBe(0);
      });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('sends nothing in any look but Remastered', async () => {
    vi.stubGlobal('location', { reload: vi.fn() });
    try {
      for (const [tileSet, tiles] of [
        ['original', 'modern-pc'],
        ['standard', 'pc-ega'],
      ] as const) {
        const { g, p, use } = atCodex();
        g.options.tileSet = tileSet;
        g.options.tiles = tiles;
        const events = told(p);
        script(g, p, [...RIGHT(), ...Array<number>(11).fill(Pad.A)]);
        await ranOut(useItem(g, use, 'stones'));
        expect(events, `${tileSet} ${tiles}`).toEqual([]);
      }
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
