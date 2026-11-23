import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { counted, fitLine } from '../../src/u4/game/playList.ts';

/**
 * The pilot bot (tools/pilot/u4/bot.js) finds A's lines by their labels: the counts the lines carry now (playList.ts
 * counted, fitted to the box by fitLine) must still be found - "Ignite torch (x5)", "Pick lock east x12".
 */

const bot = readFileSync(new URL('../../tools/pilot/u4/bot.js', import.meta.url), 'utf8');

/** The regexp literal the bot's line holding `marker` gives dCmd (between `dCmd(/` and `/)`). */
function literal(marker: string): RegExp {
  const line = bot.split('\n').find((l) => l.includes(marker))!;
  const src = line.slice(line.indexOf('dCmd(/') + 6, line.lastIndexOf('/)'));
  return new RegExp(src);
}

/** The bot's Jimmy pattern, its way given. */
function jimmy(way: string): RegExp {
  const line = bot.split('\n').find((l) => l.includes('(Jimmy|Pick lock)'))!;
  const src = line.slice(line.indexOf('new RegExp(`') + 12, line.lastIndexOf('`)'));
  return new RegExp(src.replace('${DIR_WORD[dir]}', way).replace(/\\\\/g, '\\'));
}

describe("the pilot's patterns for A's counted lines", () => {
  it('finds Ignite torch with its count, fitted or not', () => {
    const re = literal('dCmd(/^Ignite torch');
    for (const n of [0, 5, 12, 999]) expect(re.test(fitLine(counted('Ignite torch', n), 18)), String(n)).toBe(true);
  });

  it('finds Jimmy and Pick lock with the keys counted, fitted or not', () => {
    for (const verb of ['Jimmy', 'Pick lock'])
      for (const n of [0, 2, 12])
        for (const width of [16, 18]) {
          const label = fitLine(counted(`${verb} (east)`, n), width);
          expect(jimmy('east').test(label), label).toBe(true);
          expect(jimmy('west').test(label), label).toBe(false);
        }
  });
});
