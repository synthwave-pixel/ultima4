import { beforeAll, describe, expect, it } from 'vitest';
import { useLexicon } from '../../src/game/lexicon.ts';
import { Pad } from '../../src/game/io.ts';
import * as speech from '../../src/game/speech.ts';
import { readCombatMap } from '../../src/u4/data/combatMaps.ts';
import { beginBattle } from '../../src/u4/game/battle.ts';
import { creatureIndex } from '../../src/u4/game/blows.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { talkTo } from '../../src/u4/game/talk.ts';
import { manaCap } from '../../src/u4/game/move.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { steps, u4Files } from './helpers.ts';
import { atShop, fakeView, said } from './shopHelpers.ts';

const data = loadU4Data(u4Files());
beforeAll(() => useLexicon(u4Lexicon(data)));

const BRITAIN = 6;
const MINOC = 9;
const SKARA_BRAE = 11;
const ROGUE = 0xc8;

/** A roll that never brings the rats' word, the ambush or the ghost (none of the masks clear). */
const quiet = (): number => 0xff;

/**
 * The game's rolls: a night's hit points (0-49) `heal`, the next of `first` for the others, and after them a sequence
 * that goes round (a fight's foes placed in empty slots).
 */
function rolls(heal: number, first: number[]): (lo: number, hi: number) => number {
  let i = 0;
  let seed = 7;
  return (_lo, hi) => {
    if (hi === 49) return heal;
    if (i < first.length) return first[i++];
    seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; // the high bits: the low ones of a small generator go round short
    return (seed >>> 16) & 0xff;
  };
}

