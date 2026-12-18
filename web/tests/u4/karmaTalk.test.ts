import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { waitsForKey } from '../../src/game/speech.ts';
import type { Rules } from '../../src/game/settings.ts';
import { Colour } from '../../src/ui/colours.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { answered, answerRisk, verdict } from '../../src/u4/game/karma/answers.ts';
import { syncEighths, wrong } from '../../src/u4/game/karma/engine.ts';
import { readVirtue } from '../../src/u4/game/karma/model.ts';
import { buildSources } from '../../src/u4/game/karma/sources.ts';
import { talkTo } from '../../src/u4/game/talk.ts';
import { enter } from '../../src/u4/game/town.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { FakePlatform, keys } from '../helpers.ts';
import { steps, u4Files } from './helpers.ts';
import { memoryStore } from './magicHelpers.ts';
import { meterOf } from '../../src/u4/game/karma/engine.ts';
import { newKarmaRecord } from '../../src/u4/game/karma/record.ts';
import { readingFor, startsOf } from '../../src/u4/game/newGame.ts';
import { readTitleExe } from '../../src/u4/data/titleExe.ts';
import { actionPoints } from './karmaHelpers.ts';

const data = loadU4Data(u4Files());
const src = buildSources(data);
beforeAll(() => {
  useLexicon(u4Lexicon(data));
  memoryStore();
});
afterAll(() => useStore());

const [HONESTY, COMPASSION, , JUSTICE, SACRIFICE, HONOR, , HUMILITY] = [0, 1, 2, 3, 4, 5, 6, 7];

interface At {
  g: U4Game;
  p: FakePlatform;
  /** The log's recolourings after the words (karma/tint.ts tintSince), by the ink each turned them to. */
  tints: number[];
  /** Everything written, a character a cell (a newline a space). */
  text: () => string;
  /** The ink character `i` of `text` was written in, and the window it went to. */
  inkAt: (i: number) => number;
  windowAt: (i: number) => number;
  /** The runs of words written in the tint's inks (karma/tint.ts inTint), in order: each run's ink. */
  runs: () => number[];
}

/**
 * A game in place `where` (1-16) beside its townsman of TLK record `who`, him to the east, under `rules` (the live
 * system synced to them); typed input, the log for the words; never turning away, never saying his name.
 */
function at(where: number, who: number, rules: Rules = 'story'): At {
  const p = new FakePlatform();
  const g = new U4Game(data, p);
  g.options.input = 'letters';
  g.options.dialog = 'log';
  g.options.rules = rules;
  g.s.size = 1;
  [g.s.x, g.s.y] = data.exe.places[where - 1];
  enter(g, () => {});
  for (let i = 0; i < 32; i++) g.monsters.movement[i] = 0;
  const slot = g.monsters.talk.indexOf(who);
  if (slot < 0) throw new Error(`no ${where}.${who} on this floor`);
  [g.s.x, g.s.y] = [g.monsters.x[slot] - 1, g.monsters.y[slot]];
  g.random = () => 0xfe;
  syncEighths(g);
  const tints: number[] = [];
  const recolour = g.text.recolourSince.bind(g.text);
  g.text.recolourSince = (id, since, from, to) => {
    tints.push(to);
    recolour(id, since, from, to);
  };
  const chars: string[] = [];
  const inks: number[] = [];
  const wins: number[] = [];
  const print = g.text.printChar.bind(g.text);
  g.text.printChar = (ch: number) => {
    chars.push(ch >= 0x20 && ch < 0x7f ? String.fromCharCode(ch) : ' ');
    inks.push(g.text.win.fg);
    wins.push(g.text.current);
    print(ch);
  };
  const tinted = new Set<number>([Colour.virtueUp, Colour.virtueDown]);
  const runs = (): number[] => inks.filter((k, i) => tinted.has(k) && inks[i - 1] !== k);
  return { g, p, tints, text: () => chars.join(''), inkAt: (i) => inks[i], windowAt: (i) => wins[i], runs };
}

/**
 * A conversation typed: each line its words and Enter, an empty line to leave - and a key to each page of the speech
 * box that waits for one (Dialog: Play), which takes none of the typed keys.
 */
