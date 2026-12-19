import { beforeAll, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { attackDir, fight, reachFoe } from '../../src/u4/game/combat.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { field, ORC } from './fightHelpers.ts';
import { steps, u4Files } from './helpers.ts';
import { script } from './menuScript.ts';

const data = loadU4Data(u4Files());
beforeAll(() => useLexicon(u4Lexicon(data)));
const SWORD = 6;
const BOW = 7;
const DAGGER = 2;
const HALBERD = 10;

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
    g.options.rules = 'classic'; // Story and Modern keep the last (fightfixes.test.ts)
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
    script(g, p, [Pad.A, 'Ready weapon', `${data.exe.weaponNames[BOW]} (2)`]);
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
    script(mage.g, mage.p, [Pad.A, 'Ready weapon']);
    const step = mage.p.next!;
    mage.p.next = () => next() ?? step();
    await expect(fight(mage.g, mage.view)).rejects.toThrow(/ran out of keys/);
    expect(enabled).toBe(false);
  });

  it('leads with Cast where no foe is in reach, Ready below Use, a greyed Attack above Auto combat (discussion #28)', async () => {
    for (const ranged of ['u4', 'u5'] as const) {
      const { g, p, view } = field([[8, 5]]);
      (g.options as { ranged?: string }).ranged = ranged;
      const seen = script(g, p, [Pad.A]);
      await expect(fight(g, view)).rejects.toThrow(/ran out of keys/);
      const menu = seen.find((m) => m.title === 'Commands')!;
      expect(menu.labels.slice(0, 5)).toEqual(['Cast', 'Use', 'Ready weapon', 'Attack', 'Auto combat: Off']);
      expect(menu.enabled[3]).toBe(false);
      expect(menu.at).toBe(0);
    }
  });

  it('keeps the Attack lines first where a foe is in reach, then Cast, Use and Ready, and no greyed Attack', async () => {
    const { g, p, view } = field([[3, 5]]);
    (g.options as { ranged?: string }).ranged = 'u4';
    const seen = script(g, p, [Pad.A]);
    await expect(fight(g, view)).rejects.toThrow(/ran out of keys/);
    const menu = seen.find((m) => m.title === 'Commands')!;
    expect(menu.labels.slice(0, 5)).toEqual(['Attack (east)', 'Cast', 'Use', 'Ready weapon', 'Auto combat: Off']);
    expect(menu.labels.filter((l) => l === 'Attack')).toEqual([]);
  });

  it('opens Ready’s list on the weapon in hand, listed even with none of it in the pack', async () => {
    const { g, p, view } = field([[8, 5]]);
    g.s.weapons.fill(0);
    g.s.weapons[BOW] = 2;
    const seen = script(g, p, [Pad.A, 'Ready weapon']);
    await expect(fight(g, view)).rejects.toThrow(/ran out of keys/);
    const list = seen.find((m) => m.title === 'Ready weapon')!;
    const names = data.exe.weaponNames;
    expect(list.labels).toEqual([names[0], `${names[SWORD]} (in hand)`, `${names[BOW]} (2)`]);
    expect(list.at).toBe(1);
  });

  it('spends no turn readying the weapon already in hand, under every rule set; another one spends it', async () => {
    for (const rules of ['classic', 'story', 'modern'] as const) {
      const run = async (keys: (string | number)[]): Promise<{ turn: number; weapon: number; stock: number[] }> => {
        const { g, p, view } = field([[8, 5]], 2);
        g.options.rules = rules;
        g.s.weapons.fill(0);
        g.s.weapons[BOW] = 1;
        script(g, p, keys);
        let turn = -1;
        const next = p.next!;
        p.next = () => ((turn = g.battle!.turn), next());
        await expect(fight(g, view)).rejects.toThrow(/ran out of keys/);
        return { turn, weapon: g.s.members[0].weapon, stock: [...g.s.weapons] };
      };
      const same = await run([Pad.A, 'Ready weapon', Pad.A]);
      expect(same).toMatchObject({ turn: 0, weapon: SWORD });
      expect([same.stock[SWORD], same.stock[BOW]]).toEqual([0, 1]);
      const other = await run([Pad.A, 'Ready weapon', `${data.exe.weaponNames[BOW]} (1)`]);
      expect(other).toMatchObject({ turn: 1, weapon: BOW });
    }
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
