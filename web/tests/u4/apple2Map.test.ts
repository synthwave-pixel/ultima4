import { describe, expect, it } from 'vitest';
import { row } from '../../tools/art/apple2.ts';
import { APPLE_TILE_OF, bitsOf, FLAGS, hiresRow, TILE_OVERRIDES } from '../../src/u4/ui/apple2Map.ts';

/**
 * The Apple's art map and its colour rule (apple2Map.ts): one table says which Apple tile draws each of Ultima IV's,
 * and how the Apple's hi-res bytes are seen - Ultima V's rule (tools/art/apple2.ts row), the same for both games.
 */

describe('the Apple’s map and colour rule', () => {
  it('sees a row of hi-res bytes as Ultima V’s Apple tool does, every pair of bytes', () => {
    for (let b0 = 0; b0 < 256; b0++)
      for (let b1 = 0; b1 < 256; b1++) {
        const [a, b] = [hiresRow(b0, b1), row(b0, b1)];
        if (a.some((c, i) => c !== b[i])) expect([b0, b1, a]).toEqual([b0, b1, b]);
      }
  });

  it('reads a row’s lit bits, the low bit of each byte leftmost, the palette bit none', () => {
    const bits = bitsOf(0x81, 0x40);
    expect(bits).toHaveLength(14);
    expect(bits.flatMap((b, x) => (b ? [x] : []))).toEqual([0, 13]);
  });

  it('draws each tile in the Apple’s tile of the same number, but where the map says otherwise', () => {
    for (let t = 0; t < 256; t++) expect(APPLE_TILE_OF(t)).toBe(TILE_OVERRIDES.get(t) ?? t);
  });

  it('flaps the flags SUBS.s’s animate_flags flaps: their tiles, rows and halves', () => {
    expect(FLAGS).toEqual([
      { tile: 0x0a, rows: [3, 4], halves: [0] }, // the towne
      { tile: 0x0b, rows: [1, 2], halves: [1] }, // the castle
      { tile: 0x12, rows: [2, 3], halves: [0, 1] }, // the ship, east
      { tile: 0x10, rows: [2, 3], halves: [0, 1] }, // the ship, west
      { tile: 0x0e, rows: [1, 2], halves: [0] }, // Lord British's castle
    ]);
  });
});
