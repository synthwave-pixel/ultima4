import { describe, expect, it } from 'vitest';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { BALLOON } from '../../src/u4/game/move.ts';
import { closeDoor, descend, enter, jimmy, klimb, open } from '../../src/u4/game/town.ts';
import { FakePlatform } from '../helpers.ts';
import { u4Files } from './helpers.ts';

const data = loadU4Data(u4Files());

/** A game in Britain (or `loc`), the party at (x, y) with `map`'s squares beside it set as given. */
function inTown(loc = 6): { g: U4Game; said: string[]; say: (t: string) => void } {
  const g = new U4Game(data, new FakePlatform());
  [g.s.x, g.s.y] = data.exe.places[loc - 1];
  g.s.size = 1;
  enter(g, () => {});
  const said: string[] = [];
  return { g, said, say: (t) => void said.push(t) };
}
const sq = (g: U4Game, x: number, y: number): number => g.town!.map[y * 32 + x];
const set = (g: U4Game, x: number, y: number, t: number): void => void (g.town!.map[y * 32 + x] = t);

describe('doors (CMD_Open, C_431D, CMD_Jimmy)', () => {
  it('opens a door east or west, and it shuts again after five turns', () => {
    const { g, said, say } = inTown();
    [g.s.x, g.s.y] = [10, 10];
    set(g, 11, 10, 0x3b);
    open(g, 'E', say);
    expect(sq(g, 11, 10)).toBe(0x3e);
    expect(said.at(-1)).toBe('Opened!');
    for (let i = 0; i < 4; i++) closeDoor(g.town!);
    expect(sq(g, 11, 10)).toBe(0x3e);
    closeDoor(g.town!);
    expect(sq(g, 11, 10)).toBe(0x3b);
  });

  it('says Not Here! north and south, as the PC did', () => {
    const { g, said, say } = inTown();
    [g.s.x, g.s.y] = [10, 10];
    set(g, 10, 9, 0x3b);
    open(g, 'N', say);
    expect(sq(g, 10, 9)).toBe(0x3b);
    expect(said.at(-1)).toBe('Not Here!');
  });

  it('says Can’t! of a locked door, and Not Here! where there is none', () => {
    const { g, said, say } = inTown();
    [g.s.x, g.s.y] = [10, 10];
    set(g, 9, 10, 0x3a);
    set(g, 11, 10, 0x3e);
    open(g, 'W', say);
    open(g, 'E', say);
    expect(said.slice(-2)).toEqual(["Can't!", 'Not Here!']);
  });

  it('shuts a door left open at once when another is opened', () => {
    const { g, say } = inTown();
    [g.s.x, g.s.y] = [10, 10];
    set(g, 11, 10, 0x3b);
    set(g, 9, 10, 0x3b);
    open(g, 'E', say);
    open(g, 'W', say);
    expect([sq(g, 11, 10), sq(g, 9, 10)]).toEqual([0x3b, 0x3e]);
  });

  it('jimmies a locked door with a key, and says No keys left! without', () => {
    const { g, said, say } = inTown();
    [g.s.x, g.s.y] = [10, 10];
    set(g, 11, 10, 0x3a);
    g.s.keys = 1;
    jimmy(g, 'E', say);
    expect([sq(g, 11, 10), g.s.keys]).toEqual([0x3b, 0]);
    set(g, 11, 10, 0x3a);
    jimmy(g, 'E', say);
    expect(sq(g, 11, 10)).toBe(0x3a);
    expect(said.at(-1)).toBe('No keys left!');
  });

  it('says Not Here! opening outside a place', () => {
    const g = new U4Game(data, new FakePlatform());
    const said: string[] = [];
    open(g, 'E', (t) => said.push(t));
    expect(said).toEqual(['Open; Not Here!']);
  });
});

describe('Lord British’s castle’s floors (CMD_Klimb, CMD_Descend)', () => {
  /** The castle's first floor, the party on a ladder up (0x1B) or down (0x1C). */
  function onLadder(tile: number): ReturnType<typeof inTown> {
    const t = inTown(1);
    [t.g.s.x, t.g.s.y] = [3, 3];
    set(t.g, 3, 3, tile);
    return t;
  }

  it('climbs to the second floor on the ladder up, keeping the party’s square', () => {
    const { g, said, say } = onLadder(0x1b);
    klimb(g, say);
    expect([g.town?.floor, g.s.x, g.s.y]).toEqual([2, 3, 3]);
    expect(said.at(-1)).toBe('Climb to second floor!');
    expect(g.monsters.baseTile.includes(0x5e)).toBe(true); // Lord British, upstairs
  });

  it('goes down again on the ladder down', () => {
    const { g, said, say } = onLadder(0x1b);
    klimb(g, say);
    set(g, 3, 3, 0x1c);
    descend(g, say);
    expect([g.town?.floor, g.s.x, g.s.y]).toEqual([1, 3, 3]);
    expect(said.at(-1)).toBe('Descend to first floor!');
  });

  it('climbs only on foot, and says What? off a ladder', () => {
    const { g, said, say } = onLadder(0x1b);
    g.s.transport = 0x14;
    klimb(g, say);
    expect(said.at(-1)).toBe('Climb Only on foot!');
    g.s.transport = 0x1f;
    set(g, 3, 3, 0x3e);
    klimb(g, say);
    expect(said.at(-1)).toBe('Climb What?');
  });

  it('goes down the ladder on the second row into the depths: Hythloth (dungeon.ts intoHythloth)', () => {
    const { g, said, say } = onLadder(0x1c);
    g.s.y = 2;
    set(g, 3, 2, 0x1c);
    descend(g, say);
    expect([g.s.location, g.s.x, g.s.y]).toEqual([0x17, 5, 5]);
    expect(said.at(-1)).toBe('Descend into the depths!');
  });

  it('takes the balloon up and down in Britannia', () => {
    const g = new U4Game(data, new FakePlatform());
    const said: string[] = [];
    const say = (t: string): void => void said.push(t);
    g.s.transport = BALLOON;
    g.s.flying = 0;
    [g.s.x, g.s.y] = [86, 109]; // grass below Castle Britannia
    klimb(g, say);
    expect([g.s.flying, said.at(-1)]).toEqual([1, 'Climb altitude']);
    descend(g, say);
    expect([g.s.flying, said.at(-1)]).toEqual([0, 'Land Balloon']);
  });
});
