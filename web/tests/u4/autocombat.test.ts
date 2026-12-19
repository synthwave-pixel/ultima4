import { beforeAll, beforeEach, afterEach, describe, expect, it } from 'vitest';
import { K, LOST_FOCUS, Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { autoKeys, autoPlays, setAutoCombat } from '../../src/u4/game/autocombat.ts';
import { fight, type TheirTurn } from '../../src/u4/game/combat.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { beginRoom } from '../../src/u4/game/battle.ts';
import { cell } from '../../src/u4/game/dungeon.ts';
import type { U4Game } from '../../src/u4/game/game.ts';
import { inDungeon } from './dungeonHelpers.ts';
import { field as fieldOf, ORC, SWORD } from './fightHelpers.ts';
import { u4Files } from './helpers.ts';
import { script } from './menuScript.ts';
import { FLEEING } from '../../src/u4/game/blows.ts';
import { foesTurn } from '../../src/u4/game/foes.ts';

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
});
afterEach(() => useStore());

/**
 * fightHelpers.ts field, its foes standing their ground: 40 hit points, not the 10 that are under FLEEING's mark - a foe
 * fleeing auto combat lets go (the owner's, 2026-12-04). Two blows bring one to fleeing, after which it runs.
 */
const field = (...a: Parameters<typeof fieldOf>): ReturnType<typeof fieldOf> => {
  const f = fieldOf(...a);
  f.b.foes.forEach((x) => x && (x.hp = 40));
  f.b.foe = a[3] ?? ORC; // the creature whose fight it is: its foes' kind
  return f;
};

/** The foes' half where nothing but this matters: each fleeing foe off the field (as foes.ts foeTurn runs one off). */
const fleeOff: TheirTurn = async (g) => g.battle!.foes.forEach((f, i) => f && f.hp < FLEEING && (g.battle!.foes[i] = null));

const DAGGER = 2;
const OIL = 9;
const BOW = 7;
const HALBERD = 10;
const WALL = 0x08;
const DESPISE = 0x12;
const MIMIC = 0xac;

/** The party on the first cell of its dungeon's levels that is room `n` (a room cell, 0xD0 + n), facing west. */
function roomCell(g: U4Game, n: number): void {
  for (let z = 0; z < 8; z++)
    for (let y = 0; y < 8; y++)
      for (let x = 0; x < 8; x++)
        if (cell(g, z, x, y) === 0xd0 + n) {
          [g.s.z, g.s.x, g.s.y, g.s.facing] = [z, x, y, 0];
          return;
        }
  throw new Error(`no room ${n}`);
}

