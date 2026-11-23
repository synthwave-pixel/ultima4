import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { K } from '../../src/game/io.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { setAura } from '../../src/u4/game/aura.ts';
import { springChest } from '../../src/u4/game/chest.ts';
import { advance } from '../../src/u4/game/dungeon.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { castSpell } from '../../src/u4/game/magic.ts';
import { readWord, talkTo } from '../../src/u4/game/talk.ts';
import { enter, klimb } from '../../src/u4/game/town.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { FakePlatform } from '../helpers.ts';
import { DECEIT, inDungeon } from './dungeonHelpers.ts';
import { steps } from './helpers.ts';
import { data, memoryStore, party, SP } from './magicHelpers.ts';
import { atShop, fakeView } from './shopHelpers.ts';

/** Ultima IV's effects of magic, blessings, items and the dungeons (plan 11b): each event plays its map entry. */

beforeAll(() => useLexicon(u4Lexicon(data)));
beforeEach(memoryStore);
afterEach(() => useStore());

/** Each effect asked for, and each inversion of the view, in order. */
function heard(p: FakePlatform): { calls: [string, number | undefined][]; drawn: string[] } {
  const calls: [string, number | undefined][] = [];
  const drawn: string[] = [];
  p.sound.named = (name, arg) => (calls.push([name, arg]), drawn.push(name), Promise.resolve());
  p.draw.invert = () => void drawn.push('invert');
  return { calls, drawn };
}

describe('a spell (magic.ts C_63B4)', () => {
  /** A mage below with mixtures of `spell`, facing a bare corridor. */
  function caster(spell: number): ReturnType<typeof inDungeon> {
    const it = inDungeon(DECEIT);
    const s = it.g.s;
    [s.z, s.x, s.y, s.facing] = [1, 3, 3, 1];
    it.g.dungeon!.levels[1].fill(0);
    s.mixtures[spell] = 3;
    s.members[0].mp = 50;
    return it;
  }

  it('plays its notes, one a point of its cost, then its warble with the view flashed (Retro: inverted throughout)', async () => {
    const { g, p, view } = caster(SP.Light);
    g.options.tileSet = 'original'; // Enhanced pulses a moment instead (flashes.test.ts)
    const { calls, drawn } = heard(p);
    await castSpell(g, view, 0, SP.Light);
    expect(calls).toEqual([
      ['castNotes', data.exe.spellMp[SP.Light]],
      ['warble', 0x60 + SP.Light],
    ]);
    expect(drawn).toEqual(['castNotes', 'invert', 'warble', 'invert']);
  });

  it('fails under Negate after the warble', async () => {
    const { g, p, view } = caster(SP.Light);
    const { calls } = heard(p);
    setAura(g, 'N', 3);
    await castSpell(g, view, 0, SP.Light);
    expect(calls.map(([n]) => n)).toEqual(['castNotes', 'warble', 'failed']);
  });
});

describe('the blessings (U4_LB.C, U4_SHOPS.C)', () => {
  it('heals with Lord British’s notes, then his blessing flashed (Retro: inverted throughout)', async () => {
    const p = new FakePlatform();
    const g = new U4Game(data, p);
    g.options.input = 'controller';
    g.options.tileSet = 'original'; // Enhanced pulses a moment instead (flashes.test.ts)
    [g.s.size, g.s.members[0].name, g.s.metLordBritish, g.s.moves] = [1, 'Avatar', 1, 5000];
    [g.s.members[0].hp, g.s.members[0].maxHp, g.s.members[0].xp] = [10, 200, 0];
    [g.s.x, g.s.y] = data.exe.places[0];
    enter(g, () => {});
    const ladder = g.town!.map.indexOf(0x1b);
    [g.s.x, g.s.y] = [ladder % 32, ladder >> 5];
    klimb(g, () => {});
    const lb = g.monsters.baseTile.indexOf(0x5e);
    [g.s.x, g.s.y] = [g.monsters.x[lb] - 1, g.monsters.y[lb]];
    g.random = () => 0xfe;
    const { drawn } = heard(p);
    steps(g, p, ['Health', 'No', 'Take leave']);
    await talkTo(g, 'E');
    expect(drawn).toEqual(['lbHeal', 'invert', 'blessing', 'invert']);
  });

  it('cures at the healer with the blessing flashed', async () => {
    const b = atShop(data, 6, 'healer');
    const s = b.g.s;
    [s.size, s.gold, s.members[1].name] = [2, 500, 'Iolo'];
    for (const m of s.members.slice(0, 2)) [m.hp, m.maxHp, m.status] = [100, 100, 'G'];
    s.members[1].status = 'P';
    const { calls } = heard(b.p);
    steps(b.g, b.p, ['Yes', 'Curing', 'Iolo', 'Yes', 'No']);
    await talkTo(b.g, b.dir, fakeView());
    expect(calls.map(([n]) => n)).toContain('healed');
  });
});

describe('below, and the rest', () => {
  it('steps along a dungeon’s corridor, and buzzes its wall', () => {
    const { g, p } = inDungeon(DECEIT);
    const { calls } = heard(p);
    const s = g.s;
    [s.z, s.x, s.y, s.facing] = [1, 3, 3, 1];
    g.dungeon!.levels[1].fill(0);
    advance(g, () => {});
    g.dungeon!.levels[1].fill(0xf0); // walls about
    advance(g, () => {});
    expect(calls.map(([n]) => n)).toEqual(['dungeonStep', 'blocked']);
  });

  it('sounds a chest’s trap evaded, or sprung on the opener', () => {
    const { g, p } = party(1);
    const { calls } = heard(p);
    g.random = () => 0; // a trap (0 & 0x80), acid, and the dexterity's roll 0: evaded
    springChest(g, 0, () => {});
    g.s.members[0].dex = 0;
    let n = 0;
    g.random = () => [0, 0, 99][n++] ?? 0; // a trap, acid, the roll 99: not evaded
    springChest(g, 0, () => {});
    expect(calls.map(([n]) => n)).toEqual(['evaded', 'chestTrap']);
  });

  it('beeps a talk word’s key past its length, and none for one taken', async () => {
    const { g, p } = party(1);
    const { calls } = heard(p);
    p.keys.push(0x41, 0x42, 0x43, K.Enter);
    expect(await readWord(g, '', 2)).toBe('AB');
    expect(calls).toEqual([['refused', undefined]]);
  });
});
