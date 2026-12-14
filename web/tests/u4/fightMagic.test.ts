import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { fight } from '../../src/u4/game/combat.ts';
import { castSpell } from '../../src/u4/game/magic.ts';
import type { MagicView } from '../../src/u4/game/spellCard.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { field, ORC, rolls, type Fight } from './fightHelpers.ts';
import { steps } from './helpers.ts';
import { data, memoryStore, party, SP } from './magicHelpers.ts';

beforeAll(() => useLexicon(u4Lexicon(data)));
beforeEach(memoryStore);

const SKELETON = 0xc4;
const BALRON = 0xfc;

/** A fight whose first member has 99 magic and five of every mixture. */
function magicField(foes: [number, number][], tile = ORC): Fight & { mview: MagicView } {
  const f = field(foes, 1, 6, tile);
  f.g.s.members[0].mp = 99;
  f.g.s.mixtures.fill(5);
  const mview: MagicView = { say: (t) => f.view.say(t), panel: () => {}, draw: () => {}, idle: () => {} };
  return { ...f, mview };
}

describe('Cast in a fight', () => {
  it('casts from the Commands menu by controller alone, and with Y (E on a keyboard read as a pad) and Classic’s C', async () => {
    for (const [keys, input] of [
      [[Pad.A, 'Cast', Pad.A, Pad.A], 'controller'],
      [[Pad.Y, Pad.A, Pad.A], 'controller'],
      [[0x45, Pad.A, Pad.A], 'controller'],
      [[0x43, Pad.A, K.Right], 'letters'], // with letters the way by the arrows (magic.ts askWay)
    ] as [(string | number)[], 'controller' | 'letters'][]) {
      const { g, p, view, said } = magicField([[3, 5]]);
      g.options.input = input;
      g.s.mixtures.fill(0);
      g.s.mixtures[SP.MagicMisl] = 2;
      steps(g, p, keys); // the bar on Magic Missile, the only one; on East, where the orc is
      expect(await fight(g, view)).toBe('won');
      expect(said).toContain('Orc Killed!');
      expect(said.some((t) => t.startsWith('Exp.'))).toBe(true);
      expect(g.s.members[0].xp).toBeGreaterThan(0); // the caster's
      expect([g.s.mixtures[SP.MagicMisl], g.s.members[0].mp]).toEqual([1, 94]);
    }
  });

  it('flies a missile down the line to the first foe: Magic Missile 16-63, Fireball 24-127, Iceball 32-255, Kill 232', async () => {
    for (const [sp, hurt] of [
      [SP.MagicMisl, 63], // (255 % 64) | 16
      [SP.Fireball, 127], // (255 % 128) | 24
      [SP.Iceball, 63], // (255 % 224) | 32
      [SP.Kill, 232],
    ]) {
      const { g, p, b, mview } = magicField([[9, 5]]);
      b.foes[0]!.hp = 250;
      g.random = () => 255;
      p.keys.push(Pad.A); // East, where the foe is
      await castSpell(g, mview, 0, sp);
      expect(b.foes[0]!.hp, g.data.exe.spellNames[sp]).toBe(250 - hurt);
    }
  });

  it('fails a missile that finds no foe', async () => {
    const { g, p, said, mview } = magicField([[2, 1]]);
    steps(g, p, ['East']);
    await castSpell(g, mview, 0, SP.Fireball);
    expect(said).toEqual(['Fireball!', 'East', 'Failed!']);
    expect(g.s.members[0].mp).toBe(84);
  });

  it('puts foes to sleep, the weak, never the undead or the Balron', async () => {
    const { g, b, mview } = magicField([
      [5, 1],
      [5, 2],
      [5, 3],
      [5, 4],
    ]);
    b.foes[1]!.hp = 200;
    Object.assign(b.foes[2]!, { base: SKELETON, tile: SKELETON });
    Object.assign(b.foes[3]!, { base: BALRON, tile: BALRON });
    await castSpell(g, mview, 0, SP.Sleep); // every roll 100: 10 hit points sleep, 200 do not
    expect(b.foes.slice(0, 4).map((f) => f!.asleep)).toEqual([true, false, false, false]);
  });

  it('strikes half the foes under 192 with Tremor and frightens a quarter, never raising one', async () => {
    const { g, b, said, mview } = magicField([
      [5, 1],
      [5, 2],
      [5, 3],
      [5, 4],
    ]);
    [b.foes[0]!.hp, b.foes[1]!.hp, b.foes[2]!.hp, b.foes[3]!.hp] = [100, 5, 100, 200];
    rolls(g, [0x00, 0x00, 0x80]); // slot 3 immune (no roll); 2 frightened; 1 frightened, not raised; 0 struck
    await castSpell(g, mview, 0, SP.Tremor);
    expect([b.foes[0], b.foes[1]!.hp, b.foes[2]!.hp, b.foes[3]!.hp]).toEqual([null, 5, 23, 200]);
    expect(said).toContain('Orc Killed!');
  });

  it('shakes the field with Tremor before it strikes, as 1985’s SPL_Tremor (shakefx)', async () => {
    const { g, b, mview } = magicField([[5, 1]]);
    b.foes[0]!.hp = 100;
    const order: string[] = [];
    // Each step of the shake while the orc stands unstruck.
    g.p.draw.scroll = () => void order.push(b.foes[0]?.hp === 100 ? 'shake' : 'shaken after the blow');
    rolls(g, [0x80]);
    await castSpell(g, mview, 0, SP.Tremor);
    expect(order).toEqual(Array(8).fill('shake'));
    expect(b.foes[0]).toBeNull();
  });

  it('shakes a zorn standing in rock no blow reaches with Tremor, and frightens a ghost there with Undead (the journal’s Tips)', async () => {
    const zorn = magicField([[5, 1]], 0xec);
    zorn.b.field[1 * 11 + 5] = 0x08; // a mountain: no blow, missile or other spell enters (combat.ts unstruck)
    zorn.b.foes[0]!.hp = 100;
    rolls(zorn.g, [0x80]); // struck for 255
    await castSpell(zorn.g, zorn.mview, 0, SP.Tremor);
    expect(zorn.b.foes[0]).toBeNull();
    const ghost = magicField([[5, 1]], 0x9c);
    ghost.b.field[1 * 11 + 5] = 0x08;
    ghost.b.foes[0]!.hp = 100;
    rolls(ghost.g, [0x00]);
    await castSpell(ghost.g, ghost.mview, 0, SP.Undead);
    expect(ghost.b.foes[0]!.hp).toBe(23); // under 24: it flees (foes.ts foeTurn)
  });

  it('frightens the undead', async () => {
    const { g, b, mview } = magicField([
      [5, 1],
      [5, 2],
    ]);
    Object.assign(b.foes[1]!, { base: SKELETON, tile: SKELETON, hp: 100 });
    b.foes[0]!.hp = 100;
    rolls(g, [0x00]);
    await castSpell(g, mview, 0, SP.Undead);
    expect([b.foes[0]!.hp, b.foes[1]!.hp]).toEqual([100, 23]);
  });

  it('lays an energy field and dispels one', async () => {
    const { g, p, b, mview } = magicField([[9, 9]]);
    steps(g, p, ['Fire', 'East']);
    await castSpell(g, mview, 0, SP.Energy);
    expect(b.field[5 * 11 + 3]).toBe(0x46);
    steps(g, p, ['East']);
    await castSpell(g, mview, 0, SP.Dispel);
    expect(b.field[5 * 11 + 3]).toBe(0x04);
  });

  it('opens a chest under the caster', async () => {
    const { g, b, said, mview } = magicField([[9, 9]]);
    b.field[5 * 11 + 2] = 0x3c;
    await castSpell(g, mview, 0, SP.Open);
    expect(b.field[5 * 11 + 2]).toBe(0x16);
    expect(said).toContain('The Chest Holds:');
    said.length = 0;
    await castSpell(g, mview, 0, SP.Open);
    expect(said).toEqual(['Open!', 'Not Here!']);
  });

  it('takes a caster killed by the chest’s trap off the field', async () => {
    const { g, b, mview } = magicField([[9, 9]]);
    b.field[5 * 11 + 2] = 0x3c;
    g.s.members[0].hp = 1;
    rolls(g, [0, 0, 99, 29]); // a trap, the acid, not evaded, 29 burnt
    await castSpell(g, mview, 0, SP.Open);
    expect([g.s.members[0].status, b.party[0]]).toEqual(['D', null]);
  });

  it('refuses Resurrect and View in a fight, and says Combat Only! outside one', async () => {
    const f = magicField([[9, 9]]);
    f.g.options.rules = 'classic'; // in Story and Modern the same words, nothing spent
    for (const sp of [SP.Resurrect, SP.View]) await castSpell(f.g, f.mview, 0, sp);
    expect(f.said).toEqual(['Resurrect!', 'Failed!', 'View!', 'Failed!']);
    const { g, view, said } = party(1, 60);
    g.options.rules = 'classic';
    g.s.mixtures[SP.Fireball] = 1;
    await castSpell(g, view, 0, SP.Fireball);
    expect(said).toEqual(['Fireball!', 'Combat Only!', 'Failed!']);
  });
});
