import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { localSave } from '../../src/game/storage.ts';
import { useSaves } from '../../src/game/saveCodec.ts';
import { worldTile } from '../../src/u4/data/maps.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { ON_FOOT } from '../../src/u4/game/move.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { ultima4Saves } from '../../src/u4/game/saves.ts';
import { FakePlatform } from '../helpers.ts';
import { u4Files } from './helpers.ts';

const data = loadU4Data(u4Files());

/** A square of grass with two squares of water east of it: where a ship may be boarded and sailed. */
function shore(): [number, number] {
  for (let y = 0; y < 256; y++)
    for (let x = 0; x < 253; x++)
      if (worldTile(data.world, x, y) === 0x04 && worldTile(data.world, x + 1, y) < 2 && worldTile(data.world, x + 2, y) < 2) return [x, y];
  throw new Error('no shore');
}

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

describe('the party’s panel (dspl_Stats)', () => {
  it('shows each member, the food and the gold - and the hull aboard ship', async () => {
    const p = new FakePlatform();
    const g = new U4Game(loadU4Data(u4Files()), p);
    g.s.size = 2;
    g.s.members[0].name = 'Shalomenaria'; // eight letters shown
    g.s.members[0].hp = 7;
    g.s.food = 12345;
    g.s.gold = 42;
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    const row = (r: number): string => p.rows[r].join('').slice(24);
    expect(row(1)).toBe('1-Shalomen   7G '); // the hit points in columns 35-37, the status in 38
    expect(row(2).startsWith(`2-${g.s.members[1].name.slice(0, 8)}`)).toBe(true);
    expect(row(10).slice(0, 7)).toBe('F:0123 ');
    expect(row(10).slice(8)).toBe(' G:0042 ');
    g.s.transport = 0x12;
    g.s.hull = 7;
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(row(10).slice(8, 15)).toBe(' SHP:07');
  });
});

describe('a door in a town, by controller alone', () => {
  it('enters Britain, and opens a door beside the party from what A offers', async () => {
    const p = new FakePlatform();
    const g = new U4Game(loadU4Data(u4Files()), p);
    g.options.input = 'controller';
    g.s.size = 1;
    [g.s.x, g.s.y] = g.data.exe.places[5]; // Britain's square
    const { enter } = await import('../../src/u4/game/town.ts');
    enter(g, () => {});
    // A door with floor west of it: the party stands there.
    const map = g.town!.map;
    let at = -1;
    for (let i = 0; i < 1024 && at < 0; i++) if (map[i] === 0x3b && i % 32 > 0 && map[i - 1] === 0x3e) at = i;
    expect(at).toBeGreaterThan(0);
    [g.s.x, g.s.y] = [(at % 32) - 1, at >> 5];
    p.keys.push(Pad.A, Pad.A); // what can be done here: Open (east), first
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(map[at]).toBe(0x3e);
    expect(p.log).toContain('Opened!');
  });
});

describe('entering a place', () => {
  it('saves outside it first, as Ultima V does before going in', async () => {
    const p = new FakePlatform();
    const g = new U4Game(loadU4Data(u4Files()), p);
    g.options.input = 'controller';
    g.s.size = 1;
    [g.s.x, g.s.y] = g.data.exe.places[5]; // Britain's square
    p.keys.push(Pad.A, Pad.A); // what can be done here: Enter, first
    const before = localSave.writes;
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(g.s.location).toBe(6);
    expect(localSave.writes - before).toBe(2); // the journey's start, then outside Britain before going in
    expect(p.log.match(/\(saved\)/g)?.length).toBe(2);
  });
});

describe('a hostile townsman before combat exists', () => {
  it('is named once as he attacks, and the turns go on', async () => {
    const p = new FakePlatform();
    const g = new U4Game(loadU4Data(u4Files()), p);
    g.s.size = 1;
    [g.s.x, g.s.y] = g.data.exe.places[5];
    const { enter } = await import('../../src/u4/game/town.ts');
    enter(g, () => {});
    const n = g.monsters;
    for (let i = 0; i < 32; i++) n.movement[i] = 0; // the rest stand
    n.baseTile[3] = n.tile[3] = 0x50; // a guard, beside the party, hostile
    [n.x[3], n.y[3], n.movement[3]] = [g.s.x + 1, g.s.y, 0xff];
    p.keys.push(K.Space, K.Space, K.Space);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(p.log.match(/Attacked by\s+Guard!/g)?.length).toBe(1); // the message window's 16 columns wrap it
    expect(g.s.moves).toBe(3);
  });
});

describe('the view under a talk', () => {
  it('leaves the squares under a talk’s menu and box undrawn, as Ultima V’s view leaves them', () => {
    const p = new FakePlatform();
    const g = new U4Game(loadU4Data(u4Files()), p);
    const play = new U4Play(g);
    const drawn = new Set<string>();
    const tile = g.draw.tile.bind(g.draw);
    g.draw.tile = (t, x, y, ...rest) => {
      drawn.add(`${x},${y}`);
      tile(t, x, y, ...rest);
    };
    g.covers.set('menu', [8, 120, 183, 183]); // the view's lower rows, as a talk's menu covers them
    play.tick();
    expect(drawn.has('5,0')).toBe(true);
    expect(drawn.has('5,8')).toBe(false); // row 8: pixels 136-151
    expect(drawn.has('0,6')).toBe(true); // row 6: pixels 104-119, clear of the menu
    expect(drawn.has('0,7')).toBe(false); // row 7: pixels 120-135, under it
  });
});

describe('play in Britannia, by controller alone', () => {
  it('walks onto a ship, boards it, sails east, and leaves it', async () => {
    const p = new FakePlatform();
    const g = new U4Game(loadU4Data(u4Files()), p);
    g.options.input = 'controller';
    const [x, y] = shore();
    [g.s.x, g.s.y] = [x, y];
    g.s.size = 1;
    // A ship facing east on the water beside the party.
    const n = g.monsters;
    n.baseTile[20] = n.tile[20] = 0x12;
    [n.x[20], n.y[20]] = [x + 1, y];
    p.keys.push(
      K.Right, // onto the ship's square
      Pad.A, // what can be done here: Board
      Pad.A,
      K.Right, // Sail East
      Pad.A, // X-it, the first of what can be done aboard
      Pad.A,
    );
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect([g.s.x, g.s.y]).toEqual([x + 2, y]);
    expect(g.s.transport).toBe(ON_FOOT);
    expect([n.baseTile[31], n.x[31], n.y[31]]).toEqual([0x12, x + 2, y]); // the ship, left where it came to
    expect(p.log).toContain('Board Frigate!');
    expect(p.log).toContain('Sail East!');
    expect(g.s.moves).toBe(4); // four turns: the step, Board, the sail, X-it
  });
});
