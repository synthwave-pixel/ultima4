import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useStore } from '../../src/game/keyStore.ts';
import { useSaves } from '../../src/game/saveCodec.ts';
import { worldTile } from '../../src/u4/data/maps.ts';
import { ultima4Saves } from '../../src/u4/game/saves.ts';
import { drawSquares, groundNear, type ViewScene } from '../../src/u4/game/viewArt.ts';
import { UNSEEN } from '../../src/u4/game/view.ts';
import { field } from './fightHelpers.ts';
import { testArt } from './remasteredHelpers.ts';
import { drawOnce, seen, type Seen } from './viewHelpers.ts';

/**
 * Ultima IV's view in Remastered (viewArt.ts): each square in the art's numbers, a figure over the map's own square,
 * a thing over the ground round it, the place given for the shores - and in PC EGA and Retro as 1985's tiles.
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

const art = (t: number): number => testArt().tileOf[t];
/** The world's square (x, y) set to `t` (the game's own copy of WORLD.MAP). */
const setWorld = (s: Seen, x: number, y: number, t: number): void => void (s.g.world[(y & 0xff) * 256 + (x & 0xff)] = t);
/** Britannia round (x, y), seven squares each way, all `t`. */
const fill = (s: Seen, x: number, y: number, t: number): void => {
  for (let dy = -7; dy <= 7; dy++) for (let dx = -7; dx <= 7; dx++) setWorld(s, x + dx, y + dy, t);
};
/** Creature slot `i` at (x, y) as `tile`. */
const put = (s: Seen, i: number, x: number, y: number, tile: number): void => {
  const n = s.g.monsters;
  [n.tile[i], n.baseTile[i], n.x[i], n.y[i]] = [tile, tile, x, y];
};
const empty = (s: Seen): void => {
  s.g.monsters.tile.fill(0);
};

// Far from the moongates and from the places (the party at sea's middle, its squares made as the tests say).
const [X, Y] = [0x30, 0x30];

describe('Britannia in Remastered', () => {
  it('draws a creature over the map’s own square, a forest’s floor the grass round it', async () => {
    const s = seen();
    Object.assign(s.g.s, { x: X, y: Y, location: 0, transport: 0x18 }); // the balloon, so nothing is hidden
    fill(s, X, Y, 0x04);
    setWorld(s, X, Y - 2, 0x06);
    empty(s);
    put(s, 0, X, Y - 2, 0xc0);
    await drawOnce(s);
    const orc = s.at(5, 3);
    expect([0xc0, 0xc1, 0xc2, 0xc3].map(art)).toContain(orc.tile);
    expect(orc.ground).toBe(art(0x06));
    expect(orc.floor).toBe(art(0x04));
    // Its place: where it is on Britannia, and the map's squares round it in the art's numbers.
    expect(orc.place).toMatchObject({ map: 0, x: X, y: Y - 2 });
    expect(orc.place!.around[12]).toBe(art(0x06));
    expect(orc.place!.around[7]).toBe(art(0x04));
    // Grass is a ground: nothing under it.
    expect(s.at(2, 2)).toMatchObject({ tile: art(0x04), ground: undefined });
  });

  it('draws a ship on the water under it', async () => {
    const s = seen();
    Object.assign(s.g.s, { x: X, y: Y, location: 0, transport: 0x18 });
    fill(s, X, Y, 0x00);
    empty(s);
    put(s, 0, X + 2, Y, 0x80);
    await drawOnce(s);
    const ship = s.at(7, 5);
    expect(ship.tile).toBe(art(0x80));
    expect(ship.ground).toBe(art(0x00));
  });

  it('gives a square at Britannia’s corner the map’s squares round it, wrapped', async () => {
    const s = seen();
    Object.assign(s.g.s, { x: 0, y: 0, location: 0, transport: 0x18 });
    empty(s);
    await drawOnce(s);
    const corner = s.at(0, 0).place!;
    expect([corner.x, corner.y]).toEqual([251, 251]);
    expect(corner.around[0]).toBe(art(worldTile(s.g.world, 249, 249)));
    expect(corner.around[24]).toBe(art(worldTile(s.g.world, 253, 253)));
  });

  it('leaves what the party cannot see black, with nothing under it', async () => {
    const s = seen();
    Object.assign(s.g.s, { x: X, y: Y, location: 0, transport: 0x1f });
    fill(s, X, Y, 0x08); // mountains all round: the rays stop at the first
    setWorld(s, X, Y, 0x04);
    empty(s);
    await drawOnce(s);
    expect(s.at(5, 4).tile).toBe(art(0x08));
    expect(s.at(5, 2)).toMatchObject({ tile: art(UNSEEN), ground: undefined, floor: undefined });
  });

  it('draws 1985’s tiles in PC EGA, in Retro, and in Remastered not yet made', async () => {
    for (const set of [
      { tileSet: 'standard', tiles: 'pc-ega' },
      { tileSet: 'original', tiles: 'pc-ega' },
      { tileSet: 'standard', tiles: 'modern-pc', none: true },
    ]) {
      const s = seen(false);
      Object.assign(s.g.options, { tileSet: set.tileSet, tiles: set.tiles });
      if (!set.none) s.g.remastered = testArt();
      Object.assign(s.g.s, { x: X, y: Y, location: 0, transport: 0x18 });
      fill(s, X, Y, 0x04);
      setWorld(s, X, Y - 2, 0x06);
      empty(s);
      put(s, 0, X, Y - 2, 0xc0);
      await drawOnce(s);
      const orc = s.at(5, 3);
      expect([0xc0, 0xc1, 0xc2, 0xc3], JSON.stringify(set)).toContain(orc.tile);
      expect(orc.ground).toBeUndefined();
      expect(orc.place).toBeUndefined();
    }
  });
});

