/**
 * The log inside the frame (the owner's ruling, 2026-11-22): 1985 wrapped the log at the screen's fortieth column
 * (U4_UTIL.C u4_puts), where START.EGA's right border stands beside the party panel but not beside the log, so a long
 * line ran out past the border's column; the Enhanced screen's log did the same past its column's blue. The log wraps
 * a column short of the screen's edge now, in both interfaces: nothing drawn in column 39 beside it.
 */

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useStore } from '../../src/game/keyStore.ts';
import { logFit } from '../../src/u4/game/logFit.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { memoryStore, party } from './magicHelpers.ts';

beforeEach(memoryStore);
afterEach(() => useStore());

const LINE = 'A long line said in the log, every one of its words kept inside the frame';

describe('the log wraps inside the frame', () => {
  for (const [name, tileSet, top] of [
    ['Retro', 'original', 0x0c],
    ['Enhanced', 'standard', 0x0b],
  ] as const)
    it(`${name}: a long line wrapped at column 38, column 39 left to the frame`, async () => {
      const { g, p } = party(1);
      g.options.tileSet = tileSet;
      const play = new U4Play(g);
      await expect(play.run()).rejects.toThrow(/ran out of keys/);
      play.say(LINE);
      const rows = p.rows.slice(top, 0x18);
      expect(
        rows
          .map((r) => r[39])
          .join('')
          .trim(),
      ).toBe('');
      const lines = rows.map((r) => r.slice(0x18, 0x27).join('').trimEnd()).filter((r) => r !== '');
      expect(lines.every((l) => l.length <= 15)).toBe(true);
      // Its words whole and in order, a word to a line's end where the next would not fit.
      // (Said after the prompt, which stands before it: run's, the keys run out.)
      const said = lines
        .slice(lines.findIndex((l) => l.includes('A long')))
        .map((l) => (l[0] === '\x02' || l[0] === '\x10' ? l.slice(1) : l)); // the prompt: Enhanced's cap, Retro's arrow
      expect(said.join(' ')).toBe(LINE);
      expect(said[0]).toBe('A long line');
    });
});

describe('a word longer than the log is wide (logFit)', () => {
  it('breaks at its last hyphen that fits, or lets a closing mark go; words that fit, and spaced lines, as they are', () => {
    expect(logFit('Argh-Choke-Gasp!')).toBe('Argh-Choke-\nGasp!');
    expect(logFit('CONGRATULATIONS!\nThou hast')).toBe('CONGRATULATIONS\nThou hast');
    expect(logFit('Hmmm--No Effect!')).toBe('Hmmm--No Effect!');
    expect(logFit('Intelligence + 5')).toBe('Intelligence + 5');
    expect(logFit('\nShort words\n')).toBe('\nShort words\n');
    expect(logFit('Abcdefghijklmnopqrst')).toBe('Abcdefghijklmnopqrst'); // no place to break: as it is
  });

  it('leaves no word of AVATAR.EXE’s fountain or ending longer than the log, once fitted', () => {
    const { g } = party(1);
    const { end, dungeon } = g.data.exe;
    const texts = [...Object.values(dungeon.lines), ...end.congratulations, ...end.ending];
    const long = texts
      .map(logFit)
      .flatMap((t) => t.split(/\s+/))
      .filter((w) => w.length > 15);
    expect(long).toEqual([]);
  });
});
