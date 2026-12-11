import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { localSave } from '../../src/game/storage.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { useSaves } from '../../src/game/saveCodec.ts';
import { readAvatarExe } from '../../src/u4/data/avatarExe.ts';
import { endFight, fight, startFight } from '../../src/u4/game/combat.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { allIsLost, partyDead, raised, SHIP_LOST, TakenUp } from '../../src/u4/game/death.ts';
import { harmFor, partyHit } from '../../src/u4/game/wanderers.ts';
import { foesTurn } from '../../src/u4/game/foes.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { FakePlatform } from '../helpers.ts';
import { endTurn } from '../../src/u4/game/move.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { ultima4Saves } from '../../src/u4/game/saves.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { field, ORC } from './fightHelpers.ts';
import { steamFiles, u4Files } from './helpers.ts';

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

const VALOR = 2;
const COMPASSION = 1;
const JUSTICE = 3;
const SHIP = 0x10;
const CHEST = 0x3c;
/** A roll that goes round, not the same twice running: 0-255. */
const lcg = (seed = 7): (() => number) => {
  let s = seed;
  return () => (s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff) >> 23;
};

describe('poison and hunger on the march (C_1C53), by the rules', () => {
  it('lets poison and hunger kill in Classic, and stop short in Story and Modern', () => {
    const { g } = field([]);
    const m = g.s.members[0];
    const march = (rules: 'classic' | 'modern' | 'story', hp: number, status: string, food: number): [number, string] => {
      Object.assign(m, { hp, maxHp: 100, status });
      g.s.food = food;
      endTurn(g.s, () => 1, rules);
      return [m.hp, m.status];
    };
    expect(march('classic', 1, 'P', 9999)).toEqual([0, 'D']);
    expect(march('modern', 1, 'P', 9999)).toEqual([1, 'P']); // poison stops at 1
    expect(march('story', 2, 'P', 9999)).toEqual([1, 'P']);
    expect(march('classic', 1, 'G', 0)).toEqual([0, 'D']);
    expect(march('modern', 51, 'G', 0)).toEqual([50, 'G']); // hunger to half and no further
    expect(march('modern', 50, 'G', 0)).toEqual([50, 'G']);
    expect(march('story', 3, 'G', 0)).toEqual([3, 'G']); // never
  });
});

