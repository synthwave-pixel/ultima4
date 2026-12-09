import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { useSaves } from '../../src/game/saveCodec.ts';
import { SPEECH } from '../../src/game/speech.ts';
import { worldTile } from '../../src/u4/data/maps.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { lookAt, squareWords, townWords } from '../../src/u4/game/look.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { ultima4Saves } from '../../src/u4/game/saves.ts';
import { enter } from '../../src/u4/game/town.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { FakePlatform } from '../helpers.ts';
import { steps, u4Files } from './helpers.ts';

const data = loadU4Data(u4Files());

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
  useLexicon(u4Lexicon(data));
});
afterEach(() => useStore());

/** A game in Britain with Julio (record 14) east of the party, its people still. */
function besideJulio(): { g: U4Game; p: FakePlatform } {
  const p = new FakePlatform();
  const g = new U4Game(data, p);
  g.options.input = 'controller';
  g.s.size = 1;
  g.s.gems = 1; // (the bar steps over a grey line: none on the way)
  [g.s.x, g.s.y] = data.exe.places[5];
  enter(g, () => {});
  const n = g.monsters;
  for (let i = 0; i < 32; i++) n.movement[i] = 0;
  const julio = n.talk.indexOf(14);
  [g.s.x, g.s.y] = [n.x[julio] - 1, n.y[julio]];
  g.random = () => 0xfe;
  return { g, p };
}

/** A game in Britannia at (x, y), on foot. */
function outdoors(x: number, y: number): { g: U4Game; p: FakePlatform } {
  const p = new FakePlatform();
  const g = new U4Game(data, p);
  g.options.input = 'controller';
  g.s.size = 1;
  g.s.gems = 1; // (the bar steps over a grey line: none on the way)
  [g.s.x, g.s.y] = [x, y];
  g.random = () => 0xfe;
  return { g, p };
}

const flat = (s: string): string => s.replace(/\s+/g, ' ');

