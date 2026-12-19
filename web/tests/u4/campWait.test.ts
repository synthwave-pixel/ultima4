import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { campWaits, furtherHundreds, holeUp, type CampView } from '../../src/u4/game/camp.ts';
import { GATE_OPEN, Moons } from '../../src/u4/game/moons.ts';
import { reagentReady } from '../../src/u4/game/search.ts';
import { steps } from './helpers.ts';
import { data, memoryStore, party } from './magicHelpers.ts';

beforeEach(memoryStore);
afterEach(() => useStore());

const GATES = data.exe.moongates;

/**
 * The timed camp (the owner's, 2026-12-09: docs/superpowers/specs/2026-12-09-u4-timed-camp-design.md): in Story and
 * Modern, Hole up asks what to wait for - Until Rested, a Short Wait, a Long Wait, and beside a moongate its Next Phase
 * or, at a site seen open, Gate Opens - each line's turns in a column, what it comes to on the card.
 */
function camper(rules: 'story' | 'modern' = 'modern') {
  const { g, p, said } = party(2);
  g.options.rules = rules;
  const s = g.s;
  s.moves = 1263;
  s.lastCamp = 12;
  s.food = 30000;
  s.members.slice(0, 2).forEach((m) => Object.assign(m, { hp: 50, maxHp: 200, mp: 0, int: 20, cls: 0 }));
  // No ambush, no wake roll's surprise: every roll 1 (an ambush is 0 in the low three bits).
  g.random = (lo) => Math.max(lo, 1);
  const moons = new Moons(s, GATES);
  let clocked = 0;
  const trips: number[] = [];
  const view: CampView = {
    say: (t) => void said.push(t),
    panel: () => {},
    show: () => {},
    combat: { draw: () => {}, say: (t) => void said.push(t), idle: () => {}, panel: () => {} },
    moons: () => moons,
    clock: () => {
      clocked++;
      moons.step(s, GATES);
    },
    throughGate: async () => {
      trips.push(s.felucca);
      [s.x, s.y] = GATES[s.felucca];
    },
  };
  return { g, p, said, view, moons, trips, clocks: () => clocked };
}

/** Moons stepped till the gate stands open, the party put beside it (`dx`, `dy` from it). */
function besideOpenGate(c: ReturnType<typeof camper>, dx = 1, dy = 0): number {
  const { g, moons } = c;
  for (let i = 0; i < 600 && moons.gateTile !== GATE_OPEN; i++) moons.step(g.s, GATES);
  const site = GATES.findIndex(([x, y]) => x === moons.gateX && y === moons.gateY);
  [g.s.x, g.s.y] = [(moons.gateX + dx) & 0xff, (moons.gateY + dy) & 0xff];
  return site;
}

