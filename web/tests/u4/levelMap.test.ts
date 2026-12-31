import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { testArt, testCorridor } from './remasteredHelpers.ts';
import { AVATAR_FRAMES } from '../../src/u4/game/viewArt.ts';
import { K } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { loadOptions } from '../../src/game/settings.ts';
import type { Battle } from '../../src/u4/game/battle.ts';
import { memberTile } from '../../src/u4/game/battle.ts';
import { drawDungeonMap, dungeonMapSource, FIELD_COLOURS } from '../../src/game/dungeonMap.ts';
import { Colour, DUNGEON_TINTS, OWN_ROCK_LIGHT } from '../../src/ui/colours.ts';
import { Pad } from '../../src/game/io.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { steps } from './helpers.ts';
import { advance, cellEffect, stepFrom } from '../../src/u4/game/dungeon.ts';
import { encodeMapped, FOUND, levelRecord, markCells, SEEN, validMapped } from '../../src/u4/game/levelMap.ts';
import { dungeonVision } from '../../src/u4/game/peer.ts';
import { parseU4, restoreU4, serializeU4 } from '../../src/u4/game/saves.ts';
import { forgetCharacter } from '../../src/u4/game/title.ts';
import { DECEIT, inDungeon } from './dungeonHelpers.ts';
import { atDungeon } from './dungeonHelpers.ts';
import { memoryStore } from './magicHelpers.ts';
import { FakePlatform } from '../helpers.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import type { ViewDrawn } from '../../src/game/io.ts';
import { EGA_RGBA, Framebuffer, HI, HI_HEIGHT, HI_WIDTH, TILE_X, TILE_Y } from '../../src/ui/framebuffer.ts';
import { ViewGlide } from '../../src/ui/viewGlide.ts';

beforeEach(memoryStore);
afterEach(() => useStore());

/** A party at (3,3) of Deceit's level 1, made all wall but bare corridor along row 3, facing east, lit. */
function below() {
  const it = inDungeon(DECEIT);
  const s = it.g.s;
  [s.x, s.y, s.z, s.facing, s.flying] = [3, 3, 0, 2, 50];
  const level = it.g.dungeon!.levels[0];
  level.fill(0xf0);
  for (let x = 0; x < 8; x++) level[3 * 8 + x] = 0;
  return it;
}

const say = (): void => {};

