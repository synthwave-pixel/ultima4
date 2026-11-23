import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { worldTile } from '../../src/u4/data/maps.ts';
import { autoKeys } from '../../src/u4/game/autocombat.ts';
import { fight } from '../../src/u4/game/combat.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { showZtats } from '../../src/u4/game/ztats.ts';
import { FakePlatform } from '../helpers.ts';
import { DECEIT, inDungeon } from './dungeonHelpers.ts';
import { field } from './fightHelpers.ts';
import { data, memoryStore } from './magicHelpers.ts';

/**
 * The owner's decision (2026-11-20): in Controller input a keyboard is read as a controller everywhere in Ultima IV, as
 * Ultima V reads it (game/input.ts asPad) - W A S D the d-pad, Z and Enter A, X, Space and Escape B, Q and C X, E . V
 * and Y Y, any other letter nothing. Classic input keeps 1985's letters.
 */

beforeEach(memoryStore);
afterEach(() => useStore());

const [W, A, S, D, Z, X, Q, E, KEY_K, KEY_G] = 'WASDZXQEKG'.split('').map((c) => c.charCodeAt(0));

/** A square of grass in Britannia with grass on its four sides. */
function meadow(): [number, number] {
  const grass = (x: number, y: number): boolean => worldTile(data.world, x, y) === 0x04;
  for (let y = 1; y < 255; y++)
    for (let x = 1; x < 255; x++)
      if (grass(x, y) && grass(x - 1, y) && grass(x + 1, y) && grass(x, y - 1) && grass(x, y + 1)) return [x, y];
  throw new Error('no meadow');
}

/** The Avatar alone on foot in a meadow of Britannia, by `input`. */
function britannia(input: 'controller' | 'letters') {
  const p = new FakePlatform();
  const g = new U4Game(data, p);
  g.options.input = input;
  g.s.size = 1;
  Object.assign(g.s, { location: 0, transport: 0x1f, moves: 100 });
  [g.s.x, g.s.y] = meadow();
  return { g, p };
}

/** Play from here till the keys run out. */
async function play(g: U4Game): Promise<void> {
  await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
}

describe('the command prompt in Britannia, the keyboard read as a controller', () => {
  it('Z opens the Commands menu, not Ztats', async () => {
    const { g, p } = britannia('controller');
    p.keys.push(Z);
    await play(g);
    expect(g.menuShown?.title).toBe('Commands');
    expect(p.log).not.toMatch(/Ztats|Stats for/);
  });

  it('X passes, not X-it', async () => {
    const { g, p } = britannia('controller');
    p.keys.push(X);
    await play(g);
    expect(p.log).toContain('Pass');
    expect(p.log).not.toContain('X-it');
    expect(g.s.moves).toBe(101);
  });

  it('a controller’s B passes too', async () => {
    const { g, p } = britannia('controller');
    p.keys.push(Pad.B);
    await play(g);
    expect(p.log).toContain('Pass');
    expect(p.log).not.toContain('Bad command');
  });

  it('W A S D walk', async () => {
    const { g, p } = britannia('controller');
    const [x, y] = [g.s.x, g.s.y];
    p.keys.push(D);
    await play(g);
    expect([g.s.x, g.s.y]).toEqual([x + 1, y]);
    p.keys.push(A, S);
    await play(g);
    expect([g.s.x, g.s.y]).toEqual([x, y + 1]);
    p.keys.push(W);
    await play(g);
    expect([g.s.x, g.s.y]).toEqual([x, y]);
  });

  it('a letter that is no button does nothing and says nothing', async () => {
    const { g, p } = britannia('controller');
    p.keys.push(KEY_K, KEY_G);
    await play(g);
    expect(p.log).not.toContain('Bad command');
    expect(p.log).not.toMatch(/Klimb|Climb/);
    expect(g.s.moves).toBe(100);
  });

  it('X’s button (Q, C) attacks, asking which way; Y’s (E, V, Y) casts', async () => {
    for (const key of [Q, Pad.X]) {
      const { g, p } = britannia('controller');
      p.keys.push(key, D);
      await play(g);
      expect(p.log, String(key)).toContain('Attack: East');
    }
    for (const key of [E, Pad.Y]) {
      const { g, p } = britannia('controller');
      p.keys.push(key);
      await play(g);
      expect(p.log, String(key)).not.toContain('Bad command');
      expect(g.menuShown?.title, String(key)).toBe('Spells');
    }
  });

  it('X’s button aboard a ship fires, asking which way', async () => {
    const { g, p } = britannia('controller');
    // A frigate on open water: the first square of deep water with deep water about it.
    const deep = (x: number, y: number): boolean => worldTile(data.world, x, y) === 0x00;
    let at: [number, number] | null = null;
    for (let y = 1; y < 255 && !at; y++)
      for (let x = 1; x < 255 && !at; x++) if (deep(x, y) && deep(x + 1, y) && deep(x + 2, y)) at = [x, y];
    [g.s.x, g.s.y] = at!;
    g.s.transport = 0x11; // a frigate facing north (SHIP_W 0x10 .. SHIP_S 0x13)
    p.keys.push(Q, D);
    await play(g);
    expect(p.log).toContain('Fire Dir: East');
    expect(p.log).not.toContain('Attack');
  });

  it('Classic input keeps 1985’s keys: Z the Stats (said so, the owner’s word of 2026-11-22), X X-it', async () => {
    const { g, p } = britannia('letters');
    p.keys.push(Z, K.Escape, X);
    await play(g);
    expect(p.log).toContain('Stats');
    expect(p.log).not.toContain('Ztats');
    expect(p.log).toContain('X-it What?');
  });
});

