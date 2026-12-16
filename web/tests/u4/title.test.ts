import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GAME_ID } from '../../src/brand.ts';
import { K, Pad, type Place } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { saveCodec, toBase64, useSaves } from '../../src/game/saveCodec.ts';
import { characters, localSave } from '../../src/game/storage.ts';
import { TitleMenu } from '../../src/game/titleMenu.ts';
import { framedBox, PAGE_WIDTH } from '../../src/game/menu.ts';
import { cardOf, cardsOf } from '../../src/game/characterMenu.ts';
import { readTitleExe } from '../../src/u4/data/titleExe.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { parseU4, restoreU4, serializeU4, ultima4Saves } from '../../src/u4/game/saves.ts';
import { DEFAULT_APPEARANCE, TRADE_FIGURE } from '../../src/game/appearance.ts';
import type { Tiles } from '../../src/game/settings.ts';
import { U4Title } from '../../src/u4/game/title.ts';
import { C64_TITLE_FILE } from '../../src/u4/ui/c64Look.ts';
import { APPLE2_TITLE_FILE, BLUE, GREEN, ORANGE, VIOLET, WHITE } from '../../src/u4/ui/apple2Map.ts';
import { APPLE_GREEN, APPLE_WHITE, C64_PALETTE } from '../../src/ui/skins.ts';
import { picture } from '../../src/data/images.ts';
import { MockRandom } from '../mockRandom.ts';
import { FakePlatform } from '../helpers.ts';
import { u4Files } from './helpers.ts';
import { testArt } from './remasteredHelpers.ts';

const files = u4Files();
const t = readTitleExe(files.get('TITLE.EXE'));

/** Local storage's shape over a map: the tests' own, apart from any other. */
function memory(): Storage {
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
}

function make(): { g: U4Game; p: FakePlatform } {
  const p = new FakePlatform();
  const g = new U4Game(loadU4Data(files), p);
  g.options.input = 'controller';
  return { g, p };
}

beforeEach(() => {
  useStore(memory());
  useSaves(ultima4Saves);
});
afterEach(() => useStore());

