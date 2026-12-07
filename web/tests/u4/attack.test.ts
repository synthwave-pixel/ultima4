import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { useSaves } from '../../src/game/saveCodec.ts';
import { worldTile } from '../../src/u4/data/maps.ts';
import { attackAt, trollAt } from '../../src/u4/game/attack.ts';
import { notEvil } from '../../src/u4/game/blows.ts';
import { attackDir, fight, strikeFoe } from '../../src/u4/game/combat.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { ultima4Saves } from '../../src/u4/game/saves.ts';
import { enter } from '../../src/u4/game/town.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { FakePlatform } from '../helpers.ts';
import { field } from './fightHelpers.ts';
import { steps, u4Files } from './helpers.ts';

const data = loadU4Data(u4Files());
beforeAll(() => useLexicon(u4Lexicon(data)));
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

const ORC = 0xc0;
const GUARD = 0x50;
const COMPASSION = 1;
const JUSTICE = 3;
const HONOR = 5;

/** A party of one on grass in Britannia, an orc east of it in slot 0. */
function outdoors(): { g: U4Game; p: FakePlatform } {
  const p = new FakePlatform();
  const g = new U4Game(data, p);
  g.options.input = 'controller';
  g.s.size = 1;
  Object.assign(g.s.members[0], { status: 'G', hp: 100, maxHp: 100, dex: 50, str: 20 });
  let at = -1;
  for (let i = 0; i < 256 * 256 && at < 0; i++) {
    const [x, y] = [i & 0xff, i >> 8];
    if (x < 250 && worldTile(data.world, x, y) === 0x04 && worldTile(data.world, x + 1, y) === 0x04) at = i;
  }
  [g.s.x, g.s.y] = [at & 0xff, at >> 8];
  const n = g.monsters;
  n.tile[0] = n.baseTile[0] = ORC;
  [n.x[0], n.y[0], n.prevX[0], n.prevY[0]] = [g.s.x + 1, g.s.y, g.s.x + 1, g.s.y];
  return { g, p };
}

/** A party of one in Britain, beside townsman `n` (east). */
function inBritain(n: number): { g: U4Game; p: FakePlatform; slot: number } {
  const p = new FakePlatform();
  const g = new U4Game(data, p);
  g.options.input = 'controller';
  g.s.size = 1;
  g.s.karma = Array<number>(8).fill(50);
  [g.s.x, g.s.y] = data.exe.places[5];
  enter(g, () => {});
  for (let i = 0; i < 32; i++) g.monsters.movement[i] = 0;
  const slot = g.monsters.talk.indexOf(n);
  [g.s.x, g.s.y] = [g.monsters.x[slot] - 1, g.monsters.y[slot]];
  return { g, p, slot };
}

