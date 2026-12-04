import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { K } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { useSaves } from '../../src/game/saveCodec.ts';
import type { TextTarget } from '../../src/ui/text.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { ultima4Saves } from '../../src/u4/game/saves.ts';
import { party } from './magicHelpers.ts';

/**
 * The Enhanced panel on a walk (the owner's, 2026-12-03): each step drew all eight of its lines again, letter by letter,
 * the seven empty rows of a party of one too - work enough on a slow machine to hold the step's glide still for some
 * frames. A step draws again only the lines that changed (enhanced.ts enhancedPanel's `again`); any other command, which
 * may have drawn over the panel, draws it whole.
 */

beforeEach(() => {
  const m = new Map<string, string>();
  useStore({
    get length() {
      return m.size;
    },
    key: (i) => [...m.keys()][i] ?? null,
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
    clear: () => m.clear(),
  });
  useSaves(ultima4Saves);
});
afterEach(() => useStore());

const GRASS = 0x04;

/** A party of one in Enhanced on Britannia's grass, with grass for four squares east. */
function onGrass(): ReturnType<typeof party> {
  const it = party();
  it.g.options.tileSet = 'standard';
  it.g.random = (_lo, hi) => (hi === 255 ? 0x10 : 1); // never slowed, no creature made
  const w = it.g.data.world;
  for (let y = 8; y < 248; y++)
    for (let x = 8; x < 248; x++)
      if ([0, 1, 2, 3, 4].every((dx) => w[y * 256 + x + dx] === GRASS)) {
        [it.g.s.x, it.g.s.y] = [x, y];
        return it;
      }
  throw new Error('no such square');
}

/** How many glyphs are drawn on the panel's second row (empty: a party of one) as `keys` are played. */
async function emptyRowDraws(keys: number[]): Promise<number> {
  const { g, p } = onGrass();
  let n = 0;
  const out = (g.text as unknown as { out: TextTarget }).out;
  const glyph = out.glyph.bind(out);
  out.glyph = (font, code, c, r, ...rest) => {
    if (r === 2 && c >= 0x18) n++;
    glyph(font, code, c, r, ...rest);
  };
  p.keys.push(...keys);
  await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
  return n;
}

describe('the Enhanced panel on a walk', () => {
  it('a step draws none of the lines that stayed as they were', async () => {
    const once = await emptyRowDraws([K.Right]);
    expect(await emptyRowDraws([K.Right, K.Right, K.Right])).toBe(once);
  });

  it('any other command draws it whole after', async () => {
    const once = await emptyRowDraws([K.Right]);
    expect(await emptyRowDraws([K.Right, K.Space])).toBeGreaterThan(once);
  });
});