describe("Ultima IV's saves (saves.ts)", () => {
  it('keeps the party and the creatures, and reads them back', () => {
    const { g } = make();
    g.s.members[0].name = 'Shalom';
    g.s.x = 12;
    g.monsters.tile[3] = 0x80;
    const text = JSON.stringify(serializeU4(g));
    const d = parseU4(text);
    const { g: other } = make();
    saveCodec().restore(other, d, true);
    expect(other.s.members[0].name).toBe('Shalom');
    expect(other.s.x).toBe(12);
    expect(other.monsters.tile[3]).toBe(0x80);
  });

  it('keeps the looks made at the mirror beside PARTY.SAV, as Ultima V keeps them (plan 8g)', () => {
    const { g } = make();
    const party = serializeU4(g).save;
    g.appearance = { ...DEFAULT_APPEARANCE, figure: 2, main: 4 };
    g.companionLooks.set('Jaana', { ...DEFAULT_APPEARANCE, main: 1, trim: 9 });
    const d = serializeU4(g);
    expect(d.save).toBe(party); // PARTY.SAV's bytes untouched by a look
    expect(d.companions).toEqual({ Jaana: { ...DEFAULT_APPEARANCE, main: 1, trim: 9, v: 2 } });
    const { g: other } = make();
    restoreU4(other, parseU4(JSON.stringify(d)));
    expect(other.appearance).toEqual(g.appearance);
    expect([...other.companionLooks]).toEqual([['Jaana', { ...DEFAULT_APPEARANCE, main: 1, trim: 9 }]]);
  });

  it('takes up a save from before the mirror, or a damaged look, as each begins', () => {
    const { g } = make();
    const d = serializeU4(g);
    delete d.companions;
    const { g: other } = make();
    other.companionLooks.set('Iolo', { ...DEFAULT_APPEARANCE, main: 3 });
    restoreU4(other, parseU4(JSON.stringify(d)));
    expect(other.companionLooks.size).toBe(0);
    const damaged = { ...serializeU4(g), companions: { Mariah: { figure: 0, skin: 99, hair: 0, main: 0, trim: 0 } } };
    restoreU4(other, parseU4(JSON.stringify(damaged)));
    expect(other.companionLooks.get('Mariah')).toEqual({ ...DEFAULT_APPEARANCE, figure: TRADE_FIGURE });
    // A look made before a companion could choose a figure: their class's, the colours kept.
    const older = { ...serializeU4(g), companions: { Iolo: { figure: 0, skin: 2, hair: 0, main: 5, trim: 1 } } };
    restoreU4(other, parseU4(JSON.stringify(older)));
    expect(other.companionLooks.get('Iolo')).toEqual({ figure: TRADE_FIGURE, skin: 2, hair: 0, main: 5, trim: 1 });
  });

  it('refuses an Ultima V save, and one of another game', () => {
    const { g } = make();
    const d = serializeU4(g);
    expect(() => parseU4(JSON.stringify({ ...d, save: toBase64(new Uint8Array(4192)) }))).toThrow(/damaged/);
    expect(() => parseU4(JSON.stringify({ ...d, game: 'ultima3' }))).toThrow(/not a save/);
    expect(d.game).toBe(GAME_ID);
  });

  it('names the Avatar, the level by the hundred hit points, and where', () => {
    const { g } = make();
    g.s.members[0].maxHp = 340;
    g.s.location = 0x06;
    const d = serializeU4(g);
    const c = saveCodec();
    expect([c.avatarName(d), c.level(d), c.where(g, d)]).toEqual(['Mariah', 3, g.data.exe.placeNames[5]]);
  });

  it('names the Avatar’s class on a Whose journey? card’s grey line, as Ztats names it, before where they are', () => {
    const { g } = make();
    const BARD = 1;
    Object.assign(g.s.members[0], { name: 'Kes', cls: BARD, maxHp: 240 });
    const d = serializeU4(g);
    const named = g.data.exe.names[77 + BARD]; // the player's AVATAR.EXE's word, as Ztats' page shows it
    expect(named).toMatch(/^[A-Z][a-z]+$/);
    expect(
      cardOf(g, d)
        .map((it) => it.label)
        .slice(0, 2),
    ).toEqual(['Kes, level 2', `${named}, Britannia`]);
    expect(cardsOf(g, [d, d]).map((it) => it.label)[3]).toBe('Kes, level 2 (2)');
    // The class is the grey line's whatever the name (a long name no longer leaves it off); only where class and
    // place together would run past the list's box does the place show alone (characterMenu.ts cardOf).
    for (const name of ['Kestrel', 'Abcdefghijk'])
      for (let cls = 0; cls < 8; cls++) {
        Object.assign(g.s.members[0], { name, cls, maxHp: 800 });
        const [first, grey] = cardOf(g, serializeU4(g)).map((it) => it.label);
        expect(first).toBe(`${name}, level 8`);
        expect(grey).toBe(`${g.data.exe.names[77 + cls]}, Britannia`);
        expect(grey.length, grey).toBeLessThanOrEqual(PAGE_WIDTH);
      }
  });

  it('goes out and comes back in through Manage Saves’ export and import (transfer.ts)', async () => {
    const { exportText, readImport } = await import('../../src/game/transfer.ts');
    const { g } = make();
    g.s.members[0].name = 'Shalom';
    g.inPlay = true;
    const back = readImport(exportText(g)!);
    expect(back.settings).toMatchObject({ input: 'controller' });
    const { g: other } = make();
    saveCodec().restore(other, back, true);
    expect(other.s.members[0].name).toBe('Shalom');
  });

  it('saves itself only in Britannia, with someone alive', () => {
    const { g } = make();
    g.s.size = 1;
    expect(saveCodec().canAutosave(g)).toBe(true);
    g.s.location = 0x06;
    expect(saveCodec().canAutosave(g)).toBe(false);
    g.s.location = 0;
    g.s.members[0].status = 'D';
    expect(saveCodec().canAutosave(g)).toBe(false);
  });
});

describe("Ultima IV's title, by controller alone", () => {
  it('makes a new game and journeys onward into it', async () => {
    const { g, p } = make();
    const keys = [
      Pad.B, // the opening cut short (the key spent, as 1985's C_05A4 read it)
      Pad.A, // Initiate New Game (the bar starts there: no game is saved yet)
      K.Down, // the name: Continue
      Pad.A,
      K.Left, // Lady
      Pad.A,
      Pad.A, // Modern
      Pad.B, // the story left for the gypsy's table, once asked: Yes (the owner's ruling, 2026-11-22)
      K.Up,
      Pad.A,
      K.Down, // The Reading: Choose thy virtue
      Pad.A,
      K.Down, // Thy Virtue: Valor, setting out from Jhelom
      K.Down,
      Pad.A,
      Pad.A, // the farewell's two pages
      Pad.A,
      Pad.A, // Journey Onward, lit now and the bar on it
    ];
    let n = 0;
    // One queue, read in turn by the title menu (which polls, titleMenu.ts run) and the questions (which wait).
    p.next = () => keys[n++];
    p.pollKey = () => keys[n++] ?? 0;
    await new TitleMenu(g, new U4Title(g).content()).run();
    expect(n).toBe(keys.length);
    expect(characters().length).toBe(1);
    expect(localSave.read()).not.toBeNull();
    expect(g.s.members[0].sex.charCodeAt(0)).toBe(0x0c);
    expect([g.s.x, g.s.y]).toEqual([t.startX[2], t.startY[2]]);
    expect(g.s.size).toBe(1);
  });
});

