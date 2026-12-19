import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { loadOptions, saveOptions } from '../../src/game/settings.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { playDungeon } from '../../src/u4/game/dungeonPlay.ts';
import { useSaves } from '../../src/game/saveCodec.ts';
import { ultima4Saves } from '../../src/u4/game/saves.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { creatureName } from '../../src/u4/data/avatarExe.ts';
import type { U4Game } from '../../src/u4/game/game.ts';
import { before, judged, lastQuickWhy, mayFightQuickly, quickFight, QUICK_FLASH, type QuickView } from '../../src/u4/game/quickFights.ts';
import { cell, setCell } from '../../src/u4/game/dungeon.ts';
import { inDungeon } from './dungeonHelpers.ts';
import { party } from './magicHelpers.ts';

/**
 * Quick fights (the owner's, 2026-12-04: "a quick fights implementation like Ultima V"): a wandering creature's fight
 * played out at once, unseen, by auto combat in a copy of the game, and kept only where the party came out of it whole.
 */

const ORC = 0xc0;
const DRAGON = 0xf4; // power 192: no match for a party of one
const RAT = 0x98; // a creature not evil (blows.ts notEvil)
const SWORD = 6;
const GRASS = 0x04;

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

/** A party of `size` on Britannia's grass, armed and hale (200 hit points), Quick fights on. */
function strong(size = 2): ReturnType<typeof party> {
  const it = party(size);
  it.g.options.quickFights = true;
  for (const m of it.g.s.members.slice(0, size)) Object.assign(m, { hp: 200, maxHp: 200, str: 30, dex: 30, weapon: SWORD, armour: 2 });
  return it;
}

/** The foe met at the square east of the party, taken off the map as play.ts fightWith takes it. */
const east = (g: U4Game) => ({ slot: -1, x: g.s.x + 1, y: g.s.y, ground: GRASS });

/** The party's state that a kept fight changes, to compare before and after one turned down. */
const state = (g: U4Game): string => JSON.stringify({ s: g.s, karma: g.karma, monsters: g.monsters });

