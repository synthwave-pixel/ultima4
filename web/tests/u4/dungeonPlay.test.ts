import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { waitsToGoOn } from '../../src/u4/game/codex.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { localSave } from '../../src/game/storage.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { parseU4, restoreU4, serializeU4, ultima4Saves } from '../../src/u4/game/saves.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { DUNGEON_FILES, leaveDungeon } from '../../src/u4/game/dungeon.ts';
import { FakePlatform } from '../helpers.ts';
import { atDungeon, DECEIT, inDungeon } from './dungeonHelpers.ts';
import { steps } from './helpers.ts';
import { pilot } from './dungeonWalk.ts';
import { data, memoryStore } from './magicHelpers.ts';
import { testCorridor } from './remasteredHelpers.ts';

beforeEach(memoryStore);
afterEach(() => useStore());

/** A party below at (3,3) of Deceit's level 1 - made bare corridor, a wall north of it at (3,1) - facing north, lit. */
function below(size = 1): ReturnType<typeof inDungeon> {
  const it = inDungeon(DECEIT, size);
  const s = it.g.s;
  [s.x, s.y, s.z, s.facing, s.flying] = [3, 3, 0, 1, 99];
  it.g.dungeon!.levels[0].fill(0);
  it.g.dungeon!.levels[0][1 * 8 + 3] = 0xf0;
  it.g.options.input = 'controller';
  return it;
}

/** Play from here till the keys run out. */
async function play(it: ReturnType<typeof inDungeon>): Promise<void> {
  await expect(new U4Play(it.g).run()).rejects.toThrow(/ran out of keys/);
}

const count = (log: string, line: string): number => log.split(line).length - 1;

