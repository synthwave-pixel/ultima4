import { describe, expect, it } from 'vitest';
import { readTalk, type TalkRecord } from '../../src/u4/data/talk.ts';
import { creatureIndex } from '../../src/u4/game/blows.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import {
  ASKERS,
  buildSources,
  isKarmaAsker,
  QUEST_VIRTUES,
  REPEATS,
  UNFLAGGED,
  WRONGS,
  type Pool,
  type Source,
} from '../../src/u4/game/karma/sources.ts';
import { PLACE_FILES } from '../../src/u4/game/town.ts';
import { u4Files } from './helpers.ts';

const data = loadU4Data(u4Files());
const src = buildSources(data);
const [HONESTY, COMPASSION, VALOR, JUSTICE, SACRIFICE, HONOR, SPIRITUALITY, HUMILITY] = [0, 1, 2, 3, 4, 5, 6, 7];
const ALL = [HONESTY, COMPASSION, VALOR, JUSTICE, SACRIFICE, HONOR, SPIRITUALITY, HUMILITY];

const talks = PLACE_FILES.map((f) => readTalk(data.files.get(`${f}.TLK`)));
/** TLK record `who` (1-16) of place `where` (1-16). */
const record = (where: number, who: number): TalkRecord | null => talks[where - 1][who - 1];
const ids = (prefix: string): string[] => src.all.filter((s) => s.id.startsWith(prefix)).map((s) => s.id);

/** What a pool offers virtue v: the weighted points of its sources, bonus, incidental and late ones left out. */
function offered(pool: Pool, v: number): number {
  let n = 0;
  for (const s of src.all)
    if (s.pool === pool && !s.bonus && !s.incidental && !s.late) for (const [pv, pts] of s.pays) if (pv === v) n += pts * (s.weight ?? 1);
  return n;
}

