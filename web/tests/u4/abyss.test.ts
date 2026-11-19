import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { ABYSS, EAST } from '../../src/u4/game/dungeon.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { enter } from '../../src/u4/game/town.ts';
import { ABYSS_MOUTH } from '../../src/u4/game/use.ts';
import { data, memoryStore, party } from './magicHelpers.ts';
import { script } from './menuScript.ts';

/**
 * The Great Stygian Abyss (plan 9c): Enter at its mouth (C_3FB9, U4_EXPLO.C) - the bell, book and candle held and
 * used, or "Can't!" - and its altars (C_0311 at location 0x18, U4_USE.C).
 */

beforeEach(memoryStore);
afterEach(() => useStore());

/** U4.H's ST_ bits: the three held, and the three used. */
const HELD = { candle: 2, book: 3, bell: 4 };
const USED = { candle: 10, book: 11, bell: 12 };
const ALL_SIX = Object.values(HELD)
  .concat(Object.values(USED))
  .reduce((a, b) => a | (1 << b), 0);
const THREE_HELD = Object.values(HELD).reduce((a, b) => a | (1 << b), 0);
const ranOut = (play: Promise<unknown>) => expect(play).rejects.toThrow(/ran out of keys/);
const NAME = data.exe.placeNames[ABYSS - 1];

/** A party of one on foot at the Abyss's mouth holding `items`. */
function atMouth(items: number): ReturnType<typeof party> {
  const it = party();
  [it.g.s.x, it.g.s.y] = ABYSS_MOUTH;
  it.g.s.items = items;
  return it;
}

describe('the mouth (C_3FB9)', () => {
  it('goes in with the six, Can’t! without any one of them', () => {
    for (const bit of [...Object.values(HELD), ...Object.values(USED)]) {
      const { g, said } = atMouth(ALL_SIX & ~(1 << bit));
      expect(
        enter(g, (t) => void said.push(t)),
        `bit ${bit}`,
      ).toBe(false);
      expect(said).toEqual(["Enter Can't!"]);
      expect([g.s.location, g.inDungeon]).toEqual([0, false]);
    }
    const { g, said } = atMouth(ALL_SIX);
    expect(enter(g, (t) => void said.push(t))).toBe(true);
    expect(said.join('\n')).toMatch(new RegExp(`^Enter ${NAME.replace(/[!]/g, '\\$&')}`));
    expect([g.s.location, g.s.x, g.s.y, g.s.z, g.s.facing]).toEqual([ABYSS, 1, 1, 0, EAST]);
    expect([g.s.outX, g.s.outY]).toEqual(ABYSS_MOUTH);
    expect(g.dungeon!.levels[0][1 * 8 + 1]).toBe(0x10); // the ladder up, the way out
    expect(g.journal.entered).toContain(ABYSS);
  });

  it('goes in on foot only', () => {
    const { g, said } = atMouth(ALL_SIX);
    g.s.transport = 0x14; // a horse
    expect(enter(g, (t) => void said.push(t))).toBe(false);
    expect(said.at(-1)).toBe('Only on foot!');
    expect(g.s.location).toBe(0);
  });

  it('offers Use first and Enter grey (Can’t!) till the three are used, then goes in - by pad alone', async () => {
    const { g, p } = atMouth(THREE_HELD);
    const seen = script(g, p, [Pad.A, 'Use', 'Bell', Pad.A, 'Use', 'Book', Pad.A, 'Use', 'Candle', Pad.A, 'Enter']);
    await ranOut(new U4Play(g).run());
    const first = seen.find((m) => m.title === 'Commands')!;
    expect(first.labels[0]).toBe('Use');
    const enterAt = first.labels.indexOf('Enter');
    expect(first.enabled[enterAt]).toBe(false);
    const commands = seen.filter((m) => m.title === 'Commands');
    const last = commands.at(-1)!;
    expect(last.labels[0]).not.toBe('Use');
    expect(last.enabled[last.labels.indexOf('Enter')]).not.toBe(false);
    expect([g.s.location, g.s.z, g.s.x, g.s.y]).toEqual([ABYSS, 0, 1, 1]);
  });

  it('says Enter Can’t! to E typed without the six, and stays in Britannia', async () => {
    const { g, p } = atMouth(THREE_HELD);
    g.options.input = 'letters';
    p.keys.push(0x45);
    await ranOut(new U4Play(g).run());
    expect(p.log.replace(/\s+/g, ' ')).toContain("Enter Can't!");
    expect(g.s.location).toBe(0);
  });

  it('klimbs out of level 1 to the mouth', async () => {
    const { g, p } = atMouth(ALL_SIX);
    script(g, p, [Pad.A, 'Enter', Pad.A, 'Climb']);
    await ranOut(new U4Play(g).run());
    expect([g.s.location, g.s.x, g.s.y]).toEqual([0, ...ABYSS_MOUTH]);
  });
});