describe('the inn (SHP_inn)', () => {
  it('gets the horse out first', async () => {
    const { g, p, dir } = atShop(data, BRITAIN, 'inn');
    g.s.transport = 0x14;
    await talkTo(g, dir, fakeView());
    expect(said(p)).toMatch(/The Innkeeper says: Get that horse out of here!!!/);
  });

  it('rents the room for its price, or sends the party away', async () => {
    const { g, p, dir } = atShop(data, BRITAIN, 'inn');
    g.random = quiet;
    g.s.gold = 100;
    steps(g, p, ['Yes', 'Yes']);
    await talkTo(g, dir, fakeView());
    expect(said(p)).toMatch(/The Innkeeper says: Welcome to Britannia Manor I am Jason\. Are you in need of lodging\?/);
    expect(said(p)).toMatch(/We have a modest sized room with 1 bed for 15gp\. Take it\?/);
    expect(said(p)).toMatch(/Very good\. {1,2}Have a pleasant night\. Morning!/);
    expect([g.s.gold, g.s.x, g.s.y]).toEqual([85, 0x1d, 0x06]);
    const no = atShop(data, BRITAIN, 'inn');
    steps(no.g, no.p, ['Yes', 'No']);
    await talkTo(no.g, no.dir, fakeView());
    expect(said(no.p)).toMatch(/You won't find a better deal in this towne!/);
    const poor = atShop(data, BRITAIN, 'inn');
    poor.g.s.gold = 5;
    steps(poor.g, poor.p, ['Yes', 'Yes']);
    await talkTo(poor.g, poor.dir, fakeView());
    expect(said(poor.p)).toMatch(/If you can't pay, you can't stay! Good Bye\./);
    const away = atShop(data, BRITAIN, 'inn');
    steps(away.g, away.p, ['No']);
    await talkTo(away.g, away.dir, fakeView());
    expect(said(away.p)).toMatch(/Jason says: Then you have come to the wrong place! Good Day\./);
  });

  it('rents Minoc’s three rooms at 30, 60 and 90', async () => {
    for (const [beds, gold, x, y] of [
      ['1 bed 30gp', 70, 2, 6],
      ['2 beds 60gp', 40, 2, 2],
      ['3 beds 90gp', 10, 8, 2],
    ] as const) {
      const { g, p, dir } = atShop(data, MINOC, 'inn');
      g.random = quiet;
      g.s.gold = 100;
      steps(g, p, ['Yes', beds]);
      await talkTo(g, dir, fakeView());
      expect(said(p)).toMatch(/We have three rooms available, a 1, 2 and 3 bed room for 30, 60 and 90gp each\./);
      expect([g.s.gold, g.s.x, g.s.y]).toEqual([gold, x, y]);
    }
  });

  it('rests the party: sleepers woken, 100-198 hit points, magic full, poison kept in Classic (the Apple II’s)', async () => {
    const { g, p, dir } = atShop(data, BRITAIN, 'inn');
    g.options.rules = 'classic';
    const s = g.s;
    s.size = 4;
    s.gold = 100;
    g.random = rolls(24, [0xff, 0xff, 0xff]);
    for (const [i, status] of ['G', 'S', 'P', 'D'].entries()) {
      const m = s.members[i];
      [m.status, m.hp, m.maxHp, m.mp, m.cls, m.int] = [status, 10, 800, 0, 0, 20];
    }
    steps(g, p, ['Yes', 'Yes']);
    await talkTo(g, dir, fakeView());
    expect(s.members.slice(0, 4).map((m) => [m.status, m.hp, m.mp])).toEqual([
      ['G', 158, manaCap(0, 20)],
      ['G', 158, manaCap(0, 20)],
      ['P', 158, manaCap(0, 20)],
      ['D', 10, 0],
    ]);
  });

  it('cures the poisoned overnight in Story and Modern (the owner’s, as the PC)', async () => {
    for (const rules of ['story', 'modern'] as const) {
      const { g, p, dir } = atShop(data, BRITAIN, 'inn');
      g.options.rules = rules;
      g.s.size = 1;
      g.s.gold = 100;
      g.random = rolls(24, [0xff, 0xff, 0xff]);
      [g.s.members[0].status, g.s.members[0].hp, g.s.members[0].maxHp] = ['P', 10, 800];
      steps(g, p, ['Yes', 'Yes']);
      await talkTo(g, dir, fakeView());
      expect([rules, g.s.members[0].status]).toEqual([rules, 'G']);
    }
  });

  it('ambushes one night in eight: rogues on INN.CON, the whole party, no chest after', async () => {
    const { g, p, dir } = atShop(data, BRITAIN, 'inn');
    const s = g.s;
    s.size = 2;
    s.gold = 100;
    for (const m of s.members.slice(0, 2)) [m.status, m.hp, m.maxHp] = ['G', 100, 100];
    let fought = false;
    // The rats' word not said (0xff), the ambush's roll 0; then the fight's own.
    g.random = rolls(0, [0xff, 0]);
    const view = fakeView(g);
    const before = [...g.monsters.baseTile];
    view.combat.draw = () => {
      const b = g.battle!;
      if (fought) return;
      fought = true;
      expect(b.field).toEqual(readCombatMap(data.files.get('INN.CON')).map);
      expect(b.foes.filter((f) => f).every((f) => f!.tile === ROGUE || f!.tile === data.exe.monsterPartners[creatureIndex(ROGUE)])).toBe(
        true,
      );
      expect(b.party.filter((m) => m)).toHaveLength(2);
      // Gone from the field: the fight fled at once.
      b.party.fill(null);
    };
    steps(g, p, ['Yes', 'Yes']);
    await talkTo(g, dir, view);
    expect(fought).toBe(true);
    expect(said(p)).toMatch(/In the middle of the night, while out for a stroll\.\.\./);
    expect(said(p)).toMatch(/Morning!/);
    expect(g.monsters.baseTile).toEqual(Uint8Array.from(before));
    expect(g.battle).toBeNull();
  });

  it('reads the stroll and puts the speech box away before the ambush’s fight, the Dialog on Play', async () => {
    const { g, p, dir } = atShop(data, BRITAIN, 'inn');
    Object.assign(g, { inPlay: true });
    g.options.dialog = 'play';
    g.s.gold = 100;
    g.s.size = 1;
    [g.s.members[0].status, g.s.members[0].hp, g.s.members[0].maxHp] = ['G', 100, 100];
    g.random = rolls(0, [0xff, 0]);
    const view = fakeView(g);
    let atFight: [unknown, boolean] | null = null;
    view.combat.draw = () => {
      if (atFight) return;
      atFight = [speech.boxShown(g), /while out for a stroll/.test(said(p))];
      g.battle!.party.fill(null);
    };
    steps(g, p, ['Yes', 'Yes']);
    // The box's pages turned with A as they wait; the menus answered by label.
    const menus = p.next!;
    let presses = 0;
    p.next = () => {
      if (++presses > 200) throw new Error('stuck');
      return speech.waitsForKey(g) ? Pad.A : menus();
    };
    await talkTo(g, dir, view);
    expect(atFight).toEqual([null, true]);
    expect(said(p)).toMatch(/Morning!/);
  });

  it('brings Isaac the ghost to Skara Brae’s inn one night in four', async () => {
    const { g, p, dir } = atShop(data, SKARA_BRAE, 'inn');
    g.s.gold = 100;
    // The rats' word not said, no ambush, the ghost's roll 0.
    g.random = rolls(0, [0xff, 0xff, 0]);
    steps(g, p, ['Yes', 'Yes']);
    await talkTo(g, dir, fakeView());
    const n = g.monsters;
    expect([n.baseTile[0], n.tile[0], n.x[0], n.y[0], n.movement[0], n.talk[0]]).toEqual([0x9c, 0x9c, g.s.x - 1, g.s.y, 1, 0x10]);
    expect(said(p)).toMatch(/haunted!/);
  });
});

describe('the camp fight (C_7D92)', () => {
  it('brings a creature’s group in a town, not a townsman alone', () => {
    const { g } = atShop(data, BRITAIN, 'inn');
    g.s.size = 8;
    let most = 0;
    for (let i = 0; i < 200; i++) {
      most = Math.max(most, beginBattle(g, ROGUE, null, 'INN.CON').foes.filter((f) => f).length);
      g.battle = null;
    }
    expect(most).toBeGreaterThan(1);
  });
});