describe('the record of what the party has seen below (decision 7)', () => {
  it('keeps each dungeon and level apart', () => {
    const { g } = below();
    markCells(g, [[0, 4, 3]], SEEN);
    markCells(g, [[1, 2, 2]], SEEN | FOUND);
    expect(levelRecord(g)[3 * 8 + 4]).toBe(SEEN);
    expect(levelRecord(g, 1)[2 * 8 + 2]).toBe(SEEN | FOUND);
    expect(levelRecord(g, 1)[3 * 8 + 4]).toBe(0);
    expect(Object.keys(g.mapped).sort()).toEqual(['17.0', '17.1']);
  });

  it('marks a trap found once it is sprung (C_9209), and a secret door once walked into', () => {
    const { g } = below();
    const level = g.dungeon!.levels[0];
    for (const trap of [0x80, 0x81, 0x88]) {
      level[3 * 8 + 3] = trap;
      levelRecord(g)[3 * 8 + 3] = 0;
      g.s.flying = 50;
      cellEffect(g, say);
      expect(levelRecord(g)[3 * 8 + 3], `trap ${trap}`).toBe(SEEN | FOUND);
    }
    level[3 * 8 + 3] = 0;
    level[3 * 8 + 4] = 0xe0; // a secret door east
    expect(advance(g, say)).toBe(true);
    expect(levelRecord(g)[3 * 8 + 4]).toBe(SEEN | FOUND);
    // A bare cell walked into: not found.
    expect(advance(g, say)).toBe(true);
    expect(levelRecord(g)[3 * 8 + 5] & FOUND).toBe(0);
  });

  it('keeps of Peer’s flood the rock alone in Story and Modern, as Ultima V’s gem (the owner’s, 2026-12-10)', async () => {
    for (const rules of ['story', 'modern'] as const) {
      const { g, p } = below();
      g.options.rules = rules;
      g.dungeon!.levels[0][3 * 8 + 6] = 0x80; // a trap down the corridor
      g.dungeon!.levels[0][2 * 8 + 5] = 0xe0; // a secret door beside it
      p.keys.push(0x20);
      await dungeonVision(g, { draw: () => {} });
      const rec = levelRecord(g);
      for (let x = 0; x < 8; x++) expect(rec[3 * 8 + x], `corridor ${x}`).toBe(0);
      expect(rec[2 * 8 + 3]).toBe(SEEN); // a wall beside it, the gem reached
      expect(rec[2 * 8 + 5]).toBe(0); // the secret door: a gap, for a careful player to wonder at
      expect(rec[0]).toBe(0); // a wall the flood never reached
    }
  });

  it('keeps nothing of Peer’s flood in Classic, as Ultima V’s', async () => {
    const { g, p } = below();
    g.options.rules = 'classic';
    p.keys.push(0x20);
    await dungeonVision(g, { draw: () => {} });
    expect(levelRecord(g).every((v) => v === 0)).toBe(true);
  });

  it('is saved beside PARTY.SAV and taken up again; an older save has none, a damaged one is dropped', () => {
    const { g } = below();
    markCells(g, [[0, 4, 3]], SEEN);
    markCells(g, [[2, 7, 7]], SEEN | FOUND);
    const d = parseU4(JSON.stringify(serializeU4(g)));
    expect(d.mapped?.['17.0']).toHaveLength(64);
    g.mapped = {};
    restoreU4(g, d);
    expect(levelRecord(g)[3 * 8 + 4]).toBe(SEEN);
    expect(levelRecord(g, 2)[7 * 8 + 7]).toBe(SEEN | FOUND);
    // An older save: no record - taken up from the title (`fresh`), none at all (in play, what is known stays).
    const { mapped: _, ...older } = d;
    restoreU4(g, older, true);
    expect(g.mapped).toEqual({});
    // Damaged entries dropped, sound ones kept.
    const good = encodeMapped({ '17.0': levelRecord(g) });
    expect(Object.keys(validMapped({ ...good, '17.9': good['17.0'], 'x.1': good['17.0'], '18.1': '12', '19.2': 'z'.repeat(64) }))).toEqual([
      '17.0',
    ]);
    expect(validMapped('nonsense')).toEqual({});
    expect(validMapped(null)).toEqual({});
  });

  it('is forgotten by a new character', () => {
    const { g } = below();
    markCells(g, [[0, 4, 3]], SEEN);
    forgetCharacter(g);
    expect(g.mapped).toEqual({});
  });
});

/** A party below (below()) with the play screen made (its map's source set), and what is filled on the screen. */
function onScreen(tileSet: 'original' | 'standard' = 'original') {
  const it = below();
  it.g.options.tileSet = tileSet; // the Retro interface's maps, unless the Enhanced screen's are asked
  const play = new U4Play(it.g);
  const fills: [number, number, number, number, number][] = [];
  it.p.draw.fill = (x1, y1, x2, y2) => void fills.push([x1, y1, x2, y2, it.p.draw.pen]);
  return { ...it, play, fills };
}

/** Whether a fill of `pen` lies inside the whole-view map's cell (x, y) (8 cells of 20, from 16 in the view 8-0xB7). */
const inCell = (fills: number[][], x: number, y: number, pen?: number): boolean =>
  fills.some(
    ([x1, y1, x2, y2, c]) =>
      (pen === undefined || c === pen) && x1 >= 16 + x * 20 && x2 < 36 + x * 20 && y1 >= 16 + y * 20 && y2 < 36 + y * 20,
  );

