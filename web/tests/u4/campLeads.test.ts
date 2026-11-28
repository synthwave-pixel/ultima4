import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { campWanted } from '../../src/u4/game/camp.ts';
import { dungeonOffers } from '../../src/u4/game/dungeonPlay.ts';
import { manaCap } from '../../src/u4/game/move.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { DECEIT, inDungeon } from './dungeonHelpers.ts';
import { memoryStore, party } from './magicHelpers.ts';

/**
 * Hole up leads A's menu when a camp would heal (Ultima V's targets.ts campWanted; the owner's, 2026-11-27): a new
 * hundred moves since the last rest, and someone hurt, short of magic, or asleep. Otherwise it stays where it was,
 * its note saying a camp now would heal nothing - one in eight is ambushed all the same.
 */

beforeEach(memoryStore);
afterEach(() => useStore());

function rested(g: ReturnType<typeof party>['g']): void {
  for (let i = 0; i < g.s.size; i++) {
    const m = g.s.members[i];
    Object.assign(m, { status: 'G', hp: m.maxHp, mp: manaCap(m.cls, m.int) });
  }
}

describe('campWanted', () => {
  it('a new hundred moves and someone to mend', () => {
    const { g } = party(2, 0);
    rested(g);
    g.s.moves = 500;
    g.s.lastCamp = 4;
    expect(campWanted(g)).toBe(false); // nobody to mend
    g.s.members[1].hp -= 10;
    expect(campWanted(g)).toBe(true);
    g.s.lastCamp = Math.floor(g.s.moves / 100);
    expect(campWanted(g)).toBe(false); // rested this hundred
    g.s.lastCamp = 4;
    rested(g);
    g.s.members[0].mp = 0;
    expect(campWanted(g)).toBe(manaCap(g.s.members[0].cls, g.s.members[0].int) > 0);
    rested(g);
    g.s.members[1].status = 'S';
    expect(campWanted(g)).toBe(true);
    g.s.transport = 0x14; // on horseback: no camp
    expect(campWanted(g)).toBe(false);
  });
});

describe('A’s menu', () => {
  const firstLine = async (g: ReturnType<typeof party>['g'], p: ReturnType<typeof party>['p']) => {
    let shown: { labels: string[]; notes: (string | undefined)[] } | null = null;
    let i = 0;
    p.next = () => {
      if (g.menuShown && !shown) shown = { labels: [...g.menuShown.labels], notes: [] };
      return i++ === 0 ? Pad.A : undefined;
    };
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    return shown!.labels;
  };

  it('Britannia: Hole up first when it would heal, in its place when not', async () => {
    const a = party(2, 0);
    rested(a.g);
    a.g.s.members[1].hp -= 50;
    a.g.s.moves = 500;
    a.g.s.lastCamp = 4;
    expect((await firstLine(a.g, a.p))[0]).toBe('Hole up');
    const b = party(2, 0);
    rested(b.g);
    expect((await firstLine(b.g, b.p))[0]).not.toBe('Hole up');
  });

  it('below: Hole up first when it would heal (light lit, nothing underfoot)', () => {
    const it = inDungeon(DECEIT, 2);
    const g = it.g;
    [g.s.x, g.s.y, g.s.z] = [3, 3, 0];
    g.dungeon!.levels[0][3 * 8 + 3] = 0;
    g.s.flying = 30;
    rested(g);
    g.s.members[0].hp -= 50;
    g.s.moves = 500;
    g.s.lastCamp = 4;
    const screen = { say: () => {}, panel: () => {}, draw: () => {}, idle: () => {} } as never;
    expect(dungeonOffers(g, screen)[0].label).toBe('Hole up');
    g.s.lastCamp = 5;
    const lines = dungeonOffers(g, screen);
    expect(lines[0].label).not.toBe('Hole up');
    expect(lines.find((o) => o.label === 'Hole up')?.note).toMatch(/heal/i);
  });
});
