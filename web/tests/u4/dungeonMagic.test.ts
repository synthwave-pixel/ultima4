import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useStore } from '../../src/game/keyStore.ts';
import { readCombatMap } from '../../src/u4/data/combatMaps.ts';
import { holeUp, type CampView } from '../../src/u4/game/camp.ts';
import { castSpell } from '../../src/u4/game/magic.ts';
import { peer } from '../../src/u4/game/peer.ts';
import { DECEIT, inDungeon } from './dungeonHelpers.ts';
import { data, memoryStore, SP } from './magicHelpers.ts';
import { steps } from './helpers.ts';

beforeEach(memoryStore);
afterEach(() => useStore());

/** A mage below, at (3,3) of Deceit's level `z` (made bare corridor), facing north, with mixtures of `spell`. */
function caster(spell: number, z = 1): ReturnType<typeof inDungeon> {
  const it = inDungeon(DECEIT);
  const s = it.g.s;
  [s.z, s.x, s.y, s.facing] = [z, 3, 3, 1];
  it.g.dungeon!.levels[z].fill(0);
  s.mixtures[spell] = 3;
  s.members[0].mp = 50;
  return it;
}

describe('the spells below (U4_SPELL.C)', () => {
  it('lights the dungeon with Light as a torch, by mode', async () => {
    for (const [rules, after] of [
      ['classic', 100],
      ['modern', 140],
    ] as const) {
      const { g, view } = caster(SP.Light);
      g.options.rules = rules;
      g.s.flying = 40;
      await castSpell(g, view, 0, SP.Light);
      expect(g.s.flying, rules).toBe(after);
    }
  });
  it('X-its out at once; Y-ups and Z-downs to a bare cell of the next level, Failed! where none, at the bottom, or in the Abyss; Y-up on level 1 leaves', async () => {
    const x = caster(SP.Xit);
    await castSpell(x.g, x.view, 0, SP.Xit);
    expect(x.g.s.z).toBe(-1);
    // Y-up from level 2 to a bare cell of level 1: the first of the tries that is one.
    const y = caster(SP.Yup);
    y.g.dungeon!.levels[0].fill(0xf0);
    y.g.dungeon!.levels[0][6 * 8 + 5] = 0;
    let n = 0;
    y.g.random = () => [5, 6][n++ % 2]; // (5, 6) every try
    await castSpell(y.g, y.view, 0, SP.Yup);
    expect([y.g.s.z, y.g.s.x, y.g.s.y]).toEqual([0, 5, 6]);
    // None in 32 tries: Failed!, the party where it was.
    const none = caster(SP.Yup);
    none.g.dungeon!.levels[0].fill(0xf0);
    await castSpell(none.g, none.view, 0, SP.Yup);
    expect([none.g.s.z, none.g.s.x, none.g.s.y, none.said.at(-1)]).toEqual([1, 3, 3, 'Failed!']);
    const top = caster(SP.Yup, 0);
    await castSpell(top.g, top.view, 0, SP.Yup);
    expect(top.g.s.z).toBe(-1);
    const down = caster(SP.Zdown);
    down.g.dungeon!.levels[2].fill(0);
    await castSpell(down.g, down.view, 0, SP.Zdown);
    expect(down.g.s.z).toBe(2);
    const bottom = caster(SP.Zdown, 7);
    await castSpell(bottom.g, bottom.view, 0, SP.Zdown);
    expect([bottom.g.s.z, bottom.said.at(-1)]).toEqual([7, 'Failed!']);
    const abyss = caster(SP.Zdown);
    abyss.g.s.location = 0x18;
    await castSpell(abyss.g, abyss.view, 0, SP.Zdown);
    expect([abyss.g.s.z, abyss.said.at(-1)]).toEqual([1, 'Failed!']);
  });
  it('dispels the field ahead, and Failed! where none', async () => {
    const { g, view, said } = caster(SP.Dispel);
    g.dungeon!.levels[1][2 * 8 + 3] = 0xa1;
    await castSpell(g, view, 0, SP.Dispel);
    expect(g.dungeon!.levels[1][2 * 8 + 3]).toBe(0);
    await castSpell(g, view, 0, SP.Dispel);
    expect(said.at(-1)).toBe('Failed!');
  });
  it('lays the energy field asked ahead on a bare cell, and fails on any other (the Apple’s)', async () => {
    const { g, p, view, said } = caster(SP.Energy);
    steps(g, p, ['Fire']);
    await castSpell(g, view, 0, SP.Energy);
    expect(g.dungeon!.levels[1][2 * 8 + 3]).toBe(0xa2);
    steps(g, p, ['Sleep']);
    await castSpell(g, view, 0, SP.Energy);
    expect([g.dungeon!.levels[1][2 * 8 + 3], said.at(-1)]).toEqual([0xa2, 'Failed!']);
    g.dungeon!.levels[1][2 * 8 + 3] = 0x01; // a rat's mark: not bare
    steps(g, p, ['Sleep']);
    await castSpell(g, view, 0, SP.Energy);
    expect(g.dungeon!.levels[1][2 * 8 + 3]).toBe(0x01);
  });
});