describe("Ultima IV's title box", () => {
  /** A picture's pixel (x, y): two to a byte, the left in the high half. */
  type Px = { height: number; at: (x: number, y: number) => number };
  /** The screen-wide pictures the title draws (the title whole, a border's row), as drawn. */
  const wholes = (p: FakePlatform): Px[] => {
    const out: Px[] = [];
    p.fx.image = (res, i) => {
      const v = picture(res, i);
      if (v?.width === 320) out.push({ height: v.height, at: (x, y) => (v.pixels[y * v.stride + (x >> 1)] >> (x & 1 ? 0 : 4)) & 15 });
    };
    return out;
  };
  /** The title run by its keys: B (the opening cut), A (Initiate New Game), then waiting at the name. */
  const atName = async (tileSet: 'standard' | 'original', tiles?: Tiles): Promise<{ g: U4Game; p: FakePlatform; drawn: Px[] }> => {
    const { g, p } = make();
    g.options.tileSet = tileSet;
    if (tiles) g.options.tiles = tiles;
    const drawn = wholes(p);
    const keys = [Pad.B, Pad.A];
    p.pollKey = () => keys.shift() ?? 0;
    p.next = () => keys.shift();
    await expect(new TitleMenu(g, new U4Title(g).content()).run()).rejects.toThrow(/ran out of keys/);
    return { g, p, drawn };
  };

  it("is the CGA's own above its box in the CGA look (TITLE.PIC): its four colours, not the EGA's picture", async () => {
    const whole = (drawn: Px[]): Px => drawn.filter((d) => d.height === 200).at(-1)!;
    const cga = whole((await atName('original', 'pc-cga')).drawn);
    const ega = whole((await atName('original', 'pc-ega')).drawn);
    const seen = new Set<number>();
    let differ = 0;
    for (let y = 0; y < 96; y++)
      for (let x = 0; x < 320; x++) {
        seen.add(cga.at(x, y));
        if (cga.at(x, y) !== ega.at(x, y)) differ++;
      }
    expect([...seen].sort((a, b) => a - b)).toEqual([0, 3, 5, 7]);
    expect(differ).toBeGreaterThan(1000);
  });

  it("gives 1985 as the copyright in every look (the owner's, 2026-12-15: the year Ultima IV first came out)", async () => {
    for (const tiles of ['modern-pc', 'apple2', 'c64', 'pc-cga'] as Tiles[]) {
      const { p } = await atName('original', tiles);
      expect(p.rows[23].join(''), tiles).toContain('Copyright 1985 Lord British');
    }
  });

  it('keeps a dialog a row clear of its top border, which is pixel row 96', () => {
    const { g } = make();
    const content = new U4Title(g).content();
    expect(content.boxTop).toBe(96);
    new TitleMenu(g, content);
    g.inPlay = false;
    let rect: number[] = [];
    g.draw.chrome = (_on, _row, only) => {
      if (only) rect = [...only];
    };
    framedBox(g, 'Delete whom?', 10, 6);
    expect(rect[3]).toBeLessThanOrEqual(87);
  });

  it('draws its border in the frame’s blue in Enhanced, for the copper’s bevel; 1985’s light blue in Retro', async () => {
    const whole = (drawn: Px[]): Px => drawn.filter((d) => d.height === 200).at(-1)!;
    const border = (d: Px): number[] => [d.at(100, 97), d.at(2, 150), d.at(200, 190), d.at(317, 120)];
    const enhanced = await atName('standard');
    expect(border(whole(enhanced.drawn))).toEqual([1, 1, 1, 1]);
    // The border's rows drawn again on their own (the copyright's, the prompt's) the same.
    const rows = enhanced.drawn.filter((d) => d.height === 8);
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) expect(r.at(100, 2)).toBe(1);
    const retro = await atName('original');
    expect(border(whole(retro.drawn))).toEqual([9, 9, 9, 9]);
    for (const r of retro.drawn.filter((d) => d.height === 8)) expect(r.at(100, 2)).toBe(9);
    // Only the box's border: the rest of the picture the same in both, the view's place in the box too.
    const differ: string[] = [];
    for (let y = 0; y < 200; y++)
      for (let x = 0; x < 320; x++) {
        const [e, r] = [whole(enhanced.drawn).at(x, y), whole(retro.drawn).at(x, y)];
        const border = y >= 96 && y < 192 && !(x >= 8 && x <= 311 && y >= 104 && y <= 183);
        if (e !== r && !(e === 1 && r === 9 && border)) differ.push(`${x},${y}`);
      }
    expect(differ).toEqual([]);
  });

  it('in Retro, draws its border in the frame’s blue in a look with frame colours of its own, for them to colour it', async () => {
    const whole = (drawn: Px[]): Px => drawn.filter((d) => d.height === 200).at(-1)!;
    const border = (d: Px): number[] => [d.at(100, 97), d.at(2, 150), d.at(200, 190), d.at(317, 120)];
    const own = whole((await atName('original', 'pc-ega')).drawn);
    expect(border(own)).toEqual([9, 9, 9, 9]); // PC EGA: 1985's own
    for (const look of ['apple2e', 'c64', 'pc-cga'] as const) {
      const { drawn } = await atName('original', look);
      const d = whole(drawn);
      expect(border(d), look).toEqual([1, 1, 1, 1]);
      for (const r of drawn.filter((x) => x.height === 8)) expect(r.at(100, 2), look).toBe(1);
      // Its light grey along the blue the frame's white; the picture above the box as 1985's.
      for (let y = 0; y < 200; y++)
        for (let x = 0; x < 320; x++) {
          const [a, b] = [own.at(x, y), d.at(x, y)];
          if (a === b || (look === 'pc-cga' && y < 96)) continue; // (the CGA's own picture above its box)
          expect(y >= 96 && ((a === 9 && b === 1) || (a === 7 && b === 15)), `${look} ${x},${y}: ${a} -> ${b}`).toBe(true);
        }
    }
  });

  it('in Enhanced, draws its light grey line the frame’s white too in a look with frame colours of its own (the owner’s, 2026-12-15)', async () => {
    const whole = (drawn: Px[]): Px => drawn.filter((d) => d.height === 200).at(-1)!;
    const own = whole((await atName('standard', 'pc-ega')).drawn);
    for (const look of ['apple2e', 'apple2c', 'c64', 'pc-cga'] as const) {
      const d = whole((await atName('standard', look)).drawn);
      const differ: string[] = [];
      for (let y = 0; y < 200; y++)
        for (let x = 0; x < 320; x++) {
          const [a, b] = [own.at(x, y), d.at(x, y)];
          if (look === 'pc-cga' && y < 96) continue; // (the CGA's own picture above its box)
          if (a !== b && !(y >= 96 && a === 7 && b === 15)) differ.push(`${x},${y}: ${a} -> ${b}`);
        }
      expect(differ.slice(0, 5), look).toEqual([]);
      const line = [...Array(16).keys()].find((x) => own.at(x, 150) === 7)!;
      expect(line, 'PC EGA: 1985’s grey line beside the border').toBeDefined();
      expect(d.at(line, 150), `${look}: the line`).toBe(15);
    }
  });

  it('asks the name with the top border bare: no Options: nor its spinner', async () => {
    for (const tileSet of ['standard', 'original'] as const) {
      const { p } = await atName(tileSet);
      expect(p.rows[12].join(''), tileSet).toBe(' '.repeat(40));
    }
  });
});

