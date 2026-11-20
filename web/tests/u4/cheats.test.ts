import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { addWord, cheatsMenu } from '../../src/u4/game/cheats.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { keys } from '../helpers.ts';
import { data, memoryStore, party } from './magicHelpers.ts';
import { script } from './menuScript.ts';

/** Ultima IV's Cheats page (plan 9d): Add word alone, Ultima V's line and words. */

beforeEach(() => {
  memoryStore();
  useLexicon(u4Lexicon(data));
});
afterEach(() => {
  useStore();
  useLexicon(null);
});

const ranOut = (play: Promise<unknown>) => expect(play).rejects.toThrow(/ran out of keys/);
const flat = (s: string): string => s.replace(/\s+/g, '');

/** The letter picker's keys by pad (menu.ts letterPicker: four rows of letters, then Space, Del, Done, Cancel), Done last. */
function picked(word: string): number[] {
  const rows = ['ABCDEFGHIJK', 'LMNOPQRSTUV', 'WXYZ0123456', '789.,!?-\'"*', '0123'];
  const out: number[] = [];
  let [r, c] = [0, 0];
  const go = (row: number, col: number): void => {
    while (r !== row) {
      out.push(K.Down);
      r = (r + 1) % rows.length;
      c = Math.min(c, rows[r].length - 1);
    }
    while (c !== col) {
      out.push(K.Right);
      c = (c + 1) % rows[r].length;
    }
    out.push(Pad.A);
  };
  for (const ch of word) {
    const row = rows.findIndex((x, i) => i < 4 && x.includes(ch));
    go(row, rows[row].indexOf(ch));
  }
  go(4, 2); // Done
  return out;
}

describe('the Cheats page', () => {
  it('is on the Pause menu after Settings, and adds the Word by pad: its three syllables heard', async () => {
    const { g, p } = party(1);
    const seen = script(g, p, [Pad.Start, 'Cheats', 'Add word', ...picked('VERAMOCOR'), Pad.A, Pad.B, Pad.B]);
    await ranOut(new U4Play(g).run());
    const paused = seen.find((m) => m.title === 'Paused')!;
    expect(paused.labels.slice(paused.labels.indexOf('Settings'), paused.labels.indexOf('Settings') + 3)).toEqual([
      'Settings',
      'Cheats',
      'Save game',
    ]);
    expect(seen.find((m) => m.title === 'Cheats')!.labels).toEqual(['Add word']);
    expect(g.words.knows('veramocor')).toBe(true);
    expect([...g.journal.syllables].sort()).toEqual([0, 1, 2]);
    expect(flat(p.log)).toContain(flat('Known now: veramocor.'));
  });

  it('adds infinity whole, then offered whole at the Codex', () => {
    const { g } = party(1);
    expect(flat(addWord(g, 'INFINITY'))).toContain(flat('Known now: infinity.'));
    expect(g.words.forStub(data.exe.codex.infinity, true)).toBe('infinity');
  });

  it('answers as Ultima V’s: nobody answers, known already, no word', () => {
    const { g } = party(1);
    expect(addWord(g, 'XYZZY')).toBe('Nobody in Britannia answers to xyzzy.');
    expect(addWord(g, 'vera')).toBe('Nobody in Britannia answers to vera.');
    expect(addWord(g, 'Honesty')).toBe('honesty is known already.');
    expect(addWord(g, '  ')).toBe('No word added.');
    expect(g.journal.syllables).toEqual([]);
  });

  it('takes the Word and infinity whole only: none of their likes is learnt from what is heard', () => {
    const { g } = party(1);
    for (const w of ['infinite', 'veranda', 'veramo', 'infinitely']) expect(g.words.learn(g, w), w).toBe(0);
    expect(g.words.learn(g, 'He said infinity.')).toBe(1);
  });

  it('takes a word typed on a keyboard in Keyboard input', async () => {
    const { g, p } = party(1);
    g.options.input = 'letters';
    script(g, p, ['Add word', ...keys('infinity'), K.Enter, Pad.A, Pad.B]);
    await cheatsMenu(g);
    expect(g.words.knows('infinity')).toBe(true);
  });
});
