import { describe, expect, it } from 'vitest';
import { DEFAULTS } from '../../src/game/settings.ts';
import { readTitleExe } from '../../src/u4/data/titleExe.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { gypsy, readingFor, type Question } from '../../src/u4/game/newGame.ts';
import { parseU4, restoreU4, serializeU4 } from '../../src/u4/game/saves.ts';
import { FakePlatform } from '../helpers.ts';
import { u4Files } from './helpers.ts';

const files = u4Files();
const t = readTitleExe(files.get('TITLE.EXE'));
const seeded = (seed: number) => (n: number) => (seed = (seed * 1103515245 + 12345) % 2 ** 31) % n;

const newGame = (): U4Game => {
  const g = new U4Game(loadU4Data(files), new FakePlatform());
  g.options = { ...DEFAULTS };
  return g;
};

/** Seven questions as a reading leaves them: a < b, won one of the two, the winners' order as asked. */
const valid = (asked: Question[]): boolean =>
  asked.length === 7 && asked.every(({ a, b, won }) => Number.isInteger(a) && a >= 0 && a < b && b <= 7 && (won === a || won === b));

const ASKED: Question[] = [
  { a: 0, b: 3, won: 3 },
  { a: 1, b: 6, won: 1 },
  { a: 2, b: 5, won: 5 },
  { a: 4, b: 7, won: 7 },
  { a: 1, b: 3, won: 3 },
  { a: 5, b: 7, won: 5 },
  { a: 3, b: 5, won: 3 },
];

/**
 * The gypsy's seven questions in the export, for Ultima V's import to ask them again with the old answers chosen
 * (docs/u4-to-u5-transfer.md, "Beyond 1985"; Ultima V's request, 2026-12-19).
 */
describe("the gypsy's questions in the export", () => {
  it('both ways of a reading keep the seven questions asked', () => {
    const consulted = gypsy(t, (a, b) => ((a + b) % 2 === 0 ? a : b), seeded(7));
    const chosen = readingFor(t, 2, seeded(11));
    expect(valid(consulted.asked)).toBe(true);
    expect(valid(chosen.asked)).toBe(true);
    // Choose thy virtue: the virtue chosen wins every question it is in.
    expect(chosen.asked.filter((q) => q.a === 2 || q.b === 2).every((q) => q.won === 2)).toBe(true);
  });

  it('writes them as a top-level key, gypsy: { asked: [{ a, b, won }] }, in the order asked', () => {
    const g = newGame();
    g.gypsy = ASKED.map((q) => ({ ...q }));
    const d = serializeU4(g);
    expect(d.gypsy).toEqual({ asked: ASKED });
    expect(Object.keys(d.gypsy!.asked[0]).sort()).toEqual(['a', 'b', 'won']);
  });

  it('takes them up again with the save', () => {
    const g = newGame();
    g.gypsy = ASKED.map((q) => ({ ...q }));
    const text = JSON.stringify(serializeU4(g));
    const h = newGame();
    restoreU4(h, parseU4(text));
    expect(h.gypsy).toEqual(ASKED);
    expect(serializeU4(h).gypsy).toEqual({ asked: ASKED });
  });

  it('leaves the key out where there is no reading, and invents none for an older save', () => {
    const g = newGame();
    expect(g.gypsy).toBeNull();
    const old = serializeU4(g);
    expect('gypsy' in old).toBe(false);
    // An older save taken up over a game that had a reading: the old game's questions go with it.
    const h = newGame();
    h.gypsy = ASKED.map((q) => ({ ...q }));
    restoreU4(h, parseU4(JSON.stringify(old)));
    expect(h.gypsy).toBeNull();
    expect('gypsy' in serializeU4(h)).toBe(false);
  });

  it('drops a list that is not seven questions a reading could ask', () => {
    const bad: unknown[] = [
      { asked: ASKED.slice(0, 6) },
      { asked: ASKED.map((q, i) => (i === 2 ? { ...q, won: 0 } : q)) },
      { asked: ASKED.map((q, i) => (i === 0 ? { a: 3, b: 0, won: 3 } : q)) },
      { asked: ASKED.map((q, i) => (i === 4 ? { ...q, b: 8 } : q)) },
      { asked: 'seven' },
      [ASKED],
    ];
    for (const gypsyKey of bad) {
      const g = newGame();
      const d = { ...serializeU4(g), gypsy: gypsyKey };
      const h = newGame();
      restoreU4(h, parseU4(JSON.stringify(d)));
      expect(h.gypsy).toBeNull();
    }
  });
});
