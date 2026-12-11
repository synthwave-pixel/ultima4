import { beforeAll, describe, expect, it } from 'vitest';
import { useLexicon } from '../../src/game/lexicon.ts';
import { Pad } from '../../src/game/io.ts';
import type { Tiles } from '../../src/game/settings.ts';
import { attackDir, fight, slayFoes, startFight, type CombatView } from '../../src/u4/game/combat.ts';
import { attackAt } from '../../src/u4/game/freeAim.ts';
import { castSpell } from '../../src/u4/game/magic.ts';
import { foesTurn, redCaster } from '../../src/u4/game/foes.ts';
import { setAura } from '../../src/u4/game/aura.ts';
import type { MagicView } from '../../src/u4/game/spellCard.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import type { FightShow } from '../../src/u4/game/fightShow.ts';
import type { U4Game } from '../../src/u4/game/game.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { field, rolls, type Fight } from './fightHelpers.ts';
import { u4Files } from './helpers.ts';
import { SP } from './magicHelpers.ts';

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
const BOW = 7;
const OIL = 9;

/** A show that writes down each square drawn with a shot on it (Enhanced's, by weapon): "x,y kindframe". */
function shotRecorder(): { show: FightShow; shots: string[] } {
  const shots: string[] = [];
  const show: FightShow = {
    tile: (x, y, _t, shot) => void (shot && shots.push(`${x},${y} ${shot.kind}${shot.frame}`)),
    blow: () => {},
    view: () => {},
    clear: () => {},
    row: () => {},
  };
  return { show, shots };
}

