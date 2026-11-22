import { beforeAll, describe, expect, it } from 'vitest';
import { K } from '../../src/game/io.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { fight } from '../../src/u4/game/combat.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { fieldOnFoe, foesTurn, gremlinTakes } from '../../src/u4/game/foes.ts';
import type { Rules } from '../../src/game/settings.ts';
import { setAura } from '../../src/u4/game/aura.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { field, rolls } from './fightHelpers.ts';
import { u4Files } from './helpers.ts';

const data = loadU4Data(u4Files());
beforeAll(() => useLexicon(u4Lexicon(data)));
const COMPASSION = 1;
const JUSTICE = 3;

describe('the foes’ turns (C_9F7B, C_9CBC)', () => {
  it('approaches the nearest member and strikes when beside', async () => {
    const far = field([[5, 5]]);
    far.b.foes[0]!.hp = 80;
    await foesTurn(far.g, far.view);
    expect(far.b.foes[0]).toMatchObject({ x: 4, y: 5 });
    const near = field([[3, 5]]);
    near.b.foes[0]!.hp = 80;
    near.g.options.rules = 'classic'; // the armour alone, no bonus
    rolls(near.g, [100, 100, 100, 7]); // no missile, no spell; the armour's 96 under 100: struck; 7 % 20 (an orc's 80 / 4)
    await foesTurn(near.g, near.view);
    expect(near.g.s.members[0].hp).toBe(93);
  });

  it('turns a blow on the member’s armour, and on Protection one time in two', async () => {
    const armour = field([[3, 5]]);
    armour.b.foes[0]!.hp = 80;
    rolls(armour.g, [100, 100, 50, 7]);
    await foesTurn(armour.g, armour.view);
    expect(armour.g.s.members[0].hp).toBe(100);
    const shielded = field([[3, 5]]);
    shielded.b.foes[0]!.hp = 80;
    setAura(shielded.g, 'P', 3);
    rolls(shielded.g, [100, 100, 101, 7]);
    await foesTurn(shielded.g, shielded.view);
    expect(shielded.g.s.members[0].hp).toBe(100);
  });

  it('shoots its missile one turn in four: poison only at the Good, sleep half the time', async () => {
    const spider = field([[6, 5]], 1, 6, 0x98);
    spider.b.foes[0]!.hp = 80;
    rolls(spider.g, [100, 100]); // a missile (100 & 3 = 0); the poison takes (100 & 1 = 0)
    await foesTurn(spider.g, spider.view);
    expect(spider.said.join(' ')).toMatch(/Poisoned!/);
    expect(spider.g.s.members[0].status).toBe('P');
    const sleeper = field([[6, 5]], 1, 6, 0x98);
    sleeper.b.foes[0]!.hp = 80;
    sleeper.g.s.members[0].status = 'P';
    rolls(sleeper.g, [100, 100]);
    await foesTurn(sleeper.g, sleeper.view);
    expect(sleeper.said).toContain('Failed.');
    const slept = field([[6, 5]], 1, 6, 0xb8);
    slept.b.foes[0]!.hp = 80;
    rolls(slept.g, [100, 101]); // a missile; the sleep fails (101 & 1)
    await foesTurn(slept.g, slept.view);
    expect(slept.g.s.members[0].status).toBe('G');
  });

  it('puts the party to sleep, the Balron or the Reaper, unless Negate is up', async () => {
    const balron = field([[8, 5]], 1, 6, 0xfc);
    balron.b.foes[0]!.hp = 200;
    rolls(balron.g, [101, 100, 101]); // no missile; the spell; the member asleep (101 & 1)
    await foesTurn(balron.g, balron.view);
    expect(balron.g.s.members[0].status).toBe('S');
    const negated = field([[8, 5]], 1, 6, 0xfc);
    negated.b.foes[0]!.hp = 200;
    setAura(negated.g, 'N', 2);
    rolls(negated.g, [101, 100, 101]);
    await foesTurn(negated.g, negated.view);
    expect(negated.g.s.members[0].status).toBe('G');
  });

  it('never puts a poisoned member to sleep by a foe’s spell or missile, but a sleep field does; Negate stills the Reaper too (the journal’s Tips)', async () => {
    for (const tile of [0xfc, 0xb0]) {
      const f = field([[8, 5]], 1, 6, tile);
      f.b.foes[0]!.hp = 200;
      f.g.s.members[0].status = 'P';
      rolls(f.g, [101, 100, 101]); // no missile; the spell; would sleep (101 & 1)
      await foesTurn(f.g, f.view);
      expect(f.g.s.members[0].status).toBe('P');
      const negated = field([[8, 5]], 1, 6, tile);
      negated.b.foes[0]!.hp = 200;
      setAura(negated.g, 'N', 2);
      rolls(negated.g, [101, 100, 101]);
      await foesTurn(negated.g, negated.view);
      expect(negated.g.s.members[0].status).toBe('G');
    }
    const gazer = field([[6, 5]], 1, 6, 0xb8);
    gazer.b.foes[0]!.hp = 80;
    gazer.g.s.members[0].status = 'P';
    rolls(gazer.g, [100, 100]); // a missile; the sleep would take (100 & 1 = 0)
    await foesTurn(gazer.g, gazer.view);
    expect(gazer.g.s.members[0].status).toBe('P');
    // A sleep field in a fight takes one poisoned (combat.ts afterTurn).
    const fieldSleep = field([[9, 9]]);
    fieldSleep.g.s.members[0].status = 'P';
    fieldSleep.b.field[5 * 11 + 2] = 0x47;
    fieldSleep.p.keys.push(K.Space); // the member passes, on the field
    const round = fight(fieldSleep.g, fieldSleep.view, () => Promise.reject(new Error('the foes’ half')));
    await expect(round).rejects.toThrow(/the foes’ half/);
    expect(fieldSleep.g.s.members[0].status).toBe('S');
  });

  it('flees under 24 hit points, off the field: compassion and justice up for a non-evil one', async () => {
    const { g, b, view, said } = field([[10, 5]], 1, 6, 0x90);
    await foesTurn(g, view);
    expect(b.foes[0]).toBeNull();
    expect(said.join(' ')).toMatch(/Flees!/);
    expect([g.s.karma[COMPASSION], g.s.karma[JUSTICE]]).toEqual([51, 51]);
  });

  it('steals food: Classic’s gremlin 25 rations each turn beside a member, blow or no blow; Modern’s 15 and Story’s 5, only with a blow that lands (the owner’s, after 12e)', async () => {
    /** A gremlin beside the member, 30 rations: its turn, the member's armour or Protection turning the blow or not. */
    const gremlin = async (rules: Rules, turned: 'no' | 'armour' | 'protection'): Promise<[number, boolean]> => {
      const f = field([[3, 5]], 1, 6, 0xa8);
      f.g.options.rules = rules;
      f.b.foes[0]!.hp = 80;
      f.g.s.food = 3000;
      if (turned === 'armour') f.g.s.members[0].armour = 7; // the mystic robe's 248 turns a roll of 100
      if (turned === 'protection') setAura(f.g, 'P', 3);
      rolls(f.g, [], turned === 'protection' ? 101 : 100); // no missile, no spell; 101 & 1: Protection turns it
      const calls: string[] = [];
      f.p.sound.named = (name) => (calls.push(name), Promise.resolve());
      await foesTurn(f.g, f.view);
      await f.g.sounding;
      return [f.g.s.food, calls.includes('stolen')];
    };
    for (const turned of ['no', 'armour', 'protection'] as const) expect(await gremlin('classic', turned), turned).toEqual([500, true]);
    expect(await gremlin('modern', 'no')).toEqual([1500, true]);
    expect(await gremlin('story', 'no')).toEqual([2500, true]);
    for (const rules of ['modern', 'story'] as const)
      for (const turned of ['armour', 'protection'] as const)
        expect(await gremlin(rules, turned), `${rules} ${turned}`).toEqual([3000, false]);
    expect([gremlinTakes('classic'), gremlinTakes('modern'), gremlinTakes('story')]).toEqual([2500, 1500, 500]);
  });

  it('steals gold (the rogue), never more gold than there is', async () => {
    const rogue = field([[3, 5]], 1, 6, 0xc8);
    rogue.b.foes[0]!.hp = 80;
    rogue.g.s.gold = 5;
    rolls(rogue.g, [101, 100, 0, 63]); // the theft (0 & 3), 63 of it
    await foesTurn(rogue.g, rogue.view);
    expect(rogue.g.s.gold).toBe(0);
  });

  it('teleports a wisp, and that is its turn', async () => {
    const { g, b, view } = field([[3, 5]], 1, 6, 0xdc);
    b.foes[0]!.hp = 80;
    rolls(g, [0, 7, 7]); // the teleport (0 & 7), to (7, 7)
    await foesTurn(g, view);
    expect(b.foes[0]).toMatchObject({ x: 7, y: 7 });
    expect(g.s.members[0].hp).toBe(100);
  });

  it('puts a creature to sleep in a sleep field as the Apple II does: the weak, not the strong', () => {
    const weak = field([[6, 6]]);
    weak.b.field[6 * 11 + 6] = 0x47;
    fieldOnFoe(weak.g, weak.view, 0);
    expect(weak.b.foes[0]!.asleep).toBe(true);
    const strong = field([[6, 6]]);
    strong.b.foes[0]!.hp = 200;
    strong.b.field[6 * 11 + 6] = 0x47;
    fieldOnFoe(strong.g, strong.view, 0);
    expect(strong.b.foes[0]!.asleep).toBe(false);
    const undead = field([[6, 6]], 1, 6, 0x9c);
    undead.b.field[6 * 11 + 6] = 0x47;
    fieldOnFoe(undead.g, undead.view, 0);
    expect(undead.b.foes[0]!.asleep).toBe(false);
  });

  it('shows a mimic as a chest until it is near', async () => {
    const far = field([[8, 5]], 1, 6, 0xac);
    far.b.foes[0]!.hp = 80;
    rolls(far.g, [101]);
    await foesTurn(far.g, far.view);
    expect(far.b.foes[0]).toMatchObject({ tile: 0x3c, x: 8 });
    const near = field([[5, 5]], 1, 6, 0xac);
    near.b.foes[0]!.hp = 80;
    rolls(near.g, [101]);
    await foesTurn(near.g, near.view);
    expect(near.b.foes[0]).toMatchObject({ tile: 0xac, x: 5 }); // shown, and it never moves
  });
});
