/**
 * Test helpers for Ultima IV's magic: a party in Britannia with reagents, mixtures and magic to spend, and a play
 * screen that keeps what is said.
 */

import { useStore } from '../../src/game/keyStore.ts';
import { useSaves } from '../../src/game/saveCodec.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { ultima4Saves } from '../../src/u4/game/saves.ts';
import type { MagicView } from '../../src/u4/game/spellCard.ts';
import { FakePlatform } from '../helpers.ts';
import { u4Files } from './helpers.ts';

export const data = loadU4Data(u4Files());

/** Saves kept in memory, as play.test's. */
export function memoryStore(): void {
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
}

/** Spell numbers by name (AVATAR.EXE's, but for its "Dispell": Dispel). */
export const SP = Object.fromEntries(
  data.exe.spellNames.map((n, i) => [n.replace(/[^A-Za-z]/g, '').replace('Dispell', 'Dispel'), i]),
) as Record<string, number>;

/**
 * A party of `size` in Britannia by Britain (grass), all Good with 100 hit points; the first a mage of intelligence 30
 * (60 magic at most) with `mp` magic; no reagents or mixtures but those given.
 */
export function party(size = 1, mp = 50): { g: U4Game; p: FakePlatform; said: string[]; view: MagicView } {
  const p = new FakePlatform();
  const g = new U4Game(data, p);
  g.options.input = 'controller';
  const s = g.s;
  s.size = size;
  for (let i = 0; i < size; i++)
    Object.assign(s.members[i], { status: 'G', hp: 100, maxHp: 200, cls: i === 0 ? 0 : 2, int: 30, mp: i === 0 ? mp : 0, name: `M${i}` });
  s.reagents.fill(0);
  s.mixtures.fill(0);
  [s.location, s.transport, s.flying] = [0, 0x1f, 0];
  [s.x, s.y] = [86, 109]; // grass below Castle Britannia
  let r = 0;
  g.random = (lo, hi) => lo + ((r = (r * 37 + 11) & 0xff) % (hi - lo + 1)); // varying, never constant
  const said: string[] = [];
  const view: MagicView = { say: (t) => void said.push(t), panel: () => {}, draw: () => {}, idle: () => {} };
  return { g, p, said, view };
}

/** The party panel's rows 1-8 as the screen shows them (columns 24-39). */
export const cardRows = (p: FakePlatform): string[] => p.rows.slice(1, 9).map((r) => r.slice(24, 40).join(''));
