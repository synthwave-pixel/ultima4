import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { unpackExe } from '../../src/u4/data/exepack.ts';
import { DS } from '../../src/u4/data/itemText.ts';
import { beginRoom } from '../../src/u4/game/battle.ts';
import { KEY_COLOURS, orbCost, ORB_HUNDREDS, ORB_STATS, search, somethingHere, type SearchView } from '../../src/u4/game/search.ts';
import { cellEffect } from '../../src/u4/game/dungeon.ts';
import { dungeonOffers } from '../../src/u4/game/dungeonPlay.ts';
import { useCommand } from '../../src/u4/game/use.ts';
import { DECEIT, HYTHLOTH, inDungeon } from './dungeonHelpers.ts';
import { steps, u4Files } from './helpers.ts';
import { memoryStore } from './magicHelpers.ts';

beforeEach(memoryStore);
afterEach(() => useStore());

const image = unpackExe(u4Files().get('AVATAR.EXE'));
const words = (d: number, n: number): number[] => Array.from({ length: n }, (_, i) => image[DS + d + 2 * i]);

/** A party of `size` below, standing on a cell set to `c` (Deceit's level 1, (3,3)), honor 50; its view. */
function onCell(c: number, size = 2, loc = DECEIT): ReturnType<typeof inDungeon> & { view: SearchView } {
  const it = inDungeon(loc, size);
  [it.g.s.x, it.g.s.y, it.g.s.z] = [3, 3, 0];
  it.g.dungeon!.levels[0][3 * 8 + 3] = c;
  it.g.s.karma.fill(50);
  for (let i = 0; i < size; i++) Object.assign(it.g.s.members[i], { hp: 150, maxHp: 900, str: 20, dex: 48, int: 30, xp: 0 });
  const view: SearchView = { say: (t) => void it.said.push(t), panel: () => {}, draw: () => {} };
  return { ...it, view };
}