describe('attacking (CMD_Attack)', () => {
  it('attacks a creature beside the party from the A menu and the keyboard’s A', async () => {
    const pad = outdoors();
    steps(pad.g, pad.p, [Pad.A, 'Attack (east)']);
    await expect(new U4Play(pad.g).run()).rejects.toThrow(/ran out of keys/);
    expect(pad.p.log).toMatch(/\*\*\* Combat \*\*\*/);
    expect(pad.g.monsters.baseTile[0]).toBe(0); // C_7DFE: taken off the map
    const keys = outdoors();
    keys.g.options.input = 'letters';
    keys.p.keys.push(0x41, K.Right);
    await expect(new U4Play(keys.g).run()).rejects.toThrow(/ran out of keys/);
    expect(keys.p.log).toMatch(/\*\*\* Combat \*\*\*/);
  });

  it('names an attack that costs karma Attack!, never a plain Attack', async () => {
    const town = inBritain(14);
    steps(town.g, town.p, [Pad.A, 'Attack! (east)']);
    await expect(new U4Play(town.g).run()).rejects.toThrow(/ran out of keys/);
    expect(town.p.log).toMatch(/\*\*\* Combat \*\*\*/);
    const rat = outdoors();
    const RAT = 0x90;
    expect(notEvil(RAT)).toBe(true);
    rat.g.monsters.tile[0] = rat.g.monsters.baseTile[0] = RAT; // not evil: attacked at a cost
    steps(rat.g, rat.p, [Pad.A, 'Attack! (east)']);
    await expect(new U4Play(rat.g).run()).rejects.toThrow(/ran out of keys/);
    expect(rat.p.log).toMatch(/\*\*\* Combat \*\*\*/);
  });

  it('says Nothing to Attack! where nothing stands, and Drift only aloft', () => {
    const { g } = outdoors();
    const said: string[] = [];
    expect(attackAt(g, 'W', (t) => said.push(t))).toBeNull();
    expect(said).toContain('Nothing to Attack!');
    g.s.transport = 0x18;
    g.s.flying = 1;
    expect(attackAt(g, 'E', (t) => said.push(t))).toBeNull();
    expect(said).toContain('Drift Only!');
  });

  it('turns every guard on the party when it attacks in a town', () => {
    const { g, slot } = inBritain(14);
    expect(attackAt(g, 'E', () => {})).toBe(slot);
    const n = g.monsters;
    for (let i = 0; i < 32; i++)
      if (n.baseTile[i] === GUARD) {
        expect(n.movement[i]).toBe(0xff);
        expect(n.talk[i]).toBe(0);
      }
  });

  it('costs compassion 5, justice 3 and honor 3 for attacking the innocent', () => {
    const { g } = inBritain(14);
    attackAt(g, 'E', () => {});
    expect([g.s.karma[COMPASSION], g.s.karma[JUSTICE], g.s.karma[HONOR]]).toEqual([45, 47, 47]);
    const orc = outdoors();
    orc.g.s.karma = Array<number>(8).fill(50);
    attackAt(orc.g, 'E', () => {});
    expect(orc.g.s.karma[COMPASSION]).toBe(50); // an evil creature: no cost
  });

  it('fights a townsman who comes at the party', async () => {
    const { g, p } = inBritain(14);
    const n = g.monsters;
    n.baseTile[3] = n.tile[3] = GUARD;
    [n.x[3], n.y[3], n.movement[3]] = [g.s.x, g.s.y + 1, 0xff];
    p.keys.push(K.Space);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(p.log).toMatch(/Attacked by\s+Guard/);
    expect(p.log).toMatch(/\*\*\* Combat \*\*\*/);
    expect(n.baseTile[3]).toBe(0);
  });

  it('never attacks a chest, nor talks to one a fight left (the remaster’s fixes)', async () => {
    const { g, slot } = inBritain(14);
    const n = g.monsters;
    // A fight won here: the townsman's place a chest, its talk gone.
    [n.baseTile[slot], n.tile[slot], n.talk[slot]] = [0x3c, 0x3c, 0];
    const said: string[] = [];
    expect(attackAt(g, 'E', (t) => said.push(t))).toBeNull();
    expect(said).toContain('Nothing to Attack!');
    const { talkTo } = await import('../../src/u4/game/talk.ts');
    const p = g.p as FakePlatform;
    await talkTo(g, 'E');
    // Enhanced answers with what Look sees (the owner's, 2026-12-07): a chest, not a phantom.
    expect(p.log.replace(/\s+/g, ' ')).toMatch(/You see a chest\./);
    expect(p.log).not.toMatch(/Funny/);
  });

  it('meets a troll on a bridge, but not from the balloon in the air', () => {
    const { g } = outdoors();
    let bridge = -1;
    for (let i = 0; i < 256 * 256 && bridge < 0; i++) if (worldTile(data.world, i & 0xff, i >> 8) === 0x17) bridge = i;
    [g.s.x, g.s.y] = [bridge & 0xff, bridge >> 8];
    g.random = () => 8; // 8 & 7: the troll's roll
    expect(trollAt(g)).toBe(true);
    g.random = () => 9;
    expect(trollAt(g)).toBe(false);
    g.random = () => 8;
    g.s.transport = 0x18;
    g.s.flying = 1;
    expect(trollAt(g)).toBe(false); // the remaster's fix: none come at a balloon aloft
    g.s.flying = 0;
    expect(trollAt(g)).toBe(true); // landed on the bridge, the party aboard: the trolls come (the owner's)
  });

  it('can flee Lord British, and no blow kills him', async () => {
    const { g, p, b, view, said } = field([[3, 5]], 1, 6, 0x5e);
    strikeFoe(g, view, 0, 0, 250);
    expect(b.foes[0]).not.toBeNull();
    await attackDir(g, view, 0, 'E');
    expect(b.foes[0]).not.toBeNull();
    b.party[0] = { x: 0, y: 5, prevX: 0, prevY: 5 };
    p.keys.push(K.Left);
    expect(await fight(g, view)).toBe('fled');
    expect(said.some((t) => /Killed/.test(t))).toBe(false);
  });
});
