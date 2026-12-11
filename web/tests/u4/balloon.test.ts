import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { worldTile } from '../../src/u4/data/maps.ts';
import { attackAt, trollAt } from '../../src/u4/game/attack.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { descend, enter, leave } from '../../src/u4/game/town.ts';
import { data, memoryStore, party } from './magicHelpers.ts';

beforeEach(memoryStore);
afterEach(() => useStore());

const BALLOON = 0x18;
const GRASS = 0x04;
const BRIDGE = 0x17;

/** The first square of `tile` in Britannia whose neighbour east is grass, and (`south`) the two below it `tile` too. */
function find(tile: number, south = false): [number, number] {
  const is = (x: number, y: number): boolean => worldTile(data.world, x, y) === tile;
  for (let y = 1; y < 250; y++)
    for (let x = 1; x < 255; x++)
      if (is(x, y) && worldTile(data.world, x + 1, y) === GRASS && (!south || (is(x, y + 1) && is(x, y + 2)))) return [x, y];
  throw new Error(`no ${tile}`);
}

/** A party of one on grass below Castle Britannia, a balloon on its square; the rolls fixed (no wind's turn, no creature). */
function withBalloon(): ReturnType<typeof party> {
  const f = party();
  const n = f.g.monsters;
  [n.tile[20], n.baseTile[20], n.x[20], n.y[20]] = [BALLOON, BALLOON, f.g.s.x, f.g.s.y];
  f.g.random = () => 0x11;
  f.g.inPlay = true;
  f.g.options.input = 'letters';
  return f;
}