/** A show that writes down what it draws, in order. */
export function recorded(): { show: FightShow; drawn: string[] } {
  const drawn: string[] = [];
  const show: FightShow = {
    tile: (x, y, t) => void drawn.push(`tile ${x},${y} ${t.toString(16)}`),
    blow: (x, y) => void drawn.push(`tile ${x},${y} 4d`), // a swing: 1985's blow tile, however Enhanced lays it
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

  it("marks each square of a shot with the weapon's, for Enhanced to draw: a stone, an arrow its way, the wand none (the owner's, 2026-12-07)", async () => {
    const marks = async (weapon: number, foe: [number, number], d: 'E' | 'N'): Promise<string[]> => {
      const f = field([foe], 1, weapon);
      f.b.foes[0]!.hp = 200;
      const { show, shots } = shotRecorder();
      await attackDir(f.g, { ...f.view, show }, 0, d);
      return shots;
    };
    expect(await marks(SLING, [5, 5], 'E')).toEqual(['3,5 stone0', '4,5 stone0', '5,5 stone0']);
    expect(await marks(BOW, [5, 5], 'E')).toEqual(['3,5 arrow2', '4,5 arrow2', '5,5 arrow2']);
    expect(await marks(BOW, [2, 3], 'N')).toEqual(['2,4 arrow0', '2,3 arrow0']);
    expect(await marks(WAND, [5, 5], 'E')).toEqual([]);
  });

  it("spins the last dagger thrown, and the magic axe out and back (the owner's, 2026-12-07)", async () => {
    const f = field([[5, 5]], 1, DAGGER);
    f.g.options.rules = 'classic'; // Classic throws the last one (Story and Modern keep it)
    f.g.s.weapons[DAGGER] = 0;
    f.b.foes[0]!.hp = 200;
    const dagger = shotRecorder();
    await attackDir(f.g, { ...f.view, show: dagger.show }, 0, 'E');
    expect(f.said).toContain('Last one!');
    expect(dagger.shots).toEqual(['4,5 dagger1', '5,5 dagger2']);
    const a = field([[5, 5]], 1, MAGIC_AXE);
    a.b.foes[0]!.hp = 200;
    const axe = shotRecorder();
    await attackDir(a.g, { ...a.view, show: axe.show }, 0, 'E');
    expect(axe.shots).toEqual(['3,5 axe1', '4,5 axe2', '5,5 axe3', '4,5 axe1', '3,5 axe2', '2,5 axe3']);
  });

  it("marks a free-aimed arrow its way off the four lines, oil's fire, and the axe's way back (Ranged: Ultima V)", async () => {
    const bow = field([[4, 3]], 1, BOW);
    bow.b.foes[0]!.hp = 200;
    const arrows = shotRecorder();
    await attackAt(bow.g, { ...bow.view, show: arrows.show }, 0, 4, 3);
    expect(arrows.shots).toEqual(['3,4 arrow1', '4,3 arrow1']);
    const oil = field([[5, 5]], 1, OIL);
    oil.g.options.rules = 'classic';
    oil.g.s.weapons[OIL] = 0;
    oil.b.foes[0]!.hp = 200;
    const fire = shotRecorder();
    await attackAt(oil.g, { ...oil.view, show: fire.show }, 0, 5, 5);
    expect(fire.shots).toEqual(['3,5 fire1', '4,5 fire0', '5,5 fire1']);
    const a = field([[5, 4]], 1, MAGIC_AXE);
    a.b.foes[0]!.hp = 200;
    const axe = shotRecorder();
    await attackAt(a.g, { ...a.view, show: axe.show }, 0, 5, 4);
    expect(axe.shots.every((s) => s.includes(' axe'))).toBe(true);
    expect(axe.shots.length).toBeGreaterThan(3);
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

/** A spell's view in the fight `f` with a recording show (castInFight's), the first member with magic and mixtures. */
function spellView(f: Fight): { mview: MagicView; drawn: string[] } {
  const { show, drawn } = recorded();
  f.g.s.members[0].mp = 99;
  f.g.s.mixtures.fill(5);
  return { mview: { say: (t) => f.view.say(t), panel: () => {}, draw: () => {}, idle: () => {}, show }, drawn };
}

describe("the spells' bolts (C_6466) and Tremor", () => {
  it('flies each bolt in its own tile to the first foe and on it: Magic Missile, Fireball, Iceball, Kill', async () => {
    for (const [sp, tile] of [
      [SP.MagicMisl, '4d'],
      [SP.Fireball, '4f'],
      [SP.Iceball, '4e'],
      [SP.Kill, '8c'],
    ] as [number, string][]) {
      const f = field([[5, 5]]);
      f.b.foes[0]!.hp = 250;
      const { mview, drawn } = spellView(f);
      f.p.keys.push(Pad.A); // East, where the foe is
      await castSpell(f.g, mview, 0, sp);
      expect(drawn, String(sp)).toEqual([`tile 3,5 ${tile}`, `tile 4,5 ${tile}`, `tile 5,5 ${tile}`, `tile 5,5 ${tile}`, 'clear']);
    }
  });

  it('flies a bolt with no foe in its line to the edge, and fails', async () => {
    const f = field([[5, 8]]);
    const { mview, drawn } = spellView(f);
    f.p.keys.push(Pad.A); // the bar on a way with a foe: none east, so north first
    f.g.s.members[0].mp = 99;
    await castSpell(f.g, mview, 0, SP.MagicMisl);
    expect(f.said).toContain('Failed!');
    expect(drawn.at(-1)).toBe('clear');
    expect(drawn.slice(0, -1).every((d) => d.endsWith(' 4d'))).toBe(true);
  });

  it('draws Tremor’s 0x4F on each foe it strikes', async () => {
    const f = field([[5, 5], [7, 7]]); // prettier-ignore
    f.b.foes.forEach((x) => x && (x.hp = 250));
    f.b.foes[0]!.hp = 100;
    f.b.foes[1]!.hp = 100;
    f.g.random = () => 0x80; // struck, each
    const { mview, drawn } = spellView(f);
    await castSpell(f.g, mview, 0, SP.Tremor);
    expect(drawn.filter((d) => d.startsWith('tile'))).toEqual(['tile 7,7 4f', 'tile 5,5 4f']);
  });

  it('spends the same rolls with a show as without', async () => {
    const runs = await Promise.all(
      [false, true].map(async (withShow) => {
        const f = field([[5, 5], [5, 2], [8, 5]]); // prettier-ignore
        f.b.foes.forEach((x) => x && (x.hp = 120));
        let n = 3;
        f.g.random = () => (n = (n * 75 + 74) % 65537) & 0xff;
        const { mview } = spellView(f);
        if (!withShow) delete mview.show;
        const asked = await rollsOf(f.g, async () => {
          for (const sp of [SP.MagicMisl, SP.Fireball, SP.Tremor, SP.Kill]) {
            f.p.keys.push(Pad.A);
            await castSpell(f.g, mview, 0, sp);
          }
        });
        return { asked, said: f.said, foes: f.b.foes.map((x) => x?.hp ?? null) };
      }),
    );
    expect(runs[1]).toEqual(runs[0]);
  });
});

describe("the foes' blows and missiles, and the hurt member's row (C_9BE5, C_978C, C_96B9, C_9764)", () => {
  it('draws a blow on the member, then their row flashed about the hurt', async () => {
    const f = field([[3, 5]]);
    f.b.foes[0]!.hp = 80;
    f.g.options.rules = 'classic';
    rolls(f.g, [100, 100, 100, 7]);
    const { view, drawn } = shown(f);
    await foesTurn(f.g, view);
    expect(f.g.s.members[0].hp).toBeLessThan(100);
    expect(drawn).toEqual(['tile 2,5 4d', 'clear', 'row 0', 'row 0', 'clear']);
  });

  it('draws the blow alone where the armour turns it', async () => {
    const f = field([[3, 5]]);
    f.b.foes[0]!.hp = 80;
    rolls(f.g, [100, 100, 50, 7]);
    const { view, drawn } = shown(f);
    await foesTurn(f.g, view);
    expect(drawn).toEqual(['tile 2,5 4d', 'clear']);
  });

  it('flies a missile square by square to the member, and flashes their row with it on them', async () => {
    const f = field([[6, 5]], 1, 6, 0xa4);
    f.b.foes[0]!.hp = 80;
    rolls(f.g, [100]);
    const { view, drawn } = shown(f);
    await foesTurn(f.g, view);
    expect(f.said.some((t) => t.endsWith(' Hit!'))).toBe(true);
    expect(drawn).toEqual(['tile 5,5 4d', 'tile 4,5 4d', 'tile 3,5 4d', 'tile 2,5 4d', 'row 0', 'tile 2,5 4d', 'row 0', 'clear']);
  });

  it("marks evil's sphere - the evil mage's, the liche's, the daemon's - for Enhanced to draw red, and no one else's (the owner's, 2026-12-07)", async () => {
    expect([0xe0, 0xe4, 0xf0].map(redCaster)).toEqual([true, true, true]);
    expect([0x20, 0x5e, 0x8a, 0xa4].map(redCaster)).toEqual([false, false, false, false]);
    for (const [base, evil] of [
      [0xe0, true],
      [0x5e, false],
    ] as const) {
      const f = field([[6, 5]], 1, 6, base);
      f.b.foes[0]!.hp = 80;
      rolls(f.g, [100]);
      const spheres: boolean[] = [];
      const show: FightShow = {
        tile: (_x, _y, t, shot) => void (t === 0x4e && spheres.push(shot?.kind === 'evil')),
        blow: () => {},
        view: () => {},
        clear: () => {},
        row: () => {},
      };
      await foesTurn(f.g, { ...f.view, show });
      expect(spheres.length, base.toString(16)).toBeGreaterThan(0);
      expect(new Set(spheres), base.toString(16)).toEqual(new Set([evil]));
    }
  });

  it('flashes the row of one a poison missile strikes, as 1985, poisoned or not', async () => {
    for (const roll of [100, 101]) {
      const f = field([[6, 5]], 1, 6, 0x98);
      f.b.foes[0]!.hp = 80;
      rolls(f.g, [100, roll]);
      const { view, drawn } = shown(f);
      await foesTurn(f.g, view);
      expect(f.g.s.members[0].status, String(roll)).toBe(roll & 1 ? 'G' : 'P');
      expect(drawn.slice(-4), String(roll)).toEqual(['row 0', 'tile 2,5 44', 'row 0', 'clear']);
    }
  });

  it('flies a missile a wall stops no further, and flashes no row', async () => {
    const f = field([[6, 5]], 1, 6, 0xa4);
    f.b.foes[0]!.hp = 80;
    f.b.field[5 * 11 + 4] = 0x7f; // a wall
    rolls(f.g, [100]);
    const { view, drawn } = shown(f);
    await foesTurn(f.g, view);
    expect(drawn).toEqual(['tile 5,5 4d', 'clear']);
  });

  it('draws 0x4F on a foe a jinxed foe walks into (CheckJinx)', async () => {
    const f = field([[4, 5], [5, 5]]); // prettier-ignore
    f.b.foes.forEach((x) => x && (x.hp = 80));
    setAura(f.g, 'J', 5);
    rolls(f.g, [100, 100, 100, 9]);
    const { view, drawn } = shown(f);
    await foesTurn(f.g, view);
    expect(drawn.slice(0, 2)).toEqual(['tile 4,5 4f', 'clear']);
  });

  it('spends the same rolls on the foes’ half with a show as without', async () => {
    const runs = await Promise.all(
      [false, true].map(async (withShow) => {
        const f = field([[3, 5], [6, 5], [5, 8], [8, 2]], 2, 6, 0xa4); // prettier-ignore
        f.b.foes.forEach((x) => x && (x.hp = 90));
        let n = 11;
        f.g.random = () => (n = (n * 75 + 74) % 65537) & 0xff;
        const view = withShow ? shown(f).view : f.view;
        const asked = await rollsOf(f.g, async () => {
          for (let k = 0; k < 8 && f.b.party.some((p) => p); k++) await foesTurn(f.g, view);
        });
        return { asked, said: f.said, members: f.g.s.members.map((m) => [m.hp, m.status]) };
      }),
    );
    expect(runs[1]).toEqual(runs[0]);
  });
});

describe("Enhanced's bursts (Ultima V's hitFlash): a member hurt, one who falls", () => {
  /** The fight `f` shown, its bursts written down with the rest, in `tileSet`. */
  function bursting(f: Fight, tileSet: 'standard' | 'original' = 'standard'): { view: CombatView; drawn: string[] } {
    f.g.options.tileSet = tileSet;
    const { view, drawn } = shown(f);
    f.p.draw.burst = (x, y, frame, magic) => void drawn.push(`burst ${x},${y} ${frame}${magic ? ' magic' : ''}`);
    return { view, drawn };
  }
  const BURST = (at: string, magic = ''): string[] => [1, 2, 3, 0].map((n) => `burst ${at} ${n}${magic}`);

  it('bursts over a foe killed by a blow, in sight under its hit, then draws it gone', async () => {
    const f = field([[3, 5]]);
    const { view, drawn } = bursting(f);
    await attackDir(f.g, view, 0, 'E');
    expect(f.b.foes[0]).toBeNull();
    expect(drawn).toEqual(['tile 3,5 4d', 'tile 3,5 4f', 'view', ...BURST('3,5'), 'clear']);
  });

  it('bursts blue over a foe a spell kills', async () => {
    const f = field([[4, 5]]);
    const { view, drawn } = bursting(f);
    const { mview } = spellView(f);
    mview.show = view.show;
    f.p.keys.push(Pad.A);
    await castSpell(f.g, mview, 0, SP.MagicMisl);
    expect(drawn.slice(-5)).toEqual([...BURST('4,5', ' magic'), 'clear']);
  });

  it('bursts over a member a blow hurts, their row flashed meanwhile; and again as they fall', async () => {
    const f = field([[3, 5]]);
    f.b.foes[0]!.hp = 80;
    f.g.options.rules = 'classic';
    rolls(f.g, [100, 100, 100, 7]);
    const { view, drawn } = bursting(f);
    await foesTurn(f.g, view);
    expect(drawn).toEqual(['tile 2,5 4d', 'clear', 'row 0', ...BURST('2,5'), 'row 0', 'clear']);
    const k = field([[3, 5]]);
    k.b.foes[0]!.hp = 80;
    k.g.options.rules = 'classic';
    k.g.s.members[0].hp = 1;
    rolls(k.g, [100, 100, 100, 7]);
    const killed = bursting(k);
    await foesTurn(k.g, killed.view);
    expect(k.g.s.members[0].status).toBe('D');
    expect(killed.drawn.slice(-5)).toEqual([...BURST('2,5'), 'clear']);
  });

  it('bursts over a member burnt to death on fire, and a foe', async () => {
    const f = field([[8, 8]]);
    f.b.field[5 * 11 + 2] = 0x46;
    f.g.s.members[0].hp = 1;
    const { view, drawn } = bursting(f);
    f.p.keys.push(Pad.B);
    expect(await fight(f.g, view)).toBe('lost');
    expect(drawn.slice(-5)).toEqual([...BURST('2,5'), 'clear']);
    const o = field([[3, 5]]);
    o.b.foes[0]!.hp = 30;
    o.b.field[5 * 11 + 3] = 0x46;
    rolls(o.g, [1, 1], 127); // no missile, no spell; its blow; then the fire's 127
    const burnt = bursting(o);
    await foesTurn(o.g, burnt.view);
    expect(o.b.foes[0]).toBeNull();
    expect(burnt.drawn).toEqual(expect.arrayContaining(BURST('3,5')));
  });

  it('bursts nothing in Retro', async () => {
    const f = field([[3, 5]]);
    const { view, drawn } = bursting(f, 'original');
    await attackDir(f.g, view, 0, 'E');
    expect(drawn.filter((d) => d.startsWith('burst'))).toEqual([]);
  });
});

describe("the foes' turns paced: each foe's step seen", () => {
  /** The sleeps the foes' half asks for, with the show or without. */
  async function paced(foes: [number, number][], withShow: boolean, asleep = false): Promise<number[]> {
    const f = field(foes);
    f.b.foes.forEach((x) => x && Object.assign(x, { hp: 80, asleep }));
    rolls(f.g, [], 1); // no missile, no spell; a step
    const slept: number[] = [];
    f.p.sleep = async (ms?: number) => void slept.push(ms ?? 0);
    await foesTurn(f.g, withShow ? shown(f).view : f.view);
    return slept;
  }

  it('waits a beat after a foe steps, none for one asleep, none without a show', async () => {
    expect(await paced([[8, 8]], true)).toEqual([60]);
    expect(await paced([[8, 8]], true, true)).toEqual([]);
    expect(await paced([[8, 8]], false)).toEqual([]);
  });

  it('shares the half’s beats among many foes: sixteen stepping wait 30 each', async () => {
    const many = Array.from({ length: 16 }, (_, k): [number, number] => [6 + (k % 4), 1 + 2 * Math.floor(k / 4)]);
    const slept = await paced(many, true);
    expect(slept.length).toBeGreaterThan(8);
    expect(new Set(slept)).toEqual(new Set([30]));
  });
});

describe("victory's cue (Enhanced; Ultima V's victoryTune)", () => {
  /** A fight begun with an orc that the foes' half slays, won; what it showed and played as it ended. */
  async function won(tileSet: 'standard' | 'original', withShow = true, tiles: Tiles = 'pc-ega'): Promise<string[]> {
    const f = field([]);
    f.g.options.tileSet = tileSet;
    f.g.options.tiles = tiles;
    const seen: string[] = [];
    f.p.draw.pulse = (square) =>
      void seen.push(`pulse ${square === null ? 'view' : square.join()} ${f.g.battle ? 'on the field' : 'gone'}`);
    f.p.draw.unpulse = () => void seen.push('unpulse');
    f.p.sound.named = (name) => (seen.push(`sound ${name}`), Promise.resolve());
    f.p.sleep = async (ms?: number) => void seen.push(`sleep ${ms}`);
    f.p.keys.push(Pad.B);
    const view = withShow ? shown(f).view : f.view;
    expect(await startFight(f.g, view, 0xc0, null, async (g) => void slayFoes(g))).toBe('won');
    return seen;
  }

  it('pulses the view and plays the victory effect before the fight is put away', async () => {
    const seen = await won('standard');
    expect(seen.slice(-4)).toEqual(['pulse view on the field', 'sound victory', 'sleep 500', 'unpulse']);
  });

  it("in Remastered plays the victory effect and waits, the view never washed white (the owner's, 2026-12-03)", async () => {
    const seen = await won('standard', true, 'modern-pc');
    expect(seen.filter((t) => /pulse/.test(t))).toEqual([]);
    expect(seen.slice(-2)).toEqual(['sound victory', 'sleep 500']);
  });

  it('gives no cue in Retro, nor without the play screen', async () => {
    expect((await won('original')).filter((t) => /pulse|victory/.test(t))).toEqual([]);
    expect((await won('standard', false)).filter((t) => /pulse|victory/.test(t))).toEqual([]);
  });
});

describe('Sleep shown (Enhanced)', () => {
  /** Sleep cast on foes at `at`, in `tileSet`; what it pulsed. */
  async function slept(tileSet: 'standard' | 'original'): Promise<string[]> {
    const f = field([[5, 5], [7, 3], [8, 8]]); // prettier-ignore
    f.g.options.tileSet = tileSet;
    f.b.foes.forEach((x) => x && (x.hp = 50));
    f.b.foes[2]!.hp = 250; // too strong for the roll
    f.g.random = () => 100;
    const { mview } = spellView(f);
    const seen: string[] = [];
    f.p.draw.pulse = (square) => void seen.push(`pulse ${square?.join() ?? 'view'}`);
    f.p.draw.unpulse = () => void seen.push('unpulse');
    await castSpell(f.g, mview, 0, SP.Sleep);
    expect(f.b.foes.slice(0, 3).map((x) => x!.asleep)).toEqual([true, true, false]);
    return seen;
  }

  it('pulses each foe that falls asleep, one after another', async () => {
    expect(await slept('standard')).toEqual(['pulse view', 'unpulse', 'pulse 5,5', 'unpulse', 'pulse 7,3', 'unpulse']);
  });

  it('shows nothing in Retro', async () => {
    expect(await slept('original')).toEqual([]);
  });
});
