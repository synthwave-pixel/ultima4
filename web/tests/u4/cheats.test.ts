import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { addWord, CHEATS, cheatsMenu, type Cheat } from '../../src/u4/game/cheats.ts';
import { setDevMode } from '../../src/devMode.ts';
import { manaCap } from '../../src/u4/game/move.ts';
import { DECEIT, inDungeon } from './dungeonHelpers.ts';
import { field } from './fightHelpers.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { keys } from '../helpers.ts';
import { data, memoryStore, party } from './magicHelpers.ts';
import { pickerKeys, script } from './menuScript.ts';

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
  it('is on the Pause menu after Settings, and adds the Word by pad: its three syllables heard', async () => {
    const { g, p } = party(1);
    const seen = script(g, p, [Pad.Start, 'Cheats', 'Add word', ...picked('VERAMOCOR'), Pad.A, Pad.B, Pad.B]);
    await ranOut(new U4Play(g).run());
    const paused = seen.find((m) => m.title === 'Paused')!;
    expect(paused.labels.slice(paused.labels.indexOf('Settings'), paused.labels.indexOf('Settings') + 3)).toEqual([
      'Settings',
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
  const PLAYERS = ['Full restore', 'Return to castle', 'Gold +500', 'Food +100', 'Gems, keys, torches', 'Reagents', 'Add word'];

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

  it('Full restore in a fight wakes and heals the member on the field', async () => {
    const { g } = field([[8, 8]], 2);
    Object.assign(g.s.members[1], { status: 'S', hp: 3 });
    expect(cheat('Full restore').available(g)).toBe(true);
    await cheat('Full restore').apply(g);
    expect([g.s.members[1].status, g.s.members[1].hp]).toEqual(['G', 100]);
  });

  it('Gold, food, gems, keys, torches and the six bought reagents, each at its cap', async () => {
    const { g } = party(1);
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