describe('the timed camp: its list', () => {
  it('offers Until Rested, Short Wait and Long Wait, each with its turns', () => {
    const c = camper();
    const w = campWaits(c.g, c.view);
    expect(w.map((x) => [x.name, x.turns])).toEqual([
      ['Until Rested', 37],
      ['Short Wait', 20],
      ['Long Wait', 100],
    ]);
    expect(w[0].note).toMatch(/Heals in 37 turns\./);
    expect(w[1].note).not.toMatch(/Heals/);
    expect(w[2].note).toMatch(/Heals in 37 turns\./);
  });

  it('says Now where the rest is had at once (a new hundred since the last)', () => {
    const c = camper();
    c.g.s.lastCamp = 11;
    const [rested] = campWaits(c.g, c.view);
    expect(rested.turns).toBe(0);
    expect(rested.label.replace(/ {2,}/g, ' ')).toBe('Until Rested Now');
    expect(rested.note).toMatch(/Heals now\./);
  });

  it('notes the food left, and where it runs out', () => {
    const c = camper();
    c.g.s.food = 1000; // 10 on the panel; two eat 2 a turn (in hundredths)
    const w = campWaits(c.g, c.view);
    expect(w[1].note).toMatch(/Food after: 9\./); // 1000 - 40
    expect(w[2].note).toMatch(/Food runs out in 501 turns\.|Food after: 8\./);
    c.g.s.food = 60;
    expect(campWaits(c.g, c.view)[1].note).toMatch(/Food after: 0\./); // 60 - 40: none whole left
    expect(campWaits(c.g, c.view)[2].note).toMatch(/Food runs out in 31 turns\./);
  });

  it('notes poison', () => {
    const c = camper();
    c.g.s.members[1].status = 'P';
    expect(campWaits(c.g, c.view)[1].note).toMatch(/Poisoned: 2 a turn\./);
  });

  it('beside an open gate: Next Phase, the turns till Felucca changes', () => {
    const c = camper();
    besideOpenGate(c);
    const w = campWaits(c.g, c.view);
    const phase = w.find((x) => x.name === 'Next Phase')!;
    expect(phase).toBeDefined();
    // Counted on a copy of the moons: Felucca's phase after that many steps, and not before.
    const copy = c.moons.copy();
    const from = copy.feluccaPhase;
    for (let i = 1; i < phase.turns; i++) {
      copy.step({ trammel: 0, felucca: 0 }, GATES);
      expect(copy.feluccaPhase).toBe(from);
    }
    copy.step({ trammel: 0, felucca: 0 }, GATES);
    expect(copy.feluccaPhase).not.toBe(from);
    expect(phase.turns).toBeGreaterThanOrEqual(1);
    expect(phase.turns).toBeLessThanOrEqual(24);
    expect(w.some((x) => x.name === 'Gate Opens')).toBe(false);
  });

  it('counts standing on the gate as beside it', () => {
    const c = camper();
    besideOpenGate(c, 0, 0);
    expect(campWaits(c.g, c.view).some((x) => x.name === 'Next Phase')).toBe(true);
  });

  it('greys Next Phase where the gate closes before Felucca changes', () => {
    const c = camper();
    besideOpenGate(c);
    // Step on till the gate's last Felucca phase: the next change is Trammel's too, the gate gone first.
    const { g, moons } = c;
    let found = false;
    for (let i = 0; i < 200 && !found; i++) {
      const phase = campWaits(g, c.view).find((x) => x.name === 'Next Phase');
      if (phase?.dim) {
        found = true;
        expect(phase.note).toMatch(/This gate closes first\./);
      } else moons.step(g.s, GATES);
    }
    expect(found).toBe(true);
  });

  it('at a closed site seen open: Gate Opens, the turns till it stands open', () => {
    const c = camper();
    const site = besideOpenGate(c);
    // Step on till the gate has gone elsewhere.
    const { g, moons } = c;
    while (moons.gateX === GATES[site][0] && moons.gateY === GATES[site][1]) moons.step(g.s, GATES);
    expect(campWaits(g, c.view).some((x) => x.name === 'Gate Opens')).toBe(false); // never seen open
    g.journal.gates.push(site);
    const open = campWaits(g, c.view).find((x) => x.name === 'Gate Opens')!;
    expect(open).toBeDefined();
    const copy = moons.copy();
    for (let i = 0; i < open.turns; i++) copy.step({ trammel: 0, felucca: 0 }, GATES);
    expect([copy.gateTile, copy.gateX, copy.gateY]).toEqual([GATE_OPEN, ...GATES[site]]);
    expect(open.turns).toBeGreaterThan(24);
    expect(open.turns).toBeLessThanOrEqual(512);
  });

  it('none of the gate lines below, nor in Classic’s camp', () => {
    const c = camper();
    besideOpenGate(c);
    c.g.s.location = 0x11; // Deceit
    expect(campWaits(c.g, c.view).map((x) => x.name)).toEqual(['Until Rested', 'Short Wait', 'Long Wait']);
  });
});