describe("Look (look.ts; the owner's, 2026-12-01)", () => {
  it('is on A’s menu: a way asked, what is there said in the log - a townsman as his LOOK answers - no turn spent', async () => {
    const { g, p } = besideJulio();
    const julio = g.town!.talk[13]!;
    const printed: [number, string][] = [];
    const print = g.print.bind(g);
    g.print = (text: string) => {
      printed.push([g.text.current, text]);
      print(text);
    };
    const moves = g.s.moves;
    steps(g, p, [Pad.A, 'Look', K.Right]);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    const said = `You see ${julio.look.charAt(0).toLowerCase()}${flat(julio.look.slice(1))}`;
    expect(flat(p.log)).toContain(flat(said).replace(/\.$/, ''));
    expect(flat(p.log)).toMatch(/Look:.{0,40}East/);
    expect(g.s.moves).toBe(moves);
    // In the log, never the speech box.
    expect(printed.some(([w, t]) => w === SPEECH && t.includes('solemn'))).toBe(false);
  });

  it('says the square where no one stands, and B backs out with nothing said', async () => {
    const { g } = besideJulio();
    // A square where no one stands, by the map's words.
    const n = g.monsters;
    const free = (['N', 'S', 'W'] as const).find((d) => {
      const [x, y] = { N: [g.s.x, g.s.y - 1], S: [g.s.x, g.s.y + 1], W: [g.s.x - 1, g.s.y] }[d];
      return x >= 0 && y >= 0 && !Array.from({ length: 32 }, (_, i) => i).some((i) => n.baseTile[i] && n.x[i] === x && n.y[i] === y);
    })!;
    const [fx, fy] = { N: [g.s.x, g.s.y - 1], S: [g.s.x, g.s.y + 1], W: [g.s.x - 1, g.s.y] }[free];
    expect(lookAt(g, free)).toBe(`You see ${squareWords(g.town!.map[fy * 32 + fx])}.`);
    // Off the town's edge: the way out.
    [g.s.x, g.s.y] = [0, 10];
    expect(lookAt(g, 'W')).toBe('You see the way out.');
    expect(squareWords(0x39)).toBe('a wall');
    // A secret door looks a wall.
    expect(squareWords(0x49)).toBe('a wall');
    const back = besideJulio();
    steps(back.g, back.p, [Pad.A, 'Look', Pad.B]);
    await expect(new U4Play(back.g).run()).rejects.toThrow(/ran out of keys/);
    expect(back.p.log).not.toMatch(/You see/);
  });

  it('names a creature in Britannia by its 1985 name', () => {
    const { g } = outdoors(86, 110);
    const n = g.monsters;
    n.baseTile[0] = n.tile[0] = 0x80; // the first creature's tile
    [n.x[0], n.y[0]] = [87, 110];
    const name = data.exe.names[1].trim().toLowerCase();
    expect(lookAt(g, 'E')).toBe(`You see ${/^[aeiou]/.test(name) ? 'an' : 'a'} ${name}.`);
  });

  it("names a town's horse a horse, not 1985's Phantom (the port's, 2026-12-06: Paws' horses)", () => {
    const { g } = outdoors(86, 110);
    const n = g.monsters;
    n.baseTile[0] = n.tile[0] = 0x15; // a horse, as Paws' stand
    [n.x[0], n.y[0]] = [87, 110];
    expect(lookAt(g, 'E')).toBe('You see a horse.');
  });

  it("names a castle's window a window - 1985's one-square board set in a wall - and a table still a counter (the owner's, 2026-12-08)", async () => {
    const { g, p } = outdoors(86, 110);
    [g.s.x, g.s.y] = g.data.exe.places[0]; // Lord British's castle
    enter(g, () => {});
    for (let i = 0; i < 32; i++) g.monsters.baseTile[i] = 0;
    expect(g.town!.map[3 * 32 + 0]).toBe(0x7d);
    [g.s.x, g.s.y] = [1, 3];
    expect(lookAt(g, 'W')).toBe('You see a window.');
    p.keys.push(K.Left);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(p.log).toMatch(/Blocked\s+by\s+a\s+window!/);
    const { g: b } = besideJulio(); // Britain: its tavern's tables
    for (let i = 0; i < 32; i++) b.monsters.baseTile[i] = 0;
    expect(b.town!.map[4 * 32 + 18]).toBe(0x7d);
    [b.s.x, b.s.y] = [18, 5];
    expect(lookAt(b, 'N')).toBe('You see a table.');
  });

  it('names what 1985 builds of borrowed tiles as what it is: a table, a fountain’s stone, a fireplace (the owner’s, 2026-12-08)', () => {
    const map = (name: string): Uint8Array => u4Files().get(`${name}.ULT`).subarray(0, 1024);
    const words = (name: string, x: number, y: number): string => townWords(map(name), x, y) ?? squareWords(map(name)[y * 32 + x]);
    // The one-square board: a window in a wall, a table alone (or beside a bed), a counter's part in a counter.
    expect(words('LCB_1', 0, 3)).toBe('a window');
    expect(words('BRITAIN', 18, 4)).toBe('a table'); // the tavern's
    expect(words('JHELOM', 6, 8)).toBe('a table'); // between the beds
    expect(words('EMPATH', 9, 7)).toBe('a counter'); // the end of a counter
    expect(words('BRITAIN', 30, 3)).toBe('a counter');
    // The hull's pieces ashore: the white stone round Lord British's fountain and Jhelom's pool.
    expect(words('LCB_1', 13, 10)).toBe('white stone');
    expect(words('LCB_1', 14, 11)).toBe('white stone');
    expect(words('JHELOM', 13, 4)).toBe('white stone');
    // The campfire against a wall: Lord British's hearth; out on the grass, a campfire still.
    expect(words('LCB_2', 7, 6)).toBe('a fireplace');
    expect(words('LCB_2', 8, 6)).toBe('a fireplace');
    expect(words('BRITAIN', 28, 28)).toBe('a campfire');
    // The board alone standing in water: the posts in the moat across Lord British's hall, at its doorways.
    for (const [x, y] of [
      [12, 13],
      [18, 13],
      [12, 17],
      [18, 17],
    ])
      expect(words('LCB_1', x, y)).toBe('a post');
  });

  it("names a creature drawn into a town's map, as Minoc's phantoms, by its 1985 name", () => {
    const { g } = outdoors(86, 110);
    [g.s.x, g.s.y] = g.data.exe.places[8]; // Minoc
    enter(g, () => {});
    for (let i = 0; i < 32; i++) g.monsters.baseTile[i] = 0;
    [g.s.x, g.s.y] = [13, 25]; // east of a phantom (12, 25)
    expect(g.town!.map[25 * 32 + 12]).toBe(0xbd);
    expect(lookAt(g, 'W')).toBe('You see a phantom.');
  });

  it('is gone from a townsman’s talk menu; typed, LOOK is answered still', async () => {
    const { g, p } = besideJulio();
    const menus: string[][] = [];
    const next = (): void => {
      const was = p.next!;
      p.next = () => {
        if (g.menuShown?.title === 'Your Interest') menus.push([...g.menuShown.labels]);
        return was();
      };
    };
    steps(g, p, [Pad.A, 'Talk (east)', 'Take leave']);
    next();
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(menus.length).toBeGreaterThan(0);
    for (const m of menus) expect(m).not.toContain('Look');
  });

  it('asks its way as Ultima V does in Enhanced: arrows out from the party, "Which way?" on the border', async () => {
    const { g, p } = besideJulio();
    const aims: unknown[][] = [];
    g.draw.aim = (...a: unknown[]) => void aims.push(a);
    steps(g, p, [Pad.A, 'Look', K.Right]);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(aims.some((a) => a[0] === 5 && a[1] === 5 && a[2] === 'direction')).toBe(true);
    expect(p.log).toContain('Which way?');
    // Taken off the border once the way is given.
    expect(p.rows.some((r) => r.join('').includes('Which way?'))).toBe(false);
  });
});