describe('the dungeon map below (decision 7: Ultima V’s map, every mode)', () => {
  it('is drawn over the line view: the whole view, its cells seen, none unseen', () => {
    const { g, fills } = onScreen();
    g.options.dungeonMap = 'full';
    markCells(g, [[0, 4, 3], [0, 5, 3]], SEEN); // prettier-ignore
    drawDungeonMap(g);
    expect(fills).toContainEqual([8, 8, 0xb7, 0xb7, 0]);
    for (const x of [4, 5]) expect(inCell(fills, x, 3, 7), `cell ${x}`).toBe(true);
    expect(inCell(fills, 6, 3)).toBe(false); // never seen
    expect(inCell(fills, 3, 3, 15)).toBe(true); // the party, white, on its cell
  });

  it('is in the view’s corner with the map in the corner, and not drawn at all with it off', () => {
    const { g, fills } = onScreen();
    markCells(g, [[0, 3, 3]], SEEN);
    g.options.dungeonMap = 'small';
    drawDungeonMap(g);
    expect(fills[0]).toEqual([0xb7 - 67 - 2, 9, 0xb7 - 67 + 65, 76, 0]);
    fills.length = 0;
    g.options.dungeonMap = 'off';
    drawDungeonMap(g);
    expect(fills).toEqual([]);
  });

  it('shows each cell by its kind; a trap as the passage till found, a secret door as the wall till found', () => {
    const { g } = onScreen();
    const level = g.dungeon!.levels[0];
    const at = (x: number, v: number) => (level[3 * 8 + x] = v);
    const lv = dungeonMapSource(g)!.level()!;
    const kinds = (): string[] => [0, 1, 2, 3, 4, 5, 6, 7].map((x) => lv.kind(x, 3));
    at(0, 0x90);
    at(1, 0xa2);
    at(2, 0xb0);
    at(3, 0xc0);
    at(4, 0x70);
    at(5, 0x88);
    at(6, 0xd3);
    at(7, 0xe0);
    expect(kinds()).toEqual(['fountain', 'field', 'altar', 'door', 'orb', 'floor', 'roomDoor', 'rock']);
    markCells(g, [[0, 5, 3], [0, 7, 3]], FOUND); // prettier-ignore
    expect([lv.kind(5, 3), lv.kind(7, 3), lv.joins(7, 3)]).toEqual(['trap', 'door', true]);
    expect([lv.kind(3, 2), lv.joins(3, 2)]).toEqual(['rock', false]);
    // A field's colour by its kind: poison green, energy blue, fire red, sleep magenta (the map's 1, 3, 2, 0).
    expect([0xa0, 0xa1, 0xa2, 0xa3].map((v) => (at(1, v), lv.detail(1, 3)))).toEqual([1, 3, 2, 0]);
    // The ladders, the chest.
    at(0, 0x10);
    at(1, 0x20);
    at(2, 0x30);
    at(3, 0x40);
    expect(kinds().slice(0, 4)).toEqual(['up', 'down', 'updown', 'chest']);
    // The party's cell and facing, as the map's pointer reads them (north 0): facing east is 1.
    expect([lv.x, lv.y, lv.facing, lv.scene, lv.dark]).toEqual([3, 3, 1, '17.0', false]);
    // No level outside a dungeon: climbed out (z -1, before C_2747), or out with the dungeon's map still held.
    const source = dungeonMapSource(g)!;
    g.s.z = -1;
    expect(source.level()).toBeNull();
    g.s.z = 0;
    g.s.location = 0;
    expect(source.level()).toBeNull();
    g.s.location = 0x11;
    g.s.flying = 0;
    expect(lv.dark).toBe(true);
  });

  it('is drawn by the play screen over the line view, but not under a menu’s box (the line view’s own rule)', () => {
    const { g, play, fills } = onScreen();
    g.options.dungeonMap = 'full';
    markCells(g, [[0, 5, 3]], SEEN);
    g.covers.set('menu', [0, 0, 10, 10]);
    (play as unknown as { refresh(): void }).refresh();
    expect(fills).toEqual([]);
    g.covers.clear();
    (play as unknown as { refresh(): void }).refresh();
    // The map's own cell, light grey inside its square (the line view draws no fills but its clear).
    expect(inCell(fills, 5, 3, 7)).toBe(true);
  });

  it('is switched by A’s Map line, Corner to Whole view to Off, no turn passing - by the pad alone', async () => {
    const { g, p, play } = onScreen();
    const moves = g.s.moves;
    [g.s.torches, g.s.gems] = [1, 1]; // no line greyed (steps counts Downs over every line)
    g.options.dungeonMap = 'small';
    steps(g, p, [Pad.A, 'Map: Corner', Pad.A, 'Map: Whole view', Pad.A, 'Map: Off']);
    await expect(play.run()).rejects.toThrow(/ran out of keys/);
    expect(g.options.dungeonMap).toBe('small');
    expect(g.s.moves).toBe(moves);
  });
});