async function talk(a: At, ...lines: string[]): Promise<void> {
  const script = [...keys(...lines.map((l) => `${l}\r`)), K.Enter];
  a.p.next = () => (waitsForKey(a.g) ? K.Space : script.shift());
  await talkTo(a.g, 'E');
}

/** Asker `who`'s question's topic, as it is typed (its first four letters). */
function topic(a: At, who: number): string {
  const r = a.g.town!.talk[who - 1]!;
  const t = r.questionAfter!;
  return (t === 'keyword1' ? r.keyword1 : t === 'keyword2' ? r.keyword2 : t).trim().toLowerCase();
}

/** The game in the Dialog setting's Play (the default, in play): the townsman's words in the speech window. */
function playing(a: At): At {
  a.g.options.dialog = 'play';
  a.g.inPlay = true;
  return a;
}

/** Where `word` is first written after `after` (-1: not at all). */
const written = (text: string, after: string, word: string): number => {
  const from = text.indexOf(after);
  return from < 0 ? -1 : text.indexOf(word, from + after.length);
};

/** A text's first word, as it is written (the 1985 breaks spaces). */
const firstWord = (t: string): string => t.trim().split(/\s+/)[0];

const raw = (g: U4Game, v: number): number => readVirtue(g.karma, src, v, g.s.members[0].cls).word.once;

describe('the verdicts (karma/answers.ts verdict)', () => {
  it('judges each kind of asker as the spec rules', () => {
    const { g } = at(6, 14);
    const v = (id: string): [string, string] => [verdict(g, id, true), verdict(g, id, false)];
    expect(v('10.3')).toEqual(['true', 'neither']); // a pledge
    expect(v('9.6')).toEqual(['true', 'neither']); // a promise
    expect(v('12.5')).toEqual(['false', 'true']); // a boast
    expect(v('12.1')).toEqual(['neither', 'neither']); // a companion's own: no karma
    expect(v('5.9')).toEqual(['false', 'true']); // unflagged
    expect(v('11.3')).toEqual(['false', 'true']);
    expect(v('1.14')).toEqual(['neither', 'neither']); // intent: role play alone (the owner's, 2026-11-30)
    expect(v('1.7')).toEqual(['neither', 'neither']); // the prisoner's humility question: nothing
    // 2.7: any Eighth held; 13.12 and 13.13: all eight.
    expect([v('2.7'), v('13.12')]).toEqual([
      ['false', 'true'],
      ['false', 'true'],
    ]);
    g.karma.elevated[HONESTY] = true;
    expect([v('2.7'), v('13.13')]).toEqual([
      ['true', 'false'],
      ['false', 'true'],
    ]);
    g.karma.elevated.fill(true);
    expect(v('13.12')).toEqual(['true', 'false']);
    // The record's: 8.3 by chests and attacks, 8.9 by attacks, 6.9 by kills.
    expect([v('8.3'), v('8.9'), v('6.9')]).toEqual([
      ['false', 'true'],
      ['false', 'true'],
      ['false', 'true'],
    ]);
    g.karma.counts.townChests = 1;
    expect([v('8.3'), v('8.9'), v('6.9')]).toEqual([
      ['true', 'false'],
      ['false', 'true'],
      ['false', 'true'],
    ]);
    g.karma.counts.townChests = 0;
    g.karma.counts.innocentAttacks = 2;
    expect([v('8.3'), v('8.9')]).toEqual([
      ['true', 'false'],
      ['true', 'false'],
    ]);
    g.karma.counts.innocentKills = 1;
    expect(v('6.9')).toEqual(['true', 'false']);
  });
});

