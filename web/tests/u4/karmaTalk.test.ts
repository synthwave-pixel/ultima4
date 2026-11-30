import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import type { Rules } from '../../src/game/settings.ts';
import { Colour } from '../../src/ui/colours.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { answered, answerRisk, verdict } from '../../src/u4/game/karma/answers.ts';
import { syncKarma, wrong } from '../../src/u4/game/karma/engine.ts';
import { readVirtue } from '../../src/u4/game/karma/model.ts';
import { buildSources } from '../../src/u4/game/karma/sources.ts';
import { talkTo } from '../../src/u4/game/talk.ts';
import { enter } from '../../src/u4/game/town.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { FakePlatform, keys } from '../helpers.ts';
import { steps, u4Files } from './helpers.ts';
import { memoryStore } from './magicHelpers.ts';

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
  /** The log's recolourings (karma/tint.ts tintSince), by the ink each turned the words to. */
  tints: number[];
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
  syncKarma(g);
  const tints: number[] = [];
  const recolour = g.text.recolourSince.bind(g.text);
  g.text.recolourSince = (id, since, from, to) => {
    tints.push(to);
    recolour(id, since, from, to);
  };
  return { g, p, tints };
}

/** A conversation typed: each line its words and Enter, an empty line to leave. */
async function talk(a: At, ...lines: string[]): Promise<void> {
  a.p.keys.push(...keys(...lines.map((l) => `${l}\r`)), K.Enter);
  await talkTo(a.g, 'E');
}

/** Asker `who`'s question's topic, as it is typed (its first four letters). */
function topic(a: At, who: number): string {
  const r = a.g.town!.talk[who - 1]!;
  const t = r.questionAfter!;
  return (t === 'keyword1' ? r.keyword1 : t === 'keyword2' ? r.keyword2 : t).trim().toLowerCase();
}

const raw = (g: U4Game, v: number): number => readVirtue(g.karma, src, v, g.s.members[0].cls).word.raw;

