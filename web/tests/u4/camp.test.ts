import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { readCombatMap } from '../../src/u4/data/combatMaps.ts';
import { holeUp, type CampView } from '../../src/u4/game/camp.ts';
import { manaCap } from '../../src/u4/game/move.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { enter } from '../../src/u4/game/town.ts';
import { steps } from './helpers.ts';
import { data, memoryStore, party } from './magicHelpers.ts';

beforeEach(memoryStore);
afterEach(() => useStore());

const CAMP = readCombatMap(data.files.get('CAMP.CON'));
const SLEEPER = 0x38;

/**
 * The game's rolls: `first` in order, then a sequence that goes round (a fight's foes placed in empty slots: a
 * constant would never find one).
 */
function rolls(first: number[]): (lo: number, hi: number) => number {
  let i = 0;
  let seed = 7;
  return () => {
    if (i < first.length) return first[i++];
    seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
    return (seed >>> 16) & 0xff;
  };
}

/** A party of four in Britannia, worn: a sleeper, one poisoned, one dead; and a camp's view keeping what it shows. */
function worn(): {
  g: ReturnType<typeof party>['g'];
  p: ReturnType<typeof party>['p'];
  said: string[];
  shown: (Uint8Array | null)[];
  view: CampView;
} {
  const { g, p, said } = party(4);
  g.options.rules = 'classic'; // 1985's one-turn camp (Story's and Modern's timed one: campWait.test)
  const s = g.s;
  s.members.slice(0, 4).forEach((m, i) => Object.assign(m, { hp: 10 + i, maxHp: 200, mp: 0, int: 20, cls: i }));
  s.members[1].status = 'S';
  s.members[2].status = 'P';
  s.members[3].status = 'D';
  s.members[3].hp = 0;
  s.moves = 1234;
  s.lastCamp = 0;
  const shown: (Uint8Array | null)[] = [];
  const view: CampView = {
    say: (t) => void said.push(t),
    panel: () => {},
    show: (tiles) => void shown.push(tiles),
    combat: { draw: () => {}, say: (t) => void said.push(t), idle: () => {}, panel: () => {} },
  };
  return { g, p, said, shown, view };
}

/** BCD's 0x77 masked roll as the Apple II adds it: its tens and units digits (0-7 each). */
const bcd = (r: number): number => ((r & 0x70) >> 4) * 10 + (r & 7);