describe('the dungeon map in the Enhanced screen (the Standard look’s modes)', () => {
  /** The log's rows the small map leaves in sight (screen rows 20-23, the right-hand column), as one string. */
  const inSight = (p: FakePlatform): string =>
    p.rows
      .slice(20, 24)
      .map((r) => r.slice(24, 40).join(''))
      .join(' ');
  it('puts the log’s next line in sight under the small map: a save restored below, and a fresh entry', async () => {
    const pass = (p: FakePlatform): number => p.keys.push(K.Space);
    // Restored below ground: the log laid out afresh, its cursor at the top, under the map.
    const { g } = below();
    const d = parseU4(JSON.stringify(serializeU4(g)));
    const p = new FakePlatform();
    const again = new U4Game(g.data, p);
    restoreU4(again, d);
    Object.assign(again.options, { tileSet: 'standard', input: 'controller' });
    pass(p);
    await expect(new U4Play(again).run()).rejects.toThrow(/ran out of keys/);
    expect(again.mapOverLog).toBe(true);
    expect(inSight(p)).toContain(again.data.exe.dungeon.lines.pass);
    // Gone in from Britannia by A's Enter, the log as Britannia left it.
    const fresh = atDungeon(DECEIT);
    Object.assign(fresh.g.options, { tileSet: 'standard', input: 'controller' });
    steps(fresh.g, fresh.p, [Pad.A, 'Enter', K.Space]);
    await expect(new U4Play(fresh.g).run()).rejects.toThrow(/ran out of keys/);
    expect(fresh.g.inDungeon).toBe(true);
    expect(inSight(fresh.p)).toContain(fresh.g.data.exe.dungeon.lines.pass);
  });

  it('is the Standard look’s: the small map over the log’s rows 11-19, the leader’s figure, PC EGA’s tiles', () => {
    const { g, fills, play } = onScreen('standard');
    const src = dungeonMapSource(g)!;
    expect([src.standard(), src.compact(), src.slotRow, src.leader()]).toEqual([true, true, 11, memberTile(g, 0)]);
    const lv = src.level()!;
    expect(lv.look('field', 2)).toEqual({ tiles: [{ tile: 0x16 }, { tile: 0x46 }] });
    expect(lv.look('rock', 0)).toEqual({ tiles: [{ tile: 0x7f }] });
    expect(lv.look('updown', 0)).toEqual({ tiles: [{ tile: 0x1c }, { tile: 0x1b }] });
    expect(lv.look('pit', 0)).toEqual({ tiles: [{ tile: 0x16 }], box: 0 });
    markCells(g, [[0, 3, 3]], SEEN);
    g.options.dungeonView = 'mini';
    (play as unknown as { refresh(): void }).refresh();
    expect(g.mapOverLog).toBe(true);
    expect(fills).toContainEqual([0xc0, 88, 0x13f, 159, 0]);
  });

  it('draws its cells as Ultima V’s Remastered map does, in the art, the rock in the dungeon’s light (plan 8e)', () => {
    const { g } = onScreen('standard');
    Object.assign(g.options, { tileSet: 'standard', tiles: 'modern-pc' });
    g.remastered = testArt();
    const art = (t: number): number => testArt().tileOf[t];
    const src = dungeonMapSource(g)!;
    expect(src.leader()).toBe(AVATAR_FRAMES[0]); // the Avatar as Ultima V draws it
    const lv = src.level()!;
    const cobbles = { tile: art(0x3e) };
    expect(lv.look('rock', 0)).toEqual({ tiles: [{ tile: art(0x7f), tint: DUNGEON_TINTS[1] }] }); // Deceit's
    expect(lv.look('rubble', 0)).toEqual({ tiles: [{ tile: art(0x7f), tint: DUNGEON_TINTS[1] }] }); // none in Ultima IV: the rock
    expect(lv.look('floor', 0)).toEqual({ tiles: [cobbles] });
    expect(lv.look('chest', 0)).toEqual({ tiles: [cobbles, { tile: art(0x3c) }] });
    expect(lv.look('fountain', 0)).toEqual({ tiles: [cobbles, { tile: art(0x02) }] });
    expect(lv.look('orb', 0)).toEqual({ tiles: [cobbles, { tile: art(0x4e) }] });
    expect(lv.look('altar', 0)).toEqual({ tiles: [cobbles, { tile: art(0x4a) }] });
    // The ladders over the cobbles, not black round them (the owner's, 2026-12-11).
    expect(lv.look('up', 0)).toEqual({ tiles: [cobbles, { tile: art(0x1b), open: true }] });
    expect(lv.look('down', 0)).toEqual({ tiles: [cobbles, { tile: art(0x1c), open: true }] });
    expect(lv.look('updown', 0)).toEqual({ tiles: [cobbles, { tile: art(0x1c), open: true }, { tile: art(0x1b), open: true }] });
    expect(lv.look('door', 0)).toEqual({ tiles: [{ tile: art(0x3b) }] });
    expect(lv.look('roomDoor', 0)).toEqual({ tiles: [{ tile: art(0x3b) }] });
    expect(lv.look('field', 2)).toEqual({ tiles: [cobbles], box: FIELD_COLOURS[2] + 8 });
    expect(lv.look('pit', 0)).toEqual({ tiles: [cobbles], box: 0 });
    expect(lv.look('trap', 0)).toEqual({ tiles: [cobbles], box: Colour.red });
    g.s.location = 0x17; // Hythloth: its own rock's light
    expect(lv.look('rock', 0)).toEqual({ tiles: [{ tile: art(0x7f), tint: OWN_ROCK_LIGHT }] });
    g.s.location = 0x18; // the Abyss: Doom's
    expect(lv.look('rock', 0)).toEqual({ tiles: [{ tile: art(0x7f), tint: DUNGEON_TINTS[8] }] });
    // The creature the view sees, two cells ahead (its mark 3: 1985's 0x98), in the art's tile too.
    g.s.location = 0x11;
    g.dungeon!.levels[0][3 * 8 + 5] = 0x03;
    expect(lv.creatures()[0]).toMatchObject({ x: 5, y: 3, tile: art(0x98) });
  });

  it('shows every creature the corridor draws, each walking as its slot (plan 8e)', () => {
    const { g } = onScreen('standard');
    Object.assign(g.options, { tileSet: 'standard', tiles: 'modern-pc' });
    g.remastered = testCorridor();
    const art = (t: number): number => testArt().tileOf[t];
    const s = g.s;
    const level = g.dungeon!.levels[s.z];
    // Two ahead of the party, and one behind a chest beyond it: both in the corridor; the second walks as slot 4.
    const [a, b, c] = [1, 2, 3].map((n) => stepFrom(s.x, s.y, s.facing, n));
    for (const [x, y] of [a, b, c]) level[y * 8 + x] = 0;
    level[b[1] * 8 + b[0]] = 0x41;
    level[c[1] * 8 + c[0]] = 0x02;
    const n = g.monsters;
    [n.tile[4], n.x[4], n.y[4], n.movement[4]] = [0x94, c[0], c[1], s.z];
    const lv = dungeonMapSource(g)!.level()!;
    expect(lv.creatures()).toEqual([
      { x: b[0], y: b[1], tile: art(0x90), mover: 'c0' },
      { x: c[0], y: c[1], tile: art(0x94), mover: 'a4' },
    ]);
  });

  it('shows Peer’s level in Enhanced in the map’s tiles, the whole flood, the map kept as it was (the owner’s, 2026-12-10)', async () => {
    const { g, p, fills } = onScreen('standard');
    g.options.dungeonView = 'mini';
    const glyphs: number[] = [];
    const print = g.printChar.bind(g);
    g.printChar = (c: number) => (glyphs.push(c), print(c));
    p.keys.push(0x20);
    await dungeonVision(g, { draw: () => {} });
    expect(fills).toContainEqual([8, 8, 8 + 0xb0 - 1, 8 + 0xb0 - 1, 0]); // the whole-level map in the view's place
    expect(fills.filter(([, , , , c]) => c === Colour.lightGray).length).toBeGreaterThan(8); // the corridor, all of it
    expect(glyphs).toEqual([]); // not 1985's symbols
    expect(g.options.dungeonView).toBe('mini');
    expect(dungeonMapSource(g)!.level()!.known()).toBe(levelRecord(g));
  });

  it('shows the view as it stands small beside Peer’s level, not what the page off the screen last held (a player’s report, 2026-12-31)', async () => {
    for (const view of ['mini', 'full'] as const) {
      const { g, p } = onScreen('standard');
      g.options.dungeonView = view;
      markCells(g, [[0, 3, 3]], SEEN);
      // What each page holds of the view's square, and what the small window is given: a shake outdoors kept the grass
      // on page 1 (sounding.ts shakeView), then the party came below.
      const pages = ['', 'grass'];
      const small: string[] = [];
      const fill = p.draw.fill.bind(p.draw);
      p.draw.fill = (x1, y1, x2, y2) => {
        if (x1 === 8 && y1 === 8 && x2 >= 0xb7 && y2 >= 0xb7) pages[0] = 'map';
        fill(x1, y1, x2, y2);
      };
      p.fx.transfer = (from, to) => void (pages[to] = pages[from]);
      p.fx.transferScaled = (from, to) => void (to === 0 && small.push(pages[from]));
      pages[0] = 'corridor';
      // With the whole level's map already up, the play screen has copied the view and drawn the map over it.
      if (view === 'full') {
        p.fx.transfer(0, 1, 8, 8, 0xb7, 0xb7);
        drawDungeonMap(g);
        expect(pages).toEqual(['map', 'corridor']);
      }
      small.length = 0;
      p.keys.push(0x20);
      await dungeonVision(g, { draw: () => {} });
      expect(small, view).toEqual(['corridor']);
      expect(g.options.dungeonView).toBe(view);
    }
  });

  it('shows Peer’s level in Enhanced as far as 1985’s gem saw, ten squares back and eleven on, the map walked by still five (the owner’s, 2026-12-31)', async () => {
    const it = inDungeon(DECEIT);
    const { g, p } = it;
    Object.assign(g.options, { tileSet: 'standard', tiles: 'pc-ega', dungeonView: 'mini' });
    [g.s.x, g.s.y, g.s.z, g.s.facing, g.s.flying] = [3, 1, 0, 3, 50];
    const play = new U4Play(g);
    const icons: string[] = [];
    p.draw.icon = (tile, x, y, size) => (icons.push(`${tile.toString(16)} at ${x},${y} of ${size}`), true);
    const glides: unknown[] = [];
    p.draw.viewDrawn = (v) => void glides.push(v);
    p.keys.push(0x20);
    await dungeonVision(g, { draw: () => {} });
    // Level 1's way down lies six squares west and four north by its passages: past the five the walked map shows.
    expect(icons).toContain('1c at 40,56 of 8');
    // The up ladder two west, and the party in the middle: 22 squares of eight pixels, the party's the eleventh.
    expect(icons).toContain('1b at 72,88 of 8');
    expect(icons.at(-1)).toMatch(/ at 88,88 of 8$/);
    // All of it inside the map's square, and not slid by Smooth motion as the walked map is.
    for (const at of icons) {
      const [x, y, n] = at
        .match(/ at (\d+),(\d+) of (\d+)/)!
        .slice(1)
        .map(Number);
      expect([x >= 8, y >= 8, x + n <= 0xb8, y + n <= 0xb8, n], at).toEqual([true, true, true, true, 8]);
    }
    expect(glides).toEqual([null]);
    // A corridor that goes on round the level: its squares to the last column, as 1985's.
    const round = below();
    Object.assign(round.g.options, { tileSet: 'standard', tiles: 'pc-ega', dungeonView: 'mini' });
    new U4Play(round.g);
    const along: string[] = [];
    round.p.draw.icon = (tile, x, y) => (y === 88 && along.push(`${tile.toString(16)} ${x}`), true);
    round.p.keys.push(0x20);
    await dungeonVision(round.g, { draw: () => {} });
    expect(along.slice(0, 22)).toEqual(Array.from({ length: 22 }, (_, i) => `16 ${8 + i * 8}`));
    // The whole-level map walked by: eleven squares of sixteen, as it was, with all the gem saw known.
    levelRecord(g).fill(SEEN);
    icons.length = 0;
    g.options.dungeonView = 'full';
    (play as unknown as { refresh(): void }).refresh();
    const walked = icons.filter((at) => at.endsWith(' of 16'));
    expect(walked).toContain('1b at 56,88 of 16');
    expect(walked.some((at) => at.startsWith('1c '))).toBe(false);
    expect(icons.some((at) => at.endsWith(' of 8'))).toBe(false);
  });

  it('draws Peer’s level in Enhanced square for square where Retro does, a level that loops shown no more than the gem reached', async () => {
    // Deceit's levels 1 and 4, the fourth's passages going round it: copies of them the party's do not meet were drawn.
    for (const [z, x, y] of [
      [0, 3, 1],
      [3, 3, 0],
      [3, 3, 4],
    ] as const) {
      // prettier-ignore
      const seen: Record<string, Set<string>> = {};
      for (const tileSet of ['original', 'standard'] as const) {
        const { g, p } = inDungeon(DECEIT);
        Object.assign(g.options, { tileSet, tiles: 'pc-ega', dungeonView: 'mini' });
        [g.s.x, g.s.y, g.s.z, g.s.flying] = [x, y, z, 50];
        new U4Play(g);
        const at = (seen[tileSet] = new Set<string>());
        p.draw.icon = (_, px, py) => (at.add(`${px},${py}`), true);
        const move = g.text.moveTo.bind(g.text);
        if (tileSet === 'original') g.text.moveTo = (col, row) => (at.add(`${col * 8},${row * 8}`), move(col, row));
        p.keys.push(0x20);
        await dungeonVision(g, { draw: () => {} });
      }
      expect(seen.original.size).toBeGreaterThan(20);
      expect([...seen.standard].sort(), `level ${z + 1} from ${x},${y}`).toEqual([...seen.original].sort());
    }
  });

  it('draws Peer’s level as a plain dungeon map, each passage once, repeating only where the passages loop round it, as Ultima V’s map (the owner’s, 2026-12-31)', async () => {
    const { g, p } = inDungeon(DECEIT);
    Object.assign(g.options, { tileSet: 'standard', tiles: 'pc-ega', dungeonView: 'mini' });
    new U4Play(g);
    /** The most squares any one passage cell is drawn on, from cell `i` of level `z`. */
    const copies = async (z: number, i: number): Promise<number> => {
      [g.s.x, g.s.y, g.s.z, g.s.flying] = [i & 7, i >> 3, z, 50];
      const on = new Map<number, Set<string>>();
      p.draw.icon = (_, x, y, n) => {
        const at = ((g.s.y + (y - 8) / n - 10) & 7) * 8 + ((g.s.x + (x - 8) / n - 10) & 7);
        if (rock(z, at)) return true;
        const squares = on.get(at) ?? new Set();
        on.set(at, squares.add(`${x},${y}`));
        return true;
      };
      p.keys.push(0x20);
      await dungeonVision(g, { draw: () => {} });
      return Math.max(...[...on.values()].map((s) => s.size));
    };
    const rock = (z: number, i: number): boolean => (g.dungeon!.levels[z][i] & 0xf0) === 0xf0;
    // Deceit's first level crosses the grid's edges but never comes round; its fourth's passage goes on for ever.
    for (let i = 0; i < 64; i++) if (!rock(0, i)) expect(await copies(0, i), `level 1 from ${i & 7},${i >> 3}`).toBe(1);
    expect(await copies(3, 3)).toBe(3);
  });

  it('shows Peer’s level in Retro as 1985 did, in its symbols', async () => {
    const { g, p } = onScreen('original');
    const glyphs: number[] = [];
    const print = g.printChar.bind(g);
    g.printChar = (c: number) => (glyphs.push(c), print(c));
    p.keys.push(0x20);
    await dungeonVision(g, { draw: () => {} });
    expect(glyphs.length).toBeGreaterThan(0);
  });

  it('puts the whole level in the view’s place, the view small beside it, copied off the screen first', () => {
    const { g, p, fills, play } = onScreen('standard');
    const moves: string[] = [];
    p.fx.transfer = (from, to, x1, y1, x2, y2) => void moves.push(`transfer ${[from, to, x1, y1, x2, y2].join()}`);
    p.fx.transferScaled = (from, to, ...at) => void moves.push(`scaled ${from},${to} at ${at[4]},${at[5]}`);
    markCells(g, [[0, 3, 3]], SEEN);
    g.options.dungeonView = 'full';
    (play as unknown as { refresh(): void }).refresh();
    expect(fills).toContainEqual([8, 8, 8 + 0xb0 - 1, 8 + 0xb0 - 1, 0]);
    // The view small in the slot under the panel for eight (slotRow 11): from (224, 91), 64 a side.
    expect(moves).toEqual(['transfer 0,1,8,8,183,183', 'scaled 1,0 at 224,91']);
  });

  it('is taken off the log when the party climbs out, and while a fight has the view', async () => {
    const { g, p, play } = onScreen('standard');
    markCells(g, [[0, 3, 3]], SEEN);
    (play as unknown as { refresh(): void }).refresh();
    expect(g.mapOverLog).toBe(true);
    g.battle = { turn: 0, field: new Uint8Array(121), foes: [], party: [] } as unknown as Battle;
    expect(dungeonMapSource(g)!.level()).toBeNull();
    (play as unknown as { refresh(): void }).refresh();
    expect(g.mapOverLog).toBe(false);
    g.battle = null;
    (play as unknown as { refresh(): void }).refresh();
    expect(g.mapOverLog).toBe(true);
    // Up the ladder on level 1 and out (Klimb): the log whole again.
    g.dungeon!.levels[0][3 * 8 + 3] = 0x10;
    steps(g, p, [Pad.A, 'Climb']);
    await expect(play.run()).rejects.toThrow(/ran out of keys/);
    expect(g.s.location).toBe(0);
    expect(g.mapOverLog).toBe(false);
  });

  it('is switched by A’s Change view, the view or the level large, kept, no turn passing - by the pad alone', async () => {
    const { g, p, play } = onScreen('standard');
    const moves = g.s.moves;
    [g.s.torches, g.s.gems] = [1, 1]; // no line greyed (steps counts Downs over every line)
    g.options.dungeonView = 'mini';
    steps(g, p, [Pad.A, 'Change view']);
    await expect(play.run()).rejects.toThrow(/ran out of keys/);
    expect([g.options.dungeonView, loadOptions().dungeonView]).toEqual(['full', 'full']);
    expect(g.s.moves).toBe(moves);
    // The whole level up: the d-pad by the compass - Right, east, the way faced: a step.
    p.keys.push(K.Right);
    await expect(play.run()).rejects.toThrow(/ran out of keys/);
    expect([g.s.x, g.s.facing]).toEqual([4, 2]);
    steps(g, p, [Pad.A, 'Change view']);
    await expect(play.run()).rejects.toThrow(/ran out of keys/);
    expect(g.options.dungeonView).toBe('mini');
  });
});

