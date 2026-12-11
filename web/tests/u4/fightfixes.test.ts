import { beforeAll, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { fight, reachFoe } from '../../src/u4/game/combat.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { foesTurn } from '../../src/u4/game/foes.ts';
import { attackAt } from '../../src/u4/game/freeAim.ts';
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

  describe('Get chest beside the member, in Story and Modern (the owner’s, 2026-12-10)', () => {
    const CHEST = 0x3c;
    const FLOOR = 0x16;
    /** A fight of two, the first at (2, 5), with chests at `at`. */
    const chests = (at: [number, number][], rules: 'modern' | 'story' | 'classic' = 'modern'): ReturnType<typeof field> => {
      const f = field([[8, 8]], 2);
      f.g.options.rules = rules;
      f.g.options.input = 'letters'; // G read as it is (the menu's test uses the controller's A)
      for (const [x, y] of at) f.b.field[y * 11 + x] = CHEST;
      return f;
    };

    it('takes the only chest in reach at once - beside, no way asked', async () => {
      const { g, p, view, b, said } = chests([[3, 5]]);
      const gold = g.s.gold;
      p.keys.push(0x47); // G
      await expect(fight(g, view)).rejects.toThrow(/ran out of keys/);
      expect(b.field[5 * 11 + 3]).toBe(FLOOR);
      expect(g.s.gold).toBeGreaterThan(gold);
      expect(said).toContain('The Chest Holds:');
      expect(b.turn).toBe(1); // the turn spent
    });

    it('asks the way where more than one is in reach - arrows round the member; A the one underfoot', async () => {
      const marks: [number, number, string | undefined][] = [];
      const { g, p, view, b } = chests([
        [2, 5],
        [3, 5],
      ]);
      g.draw.aim = (x, y, mark) => void marks.push([x, y, mark]);
      p.keys.push(0x47, Pad.A);
      await expect(fight(g, view)).rejects.toThrow(/ran out of keys/);
      expect(marks).toContainEqual([2, 5, 'direction']);
      expect(b.field[5 * 11 + 2]).toBe(FLOOR);
      expect(b.field[5 * 11 + 3]).toBe(CHEST);
      expect(b.turn).toBe(1);
    });

    it('takes the one the way chosen; a way with none is no answer; B keeps the turn', async () => {
      const way = chests([
        [2, 4],
        [3, 5],
      ]);
      way.p.keys.push(0x47, K.Left, K.Right); // west has none: asked on
      await expect(fight(way.g, way.view)).rejects.toThrow(/ran out of keys/);
      expect(way.b.field[5 * 11 + 3]).toBe(FLOOR);
      expect(way.b.field[4 * 11 + 2]).toBe(CHEST);
      const back = chests([
        [2, 4],
        [3, 5],
      ]);
      back.p.keys.push(0x47, Pad.B);
      await expect(fight(back.g, back.view)).rejects.toThrow(/ran out of keys/);
      expect([back.b.field[4 * 11 + 2], back.b.field[5 * 11 + 3], back.b.turn]).toEqual([CHEST, CHEST, 0]);
    });

    it('is the first line of the menu, and takes the chest beside from there', async () => {
      const { g, p, view, b } = chests([[2, 6]], 'story');
      g.options.input = 'controller';
      p.keys.push(Pad.A, Pad.A); // the menu, its first line
      await expect(fight(g, view)).rejects.toThrow(/ran out of keys/);
      expect(b.field[6 * 11 + 2]).toBe(FLOOR);
    });

    it('in Classic only the chest underfoot, as 1985: beside it is Not Here!', async () => {
      const { g, p, view, b, said } = chests([[3, 5]], 'classic');
      p.keys.push(0x47);
      await expect(fight(g, view)).rejects.toThrow(/ran out of keys/);
      expect(said).toContain('Not Here!');
      expect([b.field[5 * 11 + 3], b.turn]).toEqual([CHEST, 1]);
    });
  });

  describe('a swing shown over who is struck at, not in their place (the owner’s, 2026-12-10)', () => {
    /** The fight's show, what it was asked noted: a swing ('blow') or a tile in place of what stands there. */
    function shown(f: ReturnType<typeof field>): string[] {
      const out: string[] = [];
      f.g.options.input = 'letters'; // A and Space read as 1985's
      f.view.show = {
        tile: (x, y, t) => void out.push(`tile ${x},${y} ${t.toString(16)}`),
        blow: (x, y) => void out.push(`blow ${x},${y}`),
        view: () => {},
        clear: () => {},
        row: () => {},
      };
      return out;
    }

    it('a foe’s swing at a member', async () => {
      const f = field([[3, 5]], 2);
      const seen = shown(f);
      f.b.foes[0]!.hp = 255;
      await foesTurn(f.g, f.view); // the orc beside the first member swings
      expect(seen).toContain('blow 2,5');
      expect(seen.filter((t) => t.startsWith('tile 2,5'))).toEqual([]);
    });

    it('a member’s swing at a foe, by way and by the crosshair', async () => {
      const way = field([[3, 5]]);
      const seen = shown(way);
      way.p.keys.push(0x41, K.Right);
      await fight(way.g, way.view).catch(() => {});
      expect(seen[0]).toBe('blow 3,5');
      const aimed = field([[3, 5]]);
      const at = shown(aimed);
      await attackAt(aimed.g, aimed.view, 0, 3, 5);
      expect(at[0]).toBe('blow 3,5');
    });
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
