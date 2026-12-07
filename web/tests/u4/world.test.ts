import { describe, expect, it } from 'vitest';
import { readNpcs, worldTile } from '../../src/u4/data/maps.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { GATE_OPEN, Moons } from '../../src/u4/game/moons.ts';
import {
  awake,
  blockedWords,
  board,
  endTurn,
  HORSE_W,
  move,
  ON_FOOT,
  SHIP_W,
  windTurn,
  xit,
  type MoveWorld,
} from '../../src/u4/game/move.ts';
import { around, layThings, raycast, UNSEEN, worldWindow } from '../../src/u4/game/view.ts';
import { readParty } from '../../src/u4/state/party.ts';
import { u4Files } from './helpers.ts';

const data = loadU4Data(u4Files());
const grass = (): Uint8Array => new Uint8Array(121).fill(0x04);

describe('the view (U4_ANIM.C)', () => {
  it('sees everything on open grass', () => {
    expect([...raycast(grass())].every((t) => t === 0x04)).toBe(true);
  });

  it('sees a mountain, not what lies behind it', () => {
    const map = grass();
    for (let y = 0; y < 11; y++) map[y * 11 + 7] = 0x08; // a wall of mountains two squares east
    const seen = raycast(map);
    expect(seen[5 * 11 + 7]).toBe(0x08);
    expect(seen[5 * 11 + 8]).toBe(UNSEEN);
    expect(seen[5 * 11 + 3]).toBe(0x04); // and all to the west
  });

  it('wraps at the world’s edge', () => {
    const w = worldWindow(data.world, 0, 0);
    expect(w[0]).toBe(worldTile(data.world, 251, 251));
    expect(w[5 * 11 + 5]).toBe(worldTile(data.world, 0, 0));
  });

  it('lays the creatures and the gate on the squares, and knows what is beside the party', () => {
    const map = grass();
    const n = readNpcs(new Uint8Array(256));
    n.tile[0] = 0x80;
    n.x[0] = 101;
    n.y[0] = 100;
    layThings(map, n, 100, 100, { x: 100, y: 99, tile: GATE_OPEN });
    const a = around(map);
    expect([a.east, a.north, a.here]).toEqual([0x80, GATE_OPEN, 0x04]);
  });
});

describe('the moons (C_3A80)', () => {
  const gates = data.exe.moongates;
  it('are AVATAR.EXE’s gates (U4_MAIN2.C D_0814, D_081C)', () => {
    expect(gates.map(([x]) => x)).toEqual([0xe0, 0x60, 0x26, 0x32, 0xa6, 0x68, 0x17, 0xbb]);
    expect(gates.map(([, y]) => y)).toEqual([0x85, 0x66, 0xe0, 0x25, 0x13, 0xc2, 0x7e, 0xa7]);
  });

  it('go through their phases: Trammel each 64 steps, Felucca faster', () => {
    const p = readParty(data.files.get('PARTY.NEW'));
    const m = new Moons({ trammel: 0, felucca: 0 });
    const seen: number[] = [];
    for (let i = 0; i < 512; i++) {
      m.step(p, gates);
      if (!seen.includes(p.trammel)) seen.push(p.trammel);
    }
    expect(seen).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(p.trammel).toBe(0); // round again
  });

  it('open a gate where Trammel stands as it comes into a phase, and close it as it goes', () => {
    const p = readParty(data.files.get('PARTY.NEW'));
    const m = new Moons({ trammel: 0, felucca: 0 });
    const tiles: number[] = [];
    for (let i = 0; i < 64 + 4; i++) {
      m.step(p, gates);
      tiles.push(m.gateTile);
    }
    // Trammel's counter goes up 2 every four steps: at 0x1e (steps 60-63) the gate closes, a tile a step; at 0x20
    // (steps 64-67, the next phase) it opens again where Trammel now stands.
    expect(tiles.slice(59, 63)).toEqual([0x43, 0x42, 0x41, 0x40]);
    expect(tiles.slice(63, 67)).toEqual([0x40, 0x41, 0x42, 0x43]);
    expect([m.gateX, m.gateY]).toEqual(gates[1]);
  });

  it('keep the full moons within reach of a game taken up again, its phases as saved (the pilot’s find, plan 12c)', () => {
    // A game saves the phases alone. Felucca's counter keeps pace with Trammel's at three times its rate, so which gates
    // a gate opens onto rests on the two counters' offset; the PC began both at 0 at every load (U4_ANIM.C D_1665,
    // D_1666), and so always reached the Shrine of Spirituality (both full at gate 4). Every pair a game can save - Felucca
    // up to two phases past three times Trammel's - must keep it, and keep its phases.
    for (let t0 = 0; t0 < 8; t0++)
      for (let d = 0; d < 3; d++) {
        const f0 = (3 * t0 + d) & 7;
        const p = readParty(data.files.get('PARTY.NEW'));
        const m = new Moons({ trammel: t0, felucca: f0 }, gates);
        m.step(p, gates);
        expect([p.trammel, p.felucca]).toEqual([t0, f0]);
        let full = false;
        // The gate goes on as ever: it stands at each gate in turn, opening and closing through its four tiles.
        const stood = new Set<number>();
        const tiles = new Set<number>();
        for (let i = 0; i < 4096; i++) {
          m.step(p, gates);
          stood.add(gates.findIndex(([x, y]) => x === m.gateX && y === m.gateY));
          tiles.add(m.gateTile);
          if (m.trammelPhase === 4 && m.feluccaPhase === 4 && m.gateTile === GATE_OPEN)
            full ||= m.gateX === gates[4][0] && m.gateY === gates[4][1];
        }
        expect(full, `trammel ${t0}, felucca ${f0}`).toBe(true);
        expect([...stood].sort(), `trammel ${t0}, felucca ${f0}`).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
        expect([...tiles].sort(), `trammel ${t0}, felucca ${f0}`).toEqual([0x40, 0x41, 0x42, 0x43]);
      }
  });
});