describe('the level from above (C_C23B)', () => {
  it('draws the level from above as C_C23B floods it, walls drawn but not passed, wrapping', async () => {
    const { g, p, said } = inDungeon(DECEIT);
    const level = g.dungeon!.levels[0];
    level.fill(0xf0);
    // A corridor east-west along row 3, a chest at (5,3), the party at (3,3).
    for (let x = 0; x < 8; x++) level[3 * 8 + x] = 0;
    level[3 * 8 + 5] = 0x40;
    [g.s.x, g.s.y] = [3, 3];
    g.s.gems = 1;
    p.keys.push(0x20);
    await peer(g, { draw: () => {} }, (t) => void said.push(t));
    const at = (c: number, r: number): number => p.rows[r][c].charCodeAt(0);
    const glyphs = g.data.exe.dungeon.peerGlyphs;
    expect(at(11, 11)).toBe(0x01); // the party
    expect(at(13, 11)).toBe(glyphs[4]); // the chest
    expect(at(12, 11)).toBe(glyphs[0]);
    expect(at(11, 10)).toBe(glyphs[15]); // a wall, drawn
    expect(at(11, 9)).toBe(0x20); // beyond a wall, nothing: not flooded
    // The row wraps: (3,3) again eight columns on, the chest too.
    expect(at(21, 11)).toBe(glyphs[4]);
    expect(at(5, 11)).toBe(glyphs[4]);
    expect(g.s.gems).toBe(0);
  });
  it('views the level with View, no gem spent', async () => {
    const { g, p, view } = caster(SP.View, 0);
    g.s.gems = 2;
    let drawn = false;
    view.vision = async () => {
      const { vision } = await import('../../src/u4/game/peer.ts');
      await vision(g, { draw: () => void (drawn = true) });
    };
    p.keys.push(0x20);
    await castSpell(g, view, 0, SP.View);
    expect([drawn, g.s.gems, p.rows[11][11]]).toEqual([true, 2, '\x01']);
  });
});

describe('a camp below (CMD_HoleUp)', () => {
  it('camps on CAMP.DNG below, and an ambush fights there (its chest: dungeon.test)', async () => {
    const { g, said } = inDungeon(DECEIT);
    [g.s.x, g.s.y] = [3, 3];
    g.dungeon!.levels[0][3 * 8 + 3] = 0;
    const shown: (Uint8Array | null)[] = [];
    let field: Uint8Array | null = null;
    const view: CampView = {
      say: (t) => void said.push(t),
      panel: () => {},
      show: (t) => void shown.push(t),
      combat: {
        draw: () => void (field ??= g.battle?.field.slice() ?? null),
        say: (t) => void said.push(t),
        idle: () => {},
        panel: () => {},
      },
    };
    g.options.rules = 'classic'; // the one-turn camp (Story's and Modern's ask a wait first: campWait.test)
    const camp = readCombatMap(data.files.get('CAMP.DNG'));
    let i = 0;
    let seed = 3;
    g.random = () => (i++ === 0 ? 0 : (seed = (seed * 37 + 11) & 0xff)); // the camp's roll 0: ambushed
    await expect(holeUp(g, view)).rejects.toThrow(/ran out of keys/);
    expect(shown[0]!.length).toBe(121);
    expect(shown[0]![camp.partyY[0] * 11 + camp.partyX[0]]).toBe(0x38);
    expect(said).toContain('Ambushed!');
    expect(field).toEqual(camp.map);
  });
});