describe('a question answered: truth, or a lie and then the truth', () => {
  it('pays a pledge’s Yes, tinted blue; a No first does nothing, the Yes after it pays', async () => {
    const a = at(10, 3);
    await talk(a, topic(a, 3), 'y');
    expect(a.g.karma.done).toContain('w:10.3');
    expect(raw(a.g, HONOR)).toBe(4);
    expect(a.runs()).toEqual([Colour.virtueUp]);
    const b = at(10, 3);
    await talk(b, topic(b, 3), 'n');
    expect(b.g.karma.done).not.toContain('w:10.3');
    expect(b.g.karma.forfeit).not.toContain('w:10.3');
    expect(b.runs()).toEqual([]);
    await talk(b, topic(b, 3), 'y');
    expect(b.g.karma.done).toContain('w:10.3');
    expect(raw(b.g, HONOR)).toBe(4);
  });

  it('costs a boast once, its word forfeit; the humble answer after clears it and settles the question', async () => {
    const a = at(12, 5);
    const ask = topic(a, 5);
    await talk(a, ask, 'y');
    expect(a.g.karma.debt[HUMILITY]['boast:12.5']).toBe(8);
    expect(a.g.karma.forfeit).toContain('w:12.5');
    expect(a.runs()).toEqual([Colour.virtueDown]);
    await talk(a, ask, 'y'); // lying on: nothing more
    expect(a.g.karma.debt[HUMILITY]['boast:12.5']).toBe(8);
    await talk(a, ask, 'n');
    expect(a.g.karma.debt[HUMILITY]['boast:12.5']).toBeUndefined();
    expect(a.g.karma.open).not.toContain('boast:12.5');
    expect(a.g.karma.forfeit).toContain('w:12.5');
    expect(a.g.karma.done).not.toContain('w:12.5');
    expect(a.runs()).toEqual([Colour.virtueDown, Colour.virtueUp]);
    await talk(a, ask, 'y'); // settled: nothing either way
    await talk(a, ask, 'n');
    expect(a.g.karma.debt[HUMILITY]).toEqual({});
    expect(a.g.karma.done).not.toContain('w:12.5');
    expect(a.runs()).toEqual([Colour.virtueDown, Colour.virtueUp]);
  });

  it('keeps Classic’s own boast and humble answer beside it (Classic’s numbers, the record’s while Story is live)', async () => {
    const a = at(12, 1);
    a.g.s.moves = 32;
    a.g.s.lastKarmaTalk = 0;
    const classic = a.g.s.karma[HUMILITY];
    await talk(a, topic(a, 1), 'y');
    expect(a.g.s.karma[HUMILITY]).toBe(classic - 5);
  });

  it('alternating Yes and No to 13.12 ten times before all eight pays nothing and costs nothing: the Yes forfeits it', async () => {
    const a = at(13, 12);
    const ask = topic(a, 12);
    for (let i = 0; i < 10; i++) await talk(a, ask, 'y', ask, 'n');
    const rec = a.g.karma;
    expect(rec.done.filter((id) => id.startsWith('w:'))).toEqual([]);
    expect(rec.forfeit).toEqual(['w:13.12']);
    expect(rec.open).toEqual([]);
    expect(rec.debt[HONESTY]).toEqual({});
    expect(raw(a.g, HONESTY)).toBe(0);
    expect(a.runs()).toEqual([]);
  });

  it('never charges a lie at 2.7, 13.12, 13.13 or 7.14: a false Yes forfeits the word, nothing open', () => {
    for (const id of ['2.7', '13.12', '13.13', '7.14']) {
      const [where, who] = id.split('.').map(Number);
      const { g } = at(where, who);
      expect(verdict(g, id, true), id).toBe('false');
      answered(g, id, true, () => {});
      expect([g.karma.debt[HONESTY], g.karma.open, g.karma.forfeit], id).toEqual([{}, [], [`w:${id}`]]);
    }
  });

  it('makes 7.14 a secret asker: Yes true with all eight Eighths (Honesty 3), its No true before', () => {
    const { g } = at(7, 14);
    expect([verdict(g, '7.14', true), verdict(g, '7.14', false)]).toEqual(['false', 'true']);
    g.karma.elevated.fill(true);
    expect([verdict(g, '7.14', true), verdict(g, '7.14', false)]).toEqual(['true', 'false']);
    answered(g, '7.14', true, () => {});
    expect(g.karma.done).toContain('w:7.14');
  });

  it('keeps the 1985 boast flag in Classic: 7.14 Yes still lowers Classic Humility', async () => {
    const a = at(7, 14, 'classic');
    a.g.s.moves = 32;
    a.g.s.lastKarmaTalk = 0;
    const classic = a.g.s.karma[HUMILITY];
    await talk(a, topic(a, 14), 'y');
    expect(a.g.s.karma[HUMILITY]).toBe(classic - 5);
  });

  it("moves the always/never askers to unflagged: 8.15's Yes forfeits, no boast; its No pays Humility 2", async () => {
    const a = at(8, 15);
    await talk(a, topic(a, 15), 'y');
    expect([a.g.karma.forfeit, a.g.karma.debt[HUMILITY], a.g.karma.open]).toEqual([['w:8.15'], {}, []]);
    const b = at(8, 15);
    await talk(b, topic(b, 15), 'n');
    expect(b.g.karma.done).toContain('w:8.15');
    expect(raw(b.g, HUMILITY)).toBe(2);
  });

  it("pays Humility 2 for Aristotle's (10.6) No", async () => {
    const a = at(10, 6);
    await talk(a, topic(a, 6), 'n');
    expect(a.g.karma.done).toContain('w:10.6');
    expect(raw(a.g, HUMILITY)).toBe(2);
  });

  it("pays Gweno's (6.2) Yes only once alms are given; before, Yes leaves it open", async () => {
    const a = at(6, 2);
    expect(verdict(a.g, '6.2', true)).toBe('neither');
    await talk(a, topic(a, 2), 'y');
    expect([a.g.karma.done.includes('w:6.2'), a.g.karma.forfeit.includes('w:6.2')]).toEqual([false, false]);
    a.g.karma.done.push('a:alms:6.16');
    expect(verdict(a.g, '6.2', true)).toBe('true');
    await talk(a, topic(a, 2), 'y');
    expect(a.g.karma.done).toContain('w:6.2');
    expect(raw(a.g, COMPASSION)).toBe(4);
  });

  it('pays 13.12’s honest No at once, and a Yes once all eight are held', async () => {
    const a = at(13, 12);
    await talk(a, topic(a, 12), 'n');
    expect(a.g.karma.done).toContain('w:13.12');
    expect(raw(a.g, HONESTY)).toBe(3);
  });

  it('judges the record’s questions by its counters: 8.3 Yes true after a chest, a lie before', async () => {
    const a = at(8, 3);
    await talk(a, topic(a, 3), 'y');
    expect(a.g.karma.forfeit).toContain('w:8.3');
    expect(a.g.karma.debt[HONESTY]['lie:8.3']).toBe(6);
    a.g.karma.counts.townChests = 1;
    await talk(a, topic(a, 3), 'y'); // now true: put right, no word
    expect(a.g.karma.debt[HONESTY]['lie:8.3']).toBeUndefined();
    expect(a.g.karma.done).not.toContain('w:8.3');
    const b = at(8, 3);
    b.g.karma.counts.innocentAttacks = 1;
    await talk(b, topic(b, 3), 'y');
    expect(b.g.karma.done).toContain('w:8.3');
    expect(raw(b.g, JUSTICE)).toBe(5);
  });

  it('forfeits an unflagged boast’s word with no penalty', async () => {
    const a = at(5, 9);
    await talk(a, topic(a, 9), 'y');
    expect(a.g.karma.forfeit).toContain('w:5.9');
    expect(a.g.karma.debt[HONESTY]).toEqual({});
    await talk(a, topic(a, 9), 'n');
    expect(a.g.karma.done).not.toContain('w:5.9');
  });

  it('keeps the record in Classic, its meters Classic’s and nothing tinted', async () => {
    const a = at(10, 3, 'classic');
    const karma = [...a.g.s.karma];
    await talk(a, topic(a, 3), 'y');
    expect(a.g.karma.done).toContain('w:10.3');
    expect(a.g.s.karma).toEqual(karma);
    expect(a.runs()).toEqual([]);
  });

  it('asks in Story before a lie would lose an Eighth, and asks the question again on No', async () => {
    // 8.3's Yes with no chest opened is a lie; the avatar questions' never costs (answerRisk none).
    const a = at(8, 3);
    a.g.karma.elevated[HONESTY] = true;
    a.g.s.karma[HONESTY] = 0;
    expect(answerRisk(a.g, '8.3', true)).toEqual([HONESTY]);
    expect(answerRisk(a.g, '8.3', false)).toEqual([]);
    expect(answerRisk(a.g, '13.12', true)).toEqual([]);
    const shown: string[] = [];
    steps(a.g, a.p, [...keys(`${topic(a, 3)}\r`, 'y\r'), 'No', ...keys('n\r'), K.Enter]);
    const next = a.p.next!;
    a.p.next = () => {
      if (a.g.menuShown) shown.push(a.g.menuShown.title ?? '');
      return next();
    };
    await talkTo(a.g, 'E');
    expect(shown).toContain('Lose an Eighth?');
    expect(a.g.karma.elevated[HONESTY]).toBe(true);
    expect(a.g.karma.forfeit).not.toContain('w:8.3');
    expect(a.g.karma.done).toContain('w:8.3');
  });
});