describe('the timed camp: waiting', () => {
  it('Short Wait: twenty turns passed, the moons with them, food eaten, mana back', async () => {
    const c = camper();
    steps(c.g, c.p, ['Short Wait 20']);
    expect(await holeUp(c.g, c.view)).toBe(true);
    const s = c.g.s;
    expect(s.moves).toBe(1283);
    expect(c.clocks()).toBe(20);
    expect(s.food).toBe(30000 - 2 * 20);
    expect(s.members[0].mp).toBe(20);
    expect(s.lastCamp).toBe(12); // no hundred reached: no heal
    expect(s.members[0].hp).toBe(50);
    expect(c.said.slice(0, 3)).toEqual(['Hole up & Camp', 'Short Wait', 'Resting...']);
    expect(c.said).not.toContain('Players Healed!');
  });

  it('Until Rested: the heal at the hundred, the wait over there', async () => {
    const c = camper();
    steps(c.g, c.p, ['Until Rested 37']);
    await holeUp(c.g, c.view);
    const s = c.g.s;
    expect(s.moves).toBe(1300);
    expect(s.lastCamp).toBe(13);
    expect(c.said.at(-1)).toBe('Players Healed!');
    expect(s.members[0].hp).toBeGreaterThan(50);
  });

  it('Long Wait: a hundred turns, the heal on the way', async () => {
    const c = camper();
    steps(c.g, c.p, ['Long Wait 100']);
    await holeUp(c.g, c.view);
    expect(c.g.s.moves).toBe(1363);
    expect(c.g.s.lastCamp).toBe(13);
    expect(c.said).toContain('Players Healed!');
  });

  it('says Players Healed! once, however many hundreds a long wait rests through', async () => {
    const c = camper();
    c.g.s.lastCamp = 11; // a rest at once, then at 1300, 1400, 1500
    c.g.journal.gates.push(0);
    const m = c.moons;
    [c.g.s.x, c.g.s.y] = c.g.data.exe.moongates[(m.trammelPhase + 7) & 7];
    c.g.journal.gates.push((m.trammelPhase + 7) & 7);
    const open = campWaits(c.g, c.view).find((x) => x.name === 'Gate Opens')!;
    expect(open.turns).toBeGreaterThan(250);
    steps(c.g, c.p, [open.label.replace(/ {2,}/g, ' ')]);
    await holeUp(c.g, c.view);
    expect(c.g.s.lastCamp).toBe(Math.floor(c.g.s.moves / 100));
    expect(c.said.filter((t) => t === 'Players Healed!')).toHaveLength(1);
  });

  it('B wakes the party early, the heal already had kept', async () => {
    const c = camper();
    let n = 0;
    const clock = c.view.clock!.bind(c.view);
    c.view.clock = () => {
      clock();
      if (++n === 50) c.p.keys.push(Pad.B);
    };
    steps(c.g, c.p, ['Long Wait 100']);
    await holeUp(c.g, c.view);
    expect(c.g.s.moves).toBe(1263 + 50);
    expect(c.g.s.lastCamp).toBe(13);
  });

  it('B at the list backs out: no turn spent', async () => {
    const c = camper();
    steps(c.g, c.p, [Pad.B]);
    expect(await holeUp(c.g, c.view)).toBe(false);
    expect(c.g.s.moves).toBe(1263);
    expect(c.said).toEqual(['Hole up & Camp']);
  });

  it('Next Phase on the gate: through it once Felucca has changed', async () => {
    const c = camper();
    besideOpenGate(c, 0, 0);
    const phase = campWaits(c.g, c.view).find((x) => x.name === 'Next Phase')!;
    const from = c.g.s.felucca;
    steps(c.g, c.p, [phase.label.replace(/ {2,}/g, ' ')]);
    await holeUp(c.g, c.view);
    expect(c.trips).toHaveLength(1);
    expect(c.trips[0]).not.toBe(from);
  });

  it('Next Phase beside the gate: no trip', async () => {
    const c = camper();
    besideOpenGate(c);
    const phase = campWaits(c.g, c.view).find((x) => x.name === 'Next Phase')!;
    steps(c.g, c.p, [phase.label.replace(/ {2,}/g, ' ')]);
    await holeUp(c.g, c.view);
    expect(c.trips).toHaveLength(0);
  });

  it('Modern: asks first where the food would run out; No back to the list', async () => {
    const c = camper('modern');
    c.g.s.food = 60;
    steps(c.g, c.p, ['Long Wait 100', 'No', Pad.B]);
    expect(await holeUp(c.g, c.view)).toBe(false);
    expect(c.g.s.moves).toBe(1263);
    const asked = camper('modern');
    asked.g.s.food = 60;
    steps(asked.g, asked.p, ['Long Wait 100', 'Camp anyway']);
    await holeUp(asked.g, asked.view);
    expect(asked.g.s.moves).toBe(1363);
    expect(asked.g.s.food).toBe(0);
  });

  it('Story: no question, hunger harmless', async () => {
    const c = camper('story');
    c.g.s.food = 60;
    steps(c.g, c.p, ['Long Wait 100']);
    await holeUp(c.g, c.view);
    expect(c.g.s.moves).toBe(1363);
  });

  it('Escape at the list backs out too', async () => {
    const c = camper();
    steps(c.g, c.p, [K.Escape]);
    expect(await holeUp(c.g, c.view)).toBe(false);
  });
});

