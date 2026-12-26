import { describe, expect, it } from 'vitest';
import { K } from '../../src/game/io.ts';
import { fight } from '../../src/u4/game/combat.ts';
import { cellEffect, setCell } from '../../src/u4/game/dungeon.ts';
import { foesTurn } from '../../src/u4/game/foes.ts';
import type { U4Game } from '../../src/u4/game/game.ts';
import { groundEffect } from '../../src/u4/game/ground.ts';
import { inDungeon } from './dungeonHelpers.ts';
import { field, rolls } from './fightHelpers.ts';
import { party } from './magicHelpers.ts';

/**
 * Who falls asleep is said, "<name> falls asleep!" (the owner's, 2026-12-26: a party that walked through a sleep field
 * turned lavender with not a word, which looked like a bug). In Enhanced, under any rules; Retro's log is 1985's, which
 * said nothing, its panel's S beside the hit points.
 */

const SLEEP_FIELD = 0x47;
const REAPER = 0xb0;
const NAMES = ['Ann', 'Ben', 'Cat'];

/** The members named, awake; the third dead. */
function named(g: U4Game): void {
  NAMES.forEach((name, i) => Object.assign(g.s.members[i], { name, status: i === 2 ? 'D' : 'G', hp: i === 2 ? 0 : 100, maxHp: 100 }));
}
const asleep = (said: string[]): string[] => said.filter((t) => t.includes('asleep'));
const BOTH = ['Ann falls asleep!', 'Ben falls asleep!'];

for (const [ux, tileSet, lines] of [
  ['Enhanced', 'standard', BOTH],
  ['Retro', 'original', []],
] as const)
  describe(`falling asleep in ${ux}`, () => {
    it('in a sleep field out of doors: each who does, in party order', () => {
      const { g } = party(3);
      named(g);
      g.options.tileSet = tileSet;
      g.world[g.s.y * 256 + g.s.x] = SLEEP_FIELD;
      g.random = () => 4; // 4 & 3: every roll taken
      const said: string[] = [];
      groundEffect(g, (t) => void said.push(t));
      expect(g.s.members.slice(0, 3).map((m) => m.status)).toEqual(['S', 'S', 'D']);
      expect(said).toEqual(lines);
      // Asleep already: not said again.
      groundEffect(g, (t) => void said.push(t));
      expect(said).toEqual(lines);
    });

    it('in a dungeon’s sleep field', () => {
      const { g } = inDungeon(undefined, 3);
      named(g);
      g.options.tileSet = tileSet;
      setCell(g, g.s.z, g.s.x, g.s.y, 0xa3);
      g.random = () => 4;
      const said: string[] = [];
      cellEffect(g, (t) => void said.push(t));
      expect(g.s.members.slice(0, 3).map((m) => m.status)).toEqual(['S', 'S', 'D']);
      expect(said).toEqual(lines);
    });

    it('on a sleep field in a fight', async () => {
      const f = field([[9, 9]]);
      f.g.options.tileSet = tileSet;
      f.g.options.input = 'letters';
      f.g.s.members[0].name = 'Ann';
      f.b.field[5 * 11 + 2] = SLEEP_FIELD;
      let status = '';
      f.p.keys.push(K.Space); // Pass
      await fight(f.g, f.view, () => {
        status = f.g.s.members[0].status;
        f.b.foes.fill(null);
        return Promise.resolve();
      });
      expect(status).toBe('S');
      expect(asleep(f.said)).toEqual(lines.slice(0, 1));
    });

    it('by a reaper’s sleep: each it takes, none it spares', async () => {
      const f = field([[9, 0]], 3, undefined, REAPER);
      f.g.options.tileSet = tileSet;
      NAMES.forEach((name, i) => (f.g.s.members[i].name = name));
      f.b.foes[0]!.hp = 200;
      rolls(f.g, [1, 0, 0, 1, 1]); // no missile, its sleep: the third spared, the second and the first taken
      await foesTurn(f.g, f.view);
      expect(f.g.s.members.slice(0, 3).map((m) => m.status)).toEqual(['S', 'S', 'G']);
      expect(asleep(f.said)).toEqual(lines);
    });
  });