describe('the fight’s end (C_837A, C_8283)', () => {
  const won = (foe: number, ground = 0x04): ReturnType<typeof field> => {
    const f = field([], 1, 6, foe);
    f.b.foe = foe;
    f.b.from = { slot: 2, x: 40, y: 50, ground };
    return f;
  };

  it('leaves a chest where the foe stood, but not for bats, slimes, gazers, insects, wisps or sea creatures', () => {
    const orc = won(ORC);
    endFight(orc.g, orc.view, 'won');
    const at = orc.g.monsters.baseTile.lastIndexOf(CHEST);
    expect(at).toBeGreaterThanOrEqual(8);
    expect([orc.g.monsters.x[at], orc.g.monsters.y[at]]).toEqual([40, 50]);
    expect(orc.said).toContain('Victory!');
    for (const none of [0x94, 0xa0, 0xb4, 0xb8, 0xdc, 0x84]) {
      const f = won(none);
      endFight(f.g, f.view, 'won');
      expect(f.g.monsters.baseTile.includes(CHEST)).toBe(false);
    }
    const water = won(ORC, 0x01); // the ground under it no one stands on
    endFight(water.g, water.view, 'won');
    expect(water.g.monsters.baseTile.includes(CHEST)).toBe(false);
  });

  it('leaves a ship to board for a pirate beaten', () => {
    const f = won(0x80, 0x00);
    endFight(f.g, f.view, 'won');
    const at = f.g.monsters.baseTile.lastIndexOf(SHIP);
    expect([f.g.monsters.x[at], f.g.monsters.y[at]]).toEqual([40, 50]);
  });

  it('never puts the chest in a creature’s slot', () => {
    for (let n = 0; n < 50; n++) {
      const f = won(ORC);
      for (let i = 0; i < 32; i++) f.g.monsters.baseTile[i] = f.g.monsters.tile[i] = 0x90;
      f.g.random = lcg(n);
      endFight(f.g, f.view, 'won');
      expect(f.g.monsters.baseTile.slice(0, 8).every((t) => t === 0x90)).toBe(true);
      expect(f.g.monsters.baseTile.includes(CHEST)).toBe(true);
    }
  });

  it('never erases the party’s craft: every slot full, the roll landing on a ship or the balloon goes round to a slot holding none (the owner’s ruling after 12d)', () => {
    const BALLOON = 0x18;
    for (let n = 0; n < 200; n++) {
      for (const foe of [ORC, 0x80]) {
        const f = won(foe, foe === 0x80 ? 0x00 : 0x04);
        const m = f.g.monsters;
        for (let i = 8; i < 32; i++) [m.baseTile[i], m.tile[i], m.x[i], m.y[i]] = [CHEST, CHEST, 1, 1];
        [m.baseTile[13], m.tile[13]] = [BALLOON, BALLOON];
        [m.baseTile[14], m.tile[14]] = [SHIP + 2, SHIP + 2];
        f.g.random = lcg(n);
        endFight(f.g, f.view, 'won');
        expect([m.baseTile[13], m.baseTile[14]]).toEqual([BALLOON, SHIP + 2]);
        const left = foe === 0x80 ? SHIP : CHEST;
        const at = [...m.baseTile.keys()].filter((i) => m.baseTile[i] === left && m.x[i] === 40 && m.y[i] === 50);
        expect(at).toHaveLength(1);
      }
    }
    // Every slot a craft: nothing is left.
    const f = won(ORC);
    const m = f.g.monsters;
    for (let i = 8; i < 32; i++) [m.baseTile[i], m.tile[i]] = [SHIP, SHIP];
    endFight(f.g, f.view, 'won');
    expect(m.baseTile.slice(8).every((t) => t === SHIP)).toBe(true);
  });

  it('says Battle is lost! and lowers valor when the party flees an evil foe', () => {
    const evil = won(ORC);
    endFight(evil.g, evil.view, 'fled');
    expect(evil.said).toContain('Battle is lost!');
    expect(evil.g.s.karma[VALOR]).toBe(48);
    const kind = won(0x90);
    endFight(kind.g, kind.view, 'fled');
    expect([kind.g.s.karma[COMPASSION], kind.g.s.karma[JUSTICE]]).toEqual([52, 52]);
  });

  it('puts the party back aboard its ship after a fight at sea', async () => {
    const f = field([]);
    f.g.battle = null;
    f.g.s.transport = SHIP;
    [f.g.s.x, f.g.s.y] = [30, 40];
    f.p.keys.push(K.Space, K.Space, K.Space, K.Space, K.Space, K.Space, K.Space, K.Space);
    const end = await startFight(f.g, f.view, 0x84, { slot: 1, x: 31, y: 40, ground: 0x00 }, async (g) => {
      g.battle!.foes.fill(null);
    });
    expect(end).toBe('won');
    expect([f.g.s.transport, f.g.s.x, f.g.s.y]).toEqual([SHIP, 30, 40]);
    expect(f.g.battle).toBeNull();
  });
});