/** Nothing pressed, `n` polls of it (the title menu goes to the view after 200). */
const idle = (n = 200): number[] => Array<number>(n).fill(0);

/**
 * The title run by the keys it polls (its menu and its view poll; nothing waits), each a key or 0 for none; spent, the
 * run ends (rejected with 'spent'). Each view's frames - a 304 by 80 picture at (8, 104) - kept as the squares then
 * shown, a view begun again after the title is drawn whole.
 */
function polled(p: FakePlatform, title: U4Title, keys: number[]): number[][][] {
  let n = 0;
  p.pollKey = () => {
    if (n >= keys.length) throw new Error('spent');
    return keys[n++];
  };
  p.next = () => {
    throw new Error('waited');
  };
  const views: number[][][] = [];
  let fresh = true;
  p.fx.image = (res, i, x, y) => {
    const v = picture(res, i);
    if (v?.width === 304 && v.height === 80 && x === 8 && y === 104) {
      if (fresh) views.push([]);
      fresh = false;
      views.at(-1)!.push([...title.view.squares]);
    } else if (v?.width === 320 && v.height === 200) fresh = true;
  };
  return views;
}

describe("Ultima IV's view of Britannia at the title (C_05A4), by controller alone", () => {
  const start = (enhanced = false): { g: U4Game; p: FakePlatform; title: U4Title; holes: (number[] | null)[] } => {
    const { g, p } = make();
    g.rng = new MockRandom(5);
    g.options.tileSet = enhanced ? 'standard' : 'original';
    const holes: (number[] | null)[] = [];
    p.draw.chromeHole = (r) => void holes.push(r ? [...r] : null);
    return { g, p, title: new U4Title(g), holes };
  };

  it('plays the view when left idle; a press brings the menu back, Return to the view on it', async () => {
    const { g, p, title } = start();
    const views = polled(p, title, [K.Escape, ...idle(), ...idle(20), Pad.B, ...idle(5)]);
    await expect(new TitleMenu(g, title.content()).run()).rejects.toThrow('spent');
    expect(views.length).toBe(1);
    expect(views[0].length).toBeGreaterThanOrEqual(10);
    // The menu drawn before the view and again after it.
    expect(p.log.split('Return to the view').length).toBeGreaterThanOrEqual(3);
  });

  it('shows the box’s borders as the picture has them: no prompt, no copyright over the view', async () => {
    const { g, p, title } = start();
    const views = polled(p, title, [K.Escape, ...idle(), ...idle(3), Pad.B, ...idle(3)]);
    const image = p.fx.image.bind(p.fx);
    const borders: string[] = [];
    p.fx.image = (res, i, x, y) => {
      image(res, i, x, y);
      if (x === 8 && y === 104 && borders.length === 0) borders.push(p.rows[12].join(''), p.rows[23].join(''));
    };
    await expect(new TitleMenu(g, title.content()).run()).rejects.toThrow('spent');
    expect(views).toHaveLength(1); // the view played once, its first frame over the borders as checked
    expect(views[0].length).toBeGreaterThanOrEqual(3);
    expect(borders).toEqual([' '.repeat(40), ' '.repeat(40)]);
  });

  it('plays it when Return to the view is chosen by pad', async () => {
    const { g, p, title } = start();
    const views = polled(p, title, [K.Escape, K.Down, Pad.A, ...idle(15), Pad.A, ...idle(5)]);
    await expect(new TitleMenu(g, title.content()).run()).rejects.toThrow('spent');
    expect(views.length).toBe(1);
    expect(views[0].length).toBeGreaterThanOrEqual(10);
  });

  it('goes on where it was when it comes again', async () => {
    const { g, p, title } = start();
    const again = [K.Down, Pad.A]; // from Initiate New Game (no game is saved: Journey Onward grey)
    const views = polled(p, title, [K.Escape, ...again, ...idle(40), Pad.A, ...again, ...idle(3), Pad.A, ...idle(3)]);
    await expect(new TitleMenu(g, title.content()).run()).rejects.toThrow('spent');
    expect(views.length).toBe(2);
    expect(views[0][0]).toEqual(title.tables.view);
    expect(views[1][0]).not.toEqual(title.tables.view); // the script some forty ticks on: the fighter out of the gate
  });

  it('plays the opening, then the view; a key cutting the opening is spent, and no view follows', async () => {
    const run = async (keys: number[]): Promise<{ views: number[][][]; opening: number }> => {
      const { g, p, title } = start();
      const views = polled(p, title, keys);
      let opening = 0;
      const image = p.fx.image.bind(p.fx);
      p.fx.image = (res, i, x, y) => {
        image(res, i, x, y);
        const v = picture(res, i);
        if (v?.width === 320 && v.height === 200 && views.length === 0) opening++;
      };
      await expect(new TitleMenu(g, title.content()).run()).rejects.toThrow('spent');
      return { views, opening };
    };
    // Left alone: the opening's frames, then the view until a press, then the menu.
    const alone = await run([...idle(400), Pad.A, ...idle(3)]);
    expect(alone.opening).toBeGreaterThan(50);
    expect(alone.views.length).toBe(1);
    // Cut at its first poll: the title drawn whole, the menu with no view.
    const cut = await run([Pad.A, ...idle(3)]);
    expect(cut.views.length).toBe(0);
    expect(cut.opening).toBeLessThan(5);
  });

  /** The view played a few frames in `options` (and the art `remastered`): each square's tilePx, the frames drawn as 1985's picture. */
  const played = async (
    options: { tileSet: 'standard' | 'original'; tiles: Tiles },
    remastered: boolean,
  ): Promise<{
    squares: Map<string, { tile: number; ground?: number | undefined; place?: Place | undefined }>;
    pictures: number;
    flows: number;
  }> => {
    const { g, p, title } = start(options.tileSet === 'standard');
    Object.assign(g.options, options);
    if (remastered) g.remastered = testArt();
    const views = polled(p, title, [K.Escape, ...idle(), ...idle(6), Pad.B, ...idle(3)]);
    const squares = new Map<string, { tile: number; ground?: number | undefined; place?: Place | undefined }>();
    p.fx.tilePx = (tile, px, py, ground, _floor, place) => void squares.set(`${(px - 8) / 16},${(py - 104) / 16}`, { tile, ground, place });
    let flows = 0;
    p.animateTiles = () => void flows++;
    await expect(new TitleMenu(g, title.content()).run()).rejects.toThrow('spent');
    return { squares, pictures: views.flat().length, flows };
  };

  it('draws the view in Remastered’s art where Remastered is the look (2026-11-23), the water flowing by the screen', async () => {
    const r = testArt();
    const { squares, pictures, flows } = await played({ tileSet: 'standard', tiles: 'modern-pc' }, true);
    expect(pictures).toBe(0);
    expect(squares.size).toBe(19 * 5);
    // Lord British's castle's gate, above the grass the Avatar stands on at the mirror: its art, on its place in the view.
    const gate = squares.get('16,0')!;
    expect(gate.tile).toBe(r.tileOf[0x0e]);
    expect(gate.place).toMatchObject({ map: 0, x: 16, y: 0 });
    expect(flows).toBeGreaterThan(0);
  });

  it('draws the view in a period look’s own tiles, 1985’s numbers through the look (CGA)', async () => {
    const { squares, pictures, flows } = await played({ tileSet: 'standard', tiles: 'pc-cga' }, false);
    expect(pictures).toBe(0);
    expect(squares.get('16,0')).toMatchObject({ tile: 0x0e, ground: undefined });
    expect(flows).toBeGreaterThan(0);
  });

  it('draws 1985’s picture in PC EGA, in Retro with Remastered chosen, and before Remastered is made', async () => {
    for (const [options, made] of [
      [{ tileSet: 'standard', tiles: 'pc-ega' }, false],
      [{ tileSet: 'original', tiles: 'pc-ega' }, false],
      [{ tileSet: 'original', tiles: 'modern-pc' }, true],
      [{ tileSet: 'standard', tiles: 'modern-pc' }, false],
    ] as const) {
      const { squares, pictures, flows } = await played(options, made);
      expect(pictures, JSON.stringify(options)).toBeGreaterThan(3);
      expect(squares.size).toBe(0);
      expect(flows).toBe(0);
    }
  });

  it('plays the same view, roll for roll, in every look', async () => {
    const seen = async (options: { tileSet: 'standard' | 'original'; tiles: Tiles }, remastered: boolean): Promise<number[]> => {
      const { g, p, title } = start(options.tileSet === 'standard');
      Object.assign(g.options, options);
      if (remastered) g.remastered = testArt();
      polled(p, title, [K.Escape, ...idle(), ...idle(30), Pad.B, ...idle(3)]);
      await expect(new TitleMenu(g, title.content()).run()).rejects.toThrow('spent');
      return [...title.view.squares, g.random(0, 255)];
    };
    const ega = await seen({ tileSet: 'standard', tiles: 'pc-ega' }, false);
    expect(await seen({ tileSet: 'standard', tiles: 'modern-pc' }, true)).toEqual(ega);
    expect(await seen({ tileSet: 'standard', tiles: 'pc-cga' }, false)).toEqual(ega);
  });

  it('in Enhanced, in the box’s copper with the view’s hole, let go after', async () => {
    const { g, p, title, holes } = start(true);
    polled(p, title, [K.Escape, ...idle(), ...idle(12), Pad.B, ...idle(3)]);
    await expect(new TitleMenu(g, title.content()).run()).rejects.toThrow('spent');
    expect(holes).toEqual([[8, 104, 311, 183], null]);
  });
});

