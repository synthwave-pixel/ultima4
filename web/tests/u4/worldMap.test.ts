import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useStore } from '../../src/game/keyStore.ts';
import { drawParchment } from '../../src/ui/parchment.ts';
import type { U4Game } from '../../src/u4/game/game.ts';
import { BALLOON } from '../../src/u4/game/move.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { parseU4, restoreU4, serializeU4, type U4SaveData } from '../../src/u4/game/saves.ts';
import { forgetCharacter } from '../../src/u4/game/title.ts';
import { raycast, UNSEEN, worldWindow } from '../../src/u4/game/view.ts';
import { charsetFont } from '../../src/u4/ui/fonts.ts';
import { u4Tiles } from '../../src/u4/ui/tiles.ts';
import { MAP_KEY } from '../../src/u4/game/britFog.ts';
import { knowsU4, lookFigures, mapSource, SEA, showU4Map, u4Marks } from '../../src/u4/ui/worldMap.ts';
import { K, Pad } from '../../src/game/io.ts';
import { mapKey, tileQuads } from '../../src/ui/worldMapView.ts';
import { fakePage, type FakePage } from '../fakeMapDom.ts';
import { steps } from './helpers.ts';
import { data, memoryStore, party } from './magicHelpers.ts';
import { testArt } from './remasteredHelpers.ts';
import { inPlace } from './shopHelpers.ts';

beforeEach(memoryStore);
afterEach(() => useStore());

/**
 * Ultima IV's world map (u4/ui/worldMap.ts, the spec's section 6): Ultima V's map (ui/worldMapView.ts showWorldMap) over the
 * player's WORLD.MAP, its places from AVATAR.EXE, the party's fog kept in the save.
 */
describe("the world map's marks", () => {
  it('marks the 31 places on the land and the eight gates, each by its kind, named from the files', () => {
    const { g } = party();
    const marks = u4Marks(g);
    const places = marks.filter((m) => m.key !== undefined);
    const gates = marks.filter((m) => m.kind === 'moongate');
    expect(places).toHaveLength(31);
    expect(gates).toHaveLength(8);
    expect(marks).toHaveLength(39);
    const kindOf = (loc: number): string | undefined => places.find((m) => m.key === `place:${loc}`)?.kind;
    for (let loc = 1; loc <= 32; loc++) {
      const want =
        loc === 31 ? undefined : loc <= 4 ? 'castle' : loc <= 12 ? 'towne' : loc <= 16 ? 'village' : loc <= 24 ? 'dungeon' : 'shrine';
      expect(kindOf(loc), `place ${loc}`).toBe(want);
    }
    for (const m of places) {
      const loc = Number(m.key!.split(':')[1]);
      expect(m.name).toBe(data.exe.placeNames[loc - 1].replace(/!+$/, ''));
      expect(m.onPaper).toBe(loc <= 16);
      const hints: Record<string, string> = {
        castle: 'Castle?',
        towne: 'Towne?',
        village: 'Village?',
        dungeon: 'Dungeon?',
        shrine: 'Shrine?',
      };
      expect(m.hint).toBe(hints[m.kind]);
    }
    // The Abyss's "!" left off its name, as the journal leaves it off.
    expect(places.find((m) => m.key === 'place:24')!.name!.endsWith('!')).toBe(false);
    for (const m of gates) {
      expect(m.name).toBe('Moongate');
      expect(m.key).toBeUndefined();
      expect(m.onPaper).toBe(true);
      expect(m.leadsTo).toBeUndefined();
    }
  });

  it('puts each place at its square (the gates eased off the townes beside them)', () => {
    const { g } = party();
    const marks = u4Marks(g);
    for (const m of marks.filter((k) => k.key !== undefined)) {
      const [x, y] = data.exe.places[Number(m.key!.split(':')[1]) - 1];
      expect([m.x, m.y]).toEqual([x, y]);
    }
    const gates = marks.filter((m) => m.kind === 'moongate');
    // Each gate within a square of its own, and none on a place's mark.
    data.exe.moongates.forEach(([x, y], i) => {
      expect(Math.abs(gates[i].x - x)).toBeLessThanOrEqual(1);
      expect(Math.abs(gates[i].y - y)).toBeLessThanOrEqual(1);
    });
    for (const a of marks) for (const b of marks) if (a !== b) expect(Math.abs(a.x - b.x) >= 3 || Math.abs(a.y - b.y) >= 3).toBe(true);
  });

  it('knows a place’s name once the party has entered it, a shrine’s once come to', () => {
    const { g } = party();
    expect(knowsU4(g, 'place:6')).toBe(false);
    expect(knowsU4(g, 'place:25')).toBe(false);
    g.journal.entered.push(6, 17);
    g.journal.shrines.push(0);
    expect(knowsU4(g, 'place:6')).toBe(true);
    expect(knowsU4(g, 'place:17')).toBe(true);
    expect(knowsU4(g, 'place:25')).toBe(true);
    expect(knowsU4(g, 'place:26')).toBe(false);
    expect(knowsU4(g, 'shrine:0')).toBe(false);
  });
});

