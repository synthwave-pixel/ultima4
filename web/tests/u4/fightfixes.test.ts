import { beforeAll, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { fight, reachFoe } from '../../src/u4/game/combat.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { field } from './fightHelpers.ts';
import { u4Files } from './helpers.ts';

const data = loadU4Data(u4Files());
beforeAll(() => useLexicon(u4Lexicon(data)));

const DAGGER = 2;
const OIL = 9;
const FIRE = 0x46;

describe('the owner’s fight fixes', () => {
  it('casts with Y, as C does: backed out of (B), no turn spent', async () => {
    const { g, p, view, said } = field([[8, 8]]);
    p.keys.push(Pad.Y, Pad.B);
    await expect(fight(g, view)).rejects.toThrow(/ran out of keys/);
    expect(said).toContain('Cast Spell!');
    expect(said.filter((t) => / with /.test(t)).length).toBe(2); // the same member asked again
  });

  it('keeps the turn on Blocked! in Story and Modern; Classic spends it, as 1985 (the owner’s, 2026-12-10)', async () => {
    for (const [rules, turn] of [
      ['modern', 0],
      ['story', 0],
      ['classic', 1],
    ] as const) {
      const { g, p, view, said } = field([[8, 8]], 2);
      g.options.rules = rules;
      g.battle!.field[5 * 11 + 3] = 0x08; // a mountain east of the first member, at (2, 5)
      p.keys.push(K.Right);
      await expect(fight(g, view)).rejects.toThrow(/ran out of keys/);
      expect(said).toContain('Blocked!');
      expect([rules, g.battle!.turn]).toEqual([rules, turn]); // asked again, or the next member's turn
    }
  });

  it('spends the turn on Slow progress! in every mode', async () => {
    const { g, p, view, said } = field([[8, 8]], 2);
    g.options.rules = 'modern';
    g.battle!.field[5 * 11 + 3] = 0x05; // scrub east of the first member: slow
    g.random = () => 0; // the roll that slows (none of its low bits)
    p.keys.push(K.Right);
    await expect(fight(g, view)).rejects.toThrow(/ran out of keys/);
    expect(said).toContain('Slow progress!');
    expect(g.battle!.turn).toBe(1);
  });

  it('lets the screen catch up each round while the whole party sleeps', async () => {
    const { g, p, view } = field([[8, 8]], 2);
    for (let i = 0; i < 2; i++) g.s.members[i].status = 'S';
    g.random = () => 1; // 1 & 7: none wakes
    let slept = 0;
    p.sleep = async () => void slept++;
    let rounds = 0;
    const theirs = async (): Promise<void> => {
      if (++rounds === 3) g.s.members[0].status = 'G';
    };
    await expect(fight(g, view, theirs)).rejects.toThrow(/ran out of keys/);
    expect(slept).toBeGreaterThanOrEqual(3);
  });

  it('says a member burned to death is Killed!', async () => {
    const { g, p, b, view, said } = field([[8, 8]], 2);
    b.field[5 * 11 + 2] = FIRE;
    g.s.members[0].hp = 1;
    p.keys.push(Pad.B, Pad.B);
    await expect(fight(g, view)).rejects.toThrow(/ran out of keys/);
    expect(said).toContain(`${g.s.members[0].name} is Killed!`);
  });

  it('keeps the last dagger in Story and Modern: at arm’s length, never thrown', async () => {
    const keep = field([[6, 5]]);
    Object.assign(keep.g.s.members[0], { weapon: DAGGER });
    keep.g.s.weapons[DAGGER] = 0;
    expect(reachFoe(keep.g, 0, 'E')).toBe(-1); // nothing to snap at out of arm's length
    keep.g.options.input = 'letters'; // A and a way: 1985's letter, Classic input's
    keep.p.keys.push(0x41, K.Right);
    await expect(fight(keep.g, keep.view)).rejects.toThrow(/ran out of keys/);
    expect(keep.said).toContain('Last Dagger kept');
    expect([keep.g.s.members[0].weapon, keep.b.foes[0]!.hp]).toEqual([DAGGER, 10]);
    const classic = field([[6, 5]]);
    classic.g.options.rules = 'classic';
    Object.assign(classic.g.s.members[0], { weapon: DAGGER });
    classic.g.s.weapons[DAGGER] = 0;
    expect(reachFoe(classic.g, 0, 'E')).toBe(0);
    classic.g.options.input = 'letters';
    classic.p.keys.push(0x41, K.Right);
    expect(await fight(classic.g, classic.view)).toBe('won'); // thrown, and the orc struck down
    expect(classic.said).toContain('Last one!');
    expect(classic.g.s.members[0].weapon).toBe(0);
  });

  it('keeps the last flask of oil the same way, struck at arm’s length', async () => {
    const { g, p, b, view, said } = field([[3, 5]]);
    g.s.members[0].weapon = OIL;
    g.s.weapons[OIL] = 0;
    g.options.input = 'letters'; // A and a way: 1985's letter, Classic input's
    p.keys.push(0x41, K.Right);
    expect(await fight(g, view)).toBe('won');
    expect(said).toContain('Last Flaming Oil kept');
    expect(g.s.members[0].weapon).toBe(OIL);
    expect(b.foes[0]).toBeNull();
  });
});
