import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FIGURE_CELLS_AT } from '../../src/u4/ui/figures.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { useSaves } from '../../src/game/saveCodec.ts';
import { readShrineMap } from '../../src/u4/data/combatMaps.ts';
import { readTown, worldTile } from '../../src/u4/data/maps.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { ultima4Saves } from '../../src/u4/game/saves.ts';
import {
  ASLEEP_ART,
  AVATAR_FRAMES,
  drawSquares,
  followTrail,
  groundNear,
  lineMembers,
  partyFigures,
  PartyWalk,
  type ViewScene,
  WINDOW_ART,
  FIREPLACE_ART,
} from '../../src/u4/game/viewArt.ts';
import { presetLook } from '../../src/game/companionLooks.ts';
import { K } from '../../src/game/io.ts';
import { fallAsleep } from '../../src/u4/game/asleep.ts';
import { springChest } from '../../src/u4/game/chest.ts';
import { groundEffect } from '../../src/u4/game/ground.ts';
import { UNSEEN } from '../../src/u4/game/view.ts';
import { HORSE_E, HORSE_W } from '../../src/u4/game/move.ts';
import { indices } from '../../src/ui/originals.ts';
import { field } from './fightHelpers.ts';
import { loadDungeon } from '../../src/u4/game/dungeon.ts';
import { DUNGEON_TINTS, OWN_ROCK_LIGHT } from '../../src/ui/colours.ts';
import { testArt } from './remasteredHelpers.ts';
import { DEFAULT_APPEARANCE } from '../../src/game/appearance.ts';
import { enter } from '../../src/u4/game/town.ts';
import { ART_MAP } from '../../src/u4/ui/artMap.ts';
import { data, drawOnce, seen, type Seen } from './viewHelpers.ts';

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

  it('draws a window set in a castle’s wall as Ultima V’s window, a table of one square as the board (the owner’s, 2026-12-08)', async () => {
    const s = town(16);
    const map = s.g.town!.map;
    [map[14 * 32 + 15], map[14 * 32 + 16], map[14 * 32 + 17]] = [0x7f, 0x7d, 0x7f]; // in a wall running west and east
    map[14 * 32 + 19] = 0x7d; // on the floor
    await drawOnce(s);
    expect(s.at(5, 3).tile).toBe(WINDOW_ART);
    expect(s.at(8, 3).tile).toBe(art(0x7d));
    expect(WINDOW_ART).not.toBe(art(0x7d));
  });

  it('draws a campfire against a wall as Ultima V’s fireplace: Lord British’s hearth (the owner’s, 2026-12-08)', async () => {
    const s = town(16);
    const map = s.g.town!.map;
    [map[14 * 32 + 16], map[13 * 32 + 16]] = [0x4b, 0x7f]; // the wall behind it, out of the party's way
    map[14 * 32 + 19] = 0x4b; // out on the floor
    await drawOnce(s);
    expect(s.at(5, 3).tile).toBe(FIREPLACE_ART);
    expect(s.at(8, 3).tile).toBe(art(0x4b));
  });

  it('draws the board alone standing in water as the pillar: the posts in the moat of Lord British’s hall (the owner’s, 2026-12-08)', async () => {
    const s = town(16);
    const map = s.g.town!.map;
    [map[14 * 32 + 16], map[14 * 32 + 15]] = [0x7d, 0x01]; // water beside it
    map[14 * 32 + 19] = 0x7d; // out on the floor: a table
    await drawOnce(s);
    expect(s.at(5, 3).tile).toBe(art(0x30));
    expect(s.at(8, 3).tile).toBe(art(0x7d));
  });

  it('stands a chest among pillars on the town’s brick floor, no ground round it', async () => {
    const s = town(16);
    const map = s.g.town!.map;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) map[(14 + dy) * 32 + 16 + dx] = 0x30;
    await drawOnce(s);
    expect(s.at(5, 3)).toMatchObject({ tile: art(0x3c), ground: art(0x3e) });
  });

  // Ultima V's issue #44: a fence at the view's edge chose its ground from the view's squares alone, and with none a
  // ground stood on a towne's cobbles, in the grass. Ultima IV's view reads the squares beyond it from the town's map.
  it('stands a thing at the view’s edge on the ground beyond the view, not the town’s floor', async () => {
    const s = town(16); // the view's left edge the map's column 11
    const map = s.g.town!.map;
    for (let y = 15; y <= 17; y++) {
      map[y * 32 + 10] = 0x04; // grass, beyond the view
      map[y * 32 + 11] = map[y * 32 + 12] = 0x3c; // in it, chests round the one at (11, 16): no ground
    }
    await drawOnce(s);
    expect(s.at(0, 5)).toMatchObject({ tile: art(0x3c), ground: art(0x04) });
  });

  it('draws grass beyond the town’s edge, and gives the place round the edge grass too', async () => {
    const s = town(1);
    await drawOnce(s);
    expect(s.at(0, 5).tile).toBe(art(0x04));
    expect(s.at(4, 5).place!.around[11]).toBe(art(0x04)); // x = -1
  });
});

