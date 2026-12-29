import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { K } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { useSaves } from '../../src/game/saveCodec.ts';
import { ANKH_SIGN, auraIs, auraSign, auraTurn, setAura } from '../../src/u4/game/aura.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { raised } from '../../src/u4/game/death.ts';
import { foesTurn } from '../../src/u4/game/foes.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { ultima4Saves } from '../../src/u4/game/saves.ts';
import { charsetFont } from '../../src/u4/ui/fonts.ts';
import { FakePlatform } from '../helpers.ts';
import { field, rolls } from './fightHelpers.ts';
import { u4Files } from './helpers.ts';

const data = loadU4Data(u4Files());

beforeEach(() => {
  const m = new Map<string, string>();
  useStore({
    get length() {
      return m.size;
    },
    key: (i) => [...m.keys()][i] ?? null,
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
    clear: () => m.clear(),
  });
  useSaves(ultima4Saves);
});
afterEach(() => useStore());

describe('the spell at work (spell_sta, spell_cnt)', () => {
  it('holds one spell at a time for ten turns, counted each round and each turn', async () => {
    const g = new U4Game(data, new FakePlatform());
    expect(g.aura.kind).toBeNull();
    setAura(g, 'P', 10);
    setAura(g, 'J', 10); // one at a time: Jinx in Protection's place
    expect([auraIs(g, 'P'), auraIs(g, 'J')]).toEqual([false, true]);
    for (let i = 0; i < 9; i++) auraTurn(g);
    expect(auraIs(g, 'J')).toBe(true);
    auraTurn(g);
    expect(g.aura.kind).toBeNull();
    // A round of a fight counts one (C_9F7B).
    const f = field([[8, 8]]);
    setAura(f.g, 'Q', 2);
    rolls(f.g, [1]);
    await foesTurn(f.g, f.view);
    expect(f.g.aura).toEqual({ kind: 'Q', turns: 1 });
    // And a turn in Britannia (the Apple II's end_turn; the PC counted only in fights and dungeons).
    const p = new FakePlatform();
    const w = new U4Game(data, p);
    w.s.size = 1; // (none would be a party dead each turn)
    Object.assign(w.s.members[0], { status: 'G', hp: 100 });
    setAura(w, 'N', 3);
    p.keys.push(K.Space, K.Space);
    await expect(new U4Play(w).run()).rejects.toThrow(/ran out of keys/);
    expect(w.aura).toEqual({ kind: 'N', turns: 1 });
  });

  it('shows its letter beside the food', async () => {
    const p = new FakePlatform();
    const g = new U4Game(data, p);
    g.s.size = 1;
    Object.assign(g.s.members[0], { status: 'G', hp: 100 });
    expect(auraSign(g)).toBe(ANKH_SIGN);
    setAura(g, 'P', 10);
    expect(auraSign(g)).toBe(0x50);
    g.options.tileSet = 'original'; // 1985's panel
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(p.rows[10][24 + 7]).toBe('P');
  });

  it('draws the whole ankh, a row of it for every virtue (CHARSET has another with two rows blank)', () => {
    const { rows } = charsetFont(data.files);
    const blank = [...Array(8).keys()].filter((v) => rows[ANKH_SIGN * 8 + v] === 0);
    expect(blank).toEqual([]); // a virtue whose row is blank would never show
    expect(rows[ANKH_SIGN * 8 + 4]).toBe(0xff); // its arms
  });

  it('shows the ankh a row for each virtue raised to partial Avatarhood, in either panel, as 1985 (playtest F33)', async () => {
    for (const tileSet of ['original', 'standard'] as const) {
      const p = new FakePlatform();
      const fills: number[][] = [];
      p.draw.fill = (x1, y1, x2, y2) => void (p.draw.pen === 0 && fills.push([x1, y1, x2, y2]));
      const g = new U4Game(data, p);
      g.s.size = 1;
      Object.assign(g.s.members[0], { status: 'G', hp: 100 });
      g.s.karma = [0, 50, 50, 0, 50, 50, 50, 0]; // Honesty, Honor and Humility raised
      g.options.tileSet = tileSet;
      await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
      expect(p.rows[tileSet === 'original' ? 10 : 9][24 + 7]).toBe(String.fromCharCode(ANKH_SIGN));
      // The ankh's rows blacked out but the raised virtues': rows 1, 2, 4, 5 and 6 of its eight.
      const rows = fills.filter(([x1, y1, x2, y2]) => x1 === 248 && x2 === 255 && y1 === y2).map(([, y]) => y & 7);
      expect([...new Set(rows)].sort()).toEqual([1, 2, 4, 5, 6]);
    }
  });

  it('is gone when Lord British raises the party', () => {
    const g = new U4Game(data, new FakePlatform());
    setAura(g, 'N', 10);
    raised(g, () => {});
    expect(g.aura.kind).toBeNull();
  });

  it('lets the zorn negate what was up for two rounds', async () => {
    const f = field([[8, 8]], 1, 6, 0xec);
    f.b.foes[0]!.hp = 200;
    setAura(f.g, 'P', 10);
    rolls(f.g, [1]);
    await foesTurn(f.g, f.view);
    expect(f.g.aura).toEqual({ kind: 'N', turns: 1 });
  });
});