describe('Locate (CMD_Locate), with a sextant', () => {
  it('says the latitude and longitude as 1985 does, two letters each; "What?" without one; not in a town', async () => {
    const { g, p } = outdoors(0x56, 0x6b);
    g.s.sextants = 1;
    steps(g, p, [Pad.A, 'Locate']);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    // y 0x6b: G'L; x 0x56: F'G.
    expect(flat(p.log)).toMatch(/Locate position with sextant Latitude: G'L" ?Longitude: F'G"/);
    const none = outdoors(0x56, 0x6b);
    none.g.options.input = 'letters';
    none.p.keys.push(0x4c);
    await expect(new U4Play(none.g).run()).rejects.toThrow(/ran out of keys/);
    expect(flat(none.p.log)).toMatch(/Locate position with What\?/);
    // No sextant, no line on A's menu.
    const menu = outdoors(0x56, 0x6b);
    steps(menu.g, menu.p, [Pad.A]);
    await expect(new U4Play(menu.g).run()).rejects.toThrow(/ran out of keys/);
    expect(menu.g.menuShown?.labels ?? []).not.toContain('Locate');
  });
});

describe("Lord British's castle's gate, an ordinary square in Story and Modern (the owner's, 2026-12-02)", () => {
  const [gx, gy] = data.exe.places[0];

  it('stands on the castle’s middle square, grassland north and south of it', () => {
    expect(worldTile(data.world, gx, gy)).toBe(0x0e);
    expect(worldTile(data.world, gx, gy - 1)).toBe(0x04);
    expect(worldTile(data.world, gx, gy + 1)).toBe(0x04);
  });

  it('in Modern, North off the gate walks on and South from there walks back onto it - never into the castle', async () => {
    const off = outdoors(gx, gy);
    off.p.keys.push(K.Up);
    await expect(new U4Play(off.g).run()).rejects.toThrow(/ran out of keys/);
    expect([off.g.s.location, off.g.s.x, off.g.s.y]).toEqual([0, gx, gy - 1]);
    expect(off.p.log).not.toMatch(/Blocked!/);
    const on = outdoors(gx, gy - 1);
    on.p.keys.push(K.Down);
    await expect(new U4Play(on.g).run()).rejects.toThrow(/ran out of keys/);
    expect([on.g.s.location, on.g.s.x, on.g.s.y]).toEqual([0, gx, gy]);
  });

  it('in Classic keeps 1985’s: in from the south only, North off it Blocked!', async () => {
    const off = outdoors(gx, gy);
    off.g.options.rules = 'classic';
    off.p.keys.push(K.Up);
    await expect(new U4Play(off.g).run()).rejects.toThrow(/ran out of keys/);
    expect([off.g.s.location, off.g.s.y]).toEqual([0, gy]);
    expect(off.p.log).toMatch(/Blocked!/);
    const on = outdoors(gx, gy - 1);
    on.g.options.rules = 'classic';
    on.p.keys.push(K.Down);
    await expect(new U4Play(on.g).run()).rejects.toThrow(/ran out of keys/);
    expect(on.g.s.y).toBe(gy - 1);
  });
});
