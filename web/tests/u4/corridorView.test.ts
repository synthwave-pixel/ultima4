import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useStore } from '../../src/game/keyStore.ts';
import { K } from '../../src/game/io.ts';
import { useSaves } from '../../src/game/saveCodec.ts';
import { drawStoneWall, slide, viewDice } from '../../src/u4/game/corridorView.ts';
import { drawDungeon } from '../../src/u4/game/dungeonView.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { ultima4Saves } from '../../src/u4/game/saves.ts';
import { CORRIDOR_FILES, lackingIndex } from '../../src/u4/ui/corridorArt.ts';
import { DECEIT, inDungeon } from './dungeonHelpers.ts';
import { memoryStore } from './magicHelpers.ts';
import { testCorridor } from './remasteredHelpers.ts';

/**
 * The corridor (u4/game/corridorView.ts): Ultima V's first-person view in Ultima IV's cells, in Remastered - each
 * piece as Ultima V's drawDungeon places it, from the rebuilt files and DATA.OVL's tables.
 */

beforeEach(() => {
  memoryStore();
  useSaves(ultima4Saves);
});
afterEach(() => useStore());

const r = testCorridor();
const c = r.corridor!;
const names = new Map<Uint8Array, string>([
  ...CORRIDOR_FILES.map((f): [Uint8Array, string] => [c.files[f], f]),
  ...[...c.lacking].map(([t, res]): [Uint8Array, string] => [res, `LACK:${t.toString(16)}`]),
]);

type Look = 'remastered' | 'pc-ega' | 'retro' | 'no-corridor';

/**
 * A party at (3,3) of level 1 of dungeon `loc` - all wall but what `open` says ([x, y, value]) - facing `facing` (W 0,
 * N 1, E 2, S 3), lit or not; the view drawn in `look`, and what was drawn kept: each picture as "FILE i x,y flags
 * style", each line with its pen, each dot, and the effects.
 */
function view(
  open: [number, number, number][],
  o: { facing?: number; light?: number; loc?: number; look?: Look; frame?: number; roll?: number } = {},
) {
  // Deceit's file, the party's dungeon as `loc` says (the Abyss is not entered from its square): the view reads no more.
  const it = inDungeon(DECEIT);
  it.g.s.location = o.loc ?? DECEIT;
  const look = o.look ?? 'remastered';
  Object.assign(it.g.options, { tileSet: look === 'retro' ? 'original' : 'standard', tiles: look === 'pc-ega' ? 'pc-ega' : 'modern-pc' });
  it.g.remastered = look === 'no-corridor' ? { ...r, corridor: null } : r;
  const s = it.g.s;
  [s.x, s.y, s.z, s.facing, s.flying] = [3, 3, 0, o.facing ?? 1, o.light ?? 50];
  const level = it.g.dungeon!.levels[0];
  level.fill(0xf0);
  level[3 * 8 + 3] = 0;
  for (const [x, y, v] of open) level[y * 8 + x] = v;
  const images: string[] = [];
  const lines: [number, number, number, number, number][] = [];
  const dots: [number, number, number][] = [];
  const fx: string[] = [];
  const d = it.p.draw;
  d.line = (x1, y1, x2, y2) => void lines.push([x1, y1, x2, y2, d.pen]);
  d.plot = (x, y) => void dots.push([x, y, d.pen]);
  it.p.fx.image = (res, i, x, y, flags = 0, style) => void images.push(`${names.get(res) ?? '?'} ${i} ${x},${y} ${flags} ${style}`);
  it.p.fx.dungeonTint = (n) => void fx.push(`tint ${n}`);
  it.p.fx.emit = (on) => void fx.push(`emit ${on}`);
  it.p.fx.darkenUnlit = (...box) => void fx.push(`dark ${box.join(',')}`);
  // The glint's dice are the view's own (corridorView.ts viewDice), the line view's the game's (`roll`).
  const own = viewDice.roll;
  viewDice.roll = () => o.roll ?? 1;
  try {
    drawDungeon(it.g, o.frame ?? 0, () => o.roll ?? 1);
  } finally {
    viewDice.roll = own;
  }
  return { ...it, images, lines, dots, fx };
}

/** A corridor north of the party: (3,2) and (3,1) open, (3,0) wall. */
const NORTH2: [number, number, number][] = [
  [3, 2, 0],
  [3, 1, 0],
];

