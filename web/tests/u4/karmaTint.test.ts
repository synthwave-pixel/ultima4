import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { useStore } from '../../src/game/keyStore.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import type { Rules } from '../../src/game/settings.ts';
import { Colour } from '../../src/ui/colours.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { MISFORTUNES, misfortune, movedSince, movesMark, paid, syncEighths, wrong } from '../../src/u4/game/karma/engine.ts';
import { buildSources } from '../../src/u4/game/karma/sources.ts';
import { logMark } from '../../src/u4/game/karma/tint.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { FakePlatform } from '../helpers.ts';
import { u4Files } from './helpers.ts';
import { memoryStore } from './magicHelpers.ts';

const data = loadU4Data(u4Files());
beforeAll(() => {
  useLexicon(u4Lexicon(data));
  memoryStore();
});
afterAll(() => useStore());

type Cells = { ch: string; fg: number; font: number }[][];

function game(rules: Rules): { g: U4Game; say: (t: string) => void } {
  const g = new U4Game(data, new FakePlatform());
  g.options.rules = rules;
  syncEighths(g);
  g.text.select(2);
  return { g, say: (t) => g.print(`${t}\n`) };
}

/** The ink of the first cell of each log row holding `needle`'s first word, by row text. */
function inkOf(g: U4Game, needle: string): number[] {
  const cells = (g.text as unknown as { cells: Cells }).cells;
  const out: number[] = [];
  for (const row of cells) {
    const text = row.map((c) => c.ch).join('');
    const at = text.indexOf(needle);
    if (at >= 0) out.push(row[at].fg);
  }
  return out;
}

describe('the misfortune lines (karma/engine.ts misfortune)', () => {
  it('says the humbled line once in Story, tinted blue, the act’s own words untinted', () => {
    const { g, say } = game('story');
    g.print('Thou art robbed!\n');
    misfortune(g, 'a:robbed', say);
    misfortune(g, 'a:robbed', say);
    expect(inkOf(g, 'You feel... humbled.')).toEqual([Colour.virtueUp]);
    expect(inkOf(g, 'Thou art robbed!')).toEqual([Colour.brightWhite]);
  });

  it('says the selfless line for the Sacrifice acts', () => {
    const { g, say } = game('modern');
    misfortune(g, 'a:poisoned', say);
    expect(inkOf(g, 'You feel... selfless.')).toEqual([Colour.virtueUp]);
  });

  it('names only real sources: every MISFORTUNES key is a source id of the table', () => {
    const ids = buildSources(data).byId;
    const keys = [...MISFORTUNES.keys()];
    expect(keys.length).toBeGreaterThan(0);
    expect(keys.filter((id) => !ids.has(id))).toEqual([]);
  });

  it('counts its own rise in no move: the act’s words, tinted by movedSince, are not tinted by it', () => {
    const { g, say } = game('story');
    const before = movesMark(g);
    misfortune(g, 'a:fled', say);
    expect(g.karma.done).toContain('a:fled');
    expect(movedSince(g, before)).toBe(0);
  });

  it('says nothing in Classic, but the record keeps the act', () => {
    const { g, say } = game('classic');
    misfortune(g, 'a:robbed', say);
    expect(inkOf(g, 'You feel')).toEqual([]);
    expect(g.karma.done).toContain('a:robbed');
  });
});

describe('paid (karma/engine.ts)', () => {
  it('tints the words since the mark blue when the meter rose', () => {
    const { g, say } = game('story');
    g.print('Before\n');
    const since = logMark(g);
    g.print('The words\n');
    paid(g, 'a:slept', say, since);
    expect(inkOf(g, 'The words')).toEqual([Colour.virtueUp]);
    expect(inkOf(g, 'Before')).toEqual([Colour.brightWhite]);
  });

  it('leaves them when nothing was paid, or in Classic', () => {
    const a = game('story');
    const sa = logMark(a.g);
    a.g.print('Words\n');
    paid(a.g, 'a:nope', a.say, sa);
    expect(inkOf(a.g, 'Words')).toEqual([Colour.brightWhite]);
    const c = game('classic');
    const sc = logMark(c.g);
    c.g.print('Words\n');
    paid(c.g, 'a:slept', c.say, sc);
    expect(inkOf(c.g, 'Words')).toEqual([Colour.brightWhite]);
  });
});

describe('a wrong said (karma/engine.ts wrong, karma/remedy.ts wrongLine)', () => {
  it('logs a wrong with its virtue and remedy in one line, in the fall tint', () => {
    const { g, say } = game('story');
    const said: string[] = [];
    wrong(g, 'cheat', 'cheat', (t) => {
      said.push(t);
      say(t);
    });
    const honesty = data.exe.names[151];
    expect(said).toEqual([`${honesty} -2: Atone at the Shrine of ${honesty}`]);
    expect(inkOf(g, `${honesty} -2`)).toEqual([Colour.virtueDown]);
    // A wrong of three virtues: a line for each.
    const three: string[] = [];
    wrong(g, 'townChest', 'townChest', (t) => void three.push(t));
    expect(three.map((l) => l.slice(0, l.indexOf(':')))).toEqual([0, 3, 5].map((v) => `${data.exe.names[151 + v]} -6`));
  });

  it('says nothing of it in Classic, the record keeping the wrong', () => {
    const { g } = game('classic');
    const said: string[] = [];
    wrong(g, 'cheat', 'cheat', (t) => void said.push(t));
    expect(said).toEqual([]);
    expect(Object.keys(g.karma.debt[0])).toEqual(['cheat']);
  });
});