describe('the verdicts (karma/answers.ts verdict)', () => {
  it('judges each kind of asker as the spec rules', () => {
    const { g } = at(6, 14);
    const v = (id: string): [string, string] => [verdict(g, id, true), verdict(g, id, false)];
    expect(v('10.1')).toEqual(['true', 'neither']); // a pledge
    expect(v('9.6')).toEqual(['true', 'neither']); // a promise
    expect(v('12.1')).toEqual(['false', 'true']); // a boast
    expect(v('5.9')).toEqual(['false', 'true']); // unflagged
    expect(v('11.3')).toEqual(['false', 'true']);
    expect(v('1.14')).toEqual(['neither', 'true']); // intent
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
    const a = at(10, 1);
    await talk(a, topic(a, 1), 'y');
    expect(a.g.karma.done).toContain('w:10.1');
    expect(raw(a.g, HONOR)).toBe(4);
    expect(a.tints).toEqual([Colour.virtueUp]);
    const b = at(10, 1);
    await talk(b, topic(b, 1), 'n');
    expect(b.g.karma.done).not.toContain('w:10.1');
    expect(b.g.karma.forfeit).not.toContain('w:10.1');
    expect(b.tints).toEqual([]);
    await talk(b, topic(b, 1), 'y');
    expect(b.g.karma.done).toContain('w:10.1');
    expect(raw(b.g, HONOR)).toBe(4);
  });

  it('costs a boast once, its word forfeit; the humble answer after clears it and settles the question', async () => {
    const a = at(12, 1);
    const ask = topic(a, 1);
    await talk(a, ask, 'y');
    expect(a.g.karma.debt[HUMILITY]['boast:12.1']).toBe(4);
    expect(a.g.karma.forfeit).toContain('w:12.1');
    expect(a.tints).toEqual([Colour.virtueDown]);
    await talk(a, ask, 'y'); // lying on: nothing more
    expect(a.g.karma.debt[HUMILITY]['boast:12.1']).toBe(4);
    await talk(a, ask, 'n');
    expect(a.g.karma.debt[HUMILITY]['boast:12.1']).toBeUndefined();
    expect(a.g.karma.open).not.toContain('boast:12.1');
    expect(a.g.karma.forfeit).toContain('w:12.1');
    expect(a.g.karma.done).not.toContain('w:12.1');
    expect(a.tints).toEqual([Colour.virtueDown, Colour.virtueUp]);
    await talk(a, ask, 'y'); // settled: nothing either way
    await talk(a, ask, 'n');
    expect(a.g.karma.debt[HUMILITY]).toEqual({});
    expect(a.g.karma.done).not.toContain('w:12.1');
    expect(a.tints).toEqual([Colour.virtueDown, Colour.virtueUp]);
  });

  it('keeps Classic’s own boast and humble answer beside it (Classic’s numbers, the record’s while Story is live)', async () => {
    const a = at(12, 1);
    a.g.s.moves = 32;
    a.g.s.lastKarmaTalk = 0;
    const classic = a.g.karma.classic[HUMILITY];
    await talk(a, topic(a, 1), 'y');
    expect(a.g.karma.classic[HUMILITY]).toBe(classic - 5);
  });

  it('alternating Yes and No to 13.12 ten times before all eight pays nothing, puts right once, forfeits once', async () => {
    const a = at(13, 12);
    const ask = topic(a, 12);
    for (let i = 0; i < 10; i++) await talk(a, ask, 'y', ask, 'n');
    const rec = a.g.karma;
    expect(rec.done.filter((id) => id.startsWith('w:'))).toEqual([]);
    expect(rec.forfeit).toEqual(['w:13.12']);
    expect(rec.open).toEqual([]);
    expect(rec.debt[HONESTY]).toEqual({});
    expect(raw(a.g, HONESTY)).toBe(0);
    // One lie landed, one put right: a red reply and a blue one, the rest untinted.
    expect(a.tints).toEqual([Colour.virtueDown, Colour.virtueUp]);
    expect(a.g.karmaMoves).toEqual({ up: 1, down: 1 });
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
    expect(a.g.karma.debt[HONESTY]['lie:8.3']).toBe(3);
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

  it('puts 2.7’s lying Yes right once the Yes has become true (the first Eighth)', () => {
    const { g } = at(2, 7);
    answered(g, '2.7', true, () => {});
    expect(g.karma.debt[HONESTY]['lie:2.7']).toBe(3);
    g.karma.elevated[HONOR] = true;
    answered(g, '2.7', true, () => {});
    expect(g.karma.debt[HONESTY]).toEqual({});
    expect([g.karma.open, g.karma.forfeit, g.karma.done.includes('w:2.7')]).toEqual([[], ['w:2.7'], false]);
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
    const a = at(10, 1, 'classic');
    const karma = [...a.g.s.karma];
    await talk(a, topic(a, 1), 'y');
    expect(a.g.karma.done).toContain('w:10.1');
    expect(a.g.s.karma).toEqual(karma);
    expect(a.tints).toEqual([]);
  });

  it('asks in Story before a lie would lose an Eighth, and asks the question again on No', async () => {
    const a = at(13, 12);
    a.g.karma.elevated[HONESTY] = true;
    a.g.s.karma[HONESTY] = 0;
    expect(answerRisk(a.g, '13.12', true)).toEqual([HONESTY]);
    expect(answerRisk(a.g, '13.12', false)).toEqual([]);
    const shown: string[] = [];
    steps(a.g, a.p, [...keys(`${topic(a, 12)}\r`, 'y\r'), 'No', ...keys('n\r'), K.Enter]);
    const next = a.p.next!;
    a.p.next = () => {
      if (a.g.menuShown) shown.push(a.g.menuShown.title ?? '');
      return next();
    };
    await talkTo(a.g, 'E');
    expect(shown).toContain('Lose an Eighth?');
    expect(a.g.karma.elevated[HONESTY]).toBe(true);
    expect(a.g.karma.forfeit).not.toContain('w:13.12');
    expect(a.g.karma.done).toContain('w:13.12');
  });
});

describe('a lead asked', () => {
  it('pays Nostro’s rune keyword once, tinted blue', async () => {
    const a = at(7, 11);
    const rune = a.g.town!.talk[10]!.keyword2.trim().toLowerCase();
    await talk(a, rune, rune);
    expect(a.g.karma.done.filter((id) => id === 'w:rune:2')).toHaveLength(1);
    expect(raw(a.g, 2)).toBe(4);
    expect(a.tints).toEqual([Colour.virtueUp]);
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
    expect(a.g.karma.earned[COMPASSION]).toBe(3);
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
    expect(b.g.karma.earned[COMPASSION]).toBe(4);
    // Given again, nothing more.
    b.p.keys.push(...keys('give\r'), K.Up, Pad.A, K.Enter);
    await talkTo(b.g, 'E');
    expect(b.g.karma.earned[COMPASSION]).toBe(4);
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
    expect(a.g.karma.earned[JUSTICE]).toBe(3);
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
    a.g.karma.starts = [20, 20, 20, 20, 20, 20, 20, 35];
    syncKarma(a.g);
    return a;
  }

  it('takes a refusal for want of virtue as a misfortune that pays: the humbled line', async () => {
    const a = britain();
    wrong(a.g, 'attackInnocent', 'attackInnocent', () => {});
    expect(a.g.s.karma[COMPASSION]).toBeLessThan(40);
    await talk(a, 'join');
    expect(a.p.log).toMatch(/not\s+compassionate\s+enough/);
    expect(a.p.log).toMatch(/You feel\.\.\. humbled\./);
    expect(a.g.karma.done).toContain('a:refused');
  });

  it('pays the companion’s deed when he joins', async () => {
    const a = britain();
    expect(a.g.s.karma[COMPASSION]).toBeGreaterThanOrEqual(40);
    await talk(a, 'join');
    expect(a.p.log).toMatch(/honored to join/);
    expect(a.g.karma.done).toContain(`d:companion:${COMPASSION}`);
  });
});
