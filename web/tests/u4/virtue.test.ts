import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { beginBattle, type Battle } from '../../src/u4/game/battle.ts';
import { creatureIndex } from '../../src/u4/game/blows.ts';
import { endFight, fight, startFight, strikeFoe } from '../../src/u4/game/combat.ts';
import { attackAt } from '../../src/u4/game/attack.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { foesTurn } from '../../src/u4/game/foes.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { parseU4, restoreU4, serializeU4 } from '../../src/u4/game/saves.ts';
import { talkTo } from '../../src/u4/game/talk.ts';
import { enter } from '../../src/u4/game/town.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { useCommand } from '../../src/u4/game/use.ts';
import { bandWord, DEEDS, deed, newVirtueState, type DeedName } from '../../src/u4/game/virtue.ts';
import { FakePlatform } from '../helpers.ts';
import { field } from './fightHelpers.ts';
import { steps, u4Files } from './helpers.ts';
import { atShop, fakeView, said } from './shopHelpers.ts';
import { memoryStore, party } from './magicHelpers.ts';

const data = loadU4Data(u4Files());
beforeAll(() => {
  useLexicon(u4Lexicon(data));
  memoryStore();
});
afterAll(() => useStore());

/** A rat (0x90): not evil (C_0AFE). */
const RAT = 0x90;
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
    // Decisions 6 and 8.
    expect(row('victory', 'modern')).toEqual([[VALOR, 1]]);
    expect(row('memberKilled', 'modern')).toEqual([]);
    expect(row('killCreature', 'modern')).toEqual([[COMPASSION, -2]]);
    expect(row('killTownsman', 'modern')).toEqual([
      [COMPASSION, -5],
      [JUSTICE, -5],
    ]);
    // Decision 8 in Story too (the owner's follow-up); decision 6 Modern's alone.
    for (const name of ['victory', 'memberKilled'] as const) expect(row(name, 'story')).toEqual(row(name, 'modern'));
    for (const name of ['killCreature', 'killTownsman'] as const) expect(row(name, 'story')).toEqual(row(name, 'classic'));
    // The dungeons' decision 6, Modern's alone: valor for a room of evil foes left all dead (plan 7b).
    expect([row('roomCleared', 'classic'), row('roomCleared', 'story'), row('roomCleared', 'modern')]).toEqual([[], [], [[VALOR, 1]]]);
    // Every other deed the same amounts in every column (Story's and Modern's differ by their throttles).
    for (const name of Object.keys(DEEDS) as DeedName[])
      if (!['victory', 'memberKilled', 'killCreature', 'killTownsman', 'roomCleared'].includes(name)) {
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

describe('Story’s and Modern’s throttles (decision 2, decision 7)', () => {
  const EASED = ['story', 'modern'] as const;
  const no = ['nature', 'No'];

  it('counts each humility asker’s No once a game in Story and Modern', async () => {
    for (const rules of EASED) {
      const { g, p } = beside(14); // Julio
      g.options.rules = rules;
      g.words.learn(g, 'nature');
      g.s.moves = 32;
      g.s.lastKarmaTalk = 0;
      steps(g, p, [...no, K.Escape]);
      await talkTo(g, 'E');
      g.s.moves = 5000; // the tier long turned
      steps(g, p, [...no, K.Escape]);
      await talkTo(g, 'E');
      expect(g.s.karma[HUMILITY]).toBe(60);
      expect(g.virtue.humble).toEqual(['6.14']);
      // A boast still costs, every time.
      steps(g, p, ['nature', 'Yes', 'nature', 'Yes', K.Escape]);
      await talkTo(g, 'E');
      expect(g.s.karma[HUMILITY]).toBe(50);
    }
    // Classic: once in each tier, the same townsman again.
    const { g, p } = beside(14);
    g.options.rules = 'classic';
    g.words.learn(g, 'nature');
    g.s.moves = 32;
    g.s.lastKarmaTalk = 0;
    steps(g, p, [...no, K.Escape]);
    await talkTo(g, 'E');
    g.s.moves = 48;
    steps(g, p, [...no, K.Escape]);
    await talkTo(g, 'E');
    expect(g.s.karma[HUMILITY]).toBe(70);
  });

  it('pays each beggar once in a hundred moves in Story and Modern', async () => {
    for (const rules of EASED) {
      const { g, p } = beside(16); // Sprite
      g.options.rules = rules;
      g.s.gold = 100;
      g.s.moves = 32;
      g.s.lastKarmaTalk = 0;
      const give = ['Give', K.Up, Pad.A];
      steps(g, p, [...give, ...give, K.Escape]);
      await talkTo(g, 'E');
      g.s.moves = 80; // a new tier, the same hundred: nothing
      steps(g, p, [...give, K.Escape]);
      await talkTo(g, 'E');
      expect(g.s.karma[COMPASSION]).toBe(52);
      g.s.moves = 100;
      steps(g, p, [...give, K.Escape]);
      await talkTo(g, 'E');
      expect(g.s.karma[COMPASSION]).toBe(54);
      expect(g.virtue.alms).toEqual({ '6.16': 1 });
    }
  });

  it('pays the reagents once a visit to the town, never a short payment, in Story and Modern (the owner’s)', async () => {
    const buy = ['Sulfur Ash 2gp', K.Up, K.Up, Pad.A];
    const MOONGLOW = 5;
    for (const rules of EASED) {
      const { g, p, dir } = atShop(data, MOONGLOW, 'reagents');
      const counter = [g.s.x, g.s.y];
      g.options.rules = rules;
      g.s.gold = 100;
      g.s.karma.fill(50);
      // Two purchases paid in full, one talk: +2 once.
      steps(g, p, ['Yes', ...buy, Pad.A, 'Yes', ...buy, Pad.A, 'No']);
      await talkTo(g, dir, fakeView());
      expect([HONESTY, JUSTICE, HONOR].map((v) => g.s.karma[v])).toEqual([52, 52, 52]);
      // Talked to again in the same visit to the town: nothing more.
      steps(g, p, ['Yes', ...buy, Pad.A, 'No']);
      await talkTo(g, dir, fakeView());
      expect([HONESTY, JUSTICE, HONOR].map((v) => g.s.karma[v])).toEqual([52, 52, 52]);
      // Kept in the save: a reload in the town pays nothing more either.
      expect(g.virtue.reagents).toBe(true);
      // The town left and entered again: a new visit. A short payment first: -4, and nothing for it - then one paid in
      // full, +2.
      g.s.location = 0;
      [g.s.x, g.s.y] = data.exe.places[MOONGLOW - 1];
      enter(g, () => {});
      expect(g.virtue.reagents).toBe(false);
      [g.s.x, g.s.y] = counter;
      for (let i = 0; i < 32; i++) g.monsters.movement[i] = 0;
      steps(g, p, ['Yes', ...buy, K.Down, Pad.A, 'Yes', ...buy, Pad.A, 'No']);
      await talkTo(g, dir, fakeView());
      expect([HONESTY, JUSTICE, HONOR].map((v) => g.s.karma[v])).toEqual([50, 50, 50]);
    }
    // Classic: +2 each purchase, and after a short payment too.
    const { g, p, dir } = atShop(data, 5, 'reagents');
    g.options.rules = 'classic';
    g.s.gold = 100;
    g.s.karma.fill(50);
    steps(g, p, ['Yes', ...buy, Pad.A, 'Yes', ...buy, K.Down, Pad.A, 'No']);
    await talkTo(g, dir, fakeView());
    expect([HONESTY, JUSTICE, HONOR].map((v) => g.s.karma[v])).toEqual([50, 50, 50]);
  });

  it('asks for blood once in a hundred moves in Story and Modern', async () => {
    for (const rules of EASED) {
      const { g, p, dir } = atShop(data, 6, 'healer'); // Britain's
      g.options.rules = rules;
      g.s.size = 1;
      Object.assign(g.s.members[0], { hp: 800, maxHp: 800, status: 'G' });
      g.s.karma.fill(50);
      g.s.moves = 250;
      steps(g, p, ['No', 'Yes', 'No']); // no help; blood given; the next visit not asked
      await talkTo(g, dir, fakeView());
      await talkTo(g, dir, fakeView());
      expect([g.s.members[0].hp, g.s.karma[SACRIFICE], g.virtue.blood]).toEqual([700, 55, 2]);
      expect(said(p).match(/give 100pts of thy blood/g)).toHaveLength(1);
      g.s.moves = 300;
      steps(g, p, ['No', 'No!']); // asked again: refused, 5 lost
      await talkTo(g, dir, fakeView());
      expect(g.s.karma[SACRIFICE]).toBe(50);
    }
    // Classic: at every goodbye.
    const { g, p, dir } = atShop(data, 6, 'healer');
    g.options.rules = 'classic';
    g.s.size = 1;
    Object.assign(g.s.members[0], { hp: 800, maxHp: 800, status: 'G' });
    g.s.karma.fill(50);
    steps(g, p, ['No', 'Yes', 'No', 'Yes']);
    await talkTo(g, dir, fakeView());
    await talkTo(g, dir, fakeView());
    expect([g.s.members[0].hp, g.s.karma[SACRIFICE]]).toEqual([600, 60]);
  });

  it('pays fleeing the innocent only where none was harmed, once in a hundred moves', async () => {
    const rats = (rules: 'classic' | 'story' | 'modern'): ReturnType<typeof field> => {
      const f = field(
        [
          [3, 5],
          [8, 8],
        ],
        1,
        6,
        RAT,
      );
      f.b.foe = RAT;
      f.g.options.rules = rules;
      f.g.s.moves = 250;
      f.b.party[0] = { x: 2, y: 5, prevX: 2, prevY: 5 };
      return f;
    };
    for (const rules of EASED) {
      // Struck one, then fled: nothing.
      const hit = rats(rules);
      hit.b.foes[0]!.hp = 50;
      strikeFoe(hit.g, hit.view, 0, 0, 1); // wounded by the member, not killed
      expect(hit.b.foes[0]).not.toBeNull();
      endFightAfter(hit);
      expect(hit.b.harmed).toBe(true);
      expect([hit.g.s.karma[COMPASSION], hit.g.s.karma[JUSTICE]]).toEqual([50, 50]);
      // None harmed: +2 each, once in the hundred.
      const kind = rats(rules);
      endFightAfter(kind);
      expect([kind.g.s.karma[COMPASSION], kind.g.s.karma[JUSTICE]]).toEqual([52, 52]);
      expect(kind.g.virtue.fled).toBe(2);
      endFightAfter(kind);
      expect(kind.g.s.karma[COMPASSION]).toBe(52);
    }
    // Classic: every time, harmed or not.
    const c = rats('classic');
    c.b.harmed = true;
    endFightAfter(c);
    endFightAfter(c);
    expect(c.g.s.karma[COMPASSION]).toBe(54);
  });

  it('keeps Hawkwind’s farewell on a timer of his own in Story and Modern, the shrine’s in Classic', async () => {
    for (const rules of ['classic', ...EASED] as const) {
      const { g, p, dir } = atShop(data, 1, 'hawkwind');
      g.options.rules = rules;
      g.s.members[0].status = 'G';
      g.s.karma.fill(50);
      g.s.moves = 250;
      g.s.lastMeditation = 2; // a meditation this hundred
      steps(g, p, ['Take leave']);
      await talkTo(g, dir, fakeView());
      expect(g.s.karma[SPIRITUALITY]).toBe(rules === 'classic' ? 50 : 53);
      expect(g.s.lastMeditation).toBe(2);
      expect(g.virtue.hawkwind).toBe(rules === 'classic' ? -1 : 2);
      steps(g, p, ['Take leave']);
      await talkTo(g, dir, fakeView());
      expect(g.s.karma[SPIRITUALITY]).toBe(rules === 'classic' ? 50 : 53);
    }
  });
});

/** The fight's end, fled: the party gone from the field (endFight's C_837A). */
function endFightAfter(f: ReturnType<typeof field>): void {
  f.g.battle = f.b;
  endFight(f.g, f.view, 'fled');
}

describe('Story’s and Modern’s deeds (decisions 6 and 8)', () => {
  it('gives valor 1 for every victory over evil in Story and Modern, 0 or 1 in Classic', () => {
    for (const rules of ['classic', 'story', 'modern'] as const) {
      const f = field([]);
      f.g.options.rules = rules;
      f.g.random = () => 0; // the coin's 0
      endFight(f.g, f.view, 'won');
      expect(f.g.s.karma[VALOR]).toBe(rules === 'classic' ? 50 : 51);
    }
  });

  it('pays no sacrifice for a companion’s death in Story and Modern', async () => {
    for (const rules of ['classic', 'story', 'modern'] as const) {
      const f = field([[3, 5]], 2);
      f.g.options.rules = rules;
      f.g.s.members[1].hp = 1;
      f.b.foes[0]!.x = 3;
      f.b.foes[0]!.y = 6; // beside the second member
      f.b.foes[0]!.hp = 100; // not fleeing
      f.b.party[0] = { x: 9, y: 0, prevX: 9, prevY: 0 }; // the first far off
      // A roll that is no missile's (its low bits 3), past the armour, and a blow of 2 or more (modulo the orc's
      // power / 4).
      const most = data.exe.monsterHp[creatureIndex(0xc0)] >> 2;
      const roll = [...Array(64).keys()].map((k) => 255 - 4 * k).find((r) => r % most >= 2)!;
      f.g.random = () => roll;
      const before = f.g.s.karma[SACRIFICE];
      await foesTurn(f.g, f.view);
      expect(f.g.s.members[1].status).toBe('D');
      expect(f.g.s.karma[SACRIFICE] - before).toBe(rules === 'classic' ? 1 : 0);
    }
  });

  it('costs 2 compassion for a creature not evil killed, 5 compassion and 5 justice for a townsman, in Modern alone, in a fight the party began', () => {
    const kill = (rules: 'classic' | 'story' | 'modern', tile: number, killer = 0, provoked = true): number[] => {
      const f = field([[3, 5]], 1, 6, tile);
      f.g.options.rules = rules;
      f.b.provoked = provoked;
      strikeFoe(f.g, f.view, 0, killer, 255);
      expect(f.b.foes[0]).toBeNull();
      return [f.g.s.karma[COMPASSION], f.g.s.karma[JUSTICE]];
    };
    expect(kill('modern', RAT)).toEqual([48, 50]);
    expect(kill('modern', 0x50)).toEqual([45, 45]); // a guard, as any townsman
    expect(kill('modern', 0xc0)).toEqual([50, 50]); // an orc: evil
    expect(kill('modern', RAT, -1)).toEqual([50, 50]); // killed by no member (a field, another foe)
    // A fight the creatures began (rats coming at the party): nothing (the owner's).
    expect(kill('modern', RAT, 0, false)).toEqual([50, 50]);
    expect(kill('modern', 0x50, 0, false)).toEqual([50, 50]);
    for (const rules of ['classic', 'story'] as const) {
      expect(kill(rules, RAT)).toEqual([50, 50]);
      expect(kill(rules, 0x50)).toEqual([50, 50]);
    }
  });
});

describe('who began the fight (the owner’s, decision 6)', () => {
  /** The battles the game sets, in turn. */
  const battles = (g: U4Game): Battle[] => {
    const seen: Battle[] = [];
    let b: Battle | null = null;
    Object.defineProperty(g, 'battle', {
      get: () => b,
      set: (v: Battle | null) => {
        b = v;
        if (v) seen.push(v);
      },
    });
    return seen;
  };

  it('counts a fight begun by the party’s Attack, or by a town it turned on, as the party’s', async () => {
    // An attack on a creature in Britannia.
    const { g, p } = party(1);
    g.options.rules = 'modern';
    const n = g.monsters;
    n.tile[0] = n.baseTile[0] = RAT;
    [n.x[0], n.y[0], n.prevX[0], n.prevY[0]] = [g.s.x + 1, g.s.y, g.s.x + 1, g.s.y];
    const seen = battles(g);
    steps(g, p, [Pad.A, 'Attack! (east)']);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(seen.map((b) => b.provoked)).toEqual([true]);
    // A creature coming at the party: not.
    const f = field([]);
    f.g.battle = null;
    let r = 7;
    f.g.random = () => (r = (r * 37 + 11) & 0xff); // varying (a constant loops in the foes' placing)
    const met = battles(f.g);
    f.p.keys.push(K.Space);
    await expect(startFight(f.g, f.view, RAT, null, foesTurn)).rejects.toThrow(/ran out of keys/);
    expect(met.map((b) => b.provoked)).toEqual([false]);
    // A town: a guard coming at the party is the party's fight only once its attack has turned the town on it.
    for (const turned of [false, true]) {
      const town = beside(14);
      let q = 7;
      town.g.random = () => (q = (q * 37 + 11) & 0xff);
      const gn = town.g.monsters;
      gn.baseTile[3] = gn.tile[3] = 0x50;
      [gn.x[3], gn.y[3], gn.movement[3]] = [town.g.s.x, town.g.s.y + 1, 0xff];
      if (turned) attackAt(town.g, 'E', () => {});
      town.g.monsters.baseTile[town.slot] = 0; // Julio gone: the guard alone
      const fights = battles(town.g);
      town.p.keys.push(K.Space);
      await expect(new U4Play(town.g).run()).rejects.toThrow(/ran out of keys/);
      expect(fights.map((b) => b.provoked)).toEqual([turned]);
    }
  });
});

describe('the acts that cost, marked; Story’s question before an Eighth is lost (decision 5)', () => {
  /** A fight on grass, the member at the west edge against an orc: a flee west costs (evil, unhurt, wandering). */
  const atEdge = (rules: 'classic' | 'story' | 'modern'): ReturnType<typeof field> => {
    const f = field([[8, 5]]);
    f.g.options.rules = rules;
    f.b.party[0] = { x: 0, y: 5, prevX: 0, prevY: 5 };
    return f;
  };
  /** The menu's lines each time a key is waited for, the keys given in turn. */
  const menus = (f: { g: U4Game; p: FakePlatform }, keys: (number | string)[]): string[][] => {
    const shown: string[][] = [];
    const next = (steps(f.g, f.p, keys), f.p.next!);
    f.p.next = () => {
      shown.push([...(f.g.menuShown?.labels ?? [])]);
      return next();
    };
    return shown;
  };

  it('marks a flee that costs in Story and Modern, and never in Classic', async () => {
    for (const rules of ['story', 'modern'] as const) {
      const f = atEdge(rules);
      steps(f.g, f.p, [Pad.A, 'Flee! (west)']);
      expect(await fight(f.g, f.view)).toBe('fled');
      expect(f.said).toContain('Fleeing now costs valor and sacrifice!');
      expect([f.g.s.karma[VALOR], f.g.s.karma[SACRIFICE]]).toEqual([48, 48]);
      // Hurt, a flee costs nothing: no mark.
      const hurt = atEdge(rules);
      hurt.g.s.members[0].hp = 99;
      const shown = menus(hurt, [Pad.A, K.Escape, K.Left]);
      await fight(hurt.g, hurt.view);
      expect(shown[1]).not.toContain('Flee! (west)');
      expect(hurt.said).not.toContain('Fleeing now costs valor and sacrifice!');
    }
    const c = atEdge('classic');
    const shown = menus(c, [Pad.A, K.Escape, K.Left]);
    expect(await fight(c.g, c.view)).toBe('fled');
    expect(shown[1].some((l) => l.startsWith('Flee'))).toBe(false);
    expect(c.said).not.toContain('Fleeing now costs valor and sacrifice!');
    expect(c.g.s.karma[VALOR]).toBe(48);
  });

  it('marks the killing of the innocent in a fight the party began Attack! in Modern', async () => {
    for (const rules of ['classic', 'story', 'modern'] as const)
      for (const provoked of [true, false]) {
        const f = field([[3, 5]], 1, 6, RAT);
        f.g.options.rules = rules;
        f.b.provoked = provoked;
        const shown = menus(f, [Pad.A, K.Escape, K.Space]);
        await expect(fight(f.g, f.view)).rejects.toThrow(/ran out of keys/);
        expect(shown[1][0]).toBe(rules === 'modern' && provoked ? 'Attack! (east)' : 'Attack (east)');
      }
  });

  it('marks blood’s No in Story and Modern', async () => {
    for (const rules of ['classic', 'story', 'modern'] as const) {
      const { g, p, dir } = atShop(data, 6, 'healer');
      g.options.rules = rules;
      g.s.size = 1;
      Object.assign(g.s.members[0], { hp: 400, maxHp: 400, status: 'G' });
      g.s.karma.fill(50);
      steps(g, p, ['No', rules === 'classic' ? 'No' : 'No!']);
      await talkTo(g, dir, fakeView());
      expect(g.s.karma[SACRIFICE]).toBe(45);
    }
  });

  it('asks in Story before an act would lose an Eighth, by controller alone; B does nothing', async () => {
    // The flee: No (and B) keep the member on the field, no turn spent; Yes, lose it flees.
    const f = atEdge('story');
    f.g.s.karma[VALOR] = 0;
    steps(f.g, f.p, [K.Left, 'No', K.Left, K.Escape, K.Left, 'Yes, lose it']);
    expect(await fight(f.g, f.view)).toBe('fled');
    expect(f.said.filter((t) => t === 'Thou hast lost an Eighth!')).toHaveLength(1);
    expect(f.g.s.karma[VALOR]).toBe(97);
    // Blood refused: asked again on No; Yes gives it.
    const h = atShop(data, 6, 'healer');
    h.g.options.rules = 'story';
    h.g.s.size = 1;
    Object.assign(h.g.s.members[0], { hp: 400, maxHp: 400, status: 'G' });
    h.g.s.karma[SACRIFICE] = 0;
    steps(h.g, h.p, ['No', 'No!', 'No', 'Yes']);
    await talkTo(h.g, h.dir, fakeView());
    expect([h.g.s.karma[SACRIFICE], h.g.s.members[0].hp]).toEqual([0, 300]);
    // A boast: asked again on No.
    const j = beside(14);
    j.g.options.rules = 'story';
    j.g.words.learn(j.g, 'nature');
    j.g.s.karma[HUMILITY] = 0;
    steps(j.g, j.p, ['nature', 'Yes', 'No', 'No', K.Escape]);
    await talkTo(j.g, 'E');
    expect(j.g.s.karma[HUMILITY]).toBe(0);
    expect(j.p.log).toMatch(/You say: No/);
    // Paying short: dialled again on No.
    const r = atShop(data, 5, 'reagents');
    r.g.options.rules = 'story';
    r.g.s.gold = 100;
    r.g.s.karma[HONESTY] = 0;
    steps(r.g, r.p, ['Yes', 'Sulfur Ash 2gp', K.Up, K.Up, Pad.A, K.Down, Pad.A, 'No', Pad.A, 'No']);
    await talkTo(r.g, r.dir, fakeView());
    expect([r.g.s.karma[HONESTY], r.g.s.gold]).toEqual([0, 94]);
    // The skull held aloft: B at the question uses nothing.
    const u = beside(14);
    u.g.options.rules = 'story';
    u.g.s.items |= 1; // the skull
    u.g.s.karma[SPIRITUALITY] = 0;
    steps(u.g, u.p, ['Skull!', K.Escape]);
    expect(await useCommand(u.g, { say: () => {}, panel: () => {}, draw: () => {} })).toBe(false);
    expect(u.g.s.karma[SPIRITUALITY]).toBe(0);
    expect(u.g.monsters.baseTile.some((t) => t !== 0)).toBe(true);
  });

  it('asks before an attack or a town’s chest in play, the turn kept on No', async () => {
    const a = beside(14);
    a.g.options.rules = 'story';
    a.g.s.karma[COMPASSION] = 0;
    a.g.s.moves = 100;
    steps(a.g, a.p, [Pad.A, 'Attack! (east)', 'No']);
    await expect(new U4Play(a.g).run()).rejects.toThrow(/ran out of keys/);
    expect(a.p.log).not.toMatch(/\*\*\*\* Combat \*\*\*\*/);
    expect([a.g.s.karma[COMPASSION], a.g.s.moves]).toEqual([0, 100]);
    steps(a.g, a.p, [Pad.A, 'Attack! (east)', 'Yes, lose it']);
    await expect(new U4Play(a.g).run()).rejects.toThrow(/ran out of keys/);
    expect(a.p.log).toMatch(/\*\*\*\* Combat \*\*\*\*/);
    expect(a.g.s.karma[COMPASSION]).toBe(94);
    // A town's own chest (Moonglow's).
    const p = new FakePlatform();
    const g = new U4Game(data, p);
    g.options.input = 'controller';
    g.options.rules = 'story';
    g.s.size = 1;
    g.s.karma.fill(50);
    g.s.karma[HONOR] = 0;
    [g.s.x, g.s.y] = data.exe.places[4];
    enter(g, () => {});
    for (let i = 0; i < 32; i++) g.monsters.movement[i] = 0;
    const at = g.town!.map.indexOf(0x3c);
    [g.s.x, g.s.y] = [at % 32, at >> 5];
    g.s.moves = 100;
    steps(g, p, [Pad.A, 'Steal chest', 'No']);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect([g.town!.map[at], g.s.karma[HONOR], g.s.moves]).toEqual([0x3c, 0, 100]);
  });

  it('never asks in Classic or Modern', async () => {
    for (const rules of ['classic', 'modern'] as const) {
      const f = atEdge(rules);
      f.g.s.karma[VALOR] = 0;
      f.p.keys.push(K.Left);
      expect(await fight(f.g, f.view)).toBe('fled');
      expect(f.g.s.karma[VALOR]).toBe(97);
    }
  });
});

describe('the virtues shown (decision 4)', () => {
  it('names each virtue’s band as Hawkwind reads it: four words and Ready at 99, the ankh for an Eighth', () => {
    expect([0, 1, 19, 20, 39, 40, 59, 60, 98, 99].map(bandWord)).toEqual([
      null,
      'Astray',
      'Astray',
      'Wavering',
      'Wavering',
      'Seeking',
      'Seeking',
      'Steadfast',
      'Steadfast',
      'Ready',
    ]);
  });

  it('shows the eight from A’s menu by controller alone, no turn, no numbers', async () => {
    const { g, p } = beside(14);
    g.s.karma = [0, 10, 25, 45, 70, 99, 50, 98];
    g.s.moves = 100;
    g.s.gems = 1; // (the bar steps over a grey line: none on the way)
    steps(g, p, [Pad.A, 'Virtues', Pad.B]);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(g.s.moves).toBe(100);
    const rows = p.rows.map((r) => r.slice(1, 23).join(''));
    const names = data.exe.names.slice(151, 159);
    const words = ['\0', 'Astray', 'Wavering', 'Seeking', 'Steadfast', 'Ready', 'Seeking', 'Steadfast'];
    // Each band on the line under its virtue, a space clear of the frame: "Spirituality" and "Steadfast" side by side
    // were the view's whole width, run together and onto its edge.
    names.forEach((name, v) => {
      const at = rows.findIndex((r) => r.trimStart().startsWith(name));
      expect(at, name).toBeGreaterThan(0);
      expect(rows[at].trim()).toBe(name);
      expect(rows[at + 1].trim()).toBe(words[v]);
      for (const r of [rows[at], rows[at + 1]]) {
        expect(r).not.toMatch(/\d/);
        expect([r[0], r[21]], name).toEqual([' ', ' ']); // nothing against the frame, left or right
      }
    });
  });
});
