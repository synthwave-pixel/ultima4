import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { addWord, applyCheat, CHEATS, cheatsFor, cheatsMenu, DEV_CHEATS, type Cheat } from '../../src/u4/game/cheats.ts';
import { fight, endFight } from '../../src/u4/game/combat.ts';
import { readParty } from '../../src/u4/state/party.ts';

import { worldTile } from '../../src/u4/data/maps.ts';
import { SHIP_W } from '../../src/u4/game/move.ts';
import { enter } from '../../src/u4/game/town.ts';
import { ABYSS_MOUTH } from '../../src/u4/game/abyss.ts';
import { ITEM } from '../../src/u4/game/search.ts';
import { setDevMode } from '../../src/devMode.ts';
import { Colour } from '../../src/ui/colours.ts';
import { manaCap } from '../../src/u4/game/move.ts';
import { classMay } from '../../src/u4/game/arms.ts';
import { stockCap } from '../../src/u4/game/stock.ts';
import { DECEIT, inDungeon } from './dungeonHelpers.ts';
import { field } from './fightHelpers.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { readTitleExe } from '../../src/u4/data/titleExe.ts';
import { meterOf, syncEighths, wrong } from '../../src/u4/game/karma/engine.ts';
import { newKarmaRecord } from '../../src/u4/game/karma/record.ts';
import { readingFor, startsOf } from '../../src/u4/game/newGame.ts';
import { keys, type FakePlatform } from '../helpers.ts';
import type { U4Game } from '../../src/u4/game/game.ts';
import { data, memoryStore, party } from './magicHelpers.ts';
import { pickerKeys, script } from './menuScript.ts';
import { fillVirtue } from './karmaHelpers.ts';

/** Ultima IV's Cheats page (plan 9d): Add word alone, Ultima V's line and words. */

beforeEach(() => {
  memoryStore();
  useLexicon(u4Lexicon(data));
});
afterEach(() => {
  useStore();
  useLexicon(null);
  setDevMode(true);
});

const ranOut = (play: Promise<unknown>) => expect(play).rejects.toThrow(/ran out of keys/);
const flat = (s: string): string => s.replace(/\s+/g, '');

const picked = pickerKeys;

describe('the Cheats page', () => {
  it('is on the Pause menu after Manage Saves, and adds the Word by pad: its three syllables heard', async () => {
    const { g, p } = party(1);
    const seen = script(g, p, [Pad.Start, 'Cheats', 'Add word', ...picked('VERAMOCOR'), Pad.A, Pad.B, Pad.B]);
    await ranOut(new U4Play(g).run());
    const paused = seen.find((m) => m.title === 'Paused')!;
    expect(paused.labels.slice(paused.labels.indexOf('Manage Saves'), paused.labels.indexOf('Manage Saves') + 3)).toEqual([
      'Manage Saves',
      'Cheats',
      'Save game',
    ]);
    expect(seen.find((m) => m.title === 'Cheats')!.labels).toContain('Add word');
    expect(g.words.knows('veramocor')).toBe(true);
    expect([...g.journal.syllables].sort()).toEqual([0, 1, 2]);
    expect(flat(p.log)).toContain(flat('Known now: veramocor.'));
  });

  it('adds infinity whole, then offered whole at the Codex', () => {
    const { g } = party(1);
    expect(flat(addWord(g, 'INFINITY'))).toContain(flat('Known now: infinity.'));
    expect(g.words.forStub(data.exe.codex.infinity, true)).toBe('infinity');
  });

  it('answers as Ultima V’s: nobody answers, known already, no word', () => {
    const { g } = party(1);
    expect(addWord(g, 'XYZZY')).toBe('Nobody in Britannia answers to xyzzy.');
    expect(addWord(g, 'vera')).toBe('Nobody in Britannia answers to vera.');
    expect(addWord(g, 'Honesty')).toBe('honesty is known already.');
    expect(addWord(g, '  ')).toBe('No word added.');
    expect(g.journal.syllables).toEqual([]);
  });

  it('takes the Word and infinity whole only: none of their likes is learnt from what is heard', () => {
    const { g } = party(1);
    for (const w of ['infinite', 'veranda', 'veramo', 'infinitely']) expect(g.words.learn(g, w), w).toBe(0);
    expect(g.words.learn(g, 'He said infinity.')).toBe(1);
  });

  it('takes a word typed on a keyboard in Keyboard input', async () => {
    const { g, p } = party(1);
    g.options.input = 'letters';
    script(g, p, ['Add word', ...keys('infinity'), K.Enter, Pad.A, Pad.B]);
    await cheatsMenu(g);
    expect(g.words.knows('infinity')).toBe(true);
  });
});