describe('quick fights', () => {
  it('are tried only with the setting on, out in Britannia on foot or horseback, or in a dungeon corridor', () => {
    const { g } = strong();
    expect(mayFightQuickly(g)).toBe(true);
    g.s.transport = 0x14; // a horse
    expect(mayFightQuickly(g)).toBe(true);
    g.s.transport = 0x10; // a ship
    expect(mayFightQuickly(g)).toBe(false);
    g.s.transport = 0x1f;
    g.options.quickFights = false;
    expect(mayFightQuickly(g)).toBe(false);
    const below = inDungeon();
    below.g.options.quickFights = true;
    expect(mayFightQuickly(below.g)).toBe(true);
  });

  it('keep a fight the party won whole: its XP, its karma, the chest it left - and say what was fought', async () => {
    const { g, said } = strong();
    const xp = g.s.members.map((m) => m.xp);
    const valor = g.s.karma[1];
    const how = await quickFight(g, ORC, east(g), { say: (t) => void said.push(t) });
    expect(how).toBe('won');
    expect(lastQuickWhy).toBeNull();
    expect(g.battle).toBeNull();
    expect(g.s.members.slice(0, 2).some((m, i) => m.xp > xp[i])).toBe(true);
    expect(said[0]).toMatch(new RegExp(`^Quick fight: ${creatureName(g.data.exe, ORC)}`));
    expect(said).toContain('Victory!');
    expect(said.some((t) => /XP/.test(t))).toBe(true);
    // An evil foe beaten: the valor 1985 gives a victory (0 or 1) - never less.
    expect(g.s.karma[1]).toBeGreaterThanOrEqual(valor);
    // The chest it left in Britannia, where it stood (combat.ts leftBehind).
    const n = g.monsters;
    expect([...n.baseTile].some((t, i) => t === 0x3c && n.x[i] === g.s.x + 1 && n.y[i] === g.s.y)).toBe(true);
  });

  it('turn down a fight the party could not win whole, and leave the game as it was', async () => {
    const { g, said } = party(1);
    g.options.quickFights = true;
    g.options.autoCombat = 'off';
    saveOptions(g.options);
    const before = state(g);
    expect(await quickFight(g, DRAGON, east(g), { say: (t) => void said.push(t) })).toBeNull();
    expect(lastQuickWhy).not.toBeNull();
    expect(state(g)).toBe(before);
    expect(said).toEqual([]);
    // The copy's auto combat, handing the fight back, saved nothing of its own: the player's Auto combat as it was.
    expect(g.options.autoCombat).toBe('off');
    expect(loadOptions().autoCombat).toBe('off');
  });

  it('are judged by how the party came out: whole, or turned down and why', () => {
    const { g } = strong();
    const was = before(g);
    expect(judged(g, 'won', ORC, was)).toBeNull();
    expect(judged(g, 'lost', ORC, was)).toBe('lost');
    // Fled from an evil foe is no win; from a creature not evil, the field left to it, it is.
    expect(judged(g, 'fled', ORC, was)).toBe('fled');
    expect(judged(g, 'fled', RAT, was)).toBeNull();
    // Brought under a quarter of their hit points by the fight - not one already so low and no lower for it.
    g.s.members[1].hp = 49;
    expect(judged(g, 'won', ORC, was)).toBe('a member badly hurt');
    const low = before(g);
    expect(judged(g, 'won', ORC, low)).toBeNull();
    g.s.members[1].status = 'D';
    expect(judged(g, 'won', ORC, was)).toBe('a member fell');
  });

  it('leave a creature not evil that came at the party in peace: the party walks off the field, nothing killed', async () => {
    const { g, said } = strong();
    const xp = g.s.members.map((m) => m.xp);
    const how = await quickFight(g, RAT, east(g), { say: (t) => void said.push(t) });
    expect(how).toBe('fled');
    expect(g.s.members.map((m) => m.xp)).toEqual(xp);
    expect(said[0]).toMatch(/^Quick fight: .*left in peace/);
    expect(said.some((t) => / Killed!/.test(t))).toBe(false);
  });

  it('are fought in a dungeon corridor too, the chest left in the cell', async () => {
    const { g, said } = inDungeon();
    g.options.quickFights = true;
    for (const m of g.s.members.slice(0, g.s.size)) Object.assign(m, { status: 'G', hp: 200, maxHp: 200, str: 30, dex: 30, weapon: SWORD });
    setCell(g, g.s.z, g.s.x, g.s.y, 0);
    const how = await quickFight(g, ORC, { slot: -1, x: g.s.x, y: g.s.y, ground: 0 }, { say: (t) => void said.push(t) });
    expect(how).toBe('won');
    expect(cell(g, g.s.z, g.s.x, g.s.y)).toBe(0x40); // a chest (dungeon.ts DUNGEON_CHEST)
  });

  it('keep the trip’s cleared rooms one record after a fight below, so a room cleared after it stays cleared through an altar room’s side (F21)', async () => {
    const { g, said } = inDungeon();
    g.options.quickFights = true;
    for (const m of g.s.members.slice(0, g.s.size)) Object.assign(m, { status: 'G', hp: 200, maxHp: 200, str: 30, dex: 30, weapon: SWORD });
    g.dungeon!.cleared.add(1);
    setCell(g, g.s.z, g.s.x, g.s.y, 0);
    await quickFight(g, ORC, { slot: -1, x: g.s.x, y: g.s.y, ground: 0 }, { say: (t) => void said.push(t) });
    g.dungeon!.cleared.add(2); // a room cleared after the quick fight (combat.ts roomLeft)
    expect(g.dungeon!.trip.get(g.s.location)).toBe(g.dungeon!.cleared);
    expect([...g.dungeon!.trip.get(g.s.location)!].sort()).toEqual([1, 2]);
  });

  it('flash in 1985’s hit tile, three frames', () => {
    expect(QUICK_FLASH).toHaveLength(3);
  });

  /** The tiles a quick fight lays on the creature's square, and the effects it plays. */
  const watched = (g: U4Game): { laid: (number | null)[]; sounds: string[]; view: QuickView } => {
    const laid: (number | null)[] = [];
    const sounds: string[] = [];
    g.soundOff = false;
    g.sound.named = (n: string) => (sounds.push(n), Promise.resolve());
    return { laid, sounds, view: { say: () => {}, square: (_x, _y, t) => void laid.push(t) } };
  };

  it('show a fight won with the hit tile, a blow and its hit (the owner’s, Ultima V’s showWon)', async () => {
    const { g } = strong();
    const w = watched(g);
    expect(await quickFight(g, ORC, east(g), w.view)).toBe('won');
    expect(w.laid).toContain(0x4f);
    expect(w.sounds.slice(0, 2)).toEqual(['partyAttack', 'foeHit']);
  });

  it('let a creature not evil go with no hit tile, nor a blow’s sound: the creature shown, and the flee sound (the owner’s, 2026-12-09)', async () => {
    const { g } = strong();
    const w = watched(g);
    expect(await quickFight(g, RAT, east(g), w.view)).toBe('fled');
    expect(w.laid).not.toContain(0x4f);
    expect(w.laid).toContain(RAT);
    expect(w.sounds).toContain('flees');
    expect(w.sounds).not.toContain('partyAttack');
    expect(w.sounds).not.toContain('foeHit');
  });

  it('never take a pirate ship: the fight for her is always on the field (the owner’s, 2026-12-09)', async () => {
    const { g } = strong();
    const was = state(g);
    for (const pirate of [0x80, 0x81, 0x82, 0x83]) {
      expect(await quickFight(g, pirate, east(g), { say: () => {} })).toBeNull();
      expect(lastQuickWhy).toBe('not tried');
    }
    expect(state(g)).toBe(was);
  });
});