describe('the balloon (CMD_Board, CMD_Klimb, CMD_Descend, C_3C08)', () => {
  it("says Drift for a Pass aloft, folded as a move; Pass on the ground (the owner's, 2026-12-11)", async () => {
    const { g, p } = withBalloon();
    p.keys.push(0x42, K.Space, 0x4b, K.Space, K.Space, K.Space);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    const log = p.log.replace(/\s+/g, ' ');
    expect(log).toMatch(/Board Balloon!.*Pass.*Climb altitude.*Drift.*Drift.*Drift/);
    expect(log.slice(log.indexOf('Climb altitude'))).not.toMatch(/Pass/);
  });
  it('tips "Climb to take off!" the first time it is boarded, in Story and Modern alone (the owner\'s, 2026-12-11)', async () => {
    const board = async (rules: 'classic' | 'story' | 'modern', given = false): Promise<string> => {
      const { g, p } = withBalloon();
      g.options.rules = rules;
      if (given) g.tipsShown.add('balloon');
      p.keys.push(0x42);
      await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
      expect(g.s.transport).toBe(BALLOON);
      if (rules !== 'classic' && !given) expect(g.tipsShown.has('balloon')).toBe(true);
      return p.log.replace(/\s+/g, ' ');
    };
    expect(await board('modern')).toMatch(/Board Balloon!.*Tip: Climb to take off!/);
    expect(await board('story')).toMatch(/Tip: Climb to take off!/);
    expect(await board('modern', true)).not.toMatch(/Tip:/);
    expect(await board('classic')).not.toMatch(/Tip:/);
  });
  it('boards, climbs, drifts with the wind a square a turn, and lands on grass alone', async () => {
    const { g, p } = withBalloon();
    const [x, y] = [g.s.x, g.s.y];
    // B, K, two passes: the wind from the north (the play's first) carries it south a square at each of the clock's
    // ticks once aloft (t_callback: three before the keys run out), each a move as well as the turn's own.
    p.keys.push(0x42, 0x4b, K.Space, K.Space);
    const moves = g.s.moves;
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(p.log.replace(/\s+/g, ' ')).toMatch(/Board Balloon!.*Climb altitude/);
    expect([g.s.transport, g.s.flying]).toEqual([BALLOON, 1]);
    expect([g.s.x, g.s.y]).toEqual([x, y + 3]);
    expect(g.s.moves).toBe(moves + 4 + 3);
    expect(g.monsters.baseTile[20]).toBe(0); // taken aboard
    // Landing: on grass alone (CMD_Descend: "Not Here!" elsewhere; "Already Landed!").
    const said: string[] = [];
    const say = (t: string): void => void said.push(t);
    [g.s.x, g.s.y] = find(0x01); // water
    descend(g, say);
    expect([said.at(-1), g.s.flying]).toEqual(['Land Balloon\nNot Here!', 1]);
    [g.s.x, g.s.y] = [x, y];
    descend(g, say);
    expect([said.at(-1), g.s.flying]).toEqual(['Land Balloon', 0]);
    descend(g, say);
    expect(said.at(-1)).toBe('Land Balloon\nAlready Landed!');
  });

  it('meets no creature, hazard or troll aloft', async () => {
    const { g, p } = withBalloon();
    [g.s.transport, g.s.flying] = [BALLOON, 1];
    g.monsters.baseTile[20] = g.monsters.tile[20] = 0;
    // An orc beside the party: it neither moves nor fights while the balloon is aloft (C_1C53: f_1dc).
    const n = g.monsters;
    const [ox, oy] = [g.s.x + 1, g.s.y];
    [n.tile[0], n.baseTile[0], n.x[0], n.y[0]] = [0xc0, 0xc0, ox, oy];
    p.keys.push(K.Space, K.Space);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(p.log).not.toMatch(/Combat/);
    expect([n.x[0], n.y[0]]).toEqual([ox, oy]);
    // No trolls under a bridge aloft (the remaster's fix), as on one landed (the owner's).
    [g.s.x, g.s.y] = find(BRIDGE);
    g.random = () => 0;
    expect(trollAt(g)).toBe(false);
    g.s.flying = 0;
    expect(trollAt(g)).toBe(true);
    // Nor an attack from aloft (CMD_Attack: "Drift Only!").
    g.s.flying = 1;
    const said: string[] = [];
    expect(attackAt(g, 'E', (t) => void said.push(t))).toBeNull();
    expect(said).toEqual(['Drift Only!']);
  });

  it('leaves a balloon by Hythloth’s mouth', () => {
    const { g } = party();
    [g.s.x, g.s.y] = data.exe.places[5];
    enter(g, () => {});
    // Out of a place onto Hythloth's square (C_2747: the dungeon's way out, plan 7): the balloon at (0xE9, 0xF2).
    [g.s.outX, g.s.outY] = [0xef, 0xf0];
    leave(g, () => {});
    const n = g.monsters;
    expect([n.baseTile[31], n.x[31], n.y[31]]).toEqual([BALLOON, 0xe9, 0xf2]);
    expect(data.exe.places[22]).toEqual([0xef, 0xf0]); // Hythloth's (place 23)
    expect(g.s.flying).toBe(0);
  });

  it('will not enter a place from the balloon', () => {
    const { g } = party();
    [g.s.x, g.s.y] = data.exe.places[5];
    [g.s.transport, g.s.flying] = [BALLOON, 0];
    const said: string[] = [];
    expect(enter(g, (t) => void said.push(t))).toBe(false);
    expect(said).toEqual(['Enter What?']);
    expect(g.s.location).toBe(0);
  });

  it('greys Land off grass', async () => {
    // (Aloft, the clock's two ticks before the first key carry it two squares south: the squares below alike.)
    for (const [at, on] of [
      [find(0x01, true), false],
      [find(GRASS, true), true],
    ] as const) {
      const { g, p } = withBalloon();
      g.options.input = 'controller';
      [g.s.transport, g.s.flying] = [BALLOON, 1];
      [g.s.x, g.s.y] = at;
      p.keys.push(Pad.A);
      await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
      const menu = g.menuShown!;
      expect(menu.enabled[menu.labels.indexOf('Land balloon')]).toBe(on);
    }
  });
});