describe('playing below (DNG_main)', () => {
  it('advances, retreats and turns by the d-pad, the turn passing only for a step', async () => {
    const it = below();
    const s = it.g.s;
    const moves = s.moves;
    it.p.keys.push(K.Up, K.Left, K.Right, K.Down, K.Up, K.Up);
    await play(it);
    // Up to (3,2), turned and back, Retreat to (3,3), Up (3,2), Up: Blocked! - four turns passed.
    expect([s.x, s.y, s.facing, s.moves - moves]).toEqual([3, 2, 1, 4]);
    expect(it.p.log).toContain('Turn Left');
    expect(it.p.log).toContain('Blocked!');
  });
  it('offers Klimb or Descend on a ladder, Search first on an orb, Get chest on a chest, Ignite grey with no torch - by controller alone', async () => {
    const it = below();
    const level = it.g.dungeon!.levels[0];
    level[3 * 8 + 3] = 0x70; // an orb
    it.g.s.torches = 0;
    it.p.keys.push(Pad.A);
    await play(it);
    const shown = it.g.menuShown!;
    expect(shown.labels[0]).toBe('Touch (orb)'); // named by its act (the owner's, 2026-11-27)
    expect(shown.enabled[shown.labels.indexOf('Ignite torch')]).toBe(false);
    expect(shown.labels).not.toContain('Climb');
    // A chest: Get chest; a ladder down: Descend, to level 2.
    const chest = below();
    chest.g.dungeon!.levels[0][3 * 8 + 3] = 0x40;
    chest.g.options.rules = 'classic';
    const gold = chest.g.s.gold;
    steps(chest.g, chest.p, [Pad.A, 'Get chest']);
    await play(chest);
    expect(chest.g.dungeon!.levels[0][3 * 8 + 3]).toBe(0);
    expect(chest.g.s.gold).toBeGreaterThanOrEqual(gold);
    const down = below();
    down.g.dungeon!.levels[0][3 * 8 + 3] = 0x20;
    steps(down.g, down.p, [Pad.A, 'Descend']);
    await play(down);
    expect(down.g.s.z).toBe(1);
    // Ignite with a torch, from the menu.
    const torch = below();
    [torch.g.s.torches, torch.g.s.flying] = [1, 0];
    steps(torch.g, torch.p, [Pad.A, 'Ignite torch (x1)']); // the torches held on its line
    await play(torch);
    expect([torch.g.s.torches, torch.g.s.flying]).toEqual([0, 99]); // lit 100, a turn down 1
  });
  it('asks Who opens? in the player’s own words (D_2298), below and in Britannia', async () => {
    const it = below(2);
    it.g.dungeon!.levels[0][3 * 8 + 3] = 0x40;
    const lines = it.g.data.exe.dungeon.lines;
    const was = lines.whoOpens;
    lines.whoOpens = 'Opens it who?'; // the file's words, whatever they are
    try {
      it.g.options.input = 'letters'; // G: 1985's letter, Classic input's (by controller the keyboard is a pad)
      it.p.keys.push(0x47);
      await play(it);
      expect(it.g.menuShown?.title).toBe('Opens it who?');
      const out = below(2);
      leaveDungeon(out.g, () => {});
      out.g.monsters.tile[20] = out.g.monsters.baseTile[20] = 0x3c;
      [out.g.monsters.x[20], out.g.monsters.y[20]] = [out.g.s.x, out.g.s.y];
      out.g.options.input = 'letters';
      out.p.keys.push(0x47);
      await play(out);
      expect(out.g.menuShown?.title).toBe('Opens it who?');
    } finally {
      lines.whoOpens = was;
    }
  });
  it('says Not Here! for 1985’s other letters (a turn) and Bad command for the rest (none), with Classic input', async () => {
    const it = below();
    it.g.options.input = 'letters'; // by controller the keyboard is a pad: keyboardPad.test.ts
    const moves = it.g.s.moves;
    it.p.keys.push(0x41, 0x31);
    await play(it);
    expect(it.p.log).toContain('Not Here!');
    expect(it.p.log).toContain('Bad command');
    expect(it.g.s.moves - moves).toBe(1);
  });
  it('springs a pit once as the party steps onto it, not again as it turns there', async () => {
    const it = below();
    it.g.dungeon!.levels[0][2 * 8 + 3] = 0x88;
    it.g.s.members[0].hp = it.g.s.members[0].maxHp = 900;
    it.p.keys.push(K.Up, K.Left, K.Right, 0x31, K.Left);
    await play(it);
    expect(count(it.p.log, 'Pit!')).toBe(1);
    it.p.keys.push(K.Space);
    await play(it);
    expect(count(it.p.log, 'Pit!')).toBe(2); // a turn passed there: again
  });
  it('draws the view and the border’s DIR and level, the moons and wind gone (Retro)', async () => {
    const it = below();
    it.g.options.tileSet = 'original';
    let fills = 0;
    it.p.draw.fill = () => void fills++;
    it.g.s.z = 0;
    await play(it);
    expect(it.p.rows[23].slice(7, 17).join('')).toBe('DIR: North');
    expect(it.p.rows[0].slice(11, 13).join('')).toBe('L1');
    expect(fills).toBeGreaterThan(0);
  });
  it('never draws the view over a menu’s box', async () => {
    const it = below();
    let fills = 0;
    it.p.draw.fill = (x1, y1) => void (x1 === 8 && y1 === 8 && fills++);
    it.g.covers.set('menu', [8, 8, 100, 100]);
    await play(it);
    expect(fills).toBe(0);
  });
  it('says It’s Dark! each turn with no light', async () => {
    const it = below();
    it.g.s.flying = 0;
    it.p.keys.push(K.Space, K.Space, K.Left);
    await play(it);
    expect(count(it.p.log, "It's Dark!")).toBe(2);
  });
  it('enters Deceit from its square and climbs out again, by controller alone, saved outside', async () => {
    const it = atDungeon(DECEIT);
    it.g.options.input = 'controller';
    steps(it.g, it.p, [Pad.A, 'Enter', Pad.A, 'Climb']);
    const before = localSave.writes;
    await play(it);
    expect([it.g.s.location, it.g.s.x, it.g.s.y]).toEqual([0, ...data.exe.places[DECEIT - 1]]);
    expect(it.p.log).toContain('Enter dungeon!');
    expect(it.p.log).toContain('Leaving...');
    expect(it.g.journal.entered).toContain(DECEIT);
    expect(localSave.writes - before).toBe(3); // the journey's start, outside before going in, and out again
  });
  it('meets a creature and fights it, then plays on', async () => {
    const it = below();
    const n = it.g.monsters;
    [n.tile[1], n.baseTile[1], n.x[1], n.y[1], n.movement[1]] = [0x90, 0x90, 3, 2, 0];
    it.g.dungeon!.levels[0][2 * 8 + 3] = 0x01;
    it.p.keys.push(K.Up);
    await play(it);
    expect(it.p.log).toContain('*** Combat ***');
    expect(it.g.dungeon!.levels[0][2 * 8 + 3]).toBe(0); // the mark gone
  });
  it('dies to a trap and wakes at the castle', async () => {
    const it = below();
    it.g.options.rules = 'classic'; // (Story and Modern leave 1: decision 3)
    it.g.dungeon!.levels[0][2 * 8 + 3] = 0x88;
    it.g.s.members[0].hp = 1;
    it.g.random = () => 20; // the pit's blow: 20
    it.p.keys.push(K.Up);
    await play(it);
    expect([it.g.s.location, it.g.dungeon]).toEqual([1, null]);
    expect(it.g.s.members[0].status).toBe('G');
  });
});