/** An orc put east of the party, in Britannia's creature slot 5. */
function orcEast(g: U4Game, tile = ORC): void {
  const n = g.monsters;
  const [x, y] = [g.s.x + 1, g.s.y];
  [n.baseTile[5], n.tile[5], n.x[5], n.y[5], n.prevX[5], n.prevY[5]] = [tile, tile, x, y, x, y];
  g.world[y * 256 + x] = GRASS;
}

describe('quick fights in play', () => {
  const play = async (g: U4Game, keys: number[]): Promise<void> => {
    (g.p as unknown as { keys: number[] }).keys.push(...keys);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
  };

  it('take a walk into an evil creature, and say so in the log', async () => {
    const { g, p } = strong();
    orcEast(g);
    await play(g, [K.Right]);
    expect(p.log).not.toContain('*** Combat ***');
    expect(g.monsters.baseTile[5]).not.toBe(ORC);
    expect(p.log).toContain('Quick fight');
  });

  it('never take the player’s Attack: that fight is fought on the field', async () => {
    const { g, p } = strong();
    orcEast(g);
    await play(g, [Pad.X, K.Right]);
    expect(p.log).toContain('*** Combat ***');
    expect(p.log).not.toContain('Quick fight');
  });

  it('flash on the view as the turn left it: the party’s step drawn, the creature on its square (the owner’s, 2026-12-16)', async () => {
    const { g } = strong();
    const n = g.monsters;
    const [x, y] = [g.s.x + 2, g.s.y];
    [n.baseTile[5], n.tile[5], n.x[5], n.y[5], n.prevX[5], n.prevY[5]] = [ORC, ORC, x, y, x, y];
    g.world[y * 256 + x - 1] = GRASS;
    g.world[y * 256 + x] = GRASS;
    const play = new U4Play(g);
    // What the view stood as when each of the flash's frames was laid over it: its corner, and the flashed square.
    type Scene = { origin: { x: number; y: number } | null; shown: Uint8Array };
    const shows = play as unknown as { fightShow: { tile: (x: number, y: number, tile: number) => void }; scene: Scene };
    const laid: { origin: { x: number; y: number } | null; under: number; tile: number }[] = [];
    const tile = shows.fightShow.tile;
    shows.fightShow.tile = (sx, sy, t) => {
      laid.push({ origin: shows.scene.origin, under: shows.scene.shown[sy * 11 + sx], tile: t });
      tile(sx, sy, t);
    };
    (g.p as unknown as { keys: number[] }).keys.push(K.Right);
    await expect(play.run()).rejects.toThrow(/ran out of keys/);
    expect((g.p as unknown as { log: string }).log).toContain('Quick fight');
    expect(laid).toHaveLength(QUICK_FLASH.length);
    for (const frame of laid) {
      expect(frame.origin).toEqual({ x: (g.s.x - 5) & 0xff, y: (g.s.y - 5) & 0xff });
      expect(frame.under & ~3).toBe(ORC); // the orc, in whichever of its frames it stands
    }
  });

  it('never take one with the setting off', async () => {
    const { g } = strong();
    g.options.quickFights = false;
    orcEast(g);
    await play(g, [K.Right]);
    expect((g.p as unknown as { log: string }).log).toContain('*** Combat ***');
  });
});

describe('quick fights below', () => {
  it('take a creature met in the corridor as a turn passes', async () => {
    const it = inDungeon();
    const g = it.g;
    g.options.quickFights = true;
    [g.s.x, g.s.y, g.s.z] = [3, 3, 0];
    // A bare corridor cell with creature 3 in it (dungeon.ts meets: 0x98, not evil) - met as the turn ends.
    g.dungeon!.levels[0][3 * 8 + 3] = 0x03;
    for (let i = 0; i < g.s.size; i++) Object.assign(g.s.members[i], { status: 'G', hp: 200, maxHp: 200, str: 30, dex: 30, weapon: SWORD });
    const screen = { say: (t: string) => void it.said.push(t), panel: () => {}, draw: () => {}, idle: () => {} } as never;
    it.p.keys.push(K.Space);
    await playDungeon(g, screen).catch((e: unknown) => {
      if (!(e instanceof Error) || !/ran out of keys/.test(e.message)) throw e;
    });
    expect(it.said.some((t) => t.startsWith('Quick fight'))).toBe(true);
    expect(g.battle).toBeNull();
  });
});
