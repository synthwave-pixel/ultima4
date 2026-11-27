import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import type { U4Game } from '../../src/u4/game/game.ts';
import { walkable } from '../../src/u4/game/move.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { enter } from '../../src/u4/game/town.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { data, memoryStore, party } from './magicHelpers.ts';

/**
 * A step off a town's edge asks first in Enhanced (Ultima V's town.ts "leave?", the owner's, 2026-11-27): Leave goes,
 * Stay keeps the party where it stood, no turn spent. Retro leaves at once, as 1985 did.
 */

beforeEach(() => {
  memoryStore();
  useLexicon(u4Lexicon(data));
});
afterEach(() => useStore());

/** Britain, nobody about, the party on its west edge (x 0) where the ground is open; `keys`; the menus shown. */
async function atEdge(look: 'standard' | 'original', keys: number[]): Promise<{ g: U4Game; menus: string[] }> {
  const { g, p } = party();
  g.options.tileSet = look;
  [g.s.x, g.s.y] = g.data.exe.places[5];
  enter(g, () => {});
  for (let i = 0; i < 32; i++) g.monsters.baseTile[i] = 0;
  const t = g.town!;
  let y = 0;
  while (!walkable(t.map[y * 32])) y++;
  [g.s.x, g.s.y] = [0, y];
  const menus: string[] = [];
  let i = 0;
  p.next = () => {
    if (g.menuShown && !menus.includes(g.menuShown.title)) menus.push(g.menuShown.title);
    return i < keys.length ? keys[i++] : undefined;
  };
  await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
  return { g, menus };
}

describe('a step off a town’s edge', () => {
  it('Enhanced: asks; Leave goes', async () => {
    const { g, menus } = await atEdge('standard', [K.Left, Pad.A]);
    expect(menus).toContain('Leave Britain?');
    expect(g.s.location).toBe(0);
  });

  it('Enhanced: Stay keeps the party where it stood', async () => {
    const { g, menus } = await atEdge('standard', [K.Left, K.Down, Pad.A]);
    expect(menus).toContain('Leave Britain?');
    expect(g.s.location).not.toBe(0);
    expect(g.s.x).toBe(0);
  });

  it('Enhanced: B stays too', async () => {
    const { g } = await atEdge('standard', [K.Left, Pad.B]);
    expect(g.s.location).not.toBe(0);
  });

  it('Retro: leaves at once, as 1985', async () => {
    const { g, menus } = await atEdge('original', [K.Left]);
    expect(menus).toEqual([]);
    expect(g.s.location).toBe(0);
  });
});