describe('walking by the compass with the whole map up (the port’s, as Ultima V’s)', () => {
  /** A party below (3,3) facing north, the map over the whole view. */
  function compass(map: 'full' | 'small' = 'full') {
    const it = below();
    it.g.options.tileSet = 'original'; // the Retro maps' (the Enhanced screen's compass: levelMap.test.ts)
    it.g.options.dungeonMap = map;
    return it;
  }
  it('faces the way pressed and steps: a turn for the step, the turns free', async () => {
    const it = compass();
    const s = it.g.s;
    const moves = s.moves;
    it.p.keys.push(K.Right, K.Down);
    await play(it);
    // East to (4,3), then south to (4,4): two turns passed.
    expect([s.x, s.y, s.facing, s.moves - moves]).toEqual([4, 4, 3, 2]);
    expect(it.p.log).toContain('Turn Right');
    expect(it.p.log).not.toContain('Blocked!');
  });
  it('turns left a quarter, not right three, and about by two rights', async () => {
    const it = compass();
    const s = it.g.s;
    it.p.keys.push(K.Left);
    await play(it);
    expect([s.x, s.y, s.facing]).toEqual([2, 3, 0]); // west, a step
    expect(count(it.p.log, 'Turn Left')).toBe(1);
    expect(it.p.log).not.toContain('Turn Right');
    const about = compass();
    about.p.keys.push(K.Down);
    await play(about);
    expect([about.g.s.x, about.g.s.y, about.g.s.facing]).toEqual([3, 4, 3]);
    expect(count(about.p.log, 'Turn Right')).toBe(2);
  });
  it('only turns toward a wall, no turn passing and nothing sprung again', async () => {
    const it = compass();
    const s = it.g.s;
    it.g.dungeon!.levels[0][3 * 8 + 2] = 0xf0; // a wall west
    it.g.dungeon!.levels[0][3 * 8 + 3] = 0x88; // the party stands on a pit
    const [moves, hp] = [s.moves, s.members[0].hp];
    it.p.keys.push(K.Left);
    await play(it);
    expect([s.x, s.y, s.facing, s.moves - moves, s.members[0].hp]).toEqual([3, 3, 0, 0, hp]);
    expect(it.p.log).not.toContain('Blocked!');
  });
  it('turns toward something worth a look first, and steps onto it at the next press', async () => {
    const it = compass();
    const s = it.g.s;
    it.g.dungeon!.levels[0][3 * 8 + 4] = 0x10; // a ladder east
    it.p.keys.push(K.Right);
    await play(it);
    expect([s.x, s.facing]).toEqual([3, 2]);
    const again = compass();
    again.g.dungeon!.levels[0][3 * 8 + 4] = 0x10;
    again.p.keys.push(K.Right, K.Right);
    await play(again);
    expect([again.g.s.x, again.g.s.facing]).toEqual([4, 2]);
  });
  it('walks through a secret door it has turned to (1985 walks through them)', async () => {
    const it = compass();
    it.g.dungeon!.levels[0][3 * 8 + 4] = 0xe0;
    it.p.keys.push(K.Right, K.Right);
    await play(it);
    expect([it.g.s.x, it.g.s.facing]).toEqual([4, 2]);
  });
  it('stops short of a creature beside a thing the party stands on, the same whatever the look (the rules are not the view’s)', async () => {
    const stepped = async (here: number, tiles: 'pc-ega' | 'modern-pc'): Promise<number[]> => {
      const it = below();
      Object.assign(it.g.options, { tileSet: 'standard', tiles, dungeonView: 'full' });
      it.g.remastered = tiles === 'modern-pc' ? testCorridor() : null;
      it.g.dungeon!.levels[0][3 * 8 + 3] = here; // a chest, an orb, a fountain, an altar
      it.g.dungeon!.levels[0][3 * 8 + 4] = 0x01; // a rat east
      it.p.keys.push(K.Right);
      await play(it);
      return [it.g.s.x, it.g.s.y, it.g.s.facing, it.g.battle ? 1 : 0];
    };
    for (const here of [0x40, 0x70, 0x90, 0xb0]) {
      expect(await stepped(here, 'pc-ega'), `on ${here.toString(16)}`).toEqual([3, 3, 2, 0]);
      expect(await stepped(here, 'modern-pc'), `on ${here.toString(16)}`).toEqual([3, 3, 2, 0]);
    }
  });
  it('keeps 1985’s keys with the map in the corner: Right turns', async () => {
    const it = compass('small');
    const s = it.g.s;
    it.p.keys.push(K.Right);
    await play(it);
    expect([s.x, s.y, s.facing]).toEqual([3, 3, 2]);
  });
});

