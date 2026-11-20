import { beforeAll, describe, expect, it } from 'vitest';
import { useLexicon } from '../../src/game/lexicon.ts';
import { attackDir, stepMember } from '../../src/u4/game/combat.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { foesTurn } from '../../src/u4/game/foes.ts';
import type { U4Game } from '../../src/u4/game/game.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import type { FakePlatform } from '../helpers.ts';
import { field, rolls } from './fightHelpers.ts';
import { u4Files } from './helpers.ts';

/** Ultima IV's effects in a fight (plan 11b): each event plays its map entry, in order. */

const data = loadU4Data(u4Files());
beforeAll(() => useLexicon(u4Lexicon(data)));

/** Each effect asked for, by name and argument. */
function heard(g: U4Game, p: FakePlatform): [string, number | undefined][] {
  const calls: [string, number | undefined][] = [];
  p.sound.named = (name, arg) => (calls.push([name, arg]), Promise.resolve());
  void g;
  return calls;
}
const names = (calls: [string, number | undefined][]): string[] => calls.map(([n]) => n);

describe('the party’s side (combat.ts)', () => {
  it('swings, then hits the foe', async () => {
    const f = field([[3, 5]]);
    const calls = heard(f.g, f.p);
    await attackDir(f.g, f.view, 0, 'E');
    await f.g.sounding;
    expect(names(calls)).toEqual(['partyAttack', 'foeHit']);
  });

  it('swings at the air', async () => {
    const f = field([]);
    const calls = heard(f.g, f.p);
    await attackDir(f.g, f.view, 0, 'E');
    await f.g.sounding;
    expect(names(calls)).toEqual(['partyAttack']);
  });

  it('clicks a step twice, buzzes a step blocked, and sounds a member fleeing', async () => {
    const f = field([], 2);
    const calls = heard(f.g, f.p);
    stepMember(f.g, f.view, 1, 'N'); // onto the member before it
    stepMember(f.g, f.view, 0, 'E');
    f.b.party[0] = { x: 0, y: 5, prevX: 0, prevY: 5 };
    stepMember(f.g, f.view, 0, 'W');
    await f.g.sounding;
    expect(names(calls)).toEqual(['blocked', 'fightStep', 'flees']);
  });
});

describe('the foes’ side (foes.ts)', () => {
  it('strikes a member: the blow, then the hurt', async () => {
    const f = field([[3, 5]]);
    f.b.foes[0]!.hp = 80;
    f.g.options.rules = 'classic';
    rolls(f.g, [100, 100, 100, 7]);
    const calls = heard(f.g, f.p);
    await foesTurn(f.g, f.view);
    expect(names(calls)).toEqual(['foeBlow', 'memberHurt']);
  });

  it('swings even where the armour turns the blow (C_9BE5: sound(5) before the armour’s roll)', async () => {
    const f = field([[3, 5]]);
    f.b.foes[0]!.hp = 80;
    rolls(f.g, [100, 100, 50, 7]); // no missile, no spell; the armour's roll 50: turned
    const calls = heard(f.g, f.p);
    await foesTurn(f.g, f.view);
    expect(f.g.s.members[0].hp).toBe(100);
    expect(names(calls)).toEqual(['foeBlow']);
  });

  it('shoots a poison missile: its flight, then the member struck', async () => {
    const f = field([[6, 5]], 1, 6, 0x98);
    f.b.foes[0]!.hp = 80;
    rolls(f.g, [100, 100]);
    const calls = heard(f.g, f.p);
    await foesTurn(f.g, f.view);
    expect(names(calls)).toEqual(['foeFire', 'memberStruck']);
  });

  it('casts a Balron’s sleep with its warble', async () => {
    const f = field([[6, 5]], 1, 6, 0xfc);
    f.b.foes[0]!.hp = 200;
    rolls(f.g, [1, 0, 0]); // no missile; the sleep (0 & 3); the member slept (0 & 1: no - 1)
    const calls = heard(f.g, f.p);
    await foesTurn(f.g, f.view);
    expect(names(calls)).toContain('foeSleep');
  });

  it('sounds a foe fleeing, and a member killed in their own voice', async () => {
    const f = field([[3, 5]]);
    f.b.foes[0]!.hp = 1; // under 24: it flees, away from the member
    f.b.foes[0]!.x = 10;
    const calls = heard(f.g, f.p);
    await foesTurn(f.g, f.view);
    expect(names(calls)).toContain('flees');
    const k = field([[3, 5]]);
    k.b.foes[0]!.hp = 80;
    k.g.options.rules = 'classic';
    k.g.s.members[0].hp = 1;
    k.g.s.members[0].sex = '\x0c';
    rolls(k.g, [100, 100, 100, 7]);
    const died = heard(k.g, k.p);
    await foesTurn(k.g, k.view);
    expect(died).toContainEqual(['death', 0x0c]);
  });
});
