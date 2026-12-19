/**
 * Ranged: Ultima V, the party's side (freeAim.ts; docs/superpowers/specs/2026-12-02-u4-ranged-u5-design.md): a foe in
 * the weapon's reach on any side, past nothing that blocks; one Attack that opens a crosshair; X at the snap target; a
 * miss landing beside; the dagger, the halberd and the oil as Ultima V's.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { fight } from '../../src/u4/game/combat.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { freeTargets, reachOf } from '../../src/u4/game/freeAim.ts';
import { lineSquares } from '../../src/u4/game/ranged.ts';
import type { U4Game } from '../../src/u4/game/game.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { field, rolls, type Fight } from './fightHelpers.ts';
import { steps, u4Files } from './helpers.ts';

const data = loadU4Data(u4Files());
beforeAll(() => useLexicon(u4Lexicon(data)));

const W = { sword: 6, dagger: 2, sling: 3, bow: 7, oil: 9, halberd: 10 };

/** A fight in Ranged: Ultima V (the member at (2, 5)). */
function u5(foes: [number, number][], size = 1, weapon = W.sword): Fight {
  const f = field(foes, size, weapon);
  (f.g.options as unknown as { ranged: string }).ranged = 'u5';
  return f;
}

/** The fight played till the keys run out; how many foes' halves came meanwhile. */
async function play(g: U4Game, f: Fight): Promise<number> {
  let theirs = 0;
  await expect(fight(g, f.view, async () => void theirs++)).rejects.toThrow(/ran out of keys/);
  return theirs;
}

describe('Ranged: Ultima V, the party’s reach', () => {
  it('reaches a foe off the four lines, within the weapon’s range, past nothing that blocks', () => {
    const bow = u5([[3, 2]], 1, W.bow);
    expect(freeTargets(bow.g, 0)).toEqual([0]);
    const sling = u5([[6, 8]], 1, W.sling); // distance 5, the sling's 4
    expect(reachOf(sling.g, 0)).toBe(4);
    expect(freeTargets(sling.g, 0)).toEqual([]);
    const walled = u5([[4, 1]], 1, W.bow);
    walled.b.field[3 * 11 + 3] = 0x08; // a mountain on the line from (2, 5)
    expect(freeTargets(walled.g, 0)).toEqual([]);
  });

  it('strikes on all eight sides in melee', async () => {
    const f = u5([[3, 6]]);
    expect(freeTargets(f.g, 0)).toEqual([0]);
    f.g.options.autoAim = true;
    f.p.keys.push(Pad.X);
    expect(await fight(f.g, f.view)).toBe('won');
    expect(f.said.some((t) => t.startsWith('Attack: '))).toBe(true);
    expect(f.said).toContain('Orc Killed!');
  });

  it('offers one Attack that opens a crosshair on the snap target; A strikes, B backs out with the turn kept', async () => {
    const f = u5([[4, 3]], 1, W.bow);
    const menus: string[][] = [];
    steps(f.g, f.p, [Pad.A, 'Attack', Pad.A]);
    const next = f.p.next!;
    f.p.next = () => {
      // (The lines offered: with no foe in reach, Attack stands greyed.)
      const m = f.g.menuShown;
      if (m?.title === 'Commands') menus.push(m.labels.filter((_, j) => m.enabled[j] !== false));
      return next();
    };
    expect(await fight(f.g, f.view)).toBe('won');
    expect(menus[0]).toContain('Attack');
    expect(menus[0].some((l) => l.startsWith('Attack ('))).toBe(false);
    expect(f.said).toContain('Orc Killed!');
    const back = u5([[4, 3]], 1, W.bow);
    steps(back.g, back.p, [Pad.A, 'Attack', Pad.B]);
    expect(await play(back.g, back)).toBe(0);
    expect(back.b.foes[0]).not.toBeNull();
  });

  it('moves the crosshair with the d-pad within range, and LB/RB to the next foe', async () => {
    const f = u5(
      [
        [3, 5],
        [2, 8],
      ],
      1,
      W.sling,
    );
    f.b.foes[0]!.hp = 200; // left standing
    const marks: [number, number][] = [];
    f.g.draw.aim = (x, y) => void marks.push([x, y]);
    // On the nearest; right three (the sling's 4 from (2, 5) stops it at (6, 5)), then LB to the other foe, B.
    f.p.keys.push(0x41, K.Right, K.Right, K.Right, K.Right, Pad.LB, Pad.B);
    f.g.options.input = 'letters';
    await play(f.g, f);
    expect(marks[0]).toEqual([3, 5]);
    expect(marks).toContainEqual([6, 5]);
    expect(marks).not.toContainEqual([7, 5]);
    // LB from (6, 5), where no foe stands: the last of them (the member's turn then marks the snap target again).
    const right = marks.findIndex(([x, y]) => x === 6 && y === 5);
    expect(marks.slice(right + 1)).toContainEqual([2, 8]);
  });
});