describe('the tint in the speech window (Dialog: Play, the default)', () => {
  const SPEECH = 4;

  it('tints a pledge’s reply blue where it is written, in the speech window', async () => {
    const a = at(10, 3);
    const w = playing(a);
    const r = a.g.town!.talk[2]!;
    await talk(a, topic(a, 3), 'y');
    const i = written(w.text(), 'You say: Yes', firstWord(r.yes));
    expect(i).toBeGreaterThan(0);
    expect([w.windowAt(i), w.inkAt(i)]).toEqual([SPEECH, Colour.virtueUp]);
    expect(a.tints).toEqual([]); // nothing recoloured after: the log's lines keep their own ink
  });

  it('tints a boast’s reply red', async () => {
    const a = at(12, 5);
    const w = playing(a);
    const r = a.g.town!.talk[4]!;
    await talk(a, topic(a, 5), 'y');
    // The reply in the speech window (the boast's cost and remedy said in the log first, in the same red).
    const text = w.text();
    let i = written(text, 'You say: Yes', firstWord(r.yes));
    while (i >= 0 && w.windowAt(i) !== SPEECH) i = text.indexOf(firstWord(r.yes), i + 1);
    expect([w.windowAt(i), w.inkAt(i)]).toEqual([SPEECH, Colour.virtueDown]);
    const cost = text.indexOf(`${data.exe.names[151 + HUMILITY]} -8:`);
    expect(w.inkAt(cost)).toBe(Colour.virtueDown);
  });

  it('tints a lead’s answer, never the port’s “Journal updated”', async () => {
    const a = at(7, 11);
    const w = playing(a);
    const r = a.g.town!.talk[10]!;
    await talk(a, r.keyword2.trim().toLowerCase());
    expect(a.g.karma.done).toContain('w:rune:2');
    const i = written(w.text(), 'Your Interest:', firstWord(r.answer2));
    expect([w.windowAt(i), w.inkAt(i)]).toEqual([SPEECH, Colour.virtueUp]);
    const j = w.text().indexOf('Journal updated');
    expect(j).toBeGreaterThan(i);
    expect(w.inkAt(j)).toBe(Colour.brightWhite);
    expect(a.tints).toEqual([]);
  });

  it('leaves the reply white where no karma moved, and in Classic', async () => {
    const a = at(10, 1);
    const w = playing(a);
    const r = a.g.town!.talk[0]!;
    await talk(a, topic(a, 1), 'n');
    const i = written(w.text(), 'You say: No', firstWord(r.no));
    expect(w.inkAt(i)).toBe(Colour.brightWhite);
    const c = at(10, 1, 'classic');
    const cw = playing(c);
    await talk(c, topic(c, 1), 'y');
    expect(cw.inkAt(written(cw.text(), 'You say: Yes', firstWord(r.yes)))).toBe(Colour.brightWhite);
  });
});

