import { beforeAll, describe, expect, it } from 'vitest';
import { useLexicon } from '../../src/game/lexicon.ts';
import { attackDir, type CombatView } from '../../src/u4/game/combat.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import type { FightShow } from '../../src/u4/game/fightShow.ts';
import type { U4Game } from '../../src/u4/game/game.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { field, rolls, type Fight } from './fightHelpers.ts';
import { u4Files } from './helpers.ts';

/**
 * 1985's presentation of a fight (fightShow.ts): the hit tile drawn square by square along a shot, a blow and a spell's
 * bolt, and on the one struck (C_3C54 with hit_tile: U4_COMBA.C C_61D1, C_60F1, TryDamage) - drawn only where the
 * screen gives a show, and never spending the game's dice.
 */

const data = loadU4Data(u4Files());
beforeAll(() => useLexicon(u4Lexicon(data)));

const SLING = 3;
const DAGGER = 2;
const MAGIC_AXE = 11;
const WAND = 14;

/** A show that writes down what it draws, in order. */
export function recorded(): { show: FightShow; drawn: string[] } {
  const drawn: string[] = [];
  const show: FightShow = {
    tile: (x, y, t) => void drawn.push(`tile ${x},${y} ${t.toString(16)}`),
    view: () => void drawn.push('view'),
    clear: () => void drawn.push('clear'),
    row: (i) => void drawn.push(`row ${i}`),
  };
  return { show, drawn };
}

/** The fight `f` with a recording show on its view. */
function shown(f: Fight): { view: CombatView; drawn: string[] } {
  const { show, drawn } = recorded();
  return { view: { ...f.view, show }, drawn };
}

/** Every roll asked of the game, while `run` runs. */
async function rollsOf(g: U4Game, run: () => Promise<unknown>): Promise<number[]> {
  const asked: number[] = [];
  const roll = g.random.bind(g);
  g.random = (a, b) => {
    const v = roll(a, b);
    asked.push(v);
    return v;
  };
  await run();
  return asked;
}

describe("the party's blows and shots (1985's hit tiles)", () => {
  it('draws the blow on the square struck, then the hit on the foe', async () => {
    const f = field([[3, 5]]);
    f.b.foes[0]!.hp = 200;
    const { view, drawn } = shown(f);
    await attackDir(f.g, view, 0, 'E');
    expect(drawn).toEqual(['tile 3,5 4d', 'tile 3,5 4f', 'clear']);
  });

  it('draws the blow and takes it away on a miss', async () => {
    const f = field([[3, 5]]);
    rolls(f.g, [255]);
    f.g.s.members[0].dex = 10;
    const { view, drawn } = shown(f);
    await attackDir(f.g, view, 0, 'E');
    expect(f.said).toContain('Missed!');
    expect(drawn).toEqual(['tile 3,5 4d', 'clear']);
  });

  it('flies a sling stone square by square to the foe, the hit on it', async () => {
    const f = field([[6, 5]], 1, SLING);
    f.b.foes[0]!.hp = 200;
    const { view, drawn } = shown(f);
    await attackDir(f.g, view, 0, 'E');
    expect(drawn).toEqual(['tile 3,5 4d', 'tile 4,5 4d', 'tile 5,5 4d', 'tile 6,5 4d', 'tile 6,5 4f', 'clear']);
  });

  it('flies a shot that finds no one to the field’s edge, and takes it away', async () => {
    const f = field([], 1, SLING);
    const { view, drawn } = shown(f);
    await attackDir(f.g, view, 0, 'E');
    expect(drawn.at(0)).toBe('tile 3,5 4d');
    expect(drawn.at(-2)).toBe('tile 10,5 4d');
    expect(drawn.at(-1)).toBe('clear');
  });

  it('draws the magic wand’s bolt and hit in its own tile', async () => {
    const f = field([[4, 5]], 1, WAND);
    f.b.foes[0]!.hp = 200;
    const { view, drawn } = shown(f);
    await attackDir(f.g, view, 0, 'E');
    expect(drawn).toEqual(['tile 3,5 4e', 'tile 4,5 4e', 'tile 4,5 4e', 'clear']);
  });

  it('throws a dagger on from the square beside when no one is there', async () => {
    const f = field([[5, 5]], 1, DAGGER);
    f.g.s.weapons[DAGGER] = 3;
    f.b.foes[0]!.hp = 200;
    const { view, drawn } = shown(f);
    await attackDir(f.g, view, 0, 'E');
    expect(drawn).toEqual(['tile 3,5 4d', 'tile 4,5 4d', 'tile 5,5 4d', 'tile 5,5 4f', 'clear']);
  });

  it('brings the magic axe back to the member after a throw of two squares or more (DrawBlow)', async () => {
    const f = field([[5, 5]], 1, MAGIC_AXE);
    f.b.foes[0]!.hp = 200;
    const { view, drawn } = shown(f);
    await attackDir(f.g, view, 0, 'E');
    expect(drawn).toEqual([
      'tile 3,5 4d',
      'tile 4,5 4d',
      'tile 5,5 4d',
      'tile 5,5 4f',
      'clear',
      'tile 4,5 4d',
      'tile 3,5 4d',
      'tile 2,5 4d',
      'clear',
    ]);
  });

  it('spends the same rolls and says the same with a show as without', async () => {
    const runs = await Promise.all(
      [false, true].map(async (withShow) => {
        const f = field([[3, 5], [6, 5]], 1, SLING); // prettier-ignore
        let n = 7;
        f.g.random = () => (n = (n * 75 + 74) % 65537) & 0xff;
        const view = withShow ? shown(f).view : f.view;
        const asked = await rollsOf(f.g, async () => {
          for (let k = 0; k < 6; k++) await attackDir(f.g, view, 0, 'E');
        });
        return { asked, said: f.said, foes: f.b.foes.map((x) => x?.hp ?? null) };
      }),
    );
    expect(runs[1]).toEqual(runs[0]);
  });

  it('draws nothing and waits for nothing without a show', async () => {
    const f = field([[6, 5]], 1, SLING);
    const slept: number[] = [];
    f.p.sleep = async (ms?: number) => void slept.push(ms ?? 0);
    await attackDir(f.g, f.view, 0, 'E');
    expect(slept).toEqual([]);
  });
});