describe('the karma source table (karma/sources.ts)', () => {
  it('is built once per data, each id once, byId holding every source', () => {
    expect(buildSources(data)).toBe(src);
    expect(new Set(src.all.map((s) => s.id)).size).toBe(src.all.length);
    expect(src.byId.size).toBe(src.all.length);
    for (const s of src.all) {
      expect(src.byId.get(s.id)).toBe(s);
      expect(s.label.length).toBeGreaterThan(0);
      expect(s.pays.length).toBeGreaterThan(0);
      expect(s.id.charAt(0)).toBe({ word: 'w', action: 'a', deed: 'd' }[s.pool]);
    }
  });

  it('names a TLK record with a question for every w:<place>.<record>', () => {
    const questions = src.all.filter((s) => /^w:\d+\.\d+$/.test(s.id));
    // (The eight askers of intent role play alone, 2026-11-30; the six companions' own questions gone, 7.14 and
    // 10.6 come, 2026-12-18.)
    expect(questions.length).toBe(53);
    for (const s of questions) {
      const [where, who] = s.id.slice(2).split('.').map(Number);
      expect([s.where, s.who]).toEqual([where, who]);
      const r = record(where, who);
      expect(r, s.id).not.toBeNull();
      expect(r!.questionAfter, s.id).not.toBeNull();
      expect(r!.question.trim(), s.id).not.toBe('');
    }
  });

  it('flags the 11 superlative boasts, and besides only 1.7, 14.4, 7.14, 12.1 and the always/never askers, as humility questions', () => {
    expect([...ASKERS.humble].sort()).toEqual(['1.4', '1.11', '3.6', '3.9', '5.6', '6.14', '6.15', '7.6', '12.5', '12.6', '12.16'].sort());
    for (const id of ASKERS.humble) {
      const [where, who] = id.split('.').map(Number);
      expect(record(where, who)!.humility, id).toBe(true);
    }
    const flagged: string[] = [];
    talks.forEach((t, i) => t.forEach((r, e) => r?.humility && flagged.push(`${i + 1}.${e + 1}`)));
    // 1985's flags kept for Classic: the always/never askers (unflagged now), 7.14 (a secret asker), 12.1 (a companion's).
    expect(flagged.filter((id) => !ASKERS.humble.includes(id)).sort()).toEqual(
      ['1.7', '14.4', '7.14', '12.1', '2.8', '8.5', '8.6', '8.15', '11.12', '12.7'].sort(),
    );
  });

  it("moves the always/never askers to unflagged: Humility 2 each for No, Aristotle's 10.6 among them; 5.9 and 11.3 kept", () => {
    expect(UNFLAGGED).toEqual({
      '5.9': [HONESTY, 2],
      '11.3': [SPIRITUALITY, 2],
      '2.8': [HUMILITY, 2],
      '8.5': [HUMILITY, 2],
      '8.6': [HUMILITY, 2],
      '8.15': [HUMILITY, 2],
      '11.12': [HUMILITY, 2],
      '12.7': [HUMILITY, 2],
      '10.6': [HUMILITY, 2],
    });
    expect([...ASKERS.unflagged].sort()).toEqual(Object.keys(UNFLAGGED).sort());
    for (const [id, pay] of Object.entries(UNFLAGGED)) expect(src.byId.get(`w:${id}`)!.pays, id).toEqual([pay]);
  });

  it("drops the companions' own questions: w:7.1, w:8.1, w:9.1, w:10.1, w:11.1, w:12.1 are no sources", () => {
    for (const id of ['7.1', '8.1', '9.1', '10.1', '11.1', '12.1']) {
      expect(src.byId.has(`w:${id}`), id).toBe(false);
      expect(
        Object.values(ASKERS).some((ids) => ids.includes(id)),
        id,
      ).toBe(false);
    }
  });

  it('makes 7.14 a secret asker beside 2.7, 13.12 and 13.13, paying Honesty 3', () => {
    expect(ASKERS.secret).toEqual(['2.7', '13.12', '13.13', '7.14']);
    expect(src.byId.get('w:7.14')!.pays).toEqual([[HONESTY, 3]]);
  });

  it('names every asker but the intent askers a karma asker (the picker’s): isKarmaAsker', () => {
    for (const [kind, ids] of Object.entries(ASKERS))
      for (const id of ids) expect(isKarmaAsker(id), `${kind} ${id}`).toBe(kind !== 'intent');
    expect(isKarmaAsker('1.1')).toBe(false);
    expect(isKarmaAsker('12.1')).toBe(false);
  });

  it('pays Hawkwind once: a:hawkwind, Spirituality 4; a:hawkwind:N and a:hawkwindFirst are no sources', () => {
    expect(src.byId.get('a:hawkwind')!.pays).toEqual([[SPIRITUALITY, 4]]);
    expect(src.byId.get('a:hawkwind')!.label).toBe("Hawkwind's counsel first heard");
    expect(ids('a:hawkwind:')).toEqual([]);
    expect(src.byId.has('a:hawkwindFirst')).toBe(false);
  });

  it('names a record whose keyword exists for every lead, the lead its first asker', () => {
    const leads = src.all.filter((s) => /^w:(rune|mantra|stone|syllable|thing):/.test(s.id));
    expect(leads).toHaveLength(8 + 8 + 7 + 3 + 3);
    for (const s of leads) {
      expect(s.leads?.length, s.id).toBeGreaterThan(0);
      expect([s.where, s.who]).toEqual([s.leads![0].where, s.leads![0].who]);
      for (const l of s.leads!) {
        const r = record(l.where, l.who);
        expect(r, s.id).not.toBeNull();
        expect(r![l.topic].trim(), `${s.id} ${l.where}.${l.who}`).not.toBe('');
      }
    }
    // The candle and the bell from either asker, one source each.
    expect(src.byId.get('w:thing:candle')!.leads!.map((l) => `${l.where}.${l.who}`)).toEqual(['3.7', '3.16']);
    expect(src.byId.get('w:thing:bell')!.leads!.map((l) => `${l.where}.${l.who}`)).toEqual(['4.9', '4.14']);
  });

  it("confirms each lead against the record's own text", () => {
    const answer = (s: Source): string => {
      const l = s.leads![0];
      const r = record(l.where, l.who)!;
      return (l.topic === 'keyword1' ? r.answer1 : r.answer2).toLowerCase();
    };
    const mantras = data.exe.shrine.mantras.map((m) => m.toLowerCase());
    for (const v of ALL) {
      // A rune's lead: asked of the rune (or, Spirituality's, of its mantra) and telling of it.
      const rune = src.byId.get(`w:rune:${v}`)!;
      const r = record(rune.where!, rune.who!)!;
      expect(r[rune.leads![0].topic].trim() === 'RUNE' || answer(rune).includes('rune'), `rune ${v}`).toBe(true);
      // A mantra's lead: its answer holds the mantra (Humility's as pride's, the word backwards).
      const said = answer(src.byId.get(`w:mantra:${v}`)!);
      const m = v === HUMILITY ? [...mantras[v]].reverse().join('') : mantras[v];
      expect(said.includes(m), `mantra ${v}`).toBe(true);
    }
    // A stone's lead: the record tells of that virtue's stone, by its colour or the virtue's name.
    const colours = data.exe.items.stoneColours.map((c) => c.toLowerCase());
    for (const s of src.all.filter((x) => x.id.startsWith('w:stone:'))) {
      const v = s.pays[0][0];
      const r = record(s.where!, s.who!)!;
      const text = [r.job, r.answer1, r.answer2].join(' ').toLowerCase();
      expect(text.includes(colours[v]) || text.includes(data.exe.names[151 + v].toLowerCase()), s.id).toBe(true);
    }
  });

  it('derives the 12 beggars, the prisoners, the 15 places with a shop and the four reagent vendors', () => {
    const beggars = ids('a:alms:').map((id) => id.slice('a:alms:'.length));
    expect(beggars).toHaveLength(12);
    expect(ids('a:almsPromised:').map((id) => id.slice('a:almsPromised:'.length))).toEqual(beggars);
    expect(ids('a:beggarHeard:').map((id) => id.slice('a:beggarHeard:'.length))).toEqual(beggars);
    for (const b of beggars) {
      const [where, who] = b.split('.').map(Number);
      expect(record(where, who), b).not.toBeNull();
    }
    expect(ids('a:prisoner:').sort()).toEqual(['a:prisoner:1.7', 'a:prisoner:8.10', 'a:prisoner:8.9']);
    const shops = ids('a:trade:').map((id) => Number(id.slice('a:trade:'.length)));
    expect(shops).toHaveLength(15);
    expect(shops).not.toContain(12); // Magincia, a ruin, has none
    expect(ids('a:vendor:')).toEqual(['a:vendor:0', 'a:vendor:1', 'a:vendor:2', 'a:vendor:3']);
    expect([0, 1, 2, 3].map((n) => src.byId.get(`a:vendor:${n}`)!.where)).toEqual([5, 11, 13, 14]);
  });

  it("offers each virtue's words as the spec tables them, less 2 for the one virtue without a stone's lead", () => {
    // Justice's 51 less the eight askers of intent's 16: role play alone (the owner's, 2026-11-30), no source.
    expect(ASKERS.intent.filter((id) => src.byId.has(`w:${id}`))).toEqual([]);
    // Less each companion's own pledge (4) and 12.1's boast (2); Honesty 7.14's 3, Humility Aristotle's 2 (2026-12-18).
    const tabled = [41, 29, 43, 31, 28, 42, 39, 54];
    const leadless = ALL.filter((v) => !src.all.some((s) => s.id.startsWith('w:stone:') && s.pays.some(([pv]) => pv === v)));
    expect(leadless).toHaveLength(1);
    const expected = tabled.map((n, v) => (v === leadless[0] ? n - 2 : n));
    expect(ALL.map((v) => offered('word', v))).toEqual(expected);
    expect(ALL.filter((v) => offered('word', v) === tabled[v] - 2)).toEqual(leadless);
  });

  it("offers each virtue's deeds before elevation, bonus, incidental and late sources aside, as the spec has them", () => {
    expect(ALL.map((v) => offered('deed', v))).toEqual([19, 19, 19, 21, 21, 21, 21, 17]);
    // Incidental: Honor's 26 finds, Valor's 56 depths; the bonus: the skull cast; late: the Abyss's altars and its entry.
    expect(ids('d:find:')).toHaveLength(26);
    expect(ids('d:depth:')).toHaveLength(56);
    expect(src.all.filter((s) => s.id.startsWith('d:find:') || s.id.startsWith('d:depth:')).every((s) => s.incidental && !s.bonus)).toBe(
      true,
    );
    expect(src.byId.get('d:skull')!.bonus).toBe(true);
    expect(src.byId.get('d:skull')!.pays.map(([v]) => v)).toEqual(ALL);
    expect(ids('d:altar:').every((id) => src.byId.get(id)!.late)).toBe(true);
    expect(src.byId.get(`d:dungeon:${SPIRITUALITY}`)!.late).toBe(true);
    // Humility, of no principle, takes a bonus of 2 from each of the bell, book and candle (the owner's, 2026-11-30).
    for (const t of ['bell', 'book', 'candle']) expect(src.byId.get(`d:thing:${t}`)!.bonusPays).toEqual([[HUMILITY, 2]]);
  });

  it("offers each dungeon's deepest level first reached as one Valor action, the Abyss's none (the owner's, 2026-12-18)", () => {
    const deepest = ids('a:deepest:');
    expect(deepest).toEqual(['a:deepest:0', 'a:deepest:1', 'a:deepest:2', 'a:deepest:3', 'a:deepest:4', 'a:deepest:5', 'a:deepest:6']);
    for (const id of deepest) {
      const s = src.byId.get(id)!;
      expect([s.pool, s.pays, !!s.incidental, !!s.late, !!s.bonus]).toEqual(['action', [[VALOR, 1]], false, false, false]);
    }
    // Valor's actions: the five firsts, the nine strongest kinds and the seven depths' ends.
    expect(offered('action', VALOR)).toBe(21);
  });

  it("offers the quest virtues' acts as the spec has them", () => {
    expect([...QUEST_VIRTUES].sort()).toEqual([HONESTY, SACRIFICE, SPIRITUALITY, HUMILITY]);
    // Honesty's offer is the four reagent vendors (an honest trade a place is incidental).
    expect(offered('action', HONESTY)).toBe(8);
    expect(ids('a:trade:').every((id) => src.byId.get(id)!.incidental)).toBe(true);
    expect(offered('action', SACRIFICE)).toBe(27);
    // Hawkwind's one source of 4 in place of eight of 1 (Spirituality), and of his first counsel's 2 (Humility).
    expect(offered('action', SPIRITUALITY)).toBeCloseTo(44.67, 2);
    expect(offered('action', HUMILITY)).toBe(20);
    // A spell first cast weighs a third; the creatures' kinds are named by their tiles.
    expect(src.byId.get('a:spell:0')!.weight).toBeCloseTo(1 / 3, 6);
    for (const id of [...ids('a:strong:'), ...ids('a:outlaw:'), ...ids('a:undead:')]) {
      const tile = Number(id.split(':')[2]);
      expect(data.exe.monsterNames[creatureIndex(tile)], id).toBeTruthy();
    }
    expect(ids('a:strong:')).toHaveLength(9);
    expect(ids('a:outlaw:')).toHaveLength(3);
    expect(ids('a:undead:')).toHaveLength(5);
  });

  it('charges each wrong as the penalty table has it (doubled with the new scale)', () => {
    const pays = Object.fromEntries(Object.entries(WRONGS).map(([k, w]) => [k, [...w.pays].map((p) => [...p])]));
    expect(pays).toEqual({
      boast: [[HUMILITY, -8]],
      lie: [[HONESTY, -6]],
      vendor: [
        [HONESTY, -8],
        [JUSTICE, -4],
        [HONOR, -4],
      ],
      townChest: [
        [HONESTY, -6],
        [JUSTICE, -6],
        [HONOR, -6],
      ],
      attackInnocent: [
        [COMPASSION, -16],
        [JUSTICE, -10],
        [HONOR, -10],
      ],
      judeBroken: [[HONOR, -20]],
      killCreature: [[COMPASSION, -4]],
      killTownsman: [
        [COMPASSION, -10],
        [JUSTICE, -10],
      ],
      cheat: [[HONESTY, -2]],
      fleeUnhurt: [[VALOR, -4]],
      battleLost: [[VALOR, -4]],
    });
    const putRight = Object.entries(WRONGS)
      .filter(([, w]) => w.mend === 'putRight')
      .map(([k]) => k);
    expect(putRight.sort()).toEqual(['boast', 'lie', 'vendor']);
  });

  it("pays the action virtues' repeatables as the spec has them", () => {
    const pays = Object.fromEntries(Object.entries(REPEATS).map(([k, p]) => [k, [...p].map((x) => [...x])]));
    expect(pays).toEqual({
      victory: [[VALOR, 1]],
      roomCleared: [[VALOR, 1]],
      thiefCaught: [[JUSTICE, 2]],
      outlawBeaten: [[JUSTICE, 1]],
      noneFled: [[HONOR, 1]],
    });
  });
});