/** A cheat of the players' tier by its line. */
const cheat = (label: string): Cheat => CHEATS.find((c) => c.label === label)!;

describe('the players’ cheats (Ultima V’s tier)', () => {
  const PLAYERS = [
    'Full restore',
    'Return to castle',
    'Summon a ship',
    'Gold +500',
    'Food +100',
    'Gems, keys, torches',
    'Reagents',
    'Add word',
  ];

  it('are the whole list without the development cheats, on the Pause menu by pad', async () => {
    setDevMode(false);
    const { g, p } = party(1);
    const seen = script(g, p, [Pad.Start, 'Cheats', Pad.B, Pad.B]);
    await ranOut(new U4Play(g).run());
    expect(seen.find((m) => m.title === 'Cheats')!.labels).toEqual(PLAYERS);
  });

  it('take Gold +500 by pad: its answer shown, the Pause menu again after', async () => {
    setDevMode(false);
    const { g, p } = party(1);
    g.s.gold = 200;
    const seen = script(g, p, [Pad.Start, 'Cheats', 'Gold +500', Pad.A, Pad.B, Pad.B]);
    await ranOut(new U4Play(g).run());
    expect(g.s.gold).toBe(700);
    expect(flat(p.log)).toContain(flat('Gold: 700.'));
    expect(seen.filter((m) => m.title === 'Paused').length).toBeGreaterThanOrEqual(1);
    expect(g.paused).toBe(false);
  });

  describe('Summon a ship (the owner’s, after 12d: a ship had otherwise only from pirates)', () => {
    const SHIP = 0x10;
    const ships = (n: U4Game['monsters']): [number, number][] =>
      [...n.baseTile.keys()].filter((i) => i >= 8 && n.baseTile[i] >= 0x10 && n.baseTile[i] <= 0x13).map((i) => [n.x[i], n.y[i]]);
    const offered = (g: U4Game): boolean => cheatsFor(g, false).some((c) => c.label === 'Summon a ship');

    it('leaves a ship on the water by Lord British’s castle, just south of its gate, and is offered no more', async () => {
      const { g } = party(1);
      expect(worldTile(g.world, 86, 110)).toBeLessThan(0x02);
      expect(offered(g)).toBe(true);
      expect(await cheat('Summon a ship').apply(g)).toBe("A ship waits on the water by Lord British's castle.");
      expect(ships(g.monsters)).toEqual([[86, 110]]);
      expect(g.monsters.baseTile[g.monsters.x.findIndex((x, i) => x === 86 && g.monsters.y[i] === 110)]).toBe(SHIP);
      expect(g.s.transport).toBe(0x1f); // the party where it was, on foot
      expect(offered(g)).toBe(false);
    });

    it('is not offered to a party aboard a ship at sea, nor with one left on the open sea', () => {
      const { g } = party(1);
      [g.s.x, g.s.y, g.s.transport] = [86, 110, 0x13];
      expect(offered(g)).toBe(false);
      const left = party(1).g;
      const n = left.monsters;
      [n.tile[20], n.baseTile[20], n.x[20], n.y[20]] = [SHIP, SHIP, 0x80, 0x80];
      expect(worldTile(left.world, 0x80, 0x80)).toBeLessThan(0x02);
      expect(offered(left)).toBe(false);
    });

    it('is offered where the party’s only ship lies on Lock Lake, where a whirlpool sets it down (no sea reaches it)', () => {
      const { g } = party(1);
      const n = g.monsters;
      [n.tile[20], n.baseTile[20], n.x[20], n.y[20]] = [SHIP, SHIP, 0x7f, 0x4e];
      expect(offered(g)).toBe(true);
      [g.s.x, g.s.y, g.s.transport] = [0x80, 0x4e, 0x13]; // aboard a ship on the lake
      expect(worldTile(g.world, 0x80, 0x4e)).toBeLessThan(0x02);
      expect(offered(g)).toBe(true);
    });

    it('takes the next nearest water of the open sea where something stands on that square', async () => {
      const { g } = party(1);
      const n = g.monsters;
      [n.tile[2], n.baseTile[2], n.x[2], n.y[2]] = [0x84, 0x84, 86, 110]; // a creature of the sea on it
      await cheat('Summon a ship').apply(g);
      const [[x, y]] = ships(n);
      expect([x, y]).not.toEqual([86, 110]);
      expect(worldTile(g.world, x, y)).toBeLessThan(0x02);
      expect(Math.abs(x - 86) + Math.abs(y - 108)).toBeLessThanOrEqual(4);
    });

    it('leaves it among Britannia’s things while the party is in a town', async () => {
      const { g } = party(1);
      [g.s.x, g.s.y] = g.data.exe.places[5]; // Britain's square
      enter(g, () => {});
      expect(g.outdoors).toBe(false);
      expect(offered(g)).toBe(true);
      await cheat('Summon a ship').apply(g);
      expect(ships(g.outMonsters)).toEqual([[86, 110]]);
      expect(ships(g.monsters)).toEqual([]);
    });
  });

  it('Full restore: everyone Good, whole, their magic full - the dead too', async () => {
    const { g } = party(3);
    const m = g.s.members;
    Object.assign(m[0], { status: 'D', hp: 0 });
    Object.assign(m[1], { status: 'P', hp: 5 });
    Object.assign(m[2], { status: 'S', hp: 9, mp: 0 });
    expect(await cheat('Full restore').apply(g)).toBe('Everyone is whole again.');
    for (const x of m.slice(0, 3)) {
      expect([x.status, x.hp]).toEqual(['G', x.maxHp]);
      expect(x.mp).toBe(manaCap(x.cls, x.int));
    }
  });

  it('Full restore stands the fallen on the field again, beside the living - not one who has left it', async () => {
    const f = field([[9, 1]], 3);
    const b = f.b;
    const lead = b.party[0]!;
    f.g.s.members[1].status = 'D';
    b.party[1] = null; // fell
    b.party[2] = null; // walked out of the room, alive
    await cheat('Full restore').apply(f.g);
    const up = b.party[1] as { x: number; y: number } | null; // set by the cheat, past the null above
    expect(up).not.toBeNull();
    expect(Math.max(Math.abs(up!.x - lead.x), Math.abs(up!.y - lead.y))).toBe(1); // a square beside the leader
    expect([up!.x, up!.y]).not.toEqual([lead.x, lead.y]);
    expect(b.party[2]).toBeNull();
  });

  // Ultima V's #58 (a7468c1): the frigate the party sails mended too.
  it('Full restore mends the hull of the ship the party sails, and leaves it be on foot', async () => {
    const { g } = party(1);
    g.s.transport = SHIP_W;
    g.s.hull = 12;
    await cheat('Full restore').apply(g);
    expect(g.s.hull).toBe(50);
    g.s.transport = 0x1f; // on foot
    g.s.hull = 12;
    await cheat('Full restore').apply(g);
    expect(g.s.hull).toBe(12);
  });

  it('Full restore in a fight wakes and heals the member on the field', async () => {
    const { g } = field([[8, 8]], 2);
    Object.assign(g.s.members[1], { status: 'S', hp: 3 });
    expect(cheat('Full restore').available(g)).toBe(true);
    await cheat('Full restore').apply(g);
    expect([g.s.members[1].status, g.s.members[1].hp]).toEqual(['G', 100]);
  });

  it('Gold, food, gems, keys, torches and the six bought reagents, each at its cap (Classic’s 99: stock.test for 999)', async () => {
    const { g } = party(1);
    g.options.rules = 'classic';
    const s = g.s;
    s.gold = 9800;
    await cheat('Gold +500').apply(g);
    expect(s.gold).toBe(9999);
    s.food = 30000;
    expect(await cheat('Food +100').apply(g)).toBe('Food: 400.');
    expect(s.food).toBe(40000);
    s.food = 995000;
    await cheat('Food +100').apply(g);
    expect(s.food).toBe(999900);
    [s.gems, s.keys, s.torches] = [0, 95, 3];
    await cheat('Gems, keys, torches').apply(g);
    expect([s.gems, s.keys, s.torches]).toEqual([10, 99, 13]);
    s.reagents = [0, 80, 0, 0, 0, 0, 2, 3];
    await cheat('Reagents').apply(g);
    expect(s.reagents).toEqual([30, 99, 30, 30, 30, 30, 2, 3]);
  });

  it('Return to castle: by Lord British on his second floor, alive and as it was, the ship left where it stood', async () => {
    const { g } = party(1);
    const s = g.s;
    [s.transport, s.gold, s.food] = [0x11, 321, 4567];
    s.weapons[3] = 2;
    await cheat('Return to castle').apply(g);
    expect([s.location, g.town?.floor, s.x, s.y, s.outX, s.outY, s.transport]).toEqual([1, 2, 0x13, 0x08, 0x56, 0x6c, 0x1f]);
    expect([s.gold, s.food, s.weapons[3], s.members[0].status]).toEqual([321, 4567, 2, 'G']);
    const n = g.outMonsters;
    const at = n.baseTile.findIndex((t, i) => t === 0x11 && n.x[i] === 86 && n.y[i] === 109);
    expect(at).toBeGreaterThanOrEqual(8);
  });

  it('Go to... from a galloping horse: the gallop left with the horse, a step on foot one square', async () => {
    // Britain's square (82, 106), open grass two squares north of it (WORLD.MAP's).
    const { g, p } = party(1);
    g.s.transport = 0x14; // a horse
    script(g, p, [Pad.A, 'Yell: Giddyup', Pad.Start, 'Cheats', 'Go to...', 'Britain', Pad.A, Pad.B, Pad.B, K.Up]);
    await ranOut(new U4Play(g).run());
    expect(g.s.transport).toBe(0x1f);
    expect([g.s.x, g.s.y]).toEqual([82, 105]);
  });

  it('the same gallop ridden on: two squares a step (the test above would see it)', async () => {
    const { g, p } = party(1);
    [g.s.transport, g.s.x, g.s.y] = [0x14, 82, 106];
    script(g, p, [Pad.A, 'Yell: Giddyup', K.Up]);
    await ranOut(new U4Play(g).run());
    expect([g.s.x, g.s.y]).toEqual([82, 104]);
  });

  it('Return to castle from below ground: out of the dungeon, into the castle; not offered in a fight', async () => {
    const { g } = inDungeon(DECEIT, 1);
    await cheat('Return to castle').apply(g);
    expect([g.s.location, g.dungeon, g.inDungeon]).toEqual([1, null, false]);
    expect(g.town?.floor).toBe(2);
    expect(cheat('Return to castle').available(field([[8, 8]]).g)).toBe(false);
  });

  it('Return to castle by pad from below ground: the castle taken up by the play loop', async () => {
    const { g, p } = inDungeon(DECEIT, 1);
    script(g, p, [Pad.Start, 'Cheats', 'Return to castle', Pad.A, Pad.B, Pad.B]);
    await ranOut(new U4Play(g).run());
    expect([g.s.location, g.town?.floor, g.dungeon]).toEqual([1, 2, null]);
  });
});