describe('death and Lord British (C_10FD, C_0EB1)', () => {
  it('reads what is said at death in both copies', () => {
    for (const files of [u4Files(), steamFiles()]) {
      const t = readAvatarExe(files.get('AVATAR.EXE'));
      expect(t.deathSays[0]).toBe('\n\n\nAll is Dark...\n');
      expect(t.deathSays[6]).toBe('I feel motion...\n');
      expect(t.raisedSays).toMatch(/^\n\nLord British says: I have pulled thy spirit/);
    }
  });

  it('knows a party is dead only when no one is left alive', () => {
    const { g } = field([], 2);
    g.s.members[0].status = 'D';
    g.s.members[1].status = 'S';
    expect(partyDead(g.s)).toBe(false);
    g.s.members[1].status = 'D';
    expect(partyDead(g.s)).toBe(true);
  });

  it('raises a party killed in a fight at Lord British’s castle', async () => {
    const f = field([], 2);
    f.g.battle = null;
    f.g.options.rules = 'classic';
    f.g.s.weapons[6] = 3;
    f.g.s.armours[2] = 1;
    f.g.s.members[0].weapon = 6;
    f.p.keys.push(K.Space, K.Space);
    const end = await startFight(f.g, f.view, ORC, null, async (g) => {
      for (let i = 0; i < 2; i++) {
        g.s.members[i].status = 'D';
        g.battle!.party[i] = null;
      }
    });
    expect(end).toBe('lost');
    const s = f.g.s;
    expect([s.location, s.x, s.y, s.outX, s.outY, f.g.town?.floor]).toEqual([1, 0x13, 0x08, 0x56, 0x6c, 2]);
    expect(s.members.slice(0, 2).map((m) => [m.status, m.hp === m.maxHp])).toEqual([
      ['G', true],
      ['G', true],
    ]);
    expect([s.weapons[6], s.armours[2], s.members[0].weapon, s.food, s.gold]).toEqual([0, 0, 6, 20099, 200]);
    // Lord British's words wait for the choice after the death (allIsLost).
    expect(f.said.join('')).not.toMatch(/I have pulled thy spirit/);
    expect(f.g.fallen).toBe(true);
  });

  describe('All is lost: a save taken up, or Lord British’s aid (as Ultima V’s)', () => {
    const view = (said: string[]) => ({ say: (t: string) => void said.push(t), redraw: () => {} });

    it('raises the party with Lord British’s words where no game is saved, the saves greyed', async () => {
      const f = field([], 2);
      f.g.battle = null;
      raised(f.g, () => {});
      const said: string[] = [];
      f.p.keys.push(Pad.A);
      await allIsLost(f.g, view(said));
      expect(f.g.fallen).toBe(false);
      expect(said.join('')).toMatch(/I have pulled thy spirit/);
      expect(f.g.s.location).toBe(1);
    });

    it('takes up the last save, all since undone, and hands it to a fresh play screen', async () => {
      const f = field([], 2);
      f.g.battle = null;
      [f.g.s.x, f.g.s.y, f.g.s.location] = [40, 50, 0];
      f.g.s.gold = 777;
      expect(localSave.write(f.g)).toBe(true);
      f.g.s.gold = 5;
      raised(f.g, () => {});
      f.p.keys.push(Pad.A);
      await expect(allIsLost(f.g, view([]))).rejects.toBeInstanceOf(TakenUp);
      expect([f.g.s.location, f.g.s.x, f.g.s.y, f.g.s.gold]).toEqual([0, 40, 50, 777]);
      expect(f.g.fallen).toBe(false);
    });

    it('does nothing where the party has not fallen', async () => {
      const f = field([], 2);
      const said: string[] = [];
      await allIsLost(f.g, view(said));
      expect(said).toEqual([]);
    });
  });

  it('tells of the ship lost when the party dies aboard in Story and Modern - a fight lost at sea, or the blows - before the raising (the owner’s, after 12e)', async () => {
    const atSea = async (rules: 'story' | 'modern' | 'classic', transport: number): Promise<string[]> => {
      const f = field([], 2);
      f.g.battle = null;
      f.g.options.rules = rules;
      f.g.s.transport = transport;
      [f.g.s.x, f.g.s.y] = [30, 40];
      f.p.keys.push(K.Space, K.Space);
      const end = await startFight(f.g, f.view, 0x84, { slot: 1, x: 31, y: 40, ground: 0x00 }, async (g) => {
        for (let i = 0; i < 2; i++) {
          g.s.members[i].status = 'D';
          g.battle!.party[i] = null;
        }
      });
      expect(end).toBe('lost');
      expect([f.g.s.location, f.g.s.transport]).toEqual([1, 0x1f]); // the ship gone: on foot in the castle
      return f.said;
    };
    for (const rules of ['story', 'modern'] as const) {
      const said = (await atSea(rules, SHIP)).join('\n');
      expect(said, rules).toContain(SHIP_LOST);
      expect(said.indexOf(SHIP_LOST), rules).toBeLessThan(said.indexOf('All is Dark'));
    }
    expect((await atSea('classic', SHIP)).join('\n')).not.toContain(SHIP_LOST);
    expect((await atSea('modern', 0x1f)).join('\n')).not.toContain(SHIP_LOST);
    // Modern's broadside kills where it may: the party raised, the ship lost.
    const { g } = field([], 1);
    g.battle = null;
    g.options.rules = 'modern';
    g.s.transport = SHIP;
    g.s.hull = 50;
    g.s.members[0].hp = 5;
    g.random = () => 24;
    partyHit(g, () => {}, harmFor(g, 'broadside'));
    expect(partyDead(g.s)).toBe(true);
    const said: string[] = [];
    raised(g, (t) => said.push(t));
    expect(said[0]).toBe(SHIP_LOST);
  });

  it('raises a party killed by poison on the march', async () => {
    const { g, p } = field([]);
    g.battle = null;
    g.options.rules = 'classic';
    Object.assign(g.s.members[0], { hp: 1, status: 'P' });
    p.keys.push(K.Space);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(g.s.location).toBe(1);
    expect(g.s.members[0].status).toBe('G');
  });

  it('goes on when every member left can do nothing', async () => {
    const { g, p, view, b } = field([[3, 5]], 2);
    p.keys.push(...Array<number>(2000).fill(K.Space)); // a member who wakes passes
    b.foes[0]!.hp = 200;
    g.s.members[0].status = 'S';
    g.s.members[1].status = 'S';
    g.random = lcg();
    const end = await fight(g, view, foesTurn);
    expect(['lost', 'won', 'fled']).toContain(end);
  });
});

