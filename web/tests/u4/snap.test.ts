import { beforeAll, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { fight, hurtMember } from '../../src/u4/game/combat.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { markSnap, snapTarget } from '../../src/u4/game/snap.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { field } from './fightHelpers.ts';
import { u4Files } from './helpers.ts';
import { script } from './menuScript.ts';

const data = loadU4Data(u4Files());
beforeAll(() => useLexicon(u4Lexicon(data)));

describe('snap attacks', () => {
  it('strikes the snap target with X, and says Out of reach! with none, no turn spent', async () => {
    const near = field([[3, 5]]);
    near.p.keys.push(Pad.X);
    expect(await fight(near.g, near.view)).toBe('won');
    expect(near.said).toContain('Orc Killed!');
    const far = field([[8, 8]]);
    far.p.keys.push(Pad.X);
    let theirs = 0;
    await expect(fight(far.g, far.view, async () => void theirs++)).rejects.toThrow(/ran out of keys/);
    expect(far.said).toContain('Out of reach!');
    expect(theirs).toBe(0); // no turn spent: the same member asked again, the foes not yet
  });

  it('cycles the target with LB and RB, and marks it', async () => {
    const { g, p, b, view } = field([
      [3, 5],
      [2, 6],
    ]);
    b.foes[1]!.hp = 5; // the weaker of two as near: first
    expect(snapTarget(g, 0)).toMatchObject({ foe: 1, d: 'S' });
    const marked: [number, number][] = [];
    g.options.snapTargets = true;
    g.draw.aim = (x, y) => void marked.push([x, y]);
    p.keys.push(Pad.RB);
    await expect(fight(g, view)).rejects.toThrow(/ran out of keys/);
    expect(snapTarget(g, 0)).toMatchObject({ foe: 0, d: 'E' });
    expect(marked).toContainEqual([2, 6]);
    expect(marked.at(-1)).toEqual([3, 5]);
  });

  it('keeps the foe struck last while it stands', async () => {
    const { g, p, b, view } = field([
      [3, 5],
      [2, 6],
    ]);
    b.foes[0]!.hp = 200;
    b.foes[1]!.hp = 5;
    p.keys.push(K.Right); // the orc east struck, and standing
    await expect(fight(g, view)).rejects.toThrow(/ran out of keys/);
    expect(snapTarget(g, 0)).toMatchObject({ foe: 0 });
  });
});

describe('Solo', () => {
  it('fights alone in Solo: the others pass, until a blow lands on anyone', async () => {
    const { g, p, view, said } = field([[8, 8]], 2);
    const [one, two] = [g.s.members[0].name, g.s.members[1].name];
    let rounds = 0;
    script(g, p, [Pad.A, 'Solo', K.Up, K.Up, K.Up]);
    const theirs = async (): Promise<void> => {
      if (++rounds === 2) hurtMember(g, 1, 5);
    };
    await expect(fight(g, view, theirs)).rejects.toThrow(/ran out of keys/);
    const asked = said.filter((t) => / with /.test(t)).map((t) => t.split(' with ')[0]);
    expect(asked.slice(0, 3)).toEqual([one, one, one]); // Solo chosen (no turn spent), then two rounds alone
    expect(asked[3]).toBe(one);
    expect(asked[4]).toBe(two); // struck: Solo is over
  });
});

describe('the fight menu’s words', () => {
  it('offers Cancel solo, in sentence case as every line, to the one alone', async () => {
    const { g, p, view } = field([[8, 8]], 2);
    let labels: string[] = [];
    script(g, p, [Pad.A, 'Solo', Pad.A]);
    const next = p.next!.bind(p);
    p.next = () => {
      if (g.menuShown?.labels.includes('Solo') === false) labels = [...g.menuShown.labels];
      return next();
    };
    await expect(fight(g, view)).rejects.toThrow(/ran out of keys/);
    expect(labels).toContain('Cancel solo');
  });

  it('old snapTargets ignored: the mark follows Snap attacks alone (the owner’s, 2026-12-15)', () => {
    const { g } = field([[3, 5]]);
    Object.assign(g.options, { snapTargets: false, autoAim: true });
    const marked: [number, number][] = [];
    g.draw.aim = (x, y) => void marked.push([x, y]);
    markSnap(g, 0);
    expect(marked).toEqual([[3, 5]]);
    g.options.autoAim = false;
    markSnap(g, 0);
    expect(marked).toHaveLength(1);
  });
});
