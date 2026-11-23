import { describe, expect, it } from 'vitest';
import { readNpcs } from '../../src/u4/data/maps.ts';
import type { EffectName } from '../../src/u4/audio/soundMap.ts';
import { attackAt } from '../../src/u4/game/attack.ts';
import { raised } from '../../src/u4/game/death.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { GATE_OPEN } from '../../src/u4/game/moons.ts';
import { HORSE_E, move, ON_FOOT, SHIP_W, type MoveWorld } from '../../src/u4/game/move.ts';
import { moveSounds } from '../../src/u4/game/sounding.ts';
import { descend, enter, open } from '../../src/u4/game/town.ts';
import { around } from '../../src/u4/game/view.ts';
import { fire, hazards } from '../../src/u4/game/wanderers.ts';
import { readParty } from '../../src/u4/state/party.ts';
import { FakePlatform } from '../helpers.ts';
import { data, party } from './magicHelpers.ts';

/** Ultima IV's effects in Britannia, its towns and at sea (plan 11b): each event plays its map entry. */

/** A game whose sound records each effect asked for by name (and its argument), and each inversion of the view. */
function heard(g: U4Game, p: FakePlatform): { calls: [string, number | undefined][]; drawn: string[] } {
  const calls: [string, number | undefined][] = [];
  const drawn: string[] = [];
  p.sound.named = (name, arg) => (calls.push([name, arg]), drawn.push(`sound ${name}`), Promise.resolve());
  p.draw.invert = () => void drawn.push('invert');
  void g;
  return { calls, drawn };
}
const names = (calls: [string, number | undefined][]): string[] => calls.map(([n]) => n);

/** A world of grass about the party at (100, 100), the squares beside it as given; the sounds a move asked for kept. */
function world(
  sides: Partial<Record<'north' | 'east', number>> = {},
  changes: Partial<MoveWorld> = {},
): MoveWorld & { asked: EffectName[] } {
  const p = readParty(data.files.get('PARTY.NEW'));
  [p.x, p.y, p.size] = [100, 100, 1];
  const map = new Uint8Array(121).fill(0x04);
  if (sides.north !== undefined) map[4 * 11 + 5] = sides.north;
  if (sides.east !== undefined) map[5 * 11 + 6] = sides.east;
  const asked: EffectName[] = [];
  return {
    p,
    npcs: readNpcs(new Uint8Array(256)),
    around: () => around(map),
    wind: 1,
    gallop: false,
    shipX: 0,
    shipY: 0,
    gates: data.exe.moongates,
    rand: () => 1,
    say: () => {},
    tick: () => {},
    effect: (name) => void asked.push(name),
    asked,
    ...changes,
  };
}

describe('a move’s sounds (move.ts, U4_MAP.C)', () => {
  it('clicks twice for a step on foot: the command’s and the step’s', () => {
    const w = world();
    expect(move(w, 'E')).toBe('moved');
    expect(w.asked).toEqual(['footstep', 'footstep']);
  });

  it('clicks four times for a gallop, as hooves', () => {
    const w = world({}, { gallop: true });
    w.p.transport = HORSE_E;
    move(w, 'E');
    expect(w.asked).toEqual(['hoofstep', 'hoofstep', 'hoofstep', 'hoofstep']);
  });

  it('clicks the command, then buzzes Blocked!', () => {
    const w = world({ east: 0x08 });
    move(w, 'E');
    expect(w.asked).toEqual(['footstep', 'blocked']);
  });

  it('sails in silence, but buzzes a ship Blocked!', () => {
    const w = world({ north: 0x04 });
    w.p.transport = SHIP_W + 1;
    move(w, 'N');
    expect(w.asked).toEqual(['blocked']);
    const sea = world({ north: 0x00 });
    sea.p.transport = SHIP_W + 1;
    move(sea, 'N');
    expect(sea.asked).toEqual([]);
  });

  it('warbles a gate stepped into', () => {
    const w = world({ east: GATE_OPEN });
    w.p.transport = ON_FOOT;
    [w.p.trammel, w.p.felucca] = [0, 1];
    move(w, 'E');
    expect(w.asked).toEqual(['footstep', 'footstep', 'moongate']);
  });
});

