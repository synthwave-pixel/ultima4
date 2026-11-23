import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { Colour } from '../../src/ui/colours.ts';
import { worldTile } from '../../src/u4/data/maps.ts';
import { castSpell } from '../../src/u4/game/magic.ts';
import { drawVision, showVision, VISION_COLOURS } from '../../src/u4/game/peer.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { enter } from '../../src/u4/game/town.ts';
import { windowAt } from '../../src/u4/game/wanderers.ts';
import { FakePlatform } from '../helpers.ts';
import { U4_GAMEDATA, steps } from './helpers.ts';
import { data, memoryStore, party, SP } from './magicHelpers.ts';

beforeEach(memoryStore);
afterEach(() => useStore());

/** What the platform draws: each dot (x, y and its pen), the fills, the cells inverted. */
function canvas(p: FakePlatform): { dots: Map<string, number>; fills: number; inverted: string[] } {
  const c = { dots: new Map<string, number>(), fills: 0, inverted: [] as string[] };
  p.draw.plot = (x, y) => void c.dots.set(`${x},${y}`, p.draw.pen);
  p.draw.fill = () => void c.fills++;
  p.draw.invert = (x1, y1, x2, y2) => void c.inverted.push(`${x1},${y1},${x2},${y2}`);
  return c;
}

/** The dots drawn in the cell of square (x, y) of the 32x32 map: "row,col:pen" each. */
function cell(dots: Map<string, number>, x: number, y: number): string[] {
  const out: string[] = [];
  for (let r = 0; r < 4; r++)
    for (let c = 0; c < 4; c++) {
      const pen = dots.get(`${(x + 8) * 4 + c},${(y + 8) * 4 + r}`);
      if (pen !== undefined) out.push(`${r},${c}:${pen}`);
    }
  return out;
}