/** A world of grass around the party at (100, 100), its squares as `map` says. */
function world(map = grass(), changes: Partial<MoveWorld> = {}): MoveWorld & { said: string[] } {
  const p = readParty(data.files.get('PARTY.NEW'));
  p.x = 100;
  p.y = 100;
  p.size = 1;
  const said: string[] = [];
  const w = {
    p,
    npcs: readNpcs(new Uint8Array(256)),
    around: () => around(map),
    wind: 1,
    gallop: false,
    shipX: 0,
    shipY: 0,
    gates: data.exe.moongates,
    rand: () => 1, // never slowed (the slow grounds' chances all fail), the wind never turns
    say: (t: string) => void said.push(t),
    tick: () => {},
    said,
    ...changes,
  };
  return w;
}

describe('going about (U4_MAP.C)', () => {
  it('walks onto grass, and is blocked by water', () => {
    const map = grass();
    map[4 * 11 + 5] = 0x00; // deep water north
    const w = world(map);
    expect(move(w, 'E')).toBe('moved');
    expect([w.p.x, w.p.y]).toEqual([101, 100]);
    expect(move(w, 'N')).toBe('stayed');
    expect(w.said).toEqual(['East', 'North', 'Blocked!']);
  });

  it('leaves a place by any of its four edges, and never wraps inside it', () => {
    for (const [x, y, d] of [
      [0, 15, 'W'],
      [31, 15, 'E'],
      [15, 0, 'N'],
      [15, 31, 'S'],
    ] as const) {
      const w = world(grass(), { inTown: true });
      [w.p.x, w.p.y] = [x, y];
      expect(move(w, d), d).toBe('left');
    }
    const w = world(grass(), { inTown: true });
    [w.p.x, w.p.y] = [15, 15];
    expect(move(w, 'E')).toBe('moved');
  });

  it('wraps at the world’s edge', () => {
    const w = world();
    w.p.x = 255;
    move(w, 'E');
    expect(w.p.x).toBe(0);
  });

  it('enters Lord British’s castle’s middle from the south only', () => {
    const map = grass();
    map[5 * 11 + 5] = 0x0e;
    const w = world(map);
    expect(move(w, 'N')).toBe('stayed'); // from inside it, north is blocked
    expect(w.said.at(-1)).toBe('Blocked!');
  });

  it('turns a ship before it sails, on water, slowed sailing into the wind', () => {
    const water = new Uint8Array(121).fill(0x01);
    const w = world(water);
    w.p.transport = SHIP_W; // facing west
    expect(move(w, 'N')).toBe('stayed');
    expect(w.said.at(-1)).toBe('Turn North!');
    w.wind = 1; // from the north: into it, only one move in four
    w.p.moves = 1;
    expect(move(w, 'N')).toBe('slowed');
    expect(w.said.at(-1)).toBe('Slow progress!');
    w.p.moves = 4;
    expect(move(w, 'N')).toBe('moved');
    expect(w.p.y).toBe(99);
  });

  it('says a step slowed, the party where it stood, its way its own turn in the log before the slow (slowing)', () => {
    const map = grass();
    map[4 * 11 + 5] = 0x07; // hills north: slowed one time in two (C_29EF), every time with rand 1
    let split = 0;
    const w = world(map, { slowing: () => void split++ });
    expect(move(w, 'N')).toBe('slowed');
    expect([w.p.x, w.p.y]).toEqual([100, 100]);
    expect(w.said).toEqual(['North', 'Slow progress!']);
    expect(split).toBe(1);
  });

  it('steps again where a step was slowed, its way unsaid: the slow alone, or the step', () => {
    const map = grass();
    map[4 * 11 + 5] = 0x07;
    let split = 0;
    const w = world(map, { slowing: () => void split++ });
    expect(move(w, 'N', true)).toBe('slowed');
    expect(w.said).toEqual(['Slow progress!']);
    w.rand = () => 0;
    expect(move(w, 'N', true)).toBe('moved');
    expect(w.p.y).toBe(99);
    expect(w.said).toEqual(['Slow progress!']);
    expect(split).toBe(0);
  });

  it('sails again where the wind held the ship, its way unsaid', () => {
    const w = world(new Uint8Array(121).fill(0x01));
    w.p.transport = SHIP_W + 1; // facing north
    w.wind = 1;
    w.p.moves = 1;
    expect(move(w, 'N', true)).toBe('slowed');
    expect(w.said).toEqual(['Slow progress!']);
    w.p.moves = 4;
    expect(move(w, 'N', true)).toBe('moved');
    expect(w.p.y).toBe(99);
    expect(w.said).toEqual(['Slow progress!']);
  });

  it('a gallop slowed on its first step and through on its second has moved', () => {
    const map = grass();
    map[4 * 11 + 5] = 0x07;
    let n = 0;
    const w = world(map, { gallop: true, rand: () => (n++ === 0 ? 1 : 0) });
    w.p.transport = HORSE_W;
    expect(move(w, 'N')).toBe('moved');
    expect(w.p.y).toBe(99);
  });

  it('goes through an open moongate to Felucca’s gate', () => {
    const map = grass();
    map[4 * 11 + 5] = GATE_OPEN;
    const w = world(map);
    w.p.felucca = 3;
    w.p.trammel = 0;
    expect(move(w, 'N')).toBe('moved');
    expect([w.p.x, w.p.y]).toEqual(data.exe.moongates[3]);
  });

  it('gallops two squares a move on a horse at a gallop', () => {
    const w = world();
    w.p.transport = 0x15;
    w.gallop = true;
    move(w, 'W');
    expect([w.p.x, w.p.transport]).toEqual([98, 0x14]); // and turned to face west
  });

  it('boards a ship where it lies, and leaves it there on X-it', () => {
    const map = grass();
    map[5 * 11 + 5] = 0x12; // a ship facing east, under the party
    const w = world(map);
    w.npcs.baseTile[20] = 0x12;
    w.npcs.tile[20] = 0x12;
    w.npcs.x[20] = 100;
    w.npcs.y[20] = 100;
    board(w);
    expect(w.p.transport).toBe(0x12);
    expect(w.npcs.tile[20]).toBe(0);
    expect(w.p.hull).toBe(50); // a ship not the one left: its hull new
    expect(xit(w)).toBe(true);
    expect(w.p.transport).toBe(ON_FOOT);
    expect(w.npcs.baseTile[31]).toBe(0x12); // in the first free place, counting down
    expect(w.said).toEqual(['Board Frigate!', 'X-it']);
  });
});