describe('Search below (C_B9B2)', () => {
  it('pins the orbs’ hundreds and stats, and the key’s colours, against AVATAR.EXE', () => {
    expect(ORB_HUNDREDS).toEqual(words(0x2e6e, 8));
    expect(ORB_STATS).toEqual([0, 1, 2].map((k) => words(0x2e7e + 16 * k, 8)));
    expect(KEY_COLOURS).toEqual([...image.subarray(DS + 0x10e, DS + 0x111)]);
  });
  it('touches an orb by controller alone: the hundreds by dungeon, the stats to 50 though it kills, the orb gone', async () => {
    const { g, p, said, view } = onCell(0x70, 2, 0x16); // Shame: 400, strength and intelligence
    g.options.rules = 'classic'; // 1985's: the touch may kill (decision 3's Story and Modern below)
    g.s.members[1].str = 48;
    steps(g, p, ['M1']);
    expect(await search(g, view)).toBe(true);
    const m = g.s.members[1];
    expect([m.hp, m.status, m.str, m.dex, m.int]).toEqual([0, 'D', 50, 48, 35]);
    expect(said).toEqual(['Search...', 'You find a Magical Ball...', 'Strength + 5', 'Intelligence + 5']);
    expect(g.dungeon!.levels[0][3 * 8 + 3]).toBe(0);
    // One not conscious: "Disabled!", the orb still there.
    const d = onCell(0x70);
    d.g.s.members[1].status = 'S';
    steps(d.g, d.p, ['M1']);
    await search(d.g, d.view);
    expect([d.said.at(-1), d.g.dungeon!.levels[0][3 * 8 + 3]]).toEqual(['Disabled!', 0x70]);
  });
  it('gives Hythloth’s orbs 800 in Classic and 600 in Story and Modern', async () => {
    for (const [rules, left] of [
      ['classic', 100],
      ['story', 300],
      ['modern', 300],
    ] as const) {
      const { g, view } = onCell(0x70, 1, HYTHLOTH);
      g.options.rules = rules;
      g.s.members[0].hp = 900;
      await search(g, view);
      expect(g.s.members[0].hp, rules).toBe(left);
      expect([g.s.members[0].str, g.s.members[0].dex, g.s.members[0].int]).toEqual([25, 50, 35]);
    }
  });
  it('drinks from each fountain as C_B863', async () => {
    const drink = async (
      c: number,
      set: Partial<{ hp: number; status: string }>,
    ): Promise<{ said: string[]; m: { hp: number; status: string } }> => {
      const { g, view, said } = onCell(c, 1);
      Object.assign(g.s.members[0], set);
      await search(g, view);
      expect(g.dungeon!.levels[0][3 * 8 + 3]).toBe(c); // never used up
      return { said: said.slice(2), m: g.s.members[0] };
    };
    expect((await drink(0x90, {})).said).toEqual(['Hmmm--No Effect!']);
    expect((await drink(0x91, {})).m.hp).toBe(900);
    expect((await drink(0x91, { hp: 900 })).said).toEqual(['Hmmm--No Effect!']);
    const acid = await drink(0x92, {});
    expect([acid.said, acid.m.hp]).toEqual([['Bleck--Nasty!'], 50]);
    const cure = await drink(0x93, { status: 'P' });
    expect([cure.said, cure.m.status]).toEqual([['Hmm--Delicious!'], 'G']);
    expect((await drink(0x93, {})).said).toEqual(['Hmmm--No Effect!']);
    const poison = await drink(0x94, {});
    // Broken at its last hyphen that fits the log's fifteen columns (logFit.ts), not cut mid-word.
    expect([poison.said, poison.m.status, poison.m.hp]).toEqual([['Argh-Choke-\nGasp!'], 'P', 50]);
    const again = await drink(0x94, { status: 'P' });
    expect([again.said, again.m.hp]).toEqual([['Hmmm--No Effect!'], 150]);
  });
  it('finds a dungeon’s stone once, never in Hythloth', async () => {
    const { g, view, said } = onCell(0xb0, 1, 0x13); // Destard: the red
    await search(g, view);
    expect(said.slice(1)).toEqual([`You find the ${g.data.exe.items.stoneColours[2]} stone!`]);
    expect([g.s.stones, g.s.karma[5], g.s.members[0].xp]).toEqual([1 << 2, 55, 200]);
    await search(g, view);
    expect(said.at(-1)).toBe('You find Nothing!');
    const h = onCell(0xb0, 1, HYTHLOTH);
    await search(h.g, h.view);
    expect([h.said.at(-1), h.g.s.stones]).toEqual(['You find Nothing!', 0]);
    const bare = onCell(0x00, 1);
    await search(bare.g, bare.view);
    expect(bare.said.at(-1)).toBe('You find Nothing!');
  });
  it('puts Search first on an orb, a fountain, a stone to find', () => {
    expect(somethingHere(onCell(0x70).g)).toBe(true);
    expect(somethingHere(onCell(0x93).g)).toBe(true);
    expect(somethingHere(onCell(0xb0, 1, 0x13).g)).toBe(true);
    const held = onCell(0xb0, 1, 0x13);
    held.g.s.stones = 1 << 2;
    expect(somethingHere(held.g)).toBe(false);
    expect(somethingHere(onCell(0xb0, 1, HYTHLOTH).g)).toBe(false);
    expect(somethingHere(onCell(0x00).g)).toBe(false);
    expect(somethingHere(onCell(0x40).g)).toBe(false);
  });
  it('backs out of Who touches? with nothing done and no turn', async () => {
    const { g, p, view } = onCell(0x70);
    p.keys.push(Pad.B);
    expect(await search(g, view)).toBe(false);
    expect(g.dungeon!.levels[0][3 * 8 + 3]).toBe(0x70);
  });
});

