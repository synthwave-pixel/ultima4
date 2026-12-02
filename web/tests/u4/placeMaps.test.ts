/**
 * Ultima IV's place maps (docs/superpowers/specs/2026-11-29-u4-place-maps-design.md; Ultima V's #84): the towns'
 * squares marked as the view shows them, per floor, a dungeon's levels from the map's own record; each a picture for
 * Ultima V's map, opened from the world map's marks, and the place the party is in its first page.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useStore } from '../../src/game/keyStore.ts';
import { enter } from '../../src/u4/game/town.ts';
import { UNSEEN } from '../../src/u4/game/view.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { memoryStore } from './magicHelpers.ts';
import { drawOnce, seen } from './viewHelpers.ts';
import { readDungeon } from '../../src/u4/data/dungeons.ts';
import { FOUND, SEEN } from '../../src/u4/game/levelMap.ts';
import { DUNGEON_FILES } from '../../src/u4/game/dungeon.ts';
import { dungeonPicture, herePlace, placeLevels, placeMap, townPicture } from '../../src/u4/ui/placeMaps.ts';
import { mapSource } from '../../src/u4/ui/worldMap.ts';
import { restoreU4, serializeU4 } from '../../src/u4/game/saves.ts';
import { lookFigures } from '../../src/u4/ui/worldMap.ts';
import { DUNGEON_TINTS, tinted } from '../../src/ui/colours.ts';
import { testArt } from './remasteredHelpers.ts';
import { DECEIT, inDungeon } from './dungeonHelpers.ts';

beforeEach(memoryStore);
afterEach(() => useStore());

/** A game in place `loc` (1-16), its first view drawn. */
async function inTown(loc: number, remastered = false) {
  const s = seen(remastered);
  Object.assign(s.g.s, { location: 0, transport: 0x1f });
  [s.g.s.x, s.g.s.y] = s.g.data.exe.places[loc - 1];
  expect(enter(s.g, () => {})).toBe(true);
  await drawOnce(s);
  return s;
}

describe('a town’s squares, marked as the view shows them', () => {
  it('marks every square the view shows of Britain, and none it does not', async () => {
    const s = await inTown(6);
    const g = s.g;
    const seenHere = g.fog.placeSeen(6, 0)!;
    expect(seenHere).toBeDefined();
    // The view as play.ts refresh makes it (its own, private): drawn again here, as it was.
    const play = new U4Play(g) as unknown as { refresh(): void; view: Uint8Array };
    play.refresh();
    const view = play.view;
    for (let i = 0; i < 121; i++) {
      const [x, y] = [g.s.x - 5 + (i % 11), g.s.y - 5 + Math.floor(i / 11)];
      if (x < 0 || y < 0 || x > 31 || y > 31) continue;
      expect(seenHere[y * 32 + x], `${x},${y}`).toBe(view[i] === UNSEEN ? 0 : 1);
    }
    expect(g.fog.of(false).some((v, i) => v && i !== -1)).toBe(false); // Britannia's own record not marked from a town
  });

  it('keeps Lord British’s castle’s floors apart', async () => {
    const s = await inTown(1);
    expect(s.g.fog.placeSeen(1, 0)).toBeDefined();
    expect(s.g.fog.placeSeen(1, 1)).toBeUndefined();
  });
});

const PX = 512;
const DARK = 0xff0a0a0a;
/** The pixel at the top left of square (x, y) of a picture `cells` squares a side. */
const corner = (px: Uint32Array, x: number, y: number, cells: number): number => px[y * (PX / cells) * PX + x * (PX / cells)];

describe('a town’s picture', () => {
  it('draws each square seen, from the town’s file, and leaves the rest dark', async () => {
    const s = await inTown(6);
    const tiles = new Uint8Array(256 * 128).fill(0x11); // every tile blue (EGA 1) to the corner
    const px = townPicture(s.g, 6, 1, tiles, null, false);
    const seenHere = s.g.fog.placeSeen(6, 0)!;
    let drawn = 0;
    for (let y = 0; y < 32; y++)
      for (let x = 0; x < 32; x++) {
        expect(corner(px, x, y, 32) !== DARK, `${x},${y}`).toBe(seenHere[y * 32 + x] === 1);
        drawn += seenHere[y * 32 + x];
      }
    expect(drawn).toBeGreaterThan(10);
  });

  it('draws Lord British’s castle’s first floor from LCB_1.ULT (the owner’s crash, 2026-12-02: "Missing game file LCB.ULT")', async () => {
    const s = await inTown(1);
    const tiles = new Uint8Array(256 * 128).fill(0x11);
    const px = townPicture(s.g, 1, 1, tiles, null, false);
    const [x, y] = [s.g.s.x, s.g.s.y];
    expect(corner(px, x, y, 32)).not.toBe(DARK);
  });

  it('marks the party where it stands while lit (it blinks), not when not', async () => {
    const s = await inTown(6);
    const tiles = new Uint8Array(256 * 128);
    const [x, y] = [s.g.s.x, s.g.s.y];
    const middle = (px: Uint32Array) => px[(y * 16 + 8) * PX + x * 16 + 8];
    expect(middle(townPicture(s.g, 6, 1, tiles, null, true))).toBe(0xff5050ff);
    expect(middle(townPicture(s.g, 6, 1, tiles, null, false))).not.toBe(0xff5050ff);
  });
});