describe("Ultima IV's title in the Apple looks (the owner's, 2026-12-15)", () => {
  const sheetOf = (file: string): Uint8Array => new Uint8Array(readFileSync(new URL(`../../public/graphics/${file}`, import.meta.url)));
  const [sheet, c64Sheet] = [sheetOf(APPLE2_TITLE_FILE), sheetOf(C64_TITLE_FILE)];
  /** The sheets served by name, as the game's files are. */
  const serve = (): void =>
    void vi.stubGlobal(
      'fetch',
      async (url: string) => new Response(new Blob([(String(url).includes(C64_TITLE_FILE) ? c64Sheet : sheet) as BlobPart])),
    );
  afterEach(() => vi.unstubAllGlobals());
  /** 0xRRGGBB as RGBA in memory order, opaque. */
  const rgba = (c: number): number => (0xff000000 | ((c & 0xff) << 16) | (c & 0xff00) | ((c >> 16) & 0xff)) >>> 0;
  type Drawn = { width: number; height: number; x: number; y: number; colours: Uint32Array | undefined };
  /** The title run to the name's question (B cuts the opening, A starts a new game), what it drew. */
  const run = async (tiles: Tiles, tileSet: 'standard' | 'original' = 'original'): Promise<Drawn[]> => {
    serve();
    const { g, p } = make();
    g.options.tileSet = tileSet;
    g.options.tiles = tiles;
    const drawn: Drawn[] = [];
    p.fx.image = (res, i, x, y, _f, _s, _n, _t, colours) => {
      const v = picture(res, i);
      if (v) drawn.push({ width: v.width, height: v.height, x, y, colours });
    };
    const keys = [Pad.B, Pad.A];
    p.pollKey = () => keys.shift() ?? 0;
    p.next = () => keys.shift();
    await expect(new TitleMenu(g, new U4Title(g).content()).run()).rejects.toThrow(/ran out of keys/);
    return drawn;
  };
  const coloured = (drawn: Drawn[]): Drawn[] => drawn.filter((d) => d.colours);

  it('draws the Apple’s own art above the box, and its creatures, in the monitor’s tint on the //e and the //c', async () => {
    for (const [look, tint] of [
      ['apple2e', APPLE_GREEN],
      ['apple2c', APPLE_WHITE],
    ] as const)
      for (const tileSet of ['original', 'standard'] as const) {
        const drawn = coloured(await run(look, tileSet));
        const art = drawn.filter((d) => d.width === 320 && d.height === 96 && d.x === 0 && d.y === 0);
        const daemon = drawn.filter((d) => d.width === 48 && d.height === 32 && d.x === 0);
        const dragon = drawn.filter((d) => d.width === 48 && d.height === 32 && d.x === 272);
        expect([art.length > 0, daemon.length > 0, dragon.length > 0], `${look} ${tileSet}`).toEqual([true, true, true]);
        for (const d of [...art, ...daemon, ...dragon]) {
          expect(d.colours!.length).toBe(d.width * 4 * d.height * 4);
          for (const c of new Set(d.colours)) expect([rgba(0), rgba(tint)], `${look} ${tileSet}`).toContain(c);
        }
        // The title whole, and its creatures, lit in the tint.
        for (const d of [art.at(-1)!, daemon.at(-1)!, dragon.at(-1)!]) expect(d.colours!.includes(rgba(tint))).toBe(true);
      }
  });

  it('draws it in the Apple’s colours in Apple Color, and the EGA’s own in PC EGA', async () => {
    const art = coloured(await run('apple2'))
      .filter((d) => d.width === 320 && d.height === 96)
      .at(-1)!;
    const seen = new Set(art.colours);
    // The logo in its palette 1 bytes' orange and blue, the lettering white; nothing but the Apple's six.
    for (const c of [WHITE, ORANGE, BLUE]) expect(seen.has(rgba(c)), c.toString(16)).toBe(true);
    for (const c of seen) expect([0, WHITE, GREEN, VIOLET, ORANGE, BLUE].map(rgba)).toContain(c);
    expect(coloured(await run('pc-ega'))).toEqual([]);
  });

  it('plays the opening in the Apple’s art too, the box’s view the game’s', async () => {
    serve();
    const { g, p } = make();
    g.options.tiles = 'apple2e';
    const drawn: Drawn[] = [];
    p.fx.image = (res, i, x, y, _f, _s, _n, _t, colours) => {
      const v = picture(res, i);
      if (v) drawn.push({ width: v.width, height: v.height, x, y, colours });
    };
    let polls = 0;
    // Let the opening run some way (the signature, "and", the line), then cut it.
    const keys = [Pad.B, Pad.A];
    p.pollKey = () => (++polls > 60 ? (keys.shift() ?? 0) : 0);
    p.next = () => keys.shift();
    await expect(new TitleMenu(g, new U4Title(g).content()).run()).rejects.toThrow(/ran out of keys/);
    const frames = coloured(drawn).filter((d) => d.width === 320 && d.height === 96);
    expect(frames.length).toBeGreaterThan(30);
    const lit = frames.map((d) => d.colours!.filter((c) => c === rgba(APPLE_GREEN)).length);
    expect(lit[0]).toBeLessThan(lit[30]); // the signature written dot by dot
  });
});