describe('moveSounds (play.ts’s, after a move)', () => {
  it('plays a run of the same clicks as one sound of so many', async () => {
    const { g, p } = party();
    const { calls } = heard(g, p);
    await moveSounds(g, ['footstep', 'footstep', 'blocked'], () => {});
    expect(calls).toEqual([
      ['footstep', 2],
      ['blocked', 1],
    ]);
  });

  it('flashes the gate’s warble over the view as it stood, then over the far gate’s (Retro)', async () => {
    const { g, p } = party();
    g.options.tileSet = 'original'; // Enhanced's gate: flashes.test.ts
    const { drawn } = heard(g, p);
    await moveSounds(g, ['footstep', 'footstep', 'moongate'], () => void drawn.push('redraw'));
    expect(drawn).toEqual(['sound footstep', 'invert', 'sound moongate', 'invert', 'redraw', 'invert', 'sound moongate', 'invert']);
  });

  it('asks nothing with the effects off, and still flashes and redraws (Retro)', async () => {
    const { g, p } = party();
    g.options.tileSet = 'original';
    const { calls, drawn } = heard(g, p);
    g.soundOff = true;
    await moveSounds(g, ['footstep', 'moongate'], () => void drawn.push('redraw'));
    expect(calls).toEqual([]);
    expect(drawn).toEqual(['invert', 'invert', 'redraw', 'invert', 'invert']);
  });
});

describe('at sea (wanderers.ts)', () => {
  it('fires the cannon across the bows, and refuses a shot ahead', () => {
    const { g, p } = party();
    const { calls } = heard(g, p);
    g.s.transport = SHIP_W; // facing west: its broadsides north and south
    fire(g, 'W', () => {});
    fire(g, 'N', () => {});
    expect(names(calls)).toEqual(['broadsidesOnly', 'cannon']);
  });

  it('holds the whirlpool’s drowning, then everyone struck and shaken, in order', async () => {
    const { g, p } = party();
    const { calls } = heard(g, p);
    g.s.transport = SHIP_W;
    const n = g.monsters;
    [n.baseTile[0], n.tile[0], n.x[0], n.y[0]] = [0x8c, 0x8c, g.s.x, g.s.y];
    hazards(g, () => {});
    await g.sounding;
    expect(names(calls)).toEqual(['whirlpool', 'partyHit', 'shakeClicks']);
  });

  it('strikes four times for a twister', async () => {
    const { g, p } = party();
    const { calls } = heard(g, p);
    const n = g.monsters;
    [n.baseTile[0], n.tile[0], n.x[0], n.y[0]] = [0x8e, 0x8e, g.s.x, g.s.y];
    hazards(g, () => {});
    await g.sounding;
    expect(names(calls)).toEqual(['twister', ...Array<string[]>(4).fill(['partyHit', 'shakeClicks']).flat()]);
  });

  it('holds nothing with the effects off', async () => {
    const { g, p } = party();
    const { calls } = heard(g, p);
    g.soundOff = true;
    const n = g.monsters;
    [n.baseTile[0], n.tile[0], n.x[0], n.y[0]] = [0x8c, 0x8c, g.s.x, g.s.y];
    hazards(g, () => {});
    await g.sounding;
    expect(calls).toEqual([]);
  });
});

describe('in a town (town.ts, attack.ts, death.ts)', () => {
  function inTown(): { g: U4Game; calls: [string, number | undefined][] } {
    const p = new FakePlatform();
    const g = new U4Game(data, p);
    [g.s.x, g.s.y] = data.exe.places[5];
    g.s.size = 1;
    enter(g, () => {});
    return { g, calls: heard(g, p).calls };
  }

  it('opens a door with the suites’ creak (1985: none)', () => {
    const { g, calls } = inTown();
    [g.s.x, g.s.y] = [10, 10];
    g.town!.map[10 * 32 + 11] = 0x3b;
    open(g, 'E', () => {});
    expect(names(calls)).toEqual(['doorOpen']);
  });

  it('sounds the alarm once as the guards turn on the party', () => {
    const { g, calls } = inTown();
    const n = g.monsters;
    [n.baseTile[0], n.tile[0], n.x[0], n.y[0]] = [0x50, 0x50, g.s.x + 1, g.s.y];
    attackAt(g, 'E', () => {});
    attackAt(g, 'E', () => {});
    expect(names(calls).filter((c) => c === 'alarm')).toEqual(['alarm']);
  });

  it('buzzes a balloon that cannot land, and sounds the party’s death', () => {
    const { g, p } = party();
    const { calls } = heard(g, p);
    g.s.transport = 0x18;
    g.s.flying = 1;
    g.world[g.s.y * 256 + g.s.x] = 0x06; // forest
    descend(g, () => {});
    raised(g, () => {});
    expect(names(calls)).toEqual(['landHere', 'partyDeath']);
  });
});