describe('the gem’s map (C_B9EF)', () => {
  it('draws each class of square as C_B9EF’s dots, in EGA.DRV’s colours', () => {
    const { g, p } = party();
    // EGA.DRV's colours for Gra_dot's 1, 2 and 3 (its table at 0x1F3): green, blue, light grey.
    const drv = new Uint8Array(readFileSync(join(U4_GAMEDATA, 'EGA.DRV')));
    expect([...drv.subarray(0x1f3, 0x1f7)]).toEqual([0, Colour.green, Colour.blue, Colour.lightGray]);
    expect(VISION_COLOURS).toEqual([0, Colour.green, Colour.blue, Colour.lightGray]);
    const c = canvas(p);
    // One square of each tile: grass (4), forest (6), lava (0x4C), a castle (0x0E), a town (0x0A), a shrine (0x1E),
    // mountains (8), hills (7), brush (5), shallows (2), water (1), deep water (0) at x odd and even, and a creature.
    const map = new Uint8Array(1024).fill(0x3d); // class 0: nothing drawn
    const tiles = [0x04, 0x06, 0x4c, 0x0e, 0x0a, 0x1e, 0x08, 0x07, 0x05, 0x02, 0x01, 0x00, 0x00, 0x90];
    tiles.forEach((t, x) => (map[x] = t));
    drawVision(g, map);
    const [G, B, W] = [Colour.green, Colour.blue, Colour.lightGray];
    // Each cell's dots as "row,column" pairs (C_B9EF's PT(row, column)), all in the class's colour.
    const dots = (pairs: string, pen: number): string[] =>
      pairs
        .split(' ')
        .map((rc) => `${rc}:${pen}`)
        .sort();
    const at = (x: number): string[] => cell(c.dots, x, 0).sort();
    expect(c.fills).toBe(1); // the view cleared first (Gra_10)
    expect(at(0)).toEqual(dots('0,1 1,3 2,1 3,3', G));
    expect(at(1)).toEqual(dots('0,3 1,1 2,3 3,1 0,1 1,3 2,1 3,3', G));
    expect(at(2)).toEqual(dots('0,0 1,0 2,0 3,0 0,2 1,2 2,2 3,2', B));
    expect(at(3)).toEqual(dots('0,0 0,1 0,2 0,3 3,0 3,1 3,2 3,3', W));
    expect(at(4)).toEqual(dots('1,1 2,1 1,2 2,2', W));
    expect(at(5)).toEqual(dots('1,0 2,0 1,3 2,3 0,0 0,1 0,2 0,3 3,0 3,1 3,2 3,3', W));
    expect(at(6)).toHaveLength(16);
    expect(at(7)).toEqual(dots('0,0 1,0 0,1 1,1 2,2 3,2 2,3 3,3', W));
    expect(at(8)).toEqual(dots('0,1 1,1 2,1 0,3 2,3 3,3', G));
    expect(at(9)).toEqual(dots('0,0 2,0 1,2 3,2', B));
    expect(at(10)).toEqual(dots('0,0 2,2', B));
    expect(at(11)).toEqual(dots('2,2', W)); // deep water: the dot's row by the square's x, odd...
    expect(at(12)).toEqual(dots('0,2', W)); // ...and even
    expect(at(13)).toEqual(dots('1,1 2,1 1,2 2,2', W)); // 0x80 and up: as a town
    expect(cell(c.dots, 14, 0)).toEqual([]);
  });

  it('peers at a gem by controller alone: the window about the party, its square flashing, a key to end', async () => {
    const { g, p } = party();
    g.inPlay = true;
    g.s.gems = 2;
    const c = canvas(p);
    // A: Peer at a gem; the map; B ends it (any key would).
    steps(g, p, [Pad.A, 'Peer at a gem (x2)', Pad.B]); // the gems held on its line
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(g.s.gems).toBe(1);
    expect(p.log).toMatch(/Peer at a Gem!/);
    // The window the game holds about the party (C_26B6), each square drawn as its tile's class.
    const w = windowAt(g.s.x, g.s.y);
    const [px, py] = [g.s.x - w.x * 16, g.s.y - w.y * 16];
    expect(cell(c.dots, px, py).length).toBeGreaterThan(0); // grass below Castle Britannia
    expect(worldTile(g.world, w.x * 16, w.y * 16)).toBeDefined();
    // The party's square flashed while the key was waited for: in Enhanced its whole cell (Ultima V's viewGem).
    expect(c.inverted[0]).toBe(`${(px + 8) * 4},${(py + 8) * 4},${(px + 8) * 4 + 3},${(py + 8) * 4 + 3}`);
  });

  it('flashes the party’s whole cell in Enhanced, every fourth idle (Ultima V’s viewGem); a column at a time in Retro (1985)', async () => {
    const flashed = async (tileSet: 'standard' | 'original'): Promise<string[]> => {
      const { g, p } = party();
      g.options.tileSet = tileSet;
      const c = canvas(p);
      const wait = async (idle: () => void | Promise<void>): Promise<number> => {
        for (let i = 0; i < 8; i++) await idle();
        return Pad.B;
      };
      p.waitKey = wait as unknown as FakePlatform['waitKey'];
      await showVision(g, { draw: () => {} }, new Uint8Array(1024), [2, 3]);
      return c.inverted;
    };
    const [x, y] = [(2 + 8) * 4, (3 + 8) * 4];
    const whole = `${x},${y},${x + 3},${y + 3}`;
    // Shown at once, then put back and shown again each fourth idle: on, off at the 4th, on at the 8th.
    expect(await flashed('standard')).toEqual([whole, whole, whole]);
    const columns = [0, 1, 2, 3].map((n) => `${x + n},${y},${x + n},${y + 3}`);
    expect(await flashed('original')).toEqual([...columns, ...columns, columns[0]]);
  });

  it('says What? with no gem, and spends one with', async () => {
    const { g, p } = party();
    g.inPlay = true;
    g.s.gems = 0;
    g.options.input = 'letters';
    p.keys.push(0x50); // P
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(p.log).toMatch(/Peer at What\?/);
    expect(g.s.gems).toBe(0);
    const one = party();
    one.g.inPlay = true;
    one.g.s.gems = 1;
    one.g.options.input = 'letters';
    one.p.keys.push(0x50, K.Space);
    await expect(new U4Play(one.g).run()).rejects.toThrow(/ran out of keys/);
    expect(one.g.s.gems).toBe(0);
    // No gem, no line to choose: A's Peer is grey.
    const grey = party();
    grey.g.inPlay = true;
    grey.g.s.gems = 0;
    grey.p.keys.push(Pad.A);
    await expect(new U4Play(grey.g).run()).rejects.toThrow(/ran out of keys/);
    const line = grey.g.menuShown!.labels.indexOf('Peer at a gem');
    expect(line).toBeGreaterThanOrEqual(0);
    expect(grey.g.menuShown!.enabled[line]).toBe(false);
  });

  it('lets go of the keys already waiting before the map is shown (C_B9EF’s u_kbflush)', async () => {
    const { g, p } = party();
    g.inPlay = true;
    g.s.gems = 1;
    g.options.input = 'letters';
    // FakePlatform's flush lets nothing go: here it does, as a page's would - the P's repeat queued after it.
    p.flushKeys = () => void (p.keys.length = 0);
    p.keys.push(0x50, 0x50);
    let shown = 0;
    p.next = () => (++shown > 1 ? undefined : K.Space);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(g.s.gems).toBe(0);
    // The Space closed the map (the queued P let go), and was no command after it.
    expect(p.log).not.toMatch(/Pass/);
  });

  it('shows a town’s map in a town', async () => {
    const { g, p } = party();
    g.inPlay = true;
    [g.s.x, g.s.y] = data.exe.places[5]; // Britain
    enter(g, () => {});
    g.s.gems = 1;
    const c = canvas(p);
    steps(g, p, [Pad.A, 'Peer at a gem (x1)', Pad.A]);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    // Each square of Britain's 32x32 as its class: the cell at the party's square (1, 15) is the town's floor's.
    const map = g.town!.map;
    const cls = (x: number, y: number): number => (map[y * 32 + x] < 0x80 ? data.exe.items.peer.classes[map[y * 32 + x]] : 5);
    for (const [x, y] of [
      [0, 0],
      [1, 15],
      [16, 16],
      [31, 31],
    ])
      expect(cell(c.dots, x, y).length > 0).toBe(cls(x, y) !== 0);
    expect(c.inverted[0]).toBe(`${(1 + 8) * 4},${(15 + 8) * 4},${(1 + 8) * 4 + 3},${(15 + 8) * 4 + 3}`);
  });

  it('casts View to the same map', async () => {
    const { g, p, said } = party();
    g.s.mixtures[SP.View] = 1;
    let shown = 0;
    const view = { say: (t: string) => void said.push(t), panel: () => {}, draw: () => {}, vision: async () => void shown++ };
    expect(await castSpell(g, view, 0, SP.View)).toBe('cast');
    expect(shown).toBe(1);
    expect(said).not.toContain('Not yet!');
    expect(g.s.mixtures[SP.View]).toBe(0);
    expect(p.log).toBe('');
  });
});
