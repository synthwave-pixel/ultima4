/**
 * png.ts
 *
 * A sheet's PNG read from its own bytes in the browser (remastered.ts fetchSheet), as tools/png.ts reads it in node:
 * 8-bit RGBA and RGB, and paletted at 1, 2, 4 or 8 bits, not interlaced; inflated by the browser's DecompressionStream.
 * Not through a canvas: a browser that guards against fingerprinting (Brave's farbling) nudges what a canvas gives
 * back, a black pixel a little lit - a dot in every hidden square on the //e's and //c's monitors (the owner's report,
 * 2026-12-15), whose tiles light any pixel not wholly black.
 */

/** RGBA, row by row, and the width. */
export interface Sheet {
  px: Uint8ClampedArray;
  width: number;
}

/** `data` inflated (zlib). */
async function inflate(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** Row `cur` unfiltered (filter `f`) against the row before, `bpp` bytes a pixel (at least 1). */
function unfilter(f: number, cur: Uint8Array, prev: Uint8Array, bpp: number): void {
  for (let x = 0; x < cur.length; x++) {
    const a = x >= bpp ? cur[x - bpp] : 0;
    const up = prev[x];
    const c = x >= bpp ? prev[x - bpp] : 0;
    let p = cur[x];
    if (f === 1) p += a;
    else if (f === 2) p += up;
    else if (f === 3) p += (a + up) >> 1;
    else if (f === 4) {
      const pa = Math.abs(up - c);
      const pb = Math.abs(a - c);
      const pc = Math.abs(a + up - 2 * c);
      p += pa <= pb && pa <= pc ? a : pb <= pc ? up : c;
    }
    cur[x] = p & 0xff;
  }
}

/** A PNG's pixels from its bytes; throws for a kind it does not read (fetchSheet then reads it through a canvas). */
export async function decodeSheet(file: Uint8Array): Promise<Sheet> {
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  let at = 8;
  let [width, height, depth, kind] = [0, 0, 8, -1];
  let palette: Uint8Array | null = null;
  let alpha: Uint8Array | null = null;
  const idat: Uint8Array[] = [];
  while (at + 8 <= file.length) {
    const len = view.getUint32(at);
    const type = String.fromCharCode(...file.subarray(at + 4, at + 8));
    const body = file.subarray(at + 8, at + 8 + len);
    if (type === 'IHDR') {
      const head = new DataView(body.buffer, body.byteOffset, body.byteLength);
      [width, height, depth, kind] = [head.getUint32(0), head.getUint32(4), body[8], body[9]];
      if (body[12] !== 0 || !(kind === 3 || ((kind === 6 || kind === 2) && depth === 8))) throw new Error('unsupported PNG');
    } else if (type === 'PLTE') palette = body;
    else if (type === 'tRNS') alpha = body;
    else if (type === 'IDAT') idat.push(body);
    else if (type === 'IEND') break;
    at += 12 + len;
  }
  if (kind < 0 || (kind === 3 && !palette)) throw new Error('unsupported PNG');
  const joined = new Uint8Array(idat.reduce((n, d) => n + d.length, 0));
  idat.reduce((n, d) => (joined.set(d, n), n + d.length), 0);
  const raw = await inflate(joined);
  const channels = kind === 6 ? 4 : kind === 2 ? 3 : 0;
  const stride = channels ? width * channels : Math.ceil((width * depth) / 8);
  const bpp = channels || 1;
  const px = new Uint8ClampedArray(width * height * 4);
  let prev = new Uint8Array(stride);
  for (let y = 0; y < height; y++) {
    const from = y * (stride + 1);
    const cur = raw.slice(from + 1, from + 1 + stride);
    unfilter(raw[from], cur, prev, bpp);
    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 4;
      if (channels) {
        px[o] = cur[x * channels];
        px[o + 1] = cur[x * channels + 1];
        px[o + 2] = cur[x * channels + 2];
        px[o + 3] = channels === 4 ? cur[x * channels + 3] : 255;
      } else {
        const bit = x * depth;
        const i = (cur[bit >> 3] >> (8 - depth - (bit & 7))) & ((1 << depth) - 1);
        px[o] = palette![i * 3];
        px[o + 1] = palette![i * 3 + 1];
        px[o + 2] = palette![i * 3 + 2];
        px[o + 3] = alpha && i < alpha.length ? alpha[i] : 255;
      }
    }
    prev = cur;
  }
  return { px, width };
}
