import { describe, expect, it } from 'vitest';
import { presetLook } from '../../src/game/companionLooks.ts';
import { CLASS_COMPANION, memberDressing } from '../../src/u4/game/dressing.ts';
import { seen } from './viewHelpers.ts';

/** The party dressed as Ultima V dresses a companion (decision 2(a)): each class its companion's colours. */
describe("the party's dressing, by class", () => {
  const party = () => {
    const s = seen();
    s.g.s.size = 4;
    s.g.s.members.slice(0, 4).forEach((m, i) => Object.assign(m, { status: 'G', name: `Member${i}`, sex: '\x0b', cls: [2, 3, 0, 1][i] }));
    return s.g;
  };

  it('leaves the Avatar as the figure is drawn', () => {
    expect(memberDressing(party(), 0)).toBeNull();
  });

  it('dresses a druid in Jaana’s colours and a bard in Iolo’s, whatever their names', () => {
    const g = party();
    expect(CLASS_COMPANION).toEqual(['Mariah', 'Iolo', 'Geoffrey', 'Jaana', 'Julia', 'Dupre', 'Shamino', 'Katrina']);
    expect(memberDressing(g, 1)).toEqual({ look: presetLook('Jaana', false), lady: false });
    expect(memberDressing(g, 3)).toEqual({ look: presetLook('Iolo', false), lady: false });
  });

  it('dresses a woman mage without the beard, her hair Mariah’s', () => {
    const g = party();
    g.s.members[2].sex = '\x0c';
    const d = memberDressing(g, 2)!;
    expect(d.lady).toBe(true);
    expect(d.look).toEqual(presetLook('Mariah', true));
    expect(d.look.hair).toBeGreaterThan(0);
  });

  it('dresses no one past the party', () => {
    expect(memberDressing(party(), 4)).toBeNull();
  });
});