/** A party below at (3,3) of Deceit's level 1, bare corridor about it, facing north, lit. */
function below(input: 'controller' | 'letters') {
  const it = inDungeon(DECEIT, 1);
  const s = it.g.s;
  [s.x, s.y, s.z, s.facing, s.flying] = [3, 3, 0, 1, 99];
  it.g.dungeon!.levels[0].fill(0);
  it.g.options.input = input;
  return it;
}

describe('the command prompt below ground, the keyboard read as a controller', () => {
  it('Z opens the Commands menu, not Ztats', async () => {
    const it = below('controller');
    it.p.keys.push(Z);
    await play(it.g);
    expect(it.g.menuShown?.title).toBe('Commands');
    expect(it.p.log).not.toMatch(/Ztats|Stats for/);
  });

  it('X passes (no "Not Here!"), as a controller’s B', async () => {
    for (const key of [X, Pad.B]) {
      const it = below('controller');
      const moves = it.g.s.moves;
      it.p.keys.push(key);
      await play(it.g);
      expect(it.p.log, String(key)).toContain('Pass');
      expect(it.p.log, String(key)).not.toMatch(/Not Here|Bad command/);
      expect(it.g.s.moves - moves, String(key)).toBe(1);
    }
  });

  it('W advances, S retreats, A and D turn', async () => {
    const it = below('controller');
    const s = it.g.s;
    it.p.keys.push(W, A, D, S);
    await play(it.g);
    expect([s.x, s.y, s.facing]).toEqual([3, 3, 1]);
    expect(it.p.log).toContain('Advance');
    expect(it.p.log).toContain('Turn Left');
    expect(it.p.log).toContain('Turn Right');
    expect(it.p.log).toContain('Retreat');
  });

  it('a letter that is no button does nothing and says nothing, nor X’s button (no attack below); Y’s button casts', async () => {
    const it = below('controller');
    const moves = it.g.s.moves;
    it.p.keys.push(KEY_K, KEY_G, Q, Pad.X, E);
    await play(it.g);
    expect(it.p.log).not.toMatch(/Not Here|Bad command|Klimb|Climb/);
    expect(it.g.s.moves).toBe(moves);
    expect(it.g.menuShown?.title).toBe('Spells');
  });

  it('Classic input keeps 1985’s keys: Z the Stats (said so, the owner’s word of 2026-11-22), X "Not Here!"', async () => {
    const it = below('letters');
    it.p.keys.push(Z, K.Escape, X);
    await play(it.g);
    expect(it.p.log).toContain('Stats');
    expect(it.p.log).not.toContain('Ztats');
    expect(it.p.log).toContain('Not Here!');
  });
});

