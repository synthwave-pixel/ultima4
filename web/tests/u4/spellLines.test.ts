import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { shortcutCasts } from '../../src/u4/game/magic.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { data, memoryStore, party } from './magicHelpers.ts';

/**
 * The spells the moment calls for on A's menu, cast without further asking (Ultima V's magic.ts shortcutCasts; the
 * owner's, 2026-11-27): a heal while anyone is hurt, a cure while anyone is poisoned - on the one worst off, by the one
 * who can best cast it - and a light in a dungeon's dark. None where nobody can cast it.
 */

const [CURE, HEAL, LIGHT] = [2, 7, 11];

beforeEach(() => {
  memoryStore();
  useLexicon(u4Lexicon(data));
});
afterEach(() => useStore());

describe('shortcutCasts', () => {
  it('a heal for the one worst hurt, a cure for the poisoned, by a caster with the mixture and the magic', () => {
    const { g } = party(3, 50);
    const s = g.s;
    s.mixtures[HEAL] = 1;
    s.mixtures[CURE] = 1;
    [s.members[0].hp, s.members[1].hp, s.members[2].hp] = [200, 150, 60];
    s.members[1].status = 'P';
    expect(shortcutCasts(g)).toEqual([
      { spell: HEAL, caster: 0, on: 2, label: 'Cast (Heal)' },
      { spell: CURE, caster: 0, on: 1, label: 'Cast (Cure)' },
    ]);
  });

  it('none without the mixture, the magic, or anyone to mend; Light only in a dungeon', () => {
    const { g } = party(2, 50);
    const s = g.s;
    s.members[1].hp = 10;
    expect(shortcutCasts(g)).toEqual([]); // no mixture
    s.mixtures[HEAL] = 1;
    s.members[0].mp = 0;
    expect(shortcutCasts(g)).toEqual([]); // no magic
    s.members[0].mp = 50;
    s.members[1].hp = s.members[1].maxHp;
    s.members[0].hp = s.members[0].maxHp;
    expect(shortcutCasts(g)).toEqual([]); // nobody hurt
    s.mixtures[LIGHT] = 1;
    expect(shortcutCasts(g)).toEqual([]); // not below
  });
});

describe('aboard the balloon (playtest F30)', () => {
  const WINDS = 22;
  it('offers Cast (Winds) aloft in Britannia, by one who can cast it - not landed, nor elsewhere', () => {
    const { g } = party(2, 50);
    const s = g.s;
    s.mixtures[WINDS] = 1;
    expect(shortcutCasts(g)).toEqual([]); // afoot
    [s.transport, s.flying] = [0x18, 1]; // the balloon, aloft
    expect(shortcutCasts(g)).toEqual([{ spell: WINDS, caster: 0, on: null, label: 'Cast (Winds)' }]);
    s.flying = 0; // landed
    expect(shortcutCasts(g)).toEqual([]);
  });

  it('leads A’s menu with it, aloft', async () => {
    const { g, p } = party(2, 50);
    const s = g.s;
    s.mixtures[WINDS] = 1;
    [s.transport, s.flying] = [0x18, 1];
    let first: string | undefined;
    p.next = () => {
      if (!g.menuShown) return Pad.A;
      first ??= g.menuShown.labels[0];
      return undefined;
    };
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(first).toBe('Cast (Winds)');
  });
});

describe('A’s menu', () => {
  it('offers Cast (Heal), and casts it on the one hurt without asking who', async () => {
    const { g, p } = party(2, 50);
    const s = g.s;
    s.mixtures[HEAL] = 1;
    s.members[1].hp = 20;
    let i = 0;
    const seen: string[][] = [];
    p.next = () => {
      const m = g.menuShown;
      if (m) seen.push([...m.labels]);
      if (i === 0) return (i++, Pad.A);
      if (i === 1 && m) {
        const at = m.labels.indexOf('Cast (Heal)');
        if (at < 0) return undefined;
        if (m.at === at) return (i++, Pad.A);
        return K.Down;
      }
      return undefined;
    };
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(seen[0]).toContain('Cast (Heal)');
    expect(s.members[1].hp).toBeGreaterThan(20);
    expect(s.mixtures[HEAL]).toBe(0);
    expect(seen.some((m) => m.includes('M0') && m.includes('M1'))).toBe(false); // nobody asked who
  });
});

/** "Who opens?" a chest: the bar on the most dexterous who can (chest.ts: a trap is evaded by dexterity; Ultima V's). */
describe('Who opens a chest', () => {
  it('the A menu’s opener is the most dexterous member able to (asked of none: fewerQuestions.test.ts)', async () => {
    const { g, p } = party(3, 0);
    const s = g.s;
    [s.members[0].dex, s.members[1].dex, s.members[2].dex] = [15, 30, 22];
    const n = g.monsters;
    const chest = (): void => void ([n.baseTile[0], n.tile[0], n.x[0], n.y[0]] = [0x3c, 0x3c, s.x, s.y]);
    chest();
    const menu = (): void => {
      let i = 0;
      p.next = () => {
        if (i === 0) return (i++, Pad.A);
        if (g.menuShown?.title === 'Commands' && i === 1) return (i++, Pad.A); // Get chest, its first line
        return undefined;
      };
    };
    menu();
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(p.log).toMatch(/M1 opens\./);
    // Asleep, the next most dexterous.
    s.members[1].status = 'S';
    chest();
    p.log = '';
    menu();
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(p.log).toMatch(/M2 opens\./);
  });
});
