/**
 * lzw.ts
 *
 * The LZW packing of TITLE.EXE's pictures (TITLE.EGA, ANIMATE.EGA, the gypsy's, the wagon's...) and of SHAPES.EGZ,
 * as TITLE.EXE unpacks them (u4-decompiled SRC-TITLE/INFLATE.ASM, C_22D5 with its code reader C_2290 and its slot
 * finder C_21E5). Not Ultima V's LZW (data/lzw.ts): the codes are always 12 bits, there is no length header, and the
 * dictionary's slots are found by hashing, so the unpacker must hash exactly as the packer did.
 *
 * - Codes are 12 bits, two to three bytes: the first is a byte and the top half of the next, the second the bottom
 *   half of that byte and the one after. The data ending mid-code ends it.
 * - Codes below 0x100 are bytes; 0x100 to 0xFFF are dictionary slots, each a (prefix code, last byte) pair.
 * - Each code after the first adds one entry: (the previous code, the first byte of this code's string), at the slot
 *   the hash gives. After 0xCCD entries the dictionary is emptied and the next code starts afresh.
 */

const SLOTS = 0x1000;
const USED = 0x2000;

/** Unpacks the whole of `data`. */
export function lzwInflate(data: Uint8Array): Uint8Array {
  const prefix = new Uint16Array(SLOTS);
  const suffix = new Uint8Array(SLOTS);
  const out: number[] = [];
  let at = 0;
  let half = false;
  let rest = 0;

  /** The next 12-bit code, or -1 at the end. */
  const read = (): number => {
    if (at >= data.length) return -1;
    const a = data[at++];
    let code: number;
    if (!half) {
      if (at >= data.length) return -1;
      rest = data[at++];
      code = (a << 4) | (rest >> 4);
    } else code = ((rest & 0x0f) << 8) | a;
    half = !half;
    return code;
  };

  /** Whether slot `s` is empty, or already holds (prev, c). */
  const fits = (s: number, prev: number, c: number): boolean => prefix[s] === 0 || ((prefix[s] & ~USED) === prev && suffix[s] === c);

  /** The slot for the entry (prev, c), as C_21E5 finds it. */
  const slot = (prev: number, c: number): number => {
    let s = ((c << 4) ^ prev) & 0xfff;
    if (s >= 0x100 && fits(s, prev, c)) return s;
    // A second guess: the middle bits of the square of (2c + prev) | 0x800, as the 8086 rotates them out.
    const v = ((c * 2 + prev) | 0x800) & 0xffff;
    const p = v * v;
    let ax = p & 0xffff;
    let dx = Math.floor(p / 0x10000) & 0xffff;
    let cf = dx !== 0 ? 1 : 0;
    const rcl = (r: number): number => {
      const out = ((r << 1) | cf) & 0xffff;
      cf = r >> 15;
      return out;
    };
    ax = rcl(ax);
    dx = rcl(dx);
    ax = rcl(ax);
    dx = rcl(dx);
    s = ((dx & 0x0f) << 8) | (ax >> 8);
    if (s >= 0x100 && fits(s, prev, c)) return s;
    for (;;) {
      s = (s + 0x1fd) & 0xfff;
      if (s >= 0x100 && fits(s, prev, c)) return s;
    }
  };

  let code = read();
  if (code < 0) return new Uint8Array(0);
  let prev = code;
  let first = code & 0xff;
  out.push(first);
  let entries = 0;
  for (;;) {
    code = read();
    if (code < 0) break;
    if (code >= 0x100) {
      const stack: number[] = [];
      let cur = code;
      // A code not yet in the dictionary is the previous string and its own first byte.
      if (prefix[code] === 0) {
        stack.push(first);
        cur = prev;
      }
      while (cur >= 0x100) {
        if (stack.length > SLOTS) throw new Error(`LZW: a code that never reaches a byte, at byte ${at}`);
        stack.push(suffix[cur]);
        cur = prefix[cur] & ~USED;
      }
      first = cur & 0xff;
      out.push(first);
      for (let i = stack.length - 1; i >= 0; i--) out.push(stack[i]);
    } else {
      first = code;
      out.push(code);
    }
    const s = slot(prev, first);
    suffix[s] = first;
    prefix[s] = prev | USED;
    if (++entries > 0xccc) {
      entries = 0;
      prefix.fill(0);
      code = read();
      if (code < 0) break;
      first = code & 0xff;
      out.push(first);
    }
    prev = code;
  }
  return Uint8Array.from(out);
}