describe('Hole up (CMD_HoleUp)', () => {
  it('camps by controller alone: the party asleep on CAMP.CON, healed, magic full', async () => {
    const { g, said, shown, view } = worn();
    g.options.rules = 'classic'; // the Apple II's roll (Story and Modern: the PC's, below)
    // The ambush's roll (not 0 in its low three bits), then each member alive's, the last first: 0x77, 0x25, 0x13.
    g.random = rolls([0x09, 0x77, 0x25, 0x13]);
    await holeUp(g, view);
    expect(said).toEqual(['Hole up & Camp', 'Resting...', 'Players Healed!']);
    // The camp shown: CAMP.CON, each member alive lying at their place, the dead not there; then the view again.
    const tiles = shown[0]!;
    for (let i = 0; i < 4; i++) {
      const at = CAMP.partyY[i] * 11 + CAMP.partyX[i];
      expect(tiles[at]).toBe(i < 3 ? SLEEPER : CAMP.map[at]);
    }
    expect(shown.at(-1)).toBeNull();
    const m = g.s.members;
    // 99 and the BCD roll (the Apple II's), the most their hit points: the poisoned left poisoned, the dead dead.
    expect(m.slice(0, 4).map((x) => x.hp)).toEqual([10 + bcd(0x13) + 99, 11 + bcd(0x25) + 99, 12 + bcd(0x77) + 99, 0]);
    expect(m.slice(0, 4).map((x) => x.status)).toEqual(['G', 'G', 'P', 'D']);
    expect(m.slice(0, 3).map((x) => x.mp)).toEqual([0, 1, 2].map((c) => manaCap(c, 20)));
    expect(m[3].mp).toBe(0);
    expect(g.s.lastCamp).toBe(12);
    // Capped at their most.
    const full = worn();
    full.g.s.members[0].hp = 190;
    full.g.random = rolls([0x09, 0x77, 0x77, 0x77]);
    await holeUp(full.g, full.view);
    expect(full.g.s.members[0].hp).toBe(200);
    // By controller alone, from A's menu: a turn of the play.
    const pad = worn();
    pad.g.inPlay = true;
    pad.g.random = (_lo, hi) => (hi === 255 ? 0x11 : 1); // no ambush, no creature, the wind still
    pad.g.s.gems = 1; // (the bar steps over a grey line: none on the way)
    steps(pad.g, pad.p, [Pad.A, 'Camp']);
    await expect(new U4Play(pad.g).run()).rejects.toThrow(/ran out of keys/);
    expect(pad.p.log.replace(/\s+/g, ' ')).toMatch(/Hole up & Camp ?.*Resting\.\.\. Players Healed!/); // (fourteen letters and a space: the log's width)
    expect(pad.g.s.moves).toBe(1235);
    // And by the keyboard's H.
    const kb = worn();
    kb.g.inPlay = true;
    kb.g.options.input = 'letters';
    kb.g.random = (_lo, hi) => (hi === 255 ? 0x11 : 1);
    kb.p.keys.push(0x48);
    await expect(new U4Play(kb.g).run()).rejects.toThrow(/ran out of keys/);
    expect(kb.p.log.replace(/\s+/g, ' ')).toMatch(/Hole up & Camp ?.*Resting\.\.\. Players Healed!/); // (fourteen letters and a space: the log's width)
  });

  it('heals the PC’s 99 and 0-119 in Story and Modern (the owner’s)', async () => {
    for (const rules of ['story', 'modern'] as const) {
      const { g, p, view } = worn();
      g.options.rules = rules;
      steps(g, p, [Pad.A]); // Until Rested, the rest had at once
      g.random = rolls([0x09, 0x77, 0x25, 0x13]);
      await holeUp(g, view);
      expect([rules, ...g.s.members.slice(0, 3).map((x) => x.hp)]).toEqual([rules, 10 + 0x13 + 99, 11 + 0x25 + 99, 200]); // the last 12 + 119 + 99, capped at 200
    }
  });

  it('heals once in a hundred moves, else No effect.', async () => {
    const { g, said, view } = worn();
    g.s.lastCamp = 12; // moves 1234: this hundred's rest had
    g.random = rolls([0x09]);
    await holeUp(g, view);
    expect(said).toEqual(['Hole up & Camp', 'Resting...', 'No effect.']);
    expect(g.s.members[0].hp).toBe(10);
    g.s.moves = 1300;
    said.length = 0;
    g.random = rolls([0x09, 0, 0, 0]);
    await holeUp(g, view);
    expect(said.at(-1)).toBe('Players Healed!');
    expect(g.s.lastCamp).toBe(13);
  });

  it('is ambushed one time in eight: the Good asleep, a fight on CAMP.CON, a chest where a carrier fell', async () => {
    const { g, said, view } = worn();
    g.s.members[3].status = 'G'; // all alive: the Good put to sleep, the poisoned not
    g.s.members[3].hp = 50;
    g.s.lastCamp = 0;
    // The ambush (0 in the low three bits), then the ambusher (D_26B8's third: rogues).
    g.random = rolls([0x08, 0x02]);
    let begun = false;
    view.combat.draw = () => {
      const b = g.battle;
      if (!b || begun) return;
      begun = true;
      expect([...b.field]).toEqual([...CAMP.map]);
      expect(b.foes.filter((f) => f).every((f) => f!.base === 0xc8)).toBe(true);
      expect(g.s.members.slice(0, 4).map((m) => m.status)).toEqual(['S', 'S', 'P', 'S']);
      b.foes.fill(null); // the rogues beaten
    };
    await holeUp(g, view);
    expect(begun).toBe(true);
    expect(said.slice(0, 3)).toEqual(['Hole up & Camp', 'Resting...', 'Ambushed!']);
    expect(said).toContain('Victory!');
    expect(said).not.toContain('Players Healed!');
    expect(g.s.lastCamp).toBe(0);
    // A chest where the camp was (C_8283: rogues carry one), among the things (8-31).
    const n = g.monsters;
    const chest = [...n.baseTile].findIndex((t, i) => t === 0x3c && n.x[i] === g.s.x && n.y[i] === g.s.y);
    expect(chest).toBeGreaterThanOrEqual(8);
    // Slimes carry none.
    const slimes = worn();
    slimes.g.random = rolls([0x00, 0x05]);
    slimes.view.combat.draw = () => void slimes.g.battle?.foes.fill(null);
    await holeUp(slimes.g, slimes.view);
    expect([...slimes.g.monsters.baseTile].includes(0x3c)).toBe(false);
  });

  it('says Not Here! in a town and Only on foot! off foot', async () => {
    const { g, said, view } = worn();
    g.s.transport = 0x14;
    await holeUp(g, view);
    expect(said).toEqual(['Hole up & Camp', 'Only on foot!']);
    g.s.transport = 0x18; // the balloon, landed or aloft
    said.length = 0;
    await holeUp(g, view);
    expect(said).toEqual(['Hole up & Camp', 'Only on foot!']);
    const town = worn();
    [town.g.s.x, town.g.s.y] = data.exe.places[5];
    enter(town.g, () => {});
    await holeUp(town.g, town.view);
    expect(town.said).toEqual(['Hole up & Camp', 'Not Here!']);
    // Not offered on A's menu in a town.
    town.g.inPlay = true;
    town.p.keys.push(Pad.A);
    await expect(new U4Play(town.g).run()).rejects.toThrow(/ran out of keys/);
    expect(town.g.menuShown!.labels).not.toContain('Camp');
  });
});
