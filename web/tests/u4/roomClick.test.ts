/**
 * "You hear a click..." (the owner's, 2027-01-01): a dungeon room's trigger stepped on says so, blinks the squares it
 * changed and clicks, in Story and Modern, and only where something did change. Classic is 1985's: not a word.
 */

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { K } from '../../src/game/io.ts';
import type { Rules } from '../../src/game/settings.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { beginRoom } from '../../src/u4/game/battle.ts';
import { fight, stepMember, type CombatView } from '../../src/u4/game/combat.ts';
import { CLICK_BLINKS, type FightShow } from '../../src/u4/game/fightShow.ts';
import { DECEIT, inDungeon } from './dungeonHelpers.ts';
import { memoryStore } from './magicHelpers.ts';

beforeEach(memoryStore);
afterEach(() => useStore());

const CLICK = 'You hear a click...';
const DOORWAY = [[0, 4], [0, 5], [0, 6]]; // prettier-ignore

/** Deceit's level 2, room 1, one member at (x, y), its foes gone but one in a corner; what it says, blinks and sounds. */
function room(rules: Rules, x: number, y: number) {
  const { g, p } = inDungeon(DECEIT, 1);
  Object.assign(g.s, { z: 1, x: 0, y: 1, facing: 2 });
  g.options.rules = rules;
  g.options.input = 'controller';
  const b = beginRoom(g, () => {});
  b.foes.fill(null);
  b.foes[0] = { tile: 0xdc, base: 0xdc, x: 10, y: 8, prevX: 10, prevY: 8, hp: 200, asleep: false };
  b.party[0] = { x, y, prevX: x, prevY: y };
  const said: string[] = [];
  const blinked: string[] = [];
  const sounds: string[] = [];
  p.sound.named = (name) => (sounds.push(name), Promise.resolve());
  g.draw.invert = (x1, y1, x2, y2) => void blinked.push(`${(x1 - 8) / 16},${(y1 - 8) / 16} ${x2 - x1 + 1}x${y2 - y1 + 1}`);
  const show: FightShow = { tile: () => {}, blow: () => {}, view: () => {}, clear: () => {}, row: () => {} };
  const view: CombatView = { draw: () => {}, say: (t) => void said.push(t), idle: () => {}, panel: () => {}, show };
  /** The keys played, till there are no more. */
  const play = async (...keys: number[]): Promise<void> => {
    p.keys.push(...keys);
    await expect(fight(g, view)).rejects.toThrow(/ran out of keys/);
    await g.sounding;
  };
  return { g, b, said, blinked, sounds, play };
}

describe('a room’s trigger stepped on', () => {
  for (const rules of ['story', 'modern'] as const)
    it(`is heard and its squares blink: ${rules}`, async () => {
      const r = room(rules, 5, 5);
      await r.play(K.Right); // (6, 5): the doorway walled up
      expect(r.said.filter((t) => t === CLICK)).toHaveLength(1);
      expect([...new Set(r.blinked)].sort()).toEqual(DOORWAY.map(([x, y]) => `${x},${y} 16x16`));
      expect(r.blinked).toHaveLength(DOORWAY.length * CLICK_BLINKS);
      expect(r.sounds.filter((s) => s === 'roomClick')).toHaveLength(1);
      expect(r.sounds.indexOf('fightStep')).toBeLessThan(r.sounds.indexOf('roomClick'));
    });

  it('says nothing where nothing changes: the doorway’s opener stepped on, open already', async () => {
    const r = room('modern', 5, 3);
    await r.play(K.Up); // (5, 2)
    expect([r.b.party[0]!.x, r.b.party[0]!.y]).toEqual([5, 2]);
    expect([r.said.includes(CLICK), r.blinked, r.sounds.includes('roomClick')]).toEqual([false, [], false]);
  });

  it('is silent in Classic, the room changed as in 1985', async () => {
    const r = room('classic', 5, 5);
    await r.play(K.Right);
    for (const [x, y] of DOORWAY) expect(r.b.field[y * 11 + x]).toBe(0x7f);
    expect([r.said.includes(CLICK), r.blinked, r.sounds.includes('roomClick')]).toEqual([false, [], false]);
  });

  it('gives the squares changed once each, none the second time', () => {
    const { g, b } = room('modern', 5, 5);
    const view: CombatView = { draw: () => {}, say: () => {}, idle: () => {}, panel: () => {} };
    for (const expected of [DOORWAY, []]) {
      b.party[0] = { x: 5, y: 5, prevX: 5, prevY: 5 };
      const changed: [number, number][] = [];
      stepMember(g, view, 0, 'E', changed);
      expect(changed.sort()).toEqual(expected);
    }
  });
});
