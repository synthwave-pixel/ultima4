/**
 * Ranged: Ultima IV or Ultima V (docs/superpowers/specs/2026-12-02-u4-ranged-u5-design.md): the Gameplay line, kept;
 * Ultima V's ranges and reach; the distance, the line of a shot and what blocks it, and where a miss lands.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useStore } from '../../src/game/keyStore.ts';
import { gameplayLines } from '../../src/game/menu.ts';
import { loadOptions, saveOptions } from '../../src/game/settings.ts';
import { clearLine, distance, foeReach, lineSquares, rangedLine, rangedU5, scatter, WEAPON_RANGE } from '../../src/u4/game/ranged.ts';
import { field } from './fightHelpers.ts';
import { memoryStore } from './magicHelpers.ts';

beforeEach(memoryStore);
afterEach(() => useStore());

describe('the Ranged setting', () => {
  it('is Ultima IV by default, a Gameplay line after Snap targets that goes round both, kept in the saved settings', async () => {
    const { g } = field([]);
    g.hooks.gameplayLines = () => [rangedLine(g)];
    expect(rangedU5(g)).toBe(false);
    const labels = gameplayLines(g).map((l) => l.label);
    const at = labels.findIndex((l) => l.startsWith('Snap targets'));
    expect(labels[at + 1]).toBe('Ranged: Ultima IV');
    await gameplayLines(g)[at + 1].act!();
    expect(gameplayLines(g)[at + 1].label).toBe('Ranged: Ultima V');
    expect(rangedU5(g)).toBe(true);
    saveOptions(g.options);
    expect((loadOptions() as unknown as { ranged: string }).ranged).toBe('u5');
    await gameplayLines(g)[at + 1].act!();
    expect(rangedU5(g)).toBe(false);
  });
});

describe('the distance, the line, and what blocks it', () => {
  it('measures distance as Ultima V does: a diagonal neighbour 1', () => {
    expect(distance(0, 0, 1, 1)).toBe(1);
    expect(distance(0, 0, 2, 2)).toBe(2);
    expect(distance(0, 0, 3, 1)).toBe(3);
    expect(distance(0, 0, 4, 4)).toBe(5);
    expect(distance(0, 0, 0, 4)).toBe(4);
    expect(distance(5, 5, 5, 5)).toBe(0);
  });

  it('draws a line square by square, and finds it blocked only by ground', () => {
    expect(lineSquares(2, 5, 5, 5)).toEqual([
      [3, 5],
      [4, 5],
      [5, 5],
    ]);
    const slant = lineSquares(2, 5, 4, 7);
    expect(slant).toHaveLength(2);
    expect(slant.at(-1)).toEqual([4, 7]);
    expect(lineSquares(2, 5, 3, 1).at(-1)).toEqual([3, 1]);
    const { b } = field([[3, 5]]);
    expect(clearLine(b, 2, 5, 5, 5)).toBe(true); // a foe between does not block
    b.field[5 * 11 + 3] = 0x08; // a mountain
    expect(clearLine(b, 2, 5, 5, 5)).toBe(false);
    b.field[5 * 11 + 3] = 0x49; // a room's secret door: a foe on it, struck, not in the way
    expect(clearLine(b, 2, 5, 5, 5)).toBe(true);
    b.foes[0] = null;
    expect(clearLine(b, 2, 5, 5, 5)).toBe(false);
    b.field[5 * 11 + 3] = 0x04;
    b.field[5 * 11 + 5] = 0x08; // the target's square itself, ground no blow enters
    expect(clearLine(b, 2, 5, 5, 5)).toBe(false);
  });

  it('scatters a miss to a square round the target, never the shooter’s, never off the field', () => {
    const { b } = field([]);
    const rolls =
      (...r: number[]) =>
      () =>
        r.shift() ?? 1;
    expect(scatter(b, 5, 5, 2, 5, rolls(0, 0))).toEqual([4, 4]);
    expect(scatter(b, 5, 5, 2, 5, rolls(1, 1))).toEqual([5, 5]);
    expect(scatter(b, 5, 5, 2, 5, rolls(2, 2))).toEqual([6, 6]);
    // Beside the shooter: its own square rolled again.
    expect(scatter(b, 3, 5, 2, 5, rolls(0, 1, 2, 1))).toEqual([4, 5]);
    for (let k = 0; k < 9; k++) {
      const [x, y] = scatter(b, 0, 0, 5, 5, rolls(k % 3, Math.floor(k / 3)));
      expect(x >= 0 && y >= 0).toBe(true);
    }
  });
});

describe('Ultima V’s ranges and reach, matched by name', () => {
  it('has each weapon’s range and each shooting foe’s reach', () => {
    expect(WEAPON_RANGE).toEqual([1, 1, 3, 4, 1, 1, 1, 7, 8, 4, 2, 15, 1, 15, 15, 1]);
    expect(foeReach(0xc0)).toBe(0); // an orc does not shoot
    expect(foeReach(0xfc)).toBe(9);
    expect(foeReach(0x98)).toBe(3);
    expect(foeReach(0xa4)).toBe(5);
    expect(foeReach(0x20)).toBe(7);
    expect(foeReach(0xac)).toBe(2);
  });
});