describe('a member’s turn in a fight, the keyboard read as a controller', () => {
  it('Z opens the Commands menu, not Ztats', async () => {
    const { g, p, view, said } = field([[8, 8]]);
    p.keys.push(Z);
    await expect(fight(g, view)).rejects.toThrow(/ran out of keys/);
    expect(g.menuShown?.title).toBe('Commands');
    expect(said.join()).not.toMatch(/Ztats|Stats/);
  });

  it('X passes', async () => {
    const { g, p, view, said } = field([[8, 8]]);
    p.keys.push(X);
    await expect(fight(g, view)).rejects.toThrow(/ran out of keys/);
    expect(said).toContain('Pass');
  });

  it('D steps east; a letter that is no button does nothing and says nothing', async () => {
    const { g, p, b, view, said } = field([[8, 8]]);
    p.keys.push(KEY_K, KEY_G, D);
    await expect(fight(g, view)).rejects.toThrow(/ran out of keys/);
    expect(said).not.toContain('Bad command');
    expect(said).not.toContain('Not Here!');
    expect(said.filter((t) => / with /.test(t))).toHaveLength(2); // the member's turn once, then the next round's
    expect(b.party[0]).toMatchObject({ x: 3, y: 5 });
  });

  it('X’s button without snap attacks asks which way, as A did', async () => {
    for (const key of [Q, Pad.X]) {
      const { g, p, b, view, said } = field([[3, 5]]);
      g.options.autoAim = false;
      p.keys.push(key, D);
      await expect(fight(g, view)).resolves.toBe('won');
      expect(said, String(key)).toContain('Attack: '); // its answer on the same line (fightLog.test.ts)
      expect(said, String(key)).toContain('East');
      expect(b.foes[0], String(key)).toBeNull();
    }
  });

  it('X’s attack backed out of (B) keeps the member’s turn, as Ultima V’s', async () => {
    const { g, p, view, said } = field([[8, 8]], 2);
    g.options.autoAim = false;
    g.s.members[0].name = 'First';
    g.s.members[1].name = 'Second';
    p.keys.push(Q, X);
    await expect(fight(g, view)).rejects.toThrow(/ran out of keys/);
    expect(said.filter((t) => / with /.test(t)).map((t) => t.split(' ')[0])).toEqual(['First', 'First']);
  });

  it('Classic input keeps 1985’s keys: Z the Stats (said so, the owner’s word of 2026-11-22), X "Not Here!"', async () => {
    const { g, p, view, said } = field([[8, 8]]);
    g.options.input = 'letters';
    p.keys.push(Z, K.Escape, X);
    await expect(fight(g, view)).rejects.toThrow(/ran out of keys/);
    expect(said).toContain('Stats');
    expect(said).toContain('Not Here!');
  });
});

describe('Ztats, the keyboard read as a controller', () => {
  const ztats = (input: 'controller' | 'letters') => {
    const p = new FakePlatform();
    const g = new U4Game(data, p);
    g.options.input = input;
    g.options.tileSet = 'original';
    g.s.size = 1;
    return { g, p, run: () => showZtats(g, { say: () => {}, panel: () => {}, draw: () => {} }, 0) };
  };

  it('X closes it', async () => {
    const z = ztats('controller');
    z.p.keys.push(X);
    await expect(z.run()).resolves.toBeUndefined();
  });

  it('Z and D turn the pages on, A and W back; another letter nothing', async () => {
    const z = ztats('controller');
    // The screen at each wait for a key: the page then shown.
    const shown: string[] = [];
    const script = [Z, KEY_K, A, D, W, X];
    z.p.next = () => {
      shown.push(z.p.rows.map((r) => r.join('')).join('|'));
      return script.shift();
    };
    await expect(z.run()).resolves.toBeUndefined();
    const [first, on, still, back, onAgain, backAgain] = shown;
    expect(on).not.toBe(first);
    expect(still).toBe(on);
    expect(back).toBe(first);
    expect(onAgain).toBe(on);
    expect(backAgain).toBe(first);
  });

  it('Classic input: X is no key there', async () => {
    const z = ztats('letters');
    z.p.keys.push(X);
    await expect(z.run()).rejects.toThrow(/ran out of keys/);
  });
});

describe('auto combat turned off by the keyboard’s B', () => {
  it('X twice turns it off, as a controller’s B twice', () => {
    const { g, p, said } = field([[8, 8]]);
    g.options.autoCombat = 'all';
    p.now = () => 0;
    p.keys.push(X, X);
    expect(autoKeys(g, 0, (t) => said.push(t))).toEqual([]);
    expect(g.options.autoCombat).toBe('off');
  });

  it('Classic input: X twice is not B', () => {
    const { g, p } = field([[8, 8]]);
    g.options.input = 'letters';
    g.options.autoCombat = 'all';
    p.now = () => 0;
    p.keys.push(X, X);
    expect(autoKeys(g, 0)).not.toEqual([]);
    expect(g.options.autoCombat).toBe('all');
  });
});
