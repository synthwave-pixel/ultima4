import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { beginBattle } from '../../src/u4/game/battle.ts';
import { fight } from '../../src/u4/game/combat.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { parseU4, restoreU4, serializeU4 } from '../../src/u4/game/saves.ts';
import { talkTo } from '../../src/u4/game/talk.ts';
import { enter } from '../../src/u4/game/town.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { DEEDS, deed, newVirtueState, type DeedName } from '../../src/u4/game/virtue.ts';
import { FakePlatform } from '../helpers.ts';
import { field } from './fightHelpers.ts';
import { steps, u4Files } from './helpers.ts';
import { memoryStore } from './magicHelpers.ts';

const data = loadU4Data(u4Files());
beforeAll(() => {
  useLexicon(u4Lexicon(data));
  memoryStore();
});
afterAll(() => useStore());

const [HONESTY, COMPASSION, VALOR, JUSTICE, SACRIFICE, HONOR, SPIRITUALITY, HUMILITY] = [0, 1, 2, 3, 4, 5, 6, 7];

/** A game in Britain beside its townsman of record `n` (16 Sprite the beggar, 14 Julio), him to the east. */
function beside(n: number): { g: U4Game; p: FakePlatform; slot: number } {
  const p = new FakePlatform();
  const g = new U4Game(data, p);
  g.options.input = 'controller';
  g.s.size = 1;
  g.s.karma.fill(50);
  [g.s.x, g.s.y] = data.exe.places[5];
  enter(g, () => {});
  for (let i = 0; i < 32; i++) g.monsters.movement[i] = 0;
  const slot = g.monsters.talk.indexOf(n);
  [g.s.x, g.s.y] = [g.monsters.x[slot] - 1, g.monsters.y[slot]];
  g.random = () => 0xfe;
  return { g, p, slot };
}