describe('a town’s levels', () => {
  it('lists only the floors seen: the castle’s first, by its number', async () => {
    const s = await inTown(1);
    const { levels, opensOn } = placeLevels(s.g, 1, new Uint8Array(256 * 128), null);
    expect(levels.map((l) => l.name)).toEqual([`${s.g.data.exe.placeNames[0]}, level 1`]);
    expect(opensOn).toBe(0);
    s.g.fog.markPlace(1, 1, 3, 3);
    expect(placeLevels(s.g, 1, new Uint8Array(256 * 128), null).levels.map((l) => l.name)).toEqual([
      `${s.g.data.exe.placeNames[0]}, level 2`,
      `${s.g.data.exe.placeNames[0]}, level 1`,
    ]);
  });

  it('is the map’s first page in the town, blinking; none outdoors or in a fight, none for a place unseen', async () => {
    const s = await inTown(6);
    const tiles = new Uint8Array(256 * 128);
    expect(herePlace(s.g, tiles, null)).toMatchObject({ size: PX, blinks: true, opensOn: 0 });
    expect(placeMap(s.g, 5, tiles, null)).toBeNull(); // Moonglow: never entered
    s.g.battle = {} as never;
    expect(herePlace(s.g, tiles, null)).toBeNull();
  });
});

describe('a dungeon level’s picture', () => {
  it('draws each cell seen as the in-view map does - a trap a passage till found - and lists the levels seen', () => {
    const { g } = seen(false);
    // The first level of the first dungeon with a trap on it (the files': where one lies is theirs).
    let deceit = 0;
    let z = -1;
    let level: Uint8Array = new Uint8Array(64);
    for (let loc = 17; loc <= 24 && z < 0; loc++) {
      const d = readDungeon(g.data.files.get(`${DUNGEON_FILES[loc - 17]}.DNG`));
      z = d.levels.findIndex((l) => l.some((c) => c >> 4 === 8));
      if (z >= 0) [deceit, level] = [loc, d.levels[z]];
    }
    const trap = [...level].findIndex((c) => c >> 4 === 8);
    const passage = [...level].findIndex((c) => c >> 4 === 0);
    expect(trap).toBeGreaterThanOrEqual(0);
    const rec = new Uint8Array(64);
    rec[trap] = SEEN;
    rec[passage] = SEEN;
    g.mapped[`${deceit}.${z}`] = rec;
    const tiles = new Uint8Array(256 * 128);
    for (let t = 0; t < 256; t++) tiles.fill(t & 15 ? (t & 15) * 0x11 : 0x22, t * 128, t * 128 + 128);
    const at = (px: Uint32Array, i: number) => px[(4 + (i >> 3) * 56 + 8) * PX + 4 + (i & 7) * 56 + 8];
    const before = dungeonPicture(g, deceit, z, tiles, null);
    expect(at(before, trap)).toBe(at(before, passage)); // the trap as the passage it lies in
    const unseen = [...rec].findIndex((c) => c === 0);
    expect(at(before, unseen)).toBe(DARK);
    rec[trap] |= FOUND;
    const box = (px: Uint32Array, i: number) => px[(4 + (i >> 3) * 56 + 28) * PX + 4 + (i & 7) * 56 + 28];
    expect(box(dungeonPicture(g, deceit, z, tiles, null), trap)).not.toBe(box(before, trap)); // found: its red box
    const { levels } = placeLevels(g, deceit, tiles, null);
    expect(levels.map((l) => l.name)).toEqual([`${g.data.exe.placeNames[deceit - 1].replace(/!+$/, '')}, level ${z + 1}`]);
    expect(placeMap(g, deceit, tiles, null)).toMatchObject({ blinks: false });
  });
});