describe('the timed camp: ambush', () => {
  it('rolls again at each hundred after the first the wait reaches', () => {
    expect(furtherHundreds(1263, 37)).toEqual([]);
    expect(furtherHundreds(1263, 100)).toEqual([]);
    expect(furtherHundreds(1263, 137)).toEqual([137]);
    expect(furtherHundreds(1200, 250)).toEqual([200]);
    expect(furtherHundreds(1263, 450)).toEqual([137, 237, 337, 437]);
  });
});

describe('the timed camp: a gate seen open', () => {
  it('is taken down as the view shows it, and kept in a save', async () => {
    const { U4Play } = await import('../../src/u4/game/play.ts');
    const { validJournalState } = await import('../../src/u4/game/journal.ts');
    const { g } = party(1);
    g.options.rules = 'modern';
    const play = new U4Play(g);
    const m = play.moons;
    for (let i = 0; i < 600 && m.gateTile !== GATE_OPEN; i++) m.step(g.s, GATES);
    const site = GATES.findIndex(([x, y]) => x === m.gateX && y === m.gateY);
    [g.s.x, g.s.y] = [m.gateX, (m.gateY + 1) & 0xff];
    expect(g.journal.gates).toEqual([]);
    (play as unknown as { refresh(): void }).refresh();
    expect(g.journal.gates).toEqual([site]);
    expect(validJournalState(JSON.parse(JSON.stringify(g.journal))).gates).toEqual([site]);
    expect(validJournalState({}).gates).toEqual([]); // an older save: none
  });

  it('is taken down where the party comes out of a gate', async () => {
    const { U4Play } = await import('../../src/u4/game/play.ts');
    const { g } = party(1);
    const play = new U4Play(g);
    play.gated(5);
    expect(g.journal.gates).toEqual([5]);
  });
});

describe('the timed camp in play', () => {
  it('Gate Opens on the site: the moons turned as the turns go, and the party through the gate', async () => {
    const { U4Play } = await import('../../src/u4/game/play.ts');
    const { g, p } = party(1);
    g.options.rules = 'story';
    g.s.food = 99900;
    g.random = (lo) => Math.max(lo, 1); // no ambush
    const play = new U4Play(g);
    const m = play.moons;
    // A site the gate is not at now: the one before Trammel's.
    const site = (m.trammelPhase + 7) & 7;
    g.journal.gates.push(site);
    [g.s.x, g.s.y] = GATES[site];
    const view = (play as unknown as { campView: CampView }).campView;
    const open = campWaits(g, view).find((x) => x.name === 'Gate Opens')!;
    expect(open).toBeDefined();
    const moves = g.s.moves;
    steps(g, p, [open.label.replace(/ {2,}/g, ' ')]);
    expect(await holeUp(g, view)).toBe(true);
    expect(g.s.moves).toBe(moves + open.turns);
    expect(m.gateX === GATES[site][0] && m.gateY === GATES[site][1]).toBe(true);
    // Through: where Felucca points (or, both moons full, Spirituality's shrine - not this one's phases).
    expect([g.s.x, g.s.y]).toEqual(GATES[g.s.felucca]);
    expect(g.journal.gates).toContain(g.s.felucca);
  });
});