describe('a turn’s end (C_1C53)', () => {
  it('eats a hundredth of food each, mends mana, counts the move', () => {
    const p = readParty(data.files.get('PARTY.NEW'));
    p.size = 2;
    p.members[0].mp = 0;
    const [food, moves] = [p.food, p.moves];
    endTurn(p, () => 1);
    expect([p.food, p.moves]).toEqual([food - 2, moves + 1]);
    expect(p.members[0].mp).toBe(1);
  });

  it('starves the party with no food, and hurts the poisoned', () => {
    const p = readParty(data.files.get('PARTY.NEW'));
    p.size = 1;
    p.food = 0;
    p.members[0].status = 'P';
    const hp = p.members[0].hp;
    expect(endTurn(p, () => 1).starving).toBe(true);
    expect(p.members[0].hp).toBe(hp - 4);
  });

  it('says the party starves only where hunger hurts someone (the owner’s, 2026-11-27): Story never, Modern above half', () => {
    const fed = (rules: 'classic' | 'story' | 'modern', hp: number) => {
      const p = readParty(data.files.get('PARTY.NEW'));
      p.size = 1;
      p.food = 0;
      Object.assign(p.members[0], { status: 'G', hp, maxHp: 200 });
      return endTurn(p, () => 1, rules).starved;
    };
    expect(fed('classic', 150)).toBe(true);
    expect(fed('story', 150)).toBe(false); // harmless: nothing said
    expect(fed('modern', 150)).toBe(true);
    expect(fed('modern', 100)).toBe(false); // at Modern's floor, half: no harm, nothing said
  });

  it('lets the party act while someone is awake', () => {
    const p = readParty(data.files.get('PARTY.NEW'));
    p.size = 1;
    p.members[0].status = 'S';
    expect(awake(p)).toBe(false);
    p.members[0].status = 'G';
    expect(awake(p)).toBe(true);
  });

  it('turns the wind a quarter one time in 64', () => {
    expect(windTurn(1, () => 0)).toBe(0); // 0 and then 0: one back
    expect(windTurn(1, (m) => (m === 0xfc ? 4 : 0))).toBe(1);
  });
});