/** The squares of Britannia the fog has seen, as "x,y". */
const seenSquares = (g: U4Game): Set<string> => {
  const out = new Set<string>();
  g.fog.brit.forEach((v, i) => v && out.add(`${i & 0xff},${i >> 8}`));
  return out;
};

/** A party of one, alive, at (x, y) on Britannia, on foot. */
function at(x: number, y: number): ReturnType<typeof party> {
  const b = party();
  [b.g.s.x, b.g.s.y] = [x, y];
  return b;
}

/** What the party sees from (x, y) as the view's rays find it (view.ts raycast): the squares, as "x,y". */
function inSight(x: number, y: number): Set<string> {
  const seen = raycast(worldWindow(data.world, x, y));
  const out = new Set<string>();
  seen.forEach((t, i) => t !== UNSEEN && out.add(`${(x - 5 + (i % 11)) & 0xff},${(y - 5 + Math.floor(i / 11)) & 0xff}`));
  return out;
}

describe("the world map's fog", () => {
  /** A grassy square near Castle Britannia whose view hides some of the window behind mountains or forest. */
  const hidden = (): [number, number] => {
    for (let y = 100; y < 160; y++)
      for (let x = 60; x < 140; x++) if (data.world[y * 256 + x] === 4 && inSight(x, y).size < 100) return [x, y];
    throw new Error('no square with its view hidden');
  };

  it('marks what the view shows as the party stands in Britannia, and nothing it hides', async () => {
    const [x, y] = hidden();
    const { g } = at(x, y);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(seenSquares(g)).toEqual(inSight(x, y));
  });

  it('marks the whole window aloft in the balloon, which sees over everything', async () => {
    const [x, y] = hidden();
    const { g } = at(x, y);
    [g.s.transport, g.s.flying] = [BALLOON, 1];
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    // Every square of the window where the wind has it, those the rays on the ground would not reach too.
    const [fx, fy] = [g.s.x, g.s.y];
    const seen = seenSquares(g);
    let hiddenBelow = 0;
    for (let dy = -5; dy <= 5; dy++)
      for (let dx = -5; dx <= 5; dx++) {
        const sq = `${(fx + dx) & 0xff},${(fy + dy) & 0xff}`;
        expect(seen.has(sq)).toBe(true);
        if (!inSight(fx, fy).has(sq)) hiddenBelow++;
      }
    expect(hiddenBelow).toBeGreaterThan(0);
  });

  it('marks nothing of Britannia in a castle, town or village', async () => {
    const { g } = inPlace(data, 6);
    g.s.size = 1;
    Object.assign(g.s.members[0], { status: 'G', hp: 100, maxHp: 100 });
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(g.fog.count(false)).toBe(0);
  });

  it('is kept in the save and taken up again', async () => {
    const [x, y] = hidden();
    const { g } = at(x, y);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    const d = parseU4(JSON.stringify(serializeU4(g)));
    expect(typeof d.fog).toBe('object');
    const { g: again } = party();
    again.fog.mark(false, 1, 1); // another game's, gone when the save is taken up from the title (`fresh`)
    restoreU4(again, d, true);
    expect(seenSquares(again)).toEqual(inSight(x, y));
  });

  it('an old save (no fog): the 11 by 11 about each place entered or shrine come to is seen, nothing else', () => {
    const { g } = party();
    g.journal.entered.push(6, 17);
    g.journal.shrines.push(0, 6); // Spirituality's (6) is reached by the gate alone: no square of its own
    const d = parseU4(JSON.stringify(serializeU4(g)));
    delete d.fog;
    const { g: old } = party();
    restoreU4(old, d);
    const want = new Set<string>();
    for (const loc of [6, 17, 25]) {
      const [px, py] = data.exe.places[loc - 1];
      for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) want.add(`${(px + dx) & 0xff},${(py + dy) & 0xff}`);
    }
    expect(seenSquares(old)).toEqual(want);
    expect(old.fog.count(true)).toBe(0);
  });

  it('a fog the save cannot read is none: the save is taken up all the same', () => {
    for (const junk of [7, 'x', null, { brit: 42, named: 'no' }]) {
      const { g } = party();
      const d = { ...serializeU4(g), fog: junk } as unknown as U4SaveData;
      const { g: again } = party();
      expect(() => restoreU4(again, parseU4(JSON.stringify(d)))).not.toThrow();
      expect(again.fog.count(false)).toBe(0);
    }
  });

  it('a new character begins with the land dark', () => {
    const { g } = party();
    g.fog.mark(false, 10, 10);
    forgetCharacter(g);
    expect(g.fog.count(false)).toBe(0);
  });
});