/** A view of `shown` on no map. */
const still = (shown: Uint8Array): ViewScene => ({
  shown,
  ground: null,
  terrain: null,
  map: 2,
  origin: null,
  wrap: 0,
  scene: 'test',
  movers: new Map(),
  party: null,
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

describe('a fight below ground in Remastered (plan 8e)', () => {
  it('draws the field’s walls in the dungeon’s light, its floors as they are', async () => {
    const lit = async (loc: number, remastered = true): Promise<[number | undefined, number | undefined]> => {
      const f = field([[5, 2]], 1);
      const s = seen(remastered);
      if (!remastered) Object.assign(s.g.options, { tileSet: 'standard', tiles: 'pc-ega' });
      s.g.s = f.g.s;
      // In the dungeon (its levels taken up), or above ground.
      s.g.s.location = loc;
      s.g.s.z = 0;
      if (loc) loadDungeon(s.g);
      s.g.battle = f.b;
      f.b.field.fill(0x16);
      f.b.field[0] = 0x7f;
      await drawOnce(s);
      return [s.at(0, 0).tint, s.at(1, 0).tint];
    };
    expect(await lit(0x16)).toEqual([DUNGEON_TINTS[6], 0]); // Shame
    expect(await lit(0x17)).toEqual([OWN_ROCK_LIGHT, 0]); // Hythloth's own rock
    expect(await lit(0x18)).toEqual([DUNGEON_TINTS[8], 0]); // the Abyss, Doom's
    expect((await lit(0))[0] ?? 0).toBe(0); // above ground
    expect((await lit(0x16, false))[0] ?? 0).toBe(0); // PC EGA
  });

  it('draws a room’s secret door in the walls’ light, not white among them (playtest F26)', async () => {
    const f = field([[5, 2]], 1);
    const s = seen(true);
    s.g.s = f.g.s;
    s.g.s.location = 0x11; // Deceit
    s.g.s.z = 0;
    loadDungeon(s.g);
    s.g.battle = f.b;
    f.b.field.fill(0x16);
    f.b.field[0] = 0x7f;
    f.b.field[1] = 0x49; // the secret door
    await drawOnce(s);
    expect(s.at(1, 0).tint).toBe(s.at(0, 0).tint);
    expect(s.at(1, 0).tint).toBe(DUNGEON_TINTS[1]);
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

  it("gives a hull's end the sea round it (plan 8f review): the water most of its squares show, the deck never", () => {
    const round = (beside: number, corner: number) => (dx: number, dy: number) => (dx && dy ? corner : beside);
    for (const t of [0x31, 0x32, 0x33, 0x34]) {
      expect(groundNear(t, round(0x3f, 0x02), 0x04), t.toString(16)).toBe(0x02);
      expect(groundNear(t, round(0x01, 0x3f), 0x04), t.toString(16)).toBe(0x01);
      expect(
        groundNear(t, () => 0x3f, 0x04),
        t.toString(16),
      ).toBe(0x01); // no water round: the sea all the same
    }
    expect(groundNear(0x48, round(0x3f, 0x02), 0x04)).toBe(0x3f); // the hull's side is whole: as any thing
  });

  it('stands a thing on the water where no land is round it (2026-11-23: the pool’s ankh), on the land where any is', () => {
    expect(groundNear(0x3d, () => 0x02, 0x3e)).toBe(0x02);
    expect(groundNear(0x3d, (_dx, dy) => (dy === 1 ? 0x01 : 0x7f), 0x3e)).toBe(0x3e); // water on one side only: the place's floor
    expect(groundNear(0x3d, (_dx, dy) => (dy === -1 ? 0x7f : 0x01), 0x3e)).toBe(0x01); // water most of the way round
    expect(groundNear(0x3d, (dx, dy) => (dx === 1 && !dy ? 0x3e : 0x02), 0x04)).toBe(0x3e);
    expect(groundNear(0x0a, (dx, dy) => (dx === -1 && dy === -1 ? 0x04 : 0x00), 0x3e)).toBe(0x04);
  });

  it('keeps a thing among mountains and hills off a little water beside it (review: the Shrine of Compassion, 128,92)', () => {
    // Mountains and hills round, shallows north and east: not ground, nor water enough to stand in - the place's grass.
    const shrine = (dx: number, dy: number): number => ((dx === 0 && dy === -1) || (dx === 1 && dy === 0) ? 0x02 : dy > 0 ? 0x07 : 0x08);
    expect(groundNear(0x1e, shrine, 0x04)).toBe(0x04);
    // The pool's ankh, water on all but its two upper corners (the dais's): water.
    expect(groundNear(0x3d, (dx, dy) => (dy === -1 && dx !== 0 ? 0x33 : 0x02), 0x3e)).toBe(0x02);
  });
});

describe('the party on foot (Ultima V’s partyOnFoot)', () => {
  /** A party of `n`: fighter (the Avatar), bard, druid, mage, all awake. */
  const party = (s: Seen, n = 4): void => {
    s.g.s.size = n;
    s.g.s.members.slice(0, n).forEach((m, i) => Object.assign(m, { status: 'G', hp: 100, maxHp: 100, sex: '\x0b', cls: [2, 1, 3, 0][i] }));
  };
  const out = (s: Seen): void => {
    Object.assign(s.g.s, { x: X, y: Y, location: 0, transport: 0x1f });
    fill(s, X, Y, 0x04);
    empty(s);
  };

  it('walks the Avatar in front in Remastered in Britannia: Ultima V’s walking Avatar in the player’s look, not the class’s figure', async () => {
    const s = seen();
    party(s);
    out(s);
    await drawOnce(s);
    const leader = s.at(5, 5);
    expect(AVATAR_FRAMES).toContain(leader.tile); // Ultima V's walking Avatar (setAppearance's), not the fighter's
    expect(leader.ground).toBe(art(0x04));
    expect(leader.dress).toBeNull();
  });

  it('walks the Avatar asleep in front, tinted; the first living, dressed, where the Avatar is dead; the party’s tile where none lives', async () => {
    const a = seen();
    party(a);
    a.g.s.members[0].status = 'S';
    out(a);
    await drawOnce(a).catch(() => {});
    expect(AVATAR_FRAMES).toContain(a.at(5, 5).tile);
    expect(a.at(5, 5).tint).toBe(0xb8a0ff);
    const s = seen();
    party(s);
    s.g.s.members[0].status = 'D';
    out(s);
    await drawOnce(s);
    const leader = s.at(5, 5);
    expect([art(0x22), art(0x23)]).toContain(leader.tile); // the bard
    expect(leader.dress?.look).toEqual(presetLook('Iolo', false));
    // None living (the moment before Lord British raises them): the party's own tile.
    const t = seen();
    party(t);
    t.g.s.members.slice(0, 4).forEach((m) => (m.status = 'D'));
    expect(partyFigures(t.g, new PartyWalk())).toEqual([]);
    const ground = new Uint8Array(121).fill(0x04);
    const shown = ground.slice();
    shown[60] = 0x1f;
    drawSquares(t.g, { ...still(shown), ground, party: { style: 'one', figures: [], trail: [] } });
    expect(t.at(5, 5).tile).toBe(art(0x1f));
  });

  it('faces the rider the way it last went east or west, a step north keeping it (Ultima V’s riders: 112 east, 113 west)', async () => {
    const s = seen();
    party(s);
    out(s);
    s.g.s.transport = HORSE_E;
    // West, east, north: the rider as drawn once each move is done (when the next key is asked for).
    const keys = [K.Left, K.Right, K.Up];
    const drawn: number[] = [];
    s.p.next = () => {
      if (keys.length < 3) drawn.push(s.at(5, 5).tile);
      return keys.shift();
    };
    await drawOnce(s);
    /** Which way a horse's art faces: the side its head is on, the nearer edge of its top rows' pixels. */
    const facing = (t: number): 'west' | 'east' => {
      const px = indices(testArt().tiles, t);
      let [left, right] = [16, -1];
      for (let y = 2; y <= 5; y++) for (let x = 0; x < 16; x++) if (px[y * 16 + x]) [left, right] = [Math.min(left, x), Math.max(right, x)];
      return left < 15 - right ? 'west' : 'east';
    };
    const [west, east, north] = drawn;
    expect(drawn).toHaveLength(3);
    expect([west, east]).toEqual([art(HORSE_W), art(HORSE_E)]);
    expect(facing(west)).toBe('west');
    expect(facing(east)).toBe('east');
    expect(north).toBe(east);
  });

  it('keeps the ship aboard ship, and the Avatar in PC EGA', async () => {
    const s = seen();
    party(s);
    out(s);
    fill(s, X, Y, 0x00);
    s.g.s.transport = 0x11;
    await drawOnce(s);
    expect(s.at(5, 5).tile).toBe(art(0x11));
    const e = seen(false);
    Object.assign(e.g.options, { tileSet: 'standard', tiles: 'pc-ega' });
    party(e);
    out(e);
    await drawOnce(e);
    expect(e.at(5, 5).tile).toBe(0x1f);
  });

  for (const look of ['modern-pc', 'pc-ega'] as const)
    it(`walks the party in a line behind its leader in a town (${look})`, async () => {
      const s = seen(look === 'modern-pc');
      Object.assign(s.g.options, { tileSet: 'standard', tiles: look });
      party(s);
      const map = new Uint8Array(32 * 32).fill(0x3e);
      s.g.town = { map, talk: [], floor: 1, door: null };
      Object.assign(s.g.s, { x: 10, y: 16, location: 5, transport: 0x1f });
      empty(s);
      s.p.keys.push(K.Right, K.Right, K.Right);
      await drawOnce(s);
      const tile = (t: number): number => (look === 'pc-ega' ? t : art(t));
      expect(look === 'pc-ega' ? [0x24, 0x25] : AVATAR_FRAMES).toContain(s.at(5, 5).tile);
      expect([tile(0x22), tile(0x23)]).toContain(s.at(4, 5).tile); // the bard a square behind
      expect([tile(0x26), tile(0x27)]).toContain(s.at(3, 5).tile); // the druid two
      expect([tile(0x20), tile(0x21)]).toContain(s.at(2, 5).tile); // the mage three
      expect(s.at(1, 5).tile).toBe(tile(0x3e));
      if (look === 'modern-pc') {
        expect(s.at(4, 5).dress?.look).toEqual(presetLook('Iolo', false));
        expect(s.at(4, 5).ground).toBe(art(0x3e));
      }
    });

  it('leaves out a follower whose square someone stands on, the next behind on theirs', async () => {
    const s = seen();
    party(s);
    const map = new Uint8Array(32 * 32).fill(0x3e);
    s.g.town = { map, talk: [], floor: 1, door: null };
    Object.assign(s.g.s, { x: 10, y: 16, location: 5, transport: 0x1f });
    empty(s);
    s.p.keys.push(K.Right, K.Right, K.Right);
    // Then a townsman steps onto the square behind the leader (the bard's), and a turn passes (Space).
    let passed = false;
    s.p.next = () => {
      if (passed) return undefined;
      passed = true;
      put(s, 0, 12, 16, 0x52);
      return 0x20;
    };
    await drawOnce(s);
    expect([art(0x52), art(0x53)]).toContain(s.at(4, 5).tile);
    expect([art(0x26), art(0x27)]).toContain(s.at(3, 5).tile);
  });

  it('keeps the squares the leader came through, a step at a time, and starts afresh elsewhere', () => {
    const at = (key: string, x: number, y: number) => ({ key, x, y });
    let trail = followTrail([], null, at('town:5:1', 10, 16));
    expect(trail).toEqual([]);
    trail = followTrail(trail, at('town:5:1', 10, 16), at('town:5:1', 11, 16));
    trail = followTrail(trail, at('town:5:1', 11, 16), at('town:5:1', 11, 16)); // no step: as it was
    trail = followTrail(trail, at('town:5:1', 11, 16), at('town:5:1', 11, 17));
    expect(trail).toEqual([
      { x: 11, y: 16 },
      { x: 10, y: 16 },
    ]);
    for (let i = 0; i < 10; i++) trail = followTrail(trail, at('town:5:1', 11, 17 + i), at('town:5:1', 11, 18 + i));
    expect(trail).toHaveLength(7); // eight members: seven behind
    expect(followTrail(trail, at('town:5:1', 11, 27), at('town:5:2', 11, 27))).toEqual([]); // up a ladder
    expect(followTrail(trail, at('town:5:1', 11, 27), at('town:6:1', 1, 15))).toEqual([]); // another town
    expect(followTrail(trail, at('town:5:1', 11, 27), at('town:5:1', 13, 27))).toEqual([]); // no step: a leap
  });

  it('turns each member’s walk through both its frames', () => {
    const walk = new PartyWalk();
    const seenFrames = Array.from({ length: 8 }, () => new Set<number>());
    for (let i = 0; i < 32; i++) {
      walk.step();
      for (let m = 0; m < 8; m++) seenFrames[m].add(walk.frame(m));
    }
    for (const f of seenFrames) expect([...f].sort()).toEqual([0, 1]);
  });

  it('walks each member on their own, not in step with the next', () => {
    const walk = new PartyWalk();
    let apart = 0;
    for (let i = 0; i < 32; i++) {
      walk.step();
      if (walk.frame(0) !== walk.frame(1)) apart++;
    }
    expect(apart).toBeGreaterThan(0);
  });

  it('tints a follower poisoned in PC EGA’s town too, as Ultima V’s line (a sleeper walks in none: lineMembers)', async () => {
    const s = seen(false);
    Object.assign(s.g.options, { tileSet: 'standard', tiles: 'pc-ega' });
    party(s);
    s.g.s.members[1].status = 'P';
    s.g.town = { map: new Uint8Array(32 * 32).fill(0x3e), talk: [], floor: 1, door: null };
    Object.assign(s.g.s, { x: 10, y: 16, location: 5, transport: 0x1f });
    empty(s);
    s.p.keys.push(K.Right, K.Right);
    await drawOnce(s);
    expect(s.at(4, 5)).toMatchObject({ tint: 0x40ff40 });
    expect([0x22, 0x23]).toContain(s.at(4, 5).tile);
  });

  it('walks at most four in the line: the leader, the poisoned first, then the rest, in party order', () => {
    // The owner's worked example (2026-11-26), a party of eight.
    expect(lineMembers([...'DGGGGPGG'])).toEqual([1, 2, 3, 5]); // the Avatar dead, the sixth poisoned
    expect(lineMembers([...'DGGGGGGG'])).toEqual([1, 2, 3, 4]); // the sixth cured
    expect(lineMembers([...'GGGGGPGG'])).toEqual([0, 1, 2, 5]); // all alive, the sixth poisoned
    expect(lineMembers([...'GGG'])).toEqual([0, 1, 2]); // fewer than four: all of them
    expect(lineMembers([...'GGGPPPPP'])).toEqual([0, 3, 4, 5]); // more poisoned than places: the first of them
    expect(lineMembers([...'PGGGGGPG'])).toEqual([0, 1, 2, 6]); // the leader poisoned leads, and is not one of the three
  });

  it('leaves a sleeper out of the line, and leads with the first awake where the Avatar is dead or asleep', () => {
    expect(lineMembers([...'GSGGGGGG'])).toEqual([0, 2, 3, 4]);
    expect(lineMembers([...'SGGGGGGG'])).toEqual([1, 2, 3, 4]);
    expect(lineMembers([...'DSGPGGGG'])).toEqual([2, 3, 4, 5]);
    // None awake: the first living leads alone, asleep (as before); none living, nobody.
    expect(lineMembers([...'DSSD'])).toEqual([1]);
    expect(lineMembers([...'DD'])).toEqual([]);
  });

  it('draws four of a party of eight in a town, the dead and the asleep left out, the poisoned walking', async () => {
    const s = seen(false);
    Object.assign(s.g.options, { tileSet: 'standard', tiles: 'pc-ega' });
    s.g.s.size = 8;
    s.g.s.members.forEach((m, i) => Object.assign(m, { status: 'G', hp: 100, maxHp: 100, sex: '\x0b', cls: i }));
    s.g.s.members[0].status = 'D';
    s.g.s.members[2].status = 'S';
    s.g.s.members[7].status = 'P';
    // The sleeper kept asleep through the steps (a sleeper wakes one turn in eight: endTurn's roll never 0 here).
    s.g.random = (lo, hi) => Math.min(hi, lo + 1);
    s.g.town = { map: new Uint8Array(32 * 32).fill(0x3e), talk: [], floor: 1, door: null };
    Object.assign(s.g.s, { x: 10, y: 16, location: 5, transport: 0x1f });
    empty(s);
    s.p.keys.push(...Array<number>(7).fill(K.Right));
    await drawOnce(s);
    // Members 2, 4, 5 and 8 walk: the bard leads, then the druid (4), the tinker (5), the shepherd (8, poisoned) last.
    expect([0x22, 0x23]).toContain(s.at(5, 5).tile);
    expect([0x26, 0x27]).toContain(s.at(4, 5).tile);
    expect([0x28, 0x29]).toContain(s.at(3, 5).tile);
    expect(s.at(2, 5)).toMatchObject({ tint: 0x40ff40 });
    expect([0x2e, 0x2f]).toContain(s.at(2, 5).tile);
    for (let x = 0; x <= 1; x++) expect(s.at(x, 5).tile).toBe(0x3e); // the trail goes on; nobody walks it
  });

  /**
   * A member who falls asleep in a town's line lies where they were in it, Ultima V's body asleep, till the party's next
   * step; then the line closes up without them (the owner's, 2026-12-26: they were gone from it at once). Remastered's.
   */
  describe('one who falls asleep in a town’s line', () => {
    /** Four in a line walked three squares east, then each of `then` before a key: 'pass', 'step', or an act. */
    const line = async (then: (((s: Seen) => void) | 'pass' | 'step')[], look: 'modern-pc' | 'pc-ega' = 'modern-pc'): Promise<Seen> => {
      const s = seen(look === 'modern-pc');
      Object.assign(s.g.options, { tileSet: 'standard', tiles: look });
      party(s);
      s.g.random = (lo, hi) => Math.min(hi, lo + 1); // nobody wakes
      s.g.town = { map: new Uint8Array(32 * 32).fill(0x3e), talk: [], floor: 1, door: null };
      Object.assign(s.g.s, { x: 10, y: 16, location: 5, transport: 0x1f });
      empty(s);
      s.p.keys.push(K.Right, K.Right, K.Right);
      const left = [...then];
      s.p.next = () => {
        for (;;) {
          const act = left.shift();
          if (typeof act !== 'function') return act === undefined ? undefined : act === 'pass' ? 0x20 : K.Right;
          act(s);
        }
      };
      await drawOnce(s);
      return s;
    };
    const sleep =
      (...who: number[]) =>
      (s: Seen): void =>
        fallAsleep(s.g, who, () => {});
    const [BARD, DRUID, MAGE] = [
      [0x22, 0x23],
      [0x26, 0x27],
      [0x20, 0x21],
    ].map((f) => f.map(art));
    const floor = art(0x3e);

    it('lies in their place, those behind in theirs, however many turns pass', async () => {
      for (const turns of [['pass'], ['pass', 'pass', 'pass']] as const) {
        const s = await line([sleep(1), ...turns]);
        expect(AVATAR_FRAMES).toContain(s.at(5, 5).tile);
        expect(s.at(4, 5)).toMatchObject({ tile: ASLEEP_ART, tint: 0, ground: floor });
        expect(DRUID).toContain(s.at(3, 5).tile);
        expect(MAGE).toContain(s.at(2, 5).tile);
      }
    });

    it('is left out at the next step, the line closed up', async () => {
      const s = await line([sleep(1), 'pass', 'step']);
      expect(AVATAR_FRAMES).toContain(s.at(5, 5).tile);
      expect(DRUID).toContain(s.at(4, 5).tile);
      expect(MAGE).toContain(s.at(3, 5).tile);
      expect(s.at(2, 5).tile).toBe(floor);
    });

    it('is the Avatar lying in front too, the next awake leading from the next step', async () => {
      const lying = await line([sleep(0), 'pass']);
      expect(lying.at(5, 5).tile).toBe(ASLEEP_ART);
      expect(BARD).toContain(lying.at(4, 5).tile);
      const stepped = await line([sleep(0), 'pass', 'step']);
      expect(BARD).toContain(stepped.at(5, 5).tile);
      expect(DRUID).toContain(stepped.at(4, 5).tile);
    });

    it('is each who does, on one turn or another; and one who wakes stands up where they lay', async () => {
      const two = await line([sleep(1), 'pass', sleep(3), 'pass']);
      expect([4, 3, 2].map((x) => two.at(x, 5).tile === ASLEEP_ART)).toEqual([true, false, true]);
      const woke = await line([sleep(1), 'pass', (s) => void (s.g.s.members[1].status = 'G'), 'pass']);
      expect(BARD).toContain(woke.at(4, 5).tile);
      expect(DRUID).toContain(woke.at(3, 5).tile);
    });

    it('is so by a sleep field, and by a chest’s trap', async () => {
      const given = (s: Seen, dice: number[], act: () => void): void => {
        const { g } = s;
        const was: typeof g.random = (lo, hi) => Math.min(hi, lo + 1); // line's
        g.random = () => dice.shift() ?? 1;
        act();
        g.random = was;
      };
      // The field's rolls from the last member to the first: the second alone taken (0 & 3).
      const field = await line([
        (s) => {
          s.g.town!.map[s.g.s.y * 32 + s.g.s.x] = 0x47;
          given(s, [1, 1, 0, 1], () => groundEffect(s.g, () => {}));
        },
        'pass',
      ]);
      expect(field.at(4, 5).tile).toBe(ASLEEP_ART);
      const said: string[] = [];
      const chest = await line([
        (s) => {
          s.g.s.members[1].dex = 0;
          given(s, [1, 1, 99], () => springChest(s.g, 1, (t) => void said.push(t)));
        },
        'pass',
      ]);
      expect(said[0]).toBe('Sleep Trap!');
      expect(chest.at(4, 5).tile).toBe(ASLEEP_ART);
    });

    it('is left out at once in the other looks, as before', async () => {
      const s = await line([sleep(1), 'pass'], 'pc-ega');
      expect([0x26, 0x27]).toContain(s.at(4, 5).tile);
    });
  });

  it('leads with the first living alone, asleep and tinted, where nobody in the party is awake', () => {
    const s = seen(false);
    Object.assign(s.g.options, { tileSet: 'standard', tiles: 'pc-ega' });
    party(s);
    s.g.s.members.slice(0, 4).forEach((m) => (m.status = 'S'));
    s.g.s.members[0].status = 'D';
    const figures = partyFigures(s.g, new PartyWalk(), true);
    expect(figures).toHaveLength(1);
    const shown = new Uint8Array(121).fill(0x3e);
    drawSquares(s.g, {
      ...still(shown),
      ground: shown.slice(),
      origin: { x: 0, y: 0 },
      party: {
        style: 'line',
        figures,
        trail: [
          { x: 4, y: 5 },
          { x: 3, y: 5 },
        ],
      },
    });
    expect(s.at(5, 5)).toMatchObject({ tint: 0xb8a0ff });
    expect([0x22, 0x23]).toContain(s.at(5, 5).tile); // the bard, the Avatar dead
    expect(s.at(4, 5).tile).toBe(0x3e); // nobody behind
    expect(s.at(3, 5).tile).toBe(0x3e);
  });

  it('dresses each member in a fight by their class', async () => {
    const f = field([[5, 2]], 3);
    f.g.s.members.slice(0, 3).forEach((m, i) => Object.assign(m, { cls: [2, 1, 3][i], sex: '\x0b' }));
    const s = seen();
    s.g.s = f.g.s;
    s.g.battle = f.b;
    await drawOnce(s);
    expect(s.at(2, 5)).toMatchObject({ tile: AVATAR_FRAMES[0], dress: null }); // the Avatar as Ultima V draws it
    expect(s.at(2, 6)).toMatchObject({ tile: art(0x22), dress: { look: presetLook('Iolo', false) } });
    expect(s.at(2, 7).dress?.look).toEqual(presetLook('Jaana', false));
  });
});

describe('smooth motion: who moves (Ultima V’s moversInView)', () => {
  const last = (s: Seen) => s.views.at(-1)!;

  it('names a creature in sight by its slot, its square bare the map’s, and the party in the middle, in Britannia', async () => {
    const s = seen();
    Object.assign(s.g.s, { x: X, y: Y, location: 0, transport: 0x18 });
    fill(s, X, Y, 0x04);
    empty(s);
    put(s, 3, X, Y - 2, 0xc0);
    await drawOnce(s);
    const v = last(s);
    expect(v).toMatchObject({ scene: 'world', origin: { x: X - 5, y: Y - 5 }, wrap: 256, covered: false });
    expect(v.cells[3 * 11 + 5]).toMatchObject({ mover: 'a3', bare: { tile: art(0x04) } });
    expect(v.cells[60]).toMatchObject({ party: true, bare: { tile: art(0x04) } });
    expect(v.cells.filter(Boolean)).toHaveLength(2);
  });

  it('names no creature the party cannot see', async () => {
    const s = seen();
    Object.assign(s.g.s, { x: X, y: Y, location: 0, transport: 0x1f });
    fill(s, X, Y, 0x08);
    setWorld(s, X, Y, 0x04);
    empty(s);
    put(s, 3, X, Y - 3, 0xc0);
    await drawOnce(s);
    expect(last(s).cells.some((c) => c?.mover)).toBe(false);
  });

  it('follows the line in a town: wrap none, each follower named', async () => {
    const s = seen();
    s.g.s.size = 2;
    s.g.s.members.slice(0, 2).forEach((m, i) => Object.assign(m, { status: 'G', hp: 100, maxHp: 100, cls: i }));
    s.g.town = { map: new Uint8Array(32 * 32).fill(0x3e), talk: [], floor: 1, door: null };
    Object.assign(s.g.s, { x: 10, y: 16, location: 5, transport: 0x1f });
    empty(s);
    s.p.keys.push(K.Right);
    await drawOnce(s);
    const v = last(s);
    expect(v).toMatchObject({ scene: 'town:5:1', origin: { x: 6, y: 11 }, wrap: 0 });
    expect(v.cells[5 * 11 + 4]).toMatchObject({ follower: 'f0', bare: { tile: art(0x3e) } });
  });

  it('moves a fight’s foes and members on a field that does not, each fight its own scene', async () => {
    const scenes: string[] = [];
    for (let n = 0; n < 2; n++) {
      const f = field([[5, 2]], 2);
      const s = seen();
      s.g.s = f.g.s;
      s.g.battle = f.b;
      await drawOnce(s);
      const v = last(s);
      expect(v.origin).toBeNull();
      expect(v.cells[2 * 11 + 5]).toMatchObject({ mover: 'foe0', bare: { tile: art(0x04) } });
      expect(v.cells[5 * 11 + 2]).toMatchObject({ mover: 'm0' });
      expect(v.cells[6 * 11 + 2]).toMatchObject({ mover: 'm1' });
      scenes.push(v.scene);
    }
    expect(scenes[0]).not.toBe(scenes[1]);
  });

  it('says a box lies over the view', async () => {
    const s = seen();
    Object.assign(s.g.s, { x: X, y: Y, location: 0, transport: 0x18 });
    empty(s);
    s.g.covers.set('menu', [8, 8, 40, 40]);
    await drawOnce(s);
    expect(last(s).covered).toBe(true);
  });

  it('is not told of in Retro', async () => {
    const s = seen(false);
    s.g.options.tileSet = 'original';
    Object.assign(s.g.s, { x: X, y: Y, location: 0, transport: 0x18 });
    empty(s);
    await drawOnce(s);
    expect(s.views).toEqual([]);
  });
});

/**
 * Townsfolk and foes of the druid's, tinker's, paladin's and ranger's trades: drawn in their own figures (figures.ts; the
 * owner's, 2026-12-07), not the Avatar's - never in the look the player made at the mirror, which
 * StandardArt.setAppearance puts in the Avatar's cells alone (plan 8g's review, Q3), even where the Avatar wears one of
 * those figures.
 */
describe('the trades in figures of their own, never the player’s look', () => {
  const r = testArt();
  const RED_MAGE = { ...DEFAULT_APPEARANCE, figure: 1, main: 1, trim: 9 };
  const RED_DRUID = { ...DEFAULT_APPEARANCE, figure: 5, main: 1, trim: 9 };
  /** Square `d` as the art draws it with the player's look `look`. */
  const pixels = (d: ReturnType<Seen['at']>, look: typeof DEFAULT_APPEARANCE): Uint32Array => {
    r.art.setAppearance(look, false);
    r.art.dressing = d.dress;
    const px = r.art.square(d.tile, d.ground, d.place)!.slice();
    r.art.dressing = null;
    return px;
  };
  afterEach(() => r.art.setAppearance(null));

  it('a druid of Cove, whatever the player made the Avatar', async () => {
    const s = seen();
    const cove = s.g.data.exe.placeNames.indexOf('Cove') + 1;
    Object.assign(s.g.s, { location: 0, transport: 0x1f });
    [s.g.s.x, s.g.s.y] = s.g.data.exe.places[cove - 1];
    expect(enter(s.g, () => {})).toBe(true);
    // The party south of the druid at (15, 9): he is on the view's square north of its middle.
    [s.g.s.x, s.g.s.y] = [15, 10];
    await drawOnce(s);
    const druid = s.at(5, 4);
    expect(druid.tile).toBeGreaterThanOrEqual(FIGURE_CELLS_AT);
    expect(druid.tile).toBeLessThanOrEqual(FIGURE_CELLS_AT + 3);
    expect(pixels(druid, RED_MAGE)).toEqual(pixels(druid, DEFAULT_APPEARANCE));
    expect(pixels(druid, RED_DRUID)).toEqual(pixels(druid, DEFAULT_APPEARANCE));
  });

  it('a foe of those trades in a fight', () => {
    const s = seen();
    const shown = new Uint8Array(121).fill(0x04);
    shown[3 * 11 + 3] = 0x2a; // a paladin
    drawSquares(s.g, {
      shown,
      ground: shown.map(() => 0x04),
      terrain: null,
      map: 2,
      origin: null,
      wrap: 0,
      scene: 'fight',
      movers: new Map(),
      party: null,
    });
    const paladin = s.at(3, 3);
    expect(paladin.tile).toBe(FIGURE_CELLS_AT + 20 + 2); // the paladin's copy's third frame, as the fighter's map tiles
    expect(pixels(paladin, RED_MAGE)).toEqual(pixels(paladin, DEFAULT_APPEARANCE));
    // The Avatar in the paladin's own figure, coloured: the towns' paladin, the same figure, keeps its own colours.
    expect(pixels(paladin, { ...DEFAULT_APPEARANCE, main: 1, trim: 9 })).toEqual(pixels(paladin, DEFAULT_APPEARANCE));
  });

  it('no row takes the Avatar’s figure any more: the four trades have their own, the paladin a copy of it', () => {
    const rows = ART_MAP.filter((row) => row.source.kind === 'u5' && row.source.tile >= 0x14c && row.source.tile <= 0x14f);
    expect(rows.map((row) => row.u4)).toEqual([]);
  });
});

describe('the hull pieces ashore (2026-11-23)', () => {
  const ashore = (t: number): number => testArt().ashoreOf[t];
  /** Lord British's castle's ground floor (LCB_1.ULT), the party at (15, 14) before the ankh's pool, nothing hidden. */
  const castle = (remastered = true): Seen => {
    const s = seen(remastered);
    if (!remastered) Object.assign(s.g.options, { tileSet: 'standard', tiles: 'pc-ega' });
    s.g.town = { map: readTown(data.files.get('LCB_1.ULT')).map, talk: [], floor: 1, door: null };
    Object.assign(s.g.s, { x: 15, y: 14, location: 1, transport: 0x1f, flying: 1 });
    empty(s);
    return s;
  };

  it("draws the ankh's dais as Ultima V's white stone round its water, the ankh standing on the pool", async () => {
    const s = castle();
    await drawOnce(s);
    // (13, 10) the dais's side, (14, 11) and (16, 11) its corners, (15, 12) the ankh: view (x - 10, y - 9).
    expect(s.at(3, 1).tile).toBe(ashore(0x48));
    expect(s.at(4, 2).tile).toBe(0xe4);
    expect(s.at(6, 2).tile).toBe(0xe5);
    const ankh = s.at(5, 3);
    expect(ankh.tile).toBe(art(0x3d));
    expect(ankh.ground).toBe(art(0x02));
    // The painters see the stone, not the hull.
    expect(ankh.place!.around[6]).toBe(0xe4);
    expect(ankh.place!.around[8]).toBe(0xe5);
  });

  it('draws them as 1985 does in PC EGA', async () => {
    const s = castle(false);
    await drawOnce(s);
    expect([s.at(3, 1).tile, s.at(4, 2).tile, s.at(5, 3).tile]).toEqual([0x48, 0x33, 0x3d]);
  });

  it("keeps the ship's planks on a ship's field, and draws the stone on any other (the Abyss's rooms)", async () => {
    const drawn = async (fieldName: string | undefined, room: boolean): Promise<number[]> => {
      const f = field([[9, 1]], 1);
      const s = seen();
      s.g.s = f.g.s;
      s.g.battle = f.b;
      if (fieldName) f.b.fieldName = fieldName;
      else delete f.b.fieldName;
      if (room) f.b.room = { number: 8, triggers: [], exitX: 0, exitY: 0, altar: -1, began: [], fled: false };
      f.b.field.fill(0x02);
      f.b.field[5 * 11 + 5] = 0x48;
      f.b.field[5 * 11 + 6] = 0x33;
      await drawOnce(s);
      return [s.at(5, 5).tile, s.at(6, 5).tile];
    };
    expect(await drawn('SHIPSHIP.CON', false)).toEqual([art(0x48), art(0x33)]);
    expect(await drawn('SHIPSEA.CON', false)).toEqual([art(0x48), art(0x33)]);
    expect(await drawn(undefined, true)).toEqual([ashore(0x48), ashore(0x33)]);
    expect(await drawn('GRASS.CON', false)).toEqual([ashore(0x48), ashore(0x33)]);
  });

  it('draws a room’s campfire against its wall, and a board between walls, as they are: the town’s readings stay in towns', async () => {
    // Covetous's cave (its room 4): a campfire at the rock's foot; Despise's (room 13): the board in a cross of walls.
    const f = field([[9, 1]], 1);
    const s = seen();
    s.g.s = f.g.s;
    s.g.battle = f.b;
    f.b.room = { number: 4, triggers: [], exitX: 0, exitY: 0, altar: -1, began: [], fled: false };
    f.b.field.fill(0x3e);
    [f.b.field[5 * 11 + 5], f.b.field[5 * 11 + 4]] = [0x4b, 0x7f];
    [f.b.field[3 * 11 + 5], f.b.field[3 * 11 + 4], f.b.field[3 * 11 + 6]] = [0x7d, 0x7f, 0x7f];
    await drawOnce(s);
    expect(s.at(5, 5).tile).toBe(art(0x4b));
    expect(s.at(5, 3).tile).toBe(art(0x7d));
  });
});

describe('a shrine in Remastered (shrine.ts)', () => {
  // The Avatar walking was drawn over SHRINE.CON's own Avatar tile, standing: two figures at once, one showing round
  // the other (the owner's recording, 2026-12-26).
  it('draws the Avatar over the grass of the seat, not over the Avatar’s own tile', () => {
    const s = seen();
    const view = (new U4Play(s.g) as unknown as { shrineView: { show(tiles: Uint8Array | null): void } }).shrineView;
    view.show(readShrineMap(data.files.get('SHRINE.CON')));
    const avatar = s.at(5, 6);
    expect(AVATAR_FRAMES).toContain(avatar.tile);
    expect(avatar.ground).toBe(art(0x04));
    expect(avatar.floor).toBeUndefined();
  });
});