describe('Ranged: Ultima V, what the crosshair may strike (the final review’s)', () => {
  it('a blow at a foe on ground no blow enters misses, as 1985’s nextSquare does', async () => {
    const f = u5([[3, 4]]); // on the slant beside (2, 5), a sword
    f.b.field[4 * 11 + 3] = 0x08; // a mountain: a zorn's, say
    expect(freeTargets(f.g, 0)).toEqual([]);
    f.p.keys.push(0x41, K.Right, K.Up, K.Enter);
    f.g.options.input = 'letters';
    await play(f.g, f);
    expect(f.b.foes[0]!.hp).toBe(10);
    expect(f.said).toContain('Missed!');
  });

  it('warns Attack! in Modern where an innocent stands in reach, and on the border while the crosshair rests on one', async () => {
    const RAT = 0x90; // not evil (blows.ts notEvil)
    const f = u5([[4, 3]], 1, W.bow);
    Object.assign(f.b.foes[0]!, { tile: RAT, base: RAT });
    f.g.options.rules = 'modern';
    f.b.provoked = true;
    const menus: string[][] = [];
    // The rows reading Attack! at each key: the menu's line stays among them; the border's comes and goes.
    const titled: number[][] = [];
    steps(f.g, f.p, [Pad.A, 'Attack!', K.Up, Pad.B]);
    const next = f.p.next!;
    f.p.next = () => {
      // (The lines offered: with no foe in reach, Attack stands greyed.)
      const m = f.g.menuShown;
      if (m?.title === 'Commands') menus.push(m.labels.filter((_, j) => m.enabled[j] !== false));
      titled.push(f.p.rows.flatMap((r, k) => (r.join('').includes('Attack!') ? [k] : [])));
      return next();
    };
    await play(f.g, f);
    expect(menus[0]).toContain('Attack!');
    // On the rat (the third key): a row reading Attack! the menu had not; moved off it (up), that row no longer does.
    const border = titled[2].filter((k) => !titled[1].includes(k));
    expect(border.length).toBeGreaterThan(0);
    for (const k of border) expect(titled[3]).not.toContain(k);
  });
});