describe("the world map's source", () => {
  let page: FakePage | null = null;
  afterEach(() => {
    page?.restore();
    page = null;
  });
  const tiles = u4Tiles(data.files, 1024);

  it("is one world, Britannia: the player's WORLD.MAP on its paper, its 256 tiles, no cloth map, no place's page", () => {
    const { g } = party();
    g.fog.mark(false, 3, 4);
    const src = mapSource(g, tiles, null, () => {});
    expect(src.worlds).toHaveLength(1);
    const [w] = src.worlds;
    expect(w.tiles).toBe(data.world);
    expect(w.paper).toEqual(drawParchment(data.world, SEA));
    expect(w.seen).toBe(g.fog.brit);
    expect(w.offered).toBe(true);
    expect(w.marks).toEqual(u4Marks(g));
    expect(src.tileCount).toBe(256);
    expect(src.cloth).toBeUndefined();
    expect(src.here).toBeUndefined();
    expect(src.focus).toBeUndefined();
    expect(src.font).toEqual(charsetFont(data.files));
    expect(src.knows('place:6')).toBe(false);
    g.journal.entered.push(6);
    expect(src.knows('place:6')).toBe(true);
  });

  it("reads a keyboard's pad keys by their place in Controller input, as the screen does (issue #98: AZERTY)", () => {
    const { g } = party();
    g.options.input = 'controller';
    const src = mapSource(g, tiles, null, () => {});
    // An AZERTY keyboard's Z lies where a US W does: up, not A; its Q where a US A does: left, not X.
    expect(src.keyOf!(0x7a, 'KeyW')).toBe(src.keyOf!(0x77, 'KeyW'));
    expect(src.keyOf!(0x7a, 'KeyW')).not.toBe(Pad.A);
    expect(src.keyOf!(0x71, 'KeyA')).toBe(src.keyOf!(0x61, 'KeyA'));
    // A key that is none of the pad's is what it types; Classic input's letters are the letters.
    expect(src.keyOf!(0x7a, 'KeyZ')).toBe(Pad.A);
    g.options.input = 'letters';
    expect(src.keyOf!(0x7a, 'KeyW')).toBe(0x7a);
  });

  it('puts the party where it stands in Britannia, and in a place at the square it went in by', () => {
    const { g } = party();
    [g.s.x, g.s.y] = [86, 109];
    g.s.members[0].name = 'Kestrel';
    let src = mapSource(g, tiles, null, () => {});
    expect(src.worlds[0].party).toEqual({ x: 86, y: 109 });
    expect(src.from).toEqual({ x: 86, y: 109 });
    expect(src.partyName).toBe('Kestrel');
    const { g: inside } = inPlace(data, 6);
    src = mapSource(inside, tiles, null, () => {});
    expect(src.worlds[0].party).toEqual({ x: data.exe.places[5][0], y: data.exe.places[5][1] });
  });

  it("paints in the look's colours: Remastered's figures by its own numbers, a period look's as they are", () => {
    const { g } = party();
    const art = testArt();
    const period = { figure: (t: number) => art.art.figure(t) };
    // Retro's EGA (the screen gives no art), or Remastered chosen in Retro: Ultima IV's own tiles.
    expect(lookFigures(g, null)).toBeNull();
    Object.assign(g.options, { tileSet: 'original', tiles: 'modern-pc' });
    g.remastered = art;
    expect(lookFigures(g, null)).toBeNull();
    // A period look, either interface: its own figures, by Ultima IV's numbers.
    Object.assign(g.options, { tileSet: 'standard', tiles: 'pc-cga' });
    expect(lookFigures(g, period)).toBe(period);
    // Remastered: each tile as Remastered draws it (tileOf), its colours not the EGA's.
    Object.assign(g.options, { tileSet: 'standard', tiles: 'modern-pc' });
    const figures = lookFigures(g, art.art)!;
    for (const t of [0, 4, 6, 8, 0x1e]) expect(figures.figure(t)).toEqual(art.art.figure(art.tileOf[t]));
    expect(tileQuads(tiles, 256, figures)).not.toEqual(tileQuads(tiles, 256, null));
  });

  it('opens on the party named in the files’ own letters, steps to a place, and closes on B', async () => {
    page = fakePage();
    const { g } = party();
    g.s.members[0].name = 'Kestrel';
    const font = charsetFont(data.files);
    const closed = { n: 0 };
    const done = showU4Map(g, { standardArt: null, flushKeys: () => closed.n++ }, tiles);
    expect((page.shot(font).legend as { text: string }).text).toBe('Kestrel');
    mapKey(K.Up);
    page.flush();
    expect((page.shot(font).legend as { text: string }).text).toMatch(/^(Castle|Towne|Village)\?$|^Moongate$/);
    mapKey(Pad.B);
    await done;
    expect(closed.n).toBe(1);
    expect(page.body.children).toEqual([]);
  });

  it('opens on the place the journal’s View asks for, chosen and named, not on the party', async () => {
    page = fakePage();
    const { g } = party();
    g.s.members[0].name = 'Kestrel';
    g.journal.entered.push(14); // Moonglow
    expect(mapSource(g, tiles, null, () => {}, 'place:14').focus).toBe('place:14');
    const font = charsetFont(data.files);
    const done = showU4Map(g, { standardArt: null, flushKeys: () => {} }, tiles, 'place:14');
    expect((page.shot(font).legend as { text: string }).text).toBe(data.exe.placeNames[13]);
    mapKey(Pad.B);
    await done;
  });
});

