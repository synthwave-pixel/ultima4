import { describe, expect, it } from 'vitest';
import { DEFAULT_APPEARANCE, HUES } from '../../src/game/appearance.ts';
import { LARGE_AT } from '../../src/game/appearanceMenu.ts';
import type { Place } from '../../src/game/io.ts';
import { readTitleExe } from '../../src/u4/data/titleExe.ts';
import { MIRROR_RECT, u4Mirror, VIEW_SQUARE, WORLD_SQUARE } from '../../src/u4/game/mirror.ts';
import { artTile } from '../../src/u4/game/viewArt.ts';
import { Framebuffer, HI, HI_WIDTH } from '../../src/ui/framebuffer.ts';
import { CELL } from '../../src/ui/standardArt.ts';
import { seen } from './viewHelpers.ts';
import { testArt } from './remasteredHelpers.ts';

/** Ultima IV's mirror (plan 8g): the title's view of Britannia under the menu, the player's Britannia behind it. */

const view = (s: ReturnType<typeof seen>): number[] => readTitleExe(s.g.data.files.get('TITLE.EXE')).view;

describe('Ultima IV’s mirror scene', () => {
  it('stands the Avatar before Lord British’s castle, in the title’s view and in Britannia', () => {
    const s = seen();
    const world = s.g.data.world;
    expect(MIRROR_RECT).toEqual([8, 104, 311, 183]);
    expect(view(s)[VIEW_SQUARE[1] * 19 + VIEW_SQUARE[0]]).toBe(0x04);
    expect(view(s)[VIEW_SQUARE[0]]).toBe(0x0e); // the castle's middle above
    expect(world[WORLD_SQUARE[1] * 256 + WORLD_SQUARE[0]]).toBe(0x04);
    expect(world[(WORLD_SQUARE[1] - 1) * 256 + WORLD_SQUARE[0]]).toBe(0x0e);
  });

  it('draws the title’s view square by square in the art, the figure in its step on the Avatar’s square', () => {
    const s = seen();
    const drawn: { tile: number; x: number; y: number; ground?: number | undefined; place?: Place | undefined }[] = [];
    s.p.fx.tilePx = (tile, x, y, ground, _floor, place) => void drawn.push({ tile, x, y, ground, place });
    u4Mirror(s.g, () => false).scene(2);
    expect(drawn).toHaveLength(95);
    const v = view(s);
    for (const d of drawn) {
      const [x, y] = [(d.x - 8) / 16, (d.y - 104) / 16];
      expect(Number.isInteger(x) && x >= 0 && x < 19 && Number.isInteger(y) && y >= 0 && y < 5, `${d.x},${d.y}`).toBe(true);
      if (x === VIEW_SQUARE[0] && y === VIEW_SQUARE[1]) {
        expect(d.tile).toBe(0x14e);
        expect(d.ground).toBe(artTile(s.g, 0x04));
      } else expect(d.tile).toBe(artTile(s.g, v[y * 19 + x]));
      expect(d.place).toMatchObject({ map: 0, x, y });
    }
  });

  it('lays the player’s Britannia behind the menu, grown, the figure on the grass before the castle', () => {
    const s = seen();
    const fills: number[][] = [];
    const large: { tile: number; x: number; y: number; size: number; clip: number[]; place?: Place | undefined }[] = [];
    s.p.draw.fill = (...r: number[]) => void fills.push(r);
    s.p.fx.tileLarge = (tile, x, y, size, clip, _ground, place) => void large.push({ tile, x, y, size, clip: [...clip], place });
    u4Mirror(s.g, () => false).world();
    expect(fills).toContainEqual([0, 0, 319, 95]);
    const under = large.find((l) => l.x === LARGE_AT[0] && l.y === LARGE_AT[1]);
    expect(under?.place).toMatchObject({ map: 0, x: WORLD_SQUARE[0], y: WORLD_SQUARE[1] });
    for (const l of large) {
      expect(l.clip).toEqual([0, 0, 319, 95]);
      expect(l.tile).toBe(artTile(s.g, s.g.world[l.place!.y * 256 + l.place!.x]));
    }
    const covers = (x: number, y: number): boolean => large.some((l) => x >= l.x && x < l.x + l.size && y >= l.y && y < l.y + l.size);
    for (const [x, y] of [
      [0, 0],
      [319, 0],
      [0, 95],
      [319, 95],
    ])
      expect(covers(x, y), `${x},${y}`).toBe(true);
  });

  it('asks the game how the Avatar is addressed, and names itself in the banner given', () => {
    const s = seen();
    const named: string[] = [];
    const m = u4Mirror(
      s.g,
      () => true,
      (n) => named.push(n),
    );
    expect(m.lady()).toBe(true);
    m.banner('The Mirror');
    expect(named).toEqual(['The Mirror']);
    expect(u4Mirror(s.g, () => false).lady()).toBe(false);
  });

  it('shows the Avatar in the player’s look on the colour page, over the grass', () => {
    const s = seen();
    const r = testArt();
    const fb = new Framebuffer(new Uint8Array(1024 * 128), [{ rows: new Uint8Array(128 * 8) }, { rows: new Uint8Array(128 * 8) }]);
    fb.art = r.art;
    let place: Place | undefined;
    s.p.fx.tilePx = (tile, px, py, ground, floor, at) => {
      if (tile >= 0x14c && tile <= 0x14f) place = at;
      fb.tile(tile, px, py, undefined, ground, at, 0, floor);
    };
    const [px, py] = [8 + VIEW_SQUARE[0] * 16, 104 + VIEW_SQUARE[1] * 16];
    const square = (): Uint32Array => {
      const out = new Uint32Array(CELL * CELL);
      for (let y = 0; y < CELL; y++)
        out.set(fb.hi[0].subarray((py * HI + y) * HI_WIDTH + px * HI, (py * HI + y) * HI_WIDTH + px * HI + CELL), y * CELL);
      return out;
    };
    const m = u4Mirror(s.g, () => false);
    try {
      r.art.setAppearance({ ...DEFAULT_APPEARANCE }, false);
      m.scene(0);
      const plain = square();
      r.art.setAppearance({ ...DEFAULT_APPEARANCE, main: HUES.indexOf(0) }, false); // red clothes
      m.scene(0);
      const red = square();
      expect(red.some((v, i) => v !== plain[i])).toBe(true);
      // Its corner the grass's, the square bare of it.
      const bare = r.art.square(artTile(s.g, 0x04), undefined, place)!;
      expect(red[0]).toBe(bare[0]);
    } finally {
      r.art.setAppearance(null);
    }
  });
});
