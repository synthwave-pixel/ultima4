import { describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { readTitleExe } from '../../src/u4/data/titleExe.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { CLASSIC_YEAR, gypsy, newGame, newParty, readingFor } from '../../src/u4/game/newGame.ts';
import { readParty } from '../../src/u4/state/party.ts';
import { FakePlatform } from '../helpers.ts';
import { DEFAULT_APPEARANCE, type Appearance } from '../../src/game/appearance.ts';
import { testArt } from './remasteredHelpers.ts';
import { U4Title } from '../../src/u4/game/title.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { useSaves } from '../../src/game/saveCodec.ts';
import { ultima4Saves } from '../../src/u4/game/saves.ts';
import { u4Files } from './helpers.ts';

const files = u4Files();
/** Local storage's shape over a map. */
const memoryStore = (): Storage => {
  const m = new Map<string, string>();
  return {
    get length() {
      return m.size;
    },
    key: (i) => [...m.keys()][i] ?? null,
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
    clear: () => m.clear(),
  };
};
const t = readTitleExe(files.get('TITLE.EXE'));
/** A seeded chance, 0 to n - 1. */
function seeded(seed: number): (n: number) => number {
  let s = seed;
  return (n) => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return (s >>> 16) % n; // the high bits: the low ones of this generator repeat in short cycles
  };
}

describe('the gypsy’s reading (C_2C12)', () => {
  it('asks seven questions: 35 karma given in all, the winner of the last the Avatar’s virtue', () => {
    for (let seed = 1; seed < 40; seed++) {
      const asked: [number, number][] = [];
      const r = gypsy(
        t,
        (a, b) => {
          asked.push([a, b]);
          return seed & 1 ? a : b;
        },
        seeded(seed),
      );
      expect(asked.length).toBe(7);
      expect(r.karma.reduce((a, b) => a + b)).toBe(8 * 50 + 35);
      // The first four ask each virtue once; then two of the four winners, then the last two.
      expect(new Set(asked.slice(0, 4).flat()).size).toBe(8);
      expect(asked.every(([a, b]) => a < b)).toBe(true);
      const last = asked[6];
      expect(last).toContain(r.virtue);
    }
  });

  it('gives the winners their gifts: 15 each, and the gifts of the seven chosen', () => {
    const r = gypsy(t, (a) => a, seeded(7));
    const total = r.str + r.dex + r.int - 45;
    // Every virtue's gifts add to 3, but Humility's to 0.
    const gifts = [3, 3, 3, 2, 2, 2, 3, 0];
    const won = r.karma.map((k) => (k - 50) / 5);
    expect(total).toBe(won.reduce((n, w, v) => n + w * gifts[v], 0));
  });

  it('ends in the virtue chosen from the menu, which wins all three of its questions', () => {
    for (let v = 0; v < 8; v++)
      for (let seed = 1; seed < 10; seed++) {
        const r = readingFor(t, v, seeded(seed));
        expect(r.virtue).toBe(v);
        expect(r.karma[v]).toBe(65);
      }
  });
});

describe('the new party (C_2E04)', () => {
  const partyNew = files.get('PARTY.NEW');
  const r = readingFor(t, 5, seeded(3)); // Honor: Dupre, the paladin, from Trinsic
  const p = newParty(partyNew, t, 'Shalom', 0x0c, r);

  it('puts the virtue’s companion in the Avatar’s place and the Avatar in theirs', () => {
    const before = readParty(partyNew);
    expect(p.members[0].cls).toBe(before.members[5].cls);
    expect(p.members[5].name).toBe(before.members[0].name);
    expect(p.members[0].maxHp).toBe(before.members[5].maxHp);
  });

  it('makes them the Avatar: the name, the address, the reading’s strength, dexterity, intelligence and karma', () => {
    expect(p.members[0].name).toBe('Shalom');
    expect(p.members[0].sex.charCodeAt(0)).toBe(0x0c);
    expect([p.members[0].str, p.members[0].dex, p.members[0].int]).toEqual([r.str, r.dex, r.int]);
    expect(p.karma).toEqual(r.karma);
  });

  it('sets out alone, beside Trinsic', () => {
    expect(p.size).toBe(1);
    expect([p.x, p.y]).toEqual([t.startX[5], t.startY[5]]);
    expect(p.location).toBe(0);
  });
});