describe('the corridor in Remastered (Ultima V’s drawDungeon in Ultima IV’s cells)', () => {
  it('draws the Codex’s chamber plain stone: a dead end’s walls, untinted (the owner’s, 2026-12-13)', () => {
    const it = inDungeon(DECEIT);
    const images: string[] = [];
    const fx: string[] = [];
    it.g.remastered = r;
    it.p.fx.image = (res, i, x, y, flags = 0, style) => void images.push(`${names.get(res) ?? '?'} ${i} ${x},${y} ${flags} ${style}`);
    it.p.fx.dungeonTint = (n) => void fx.push(`tint ${n}`);
    it.p.fx.darkenUnlit = () => void fx.push('dark');
    it.g.s.flying = 0; // lit, whatever the party's light
    drawStoneWall(it.g, c);
    expect(fx).toEqual(['tint 0']);
    // A dead end's stone, as the view draws one (walls at both sides and ahead), and nothing else.
    expect(images).toEqual(['DNG3 0 16,14 0 dungeon', 'DNG3 0 152,14 2 dungeon', 'DNG3 9 40,14 0 dungeon', 'DNG3 9 96,14 2 dungeon']);
    expect([...images].sort()).toEqual([...view([]).images].sort());
  });

  it('draws the chamber’s door, once passage is granted, as the view draws a door ahead in stone (the owner’s, 2026-12-13)', () => {
    const it = inDungeon(DECEIT);
    const images: string[] = [];
    it.g.remastered = r;
    it.p.fx.image = (res, i, x, y, flags = 0, style) => void images.push(`${names.get(res) ?? '?'} ${i} ${x},${y} ${flags} ${style}`);
    drawStoneWall(it.g, c, true);
    expect(images).toEqual(['DNG3 0 16,14 0 dungeon', 'DNG3 0 152,14 2 dungeon', 'DNG3 13 40,14 0 dungeon', 'DNG3 13 96,14 2 dungeon']);
    expect([...images].sort()).toEqual([...view([[3, 2, 0xc0]]).images].sort());
  });

  it('draws a corridor’s sides at each depth and the wall ahead, in its dungeon’s set and light', () => {
    const v = view(NORTH2);
    expect(v.fx).toEqual(['tint 1']);
    expect([...v.images].sort()).toEqual(
      [
        'DNG3 0 16,14 0 dungeon',
        'DNG3 0 152,14 2 dungeon',
        'DNG3 1 40,14 0 dungeon',
        'DNG3 1 120,14 2 dungeon',
        'DNG3 2 72,14 0 dungeon',
        'DNG3 2 104,14 2 dungeon',
        'DNG3 11 88,14 0 dungeon',
        'DNG3 11 96,14 2 dungeon',
      ].sort(),
    );
    expect(v.lines).toEqual([]);
  });
  it('draws a door ahead, a door beside, an opening beside', () => {
    const door = view([[3, 2, 0xc0]]);
    expect(door.images).toContain('DNG3 13 40,14 0 dungeon');
    expect(door.images).toContain('DNG3 13 96,14 2 dungeon');
    expect(door.images.filter((s) => / (40|120),14 /.test(s) && !s.startsWith('DNG3 13'))).toEqual([]); // no sides at 1
    const room = view([[3, 2, 0xd3]]);
    expect(room.images).toContain('DNG3 13 40,14 0 dungeon');
    expect(view([[2, 3, 0xc0]]).images).toContain('DNG3 4 16,14 0 dungeon');
    expect(view([[4, 3, 0xd0]]).images).toContain('DNG3 4 152,14 2 dungeon');
    expect(view([[2, 3, 0]]).images).toContain('DNG3 16 16,14 0 dungeon');
    expect(view([[2, 3, 0xa1]]).images).toContain('DNG3 16 16,14 0 dungeon'); // a field beside: the passage's far face
    expect(view([[2, 3, 0xe0]]).images).toContain('DNG3 0 16,14 0 dungeon'); // a secret door: the wall
  });
  it('draws the ladders, the chest, the holes and the fountain from ITEMS at their depth', () => {
    const at1 = (v: number): string[] => view([[3, 2, v], ...NORTH2.slice(1)]).images.filter((s) => s.startsWith('ITEMS'));
    expect(at1(0x10)).toEqual(['ITEMS 1 72,39 1 thing', 'ITEMS 1 96,39 3 thing']);
    expect(at1(0x20)).toEqual(['ITEMS 1 72,96 0 thing', 'ITEMS 1 96,96 2 thing']);
    expect(at1(0x30)).toEqual(['ITEMS 1 72,39 1 thing', 'ITEMS 1 96,39 3 thing', 'ITEMS 1 72,96 0 thing', 'ITEMS 1 96,96 2 thing']);
    expect(at1(0x40)).toEqual(['ITEMS 13 72,120 0 thing', 'ITEMS 13 96,120 2 thing']);
    expect(at1(0x50)).toEqual(['ITEMS 9 72,39 1 thing', 'ITEMS 9 96,39 3 thing']);
    expect(at1(0x60)).toEqual(['ITEMS 9 72,120 0 thing', 'ITEMS 9 96,120 2 thing']);
    expect(at1(0x91)).toEqual(['ITEMS 5 72,96 0 thing', 'ITEMS 5 96,96 2 thing']);
    // The fountain's sparkle, in blue dots (Ultima V's fountain).
    const f = view([[3, 2, 0x90]]);
    expect(f.dots.length).toBeGreaterThan(0);
    expect(new Set(f.dots.map((p) => p[2]))).toEqual(new Set([1]));
    // Its frame steps on with each view: two views' dots differ (Ultima V's D_2f26).
    expect(view([[3, 2, 0x90]]).dots).not.toEqual(view([[3, 2, 0x90]]).dots);
    // In the party's own cell, in light blue (Ultima V's depth 0).
    const near = view([[3, 3, 0x90]]);
    expect(near.dots.length).toBeGreaterThan(0);
    expect(new Set(near.dots.map((p) => p[2]))).toEqual(new Set([9]));
  });
  it('rolls the glint on the view’s own dice: the game’s rolled no more than the line view rolls them', () => {
    // A chest, then a trap: the line view stops at the chest; the corridor draws past it.
    const counted = (look: Look): number => {
      const it = inDungeon(DECEIT);
      Object.assign(it.g.options, { tileSet: 'standard', tiles: look === 'pc-ega' ? 'pc-ega' : 'modern-pc' });
      it.g.remastered = r;
      const s = it.g.s;
      [s.x, s.y, s.z, s.facing, s.flying] = [3, 3, 0, 1, 50];
      const level = it.g.dungeon!.levels[0];
      level.fill(0xf0);
      [level[27], level[19], level[11], level[3]] = [0, 0x40, 0x88, 0];
      let n = 0;
      const random = it.g.random.bind(it.g);
      it.g.random = (lo, hi) => (n++, random(lo, hi));
      drawDungeon(it.g, 0, (m) => it.g.random(0, 255) & m);
      return n;
    };
    expect(counted('remastered')).toBe(counted('pc-ega'));
  });
  it('draws a trap’s glint one draw in 64: a pit’s hole below, falling rocks’ above, the winds none', () => {
    const items = (v: number, roll: number): string[] => view([[3, 2, v]], { roll }).images.filter((s) => s.startsWith('ITEMS'));
    expect(items(0x88, 0)).toEqual(['ITEMS 9 72,120 0 thing', 'ITEMS 9 96,120 2 thing']);
    expect(items(0x81, 0)).toEqual(['ITEMS 9 72,39 1 thing', 'ITEMS 9 96,39 3 thing']);
    expect(items(0x80, 0)).toEqual([]);
    expect(items(0x88, 1)).toEqual([]);
  });
  it('draws Ultima V’s creatures by their halves and the frame, the rest from the lacking pieces', () => {
    const rat = (frame: number): string[] => view([[3, 2, 0x01]], { frame }).images.filter((s) => s.startsWith('MON'));
    expect(rat(0)).toEqual(['MON0 0 72,86 0 creature', 'MON0 0 96,86 2 creature']);
    expect(rat(3)).toEqual(['MON0 3 72,86 0 creature', 'MON0 3 96,86 2 creature']);
    expect(rat(2)).toEqual(['MON0 3 72,86 0 creature', 'MON0 0 96,86 2 creature']);
    // The gazer (mark 11) MON6, the reaper (9) MON7, the gremlin (7) MON5.
    const mon = (mark: number): string =>
      view([[3, 2, mark]])
        .images.find((s) => s.startsWith('MON'))!
        .split(' ')[0];
    expect([mon(11), mon(9), mon(7), mon(2)]).toEqual(['MON6', 'MON7', 'MON5', 'MON1']);
    // An orc (mark 13) at depth 1, its frame 1: from the lacking pieces, where Ultima V's creature stands.
    expect(view([[3, 2, 0x0d]], { frame: 1 }).images.filter((s) => s.startsWith('LACK'))).toEqual([
      `LACK:c0 ${lackingIndex(0xc1, 1)} 72,86 0 creature`,
    ]);
    // At depth 2 and 3.
    expect(
      view([
        [3, 2, 0],
        [3, 1, 0x0f],
      ]).images.filter((s) => s.startsWith('LACK')),
    ).toEqual([`LACK:c8 ${lackingIndex(0xc8, 2)} 80,96 0 creature`]);
    expect(
      view([
        [3, 2, 0],
        [3, 1, 0],
        [3, 0, 0x06],
      ]).images.filter((s) => s.startsWith('LACK')),
    ).toEqual([`LACK:a4 ${lackingIndex(0xa4, 3)} 88,98 0 creature`]);
  });
  it('draws the orb and the altar from the lacking pieces, the party’s own cell too', () => {
    const lack = (open: [number, number, number][]): string[] => view(open).images.filter((s) => s.startsWith('LACK'));
    expect(lack([[3, 3, 0x70]])).toEqual([`LACK:4e 0 80,128 0 creature`]);
    expect(
      lack([
        [3, 2, 0],
        [3, 1, 0xb0],
      ]),
    ).toEqual([`LACK:4a 2 88,104 0 creature`]);
  });
  it('draws each cell’s contents far to near, the thing under a creature first', () => {
    const v = view([
      [3, 2, 0x41],
      [3, 1, 0x02],
    ]);
    expect(v.images.filter((s) => !s.startsWith('DNG'))).toEqual([
      'MON1 1 80,96 0 creature',
      'MON1 1 96,96 2 creature',
      'ITEMS 13 72,120 0 thing',
      'ITEMS 13 96,120 2 thing',
      'MON0 0 72,86 0 creature',
      'MON0 0 96,86 2 creature',
    ]);
  });
  it('ends the view at a field, its crackle its own light in its colour', () => {
    const v = view([
      [3, 2, 0],
      [3, 1, 0xa1],
    ]);
    expect(v.fx).toEqual(['tint 1', 'emit true', 'emit false']);
    expect(v.lines.length).toBe(50);
    for (const [x1, y1, x2, y2, pen] of v.lines) {
      expect(pen).toBe(9); // energy: blue + 8
      expect(y1).toBe(y2);
      expect(Math.min(x1, x2)).toBeGreaterThanOrEqual(80);
      expect(Math.max(x1, x2)).toBeLessThanOrEqual(111);
      expect(y1).toBeGreaterThanOrEqual(80);
      expect(y1).toBeLessThanOrEqual(111);
    }
    // The field's own cell's sides, the stone the view ends at past it (the face at 3), nothing else past it.
    expect(v.images.filter((s) => / (72|104),14 /.test(s))).toEqual(['DNG3 2 72,14 0 dungeon', 'DNG3 2 104,14 2 dungeon']);
    expect(v.images.filter((s) => s.startsWith('DNG3 11'))).toEqual(['DNG3 11 88,14 0 dungeon', 'DNG3 11 96,14 2 dungeon']);
    expect(v.images.filter((s) => / (88|96),14 /.test(s) && !s.startsWith('DNG3 11'))).toEqual([]);
    // Poison green, fire red, sleep magenta.
    const pen = (k: number): number => view([[3, 2, 0xa0 + k]]).lines[0][4];
    expect([pen(0), pen(2), pen(3)]).toEqual([10, 12, 13]);
  });
  it('goes on through a door underfoot, but not a secret door’s or a room’s doorway', () => {
    const door = view([[3, 3, 0xc0], ...NORTH2]);
    expect(door.images.slice(0, 2)).toEqual(['DNG3 12 16,14 0 dungeon', 'DNG3 12 96,14 2 dungeon']);
    expect(door.images.filter((s) => / (16|152),14 /.test(s) && !s.startsWith('DNG3 12'))).toEqual([]); // no sides at 0
    expect(door.images).toContain('DNG3 11 88,14 0 dungeon');
    expect(view([[3, 3, 0xe0], ...NORTH2]).images).toEqual(['DNG3 12 16,14 0 dungeon', 'DNG3 12 96,14 2 dungeon']);
    expect(view([[3, 3, 0xd1], ...NORTH2]).images).toEqual(['DNG3 12 16,14 0 dungeon', 'DNG3 12 96,14 2 dungeon']);
  });
  it('draws the dark as lit, then puts out all but what gives its own light', () => {
    const v = view(
      [
        [3, 2, 0],
        [3, 1, 0xa1],
      ],
      { light: 0 },
    );
    expect(v.lines.length).toBe(50);
    expect(v.fx).toEqual(['tint 1', 'emit true', 'emit false', `dark ${[0x10, 0xe, 0xaf, 0xb2].join(',')}`]);
  });
  it('gives each dungeon its Ultima V namesake’s wall set and light, the Abyss Doom’s', () => {
    const sets = [0x11, 0x12, 0x13, 0x14, 0x15, 0x16, 0x17, 0x18].map((loc) => {
      const v = view(NORTH2, { loc });
      return `${v.images[0].split(' ')[0]} ${v.fx[0]}`;
    });
    expect(sets).toEqual([
      'DNG3 tint 1',
      'DNG1 tint 2',
      'DNG1 tint 3',
      'DNG3 tint 4',
      'DNG3 tint 5',
      'DNG2 tint 6',
      'DNG2 tint 7',
      'DNG1 tint 8',
    ]);
  });
  it('keeps the PC line view in PC EGA, in Retro, and where the corridor could not be made', () => {
    for (const look of ['pc-ega', 'retro', 'no-corridor'] as const) {
      const v = view(NORTH2, { look });
      expect(v.images, look).toEqual([]);
      expect(v.lines.length, look).toBeGreaterThan(0);
    }
    // The look changed below ground and back: the corridor again.
    expect(view(NORTH2).images.length).toBe(8);
  });
});

