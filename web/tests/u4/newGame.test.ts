import { describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { readTitleExe } from '../../src/u4/data/titleExe.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { ADVENTURES, CLASSIC_YEAR, gypsy, newGame, newParty, readingFor } from '../../src/u4/game/newGame.ts';
import { readParty } from '../../src/u4/state/party.ts';
import { picture } from '../../src/data/images.ts';
import { readPicture } from '../../src/u4/data/pictures.ts';
import { MockRandom } from '../mockRandom.ts';
import { FakePlatform } from '../helpers.ts';
import { DEFAULT_APPEARANCE, type Appearance } from '../../src/game/appearance.ts';
import { testArt } from './remasteredHelpers.ts';
import { U4Title } from '../../src/u4/game/title.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { useSaves } from '../../src/game/saveCodec.ts';
import { serializeU4, ultima4Saves } from '../../src/u4/game/saves.ts';
import { u4Files } from './helpers.ts';
import { meterOf } from '../../src/u4/game/karma/engine.ts';

/** The story left for the gypsy's table: B, and Yes at "Skip the story?" (the owner's ruling, 2026-11-22). */
const SKIP_STORY = [Pad.B, K.Up, Pad.A];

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
      ...SKIP_STORY, // the story left for the gypsy's table
      K.Down, // The Reading: Choose thy virtue
      Pad.A,
      K.Down, // Thy Virtue: Compassion
      Pad.A,
      Pad.A, // the farewell's two pages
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
    [g.shipX, g.shipY] = [40, 50]; // a ship left by an earlier game this session: not this one's
    expect(await newGame(g, t, { clearBox: () => drawn.push('box'), redraw: () => drawn.push('title') })).toBe(true);
    expect([g.shipX, g.shipY]).toEqual([0, 0]);
    expect(adventure).toContain(`Classic (as in ${CLASSIC_YEAR})`);
    expect(virtues).toEqual(['Honesty', 'Compassion', 'Valor', 'Justice', 'Sacrifice', 'Honor', 'Spirituality', 'Humility']);
    expect(g.options.rules).toBe('modern');
    // Ranged as the rules have it (the owner's, 2026-12-02): Ultima V's fights for Modern and Story.
    expect((g.options as unknown as { ranged: string }).ranged).toBe('u5');
    expect(g.s.members[0].name.length).toBeGreaterThan(0);
    expect(g.s.members[0].sex.charCodeAt(0)).toBe(0x0b);
    expect([g.s.x, g.s.y]).toEqual([t.startX[1], t.startY[1]]); // beside Britain
    expect(g.s.members[0].cls).toBe(readParty(files.get('PARTY.NEW')).members[1].cls); // a bard, Iolo's trade
    expect(drawn).toEqual(['box']); // the box emptied for the name; the story on a screen of its own after
  });

  it('centres the name’s question and its eleven letters in the box, over the menu', async () => {
    const p = new FakePlatform();
    const g = new U4Game(loadU4Data(files), p);
    g.options.input = 'controller';
    g.text.select(0);
    let rows: string[] = [];
    p.next = () => {
      rows = p.rows.map((r) => r.join(''));
      return undefined;
    };
    await expect(newGame(g, t, { clearBox: () => {}, redraw: () => {} })).rejects.toThrow(/ran out of keys/);
    // A line's middle, in columns: the box's (columns 0-39, its borders the first and last) is 19.5.
    const middle = (row: string): number => (row.search(/\S/) + row.trimEnd().length - 1) / 2;
    for (const r of [16, 17]) expect(Math.abs(middle(rows[r]) - 19.5), rows[r]).toBeLessThanOrEqual(0.5);
    expect(rows[0x13].search(/\S/)).toBe(14); // the name's first letter: (40 - 11) >> 1, over "Type a name"
    expect(rows[0x14].indexOf('Type a name')).toBe(14);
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

/** The mirror at the new game (plan 8g): Ultima V's Appearance step, after Thine Adventure (the owner's, 2026-12-15), in Remastered alone. */
/** The reading by the rules (the owner's decision 1(b)): Classic the gypsy's cards; Story and Modern a choice first. */
describe('a new game’s reading, by controller alone', () => {
  const NAME = [K.Down, Pad.A, K.Right, Pad.A]; // "Suggest a name", Continue; Sir
  const play = (keys: number[]) => {
    const p = new FakePlatform();
    const g = new U4Game(loadU4Data(files), p);
    g.options.input = 'controller';
    g.options.tileSet = 'original';
    g.rng = new MockRandom(3);
    g.text.select(0);
    const menus: { title: string; labels: string[] }[] = [];
    let last: Uint8Array | null = null;
    p.fx.image = (res, i) => {
      const v = picture(res, i);
      if (v?.width === 320 && v.height === 152) last = res;
    };
    let n = 0;
    p.next = () => {
      const m = g.menuShown;
      if (m && menus.at(-1)?.title !== m.title) menus.push({ title: m.title, labels: [...m.labels] });
      if (n >= keys.length) throw new Error('spent');
      return keys[n++];
    };
    return {
      g,
      menus,
      lastPicture: () => last,
      made: () => newGame(g, t, { clearBox: () => {}, redraw: () => {} }),
    };
  };
  const cards = (answer: number): number[] => Array<number[]>(7).fill([Pad.A, answer]).flat();
  const FAREWELL = [Pad.A, Pad.A];

  it('in Classic consults the gypsy, no choice offered', async () => {
    const s = play([...NAME, K.Down, Pad.A, Pad.A, ...SKIP_STORY, ...cards(Pad.A), ...FAREWELL]); // Thine Adventure: Classic, its look C64
    expect(await s.made()).toBe(true);
    expect(s.g.options.rules).toBe('classic');
    expect((s.g.options as unknown as { ranged: string }).ranged).toBe('u4'); // 1985's fights for Classic
    expect(s.menus.map((m) => m.title)).not.toContain('The Reading');
    expect(s.menus.map((m) => m.title)).not.toContain('Thy Virtue');
    expect(Math.max(...s.g.s.karma)).toBe(65);
    const v = s.g.s.karma.indexOf(65);
    expect([s.g.s.x, s.g.s.y]).toEqual([t.startX[v], t.startY[v]]);
  });

  it('in Modern offers the choice; Choose thy virtue: the chosen wins each of its questions, its beads threaded', async () => {
    const s = play([...NAME, Pad.A, ...SKIP_STORY, K.Down, Pad.A, K.Down, K.Down, Pad.A, ...FAREWELL]);
    expect(await s.made()).toBe(true);
    const reading = s.menus.find((m) => m.title === 'The Reading');
    expect(reading?.labels).toEqual(['Consult the gypsy', 'Choose thy virtue']);
    // Valor, won three times: Classic's 65 (PARTY.SAV's), the new model's 8 (three picks' 7.5) live in Modern.
    expect([s.g.s.karma[2], meterOf(s.g, 2)]).toEqual([65, 8]);
    expect([s.g.s.x, s.g.s.y]).toEqual([t.startX[2], t.startY[2]]); // beside Jhelom
    // The farewell over the table cleared, Valor's card alone in the abacus's place (the owner's, 2026-12-08).
    const shown = picture(s.lastPicture()!, 0)!;
    const px = (x: number, y: number): number => (shown.pixels[y * shown.stride + (x >> 1)] >> (x & 1 ? 0 : 4)) & 15;
    const card = readPicture(files, 'VALJUS', 'ega');
    for (let dy = 0; dy < 124; dy += 7)
      for (let dx = 0; dx < 96; dx += 5) expect(px(112 + dx, 12 + dy)).toBe(card.pixels[(12 + dy) * 320 + 8 + dx]);
    for (const x of [40, 260]) expect(px(x, 70)).toBe(10); // no cards at the sides
  });

  it('in Story, Consult the gypsy asks the seven questions on the cards', async () => {
    const s = play([...NAME, K.Down, K.Down, Pad.A, ...SKIP_STORY, Pad.A, ...cards(Pad.B), ...FAREWELL]); // Thine Adventure: Story
    expect(await s.made()).toBe(true);
    expect(s.g.options.rules).toBe('story');
    expect((s.g.options as unknown as { ranged: string }).ranged).toBe('u5');
    expect(s.menus.map((m) => m.title)).toContain('The Reading');
    expect(s.menus.map((m) => m.title)).not.toContain('Thy Virtue');
    expect(Math.max(...s.g.s.karma)).toBe(65);
    expect(Math.max(...[0, 1, 2, 3, 4, 5, 6, 7].map((v) => meterOf(s.g, v)))).toBe(8); // the new model's (7.5), live in Story
  });

  it('keeps the seven questions as asked and answered, for the export (the U4 -> U5 contract)', async () => {
    const classic = play([...NAME, K.Down, Pad.A, Pad.A, ...SKIP_STORY, ...cards(Pad.A), ...FAREWELL]); // the left card, A
    expect(await classic.made()).toBe(true);
    const story = play([...NAME, K.Down, K.Down, Pad.A, ...SKIP_STORY, Pad.A, ...cards(Pad.B), ...FAREWELL]); // the right, B
    expect(await story.made()).toBe(true);
    const chosen = play([...NAME, Pad.A, ...SKIP_STORY, K.Down, Pad.A, K.Down, K.Down, Pad.A, ...FAREWELL]); // Valor
    expect(await chosen.made()).toBe(true);
    for (const s of [classic, story, chosen]) {
      expect(s.g.gypsy).toHaveLength(7);
      expect(s.g.gypsy!.every(({ a, b, won }) => a < b && (won === a || won === b))).toBe(true);
      expect(serializeU4(s.g).gypsy).toEqual({ asked: s.g.gypsy });
    }
    expect(classic.g.gypsy!.every((q) => q.won === q.a)).toBe(true);
    expect(story.g.gypsy!.every((q) => q.won === q.b)).toBe(true);
    const valor = chosen.g.gypsy!.filter((q) => q.a === 2 || q.b === 2);
    expect(valor).toHaveLength(3);
    expect(valor.every((q) => q.won === 2)).toBe(true);
    // The last question's winner is the Avatar's virtue, as PARTY.SAV's karma says.
    expect(classic.g.s.karma[classic.g.gypsy!.at(-1)!.won]).toBe(65);
  });

  it('lets the title’s creatures go once the story begins: none drawn over its pictures, or the reading’s menus', async () => {
    const s = play([...NAME, Pad.A, Pad.A, ...SKIP_STORY, K.Down, Pad.A, Pad.A, ...FAREWELL]);
    // The title's tick while its questions are asked (title.ts newCharacter), let go as the story's first picture comes:
    // the menus' waits call it (characterQuestions.ts, menu.ts), and it draws the creatures in the screen's corners.
    const atStory: unknown[] = [];
    const image = s.g.p.fx.image.bind(s.g.p.fx);
    s.g.p.fx.image = (res, i, x, y) => {
      image(res, i, x, y);
      if (picture(res, i)?.height === 152) atStory.push(s.g.titleIdle);
    };
    s.g.titleIdle = () => {};
    expect(await s.made()).toBe(true);
    expect(atStory.length).toBeGreaterThan(0);
    expect(atStory.every((idle) => idle === null)).toBe(true);
  });

  it('reads each of the new game’s pictures once, the story’s and the reading’s', async () => {
    const s = play([...NAME, Pad.A, ...SKIP_STORY, K.Down, Pad.A, Pad.A, ...FAREWELL]);
    const files = s.g.data.files;
    const get = files.get.bind(files);
    const reads = new Map<string, number>();
    files.get = (name: string) => {
      reads.set(name, (reads.get(name) ?? 0) + 1);
      return get(name);
    };
    expect(await s.made()).toBe(true);
    expect(reads.get('ABACUS.EGA')).toBe(1); // the story's last page and the abacus threaded after Choose thy virtue
  });

  it('goes back to the choice with B at Thy Virtue; B at the choice does nothing', async () => {
    const s = play([...NAME, Pad.A, ...SKIP_STORY, Pad.B, K.Down, Pad.A, Pad.B, K.Down, Pad.A, Pad.A, ...FAREWELL]);
    expect(await s.made()).toBe(true);
    expect(s.menus.map((m) => m.title).filter((x) => x === 'The Reading')).toHaveLength(2);
    expect([s.g.s.karma[0], meterOf(s.g, 0)]).toEqual([65, 8]); // Honesty, chosen the second time
  });
});

describe('a new game’s mirror, by controller alone', () => {
  const NAME = [K.Down, Pad.A]; // "Suggest a name", then Continue
  const SIR = [K.Right, Pad.A];
  const MODERN = [Pad.A]; // Thine Adventure: Modern, Remastered's preset
  // The story left; Choose thy virtue: Compassion; the farewell's two pages.
  const REST = [...SKIP_STORY, K.Down, Pad.A, K.Down, Pad.A, Pad.A, Pad.A];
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

  it('asks the Avatar’s look after Thine Adventure, Ultima V’s screen, and keeps it', async () => {
    const s = play(true, [...NAME, ...SIR, ...MODERN, K.Right, K.Up, Pad.A, ...REST]);
    expect(await s.made()).toBe(true);
    expect(s.titles).toContain('Appearance');
    expect(s.g.appearance).toEqual({ ...DEFAULT_APPEARANCE, figure: 1 });
    expect(s.g.s.members[0].sex.charCodeAt(0)).toBe(0x0b);
  });

  it('goes back to Thine Adventure with B, and on again', async () => {
    const s = play(true, [...NAME, ...SIR, ...MODERN, K.Right, Pad.B, ...MODERN, K.Up, Pad.A, ...REST]);
    expect(await s.made()).toBe(true);
    expect(s.titles.filter((x) => x === 'Appearance')).toHaveLength(2);
    expect(s.titles.filter((x) => x === 'Thine Adventure')).toHaveLength(2);
    expect(s.g.appearance).toEqual(DEFAULT_APPEARANCE); // the turned figure given up with B
  });

  it('draws a Lady as she is from the address just chosen, before her party exists', async () => {
    const s = play(true, [...NAME, K.Left, Pad.A, ...MODERN, K.Right, K.Up, Pad.A, ...REST]);
    expect(await s.made()).toBe(true);
    expect(s.avatars.length).toBeGreaterThan(0);
    expect(s.avatars.every(([, lady]) => lady === true)).toBe(true);
  });

  // Classic, which never reaches it: presets.test.ts.
  it('asks nothing of the look while Remastered is not yet made', async () => {
    for (const mode of [false, 'unmade'] as const) {
      const s = play(mode, [...NAME, ...SIR, ...MODERN, ...REST]);
      expect(await s.made()).toBe(true);
      expect(s.titles).not.toContain('Appearance');
    }
  });

  it('begins the character’s looks afresh', async () => {
    const s = play(false, [...NAME, ...SIR, ...MODERN, ...REST]);
    s.g.appearance = { ...DEFAULT_APPEARANCE, figure: 3 };
    s.g.companionLooks.set('Iolo', { ...DEFAULT_APPEARANCE, main: 2 });
    expect(await s.made()).toBe(true);
    expect(s.g.appearance).toEqual(DEFAULT_APPEARANCE);
    expect(s.g.companionLooks.size).toBe(0);
  });
});

describe('the title’s box at the mirror', () => {
  it('leaves the box’s bottom border (row 23) bare at the new game’s Appearance screen, the copyright back after', async () => {
    useStore(memoryStore());
    useSaves(ultima4Saves);
    const p = new FakePlatform();
    const g = new U4Game(loadU4Data(files), p);
    Object.assign(g.options, { input: 'controller', tileSet: 'standard', tiles: 'modern-pc' });
    g.remastered = testArt();
    const keys = [K.Down, Pad.A, K.Right, Pad.A, Pad.A, K.Up, Pad.A, ...SKIP_STORY, K.Down, Pad.A, K.Down, Pad.A, Pad.A, Pad.A];
    let n = 0;
    let border = '';
    p.next = () => {
      if (g.menuShown?.title === 'Appearance') border = p.rows[23].join('');
      return keys[n++];
    };
    await new U4Title(g).content().newCharacter();
    expect(border.trim()).toBe('');
    expect(p.rows[23].join('').trim()).not.toBe('');
    useStore();
  });
});

describe('Thine Adventure in Ultima IV’s words (the owner’s, 2026-12-01)', () => {
  it('says no fight is eased in Modern, and Story’s fights eased, not eased more', () => {
    const [modern, classic, story] = ADVENTURES;
    expect(modern.label).toMatch(/^Modern/);
    expect(modern.note).not.toMatch(/eased/i);
    expect(classic.note).toContain(String(CLASSIC_YEAR));
    expect(story.note).toMatch(/fights eased\.$/);
    expect(story.note).not.toMatch(/more/);
  });
});
