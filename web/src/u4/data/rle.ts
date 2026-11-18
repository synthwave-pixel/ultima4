/**
 * rle.ts
 *
 * The run-length packing of AVATAR.EXE's pictures (START.EGA, KEY7.EGA, the runes, the virtues' pictures - drawn by
 * Gra_16 in u4-decompiled) and of the Upgrade's 256-colour pictures: a byte 0x02 starts a run, `02 count value`, and
 * any other byte stands for itself. A 0x02 in the picture can only be written as a run.
 */

/** Unpacks `data` to exactly `length` bytes; throws if it runs out first or would run past. */
export function unRle(data: Uint8Array, length: number): Uint8Array {
  const out = new Uint8Array(length);
  let o = 0;
  let i = 0;
  while (o < length) {
    if (i >= data.length) throw new Error(`RLE: ran out at ${o} of ${length} bytes`);
    const b = data[i++];
    if (b !== 0x02) {
      out[o++] = b;
      continue;
    }
    if (i + 2 > data.length) throw new Error(`RLE: a run cut short at byte ${i - 1}`);
    const count = data[i++];
    const value = data[i++];
    if (o + count > length) throw new Error(`RLE: a run of ${count} past the end, at ${o} of ${length} bytes`);
    out.fill(value, o, o + count);
    o += count;
  }
  return out;
}