describe('Ranged: Ultima V, a shot', () => {
  it('a miss scatters: onto a member it hurts them, no XP, no karma', async () => {
    const f = u5([[2, 1]], 2, W.bow); // members at (2, 5) and (2, 6); the orc north, in line
    f.b.party[1] = { x: 2, y: 2, prevX: 2, prevY: 2 }; // the second member beside the orc
    const karma = [...f.g.s.karma];
    const xp = f.g.s.members[0].xp;
    // 255 misses (memberHits: 128 + 2 × 50 = 228); the scatter's rolls: x + 1 - 1, y + 2 - 1 = (2, 2); then the blow.
    rolls(f.g, [255, 1, 2, 100]);
    f.p.keys.push(0x41, K.Enter);
    f.g.options.input = 'letters';
    await play(f.g, f);
    expect(f.g.s.members[1].hp).toBeLessThan(100);
    expect(f.b.foes[0]!.hp).toBe(10);
    expect(f.g.s.members[0].xp).toBe(xp);
    expect(f.g.s.karma).toEqual(karma);
  });

  it('the last dagger kept strikes only beside, never thrown', () => {
    const far = u5([[4, 5]], 1, W.dagger);
    far.g.options.rules = 'story';
    far.g.s.weapons[W.dagger] = 0;
    expect(reachOf(far.g, 0)).toBe(1);
    expect(freeTargets(far.g, 0)).toEqual([]);
    const near = u5([[3, 4]], 1, W.dagger);
    near.g.options.rules = 'story';
    near.g.s.weapons[W.dagger] = 0;
    expect(freeTargets(near.g, 0)).toEqual([0]);
  });

  it('a thrown dagger is spent; the halberd strikes two away over a foe between', async () => {
    const d = u5([[4, 5]], 1, W.dagger);
    d.g.s.weapons[W.dagger] = 3;
    d.p.keys.push(0x41, K.Enter);
    d.g.options.input = 'letters';
    expect(await fight(d.g, d.view)).toBe('won');
    expect(d.g.s.weapons[W.dagger]).toBe(2);
    const h = u5(
      [
        [3, 5],
        [4, 5],
      ],
      1,
      W.halberd,
    );
    h.b.foes[0]!.hp = 200;
    h.p.keys.push(0x41, K.Right, K.Enter);
    h.g.options.input = 'letters';
    await play(h.g, h);
    expect(h.b.foes[1]).toBeNull();
    expect(h.b.foes[0]!.hp).toBe(200);
  });

  it('oil is thrown at the square chosen, no range asked, and the square burns', async () => {
    const f = u5([[4, 7]], 1, W.oil);
    f.g.s.weapons[W.oil] = 3;
    f.b.foes[0]!.hp = 200;
    f.p.keys.push(0x41, K.Enter);
    f.g.options.input = 'letters';
    await play(f.g, f);
    expect(f.g.menuShown?.title).not.toBe('Range');
    expect(f.b.field[7 * 11 + 4]).toBe(0x46);
    expect(f.g.s.weapons[W.oil]).toBe(2);
  });
});

describe('Ranged: Ultima IV, as it was', () => {
  it('keeps the four ways: Attack (east), and X Out of reach! off the lines', async () => {
    const menu = field([[3, 5]]);
    steps(menu.g, menu.p, [Pad.A, 'Attack (east)']);
    expect(await fight(menu.g, menu.view)).toBe('won');
    const off = field([[3, 2]], 1, W.bow);
    off.g.options.autoAim = true;
    off.p.keys.push(Pad.X);
    await play(off.g, off);
    expect(off.said).toContain('Out of reach!');
  });
});

