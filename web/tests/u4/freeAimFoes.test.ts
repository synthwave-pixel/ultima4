/**
 * Ranged: Ultima V, the foes (foes.ts; docs/superpowers/specs/2026-12-02-u4-ranged-u5-design.md): a foe that shoots
 * aims at a member in its reach (ranged.ts foeReach) off the four lines, past nothing that blocks; the member's armour
 * may turn it, and then it lands beside, on whoever is there; foes strike in melee on all eight sides.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { useLexicon } from '../../src/game/lexicon.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { foesTurn } from '../../src/u4/game/foes.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { field, rolls, type Fight } from './fightHelpers.ts';
import { u4Files } from './helpers.ts';

const data = loadU4Data(u4Files());
beforeAll(() => useLexicon(u4Lexicon(data)));

const TROLL = 0xa4;
const GAZER = 0xb8;
const ORC = 0xc0;

/** A fight in Ranged: Ultima V, the party at (2, 5) on, foes of `tile`. */
function u5(foes: [number, number][], tile: number, size = 1): Fight {
  const f = field(foes, size, 6, tile);
  (f.g.options as unknown as { ranged: string }).ranged = 'u5';
  return f;
}

describe('Ranged: Ultima V, a foe’s shot', () => {
  it('a foe that shoots aims at a member in its reach off the four lines', async () => {
    const f = u5([[5, 2]], TROLL); // distance 4 from (2, 5): the troll's reach 5
    rolls(f.g, [0, 40]); // the 1-in-4 shot (Modern: no armour roll, it lands); the blow
    await foesTurn(f.g, f.view);
    expect(f.said.some((t) => / Hit!$/.test(t))).toBe(true);
    expect(f.g.s.members[0].hp).toBeLessThan(100);
    expect([f.b.foes[0]!.x, f.b.foes[0]!.y]).toEqual([5, 2]); // shot, not stepped
  });

  it('never shoots past its reach, nor through a wall: it walks instead', async () => {
    const far = u5([[8, 9]], TROLL); // distance 7
    rolls(far.g, [0], 0);
    await foesTurn(far.g, far.view);
    expect(far.g.s.members[0].hp).toBe(100);
    expect([far.b.foes[0]!.x, far.b.foes[0]!.y]).not.toEqual([8, 9]);
    const walled = u5([[5, 2]], TROLL);
    walled.b.field[3 * 11 + 4] = 0x08; // a mountain on the line from (5, 2) to (2, 5)
    rolls(walled.g, [0], 0);
    await foesTurn(walled.g, walled.view);
    expect(walled.g.s.members[0].hp).toBe(100);
    expect(walled.said.some((t) => / Hit!$/.test(t))).toBe(false);
  });

  it('armour turns a shot, which lands beside, on whoever stands there', async () => {
    const f = u5(
      [
        [5, 2],
        [3, 4],
      ],
      TROLL,
    );
    f.g.options.rules = 'story'; // the armour's roll on a shot: Story's alone (the owner's, 2026-12-02)
    // The second an orc, which shoots nothing, beside the member on the slant, standing its ground (200 hit points).
    Object.assign(f.b.foes[1]!, { tile: ORC, base: ORC, hp: 200 });
    // foesTurn goes from the sixteenth down: the orc first - the Balron's roll (1), its blow past the armour (100), 30;
    // then the troll - its shot (0), turned (skin's 0 turns a 0), the scatter's rolls (2, 0): (2 + 1, 5 - 1) = (3, 4),
    // the orc's square - and its blow on the orc, 90.
    rolls(f.g, [1, 100, 30, 0, 0, 2, 0, 90]);
    await foesTurn(f.g, f.view);
    expect(f.b.foes[1]!.hp).toBeLessThan(200);
    expect(f.said.filter((t) => / Hit!$/.test(t))).toHaveLength(0); // the shot struck no member
  });

  it('poison and sleep roll the armour, then Ultima IV’s resist', async () => {
    const f = u5([[5, 3]], GAZER); // distance 3, the gazer's reach 5: a sleep shot
    f.g.options.rules = 'story';
    rolls(f.g, [0, 100, 1]); // shot; not turned; the resist (odd: fails to take)
    await foesTurn(f.g, f.view);
    expect(f.said).toContain(`${f.g.s.members[0].name} Slept!`);
    expect(f.said).toContain('Failed.');
    expect(f.g.s.members[0].status).toBe('G');
  });
});

describe('Ranged: Ultima V, the armour’s roll by the rules', () => {
  it('in Modern and Classic a shot that reaches a member lands, however good the armour; in Story it may be turned', async () => {
    for (const rules of ['modern', 'classic'] as const) {
      const f = u5([[5, 2]], TROLL);
      f.g.options.rules = rules;
      // The shot, then 0, 2, 2: as an armour roll a 0 turns it and the scatter's (2, 2) would carry it to (3, 6), clear
      // of the member; with no armour roll, the 0 is the blow's.
      rolls(f.g, [0, 0, 2, 2], 100);
      await foesTurn(f.g, f.view);
      expect(f.said.some((t) => / Hit!$/.test(t))).toBe(true);
    }
    const story = u5([[5, 2]], TROLL);
    story.g.options.rules = 'story';
    rolls(story.g, [0, 0, 2, 2], 100); // the shot; turned (a 0); scattered to (3, 6)
    await foesTurn(story.g, story.view);
    expect(story.said.some((t) => / Hit!$/.test(t))).toBe(false);
  });
});

describe('Ranged: Ultima V, foes’ blows', () => {
  it('foes strike on all eight sides', async () => {
    const f = u5([[3, 6]], ORC);
    f.b.foes[0]!.hp = 200; // not fleeing
    rolls(f.g, [1, 100, 7]); // the Balron's roll; past the armour; the blow
    await foesTurn(f.g, f.view);
    expect(f.g.s.members[0].hp).toBeLessThan(100);
    expect([f.b.foes[0]!.x, f.b.foes[0]!.y]).toEqual([3, 6]);
  });
});

describe('Ranged: Ultima IV, as it was', () => {
  it('a troll off the slant shoots along it and misses; an orc on the diagonal steps', async () => {
    const f = field([[5, 1]], 1, 6, TROLL); // (3, -4): the slant (-1, +1) from (5, 1) passes (2, 4), not (2, 5)
    rolls(f.g, [0], 100);
    await foesTurn(f.g, f.view);
    expect(f.g.s.members[0].hp).toBe(100);
    const o = field([[3, 6]], 1, 6, ORC);
    rolls(o.g, [], 100);
    await foesTurn(o.g, o.view);
    expect([o.b.foes[0]!.x, o.b.foes[0]!.y]).not.toEqual([3, 6]);
  });
});
