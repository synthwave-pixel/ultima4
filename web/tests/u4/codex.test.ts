import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { enter } from '../../src/u4/game/town.ts';
import { ABYSS_MOUTH, useItem, type UseView } from '../../src/u4/game/use.ts';
import { inChamber } from '../../src/u4/game/codex.ts';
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
    expect(inOrder(said, [c.darkness, c.useKey, c.voice, c.word, 'veramocor', c.granted, c.asks])).toBe(true);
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
    expect(word.said.slice(-2)).toEqual(['coramover', c.notGranted]);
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
