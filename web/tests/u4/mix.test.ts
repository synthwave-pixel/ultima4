import { beforeEach, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { mixCommand } from '../../src/u4/game/mix.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { drawSpellCard, makeable } from '../../src/u4/game/spellCard.ts';
import { steps } from './helpers.ts';
import { cardRows, memoryStore, party, SP } from './magicHelpers.ts';

beforeEach(memoryStore);

const ASH = 0;
const GINSENG = 1;
const GARLIC = 2;
const SILK = 3;
const MOSS = 4;
const MANDRAKE = 7;

describe('the spell’s card', () => {
  it('shows the spell’s card: its reagents and the stock of each, grey where none, and its cost', () => {
    const { g, p } = party(1, 40);
    g.s.reagents[ASH] = 12;
    g.s.reagents[MANDRAKE] = 0;
    g.s.mixtures[SP.Resurrect] = 2;
    g.options.tileSet = 'original'; // 1985's panel, sixteen columns (the Enhanced one's fifteen: enhanced.test.ts)
    drawSpellCard(g, SP.Resurrect, 0);
    expect(cardRows(p)).toEqual([
      '   Resurrect    ',
      'Mixed 2     45MP',
      'Sulfur Ash    12',
      'Ginseng        0',
      'Garlic         0',
      'Spider Silk    0',
      'Blood Moss     0',
      'Mandrake       0',
    ]);
  });
});

describe('Mix (CMD_Mix)', () => {
  it('mixes by controller alone: Mix from A, the spell, how many', async () => {
    const { g, p } = party();
    g.s.reagents[GINSENG] = 5;
    g.s.reagents[GARLIC] = 3;
    steps(g, p, [Pad.A, 'Mix', 'Awaken x0', K.Up, K.Up, Pad.A, Pad.B]);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(g.s.mixtures[SP.Awaken]).toBe(3);
    expect([g.s.reagents[GINSENG], g.s.reagents[GARLIC]]).toEqual([2, 0]);
    expect(p.log.replace(/\s+/g, ' ')).toMatch(/You mix the Reagents, and\.\.\.\s*Success!/);
  });

  it('greys a spell the reagents do not make, and stops the dial at what they make or 99 (Classic; stock.test for 999)', async () => {
    const { g, p, view } = party();
    g.options.rules = 'classic';
    g.s.reagents[SILK] = 50;
    g.s.reagents[MOSS] = 40;
    g.s.mixtures[SP.Blink] = 90;
    expect(makeable(g, SP.Blink)).toBe(9);
    expect(makeable(g, SP.Awaken)).toBe(0);
    let shown: boolean[] = [];
    p.next = () => {
      shown ??= [];
      if (g.menuShown?.title === 'Spells') shown = g.menuShown.enabled;
      return Pad.B;
    };
    await mixCommand(g, view);
    expect(shown[SP.Awaken]).toBe(false);
    expect(shown[SP.Blink]).toBe(true);
    // The bar starts on the first that can be made; the dial goes no further than 99 mixed.
    p.next = undefined;
    p.keys.push(Pad.A, K.Right, K.Right, Pad.A, Pad.B);
    await mixCommand(g, view);
    expect(g.s.mixtures[SP.Blink]).toBe(99);
    expect([g.s.reagents[SILK], g.s.reagents[MOSS]]).toEqual([41, 31]);
  });

  it('mixes by the keyboard’s letters: M, the spell, its reagents, Enter', async () => {
    const { g, p } = party();
    g.options.input = 'letters';
    g.s.reagents[ASH] = 2;
    g.s.reagents[MOSS] = 2;
    p.keys.push(0x4d, 0x4f, 0x41, 0x45, K.Enter, K.Escape); // M; O(pen); A(sh), E (blood moss); Enter
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(g.s.mixtures[SP.Open]).toBe(1);
    expect([g.s.reagents[ASH], g.s.reagents[MOSS]]).toEqual([1, 1]);
  });

  it('fizzles a wrong mixture, the reagents spent', async () => {
    const { g, p, view, said } = party();
    g.options.input = 'letters';
    g.s.reagents[ASH] = 2;
    p.keys.push(0x41, 0x41, K.Enter, K.Escape); // Awaken; ash; mix
    await mixCommand(g, view);
    expect(said).toContain('It Fizzles!');
    expect(g.s.mixtures[SP.Awaken]).toBe(0);
    expect(g.s.reagents[ASH]).toBe(1);
  });

  it('greys by the keyboard a spell whose mixtures are at the cap, so no reagent is spent for nothing (every mode)', async () => {
    for (const [rules, held] of [
      ['modern', 999],
      ['story', 999],
      ['classic', 99],
      ['classic', 150], // over Classic's soft cap, as a switch of rules leaves it
    ] as const) {
      const { g, p, view } = party();
      g.options.input = 'letters';
      g.options.rules = rules;
      g.s.reagents[ASH] = 2;
      g.s.reagents[MOSS] = 2;
      g.s.mixtures[SP.Open] = held;
      let shown: boolean[] = [];
      p.next = () => {
        if (g.menuShown?.title === 'Spells') shown = g.menuShown.enabled;
        return K.Escape;
      };
      await mixCommand(g, view);
      expect(shown[SP.Open], `${rules} ${held}`).toBe(false);
      expect(shown[SP.Awaken], rules).toBe(true); // under its cap: offered, as 1985 offered any
      // Typed anyway (O), the letter is no choice: nothing spent.
      p.next = undefined;
      p.keys.push(0x4f, K.Escape, K.Escape);
      await mixCommand(g, view);
      expect([g.s.reagents[ASH], g.s.reagents[MOSS], g.s.mixtures[SP.Open]], rules).toEqual([2, 2, held]);
    }
  });

  it('says Nothing mixed! for none, and puts the reagents back on Escape', async () => {
    const { g, p, view, said } = party();
    g.options.input = 'letters';
    g.s.reagents[ASH] = 2;
    p.keys.push(0x4c, K.Enter, 0x4c, 0x41, K.Escape); // Light; mix nothing; Light; ash; Escape
    expect(await mixCommand(g, view)).toBe(true);
    expect(said).toContain('Nothing mixed!');
    expect(g.s.reagents[ASH]).toBe(2);
    expect(g.s.mixtures[SP.Light]).toBe(0);
  });
});