describe('a new game, by controller alone', () => {
  it('asks the name, the address, the adventure and the virtue, and makes the game', async () => {
    const p = new FakePlatform();
    const g = new U4Game(loadU4Data(files), p);
    g.options.input = 'controller';
    g.text.select(0);
    let adventure: string[] = [];
    let virtues: string[] = [];
    const keys = [
      K.Down, // the name: from "Suggest a name" to "Continue"
      Pad.A,
      K.Right, // Sir
      Pad.A,
      Pad.A, // Thine Adventure: Modern
      Pad.B, // the story left for the gypsy's table
      K.Down, // Thy Virtue: Compassion
      Pad.A,
    ];
    let n = 0;
    p.next = () => {
      const shown = g.menuShown?.labels ?? [];
      if (shown.includes('Modern (recommended)')) adventure = [...shown];
      if (shown.includes('Honesty')) virtues = [...shown];
      return keys[n++];
    };
    const drawn: string[] = [];
    expect(await newGame(g, t, { clearBox: () => drawn.push('box'), redraw: () => drawn.push('title') })).toBe(true);
    expect(adventure).toContain(`Classic (as in ${CLASSIC_YEAR})`);
    expect(virtues).toEqual(['Honesty', 'Compassion', 'Valor', 'Justice', 'Sacrifice', 'Honor', 'Spirituality', 'Humility']);
    expect(g.options.rules).toBe('modern');
    expect(g.s.members[0].name.length).toBeGreaterThan(0);
    expect(g.s.members[0].sex.charCodeAt(0)).toBe(0x0b);
    expect([g.s.x, g.s.y]).toEqual([t.startX[1], t.startY[1]]); // beside Britain
    expect(g.s.members[0].cls).toBe(readParty(files.get('PARTY.NEW')).members[1].cls); // a bard, Iolo's trade
    // The box emptied for the name; after Thine Adventure, the title drawn again and the box emptied for the question.
    expect(drawn).toEqual(['box']); // the box emptied for the name; the story on a screen of its own after
  });

  it('goes back to the title with B on an empty name', async () => {
    const p = new FakePlatform();
    const g = new U4Game(loadU4Data(files), p);
    g.options.input = 'controller';
    const before = g.s;
    // B rubs the port's name out, then B again with none leaves.
    p.keys.push(Pad.B, Pad.B);
    expect(await newGame(g, t, { clearBox: () => {}, redraw: () => {} })).toBe(false);
    expect(g.s).toBe(before);
  });
});

