import { describe, expect, it } from 'vitest';
import { readTitleExe } from '../../src/u4/data/titleExe.ts';
import { TitleView, VIEW_COLUMNS } from '../../src/u4/game/titleView.ts';
import { u4Files } from './helpers.ts';

const t = readTitleExe(u4Files().get('TITLE.EXE'));

/** A seeded byte, 0-255 (u_rand_b). */
function bytes(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return (s >>> 16) & 0xff;
  };
}

/** The view's squares after each of `n` ticks. */
function run(n: number, seed = 1): Uint8Array[] {
  const v = new TitleView(t);
  const rand = bytes(seed);
  const out: Uint8Array[] = [];
  for (let i = 0; i < n; i++) {
    v.tick(rand);
    out.push(v.squares.slice());
  }
  return out;
}

describe('the title’s view of Britannia (C_041A, C_034D)', () => {
  const ticks = run(1403);
  const at = (tick: number, x: number, y: number): number => ticks[tick - 1][y * VIEW_COLUMNS + x];

  it('shows D_3683 at its first frame', () => {
    expect([...ticks[0]]).toEqual(t.view);
  });

  it('opens the moongate at the castle’s gate: phases 0x40-0x43 at column 17, row 2, on ticks 10-13', () => {
    expect([10, 11, 12, 13].map((n) => at(n, 17, 2))).toEqual([0x40, 0x41, 0x42, 0x43]);
    expect(at(9, 17, 2)).toBe(t.view[2 * VIEW_COLUMNS + 17]);
  });

  it('shows a walker in one of its two frames', () => {
    let seen = 0;
    for (const sq of ticks.slice(0, 701))
      for (const v of sq)
        if ((v & 0xfe) === 0x24) seen++;
        else expect(v === 0x26 || v === 0x27).toBe(false);
    expect(seen).toBeGreaterThan(10);
  });

  it('comes round after 701 ticks', () => {
    expect([...ticks[701]]).toEqual(t.view);
    expect([...ticks[1402]]).toEqual(t.view);
    expect([...ticks[710]]).toEqual([...ticks[9]]); // the gate's first phase again
  });

  it('flows a row a tick', () => {
    const v = new TitleView(t);
    const rand = bytes(3);
    for (let i = 0; i < 5; i++) v.tick(rand);
    expect(v.flow).toBe(5);
    v.animate(rand);
    expect(v.flow).toBe(6);
  });
});