describe('Ranged: Ultima V, the small things (the owner’s, 2026-12-02)', () => {
  /** A bow's miss scattered onto the second member, beside the orc at (2, 1). */
  function stray(): Fight {
    const f = u5([[2, 1]], 2, W.bow);
    f.b.party[1] = { x: 2, y: 2, prevX: 2, prevY: 2 };
    f.g.options.input = 'letters';
    f.p.keys.push(0x41, K.Enter);
    return f;
  }

  it('a stray shot that kills a member is heard: their death’s sound', async () => {
    const f = stray();
    Object.assign(f.g.s.members[1], { hp: 1, sex: '\x0c' });
    const heard: [string, number | undefined][] = [];
    f.p.sound.named = (name, arg) => (heard.push([name, arg]), Promise.resolve());
    rolls(f.g, [255, 1, 2, 100]);
    await play(f.g, f);
    expect(f.said).toContain(`${f.g.s.members[1].name} is Killed!`);
    expect(heard).toContainEqual(['death', 0x0c]);
  });

  it('a stray shot that hurts a sleeper wakes them in Story and Modern, not in Classic', async () => {
    for (const [rules, after] of [
      ['modern', 'G'],
      ['story', 'G'],
      ['classic', 'S'],
    ] as const) {
      const f = stray();
      f.g.options.rules = rules;
      f.g.s.members[1].status = 'S';
      rolls(f.g, [255, 1, 2, 100]);
      await play(f.g, f);
      expect(f.g.s.members[1].hp).toBeLessThan(100);
      expect(f.g.s.members[1].status).toBe(after);
    }
  });

  it('“Last Dagger kept” is said only where the blow finds no foe, as Ultima IV’s', async () => {
    const hit = u5([[3, 5]], 1, W.dagger);
    hit.g.options.rules = 'story';
    hit.g.s.weapons[W.dagger] = 0;
    hit.g.options.input = 'letters';
    hit.p.keys.push(0x41, K.Enter);
    await fight(hit.g, hit.view);
    expect(hit.said).not.toContain('Last Dagger kept');
    const swing = u5([[8, 8]], 1, W.dagger);
    swing.g.options.rules = 'story';
    swing.g.s.weapons[W.dagger] = 0;
    swing.g.options.input = 'letters';
    swing.p.keys.push(0x41, K.Right, K.Enter); // at the empty square east
    await play(swing.g, swing);
    expect(swing.said).toContain('Last Dagger kept');
  });

  it('the last oil thrown in Classic sets nothing alight, as Ultima IV’s', async () => {
    const f = u5([[4, 7]], 1, W.oil);
    f.g.options.rules = 'classic';
    f.g.s.weapons[W.oil] = 0;
    f.b.foes[0]!.hp = 200;
    f.g.options.input = 'letters';
    f.p.keys.push(0x41, K.Enter);
    await play(f.g, f);
    expect(f.said).toContain('Last one!');
    expect(f.b.field[7 * 11 + 4]).toBe(0x04);
  });

  it('takes a change of Ranged between two members’ turns', async () => {
    const f = u5([[5, 1]], 2, W.bow);
    f.b.foes[0]!.hp = 200;
    const menus: string[][] = [];
    let n = 0;
    f.p.next = () => {
      // (The lines offered: with no foe in reach, Attack stands greyed.)
      const m = f.g.menuShown;
      if (m?.title === 'Commands') menus.push(m.labels.filter((_, j) => m.enabled[j] !== false));
      const k = [Pad.A, Pad.B, K.Space, Pad.A][n++];
      // After the first member passes: Ranged: Ultima IV, the Gameplay line's other way.
      if (n === 4) (f.g.options as unknown as { ranged: string }).ranged = 'u4';
      return k;
    };
    await play(f.g, f);
    expect(menus[0]).toContain('Attack');
    expect(menus.at(-1)).not.toContain('Attack');
    expect(menus.at(-1)!.some((l) => l.startsWith('Attack'))).toBe(false); // (5, 1) is on neither member's four lines
  });

  it('the magic axe comes back along the line it flew', async () => {
    const f = u5([[5, 4]], 1, 11);
    f.b.foes[0]!.hp = 200;
    const tiles: [number, number, number][] = [];
    f.view.show = {
      tile: (x, y, t) => void tiles.push([x, y, t]),
      blow: (x, y) => void tiles.push([x, y, 0x4d]),
      view: () => {},
      clear: () => {},
      row: () => {},
    };
    f.g.options.input = 'letters';
    f.p.keys.push(0x41, K.Enter);
    await play(f.g, f);
    const back = lineSquares(5, 4, 2, 5);
    const drawn = tiles.filter(([, , t]) => t === 0x4d).map(([x, y]) => [x, y]);
    expect(drawn.slice(-back.length)).toEqual(back);
  });
});
