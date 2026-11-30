import { readFileSync, readdirSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { useStore } from '../../src/game/keyStore.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { readTalk, type TalkRecord } from '../../src/u4/data/talk.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import {
  atone,
  atRisk,
  atRiskAll,
  elevate,
  forfeitWord,
  misfortune,
  pay,
  putRight,
  repeat,
  skullAloft,
  skullCast,
  syncKarma,
  wrong,
} from '../../src/u4/game/karma/engine.ts';
import { debtOf, meters, readVirtue } from '../../src/u4/game/karma/model.ts';
import { newKarmaRecord, type KarmaRecord } from '../../src/u4/game/karma/record.ts';
import { buildSources, QUEST_VIRTUES, REPEATS, WRONGS, type Repeatable, type Wrong } from '../../src/u4/game/karma/sources.ts';
import { PLACE_FILES } from '../../src/u4/game/town.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { FakePlatform } from '../helpers.ts';
import { u4Files } from './helpers.ts';
import { memoryStore } from './magicHelpers.ts';

const data = loadU4Data(u4Files());
const src = buildSources(data);
beforeAll(() => {
  useLexicon(u4Lexicon(data));
  memoryStore();
});
afterAll(() => useStore());

const VIRTUES = [0, 1, 2, 3, 4, 5, 6, 7];
const HUMILITY = 7;
const say = (): void => {};

function game(cls = 0): U4Game {
  const g = new U4Game(data, new FakePlatform());
  g.s.karma.fill(50);
  g.karma.classic.fill(50);
  g.s.members[0].cls = cls;
  g.options.rules = 'story';
  syncKarma(g);
  return g;
}

const wrongs = Object.keys(WRONGS) as Wrong[];
const repeats = Object.keys(REPEATS) as Repeatable[];
/** The sources a virtue is offered in a pool: not late, not bonus, not the Avatar's own companion. */
const offeredTo = (v: number, pool: 'word' | 'action' | 'deed', cls: number) =>
  src.all.filter((s) => s.pool === pool && !s.late && !s.bonus && s.id !== `d:companion:${cls}` && s.pays.some(([pv]) => pv === v));

describe("karma's soft-lock rules", () => {
  it('1. words and deeds only rise: no engine call removes a done id', () => {
    const g = game();
    const done = new Set<string>();
    const check = (): void => {
      for (const id of done) expect(g.karma.done, id).toContain(id);
      for (const id of g.karma.done) done.add(id);
    };
    const ids = src.all.filter((s) => s.pool !== 'action' || s.id.startsWith('a:')).map((s) => s.id);
    ids.forEach((id, i) => {
      pay(g, id, say);
      if (i % 15 === 0) {
        for (const k of wrongs) {
          wrong(g, k, `${k}:${i}`, say);
          check();
          putRight(g, `${k}:${i}`, say);
          check();
        }
        for (const r of repeats) repeat(g, r, say);
        for (const v of VIRTUES) atone(g, v, 50, say);
        skullAloft(g, say);
        check();
        elevate(g, i % 8);
        atRisk(g, 'mark');
        atRiskAll(g, [['mark'], ['townChest', 'x']]);
        forfeitWord(g, 'w:1.1');
        syncKarma(g);
      }
    });
    skullCast(g, say);
    misfortune(g, 'a:fled', say);
    check();
    expect(done.size).toBeGreaterThan(100);
  }, 30_000);

  it('2. every wrong lands in debt and atone repays any debt to 0', () => {
    for (const kind of wrongs) {
      for (const v of VIRTUES) {
        const g = game();
        for (let i = 0; i < 5; i++) wrong(g, kind, `${kind}:${i}`, say);
        for (const [pv] of WRONGS[kind].pays) expect(debtOf(g.karma, pv), `${kind} ${pv}`).toBeGreaterThan(0);
        atone(g, v, 1000, say);
        expect(debtOf(g.karma, v), `${kind} atoned ${v}`).toBe(0);
      }
      // A wrong to put right is also cleared by the act it names.
      if (WRONGS[kind].mend === 'putRight') {
        const g = game();
        wrong(g, kind, `${kind}:k`, say);
        expect(putRight(g, `${kind}:k`, say)).toBe(true);
        for (const v of VIRTUES) expect(debtOf(g.karma, v)).toBe(0);
        expect(g.karma.open).not.toContain(`${kind}:k`);
      }
    }
  });

  it('3. every virtue: the sources before elevation reach its word and deed bars, and a quest virtue its action bar', () => {
    for (let cls = 0; cls < 8; cls++) {
      for (const v of VIRTUES) {
        const rec = newKarmaRecord(Array<number>(8).fill(20), Array<number>(8).fill(50));
        rec.done = offeredTo(v, 'word', cls).map((s) => s.id);
        const r = readVirtue(rec, src, v, cls);
        expect(r.word.fill, `word ${v}/${cls}`).toBeGreaterThanOrEqual(1);
        rec.done = offeredTo(v, 'deed', cls).map((s) => s.id);
        expect(readVirtue(rec, src, v, cls).deed.fill, `deed ${v}/${cls}`).toBeGreaterThanOrEqual(1);
        if (QUEST_VIRTUES.has(v)) {
          rec.done = offeredTo(v, 'action', cls).map((s) => s.id);
          const a = readVirtue(rec, src, v, cls).action;
          expect(a.fill, `action ${v}/${cls}`).toBeGreaterThanOrEqual(1);
          expect(a.A).toBe(37);
        } else {
          rec.earned[v] = 17;
          expect(readVirtue(rec, src, v, cls).action.A).toBe(37);
        }
      }
    }
  });

  it("3. the guard: with all but 5 of Humility's word sources forfeit, finishing the 5 fills the words", () => {
    const g = game();
    const words = offeredTo(HUMILITY, 'word', 0);
    expect(words.length).toBeGreaterThan(5);
    const keep = words.slice(0, 5);
    const weight = (list: typeof words): number =>
      list.reduce((n, s) => n + s.pays.find(([pv]) => pv === HUMILITY)![1] * (s.weight ?? 1), 0);
    // The kept five fall short of 2/3 of the offer, so only the guard can fill the pool.
    expect(weight(keep)).toBeLessThan((2 / 3) * weight(words));
    for (const s of words.slice(5)) forfeitWord(g, s.id);
    expect(readVirtue(g.karma, src, HUMILITY, 0).word.fill).toBe(0);
    for (const s of keep) pay(g, s.id, say);
    const r = readVirtue(g.karma, src, HUMILITY, 0);
    expect(r.word.open).toBe(0);
    expect(r.word.fill).toBeGreaterThanOrEqual(1);
    expect(r.word.share).toBe(25);
    // Everything forfeit: nothing held and nothing left is full too.
    const h = game();
    for (const s of words) forfeitWord(h, s.id);
    expect(readVirtue(h.karma, src, HUMILITY, 0).word.share).toBe(25);
  });

  it('4. actions never go under -33: 100 of each wrong, from any start', () => {
    for (const s of [20, 35]) {
      for (const kind of wrongs) {
        const g = game();
        g.karma.starts.fill(s);
        for (let i = 0; i < 100; i++) {
          wrong(g, kind, WRONGS[kind].mend === 'putRight' ? `${kind}:${i}` : kind, say);
          for (const v of VIRTUES) expect(readVirtue(g.karma, src, v, 0).action.A).toBeGreaterThanOrEqual(-33);
        }
      }
      const g = game();
      g.karma.starts.fill(s);
      for (let i = 0; i < 100; i++)
        for (const kind of wrongs) wrong(g, kind, WRONGS[kind].mend === 'putRight' ? `${kind}:${i}` : kind, say);
      for (const v of VIRTUES) {
        expect(readVirtue(g.karma, src, v, 0).action.A).toBeGreaterThanOrEqual(-33);
        expect(g.s.karma[v]).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it('5. nothing is timed: REPEATS and the engine take no move count, and no karma module reads moves', () => {
    for (const r of repeats) for (const p of REPEATS[r]) expect(p).toHaveLength(2);
    for (const s of src.all) expect(Object.keys(s).filter((k) => /move|time|turn|expire/i.test(k))).toEqual([]);
    expect(repeat.length).toBe(3);
    expect(pay.length).toBe(3);
    expect(wrong.length).toBe(4);
    expect(atone.length).toBeLessThanOrEqual(4);
    const dir = new URL('../../src/u4/game/karma/', import.meta.url);
    for (const f of readdirSync(dir).filter((n) => n.endsWith('.ts'))) {
      const text = readFileSync(new URL(f, dir), 'utf8');
      expect(text, f).not.toMatch(/\.moves\b|\bmoves\s*[:=]|\bmoves\)/);
    }
  });

  it('6. the TLK files hold every record, question and keyword the source table names', () => {
    const talks = PLACE_FILES.map((f) => readTalk(data.files.get(`${f}.TLK`)));
    const rec = (where: number, who: number): TalkRecord | null => talks[where - 1][who - 1];
    const questions = src.all.filter((s) => /^w:\d+\.\d+$/.test(s.id));
    expect(questions.length).toBe(57); // (the eight askers of intent role play alone, 2026-11-30)
    for (const s of questions) {
      const r = rec(s.where!, s.who!);
      expect(r, s.id).not.toBeNull();
      expect(r!.questionAfter, s.id).not.toBeNull();
      expect(r!.question.trim(), s.id).not.toBe('');
    }
    for (const s of src.all.filter((x) => x.leads)) {
      for (const l of s.leads!) {
        const r = rec(l.where, l.who);
        expect(r, s.id).not.toBeNull();
        expect(r![l.topic].trim(), `${s.id} ${l.where}.${l.who}`).not.toBe('');
      }
    }
  });

  it('a full playthrough: every non-late source done and every action virtue full reads 99 in all eight, for every class', () => {
    for (let cls = 0; cls < 8; cls++) {
      const g = game(cls);
      for (const s of src.all) if (!s.late) pay(g, s.id, say);
      for (const v of VIRTUES) if (!QUEST_VIRTUES.has(v)) g.karma.earned[v] = 37 - g.karma.starts[v];
      const rec: KarmaRecord = g.karma;
      expect(meters(rec, src, cls), `class ${cls}`).toEqual(Array<number>(8).fill(99));
      repeat(g, 'victory', say); // writes the meters
      expect(g.s.karma, `class ${cls}`).toEqual(Array<number>(8).fill(99));
    }
  });
});