describe('auto combat', () => {
  it('in Ranged: Ultima V strikes a foe off the four lines without stepping, the crosshair on it', async () => {
    const { g, b, view } = field([[4, 2]], 1, BOW);
    (g.options as unknown as { ranged: string }).ranged = 'u5';
    setAutoCombat(g, 'all');
    expect(autoKeys(g, 0)).toEqual([0x41, K.Enter]);
    expect(b.snap).toBe(0);
    expect(await fight(g, view, fleeOff)).toBe('won');
    expect(b.party[0]).toMatchObject({ x: 2, y: 5 });
  });

  it('strikes the foe beside', () => {
    const { g } = field([[3, 5]]);
    g.options.autoCombat = 'all';
    expect(autoKeys(g, 0)).toEqual([0x41, K.Right]);
  });

  it('shoots along a clear line with a bow', () => {
    const { g } = field([[8, 5]], 1, BOW);
    g.options.autoCombat = 'all';
    expect(autoKeys(g, 0)).toEqual([0x41, K.Right]);
  });

  // Ultima V's issue #40: its auto combat loosed where the aim began - the nearest foe, or the one last struck -
  // though rocks stood between. Ultima IV's aims by the way the shot flies (snap.ts, combat.ts reachFoe): never so.
  it('shoots the foe in the open, not the nearer, weaker one behind the rocks', () => {
    const { g, b } = field(
      [
        [5, 5],
        [2, 9],
      ],
      1,
      BOW,
    );
    g.options.autoCombat = 'all';
    b.field[5 * 11 + 4] = WALL; // the mountains between the archer and the foe east, three squares off
    b.foes[0]!.hp = 1;
    b.foes[1]!.hp = 30;
    b.snap = 0; // struck last, too
    expect(autoKeys(g, 0)).toEqual([0x41, K.Down]);
  });

  it('steps the shortest way round a wall to the nearest foe', () => {
    const { g, b } = field([[5, 5]]);
    g.options.autoCombat = 'all';
    for (let y = 3; y <= 6; y++) b.field[y * 11 + 3] = WALL; // a wall east of the member, open to the north-east
    expect(autoKeys(g, 0)).toEqual([K.Down]); // round its south end, one step shorter than the north
  });

  it('never throws a dagger: closes with the foe instead', () => {
    const { g } = field([[8, 5]], 1, DAGGER);
    g.options.autoCombat = 'all';
    g.s.weapons[DAGGER] = 5;
    expect(autoKeys(g, 0)).toEqual([K.Right]);
  });

  it('leaves oil to the player, near or far, unless it is the last flask kept', () => {
    for (const [rules, stock, foe] of [
      ['modern', 5, 3],
      ['classic', 0, 3],
      ['modern', 5, 8],
    ] as const) {
      const { g } = field([[foe, 5]], 1, OIL);
      Object.assign(g.options, { autoCombat: 'all', rules });
      g.s.weapons[OIL] = stock;
      expect([rules, stock, foe, autoKeys(g, 0)]).toEqual([rules, stock, foe, []]);
    }
    const kept = field([[3, 5]], 1, OIL);
    Object.assign(kept.g.options, { autoCombat: 'all', rules: 'modern' });
    kept.g.s.weapons[OIL] = 0; // the last flask, struck at arm's length (Story and Modern)
    expect(autoKeys(kept.g, 0)).toEqual([0x41, K.Right]);
  });

  it('leaves the innocent alone in a fight the party began, in every mode (the owner’s)', () => {
    const SEAHORSE = 0x90; // not evil (blows.ts notEvil)
    for (const rules of ['story', 'modern', 'classic'] as const) {
      // A Nixie's fight with a Seahorse beside the member and an orc further off: the orc is gone for, not the Seahorse.
      const { g, b } = field([[3, 5]], 1, undefined, SEAHORSE);
      Object.assign(g.options, { autoCombat: 'all', rules });
      b.provoked = true;
      b.foes[1] = { tile: ORC, base: ORC, x: 8, y: 5, prevX: 8, prevY: 5, hp: 40, asleep: false }; // standing its ground
      // A step round the Seahorse towards the orc: neither a blow at it nor a turn left to the player.
      expect([rules, autoKeys(g, 0)]).toEqual([rules, [K.Up]]);
      // Only the innocent left: the fight is handed back, the turn the player's.
      b.foes[1] = null;
      const said: string[] = [];
      expect([rules, autoKeys(g, 0, (t) => void said.push(t))]).toEqual([rules, []]);
      expect(said).toContain('Auto combat off');
    }
    // A fight the innocent began: never struck - the party leaves it, as an Avatar would (the owner's, 2026-12-04).
    const { g } = field([[3, 5]], 1, undefined, SEAHORSE);
    g.options.autoCombat = 'all';
    expect(autoKeys(g, 0)).toEqual([K.Left]);
  });

  // The owner's, 2026-12-04: auto combat plays as the Avatar would - the innocent never struck, a fight a creature not
  // evil began left, not won; an evil foe fleeing (under FLEEING's hit points, blows.ts) struck down all the same, as
  // 1985's karma asks nothing for sparing one and its experience is had only by the kill.
  describe('as the Avatar would', () => {
    const SEAHORSE = 0x90;
    const RAT = 0x98; // not evil
    const hale = (f: ReturnType<typeof field>, hp = 40): ReturnType<typeof field> => {
      f.b.foes.forEach((x) => x && (x.hp = hp));
      return f;
    };

    it('strikes an evil foe fleeing as one that stands its ground', () => {
      const f = hale(field([[3, 5]]));
      f.g.options.autoCombat = 'all';
      expect(autoKeys(f.g, 0)).toEqual([0x41, K.Right]);
      f.b.foes[0]!.hp = FLEEING - 1;
      expect(autoKeys(f.g, 0)).toEqual([0x41, K.Right]);
    });

    it('never strikes a creature not evil, fleeing or not', () => {
      const f = hale(field([[3, 5]], 1, undefined, RAT));
      f.g.options.autoCombat = 'all';
      f.b.foes[0]!.hp = FLEEING - 1;
      expect(autoKeys(f.g, 0)).not.toContain(0x41);
    });

    it('plays a fight with an evil foe to the kill, its experience had', async () => {
      const f = hale(field([[8, 5]], 2));
      f.g.options.autoCombat = 'all';
      const xp = f.g.s.members[0].xp + f.g.s.members[1].xp;
      expect(await fight(f.g, f.view, foesTurn)).toBe('won');
      expect(f.said.some((t) => / Killed!/.test(t))).toBe(true);
      expect(f.g.s.members[0].xp + f.g.s.members[1].xp).toBeGreaterThan(xp);
    });

    it('leaves a fight a creature not evil began by the shortest way off the field, in every mode', async () => {
      for (const rules of ['story', 'modern', 'classic'] as const) {
        const f = hale(field([[5, 5]], 1, undefined, RAT));
        Object.assign(f.g.options, { autoCombat: 'all', rules });
        // From (2, 5): three squares to the west edge, five to the north or south.
        expect([rules, autoKeys(f.g, 0)]).toEqual([rules, [K.Left]]);
        f.b.party[0] = { x: 0, y: 5, prevX: 1, prevY: 5 };
        expect([rules, autoKeys(f.g, 0)]).toEqual([rules, [K.Left]]);
      }
      const f = hale(field([[8, 5]], 2, undefined, SEAHORSE));
      f.g.options.autoCombat = 'all';
      expect(await fight(f.g, f.view, foesTurn)).toBe('fled');
      expect(f.b.harmed).toBe(false);
    });

    // An evil creature's group may bring harmless partners (battle.ts leaderOf: a nixie's seahorses). 1985 makes the fight
    // the creature's that began it (C_7DFE, C_837A): its partners are its group, struck as it is at no cost - and the
    // fight left would be fled from evil, "Battle is lost!". The owner's, 2026-12-04: struck down, as 1985 has it.
    it('strikes an evil creature’s harmless partners as its group, whoever began the fight, never leaving it', () => {
      for (const rules of ['story', 'modern', 'classic'] as const)
        for (const provoked of [false, true]) {
          const f = hale(field([[3, 5]], 1, undefined, SEAHORSE));
          Object.assign(f.g.options, { autoCombat: 'all', rules });
          f.b.foe = 0x84; // a nixie's fight
          f.b.provoked = provoked;
          expect([rules, provoked, autoKeys(f.g, 0)]).toEqual([rules, provoked, [0x41, K.Right]]);
        }
    });

    it('waits for a member asleep on the field rather than leave them to the creature', () => {
      const f = hale(field([[8, 5]], 2, undefined, RAT));
      f.g.options.autoCombat = 'all';
      f.g.s.members[1].status = 'S';
      expect(autoKeys(f.g, 0)).toEqual([K.Space]);
    });

    // A room's fight is never one the party began (combat.ts innocentKilled): its creatures not evil cost nothing to
    // kill, in any mode, and they fight on - struck down as any (the owner's, 2026-12-10).
    it('fights a room’s creatures not evil, which cost nothing there: never handed back for them', () => {
      for (const rules of ['story', 'modern', 'classic'] as const) {
        const here = inDungeon(DESPISE, 2);
        const g = here.g;
        Object.assign(g.options, { autoCombat: 'all', rules });
        roomCell(g, 0);
        const b = beginRoom(g, () => {});
        b.foes.fill(null);
        const at = b.party[0]!;
        b.foes[0] = { tile: RAT, base: RAT, x: at.x + 1, y: at.y, prevX: at.x + 1, prevY: at.y, hp: 40, asleep: false };
        b.field[at.y * 11 + at.x + 1] = 0x16;
        const said: string[] = [];
        expect([rules, autoKeys(g, 0, (t) => void said.push(t))]).toEqual([rules, [0x41, K.Right]]);
        expect(said).not.toContain('Auto combat spares the innocent');
      }
    });
  });

  it('leaves a halberd with a foe beside to the player, not backing away for ever', () => {
    const { g } = field([[3, 5]], 1, HALBERD);
    g.options.autoCombat = 'all';
    expect(autoKeys(g, 0)).toEqual([]);
  });

  it('lets go of the keys pressed after the second B', () => {
    const { g, p } = field([[8, 8]]);
    g.options.autoCombat = 'all';
    p.keys.push(Pad.B, Pad.B, Pad.B, Pad.B);
    expect(autoKeys(g, 0)).toEqual([]);
    expect(p.keys).toEqual([]);
  });

  it('plays Allies again when chosen again after handing the fight back', () => {
    const { g, b } = field([[8, 5]], 2);
    g.options.autoCombat = 'allies';
    for (let y = 0; y < 11; y++) b.field[y * 11 + 6] = 0x00; // no way to the foe: handed back
    for (let k = 0; k < 40 && autoKeys(g, 1).length; k++);
    expect(autoPlays(g, 1)).toBe(false);
    setAutoCombat(g, 'all');
    setAutoCombat(g, 'off');
    setAutoCombat(g, 'allies');
    expect(autoPlays(g, 1)).toBe(true);
  });

  it('leaves the Avatar to the player with Allies, and plays the rest', async () => {
    const { g, p, view, said } = field([[3, 5]], 2);
    g.options.autoCombat = 'allies';
    // The Avatar passes, each turn as it comes (a key pressed in an ally's turn is let go); the other closes and strikes.
    p.next = () => K.Space;
    expect(await fight(g, view, fleeOff)).toBe('won');
    expect(said[0]).toBe(`${g.s.members[0].name} with Sword`);
    // A step to the foe, and two blows (40 hit points: the second leaves it fleeing, and it runs): three rounds.
    expect(said.filter((t) => t === 'Pass').length).toBe(3);
  });

  // Ultima V's #79/#81 (3b8501e): with a party and many foes the log ran by too fast to follow - each auto turn named
  // with its arms, each step a line of its own. A step or a Pass auto combat plays says nothing; anything else is said
  // under the member's name as ever. A turn the player plays is as before.
  it('keeps an auto turn’s step and Pass out of the log, naming the member only where it does more', async () => {
    const { g, view, said } = field([[8, 5]], 2);
    g.options.autoCombat = 'all';
    expect(await fight(g, view, fleeOff)).toBe('won');
    // The way to the foe walked unsaid; each strike (its way said after "Attack: ") under its member's name.
    expect(said).not.toContain('Pass');
    const ways = said.flatMap((t, k) => (['North', 'South', 'East', 'West'].includes(t) ? [k] : []));
    expect(ways.length).toBeGreaterThan(0);
    for (const k of ways) expect(said.slice(k - 2, k)).toEqual([expect.stringMatching(/ with /), 'Attack: ']);
    expect(said.filter((t) => / with /.test(t))).toHaveLength(ways.length);
  });

  it('plays a whole fight with All, no key pressed', async () => {
    const { g, view } = field([[8, 8]], 2);
    g.options.autoCombat = 'all';
    expect(await fight(g, view, fleeOff)).toBe('won');
  });

  it('hands the fight back after thirty idle turns', async () => {
    const { g, p, b, view, said } = field([[8, 5]]);
    g.options.autoCombat = 'all';
    for (let y = 0; y < 11; y++) b.field[y * 11 + 6] = 0x00; // deep water between: no way to the foe
    await expect(fight(g, view, fleeOff)).rejects.toThrow(/ran out of keys/);
    expect(said).toContain('Auto combat off');
    expect(g.options.autoCombat).toBe('off');
    expect(p.keys.length).toBe(0);
  });

  // A dungeon room's fight goes on with its foes all gone, till the party walks out (combat.ts ended): auto combat
  // passed thirty turns before handing it back ("Pass (x31)"). The way out is the player's: handed back at once.
  it('hands a room with no foe left back at once, the setting kept, the turns the player’s for the rest of it', async () => {
    const here = inDungeon(DESPISE, 2);
    const g = here.g;
    g.options.autoCombat = 'all';
    roomCell(g, 0);
    const b = beginRoom(g, () => {});
    b.foes.fill(null);
    const said: string[] = [];
    expect(autoKeys(g, 0, (t) => void said.push(t))).toEqual([]);
    expect(said).toEqual(['Room cleared']);
    expect(g.options.autoCombat).toBe('all');
    expect([autoPlays(g, 0), autoPlays(g, 1)]).toEqual([false, false]);
    // Played through: the player's keys at once (one each: the members walk), no Pass.
    const view = { draw: () => {}, say: (t: string) => void said.push(t), idle: () => {}, panel: () => {} };
    here.p.keys.push(K.Up, K.Up);
    await expect(fight(g, view, fleeOff)).rejects.toThrow(/ran out of keys/);
    expect(said).not.toContain('Pass');
    expect(said.filter((t) => t === 'North')).toHaveLength(2); // neither key taken between the turns
  });

  // Mimics never move (foes.ts): walled in where no member can reach nor strike them, waiting is for nothing.
  it('hands back at once a fight left to mimics no member can reach', () => {
    const { g, b } = field([[8, 5]], 2, SWORD, MIMIC);
    g.options.autoCombat = 'all';
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) b.field[(5 + dy) * 11 + 8 + dx] = 0x7e; // prettier-ignore
    const said: string[] = [];
    expect(autoKeys(g, 0, (t) => void said.push(t))).toEqual([]);
    expect(said).toContain('Auto combat off');
    // Only an asleep member able to get there is no one able to: handed back all the same.
    const asleep = field([[8, 5]], 2, SWORD, MIMIC);
    asleep.g.options.autoCombat = 'all';
    for (const [x, y] of [
      [1, 5],
      [2, 4],
      [3, 5],
    ])
      asleep.b.field[y * 11 + x] = 0x7e; // the Avatar walled in, but south
    for (const [dx, dy] of [
      [1, 0],
      [0, 1],
      [0, -1],
    ])
      asleep.b.field[(5 + dy) * 11 + 8 + dx] = 0x7e; // the mimic, but west
    asleep.g.s.members[1].status = 'S'; // (south, the second member, asleep)
    const told: string[] = [];
    expect(autoKeys(asleep.g, 0, (t) => void told.push(t))).toEqual([]);
    expect(told).toContain('Auto combat off');
    // One the party can walk up to is closed in on, as before.
    const open = field([[8, 5]], 2, SWORD, MIMIC);
    open.g.options.autoCombat = 'all';
    expect(autoKeys(open.g, 0)).toEqual([K.Right]);
  });

  it('turns off with B twice, a single B let go', async () => {
    const { g, p, said } = field([[8, 8]]);
    g.options.autoCombat = 'all';
    let clock = 0;
    p.now = () => clock;
    p.keys.push(Pad.B);
    expect(autoKeys(g, 0)).not.toEqual([]); // one B: let go, the turn played
    clock = 2000;
    p.keys.push(Pad.B, Pad.B);
    expect(autoKeys(g, 0, (t) => said.push(t))).toEqual([]);
    expect(g.options.autoCombat).toBe('off');
    expect(said).toContain('Auto combat off');
  });

  /**
   * Ultima V's fa6b085 in Ultima IV: a B is timed by its press (Platform.pressedAt), not its reading. Read at the next
   * member's auto turn, two Bs pressed together either side of the foes' half seemed seconds apart, and went unheard;
   * two pressed a second apart, waiting through it, were read together and taken for twice.
   */
  describe('B twice, timed by the press', () => {
    /** The fight's platform giving each key's press time (the screen's pressedAt) as it is read. */
    const pressing = (p: { pollKey(): number }): { at: number[] } => {
      const at: number[] = [];
      let last = 0;
      const poll = p.pollKey.bind(p);
      Object.assign(p, {
        pollKey: () => {
          const k = poll();
          if (k !== 0) last = at.shift() ?? last;
          return k;
        },
        pressedAt: () => last,
      });
      return { at };
    };

    it('turns it off: two Bs pressed 100 ms apart, read 2 s apart', () => {
      const { g, p, said } = field([[8, 8]]);
      g.options.autoCombat = 'all';
      let clock = 0;
      p.now = () => clock;
      const { at } = pressing(p);
      p.keys.push(Pad.B);
      at.push(0);
      expect(autoKeys(g, 0)).not.toEqual([]);
      clock = 2000; // the foes' half between
      p.keys.push(Pad.B);
      at.push(100);
      expect(autoKeys(g, 0, (t) => said.push(t))).toEqual([]);
      expect(g.options.autoCombat).toBe('off');
    });

    it('leaves it on: two Bs pressed a second apart, read together', () => {
      const { g, p } = field([[8, 8]]);
      g.options.autoCombat = 'all';
      p.now = () => 5000;
      const { at } = pressing(p);
      p.keys.push(Pad.B, Pad.B);
      at.push(3000, 4000);
      expect(autoKeys(g, 0)).not.toEqual([]);
      expect(g.options.autoCombat).toBe('all');
    });
  });

  it('ends Solo when set', () => {
    const { g, b } = field([[8, 8]], 2);
    b.solo = 1;
    setAutoCombat(g, 'all');
    expect(b.solo).toBeNull();
  });

  it('sets Auto combat from the Commands menu by pad alone, no turn spent', async () => {
    const { g, p, view, said } = field([[8, 8]]);
    expect(g.options.autoCombat).toBe('off');
    // A opens Commands; down to Auto combat (below Cast, Use, Ready and the greyed Attack), A: Off -> Allies; again:
    // All - then it plays.
    script(g, p, [Pad.A, 'Auto combat: Off', Pad.A, 'Auto: Allies']); // (Allies' line fitted to the box)
    expect(await fight(g, view, fleeOff)).toBe('won');
    expect(g.options.autoCombat).toBe('all');
    expect(said.filter((t) => / with /.test(t)).length).toBeGreaterThan(1);
  });

  it('opens the Pause menu in the middle of an auto turn on Start, Select, Escape or a lost focus, as Ultima V’s', async () => {
    for (const key of [Pad.Start, Pad.Select, K.Escape, LOST_FOCUS]) {
      const { g, p, view } = field([[8, 8]]);
      g.options.autoCombat = 'all';
      let opened = 0;
      view.pause = async () => void opened++;
      p.keys.push(key);
      expect(await fight(g, view, fleeOff), String(key)).toBe('won');
      expect(opened, String(key)).toBe(1);
    }
  });

  it('hands the next turn to the player where Auto combat is turned off there', async () => {
    const { g, p, view, said } = field([[8, 8]]);
    g.options.autoCombat = 'all';
    view.pause = async () => void (g.options.autoCombat = 'off');
    p.keys.push(Pad.Start);
    await expect(fight(g, view, fleeOff)).rejects.toThrow(/ran out of keys/);
    // The turn waited on, its line still standing in the log (nothing said since: not named again).
    expect(said.filter((t) => / with /.test(t))).toHaveLength(1);
  });

  it('waits as on a command while an auto turn plays (Auto Pause’s lost focus)', async () => {
    const { g, p, view } = field([[8, 8]]);
    g.options.autoCombat = 'all';
    const waiting: boolean[] = [];
    p.sleep = async () => void waiting.push(g.awaitingCommand);
    await fight(g, view, fleeOff);
    expect(waiting.length).toBeGreaterThan(0);
    expect(waiting.every((w) => w)).toBe(true);
  });
});