/** A party of one on land with no water beside it (no ship to be had). */
function inland(): ReturnType<typeof party> {
  const it = party(1);
  [it.g.s.x, it.g.s.y] = [80, 101];
  for (const [dx, dy] of [
    [0, 0],
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ])
    expect(worldTile(it.g.world, 80 + dx, 101 + dy)).toBeGreaterThan(0x02);
  return it;
}
const dev = (label: string): Cheat => DEV_CHEATS.find((c) => c.label === label)!;
/** A menu's keys after the cheat's line: the line of `label` reached by Down from the first, then A. */
const lineOf = (labels: string[], label: string): number[] => [...Array<number>(labels.indexOf(label)).fill(K.Down), Pad.A];

describe('the development cheats (Ultima V’s tier, Ultima IV’s own)', () => {
  const BRITANNIA = [
    'Raise every level',
    'Auto kill: Off',
    'Mix 10 of every spell',
    'Nightshade, mandrake',
    "The quest's items",
    'The stones',
    'Mystic arms',
    'End game',
    'The companions',
    'Raise a virtue...',
    'Karma...',
    'Go to...',
  ];

  it('follow the players’ in Britannia with the development cheats on, and are gone with them off', () => {
    const { g } = inland();
    expect(cheatsFor(g, true).map((c) => c.label)).toEqual([...CHEATS.map((c) => c.label), ...BRITANNIA]);
    expect(cheatsFor(g, false).some((c) => DEV_CHEATS.includes(c))).toBe(false);
  });

  it('shows them on the Pause menu’s Cheats only in development, in red', async () => {
    const { g, p } = inland();
    const seen = script(g, p, [Pad.Start, 'Cheats', Pad.B, Pad.B]);
    const next = p.next!;
    /** Each line of the Cheats list as drawn, by its first letter's colour. */
    const inks = new Map<string, number>();
    p.next = () => {
      if (g.menuShown?.title === 'Cheats') {
        const cells = (g.text as unknown as { cells: { ch: string; fg: number }[][] }).cells;
        for (const row of cells) {
          const text = row.map((c) => c.ch).join('');
          for (const label of g.menuShown.labels) {
            const at = text.indexOf(label);
            if (at >= 0 && !inks.has(label)) inks.set(label, row[at].fg);
          }
        }
      }
      return next();
    };
    await ranOut(new U4Play(g).run());
    expect(seen.find((m) => m.title === 'Cheats')!.labels).toEqual([...CHEATS.map((c) => c.label), ...BRITANNIA]);
    expect(inks.get('Raise every level')).toBe(Colour.brightRed);
    expect(inks.get('Gold +500')).not.toBe(Colour.brightRed);
  });

  it('are turned on by the Konami code at the Cheats list, its B keeping the list open', async () => {
    setDevMode(false);
    const { g, p } = party(1);
    const code = [K.Up, K.Up, K.Down, K.Down, K.Left, K.Right, K.Left, K.Right, Pad.B, Pad.A];
    const seen = script(g, p, [Pad.Start, 'Cheats', ...code, Pad.B, Pad.B]);
    await ranOut(new U4Play(g).run());
    const lists = seen.filter((m) => m.title === 'Cheats');
    expect(lists[0].labels).not.toContain('Go to...');
    expect(lists.at(-1)!.labels).toContain('Go to...');
    expect(flat(p.log)).toContain(flat('Dev cheats enabled - CAN BREAK YOUR GAME!'));
  });

  it('Raise every level: each a level up, as Lord British gives it; level 8 stays', async () => {
    const { g } = party(2);
    Object.assign(g.s.members[0], { maxHp: 100, hp: 40, xp: 0 });
    Object.assign(g.s.members[1], { maxHp: 800, hp: 800, xp: 9000 });
    await dev('Raise every level').apply(g);
    expect([g.s.members[0].maxHp, g.s.members[0].hp]).toEqual([200, 200]);
    expect(g.s.members[0].xp).toBeGreaterThanOrEqual(100);
    expect(g.s.members[1].maxHp).toBe(800);
  });

  it('Exit dungeon by pad: out at the dungeon’s square, the play loop in Britannia', async () => {
    const { g, p } = inDungeon(DECEIT, 1);
    expect(cheatsFor(g, true).map((c) => c.label)).toContain('Exit dungeon');
    script(g, p, [Pad.Start, 'Cheats', 'Exit dungeon', Pad.A, Pad.B, Pad.B]);
    await ranOut(new U4Play(g).run());
    expect([g.s.location, g.s.x, g.s.y, g.dungeon]).toEqual([0, ...g.data.exe.places[DECEIT - 1], null]);
  });

  it('Auto kill: every foe falls at each member’s turn, for no experience and no valor', async () => {
    const { g, b, view, said } = field([
      [8, 8],
      [9, 9],
    ]);
    b.enemy = b.foe = 0xc0;
    await dev('Auto kill: Off').apply(g);
    expect(cheatsFor(g, true).map((c) => c.label)).toContain('Auto kill: On');
    const karma = [...g.s.karma];
    const xp = g.s.members[0].xp;
    const how = await fight(g, view);
    endFight(g, view, how);
    expect(how).toBe('won');
    expect(said.join('\n')).not.toMatch(/Exp\./);
    expect([g.s.karma, g.s.members[0].xp]).toEqual([karma, xp]);
    await dev('Auto kill: On').apply(g);
    expect(g.autoKill).toBe(false);
  });

  it('Slay every foe: only in a fight; the field emptied, the victory paying no valor', async () => {
    expect(cheatsFor(party(1).g, true).map((c) => c.label)).not.toContain('Slay every foe');
    const { g, b, view } = field([
      [8, 8],
      [9, 9],
    ]);
    b.foe = 0xc0;
    expect(await dev('Slay every foe').apply(g)).toBe('2 foes slain.');
    expect(b.foes.every((f) => f === null)).toBe(true);
    const valor = g.s.karma[2];
    endFight(g, view, 'won');
    expect(g.s.karma[2]).toBe(valor);
  });

  it('Mix 10 of every spell; nightshade and mandrake', async () => {
    const { g } = party(1);
    g.options.rules = 'classic'; // 99 (stock.test: 999 in Story and Modern)
    g.s.mixtures[4] = 95;
    await dev('Mix 10 of every spell').apply(g);
    expect(g.s.mixtures.slice(0, 26)).toEqual(Array.from({ length: 26 }, (_, i) => (i === 4 ? 99 : 10)));
    await dev('Nightshade, mandrake').apply(g);
    expect(g.s.reagents).toEqual([0, 0, 0, 0, 0, 0, 30, 30]);
  });

  it('The stones: the eight alone, the rest of the quest still to be had (the full run past the dungeons, 2026-11-28)', async () => {
    const { g } = party(1);
    [g.s.stones, g.s.runes, g.s.items] = [0x01, 0x05, 1 << ITEM.horn];
    expect(await dev('The stones').apply(g)).toMatch(/stones/i);
    expect([g.s.stones, g.s.runes, g.s.items]).toEqual([0xff, 0x05, 1 << ITEM.horn]);
  });

  it('The quest’s items, the mystic arms, the companions', async () => {
    const { g } = party(1);
    await dev("The quest's items").apply(g);
    expect([g.s.runes, g.s.stones]).toEqual([0xff, 0xff]);
    for (const it of ['skull', 'candle', 'book', 'bell', 'keyC', 'keyL', 'keyT', 'horn', 'wheel'] as const)
      expect((g.s.items >> ITEM[it]) & 1, it).toBe(1);
    expect((g.s.items >> ITEM.castSkull) & 1).toBe(0);
    await dev('Mystic arms').apply(g);
    expect([g.s.weapons[15], g.s.armours[7]]).toEqual([8, 8]);
    await dev('The companions').apply(g);
    const fresh = readParty(g.data.files.get('PARTY.NEW'));
    expect(g.s.size).toBe(8);
    expect(g.s.members.slice(1).map((m) => m.name)).toEqual(fresh.members.slice(1).map((m) => m.name));
    expect(g.s.members[0].name).toBe('M0');
    expect(cheatsFor(g, true).map((c) => c.label)).not.toContain('The companions');
  });

  it('End game: every mixture and reagent full, mystic arms and magic axes, each member in the best their class may ready, all whole (the owner’s, 2026-12-17)', async () => {
    const { g } = party(3);
    const s = g.s;
    g.options.rules = 'modern';
    [s.gold, s.food, s.gems, s.keys, s.torches] = [10, 0, 0, 0, 0];
    s.members[1].status = 'D';
    s.members[2].weapon = 2;
    expect(await dev('End game').apply(g)).toMatch(/./);
    const most = stockCap('modern', 'consumable');
    expect(s.mixtures.slice(0, 26).every((n) => n === most)).toBe(true);
    expect(s.reagents.every((n) => n === most)).toBe(true);
    expect([s.gold, s.food, s.gems, s.keys, s.torches]).toEqual([9999, 999900, most, most, most]);
    const best = (kind: 'weapon' | 'armour', m: number, top: number) => {
      for (let w = top; w > 0; w--) if (classMay(g, kind, m, w)) return w;
      return 0;
    };
    for (let m = 0; m < 3; m++) {
      const p = s.members[m];
      expect([p.weapon, p.armour], `member ${m}`).toEqual([best('weapon', m, 15), best('armour', m, 7)]);
      expect([p.status, p.hp, p.mp]).toEqual(['G', p.maxHp, manaCap(p.cls, p.int)]);
    }
    // Eight each to hand beside what was readied; the dagger put away back in the pack.
    const readied = (w: number) => s.members.slice(0, 3).filter((p) => p.weapon === w).length;
    expect(s.weapons[15] + readied(15)).toBeGreaterThanOrEqual(8);
    expect(s.weapons[11] + readied(11)).toBeGreaterThanOrEqual(8);
    expect(s.armours[7] + s.members.slice(0, 3).filter((p) => p.armour === 7).length).toBeGreaterThanOrEqual(8);
    expect(s.weapons[2]).toBeGreaterThanOrEqual(1);
  });

  it('Raise a virtue... by pad: to 99, then elevated; All eight a step each', async () => {
    const { g, p } = party(1);
    const virtues = g.data.exe.names.slice(151, 159);
    g.options.rules = 'classic'; // g.s.karma as set (Story and Modern read the new model's meters into it)
    g.s.karma = [50, 50, 50, 50, 50, 50, 50, 99];
    script(g, p, [
      Pad.Start,
      'Cheats',
      'Raise a virtue...',
      ...lineOf([...virtues, 'All eight'], 'Valor'),
      Pad.A, // the answer read
      Pad.A, // Raise a virtue... again
      ...lineOf([...virtues, 'All eight'], 'Valor'),
      Pad.A,
      Pad.A,
      ...lineOf([...virtues, 'All eight'], 'All eight'),
      Pad.A,
      Pad.B,
      Pad.B,
    ]);
    await ranOut(new U4Play(g).run());
    expect(g.s.karma).toEqual([99, 99, 0, 99, 99, 99, 99, 0]);
  });

  it('Raise a virtue... in Story and Modern: a full atonement - its debt and wrongs gone, never a 99 to drop back', async () => {
    const { g, p } = party(1);
    const virtues = g.data.exe.names.slice(151, 159);
    const reading = readingFor(readTitleExe(data.files.get('TITLE.EXE')), 5, () => 0);
    g.s.karma = reading.karma.slice();
    g.karma = newKarmaRecord(startsOf(reading));
    g.options.rules = 'modern';
    syncEighths(g);
    const was = meterOf(g, 0);
    wrong(g, 'lie', 'lie:13.12', () => {}); // Honesty 3
    wrong(g, 'townChest', 'townChest', () => {}); // Honesty, Justice, Honor 3 each
    expect(meterOf(g, 0)).toBeLessThan(was);
    script(g, p, [Pad.Start, 'Cheats', 'Raise a virtue...', ...lineOf([...virtues, 'All eight'], 'Honesty'), Pad.A, Pad.B, Pad.B]);
    await ranOut(new U4Play(g).run());
    expect(g.karma.debt[0]).toEqual({});
    expect(g.karma.open).not.toContain('lie:13.12');
    expect(meterOf(g, 0)).toBe(was);
    // Justice's share of the chest is its own: atoned only when Justice is raised.
    expect(Object.keys(g.karma.debt[3])).toEqual(['townChest']);
    // A virtue at 99 is elevated, as in Classic.
    fillVirtue(g, 1);
    script(g, p, [Pad.Start, 'Cheats', 'Raise a virtue...', ...lineOf([...virtues, 'All eight'], 'Compassion'), Pad.A, Pad.B, Pad.B]);
    await ranOut(new U4Play(g).run());
    expect(g.s.karma[1]).toBe(0);
    expect(g.karma.elevated[1]).toBe(true);
  });

  it('Go to... from a town: a town’s square in Britannia, a dungeon gone into, the Abyss’s mouth', async () => {
    const { g, p } = party(1);
    [g.s.x, g.s.y] = g.data.exe.places[5];
    enter(g, () => {});
    expect(g.town).not.toBeNull();
    const names = g.data.exe.placeNames;
    let labels: string[] = [];
    script(g, p, [Pad.Start, 'Cheats', 'Go to...']);
    const next = p.next!;
    let to = 'Moonglow';
    let steps: number[] = [];
    p.next = () => {
      const m = g.menuShown;
      if (m?.title === 'Go to' && !steps.length) {
        labels = [...m.labels];
        steps = lineOf(labels, to);
      }
      if (m?.title === 'Go to') return steps.shift()!;
      return next();
    };
    await ranOut(new U4Play(g).run());
    expect(labels).toHaveLength(31);
    expect(labels.filter((l) => l.endsWith(names[31]))).toHaveLength(1);
    expect(labels).toContain('Shrine of Honesty');
    expect([g.s.location, g.town, [g.s.x, g.s.y]]).toEqual([0, null, g.data.exe.places[4]]);
    to = 'Despise';
    const d = await goTo(g, 'Despise');
    void d;
    expect([g.s.location, g.s.z, g.dungeon !== null]).toEqual([0x12, 0, true]);
    await goTo(g, names[23]);
    expect([g.s.location, g.s.x, g.s.y, g.dungeon]).toEqual([0, ...ABYSS_MOUTH, null]);
    // A shrine: its square in Britannia, entered as any shrine is (no dungeon of its own to go into).
    await goTo(g, 'Shrine of Valor');
    expect([g.s.location, g.s.x, g.s.y, g.dungeon]).toEqual([0, ...g.data.exe.places[26], null]);
  });

  it('A ship: beside the water on foot, aboard one on it', async () => {
    // Below Castle Britannia: grass, the water south of it (WORLD.MAP's).
    const { g } = party(1);
    expect(worldTile(g.world, 86, 110)).toBeLessThan(0x02);
    expect(cheatsFor(g, true).map((c) => c.label)).toContain('A ship');
    expect(await dev('A ship').apply(g)).toBe('Aboard a frigate, facing south.');
    expect([g.s.x, g.s.y, g.s.transport, g.s.hull]).toEqual([86, 110, 0x13, 50]);
    expect(cheatsFor(g, true).map((c) => c.label)).not.toContain('A ship');
  });
});

/** Go to... with its list answered by the line named `name` (no pad: the menu's keys fed in order). */
async function goTo(g: U4Game, name: string): Promise<string> {
  const p = g.p as FakePlatform;
  let steps: number[] | null = null;
  p.next = () => {
    const m = g.menuShown!;
    steps ??= lineOf(m.labels, m.labels.find((l) => l === name || l.endsWith(name))!);
    return steps.shift()!;
  };
  return applyCheat(g, dev('Go to...'));
}