describe('Story’s and Modern’s softer raising (the owner’s)', () => {
  const dead = (rules: 'classic' | 'modern' | 'story', gold: number, food: number): U4Game => {
    const g = new U4Game(data, new FakePlatform());
    g.options.rules = rules;
    g.s.size = 1;
    g.s.gold = gold;
    g.s.food = food;
    g.s.weapons[6] = 3;
    g.s.armours[2] = 1;
    raised(g, () => {});
    return g;
  };

  it('keeps the gold and food above 1985’s 200 each, and the arms and armour carried, in Story and Modern', () => {
    for (const rules of ['story', 'modern'] as const) {
      const g = dead(rules, 1234, 50000);
      expect([g.s.gold, g.s.food, g.s.weapons[6], g.s.armours[2]]).toEqual([1234, 50000, 3, 1]);
    }
  });

  it('still tops a poorer party up to 200 gold and 200 rations in Story and Modern', () => {
    for (const rules of ['story', 'modern'] as const) {
      const g = dead(rules, 15, 300);
      expect([g.s.gold, g.s.food]).toEqual([200, 20099]);
    }
  });

  it('takes it all as 1985 did in Classic', () => {
    const g = dead('classic', 1234, 50000);
    expect([g.s.gold, g.s.food, g.s.weapons[6], g.s.armours[2]]).toEqual([200, 20099, 0, 0]);
  });
});

describe('the gallop at Lord British’s raising (C_0EB1: D_95C6 = 0)', () => {
  it('is over: the party wakes on foot, at a walk', () => {
    const g = new U4Game(data, new FakePlatform());
    g.s.size = 1;
    g.s.transport = 0x14;
    g.gallop = true;
    raised(g, () => {});
    expect([g.s.transport, g.gallop]).toEqual([0x1f, false]);
  });
});