describe('a dungeon walked through, by the controller alone', () => {
  /** Each dungeon's stone's altar, and its altar rooms on level 8 (room 15 cells), from its file. */
  const sights = (loc: number): { altar: [number, number, number] | null; rooms: [number, number][] } => {
    const file = data.files.get(`${DUNGEON_FILES[loc - DECEIT]}.DNG`);
    let altar: [number, number, number] | null = null;
    for (let i = 0; i < 512; i++) if (file[i] >> 4 === 0xb && loc < 0x17) altar = [i >> 6, i & 7, (i >> 3) & 7];
    const rooms: [number, number][] = [];
    for (let i = 0; i < 64; i++) if (file[7 * 64 + i] === 0xdf) rooms.push([i & 7, i >> 3]);
    return { altar, rooms };
  };
  for (const remastered of [false, true])
    for (const loc of [0x11, 0x12, 0x13, 0x14, 0x15, 0x16, 0x17])
      it(`walks down ${DUNGEON_FILES[loc - DECEIT]} to its stone and into its altar rooms${remastered ? ' in Remastered’s corridor' : ''}`, async () => {
        const it = atDungeon(loc);
        const g = it.g;
        g.options.input = 'controller';
        // In Remastered the view below is Ultima V's corridor (plan 8e), the map its cells.
        if (remastered) {
          Object.assign(g.options, { tileSet: 'standard', tiles: 'modern-pc' });
          g.remastered = testCorridor();
        }
        const m = g.s.members[0];
        Object.assign(m, { hp: 800, maxHp: 800, str: 50, dex: 50, int: 50, mp: 99, weapon: 15, armour: 7 });
        [g.s.food, g.s.torches] = [9999 * 100, 50];
        g.s.mixtures.fill(0);
        g.s.mixtures[3] = 40; // Dispel
        // A long walk: the rolls of a 32-bit sequence (the helpers' 8-bit one goes round in step with a fight's rounds).
        // The pilot's walk is one seed's: a party of one can die on the way, or be put where it plans no way on, by
        // other rolls (the seed moved on from 12345 when Story and Modern's sleep changed: "Sleep in a fight").
        let seed = 14345 + loc;
        g.random = (lo, hi) => lo + (((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) >>> 16) % (hi - lo + 1));
        const { altar, rooms } = sights(loc);
        const goals = [
          ...(altar ? [{ loc, z: altar[0], x: altar[1], y: altar[2], search: true }] : []),
          ...rooms.map(([x, y]) => ({ loc, z: 7, x, y })),
        ];
        const bit = 1 << (loc - DECEIT);
        const entered = new Set<string>();
        let keys = 0;
        const steer = pilot(g, goals, (goal) => {
          const r = g.battle?.room;
          if (r && r.altar >= 0) entered.add(`${g.s.location},${g.s.x},${g.s.y}`);
          return goal.search ? (g.s.stones & bit) !== 0 : entered.has(`${goal.loc},${goal.x},${goal.y}`);
        });
        steps(g, it.p, [Pad.A, 'Enter']);
        const enter = it.p.next!;
        it.p.next = () => {
          if (g.s.location === 0) return enter();
          if (++keys > 20000) throw new Error('the walk is too long');
          return steer();
        };
        await play(it);
        if (altar) expect(g.s.stones & bit).toBe(bit);
        for (const [x, y] of rooms) expect(entered.has(`${loc},${x},${y}`), `the altar room at (${x},${y})`).toBe(true);
      });
});

