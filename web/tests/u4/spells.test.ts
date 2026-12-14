import { beforeEach, describe, expect, it } from 'vitest';
import { worldTile } from '../../src/u4/data/maps.ts';
import { MOUTH_INDEX } from '../../src/u4/game/abyssMouth.ts';
import { castSpell } from '../../src/u4/game/magic.ts';
import { walkable } from '../../src/u4/game/move.ts';
import { enter } from '../../src/u4/game/town.ts';
import { inWindow, windowAt } from '../../src/u4/game/wanderers.ts';
import { steps } from './helpers.ts';
import { data, memoryStore, party, SP } from './magicHelpers.ts';

beforeEach(memoryStore);

const byteOf = (v: number): number => v & 0xff;
const isField = (t: number): boolean => t >= 0x44 && t <= 0x47;

describe('Britannia’s spells', () => {
  it('blinks the party as far as the window allows, onto ground it may stand on', async () => {
    const { g, p, view } = party();
    g.s.mixtures[SP.Blink] = 1;
    let leapt = 0;
    view.leapt = () => void leapt++;
    const w = windowAt(g.s.x, g.s.y);
    view.window = () => w;
    const [x0, y0] = [g.s.x, g.s.y];
    steps(g, p, ['East']);
    expect(await castSpell(g, view, 0, SP.Blink)).toBe('cast');
    expect(g.s.y).toBe(y0);
    expect(g.s.x).toBeGreaterThan(x0);
    expect(walkable(worldTile(g.world, g.s.x, g.s.y))).toBe(true);
    for (let x = g.s.x + 1; x <= w.x * 16 + 31; x++) expect(walkable(worldTile(g.world, x, y0)), `x ${x}`).toBe(false);
    expect([leapt, g.s.members[0].mp, g.s.mixtures[SP.Blink]]).toEqual([1, 35, 0]);
  });

  it('blinks the way asked from a window left behind (the balloon drifted out of it)', async () => {
    const { g, p, view } = party();
    g.s.mixtures[SP.Blink] = 1;
    const stale = windowAt(byteOf(g.s.x - 40), g.s.y); // the party 40 squares east of where the window was read
    view.window = () => stale;
    const x0 = g.s.x;
    steps(g, p, ['East']);
    await castSpell(g, view, 0, SP.Blink);
    expect(g.s.x).toBeGreaterThan(x0);
  });

  it('will not blink aboard ship, nor near the Abyss, its cost paid (Classic)', async () => {
    const ship = party();
    ship.g.options.rules = 'classic';
    ship.g.s.mixtures[SP.Blink] = 1;
    ship.g.s.transport = 0x10;
    await castSpell(ship.g, ship.view, 0, SP.Blink);
    expect(ship.said).toEqual(['Blink!', 'Failed!']);
    expect(ship.g.s.members[0].mp).toBe(35);
    const abyss = party();
    abyss.g.s.mixtures[SP.Blink] = 1;
    [abyss.g.s.x, abyss.g.s.y] = [0xe0, 0xe0];
    steps(abyss.g, abyss.p, ['West']);
    await castSpell(abyss.g, abyss.view, 0, SP.Blink);
    expect(abyss.said).toEqual(['Blink!', 'West', 'Failed!']);
    expect([abyss.g.s.x, abyss.g.s.y]).toEqual([0xe0, 0xe0]);
  });

  it('gates the party to the moongate of the phase asked', async () => {
    // The Apple II's moongate_x and moongate_y (ULT4.s spell_gate), the same as AVATAR.EXE's D_0814, D_081C.
    const apple = [0xe0, 0x60, 0x26, 0x32, 0xa6, 0x68, 0x17, 0xbb].map((x, i) => [x, [0x85, 0x66, 0xe0, 0x25, 0x13, 0xc2, 0x7e, 0xa7][i]]);
    expect(data.exe.moongates).toEqual(apple);
    const { g, p, view } = party();
    g.s.mixtures[SP.Gate] = 1;
    steps(g, p, ['Phase 3']);
    await castSpell(g, view, 0, SP.Gate);
    expect([g.s.x, g.s.y]).toEqual(apple[2]);
    expect(g.s.members[0].mp).toBe(10);
  });

  it('turns the wind to blow from where it is asked', async () => {
    const { g, p, view } = party();
    g.s.mixtures[SP.Winds] = 1;
    let wind = -1;
    view.setWind = (w) => void (wind = w);
    steps(g, p, ['South']);
    await castSpell(g, view, 0, SP.Winds);
    expect(wind).toBe(3); // DIR_S: "Wind South", the balloon carried north
  });

  it('dispels a field beside the party in a town, and in Britannia until the window moves on', async () => {
    // In a town: the first field with a floor beside it the party may stand on, east of it.
    let done = false;
    for (let loc = 1; loc <= 16 && !done; loc++) {
      const { g, p, view } = party();
      g.s.mixtures[SP.Dispel] = 1;
      [g.s.x, g.s.y] = data.exe.places[loc - 1];
      enter(g, () => {});
      const map = g.town!.map;
      for (let i = 0; i < 1024 && !done; i++) {
        const [x, y] = [i % 32, i >> 5];
        if (!isField(map[i]) || x === 0 || !walkable(map[i - 1])) continue;
        [g.s.x, g.s.y] = [x - 1, y];
        steps(g, p, ['East']);
        await castSpell(g, view, 0, SP.Dispel);
        expect(map[i]).toBe(map[i - 1]);
        done = true;
      }
    }
    expect(done).toBe(true);
    // In Britannia: the fire fields by the Abyss - not its mouth's, which Dispel opens in Enhanced (abyssMouth.test.ts).
    const { g, p, view } = party();
    g.s.mixtures[SP.Dispel] = 1;
    let at = -1;
    for (let i = 0; i < 65536 && at < 0; i++) if (i !== MOUTH_INDEX && isField(data.world[i]) && walkable(data.world[i - 1])) at = i;
    [g.s.x, g.s.y] = [(at & 0xff) - 1, at >> 8];
    steps(g, p, ['East']);
    await castSpell(g, view, 0, SP.Dispel);
    expect(g.world[at]).toBe(data.world[at - 1]);
    expect(isField(data.world[at])).toBe(true); // the player's map untouched
    g.restoreWorld((x, y) => inWindow(windowAt(g.s.x, g.s.y), x, y));
    expect(g.world[at]).toBe(data.world[at - 1]); // still in the window
    g.restoreWorld();
    expect(g.world[at]).toBe(data.world[at]);
  });

  it('says Outdoors Only! in a town, Dungeon Only! outside a dungeon - both paid in Classic', async () => {
    const { g, view, said } = party(1, 60);
    g.options.rules = 'classic';
    [g.s.x, g.s.y] = data.exe.places[5];
    enter(g, () => {});
    g.s.mixtures[SP.Winds] = 1;
    g.s.mixtures[SP.Xit] = 1;
    g.s.mixtures[SP.Light] = 1;
    for (const sp of [SP.Winds, SP.Xit, SP.Light]) await castSpell(g, view, 0, sp);
    expect(said).toEqual([
      'Winds!',
      'Outdoors Only!',
      'Failed!',
      'X-it!',
      'Dungeon Only!',
      'Failed!',
      'Light!',
      'Dungeon Only!',
      'Failed!',
    ]);
    expect(g.s.members[0].mp).toBe(60 - 10 - 15 - 5); // the Apple's: paid where it will not work
  });

  it('refuses a spell for its place before anything is spent in Story and Modern, no turn gone', async () => {
    for (const rules of ['story', 'modern'] as const) {
      const { g, view, said } = party(1, 60);
      g.options.rules = rules;
      [g.s.x, g.s.y] = data.exe.places[5];
      enter(g, () => {});
      g.s.mixtures[SP.Winds] = 1;
      g.s.mixtures[SP.Light] = 1;
      const how = [await castSpell(g, view, 0, SP.Winds), await castSpell(g, view, 0, SP.Light)];
      expect([rules, how]).toEqual([rules, ['backed', 'backed']]);
      expect(said).toEqual(['Winds!', 'Outdoors Only!', 'Light!', 'Dungeon Only!']);
      expect([g.s.members[0].mp, g.s.mixtures[SP.Winds], g.s.mixtures[SP.Light]]).toEqual([60, 1, 1]);
    }
  });
});