describe('the Three Part Key (C_01E1) and the stones below (C_0311)', () => {
  /** In Deceit's altar room of Truth (level 8, (1,1)), the member on its middle square, every stone held. */
  function atAltar(): ReturnType<typeof onCell> {
    const it = onCell(0x00, 1);
    [it.g.s.z, it.g.s.x, it.g.s.y, it.g.s.facing] = [7, 1, 1, 2];
    it.g.s.stones = 0xff;
    const b = beginRoom(it.g, () => {});
    b.party[0] = { x: 5, y: 5, prevX: 5, prevY: 5 };
    b.turn = 0;
    it.said.length = 0;
    return it;
  }
  it('fits four stones at an altar room’s middle by controller alone, a third of the key; the wrong four nothing', async () => {
    const { g, p, said, view } = atAltar();
    const c = g.data.exe.items.stoneColours;
    steps(g, p, ['Stones', c[0], c[3], c[5], c[6]]); // blue, green, purple, white
    await useCommand(g, view);
    expect(said.slice(-3, -1)).toEqual(['There are holes for 4 stones. What colors:', 'Thou doth find one third of the Three Part Key!']);
    expect(g.s.items & (1 << 7)).toBe(1 << 7); // Truth's part
    // Experience for the quest (questXp.ts, Modern): 0.05 of a level to each living member for a part of the key: 5 at the second.
    expect(said.at(-1)).toBe('+5 XP');
    // Again: the part held, nothing.
    steps(g, p, ['Stones', c[0], c[3], c[5], c[6]]);
    await useCommand(g, view);
    expect(said.at(-1)).toBe('Hmm...No effect!');
    // The wrong four: nothing.
    const w = atAltar();
    steps(w.g, w.p, ['Stones', c[0], c[1], c[2], c[3]]);
    await useCommand(w.g, w.view);
    expect([w.said.at(-1), w.g.s.items & (1 << 7)]).toEqual(['Hmm...No effect!', 0]);
    // B at a stone: nothing.
    const b = atAltar();
    steps(b.g, b.p, ['Stones', c[0], Pad.B]);
    await useCommand(b.g, b.view);
    expect([b.said.at(-1), b.g.s.items & (1 << 7)]).toEqual(['There are holes for 4 stones. What colors:', 0]);
  });
  it('ends at None owned! when the stones held run out before four, never an empty menu (C_01E1), by pad and keyboard', async () => {
    for (const input of ['controller', 'letters'] as const)
      for (const n of [1, 2, 3]) {
        const { g, p, said, view } = atAltar();
        g.options.input = input;
        const c = g.data.exe.items.stoneColours;
        g.s.stones = (1 << n) - 1; // blue; blue and yellow; blue, yellow and red
        steps(g, p, [n === 1 ? 'Stone' : 'Stones', ...c.slice(0, n)]);
        await useCommand(g, view);
        expect(said.at(-1), `${input}, ${n} held`).toBe(g.data.exe.items.use.lines.noneOwned);
        expect(said.at(-1)).toBe('None owned!');
        expect(g.s.items & (7 << 5)).toBe(0);
      }
  });
  it('says Hmm...No effect! for the stones on a corridor’s altar, and off the middle', async () => {
    const { g, p, said, view } = onCell(0xb0, 1);
    g.s.stones = 1;
    steps(g, p, ['Stone']);
    await useCommand(g, view);
    expect(said.at(-1)).toBe('Hmm...No effect!');
    const off = atAltar();
    off.g.battle!.party[0] = { x: 4, y: 5, prevX: 4, prevY: 5 };
    steps(off.g, off.p, ['Stones']);
    await useCommand(off.g, off.view);
    expect(off.said.at(-1)).toBe('Hmm...No effect!');
  });
});

describe('harm below under Story and Modern (decision 3)', () => {
  it('lets traps, fire, an orb’s touch and a foul fountain hurt but never kill in Story and Modern; Classic’s kill', async () => {
    for (const rules of ['classic', 'story', 'modern'] as const) {
      const kills = rules === 'classic';
      // A pit: the party's blow (a roll under 128, then 20).
      const pit = onCell(0x88, 1);
      pit.g.options.rules = rules;
      pit.g.s.members[0].hp = 5;
      pit.g.random = () => 20;
      cellEffect(pit.g, () => {});
      expect([pit.g.s.members[0].hp, pit.g.s.members[0].status], `${rules} pit`).toEqual(kills ? [0, 'D'] : [1, 'G']);
      const fire = onCell(0xa2, 1);
      fire.g.options.rules = rules;
      fire.g.s.members[0].hp = 5;
      fire.g.random = () => 20;
      cellEffect(fire.g, () => {});
      expect(fire.g.s.members[0].hp, `${rules} fire`).toBe(kills ? 0 : 1);
      // An orb of 400 (Shame's) on 150: left at 1, its stats given.
      const orb = onCell(0x70, 1, 0x16);
      orb.g.options.rules = rules;
      await search(orb.g, orb.view);
      expect([orb.g.s.members[0].hp, orb.g.s.members[0].str], `${rules} orb`).toEqual([kills ? 0 : 1, 25]);
      // Acid and poison (100) on 50.
      for (const c of [0x92, 0x94]) {
        const f = onCell(c, 1);
        f.g.options.rules = rules;
        f.g.s.members[0].hp = 50;
        await search(f.g, f.view);
        expect(f.g.s.members[0].hp, `${rules} fountain ${c.toString(16)}`).toBe(kills ? 0 : 1);
      }
    }
  });
  it('says what an orb’s touch costs, on A’s line and at the touch, in Story and Modern alone', async () => {
    for (const rules of ['classic', 'story', 'modern'] as const) {
      const { g, view, said } = onCell(0x70, 1); // Deceit's: 200
      g.options.rules = rules;
      const screen = { say: (t: string) => view.say(t), panel: () => {}, draw: () => {}, idle: () => {}, search: view } as never;
      const line = dungeonOffers(g, screen).find((o) => o.label === 'Touch (orb)')!;
      expect(line.note, rules).toBe(rules === 'classic' ? undefined : 'Touch the orb: 200 hit points');
      await search(g, view);
      expect(said.includes('Touch the orb: 200 hit points'), rules).toBe(rules !== 'classic');
    }
    expect(orbCost(onCell(0x70, 1, 0x17).g)).toBe('Touch the orb: 600 hit points'); // Hythloth, Modern's
  });
});