describe('the Abyss walked down, by the controller alone (plan 9c)', () => {
  const ABYSS = 0x18;
  /** Each level's first altar, from the file. */
  const altars = (): [number, number, number][] => {
    const file = data.files.get('ABYSS.DNG');
    return Array.from({ length: 8 }, (_, z) => {
      const i = file.subarray(z * 64, z * 64 + 64).indexOf(0xb0);
      return [z, i & 7, i >> 3];
    });
  };
  for (const remastered of [false, true])
    it(`walks down the Abyss from its mouth to its eighth altar, each altar answered${remastered ? ' in Remastered’s corridor (Doom’s walls)' : ''}`, async () => {
      const it = atDungeon(ABYSS);
      const g = it.g;
      g.options.input = 'controller';
      if (remastered) {
        Object.assign(g.options, { tileSet: 'standard', tiles: 'modern-pc' });
        g.remastered = testCorridor();
      }
      const m = g.s.members[0];
      Object.assign(m, { hp: 800, maxHp: 800, str: 50, dex: 50, int: 50, mp: 99, weapon: 15, armour: 7 });
      [g.s.food, g.s.torches, g.s.stones] = [9999 * 100, 50, 0xff];
      g.s.items = (1 << 2) | (1 << 3) | (1 << 4) | (1 << 10) | (1 << 11) | (1 << 12); // the three held and used
      g.s.mixtures.fill(0);
      g.s.mixtures[3] = 40; // Dispel
      // One seed's walk, as the dungeons' above (moved on from 4242 with "Sleep in a fight").
      let seed = 18242;
      g.random = (lo, hi) => lo + (((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) >>> 16) % (hi - lo + 1));
      const virtues = data.exe.names.slice(151, 159);
      const colours = data.exe.items.stoneColours;
      const goals = altars().map(([z, x, y]) => ({ loc: ABYSS, z, x, y, altar: { virtue: virtues[z], colour: colours[z] } }));
      const darkness = data.exe.end.codex.darkness.replace(/\s+/g, '');
      const codex = (): boolean => it.p.log.replace(/\s+/g, '').includes(darkness);
      let keys = 0;
      const steer = pilot(g, goals, (goal) =>
        goal.z === 7 ? codex() : g.s.location === ABYSS && g.dungeon!.levels[goal.z][goal.y * 8 + goal.x] !== 0xb0,
      );
      steps(g, it.p, [Pad.A, 'Enter']);
      const enter = it.p.next!;
      it.p.next = () => {
        if (g.s.location === 0) return enter();
        // The chamber waiting to go on, after its darkness (codex.ts goOn): A, as the tests' scripts press it.
        if (waitsToGoOn(g)) return Pad.A;
        if (++keys > 30000) throw new Error('the walk is too long');
        // The walk is the test, not the fights: the Abyss's rooms would kill a party of one going by, so it is kept whole, its Dispels, Tremors and magic too.
        [m.hp, m.mp, m.status, g.s.mixtures[3], g.s.mixtures[data.exe.spellNames.indexOf('Tremor')]] = [800, 99, 'G', 40, 40];
        return steer();
      };
      await play(it);
      expect(codex()).toBe(true);
      // No Key of Three Parts: the Codex's door sends the party out to the mouth (codex.test takes it from there).
      expect(it.p.log.replace(/\s+/g, '')).toContain(data.exe.end.codex.noKey.replace(/\s+/g, ''));
      expect([g.s.location, g.s.x, g.s.y]).toEqual([0, 0xe9, 0xe9]);
    });
});