describe('a dungeon level, drawn as Ultima V draws its own', () => {
  /** A party at (3,3) of Deceit's first level, all rock but a passage along row 3 from x 1 to 6; all of it seen. */
  function walked() {
    const it = inDungeon(DECEIT);
    const g = it.g;
    [g.s.x, g.s.y, g.s.z, g.s.facing, g.s.flying] = [3, 3, 0, 2, 50];
    const level = g.dungeon!.levels[0];
    level.fill(0xf0);
    for (let x = 1; x <= 6; x++) level[3 * 8 + x] = 0;
    g.mapped['17.0'] = new Uint8Array(64).fill(SEEN);
    new U4Play(g); // the play that gives the game its dungeon map (play.ts useDungeonMap)
    return g;
  }
  const pixelAt = (px: Uint32Array, x: number, y: number) => px[y * PX + x];

  it('puts the party in the middle, its passages unrolled round it, where it is on the level', () => {
    const g = walked();
    const tiles = new Uint8Array(256 * 128);
    const px = dungeonPicture(g, DECEIT, 0, tiles, null);
    // Nine cells across (the passage reaches three east, two west: four, the least), 56 px each, from 4: the party's
    // cell the middle one, its mark there.
    expect(pixelAt(px, 256, 256)).toBe(0xff5050ff);
    // The same level from elsewhere (the party up on the next): the level's own eight by eight, no mark.
    g.s.z = 1;
    expect(pixelAt(dungeonPicture(g, DECEIT, 0, tiles, null), 256, 256)).not.toBe(0xff5050ff);
  });

  it('draws Remastered’s cobbles for a passage and the rock in the dungeon’s light', () => {
    const g = walked();
    Object.assign(g.options, { tileSet: 'standard', tiles: 'modern-pc' });
    g.remastered = testArt();
    const art = lookFigures(g, null)!;
    g.s.z = 1; // from elsewhere: the level's grid, cell (x, y) at 4 + 56x, 4 + 56y
    const px = dungeonPicture(g, DECEIT, 0, new Uint8Array(256 * 128), art);
    const figurePixel = (tile: number, fx: number, fy: number) => {
      const f = art.figure(tile)!;
      const side = Math.round(Math.sqrt(f.length));
      return f[Math.floor(((fy + 0.5) * side) / 56) * side + Math.floor(((fx + 0.5) * side) / 56)];
    };
    const abgr = (rgb: number) => (0xff000000 | ((rgb & 0xff) << 16) | (rgb & 0xff00) | ((rgb >> 16) & 0xff)) >>> 0;
    const rgbOf = (v: number) => ((v & 0xff) << 16) | (v & 0xff00) | ((v >> 16) & 0xff);
    // The passage at (2,3): the cobbles (0x3E), as they are.
    expect(pixelAt(px, 4 + 2 * 56 + 20, 4 + 3 * 56 + 20)).toBe(figurePixel(0x3e, 20, 20));
    // Rock at (2,1): the wall (0x7F) in Deceit's light.
    const rock = figurePixel(0x7f, 20, 20);
    expect(pixelAt(px, 4 + 2 * 56 + 20, 4 + 1 * 56 + 20)).toBe(abgr(tinted(rgbOf(rock), DUNGEON_TINTS[1])));
    expect(pixelAt(px, 4 + 2 * 56 + 20, 4 + 1 * 56 + 20)).not.toBe(rock);
  });
});

describe('the world map', () => {
  it('opens on the town the party is in, and A on a place’s mark opens its map once entered', async () => {
    const s = await inTown(6);
    const tiles = new Uint8Array(256 * 128);
    const src = mapSource(s.g, tiles, null, () => {});
    expect(src.here).toMatchObject({ blinks: true });
    expect(src.placeMap!('place:6', 0)).toMatchObject({ size: PX });
    expect(src.placeMap!('place:5', 0)).toBeNull();
    expect(src.placeMap!('moongate', 0)).toBeNull();
  });

  it('has no page of its own for Britannia', () => {
    const { g } = seen(false);
    expect(mapSource(g, new Uint8Array(256 * 128), null, () => {}).here).toBeUndefined();
  });
});

describe('a save’s maps', () => {
  it('are added to what is known on loading, never forgotten; a character taken up from the title begins anew', () => {
    const { g } = seen(false);
    g.fog.markPlace(6, 0, 4, 4);
    g.mapped['17.0'] = Uint8Array.from({ length: 64 }, (_, i) => (i === 9 ? SEEN : 0));
    const saved = serializeU4(g);
    g.fog.markPlace(6, 0, 7, 7); // walked since the save
    g.mapped['17.0'][10] = SEEN | FOUND;
    restoreU4(g, saved);
    expect([g.fog.placeSeen(6, 0)![4 * 32 + 4], g.fog.placeSeen(6, 0)![7 * 32 + 7]]).toEqual([1, 1]);
    expect([g.mapped['17.0'][9], g.mapped['17.0'][10]]).toEqual([SEEN, SEEN | FOUND]);
    restoreU4(g, saved, true);
    expect([g.fog.placeSeen(6, 0)![4 * 32 + 4], g.fog.placeSeen(6, 0)![7 * 32 + 7]]).toEqual([1, 0]);
    expect([g.mapped['17.0'][9], g.mapped['17.0'][10]]).toEqual([SEEN, 0]);
  });
});
