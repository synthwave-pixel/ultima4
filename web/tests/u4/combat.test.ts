import { beforeAll, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { beginBattle, type Battle } from '../../src/u4/game/battle.ts';
import { attackDir, fight, reachFoe, type CombatView } from '../../src/u4/game/combat.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { FakePlatform } from '../helpers.ts';
import { steps, u4Files } from './helpers.ts';

const data = loadU4Data(u4Files());
beforeAll(() => useLexicon(u4Lexicon(data)));
const ORC = 0xc0;
const SWORD = 6;
const BOW = 7;
const DAGGER = 2;
const HALBERD = 10;

/** A fight on open grass: the members at (2, 5), (2, 6) ...; one orc of 10 hit points where `foes` says. */
function field(
  foes: [number, number][],
  size = 1,
  weapon = SWORD,
): { g: U4Game; p: FakePlatform; b: Battle; view: CombatView; said: string[] } {
  const p = new FakePlatform();
  const g = new U4Game(data, p);
  g.options.input = 'controller';
  g.s.size = size;
  for (let i = 0; i < size; i++) Object.assign(g.s.members[i], { status: 'G', hp: 100, maxHp: 100, str: 20, dex: 50, weapon, cls: 2 });
  g.s.karma = Array<number>(8).fill(50);
  const b = beginBattle(g, ORC, null);
  b.field.fill(0x04);
  b.foes.fill(null);
  foes.forEach(([x, y], i) => (b.foes[i] = { tile: ORC, base: ORC, x, y, prevX: x, prevY: y, hp: 10, asleep: false }));
  for (let i = 0; i < size; i++) b.party[i] = { x: 2, y: 5 + i, prevX: 2, prevY: 5 + i };
  // 100: a hit at 50 dexterity (under 228); 100 % (20 + the sword's 64) = 16, past the orc's 10.
  g.random = () => 100;
  const said: string[] = [];
  const view: CombatView = { draw: () => {}, say: (t) => void said.push(t), idle: () => {}, panel: () => {} };
  return { g, p, b, view, said };
}

describe('a member’s turn (COM_main, C_61D1, C_7AE3)', () => {
  it('attacks a foe beside the member, and walks into a foe to attack it', async () => {
    const walked = field([[3, 5]]);
    walked.p.keys.push(K.Right);
    expect(await fight(walked.g, walked.view)).toBe('won');
    expect(walked.said).toContain('Orc Killed!');
    expect(walked.b.party[0]).toMatchObject({ x: 2, y: 5 }); // struck, not stepped
    const menu = field([[3, 5]]);
    steps(menu.g, menu.p, [Pad.A, 'Attack (east)']);
    expect(await fight(menu.g, menu.view)).toBe('won');
  });

  it('reaches two squares with a halberd, and not one', async () => {
    const near = field([[3, 5]], 1, HALBERD);
    expect(reachFoe(near.g, 0, 'E')).toBe(-1);
    const far = field([[4, 5]], 1, HALBERD);
    expect(reachFoe(far.g, 0, 'E')).toBe(0);
    await attackDir(far.g, far.view, 0, 'E');
    expect(far.said).toContain('Orc Killed!');
  });

  it('throws a dagger when no foe is beside, and says Last one! for the last', async () => {
    const { g, view, said } = field([[6, 5]], 1, DAGGER);
    g.s.weapons[DAGGER] = 1;
    await attackDir(g, view, 0, 'E');
    expect(g.s.weapons[DAGGER]).toBe(0);
    expect(g.s.members[0].weapon).toBe(DAGGER);
    g.battle!.foes[0] = { tile: ORC, base: ORC, x: 6, y: 5, prevX: 6, prevY: 5, hp: 200, asleep: false };
    await attackDir(g, view, 0, 'E');
    expect(said).toContain('Last one!');
    expect(g.s.members[0].weapon).toBe(0);
  });

  it('shoots a bow down the line to the first foe, eleven squares at most', () => {
    const { g, b } = field(
      [
        [10, 5],
        [7, 5],
      ],
      1,
      BOW,
    );
    b.party[0] = { x: 0, y: 5, prevX: 0, prevY: 5 };
    expect(reachFoe(g, 0, 'E')).toBe(1); // the nearer
    b.foes[1] = null;
    expect(reachFoe(g, 0, 'E')).toBe(0); // ten squares off
    expect(reachFoe(g, 0, 'N')).toBe(-1);
  });

  it('flees off the field’s edge: valor and sacrifice down for fleeing an evil foe at full health', async () => {
    const { g, p, b } = field([[8, 5]]);
    b.party[0] = { x: 0, y: 5, prevX: 0, prevY: 5 };
    p.keys.push(K.Left);
    expect(await fight(g, field([]).view)).toBe('fled');
    expect([g.s.karma[2], g.s.karma[4]]).toEqual([48, 48]);
    const hurt = field([[8, 5]]);
    hurt.b.party[0] = { x: 0, y: 5, prevX: 0, prevY: 5 };
    hurt.g.s.members[0].hp = 99;
    hurt.p.keys.push(K.Left);
    await fight(hurt.g, hurt.view);
    expect(hurt.g.s.karma[2]).toBe(50);
  });

  it('readies another weapon in the fight, no armour worn', async () => {
    const { g, p, view } = field([[8, 5]]);
    g.s.weapons[BOW] = 2;
    g.s.weapons[SWORD] = 0;
    steps(g, p, [Pad.A, 'Ready weapon', `${data.exe.weaponNames[BOW]} (2)`]);
    await expect(fight(g, view)).rejects.toThrow(/ran out of keys/);
    expect(g.s.members[0].weapon).toBe(BOW);
    expect([g.s.weapons[BOW], g.s.weapons[SWORD]]).toEqual([1, 1]);
    // A class may not ready what D_2334 keeps from it: shown, not offered.
    const mage = field([[8, 5]]);
    mage.g.s.members[0].cls = 0;
    mage.g.s.weapons[HALBERD] = 1;
    let enabled: boolean | undefined;
    const next = (): number | undefined => {
      const at = mage.g.menuShown?.labels.indexOf(`${data.exe.weaponNames[HALBERD]} (1)`) ?? -1;
      if (at >= 0) enabled = mage.g.menuShown!.enabled?.[at];
      return undefined;
    };
    steps(mage.g, mage.p, [Pad.A, 'Ready weapon']);
    const step = mage.p.next!;
    mage.p.next = () => next() ?? step();
    await expect(fight(mage.g, mage.view)).rejects.toThrow(/ran out of keys/);
    expect(enabled).toBe(false);
  });

  it('says Not Here! for the commands a fight has not', async () => {
    const { g, p, view, said } = field([[8, 5]]);
    g.options.input = 'letters';
    p.keys.push(0x54); // T: no talk in a fight
    await expect(fight(g, view)).rejects.toThrow(/ran out of keys/);
    expect(said).toContain('Not Here!');
  });

  it('fights by controller alone: the d-pad steps and strikes, A’s menu attacks a direction, B passes', async () => {
    const { g, p, b, view, said } = field([[4, 5]], 2);
    // The first steps east to (3, 5), the second passes; then the first strikes east from A's menu.
    steps(g, p, [K.Right, Pad.B, Pad.A, 'Attack (east)']);
    expect(await fight(g, view)).toBe('won');
    expect(b.party[0]).toMatchObject({ x: 3, y: 5 });
    expect(said).toContain('Pass');
    expect(said).toContain('Orc Killed!');
  });
});
