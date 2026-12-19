import { beforeAll, describe, expect, it } from 'vitest';
import { useLexicon } from '../../src/game/lexicon.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import type { U4Game } from '../../src/u4/game/game.ts';
import { talkTo } from '../../src/u4/game/talk.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { steps, u4Files } from './helpers.ts';
import { atShop, fakeView, said } from './shopHelpers.ts';

const data = loadU4Data(u4Files());
beforeAll(() => useLexicon(u4Lexicon(data)));

const BRITAIN = 6;
const SERPENTS_HOLD = 4;
const SACRIFICE = 4;

/** Britain's healer, the party the Avatar and Iolo, both well at 100 of 100, with `gold`. */
function healer(gold: number): ReturnType<typeof atShop> {
  const b = atShop(data, BRITAIN, 'healer');
  const s = b.g.s;
  s.size = 2;
  s.gold = gold;
  s.members[1].name = 'Iolo';
  for (const m of s.members.slice(0, 2)) [m.hp, m.maxHp, m.status] = [100, 100, 'G'];
  return b;
}

const iolo = (g: U4Game): { hp: number; status: string } => g.s.members[1];

describe('the healer (SHP_healer)', () => {
  it('cures the poisoned for 100, and the poor for nothing', async () => {
    const { g, p, dir } = healer(150);
    g.s.members[1].status = 'P';
    steps(g, p, ['Yes', 'Curing', 'Yes', 'No']);
    await talkTo(g, dir, fakeView());
    expect(said(p)).toMatch(/Welcome unto Wound Healing Celest says: Peace and Joy be with you friend\. Are you in need of help\?/);
    expect(said(p)).toMatch(/Celest asks: Who is in need\?/);
    expect(said(p)).toMatch(/A curing will cost thee 100gp\. Wilt thou pay\?/);
    expect(said(p)).toMatch(/Celest asks: Do you need more help\? .*Celest says: May thy life be guarded by the powers of good\./);
    expect([iolo(g).status, g.s.gold]).toEqual(['G', 50]);
    const poor = healer(50);
    poor.g.s.members[1].status = 'P';
    steps(poor.g, poor.p, ['Yes', 'Curing', 'No']);
    await talkTo(poor.g, poor.dir, fakeView());
    expect(said(poor.p)).toMatch(/I will cure thee for free, but give unto others whenever thou may!/);
    expect([iolo(poor.g).status, poor.g.s.gold]).toEqual(['G', 50]);
    const well = healer(500);
    steps(well.g, well.p, ['Yes', 'Curing', 'Iolo', 'No']);
    await talkTo(well.g, well.dir, fakeView());
    expect(said(well.p)).toMatch(/Thou suffers not from Poison!/);
  });

  it('heals for 200, but not the healthy', async () => {
    const { g, p, dir } = healer(250);
    g.s.members[1].hp = 30;
    steps(g, p, ['Yes', 'Healing', 'Yes', 'No']);
    await talkTo(g, dir, fakeView());
    expect(said(p)).toMatch(/A healing will cost thee 200gp\./);
    expect([iolo(g).hp, g.s.gold]).toEqual([100, 50]);
    const healthy = healer(250);
    steps(healthy.g, healthy.p, ['Yes', 'Healing', 'Iolo', 'No']);
    await talkTo(healthy.g, healthy.dir, fakeView());
    expect(said(healthy.p)).toMatch(/Thou art already quite healthy!/);
    expect(healthy.g.s.gold).toBe(250);
    const refused = healer(250);
    refused.g.s.members[1].hp = 30;
    steps(refused.g, refused.p, ['Yes', 'Healing', 'No', 'No']);
    await talkTo(refused.g, refused.dir, fakeView());
    expect(said(refused.p)).toMatch(/Then I cannot aid thee\./);
    expect([iolo(refused.g).hp, refused.g.s.gold]).toEqual([30, 250]);
  });

  it('raises the dead for 300', async () => {
    const { g, p, dir } = healer(300);
    [g.s.members[1].status, g.s.members[1].hp] = ['D', 0];
    steps(g, p, ['Yes', 'Resurrection', 'Yes', 'No']);
    await talkTo(g, dir, fakeView());
    expect(said(p)).toMatch(/Resurrection will cost thee 300gp\./);
    expect([iolo(g).status, iolo(g).hp, g.s.gold]).toEqual(['G', 1, 0]); // at 1 hit point, not death's 0
    const alive = healer(300);
    steps(alive.g, alive.p, ['Yes', 'Resurrection', 'Iolo', 'No']);
    await talkTo(alive.g, alive.dir, fakeView());
    expect(said(alive.p)).toMatch(/Thou art not dead fool!/);
  });

  it('asks blood of an Avatar of 400 hit points: 5 sacrifice for it, 5 lost for a refusal, an Eighth from 0', async () => {
    const give = healer(0);
    [give.g.s.members[0].hp, give.g.s.members[0].maxHp] = [400, 400];
    give.g.options.rules = 'classic'; // 1985's numbers
    give.g.s.karma[SACRIFICE] = 50;
    steps(give.g, give.p, ['No', 'Yes']);
    await talkTo(give.g, give.dir, fakeView());
    expect(said(give.p)).toMatch(
      /Art thou willing to give 100pts of thy blood to aid others\? .*Thou art a great help\. {1,2}We are in dire need!/,
    );
    expect([give.g.s.members[0].hp, give.g.s.karma[SACRIFICE]]).toEqual([300, 55]);
    const keep = healer(0);
    [keep.g.s.members[0].hp, keep.g.s.members[0].maxHp] = [400, 400];
    keep.g.options.rules = 'classic'; // 1985's karma_dec
    keep.g.s.karma[SACRIFICE] = 0;
    steps(keep.g, keep.p, ['No', 'No']);
    await talkTo(keep.g, keep.dir, fakeView());
    expect(said(keep.p)).toMatch(/Thou hast lost an Eighth!/);
    expect([keep.g.s.members[0].hp, keep.g.s.karma[SACRIFICE]]).toEqual([400, 94]);
    const weak = healer(0);
    steps(weak.g, weak.p, ['No']);
    await talkTo(weak.g, weak.dir, fakeView());
    expect(said(weak.p)).not.toMatch(/thy blood/);
  });

  it('never asks blood of a dead Avatar, healed or not', async () => {
    const dead = healer(0);
    [dead.g.s.members[0].hp, dead.g.s.members[0].maxHp, dead.g.s.members[0].status] = [400, 400, 'D'];
    steps(dead.g, dead.p, ['No']);
    await talkTo(dead.g, dead.dir, fakeView());
    expect(said(dead.p)).not.toMatch(/thy blood/);
  });

  it('serves Serpent’s Hold, which 1985 could not', async () => {
    const { g, p, dir } = atShop(data, SERPENTS_HOLD, 'healer');
    steps(g, p, ['No']);
    await talkTo(g, dir, fakeView());
    expect(said(p)).toMatch(/Welcome unto Courage Healer Windwalker says: Peace and Joy/);
  });

  it('takes letters, as 1985 asked: Y, A, the member’s number', async () => {
    const { g, p, dir } = healer(150);
    g.options.input = 'letters';
    g.s.members[1].status = 'P';
    p.keys.push(0x59, 0x41, 0x32, 0x59, 0x4e); // Y, A, 2, Y, N
    await talkTo(g, dir, fakeView());
    expect([iolo(g).status, g.s.gold]).toEqual(['G', 50]);
  });
});
