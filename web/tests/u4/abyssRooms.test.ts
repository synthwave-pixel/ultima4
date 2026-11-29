/**
 * The Abyss's rooms the pilot stalled in (its full runs, 2026-11-28: screenshots/u4-pilot's slain records) - level 1's
 * rooms 4 and 7 (phantoms behind energy and sleep fields), level 8's 52 (a Balron among the foes) and 59 (the party's
 * own classes) - each fought as a player would: a foe in the weapon's reach struck, else a step toward the nearest,
 * through any field. Each is won: the stalls were the pilot's, not the game's.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useStore } from '../../src/game/keyStore.ts';
import { beginRoom } from '../../src/u4/game/battle.ts';
import { attackDir, reachFoe, stepMember, type CombatView } from '../../src/u4/game/combat.ts';
import { foesTurn } from '../../src/u4/game/foes.ts';
import { loadDungeon } from '../../src/u4/game/dungeon.ts';
import { DECEIT, inDungeon } from './dungeonHelpers.ts';
import { memoryStore } from './magicHelpers.ts';

beforeEach(memoryStore);
afterEach(() => useStore());

const ABYSS = 0x18;
const MYSTIC = 15;
type Dir = 'N' | 'S' | 'E' | 'W';
const view: CombatView = { draw: () => {}, say: () => {}, idle: () => {}, panel: () => {} };

/** Eight of the end's strength, mystic arms and armour, come into the Abyss's room at (x, y) of level `z`, facing `facing`. */
function intoRoom(z: number, x: number, y: number, facing: number) {
  const { g } = inDungeon(DECEIT, 8);
  g.s.location = ABYSS;
  loadDungeon(g);
  for (const m of g.s.members) Object.assign(m, { status: 'G', hp: 700, maxHp: 800, str: 50, dex: 50, int: 50, weapon: MYSTIC, armour: 7 });
  [g.s.z, g.s.x, g.s.y, g.s.facing] = [z, x, y, facing];
  return { g, b: beginRoom(g, () => {}) };
}

describe('the Abyss’s rooms the pilot stalled in, fought out', () => {
  // [room, level (z), cell x, cell y, facing as the party came in (W 0, N 1, E 2, S 3)]
  for (const [room, z, x, y, facing] of [
    [4, 0, 1, 5, 3],
    [7, 0, 2, 7, 0],
    [52, 7, 4, 3, 2],
    [59, 7, 7, 5, 3],
  ] as const)
    it(`room ${room}, level ${z + 1}: won`, async () => {
      const { g, b } = intoRoom(z, x, y, facing);
      expect(b.room!.number).toBe(room);
      expect(b.foes.some(Boolean)).toBe(true);
      for (let round = 0; round < 80 && b.foes.some(Boolean) && b.party.some(Boolean); round++) {
        for (let i = 0; i < 8; i++) {
          const p = b.party[i];
          if (!p || !b.foes.some(Boolean)) continue;
          const d = (['N', 'S', 'E', 'W'] as const).find((d) => reachFoe(g, i, d) >= 0);
          if (d) {
            await attackDir(g, view, i, d);
            continue;
          }
          const far = (f: { x: number; y: number }) => Math.abs(f.x - p.x) + Math.abs(f.y - p.y);
          const f = b.foes.filter((f) => f !== null).sort((a, c) => far(a) - far(c))[0];
          const toward: Dir[] = [
            ...(f.x < p.x ? ['W' as const] : f.x > p.x ? ['E' as const] : []),
            ...(f.y < p.y ? ['N' as const] : f.y > p.y ? ['S' as const] : []),
          ];
          for (const way of toward) if (stepMember(g, view, i, way) === 'moved') break;
        }
        await foesTurn(g, view);
      }
      expect(b.foes.some(Boolean)).toBe(false);
      expect(g.s.members.every((m) => m.status !== 'D')).toBe(true);
    });
});