/**
 * Ultima V's issue #44: Smooth motion over the whole-level map kept the squares slid out of view by their place on the
 * level - but an 8-square level shown 11 wide has a place in the view twice, and the edge sliding away showed squares
 * from across the view, black on the map. Ultima IV's level is the shared map's (game/dungeonMap.ts), handed to the
 * glide (ui/viewGlide.ts) as a level that wraps within the view, where nothing slid out is kept.
 */
describe('Smooth motion over the whole-level map below', () => {
  const fonts = [{ rows: new Uint8Array(128 * 8) }, { rows: new Uint8Array(128 * 8) }];
  const WALKER = 2;
  const tiles = new Uint8Array(512 * 128);
  tiles.fill(0x44, WALKER * 128, WALKER * 128 + 128);
  const CELL = 16 * HI;

  it('hands the glide the level as one that wraps within the view, and the edge sliding away goes black', () => {
    const { g, p, play } = onScreen('standard');
    const views: ViewDrawn[] = [];
    p.draw.viewDrawn = (v) => void (v && views.push(v));
    g.options.dungeonView = 'full';
    markCells(g, [[0, 3, 3], [0, 4, 3]], SEEN); // prettier-ignore
    const refresh = (): void => (play as unknown as { refresh(): void }).refresh();
    refresh();
    g.s.x = 4; // a step east along the corridor
    refresh();
    const [was, now] = views.slice(-2);
    expect([was.scene === now.scene, was.wrap, now.wrap]).toEqual([true, 8, 8]);
    expect(now.origin!.x - was.origin!.x).toBe(1);
    // The two views on a screen of their own: black but a square seen at view column 8, a step later 7.
    const fb = new Framebuffer(tiles, fonts);
    const paint = (seen: number): void => {
      for (let y = 0; y < 11; y++) for (let x = 0; x < 11; x++) fb.tile(x === seen ? WALKER : 0, TILE_X + x * 16, TILE_Y + y * 16);
    };
    const vg = new ViewGlide(fb, () => 150);
    paint(8);
    vg.drawn(was, 0);
    vg.moving(0);
    paint(7);
    vg.drawn(now, 0);
    expect(vg.moving(1000)).toBe(true);
    // Halfway, the half-square at the left edge, sliding away: black, not the square seen from across the view.
    const out = new Uint32Array(HI_WIDTH * HI_HEIGHT);
    vg.paint(1085, out);
    expect(out[(TILE_Y * HI + 3 * CELL) * HI_WIDTH + TILE_X * HI + 2]).toBe(EGA_RGBA[0]);
  });
});
