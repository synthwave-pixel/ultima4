import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useStore } from '../../src/game/keyStore.ts';
import type { Room } from '../../src/u4/data/dungeons.ts';
import { REMAINS, standable, type Battle } from '../../src/u4/game/battle.ts';
import { stepMember, unstruck } from '../../src/u4/game/combat.ts';
import { roomSides } from '../../src/u4/game/dungeonReach.ts';
import { foeStep } from '../../src/u4/game/foes.ts';
import { field } from './fightHelpers.ts';
import { memoryStore } from './magicHelpers.ts';

/**
 * The remains on a dungeon room's floor (1985's sleeper, tile 0x38: Covetous, Deceit, Destard, Hythloth, Shame) are
 * ground in every rule set (the owner's, 2026-12-19: playtest F12, issue #20 - docs/superpowers/specs/
 * 2026-12-19-u4-remains-ship-help-design.md); a bed anywhere else still blocks.
 */
beforeEach(memoryStore);
afterEach(() => useStore());

const aRoom: Battle['room'] = { number: 0, triggers: [], exitX: 0, exitY: 0, altar: -1, began: [], fled: false };

describe('the remains on a room’s floor', () => {
  it('is the remains tile, ground in a room and nowhere else', () => {
    expect(REMAINS).toBe(0x38);
    const { b } = field([]);
    expect(standable(b, REMAINS)).toBe(false);
    b.room = aRoom;
    expect(standable(b, REMAINS)).toBe(true);
    expect(standable(b, 0x04)).toBe(true);
    expect(standable(b, 0x30)).toBe(false); // a pillar still a pillar
  });

  it('lets a member step onto it in a room, in every rule set; a bed in another fight blocks', () => {
    for (const rules of ['classic', 'story', 'modern'] as const) {
      const f = field([]);
      f.g.options.rules = rules;
      f.b.room = aRoom;
      f.b.field[5 * 11 + 3] = REMAINS;
      expect([rules, stepMember(f.g, f.view, 0, 'E')]).toEqual([rules, 'moved']);
      expect([f.b.party[0]!.x, f.b.party[0]!.y]).toEqual([3, 5]);
    }
    const inn = field([]);
    inn.b.field[5 * 11 + 3] = REMAINS;
    expect(stepMember(inn.g, inn.view, 0, 'E')).toBe('stuck');
    expect(inn.said).toContain('Blocked!');
  });

  it('lets a walking foe step onto it in a room', () => {
    const f = field([[5, 5]]);
    f.b.room = aRoom;
    f.b.field[5 * 11 + 4] = REMAINS;
    expect(foeStep(f.g, 0, 4, 5)).toBe(true);
    const out = field([[5, 5]]);
    out.b.field[5 * 11 + 4] = REMAINS;
    expect(foeStep(out.g, 0, 4, 5)).toBe(false);
  });

  it('lets blows, missiles and spells pass over it', () => {
    expect(unstruck(REMAINS)).toBe(false);
    expect(unstruck(0x30)).toBe(true);
  });

  it('counts it open in a room’s reach: a way through remains reaches its side', () => {
    // Walls all round but a row from the west edge to the middle, the remains on it.
    const map = new Uint8Array(121).fill(0x7f); // no ground
    for (let x = 0; x <= 5; x++) map[5 * 11 + x] = 0x16;
    map[5 * 11 + 3] = REMAINS;
    const room = { triggers: [], map } as unknown as Room;
    expect(roomSides(room, [5 * 11 + 5]).sides.size).toBeGreaterThan(0);
  });
});