describe('Map, on A’s menu and its key', () => {
  /** A party in Britannia (or in place `loc`) whose page has a map: each showing counted, no turn spent by it. */
  function withMap(loc = 0): { g: U4Game; p: ReturnType<typeof party>['p']; shown: number[] } {
    const b = loc ? inPlace(data, loc) : party();
    const { g } = b;
    if (loc) {
      g.s.size = 1;
      Object.assign(g.s.members[0], { status: 'G', hp: 100, maxHp: 100 });
    }
    g.s.moves = 300;
    g.s.gems = 1; // (the bar steps over a grey line: none on the way down to Map)
    const shown: number[] = [];
    g.hooks.showMap = () => (shown.push(g.s.moves), Promise.resolve());
    return { g, p: b.p, shown };
  }

  it('opens the map from A’s menu by controller alone, after the Journal, and spends no turn', async () => {
    const { g, p, shown } = withMap();
    let labels: string[] = [];
    steps(g, p, [Pad.A, 'Map']);
    const next = p.next!;
    p.next = () => {
      if (g.menuShown?.title === 'Commands') labels = g.menuShown.labels;
      return next();
    };
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(shown).toEqual([300]);
    expect(labels.indexOf('Map')).toBe(labels.indexOf('Journal') + 1);
    expect(g.s.moves).toBe(300);
    expect(p.log).toContain('Map');
  });

  it('is offered in a castle, town or village too', async () => {
    const { g, p, shown } = withMap(6);
    steps(g, p, [Pad.A, 'Map']);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(shown).toEqual([300]);
  });

  it('opens on `#` with Classic input and with a keyboard read as a controller', async () => {
    for (const input of ['letters', 'controller'] as const) {
      const { g, p, shown } = withMap();
      g.options.input = input;
      p.keys.push(MAP_KEY);
      await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
      expect(shown, input).toEqual([300]);
      expect(p.log).not.toContain('Bad command');
    }
  });

  it('is not offered where the page has no map', async () => {
    const { g, p } = party();
    let labels: string[] = [];
    const script = [Pad.A, Pad.B];
    p.next = () => {
      if (g.menuShown?.title === 'Commands') labels = g.menuShown.labels;
      return script.shift();
    };
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(labels).toContain('Journal');
    expect(labels).not.toContain('Map');
  });
});

describe("the world map's paper", () => {
  it("is drawn with Ultima IV's sea: tiles 0-2 the water, swamp and grass land", () => {
    expect([0, 1, 2].every(SEA)).toBe(true);
    expect([3, 4, 5, 6, 8, 9, 0x1e, 0x46, 0x4c].some(SEA)).toBe(false);
    // Ultima V's sea (1-3) would call the deep ocean land and the swamps sea.
    expect(drawParchment(data.world, SEA)).not.toEqual(drawParchment(data.world));
  });
});