describe('the timed camp below', () => {
  it('a wait burns the light down, says the dark once, and leaves the moons be', async () => {
    const { U4Play } = await import('../../src/u4/game/play.ts');
    const { g, p, said } = party(1);
    g.options.rules = 'modern';
    g.s.food = 99900;
    g.random = (lo) => Math.max(lo, 1);
    const play = new U4Play(g);
    const view = (play as unknown as { campView: CampView }).campView;
    const printed: string[] = [];
    const print = g.print.bind(g);
    g.print = (t: string) => {
      printed.push(t);
      print(t);
    };
    g.s.location = 0x11; // Deceit
    g.s.flying = 5; // a torch's last five turns
    const [t, f] = [g.s.trammel, g.s.felucca];
    expect(campWaits(g, view).map((w) => w.name)).toEqual(['Until Rested', 'Short Wait', 'Long Wait']);
    steps(g, p, ['Short Wait 20']);
    await holeUp(g, view);
    expect(g.s.flying).toBe(0);
    expect(printed.filter((x) => x.includes(g.data.exe.dungeon.lines.dark.trim())).length).toBe(1);
    expect([g.s.trammel, g.s.felucca]).toEqual([t, f]);
    expect(said).toBeDefined();
  });
});

describe('the timed camp: Moons Dark on a reagent’s ground (playtest F35; the owner’s, 2026-12-18)', () => {
  const MANDRAKE = 7;
  /** The camper on the mandrake's ground in Britannia, the moons stepped `n` turns on. */
  function onMandrake(rules: 'story' | 'modern' = 'modern', n = 40) {
    const c = camper(rules);
    const row = data.exe.items.search.finds.find((f) => f.what === 'mandrake')!;
    [c.g.s.location, c.g.s.x, c.g.s.y] = [row.place, row.x, row.y];
    for (let i = 0; i < n; i++) c.moons.step(c.g.s, GATES);
    return c;
  }
  /** The turns a copy of the moons takes till the mandrake is there to be found, the camp's own turn after the wait. */
  function expected(c: ReturnType<typeof camper>): number {
    const m = c.moons.copy();
    const p = { trammel: 0, felucca: 0 };
    for (let n = 1; ; n++) {
      m.step(p, GATES);
      if ((p.trammel | p.felucca) === 0 && ((c.g.s.moves + n) & 0xf0) !== (c.g.virtue.found[1] ?? -1)) return n - 1;
    }
  }

  it('offers Moons Dark, its turns till both moons are new and the mandrake there to be found', () => {
    const c = onMandrake();
    expect(reagentReady(c.g, MANDRAKE)).toBe(false);
    const w = campWaits(c.g, c.view);
    const dark = w.find((x) => x.kind === 'dark')!;
    expect(dark.name).toBe('Moons Dark');
    expect(dark.turns).toBe(expected(c));
    expect(dark.note).toMatch(/mandrake/i);
  });

  it('waits till then: after the camp’s turn the mandrake is there to be found', async () => {
    const c = onMandrake();
    const turns = campWaits(c.g, c.view).find((x) => x.kind === 'dark')!.turns;
    steps(c.g, c.p, [`Moons Dark ${turns}`]);
    await holeUp(c.g, c.view);
    // The camp's own turn, as the command's end passes it.
    c.g.s.moves++;
    c.moons.step(c.g.s, GATES);
    expect(reagentReady(c.g, MANDRAKE)).toBe(true);
  });

  it('none where the reagent is there to be found already, or off its ground', () => {
    const c = onMandrake();
    for (let i = 0; i < 600 && !reagentReady(c.g, MANDRAKE); i++) c.moons.step(c.g.s, GATES);
    expect(campWaits(c.g, c.view).some((x) => x.kind === 'dark')).toBe(false);
    const off = onMandrake();
    off.g.s.x = (off.g.s.x + 3) & 0xff;
    expect(campWaits(off.g, off.view).some((x) => x.kind === 'dark')).toBe(false);
  });
});