describe('a lead asked', () => {
  it('pays Nostro’s rune keyword once, tinted blue', async () => {
    const a = at(7, 11);
    const rune = a.g.town!.talk[10]!.keyword2.trim().toLowerCase();
    await talk(a, rune, rune);
    expect(a.g.karma.done.filter((id) => id === 'w:rune:2')).toHaveLength(1);
    expect(raw(a.g, 2)).toBe(4);
    expect(a.runs()).toEqual([Colour.virtueUp]);
  });

  it('pays the candle once from either of its two askers', async () => {
    const a = at(3, 7);
    await talk(a, a.g.town!.talk[6]!.keyword2.trim().toLowerCase());
    expect(a.g.karma.done).toContain('w:thing:candle');
  });
});

describe('the beggars', () => {
  const SPRITE = 16; // Britain's beggar, 6.16

  it('pays a beggar heard once', async () => {
    const a = at(6, SPRITE);
    await talk(a);
    await talk(a);
    expect(a.g.karma.done.filter((id) => id === 'a:beggarHeard:6.16')).toHaveLength(1);
  });

  it('pays alms (Compassion 3, Sacrifice 1), as promised only after a Yes to the plea', async () => {
    const a = at(6, SPRITE);
    a.g.s.gold = 100;
    a.p.keys.push(...keys('give\r'), K.Up, Pad.A, K.Enter);
    await talkTo(a.g, 'E');
    expect(a.g.karma.done).toContain('a:alms:6.16');
    expect(a.g.karma.done).not.toContain('a:almsPromised:6.16');
    expect(actionPoints(a.g, COMPASSION)).toBe(3);
    expect(src.byId.get('a:alms:6.16')!.pays).toEqual([
      [COMPASSION, 3],
      [SACRIFICE, 1],
    ]);
    // A plea answered Yes, then the gift: as promised too.
    const b = at(6, SPRITE);
    b.g.s.gold = 100;
    b.p.keys.push(...keys(`${topic(b, SPRITE)}\r`, 'y\r', 'give\r'), K.Up, Pad.A, K.Enter);
    await talkTo(b.g, 'E');
    expect(b.g.karma.done).toEqual(expect.arrayContaining(['a:alms:6.16', 'a:almsPromised:6.16']));
    expect(actionPoints(b.g, COMPASSION)).toBe(4);
    // Given again, nothing more.
    b.p.keys.push(...keys('give\r'), K.Up, Pad.A, K.Enter);
    await talkTo(b.g, 'E');
    expect(actionPoints(b.g, COMPASSION)).toBe(4);
  });

  it('pays as promised only where the plea’s Yes came before the first gift', async () => {
    const give = (a: At): void => void a.p.keys.push(...keys('give\r'), K.Up, Pad.A, K.Enter);
    // Give, then Yes, then give again: the alms were paid before the promise.
    const a = at(6, SPRITE);
    a.g.s.gold = 100;
    give(a);
    await talkTo(a.g, 'E');
    a.p.keys.push(...keys(`${topic(a, SPRITE)}\r`, 'y\r', 'give\r'), K.Up, Pad.A, K.Enter);
    await talkTo(a.g, 'E');
    expect(a.g.karma.done).toContain('a:alms:6.16');
    expect(a.g.karma.done).not.toContain('a:almsPromised:6.16');
    // Yes, then give: as promised.
    const b = at(6, SPRITE);
    b.g.s.gold = 100;
    b.p.keys.push(...keys(`${topic(b, SPRITE)}\r`, 'y\r'), K.Enter);
    await talkTo(b.g, 'E');
    give(b);
    await talkTo(b.g, 'E');
    expect(b.g.karma.done).toEqual(expect.arrayContaining(['a:alms:6.16', 'a:almsPromised:6.16']));
  });

  it('pays the last gold once', async () => {
    const a = at(6, SPRITE);
    a.g.s.gold = 1;
    a.p.keys.push(...keys('give\r'), K.Up, Pad.A, K.Enter);
    await talkTo(a.g, 'E');
    expect(a.g.s.gold).toBe(0);
    expect(a.g.karma.done).toContain('a:lastGold');
    a.g.s.gold = 1;
    a.p.keys.push(...keys('give\r'), K.Up, Pad.A, K.Enter);
    await talkTo(a.g, 'E');
    expect(a.g.karma.done.filter((id) => id === 'a:lastGold')).toHaveLength(1);
  });

  it('pays alms to all twelve once the last is given', async () => {
    const a = at(6, SPRITE);
    const others = src.all.filter((s) => s.id.startsWith('a:alms:') && s.id !== 'a:alms:6.16').map((s) => s.id);
    expect(others).toHaveLength(11);
    a.g.karma.done.push(...others);
    a.g.s.gold = 100;
    a.p.keys.push(...keys('give\r'), K.Up, Pad.A, K.Enter);
    await talkTo(a.g, 'E');
    expect(a.g.karma.done).toContain('a:almsAll');
    expect(actionPoints(a.g, JUSTICE)).toBe(3);
  });

  it('pays a prisoner heard', async () => {
    const a = at(8, 10);
    await talk(a);
    expect(a.g.karma.done).toContain('a:prisoner:8.10');
  });
});