describe('Blocked! and what is in the way (move.ts blockedWords; the owner’s, 2026-12-01, 2026-12-06)', () => {
  it('says "Blocked by" the terrain or fitting in Enhanced, each word within the log’s fifteen columns; Retro says 1985’s alone', () => {
    expect(blockedWords(0x08, true)).toBe('Blocked by mountains!');
    expect(blockedWords(0x39, true)).toBe('Blocked by a wall!');
    expect(blockedWords(0x02, true)).toBe('Blocked by shallows!');
    expect(blockedWords(0x61, true)).toBe('Blocked by a sign!');
    expect(blockedWords(0x0d, true)).toBe('Blocked by a castle wall!');
    // The sleeper drawn in a bed, no townsman to talk to (Britain's healer's).
    expect(blockedWords(0x38, true)).toBe('Blocked by someone asleep!');
    expect(blockedWords(0x08, false)).toBe('Blocked!');
    // Anything it cannot name - a person, open ground - is 1985's word alone.
    expect(blockedWords(0x52, true)).toBe('Blocked!');
    expect(blockedWords(0x04, true)).toBe('Blocked!');
    for (let t = 0; t < 0x80; t++)
      for (const word of blockedWords(t, true).split(/\s/)) expect(word.length, t.toString(16)).toBeLessThanOrEqual(15);
  });

  it('names a figure in the way where the caller knows it (a creature, a beast), Enhanced alone', () => {
    expect(blockedWords(0x90, true, 'a rat')).toBe('Blocked by a rat!');
    expect(blockedWords(0x90, false, 'a rat')).toBe('Blocked!');
  });

  it("names Minoc's phantoms and the Lycaeum's dark corner (the owner's, 2026-12-07)", () => {
    expect(blockedWords(0xbd, true)).toBe('Blocked by a phantom!');
    expect(blockedWords(0x7e, true)).toBe('Blocked by darkness!');
  });
});
