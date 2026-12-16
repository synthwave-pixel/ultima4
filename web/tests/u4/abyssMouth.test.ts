import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { ABYSS_MOUTH } from '../../src/u4/game/abyss.ts';
import { groundEffect } from '../../src/u4/game/ground.ts';
import { lookAt } from '../../src/u4/game/look.ts';
import { castSpell } from '../../src/u4/game/magic.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { restoreU4, serializeU4 } from '../../src/u4/game/saves.ts';
import { drawSquares, type ViewScene } from '../../src/u4/game/viewArt.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { lavaRamp } from '../../src/u4/ui/lavaWhirl.ts';
import { steps } from './helpers.ts';
import { data, memoryStore, party, SP } from './magicHelpers.ts';
import { script } from './menuScript.ts';

/**
 * The Abyss's mouth in Enhanced (the owner's, 2026-12-14): its fire field Dispelled shows it - a whirlpool of lava, its
 * heart black, kept from then on and harmless to stand on, which Look names - where 1985's Dispel left lava; and at the
 * mouth A's menu offers the bell, book and candle still to use, each a line of its own, first.
 */

beforeEach(memoryStore);
afterEach(() => useStore());

const MOUTH = ABYSS_MOUTH[1] * 256 + ABYSS_MOUTH[0];
const LAVA = 0x4c;
const HELD = { candle: 2, book: 3, bell: 4 };
const THREE_HELD = Object.values(HELD).reduce((a, b) => a | (1 << b), 0);

/** A party of one on the lava just north of the mouth, a Dispel mixed; Retro where `retro`. */
function north(retro = false) {
  const it = party();
  const { g } = it;
  if (retro) g.options.tileSet = 'original';
  [g.s.x, g.s.y] = [ABYSS_MOUTH[0], ABYSS_MOUTH[1] - 1];
  g.s.mixtures[SP.Dispel] = 1;
  return it;
}

async function dispelSouth(it: ReturnType<typeof north>): Promise<void> {
  steps(it.g, it.p, ['South']);
  await castSpell(it.g, it.view, 0, SP.Dispel);
}

