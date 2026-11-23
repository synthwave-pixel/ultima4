import { beforeAll, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { fight, type CombatView } from '../../src/u4/game/combat.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import type { FakePlatform } from '../helpers.ts';
import { field, type Fight } from './fightHelpers.ts';
import { steps, u4Files } from './helpers.ts';

/**
 * A fight's log as the play screen prints it (play.ts say, write): each member's moves under their own name - never
 * counted on the member's before - and every attack "Attack: <way>" on one line, as Britannia's.
 */

const data = loadU4Data(u4Files());
beforeAll(() => useLexicon(u4Lexicon(data)));

/** The log's rows as the screen shows them (0x0c-0x17, columns 0x18-0x26), those with anything on. */
const log = (p: FakePlatform): string[] =>
  p.rows
    .slice(0x0c, 0x18)
    .map((r) => r.slice(0x18, 0x27).join('').trimEnd())
    .filter((r) => r !== '');

/** The fight `f`'s view printing into the log as play.ts does; every view drawn, the log as it then stood. */
function logged(f: Fight): { view: CombatView; seen: string[][] } {
  const g = f.g;
  g.text.setWindow(2, 0x18, 0xc, 0x26, 0x17); // the log as play.ts lays it (LOG_RIGHT)
  g.text.select(2);
  const seen: string[][] = [];
  const print = (t: string): void => {
    g.text.select(2);
    g.print(t);
  };
  const view: CombatView = {
    ...f.view,
    say: (t) => print(`${t}\n`),
    write: print,
    draw: () => void seen.push(log(f.p)),
  };
  return { view, seen };
}

describe("a fight's log", () => {
  it('never counts one member’s move on the line of the member before', async () => {
    const f = field([[9, 9]], 2);
    f.g.s.members[0].name = 'Al';
    f.g.s.members[1].name = 'Bo';
    const { view, seen } = logged(f);
    f.p.keys.push(K.Up, K.Up, K.Up, K.Up);
    await expect(fight(f.g, view)).rejects.toThrow(/ran out of keys/);
    for (const rows of seen) expect(rows.filter((r) => r.includes('(x'))).toEqual([]);
    expect(log(f.p).slice(-5)).toEqual(['Al with Sword', 'North', 'Bo with Sword', 'North', 'Al with Sword']);
  });

  it('still folds one member’s Pass made again, their name with it', async () => {
    const f = field([[9, 9]]);
    const { view } = logged(f);
    f.p.keys.push(Pad.B, Pad.B, Pad.B);
    await expect(fight(f.g, view)).rejects.toThrow(/ran out of keys/);
    const rows = log(f.p);
    expect(rows.filter((r) => r.startsWith('Pass'))).toEqual(['Pass (x3)']);
    expect(rows.filter((r) => r.endsWith('(x3)'))).toHaveLength(2);
  });

  it('says every attack with its way on one line: the menu’s, the snap’s, A’s and X’s asked', async () => {
    for (const [name, keys, setup] of [
      ['menu', [Pad.A, 'Attack (east)'], () => {}],
      ['snap', [Pad.X], () => {}],
      ['A', [0x41, K.Right], (f: Fight) => (f.g.options.input = 'letters')],
      ['X asked', [Pad.X, K.Right], (f: Fight) => (f.g.options.autoAim = false)],
    ] as [string, (string | number)[], (f: Fight) => void][]) {
      const f = field([[3, 5]]);
      f.b.foes[0]!.hp = 250;
      f.g.options.autoAim = true;
      setup(f);
      const { view } = logged(f);
      steps(f.g, f.p, keys);
      await expect(fight(f.g, view), name).rejects.toThrow(/ran out of keys|script/);
      expect(log(f.p), name).toContain('Attack: East');
    }
  });

  it('ends the line of an attack backed out of', async () => {
    const f = field([[8, 8]]);
    f.g.s.members[0].name = 'Al';
    f.g.options.autoAim = false;
    const { view } = logged(f);
    f.p.keys.push(Pad.X, Pad.B);
    await expect(fight(f.g, view)).rejects.toThrow(/ran out of keys/);
    expect(log(f.p).slice(-2)).toEqual(['Attack:', 'Al with Sword']);
  });
});