describe('a town in Remastered', () => {
  /** A town of brick floor, a chest at (16, 14), the party at `x`, 16. */
  const town = (x: number): Seen => {
    const s = seen();
    const map = new Uint8Array(32 * 32).fill(0x3e);
    map[14 * 32 + 16] = 0x3c;
    s.g.town = { map, talk: [], floor: 1, door: null };
    Object.assign(s.g.s, { x, y: 16, location: 5, transport: 0x1f });
    empty(s);
    return s;
  };

  it('draws a chest over the floor round it, the place the town’s', async () => {
    const s = town(16);
    await drawOnce(s);
    const chest = s.at(5, 3);
    expect(chest).toMatchObject({ tile: art(0x3c), ground: art(0x3e) });
    expect(chest.place).toMatchObject({ x: 16, y: 14 });
    expect(chest.place!.map).toBeGreaterThanOrEqual(0x100);
    // Ultima V's maps hold no figure: the chest's square is given its painters as the floor it stands on.
    expect(art(0x3c)).toBeGreaterThan(0xff);
    expect(chest.place!.around[12]).toBe(art(0x3e));
  });

  it('draws grass beyond the town’s edge, and gives the place round the edge grass too', async () => {
    const s = town(1);
    await drawOnce(s);
    expect(s.at(0, 5).tile).toBe(art(0x04));
    expect(s.at(4, 5).place!.around[11]).toBe(art(0x04)); // x = -1
  });
});

describe('the rest of the views in Remastered', () => {
  const scene = (shown: Uint8Array, ground: Uint8Array | null): ViewScene => ({
    shown,
    ground,
    terrain: null,
    map: 2,
    origin: null,
    wrap: 0,
    scene: 'test',
    movers: new Map(),
    party: null,
  });

  it('raises a moongate out of the grass, and draws one risen over it', () => {
    const s = seen();
    const ground = new Uint8Array(121).fill(0x04);
    const shown = ground.slice();
    shown[0] = 0x41;
    shown[1] = 0x43;
    drawSquares(s.g, scene(shown, ground));
    expect(s.at(0, 0).gate).toEqual({ rows: 8, floor: 'grass' });
    expect(s.at(1, 0)).toMatchObject({ tile: art(0x43), ground: art(0x04) });
  });

  it('draws the camp’s sleepers over the grass round them', () => {
    const s = seen();
    const shown = new Uint8Array(121).fill(0x04);
    shown[60] = 0x38;
    drawSquares(s.g, scene(shown, null));
    expect(s.at(5, 5)).toMatchObject({ tile: art(0x38), ground: art(0x04) });
  });

  it('draws a fight’s foes and members over the field, the field’s place clamped', async () => {
    const f = field([[5, 2]], 2);
    const s = seen();
    s.g.s = f.g.s;
    s.g.battle = f.b;
    f.b.field.fill(0x04);
    f.b.field[2 * 11 + 5] = 0x06;
    await drawOnce(s);
    const orc = s.at(5, 2);
    expect(orc.tile).toBe(art(f.b.foes[0]!.tile));
    expect(orc.ground).toBe(art(0x06));
    expect(orc.place).toMatchObject({ map: 2, x: 5, y: 2 });
    const member = s.at(2, 5);
    expect(member.ground).toBe(art(0x04));
    expect(s.at(0, 0).place!.around[0]).toBe(art(0x04));
  });
});

describe('the ground under a thing', () => {
  it('is the ground most of the squares round show, those beside twice the corners, brush its grass', () => {
    const round = (beside: number, corner: number) => (dx: number, dy: number) => (dx && dy ? corner : beside);
    expect(groundNear(0x3c, round(0x3e, 0x04), 0x04)).toBe(0x3e);
    expect(groundNear(0x3c, round(0x05, 0x3e), 0x3e)).toBe(0x04);
    expect(groundNear(0x3c, () => 0x08, 0x3e)).toBe(0x3e); // no ground round: the place's own
    expect(groundNear(0x09, round(0x04, 0x04), 0x04)).toBe(0x08); // a dungeon's mouth: the mountains
    expect(groundNear(0x3c, () => undefined, 0x04)).toBe(0x04);
  });
});