describe('the mouth shown by Dispel', () => {
  it('stands as a fire field till Dispelled', () => {
    expect(data.world[MOUTH]).toBe(0x46);
    expect(party().g.mouthOpen).toBe(false);
  });

  it('opens in Enhanced: lava under it, kept as the window moves on', async () => {
    const it = north();
    await dispelSouth(it);
    expect(it.g.mouthOpen).toBe(true);
    expect(it.g.world[MOUTH]).toBe(LAVA);
    it.g.restoreWorld();
    expect(it.g.world[MOUTH]).toBe(LAVA);
  });

  it('leaves 1985’s lava in Retro, put back as the window moves on', async () => {
    const it = north(true);
    await dispelSouth(it);
    expect(it.g.mouthOpen).toBe(false);
    expect(it.g.world[MOUTH]).toBe(LAVA);
    it.g.restoreWorld();
    expect(it.g.world[MOUTH]).toBe(0x46);
  });

  it('is harmless to stand on once open, and Look names it', async () => {
    const it = north();
    await dispelSouth(it);
    expect(lookAt(it.g, 'S')).toMatch(/^You see the mouth of the Great Stygian Abyss\.$/i);
    [it.g.s.x, it.g.s.y] = ABYSS_MOUTH;
    it.g.random = (lo) => lo + 0x10; // a burn's dice, as ground.test.ts's
    groundEffect(it.g, () => {});
    expect(it.g.s.members[0].hp).toBe(100);
  });

  it('is kept in a save, and closed in one made before it opened', async () => {
    const it = north();
    await dispelSouth(it);
    const saved = serializeU4(it.g);
    const before = serializeU4(party().g);
    const g = new U4Game(data, it.p);
    restoreU4(g, saved);
    expect([g.mouthOpen, g.world[MOUTH]]).toEqual([true, LAVA]);
    restoreU4(g, before);
    expect([g.mouthOpen, g.world[MOUTH]]).toEqual([false, 0x46]);
  });

  it('draws as the look’s whirlpool turned to lava where nothing stands on it, and in no look before it opens', async () => {
    const it = north();
    const whirls: number[] = [];
    it.p.draw.lavaWhirl = (tile) => void whirls.push(tile);
    const scene = (): ViewScene => {
      const ox = ABYSS_MOUTH[0] - 5;
      const oy = ABYSS_MOUTH[1] - 6; // the party north of the mouth, at the view's middle
      const shown = new Uint8Array(121);
      for (let y = 0; y < 11; y++) for (let x = 0; x < 11; x++) shown[y * 11 + x] = it.g.world[(oy + y) * 256 + ox + x];
      return {
        shown,
        ground: shown.slice(),
        terrain: (x, y) => it.g.world[((oy + y) & 255) * 256 + ((ox + x) & 255)],
        map: 0,
        origin: { x: ox, y: oy },
        wrap: 256,
        scene: 'britannia',
        movers: new Map(),
        party: null,
      };
    };
    drawSquares(it.g, scene());
    expect(whirls).toEqual([]);
    await dispelSouth(it);
    drawSquares(it.g, scene());
    expect(whirls).toEqual([0x8c]); // the PC EGA's whirlpool, its first frame
    it.g.mouthFrame = 1;
    drawSquares(it.g, scene());
    expect(whirls.at(-1)).toBe(0x8d);
    it.g.options.tileSet = 'original';
    drawSquares(it.g, scene());
    expect(whirls).toHaveLength(2);
    // A period look's lava in its machine's few colours (lavaWhirl.ts lavaRamp); Remastered's its smooth ramp.
    const ramps: (readonly number[] | undefined)[] = [];
    it.p.draw.lavaWhirl = (_tile, _x, _y, _ground, _place, ramp) => void ramps.push(ramp);
    it.g.options.tileSet = 'standard';
    drawSquares(it.g, scene());
    it.g.options.tiles = 'apple2e';
    drawSquares(it.g, scene());
    expect(ramps).toEqual([undefined, lavaRamp('apple2e')]);
  });
});

describe('the bell, book and candle at the mouth', () => {
  /** A party of one on foot at the mouth holding `items`. */
  function atMouth(items: number) {
    const it = party();
    [it.g.s.x, it.g.s.y] = ABYSS_MOUTH;
    it.g.s.items = items;
    return it;
  }

  it('offers Use Bell, Use Book and Use Candle first, each used in turn, then Enter', async () => {
    const { g, p } = atMouth(THREE_HELD);
    const seen = script(g, p, [Pad.A, 'Use Bell', Pad.A, Pad.A, 'Use Book', Pad.A, Pad.A, 'Use Candle', Pad.A, Pad.A]);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    const commands = seen.filter((m) => m.title === 'Commands');
    expect(commands[0].labels.slice(0, 3)).toEqual(['Use Bell', 'Use Book', 'Use Candle']);
    expect(commands[1].labels.slice(0, 2)).toEqual(['Use Book', 'Use Candle']);
    expect(commands[2].labels[0]).toBe('Use Candle');
    const last = commands.at(-1)!;
    expect(last.labels.some((l) => /^Use (Bell|Book|Candle)$/.test(l))).toBe(false);
    expect(last.labels[0]).toBe('Enter');
  });

  it('offers only those held, and none away from the mouth', async () => {
    const { g, p } = atMouth((1 << HELD.bell) | (1 << HELD.book));
    const seen = script(g, p, [Pad.A]);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(seen[0].labels.slice(0, 2)).toEqual(['Use Bell', 'Use Book']);
    expect(seen[0].labels).not.toContain('Use Candle');
    const away = atMouth(THREE_HELD);
    away.g.s.y -= 1;
    const there = script(away.g, away.p, [Pad.A]);
    await expect(new U4Play(away.g).run()).rejects.toThrow(/ran out of keys/);
    expect(there[0].labels.some((l) => /^Use (Bell|Book|Candle)$/.test(l))).toBe(false);
  });
});