describe('saves below (DNGMAP.SAV)', () => {
  it('saves in a dungeon and restores into it, its map and creatures as they were', async () => {
    const it = below();
    const g = it.g;
    g.dungeon!.levels[0][5 * 8 + 5] = 0x40;
    g.dungeon!.levels[0][6 * 8 + 6] = 0x02;
    [g.monsters.tile[1], g.monsters.baseTile[1], g.monsters.x[1], g.monsters.y[1], g.monsters.movement[1]] = [0x94, 0x94, 6, 6, 0];
    const text = JSON.stringify(serializeU4(g));
    const d = parseU4(text);
    expect(d.dngmap).toBeDefined();
    const back = inDungeon(0x13).g; // another game, elsewhere
    restoreU4(back, d);
    expect([back.s.location, back.s.x, back.s.y, back.s.z, back.s.facing]).toEqual([DECEIT, 3, 3, 0, 1]);
    expect(back.dungeon!.levels).toEqual(g.dungeon!.levels);
    expect(back.dungeon!.file).toEqual(g.dungeon!.file);
    expect([back.monsters.tile[1], back.monsters.x[1]]).toEqual([0x94, 6]);
    expect(ultima4Saves.same(d, parseU4(text))).toBe(true);
    // Played on from there: the dungeon's border.
    const p = new FakePlatform();
    const again = new U4Game(back.data, p);
    restoreU4(again, d);
    again.options.tileSet = 'original'; // 1985's border
    await expect(new U4Play(again).run()).rejects.toThrow(/ran out of keys/);
    expect(p.rows[23].slice(7, 17).join('')).toBe('DIR: North');
  });
  it('restores an older save, or one outside, as before; a dungeon without its map read afresh', () => {
    const out = below();
    leaveDungeon(out.g, () => {});
    const d = parseU4(JSON.stringify(serializeU4(out.g)));
    expect(d.dngmap).toBeUndefined();
    const back = inDungeon(0x13).g;
    restoreU4(back, d);
    expect([back.s.location, back.dungeon]).toEqual([0, null]);
    // A save below with no map (a hand-made one): the dungeon's map afresh from its file.
    const old = parseU4(JSON.stringify(serializeU4(below().g)));
    delete old.dngmap;
    const g2 = inDungeon(0x13).g;
    restoreU4(g2, old);
    expect(g2.dungeon!.levels).toEqual(g2.dungeon!.file.levels);
    expect(() => parseU4(JSON.stringify({ ...old, dngmap: 'AAAA' }))).toThrow(/damaged/);
  });
  it('saves on each level reached by a ladder, never in a fight', async () => {
    const it = below();
    it.g.dungeon!.levels[0][3 * 8 + 3] = 0x20;
    it.g.dungeon!.levels[1][3 * 8 + 3] = 0x10;
    steps(it.g, it.p, [Pad.A, 'Descend', Pad.A, 'Climb']);
    const before = localSave.writes;
    await play(it);
    expect(localSave.writes - before).toBe(3); // the journey's start, level 2, level 1
    it.g.battle = { room: null } as never;
    expect(ultima4Saves.canAutosave(it.g)).toBe(false);
    it.g.battle = null;
    expect(ultima4Saves.canAutosave(it.g)).toBe(true);
  });
});
