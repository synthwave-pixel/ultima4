import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { useStore } from '../../src/game/keyStore.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { Pad } from '../../src/game/io.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { castCommand, castSpell } from '../../src/u4/game/magic.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { BACK } from '../../src/u4/game/playList.ts';
import { talkTo } from '../../src/u4/game/talk.ts';
import { enter } from '../../src/u4/game/town.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { FakePlatform } from '../helpers.ts';
import { steps, u4Files } from './helpers.ts';
import { memoryStore, party, SP } from './magicHelpers.ts';
import { atShop, fakeView, said } from './shopHelpers.ts';

// The owner's, 2026-12-09 (docs/superpowers/specs/2026-12-09-u4-fewer-member-questions-design.md): "which member?" asked
// only where the answer could change something, as Ultima V's port asks it.

const data = loadU4Data(u4Files());
beforeAll(() => {
  useLexicon(u4Lexicon(data));
  memoryStore();
});
afterAll(() => useStore());

const WHO_OPENS = data.exe.dungeon.lines.whoOpens;

/** Every menu title shown while `keys` are played (then the keys run out). */
function titlesWhile(g: U4Game, p: FakePlatform, keys: (string | number)[]): string[] {
  const titles: string[] = [];
  steps(g, p, keys);
  const next = p.next!;
  p.next = () => {
    if (g.menuShown) titles.push(g.menuShown.title);
    return next();
  };
  return titles;
}

/** Moonglow, a party of two (the second the more dexterous), on (x, y), everyone standing still. */
function inMoonglow(x: number, y: number): { g: U4Game; p: FakePlatform } {
  const p = new FakePlatform();
  const g = new U4Game(data, p);
  g.options.input = 'controller';
  g.options.rules = 'classic';
  g.s.size = 2;
  for (const [i, dex] of [
    [0, 15],
    [1, 25],
  ])
    Object.assign(g.s.members[i], { status: 'G', hp: 100, maxHp: 100, dex, name: i ? 'Shamino' : 'Avatar' });
  [g.s.x, g.s.y] = data.exe.places[4];
  enter(g, () => {});
  for (let i = 0; i < 32; i++) g.monsters.movement[i] = 0;
  [g.s.x, g.s.y] = [x, y];
  return { g, p };
}

describe('a chest from the A menu: the most dexterous opens it, unasked', () => {
  it('Steal chest takes no "Who opens?", and the log names the opener', async () => {
    const { g, p } = inMoonglow(7, 6);
    const titles = titlesWhile(g, p, [Pad.A, 'Steal chest']);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(g.town!.map[6 * 32 + 8]).toBe(0x3e);
    expect(titles).not.toContain(WHO_OPENS);
    expect(p.log).toMatch(/Get Chest![\s\S]*Shamino opens\./);
  });

  it('the keyboard’s G still asks, where two could open it', async () => {
    const { g, p } = inMoonglow(8, 6);
    g.options.input = 'letters';
    const titles = titlesWhile(g, p, [0x47]);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(titles).toContain(WHO_OPENS);
    expect(g.town!.map[6 * 32 + 8]).toBe(0x3c);
  });

  it('G takes the only one able without asking', async () => {
    const { g, p } = inMoonglow(8, 6);
    g.options.input = 'letters';
    g.s.members[1].status = 'S';
    const titles = titlesWhile(g, p, [0x47]);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(titles).not.toContain(WHO_OPENS);
    expect(g.town!.map[6 * 32 + 8]).toBe(0x3e);
  });
});

describe('Cast: no question with one answer', () => {
  it('takes the only member with a spell to cast as the caster', async () => {
    const { g, p } = party(2);
    g.s.mixtures[SP.Heal] = 1;
    const titles = titlesWhile(g, p, [Pad.A, 'Cast', Pad.A, 'M1']); // Heal; both hurt, so whom is asked
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(titles).not.toContain('Player');
    expect(g.s.mixtures[SP.Heal]).toBe(0);
    expect(g.s.members[1].hp).toBeGreaterThan(100);
  });

  it('still asks where two could cast', async () => {
    const { g, p } = party(2);
    Object.assign(g.s.members[1], { cls: 0, mp: 50 });
    g.s.mixtures[SP.Heal] = 1;
    const titles = titlesWhile(g, p, [Pad.A, 'Cast']);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(titles).toContain('Player');
  });

  it('B at the spells leaves the command where the caster was taken unasked', async () => {
    const { g, p, view } = party(2);
    g.s.mixtures[SP.Heal] = 1;
    p.keys.push(Pad.B);
    expect(await castCommand(g, view, true)).toBe(BACK);
  });

  it('Cure, Heal and Resurrect take the only member they could help', async () => {
    const { g, view } = party(3);
    for (const m of g.s.members.slice(0, 3)) m.hp = m.maxHp;
    g.s.members[2].status = 'P';
    g.s.mixtures[SP.Cure] = 1;
    await castSpell(g, view, 0, SP.Cure); // no keys: a question would run out of them
    expect(g.s.members[2].status).toBe('G');
    g.s.members[1].hp = 20;
    g.s.mixtures[SP.Heal] = 1;
    await castSpell(g, view, 0, SP.Heal);
    expect(g.s.members[1].hp).toBeGreaterThan(20);
    g.s.members[2].status = 'D';
    g.s.mixtures[SP.Resurrect] = 1;
    g.s.members[0].mp = 50;
    await castSpell(g, view, 0, SP.Resurrect);
    expect(g.s.members[2].status).toBe('G');
  });
});

describe('the healer’s "Who is in need?"', () => {
  /** Britain's healer, the party the Avatar, Iolo and Geoffrey, all well at 100 of 100, with `gold`. */
  function healer(gold: number): ReturnType<typeof atShop> {
    const b = atShop(data, 6, 'healer');
    const s = b.g.s;
    s.size = 3;
    s.gold = gold;
    ['Avatar', 'Iolo', 'Geoffrey'].forEach((n, i) => Object.assign(s.members[i], { name: n, hp: 100, maxHp: 100, status: 'G' }));
    return b;
  }

  it('takes the only one in need without the list, their name echoed', async () => {
    const { g, p, dir } = healer(500);
    g.s.members[2].status = 'P';
    steps(g, p, ['Yes', 'Curing', 'Yes', 'No']);
    await talkTo(g, dir, fakeView());
    expect(g.s.members[2].status).toBe('G');
    expect(said(p)).toMatch(/Who is in need\?[\s\S]*Geoffrey[\s\S]*A curing will cost thee 100gp/);
  });

  it('starts the list on the most hurt where two need it', async () => {
    const { g, p, dir } = healer(500);
    g.s.members[1].hp = 90;
    g.s.members[2].hp = 30;
    let at = -1;
    steps(g, p, ['Yes', 'Healing']);
    const next = p.next!;
    p.next = () => {
      if (g.menuShown?.title === 'Who is in need?') at = g.menuShown.at;
      return next();
    };
    await expect(talkTo(g, dir, fakeView())).rejects.toThrow(/ran out of keys/);
    expect(at).toBe(2);
  });
});