describe('the slide (Ultima V’s fall), where the party falls into a pit', () => {
  /** A party in Deceit, its corridor in `look`, each viewSlide kept. */
  function party(look: 'remastered' | 'pc-ega' = 'remastered') {
    const it = inDungeon(DECEIT);
    Object.assign(it.g.options, { tileSet: 'standard', tiles: look === 'pc-ega' ? 'pc-ega' : 'modern-pc', input: 'controller' });
    it.g.remastered = r;
    const s = it.g.s;
    [s.x, s.y, s.z, s.facing, s.flying] = [3, 3, 0, 1, 99];
    it.g.dungeon!.levels[0].fill(0);
    const slides: (number | null)[][] = [];
    it.p.fx.viewSlide = (x1, y1, x2, y2, k) => void slides.push([x1, y1, x2, y2, k]);
    return { ...it, slides };
  }
  it('slides the view up out of its square, faster as it goes, then lets it go', async () => {
    const it = party();
    await slide(it.g);
    const ks = it.slides.map((c) => c[4]);
    expect(it.slides[0].slice(0, 4)).toEqual([8, 8, 0xb7, 0xb7]);
    expect(ks.at(-1)).toBeNull();
    expect(ks.at(-2)).toBe(1);
    expect(ks.length).toBeGreaterThanOrEqual(31);
    const steps = ks.slice(0, -1) as number[];
    expect(steps.every((k, i) => i === 0 || k >= steps[i - 1])).toBe(true);
    expect(steps[Math.floor(steps.length / 2)]).toBeLessThan(0.5); // faster as it goes: t * t
    // None in PC EGA.
    const ega = party('pc-ega');
    await slide(ega.g);
    expect(ega.slides).toEqual([]);
  });
  it('slides the small view beside the whole level’s map', async () => {
    const it = party();
    it.g.options.dungeonView = 'full';
    new U4Play(it.g); // the dungeon map's source (levelMap.ts), as play gives it
    await slide(it.g);
    const box = it.slides[0].slice(0, 4) as number[];
    expect(box).not.toEqual([8, 8, 0xb7, 0xb7]);
    expect(box[2] - box[0]).toBeLessThan(0xb0);
  });
  it('is shown when a pit is sprung in the corridor - not falling rocks, not in PC EGA', async () => {
    const played = async (trap: number, look: 'remastered' | 'pc-ega' = 'remastered') => {
      const it = party(look);
      it.g.dungeon!.levels[0][2 * 8 + 3] = trap;
      it.p.keys.push(K.Up);
      await expect(new U4Play(it.g).run()).rejects.toThrow(/ran out of keys/);
      return it;
    };
    const pit = await played(0x88);
    expect(pit.p.log).toContain(pit.g.data.exe.dungeon.lines.pit);
    expect(pit.slides.length).toBeGreaterThan(0);
    expect(pit.slides.at(-1)![4]).toBeNull();
    expect((await played(0x81)).slides).toEqual([]);
    expect((await played(0x88, 'pc-ega')).slides).toEqual([]);
  });
  it('is shown on the step onto the pit alone, not at each turn stood on it - whose "Pit!" and harm are 1985’s', async () => {
    const it = party();
    it.g.dungeon!.levels[0][2 * 8 + 3] = 0x88;
    it.p.keys.push(K.Up, K.Space, K.Space);
    await expect(new U4Play(it.g).run()).rejects.toThrow(/ran out of keys/);
    expect(it.p.log.split(it.g.data.exe.dungeon.lines.pit).length - 1).toBe(3);
    expect(it.slides.filter((c) => c[4] === null).length).toBe(1);
  });
});
