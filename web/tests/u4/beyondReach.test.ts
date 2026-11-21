import { beforeAll, describe, expect, it } from 'vitest';
import { useLexicon } from '../../src/game/lexicon.ts';
import { beyondReach, endFight, fleeCosts, fleeRisk, nextStep, unstruck } from '../../src/u4/game/combat.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { keepsEighth } from '../../src/u4/game/virtue.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { field } from './fightHelpers.ts';
import { u4Files } from './helpers.ts';

/**
 * No Eighth lost when no foe can be struck (the owner's ruling after 12d, Story and Modern): a foe on ground no blow,
 * missile or spell enters (COM_CheckHitable: a zorn on a mountain) stalemates a fight, and the party leaves it free.
 */

const data = loadU4Data(u4Files());
beforeAll(() => useLexicon(u4Lexicon(data)));

const ZORN = 0xec;
const MOUNTAIN = 0x08;
const SECRET_DOOR = 0x49;
const [VALOR, SACRIFICE] = [2, 4];
type Rules = 'story' | 'modern' | 'classic';

/** A zorn on a mountain at (8, 8), the Avatar unhurt at the field's west edge; `more` foes on grass beside. */
function stalemate(rules: Rules, more: [number, number][] = []) {
  const f = field([[8, 8], ...more], 1, 6, ZORN);
  f.g.options.rules = rules;
  f.b.foe = ZORN;
  f.b.field[8 * 11 + 8] = MOUNTAIN;
  f.b.party[0] = { x: 0, y: 5, prevX: 0, prevY: 5 };
  return f;
}

describe('the ground nothing strikes (combat.ts unstruck)', () => {
  it('is what nextStep will not enter, but a room’s secret door', () => {
    expect(unstruck(MOUNTAIN)).toBe(true);
    expect([0x00, 0x01, 0x02, 0x04, 0x48, 0x31, SECRET_DOOR].some(unstruck)).toBe(false);
    const { b } = stalemate('modern');
    expect(nextStep(b, 7, 8, 1, 0)).toBeNull(); // a blow into the zorn's mountain: none, as before
  });
});

describe('fleeing foes beyond reach (combat.ts beyondReach)', () => {
  for (const rules of ['story', 'modern'] as const)
    it(`${rules}: costs nothing - no valor, no sacrifice, no Battle is lost! - and asks nothing`, async () => {
      const f = stalemate(rules);
      f.g.s.karma[VALOR] = 0; // an Eighth of Valor held: Story would ask
      expect(beyondReach(f.g)).toBe(true);
      expect(fleeCosts(f.g, 0)).toBe(false);
      expect(fleeRisk(f.g, 0)).toEqual([]);
      expect(await keepsEighth(f.g, fleeRisk(f.g, 0))).toBe(true); // no question put
      f.b.party[0] = null;
      endFight(f.g, f.view, 'fled');
      expect(f.g.s.karma[VALOR]).toBe(0);
      expect(f.said).not.toContain('Battle is lost!');
      expect(f.said).toContain('The foe stands beyond reach!');
    });

  it('classic: as 1985 - valor and sacrifice for fleeing unhurt, Battle is lost!', () => {
    const f = stalemate('classic');
    expect(beyondReach(f.g)).toBe(false);
    expect(fleeCosts(f.g, 0)).toBe(true);
    expect(fleeRisk(f.g, 0)).toEqual([VALOR, SACRIFICE, VALOR]);
    f.b.party[0] = null;
    endFight(f.g, f.view, 'fled');
    expect(f.said).toContain('Battle is lost!');
    expect(f.g.s.karma[VALOR]).toBe(48);
  });

  it('modern: costs as before while any foe stands where it can be struck', () => {
    const f = stalemate('modern', [[5, 5]]);
    expect(beyondReach(f.g)).toBe(false);
    expect(fleeCosts(f.g, 0)).toBe(true);
    f.b.foes[1] = null; // the other killed: the zorn alone, beyond reach
    expect(fleeCosts(f.g, 0)).toBe(false);
    expect(beyondReach(f.g)).toBe(true);
  });

  it('modern: a foe in a room’s secret door is struck there, so not beyond reach', () => {
    const f = stalemate('modern');
    f.b.field[8 * 11 + 8] = SECRET_DOOR;
    expect(beyondReach(f.g)).toBe(false);
  });

  it('judges at each flight, from where the foes stand then', () => {
    const f = stalemate('modern');
    expect(fleeCosts(f.g, 0)).toBe(false);
    f.b.foes[0]!.x = 7; // the zorn steps off its mountain onto grass
    expect(fleeCosts(f.g, 0)).toBe(true);
  });
});
