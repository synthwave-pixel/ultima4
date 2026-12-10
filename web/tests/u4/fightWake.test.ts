import { beforeAll, describe, expect, it } from 'vitest';
import { useLexicon } from '../../src/game/lexicon.ts';
import type { Rules } from '../../src/game/settings.ts';
import { endFight, type Ending } from '../../src/u4/game/combat.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { field } from './fightHelpers.ts';
import { u4Files } from './helpers.ts';

/**
 * A fight's end wakes the sleepers, under Story and Modern (the owner's, 2026-12-09): 1985 woke none (COM_main ends;
 * a sleeper woke one move in eight after, U4_MAIN.C), so a party came off the field with a member still asleep. Classic
 * keeps 1985's.
 */
const data = loadU4Data(u4Files());
beforeAll(() => useLexicon(u4Lexicon(data)));

const RAT = 0x98; // not evil: a flight from it is the party walking off

/** A fight of two ended `how` under `rules`, the second member asleep, a third poisoned and one dead. */
function ended(rules: Rules, how: Ending, foe = 0xc0) {
  const f = field([[8, 8]], 4);
  f.g.options.rules = rules;
  f.b.foe = foe;
  Object.assign(f.g.s.members[1], { status: 'S' });
  Object.assign(f.g.s.members[2], { status: 'P' });
  Object.assign(f.g.s.members[3], { status: 'D', hp: 0 });
  endFight(f.g, f.view, how);
  return f.g.s.members.slice(0, 4).map((m) => m.status);
}

describe('a fight’s end (combat.ts endFight)', () => {
  for (const rules of ['story', 'modern'] as Rules[]) {
    it(`${rules}: a win wakes the sleeper - the poisoned still poisoned, the dead still dead`, () => {
      expect(ended(rules, 'won')).toEqual(['G', 'G', 'P', 'D']);
    });
    it(`${rules}: so does walking off a creature not evil, and fleeing`, () => {
      expect(ended(rules, 'fled', RAT)).toEqual(['G', 'G', 'P', 'D']);
      expect(ended(rules, 'fled')).toEqual(['G', 'G', 'P', 'D']);
    });
  }
  it('classic: wakes no one, as 1985', () => {
    expect(ended('classic', 'won')).toEqual(['G', 'S', 'P', 'D']);
    expect(ended('classic', 'fled', RAT)).toEqual(['G', 'S', 'P', 'D']);
  });
});