describe('the deed table (virtue.ts DEEDS)', () => {
  it('holds every deed of the audit, by column', () => {
    const row = (name: DeedName, rules: 'classic' | 'story' | 'modern'): (readonly [number, number | 'coin'])[] => [...DEEDS[name][rules]];
    // The audit's section 1, Classic's column: 1985's (the Apple II's design, the bugs fixed).
    expect(row('boast', 'classic')).toEqual([[HUMILITY, -5]]);
    expect(row('humble', 'classic')).toEqual([[HUMILITY, 10]]);
    expect(row('alms', 'classic')).toEqual([[COMPASSION, 2]]);
    expect(row('lastGold', 'classic')).toEqual([[SACRIFICE, 3]]);
    expect(row('attackInnocent', 'classic')).toEqual([
      [COMPASSION, -5],
      [JUSTICE, -3],
      [HONOR, -3],
    ]);
    expect(row('townChest', 'classic')).toEqual([HONESTY, JUSTICE, HONOR].map((v) => [v, -1]));
    expect(row('fleeUnhurt', 'classic')).toEqual([
      [VALOR, -2],
      [SACRIFICE, -2],
    ]);
    expect(row('battleLost', 'classic')).toEqual([[VALOR, -2]]);
    expect(row('fledInnocent', 'classic')).toEqual([
      [COMPASSION, 2],
      [JUSTICE, 2],
    ]);
    expect(row('foeFlees', 'classic')).toEqual([
      [COMPASSION, 1],
      [JUSTICE, 1],
    ]);
    expect(row('victory', 'classic')).toEqual([[VALOR, 'coin']]);
    expect(row('memberKilled', 'classic')).toEqual([[SACRIFICE, 1]]);
    expect(row('reagents', 'classic')).toEqual([HONESTY, JUSTICE, HONOR].map((v) => [v, 2]));
    expect(row('reagentsShort', 'classic')).toEqual([HONESTY, JUSTICE, HONOR].map((v) => [v, -4]));
    expect(row('blood', 'classic')).toEqual([[SACRIFICE, 5]]);
    expect(row('bloodRefused', 'classic')).toEqual([[SACRIFICE, -5]]);
    expect(row('hawkwind', 'classic')).toEqual([[SPIRITUALITY, 3]]);
    expect(row('find', 'classic')).toEqual([[HONOR, 5]]);
    expect(row('skullAloft', 'classic')).toEqual([0, 1, 2, 3, 4, 5, 6, 7].map((v) => [v, -5]));
    expect(row('skullCast', 'classic')).toEqual([0, 1, 2, 3, 4, 5, 6, 7].map((v) => [v, 10]));
    expect(row('meditation', 'classic')).toEqual([[SPIRITUALITY, 3]]);
    expect(row('wrongMantra', 'classic')).toEqual([[SPIRITUALITY, -3]]);
    expect(row('killCreature', 'classic')).toEqual([]);
    expect(row('killTownsman', 'classic')).toEqual([]);
    // Decisions 6 and 8, in Modern alone; Story keeps Classic's amounts.
    expect(row('victory', 'modern')).toEqual([[VALOR, 1]]);
    expect(row('memberKilled', 'modern')).toEqual([]);
    expect(row('killCreature', 'modern')).toEqual([[COMPASSION, -2]]);
    expect(row('killTownsman', 'modern')).toEqual([
      [COMPASSION, -5],
      [JUSTICE, -5],
    ]);
    for (const name of ['victory', 'memberKilled', 'killCreature', 'killTownsman'] as const)
      expect(row(name, 'story')).toEqual(row(name, 'classic'));
    // Every other deed the same amounts in every column (Story's and Modern's differ by their throttles).
    for (const name of Object.keys(DEEDS) as DeedName[])
      if (!['victory', 'memberKilled', 'killCreature', 'killTownsman'].includes(name)) {
        expect(row(name, 'story')).toEqual(row(name, 'classic'));
        expect(row(name, 'modern')).toEqual(row(name, 'classic'));
      }
  });

  it('applies a deed through karma_inc and karma_dec: 99 at most, an Eighth lost from 0, never wrapped', () => {
    const g = new U4Game(data, new FakePlatform());
    g.options.rules = 'classic';
    const said: string[] = [];
    const say = (t: string): void => void said.push(t);
    g.s.karma.fill(50);
    deed(g, 'meditation', say, 3);
    expect(g.s.karma[SPIRITUALITY]).toBe(59);
    g.s.karma[HUMILITY] = 95;
    deed(g, 'humble', say);
    expect(g.s.karma[HUMILITY]).toBe(99);
    g.s.karma[HUMILITY] = 3;
    deed(g, 'boast', say);
    expect(g.s.karma[HUMILITY]).toBe(1); // the PC's word wrapped to 65534: the port's 1
    g.s.karma[SACRIFICE] = 0;
    deed(g, 'lastGold', say);
    expect(g.s.karma[SACRIFICE]).toBe(0); // an Eighth is not raised
    deed(g, 'bloodRefused', say);
    expect(g.s.karma[SACRIFICE]).toBe(94);
    expect(said).toEqual(['Thou hast lost an Eighth!']);
    // Classic's valor at a victory: 0 or 1 by the roll's low bit.
    g.s.karma[VALOR] = 50;
    g.random = () => 1;
    deed(g, 'victory', say);
    g.random = () => 2;
    deed(g, 'victory', say);
    expect(g.s.karma[VALOR]).toBe(51);
  });

  it('takes valor and sacrifice for fleeing unhurt in a wandering fight, never in a camp’s or an inn’s ambush', async () => {
    // A wandering creature's fight (MOD_COMBAT): as 1985.
    const wild = field([[8, 5]]);
    wild.b.party[0] = { x: 0, y: 5, prevX: 0, prevY: 5 };
    wild.p.keys.push(K.Left);
    await fight(wild.g, wild.view);
    expect([wild.g.s.karma[VALOR], wild.g.s.karma[SACRIFICE]]).toEqual([48, 48]);
    // The ambushes (MOD_COM_CAMP: U4_COMBB.C:101, ULT4.s:7308-7310): the camp's and the inn's fields, nothing taken.
    for (const camp of ['CAMP.CON', 'INN.CON']) {
      const f = field([[8, 5]]);
      const b = beginBattle(f.g, 0xc0, null, camp);
      expect(b.ambush).toBe(true);
      b.foes.fill(null);
      b.foes[0] = { tile: 0xc0, base: 0xc0, x: 8, y: 5, prevX: 8, prevY: 5, hp: 10, asleep: false };
      b.party.fill(null);
      b.party[0] = { x: 0, y: 5, prevX: 0, prevY: 5 };
      b.field.fill(0x04);
      f.p.keys.push(K.Left);
      await fight(f.g, f.view);
      expect([f.g.s.karma[VALOR], f.g.s.karma[SACRIFICE]]).toEqual([50, 50]);
    }
    expect(beginBattle(field([]).g, 0xc0, null).ambush).toBe(false);
  });

  it('gives 3 sacrifice for the last gold to a beggar, in every mode', async () => {
    for (const rules of ['classic', 'story', 'modern'] as const) {
      const { g, p } = beside(16); // Sprite, the beggar
      g.options.rules = rules;
      g.s.gold = 5;
      g.s.moves = 32;
      g.s.lastKarmaTalk = 2; // the alms' tier spent: no compassion
      steps(g, p, ['Give', K.Up, K.Up, K.Up, K.Up, Pad.A, 'Give', K.Up, Pad.A, K.Escape]); // 4 gold, then the last 1
      await talkTo(g, 'E');
      expect(g.s.gold).toBe(0);
      expect(g.s.karma[SACRIFICE]).toBe(53);
      expect(g.s.karma[HONOR]).toBe(50); // not the Apple II's honor
    }
  });

  it('resets the talk timer only for a humility answer or a gift, as the Apple II', async () => {
    // Pepper's question is not humility's: answered, the timer stays (the PC reset it after any answer).
    const { g, p } = beside(5);
    g.options.rules = 'classic';
    g.words.learn(g, 'bard');
    g.s.moves = 32;
    g.s.lastKarmaTalk = 0;
    steps(g, p, ['bard', 'No', K.Escape]);
    await talkTo(g, 'E');
    expect(p.log).toMatch(/You say: No/);
    expect(g.s.lastKarmaTalk).toBe(0);
    // Julio asks humility's: a No pays and sets it; a second in the tier pays nothing.
    const h = beside(14);
    h.g.options.rules = 'classic';
    h.g.words.learn(h.g, 'nature');
    h.g.s.moves = 32;
    h.g.s.lastKarmaTalk = 0;
    steps(h.g, h.p, ['nature', 'No', 'nature', 'No', K.Escape]);
    await talkTo(h.g, 'E');
    expect([h.g.s.karma[HUMILITY], h.g.s.lastKarmaTalk]).toEqual([60, 2]);
    // A boast sets it too (TALK.s:640-642): the No after it in the tier pays nothing.
    const b = beside(14);
    b.g.options.rules = 'classic';
    b.g.words.learn(b.g, 'nature');
    b.g.s.moves = 32;
    b.g.s.lastKarmaTalk = 0;
    steps(b.g, b.p, ['nature', 'Yes', 'nature', 'No', K.Escape]);
    await talkTo(b.g, 'E');
    expect([b.g.s.karma[HUMILITY], b.g.s.lastKarmaTalk]).toEqual([45, 2]);
  });

  it('keeps the virtues’ state in the save', () => {
    const g = new U4Game(data, new FakePlatform());
    expect(g.virtue).toEqual(newVirtueState());
    g.virtue.alms['6.16'] = 3;
    g.virtue.humble.push('6.14');
    Object.assign(g.virtue, { blood: 4, hawkwind: 5, fled: 6 });
    const saved = parseU4(JSON.stringify(serializeU4(g)));
    const back = new U4Game(data, new FakePlatform());
    restoreU4(back, saved);
    expect(back.virtue).toEqual(g.virtue);
    // An older save, none kept: a fresh state.
    delete (saved as { virtue?: unknown }).virtue;
    restoreU4(back, saved);
    expect(back.virtue).toEqual(newVirtueState());
  });
});
