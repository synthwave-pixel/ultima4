import { beforeAll, describe, expect, it } from 'vitest';
import { useLexicon } from '../../src/game/lexicon.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { foesTurn } from '../../src/u4/game/foes.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { field } from './fightHelpers.ts';
import { u4Files } from './helpers.ts';

beforeAll(() => useLexicon(u4Lexicon(loadU4Data(u4Files()))));

describe('armour (the owner’s: the Apple II’s in every mode)', () => {
  it('turns a foe’s blow by the armour alone, no bonus in Story or Modern', async () => {
    for (const rules of ['classic', 'modern', 'story'] as const) {
      const { g, b, view } = field([[3, 5]]);
      g.options.rules = rules;
      b.foes[0]!.hp = 100;
      g.random = () => 97; // the armour roll one over skin's 96: the blow lands, 97 % 20
      await foesTurn(g, view);
      expect([rules, g.s.members[0].hp]).toEqual([rules, 83]);
    }
  });
});