describe("Ultima IV's title in the C64 look (the owner's, 2026-12-15)", () => {
  const sheetOf = (file: string): Uint8Array => new Uint8Array(readFileSync(new URL(`../../public/graphics/${file}`, import.meta.url)));
  const [apple, c64] = [sheetOf(APPLE2_TITLE_FILE), sheetOf(C64_TITLE_FILE)];
  afterEach(() => vi.unstubAllGlobals());
  const rgba = (c: number): number => (0xff000000 | ((c & 0xff) << 16) | (c & 0xff00) | ((c >> 16) & 0xff)) >>> 0;
  const C64 = (k: number): number => rgba(C64_PALETTE[k]);
  type Drawn = { width: number; height: number; x: number; y: number; colours: Uint32Array | undefined };
  /** The title run to the name's question (B cuts the opening after `wait` polls, A starts a new game), what it drew. */
  const run = async (tileSet: 'standard' | 'original', wait = 0): Promise<Drawn[]> => {
    vi.stubGlobal(
      'fetch',
      async (url: string) => new Response(new Blob([(String(url).includes(C64_TITLE_FILE) ? c64 : apple) as BlobPart])),
    );
    const { g, p } = make();
    g.options.tileSet = tileSet;
    g.options.tiles = 'c64';
    const drawn: Drawn[] = [];
    p.fx.image = (res, i, x, y, _f, _s, _n, _t, colours) => {
      const v = picture(res, i);
      if (v && colours) drawn.push({ width: v.width, height: v.height, x, y, colours });
    };
    let polls = 0;
    const keys = [Pad.B, Pad.A];
    p.pollKey = () => (++polls > wait ? (keys.shift() ?? 0) : 0);
    p.next = () => keys.shift();
    await expect(new TitleMenu(g, new U4Title(g).content()).run()).rejects.toThrow(/ran out of keys/);
    return drawn;
  };

  it('draws the C64’s own art above the box in its cells’ colours, and its creatures white, in either interface', async () => {
    for (const tileSet of ['original', 'standard'] as const) {
      const drawn = await run(tileSet);
      const art = drawn.filter((d) => d.width === 320 && d.height === 96 && d.x === 0 && d.y === 0).at(-1);
      const daemon = drawn.filter((d) => d.width === 48 && d.height === 32 && d.x === 0).at(-1);
      const dragon = drawn.filter((d) => d.width === 48 && d.height === 32 && d.x === 272).at(-1);
      expect([!!art, !!daemon, !!dragon], tileSet).toEqual([true, true, true]);
      const seen = new Set(art!.colours);
      // The signature and "and" white, "Origin" cyan, the logo's two reds, the Quest light green; nothing else but black.
      for (const k of [1, 3, 2, 10, 13]) expect(seen.has(C64(k)), `${tileSet}: C64 colour ${k}`).toBe(true);
      for (const c of seen) expect([0, 1, 2, 3, 10, 13].map(C64)).toContain(c);
      for (const d of [daemon!, dragon!]) expect(new Set(d.colours)).toEqual(new Set([C64(0), C64(1)]));
    }
  });

  it('plays the opening in the C64’s art, each piece coloured where it lands', async () => {
    const frames = (await run('original', 60)).filter((d) => d.width === 320 && d.height === 96);
    expect(frames.length).toBeGreaterThan(30);
    const lit = frames.map((d) => d.colours!.filter((c) => c !== C64(0)).length);
    expect(lit[0]).toBeLessThan(lit[30]);
  });
});