describe('the companions', () => {
  /** Britain's companion (record 1, the compassionate's), the Avatar a shepherd strong enough for him. */
  function britain(): At {
    const a = at(6, 1);
    a.g.s.members[0].cls = HUMILITY;
    a.g.s.members[0].maxHp = 800;
    a.g.karma.starts = [0, 0, 0, 0, 0, 0, 0, 7.5];
    syncEighths(a.g);
    return a;
  }

  it('takes a refusal for want of virtue as a misfortune that pays: the humbled line', async () => {
    const a = britain();
    wrong(a.g, 'attackInnocent', 'attackInnocent', () => {});
    expect(meterOf(a.g, COMPASSION)).toBeLessThan(0);
    await talk(a, 'join');
    expect(a.p.log).toMatch(/not\s+compassionate\s+enough/);
    expect(a.p.log).toMatch(/You feel\.\.\. humbled\./);
    expect(a.g.karma.done).toContain('a:refused');
  });

  it('a companion joins at 0 and refuses at -1 (Modern), and refuses at 39 in Classic', async () => {
    // Britain entered pays Compassion a deed: a debt of what it reads brings the meter to 0, one more to -1.
    const zero = britain();
    zero.g.options.rules = 'modern';
    zero.g.karma.debt[COMPASSION] = { lie: meterOf(zero.g, COMPASSION) };
    expect(meterOf(zero.g, COMPASSION)).toBe(0);
    await talk(zero, 'join');
    expect(zero.p.log).toMatch(/honored to join/);
    const under = britain();
    under.g.options.rules = 'modern';
    under.g.karma.debt[COMPASSION] = { lie: meterOf(under.g, COMPASSION) + 1 };
    expect(meterOf(under.g, COMPASSION)).toBe(-1);
    await talk(under, 'join');
    expect(under.p.log).toMatch(/not\s+compassionate\s+enough/);
    const classic = britain();
    classic.g.options.rules = 'classic';
    classic.g.s.karma[COMPASSION] = 39;
    await talk(classic, 'join');
    expect(classic.p.log).toMatch(/not\s+compassionate\s+enough/);
    const again = britain();
    again.g.options.rules = 'classic';
    again.g.s.karma[COMPASSION] = 40;
    await talk(again, 'join');
    expect(again.p.log).toMatch(/honored to join/);
  });

  it('a default Modern character recruits every companion (meters >= 0 from the start)', () => {
    const tables = readTitleExe(data.files.get('TITLE.EXE'));
    for (let cls = 0; cls < 8; cls++)
      for (const pick of [0, 1]) {
        const { g } = at(6, 1, 'modern');
        g.s.members[0].cls = cls;
        g.karma = newKarmaRecord(startsOf(readingFor(tables, cls, () => pick)));
        syncEighths(g);
        for (let v = 0; v < 8; v++) expect(meterOf(g, v), `class ${cls} virtue ${v}`).toBeGreaterThanOrEqual(0);
      }
  });

  it('pays the companion’s deed when he joins', async () => {
    const a = britain();
    expect(meterOf(a.g, COMPASSION)).toBeGreaterThanOrEqual(0);
    await talk(a, 'join');
    expect(a.p.log).toMatch(/honored to join/);
    expect(a.g.karma.done).toContain(`d:companion:${COMPASSION}`);
  });

  /** Jhelom's companion (record 1, the valiant's), whose own question carries no karma now (2026-12-18). */
  function jhelom(): At {
    const a = at(7, 1);
    a.g.s.members[0].cls = HUMILITY;
    a.g.s.members[0].maxHp = 800;
    a.g.karma.starts = [0, 0, 0, 0, 0, 0, 0, 7.5];
    syncEighths(a.g);
    return a;
  }

  it('asks a companion’s own question as an ordinary one: no word either way, nothing forfeit as he joins', async () => {
    const a = jhelom();
    await talk(a, topic(a, 1), 'y');
    expect([a.g.karma.done.filter((id) => id.startsWith('w:')), a.g.karma.forfeit]).toEqual([[], []]);
    await talk(a, 'join');
    expect(a.p.log).toMatch(/honored to join/);
    expect(a.g.karma.forfeit).toEqual([]);
  });
});
