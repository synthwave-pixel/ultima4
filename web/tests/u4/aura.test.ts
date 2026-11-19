import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { K } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { useSaves } from '../../src/game/saveCodec.ts';
import { auraIs, auraSign, auraTurn, setAura } from '../../src/u4/game/aura.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { raised } from '../../src/u4/game/death.ts';
import { foesTurn } from '../../src/u4/game/foes.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { ultima4Saves } from '../../src/u4/game/saves.ts';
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
    expect(auraSign(g)).toBe(7);
    setAura(g, 'P', 10);
    expect(auraSign(g)).toBe(0x50);
    g.options.tileSet = 'original'; // 1985's panel
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(p.rows[10][24 + 7]).toBe('P');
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