/** The mirror at the new game (plan 8g): Ultima V's Appearance step, after the address, in Remastered alone. */
describe('a new game’s mirror, by controller alone', () => {
  const NAME = [K.Down, Pad.A]; // "Suggest a name", then Continue
  const SIR = [K.Right, Pad.A];
  const REST = [Pad.A, Pad.B, K.Down, Pad.A]; // Thine Adventure: Modern; the story left; Thy Virtue: Compassion
  const play = (remastered: boolean | 'unmade', keys: number[]) => {
    const p = new FakePlatform();
    const g = new U4Game(loadU4Data(files), p);
    g.options.input = 'controller';
    g.text.select(0);
    if (remastered) {
      Object.assign(g.options, { tileSet: 'standard', tiles: 'modern-pc' });
      g.remastered = remastered === 'unmade' ? null : testArt();
    }
    const titles: string[] = [];
    const avatars: [Appearance, boolean | undefined][] = [];
    p.draw.avatar = (look, lady) => void avatars.push([{ ...look }, lady]);
    let n = 0;
    let last: string | undefined;
    p.next = () => {
      // Each menu as it comes up (the address's question has none of its own).
      const title = g.menuShown?.title;
      if (title !== last && title) titles.push(title);
      last = title;
      return keys[n++];
    };
    return { g, p, titles, avatars, made: () => newGame(g, t, { clearBox: () => {}, redraw: () => {} }) };
  };

  it('asks the Avatar’s look after the address, Ultima V’s screen, and keeps it', async () => {
    const s = play(true, [...NAME, ...SIR, K.Right, K.Up, Pad.A, ...REST]);
    expect(await s.made()).toBe(true);
    expect(s.titles).toContain('Appearance');
    expect(s.g.appearance).toEqual({ ...DEFAULT_APPEARANCE, figure: 1 });
    expect(s.g.s.members[0].sex.charCodeAt(0)).toBe(0x0b);
  });

  it('goes back to the address with B, and on again', async () => {
    const s = play(true, [...NAME, ...SIR, K.Right, Pad.B, K.Left, Pad.A, K.Up, Pad.A, ...REST]);
    expect(await s.made()).toBe(true);
    expect(s.titles.filter((x) => x === 'Appearance')).toHaveLength(2);
    expect(s.g.appearance).toEqual(DEFAULT_APPEARANCE); // the turned figure given up with B
    expect(s.g.s.members[0].sex.charCodeAt(0)).toBe(0x0c); // Lady, the second time
  });

  it('draws a Lady as she is from the address just chosen, before her party exists', async () => {
    const s = play(true, [...NAME, K.Left, Pad.A, K.Right, K.Up, Pad.A, ...REST]);
    expect(await s.made()).toBe(true);
    expect(s.avatars.length).toBeGreaterThan(0);
    expect(s.avatars.every(([, lady]) => lady === true)).toBe(true);
  });

  it('asks nothing of the look in PC EGA, in Retro, or while Remastered is not yet made', async () => {
    for (const mode of [false, 'unmade'] as const) {
      const s = play(mode, [...NAME, ...SIR, ...REST]);
      expect(await s.made()).toBe(true);
      expect(s.titles).not.toContain('Appearance');
    }
    const ega = play(true, [...NAME, ...SIR, ...REST]);
    ega.g.options.tiles = 'pc-ega';
    expect(await ega.made()).toBe(true);
    expect(ega.titles).not.toContain('Appearance');
  });

  it('begins the character’s looks afresh', async () => {
    const s = play(false, [...NAME, ...SIR, ...REST]);
    s.g.appearance = { ...DEFAULT_APPEARANCE, figure: 3 };
    s.g.companionLooks.set('Iolo', { ...DEFAULT_APPEARANCE, main: 2 });
    expect(await s.made()).toBe(true);
    expect(s.g.appearance).toEqual(DEFAULT_APPEARANCE);
    expect(s.g.companionLooks.size).toBe(0);
  });
});

describe('the mirror’s name in the title’s box', () => {
  it('names the scene in the box’s bottom border (row 23) at the new game, the copyright back after', async () => {
    useStore(memoryStore());
    useSaves(ultima4Saves);
    const p = new FakePlatform();
    const g = new U4Game(loadU4Data(files), p);
    Object.assign(g.options, { input: 'controller', tileSet: 'standard', tiles: 'modern-pc' });
    g.remastered = testArt();
    const keys = [K.Down, Pad.A, K.Right, Pad.A, K.Up, Pad.A, Pad.A, Pad.B, K.Down, Pad.A];
    let n = 0;
    let border = '';
    p.next = () => {
      if (g.menuShown?.title === 'Appearance') border = p.rows[23].join('');
      return keys[n++];
    };
    await new U4Title(g).content().newCharacter();
    expect(border).toContain(' The Mirror ');
    expect(p.rows[23].join('')).not.toContain('The Mirror');
    useStore();
  });
});
