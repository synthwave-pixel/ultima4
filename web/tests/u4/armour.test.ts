import { beforeAll, describe, expect, it } from 'vitest';
import { useLexicon } from '../../src/game/lexicon.ts';
import { armourBonus, armourTurns, U4_ARMOUR_BONUS } from '../../src/u4/game/blows.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { foesTurn } from '../../src/u4/game/foes.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { field } from './fightHelpers.ts';
import { u4Files } from './helpers.ts';

beforeAll(() => useLexicon(u4Lexicon(loadU4Data(u4Files()))));

describe('the armour bonus (Story and Modern)', () => {
  it('gives none in Classic, the Apple II’s armour alone', () => {
    expect(armourBonus('classic', 100)).toBe(0);
    expect(U4_ARMOUR_BONUS.classic).toBe(0);
  });

  it('gives Story more than Modern, and Modern some', () => {
    expect(armourBonus('modern', 100)).toBeGreaterThan(0);
    expect(armourBonus('story', 100)).toBeGreaterThan(armourBonus('modern', 100));
  });

  it('drops Story’s to Modern’s with no food', () => {
    expect(armourBonus('story', 0)).toBe(armourBonus('modern', 100));
    expect(armourBonus('modern', 0)).toBe(armourBonus('modern', 100));
  });

  it('turns a blow the bonus brings under the armour, never past every roll', () => {
    expect(armourTurns(96, 100)).toBe(false);
    expect(armourTurns(96 + 8, 100)).toBe(true);
    expect(armourTurns(248 + 64, 255)).toBe(true);
  });
});

describe('a foe’s blow with the bonus', () => {
  it('lands on bare skin in Classic and is turned in Modern', async () => {
    for (const [rules, hp] of [
      ['classic', 97],
      ['modern', 100],
      ['story', 100],
    ] as const) {
      const { g, b, view } = field([[3, 5]]);
      g.options.rules = rules;
      b.foes[0]!.hp = 100;
      g.random = () => 103; // the armour roll: skin's 96 under it, 96 + 16 over; a blow of 103 % 20
      await foesTurn(g, view);
      expect([rules, g.s.members[0].hp]).toEqual([rules, hp]);
    }
  });
});
