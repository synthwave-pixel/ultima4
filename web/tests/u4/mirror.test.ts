import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { type Appearance, DEFAULT_APPEARANCE, FIGURES, HUES } from '../../src/game/appearance.ts';
import { K, Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { useSaves } from '../../src/game/saveCodec.ts';
import { presetLook } from '../../src/game/companionLooks.ts';
import { ultima4Saves } from '../../src/u4/game/saves.ts';
import { enter } from '../../src/u4/game/town.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { avatarLady } from '../../src/u4/game/game.ts';
import { steps } from './helpers.ts';
import { chooseLook, LARGE_AT, MENU_SIDES } from '../../src/game/appearanceMenu.ts';
import { TitleMenu } from '../../src/game/titleMenu.ts';
import { U4Title } from '../../src/u4/game/title.ts';
import type { Place } from '../../src/game/io.ts';
import { readTitleExe } from '../../src/u4/data/titleExe.ts';
import { MIRROR_RECT, u4Mirror, VIEW_SQUARE } from '../../src/u4/game/mirror.ts';
import { artTile } from '../../src/u4/game/viewArt.ts';
import { syncKarma } from '../../src/u4/game/karma/engine.ts';
import { talkTo } from '../../src/u4/game/talk.ts';
import { waitsForKey } from '../../src/game/speech.ts';
import { keys } from '../helpers.ts';
import { memoryStore } from './magicHelpers.ts';
import { armour, weapons, type Shop } from '../../src/u4/game/shops.ts';
import { Framebuffer, HI, HI_WIDTH } from '../../src/ui/framebuffer.ts';
import { CELL } from '../../src/ui/standardArt.ts';
import { seen } from './viewHelpers.ts';
import { testArt } from './remasteredHelpers.ts';

/** Ultima IV's mirror (plan 8g): the title's view of Britannia under the menu, the player's Britannia behind it. */

const view = (s: ReturnType<typeof seen>): number[] => readTitleExe(s.g.data.files.get('TITLE.EXE')).view;

describe('Ultima IV’s mirror scene', () => {
  it('stands the Avatar a square below Lord British’s castle, above the forest, in the title’s view', () => {
    const s = seen();
    expect(MIRROR_RECT).toEqual([8, 104, 311, 183]);
    expect(VIEW_SQUARE).toEqual([16, 2]);
    expect(view(s)[VIEW_SQUARE[1] * 19 + VIEW_SQUARE[0]]).toBe(0x04);
    expect(view(s)[(VIEW_SQUARE[1] + 1) * 19 + VIEW_SQUARE[0]]).toBe(0x06); // the forest below (the owner, 2026-11-27)
    expect(view(s)[VIEW_SQUARE[0]]).toBe(0x0e); // the castle's middle two above, not over the head
  });

  it('draws the title’s view square by square in the art, the figure in its step on the Avatar’s square', () => {
    const s = seen();
    const drawn: { tile: number; x: number; y: number; ground?: number | undefined; place?: Place | undefined }[] = [];
    s.p.fx.tilePx = (tile, x, y, ground, _floor, place) => void drawn.push({ tile, x, y, ground, place });
    u4Mirror(s.g, () => false).scene(2);
    expect(drawn).toHaveLength(95);
    const v = view(s);
    for (const d of drawn) {
      const [x, y] = [(d.x - 8) / 16, (d.y - 104) / 16];
      expect(Number.isInteger(x) && x >= 0 && x < 19 && Number.isInteger(y) && y >= 0 && y < 5, `${d.x},${d.y}`).toBe(true);
      if (x === VIEW_SQUARE[0] && y === VIEW_SQUARE[1]) {
        expect(d.tile).toBe(0x14e);
        expect(d.ground).toBe(artTile(s.g, 0x04));
      } else expect(d.tile).toBe(artTile(s.g, v[y * 19 + x]));
      expect(d.place).toMatchObject({ map: 0, x, y });
    }
  });

  it('grows the title’s view behind the menu, the figure on its square: the grass, the forest below (the owner, 2026-11-27)', () => {
    const s = seen();
    const fills: number[][] = [];
    const large: { tile: number; x: number; y: number; size: number; clip: number[]; place?: Place | undefined }[] = [];
    s.p.draw.fill = (...r: number[]) => void fills.push(r);
    s.p.fx.tileLarge = (tile, x, y, size, clip, _ground, place) => void large.push({ tile, x, y, size, clip: [...clip], place });
    u4Mirror(s.g, () => false).world();
    expect(fills).toContainEqual([0, 0, 319, 95]);
    const under = large.find((l) => l.x === LARGE_AT[0] && l.y === LARGE_AT[1]);
    expect(under?.place).toMatchObject({ map: 0, x: VIEW_SQUARE[0], y: VIEW_SQUARE[1] });
    expect(under?.tile).toBe(artTile(s.g, 0x04));
    const below = large.find((l) => l.x === LARGE_AT[0] && l.y === LARGE_AT[1] + l.size);
    expect(below?.tile).toBe(artTile(s.g, 0x06));
    for (const l of large) {
      expect(l.clip).toEqual([0, 0, 319, 95]);
      expect(l.tile).toBe(artTile(s.g, view(s)[l.place!.y * 19 + l.place!.x]));
    }
    const covers = (x: number, y: number): boolean => large.some((l) => x >= l.x && x < l.x + l.size && y >= l.y && y < l.y + l.size);
    for (const [x, y] of [
      [0, 0],
      [319, 0],
      [0, 95],
      [319, 95],
    ])
      expect(covers(x, y), `${x},${y}`).toBe(true);
  });

  it('asks the game how the Avatar is addressed, and names itself in the banner given', () => {
    const s = seen();
    const named: string[] = [];
    const m = u4Mirror(
      s.g,
      () => true,
      (n) => named.push(n),
    );
    expect(m.lady()).toBe(true);
    m.banner('The Mirror');
    expect(named).toEqual(['The Mirror']);
    expect(u4Mirror(s.g, () => false).lady()).toBe(false);
  });

  it('flows its water while the screen waits, at the map’s pace: the view under the menu, and the world left of the box', async () => {
    const s = seen();
    const log: string[] = [];
    const fills: number[][] = [];
    const clips: number[][] = [];
    s.p.animateTiles = () => void log.push('animate');
    s.p.fx.tilePx = () => void log.push('view');
    s.p.fx.tileLarge = (_t, _x, _y, _size, clip) => {
      log.push('world');
      clips.push([...clip]);
    };
    s.p.draw.fill = (...r: number[]) => void fills.push(r);
    // Each wait for a key eight passes of the screen's idle (every other tick): the map animates every other pass.
    const waitKey = s.p.waitKey.bind(s.p);
    let passes = 0;
    Object.assign(s.p, {
      waitKey: async (idle: () => void | Promise<void>) => {
        log.length = 0;
        clips.length = 0;
        for (let i = 0; i < 8; i++) await idle();
        passes = 8;
        return waitKey();
      },
    });
    s.p.keys.push(Pad.B);
    await chooseLook(
      s.g,
      { ...DEFAULT_APPEARANCE },
      u4Mirror(s.g, () => false),
    );
    expect(passes).toBe(8);
    expect(log.filter((l) => l === 'animate')).toHaveLength(4);
    // After each step of the water, the view drawn again whole (95 squares) and the world beside the box.
    const first = log.indexOf('animate');
    expect(log.slice(first + 1).filter((l) => l === 'view').length).toBeGreaterThanOrEqual(95 * 4);
    expect(clips.length).toBeGreaterThan(0);
    // The world drawn again only left of the box: the box (its frame from MENU_SIDES) and the figure right of it untouched.
    for (const c of clips) expect(c).toEqual([0, 0, MENU_SIDES[0] - 1, 95]);
    expect(fills.filter((f) => f[0] === 0 && f[1] === 0 && f[2] === 319 && f[3] === 95)).toHaveLength(1);
  });

  it('shows the Avatar in the player’s look on the colour page, over the grass', () => {
    const s = seen();
    const r = testArt();
    const fb = new Framebuffer(new Uint8Array(1024 * 128), [{ rows: new Uint8Array(128 * 8) }, { rows: new Uint8Array(128 * 8) }]);
    fb.art = r.art;
    let place: Place | undefined;
    s.p.fx.tilePx = (tile, px, py, ground, floor, at) => {
      if (tile >= 0x14c && tile <= 0x14f) place = at;
      fb.tile(tile, px, py, undefined, ground, at, 0, floor);
    };
    const [px, py] = [8 + VIEW_SQUARE[0] * 16, 104 + VIEW_SQUARE[1] * 16];
    const square = (): Uint32Array => {
      const out = new Uint32Array(CELL * CELL);
      for (let y = 0; y < CELL; y++)
        out.set(fb.hi[0].subarray((py * HI + y) * HI_WIDTH + px * HI, (py * HI + y) * HI_WIDTH + px * HI + CELL), y * CELL);
      return out;
    };
    const m = u4Mirror(s.g, () => false);
    try {
      r.art.setAppearance({ ...DEFAULT_APPEARANCE }, false);
      m.scene(0);
      const plain = square();
      r.art.setAppearance({ ...DEFAULT_APPEARANCE, main: HUES.indexOf(0) }, false); // red clothes
      m.scene(0);
      const red = square();
      expect(red.some((v, i) => v !== plain[i])).toBe(true);
      // Its corner the grass's, the square bare of it.
      const bare = r.art.square(artTile(s.g, 0x04), undefined, place)!;
      expect(red[0]).toBe(bare[0]);
    } finally {
      r.art.setAppearance(null);
    }
  });
});

/** The mirror in play (plan 8g): a line on A's menu in a castle, town or village - Ultima IV has no mirror to look at. */
describe('the mirror in a town, by controller alone', () => {
  beforeEach(() => {
    const m = new Map<string, string>();
    useStore({
      get length() {
        return m.size;
      },
      key: (i) => [...m.keys()][i] ?? null,
      getItem: (k) => m.get(k) ?? null,
      setItem: (k, v) => void m.set(k, String(v)),
      removeItem: (k) => void m.delete(k),
      clear: () => m.clear(),
    });
    useSaves(ultima4Saves);
  });
  afterEach(() => useStore());

  /** A game in Britain (or Britannia), the Avatar and, with `jaana`, Jaana beside. */
  const inBritain = (jaana: boolean, town = true) => {
    const s = seen();
    const g = s.g;
    Object.assign(g.s, { location: 0, transport: 0x1f, moves: 100, gems: 1 }); // (a gem: no grey line on A's menu for the bar to step over)
    const britain = g.data.exe.placeNames.indexOf('Britain') + 1;
    [g.s.x, g.s.y] = g.data.exe.places[britain - 1];
    if (town) expect(enter(g, () => {})).toBe(true);
    if (jaana) {
      g.s.size = 2;
      Object.assign(g.s.members[1], { name: 'Jaana', cls: 3, status: 'G', hp: 100, maxHp: 100, sex: '\x0c' });
    }
    const avatars: [Appearance, boolean | undefined, number | undefined][] = [];
    s.p.draw.avatar = (look, lady, base) => void avatars.push([{ ...look }, lady, base]);
    const titles: string[] = [];
    return { ...s, avatars, titles };
  };
  const run = async (g: ReturnType<typeof inBritain>['g']) => expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
  const lines = (s: ReturnType<typeof inBritain>, script: (string | number)[]): void => {
    steps(s.g, s.p, script);
    const next = s.p.next!;
    s.p.next = () => {
      const title = s.g.menuShown?.title;
      if (title && s.titles[s.titles.length - 1] !== title) s.titles.push(title);
      return next();
    };
  };

  it('changes a companion’s colours, kept by their class’s companion, no turn spent', async () => {
    const s = inBritain(true);
    // Whose reflection? Jaana; down past her Figure to Clothes, one on; down to Done.
    lines(s, [K.Escape, 'Party looks', 'Jaana', K.Down, K.Down, K.Down, K.Right, K.Down, K.Down, K.Down, K.Down, Pad.A]);
    await run(s.g);
    expect(s.titles).toContain('Whose reflection?');
    expect(s.titles).toContain('Jaana');
    const was = presetLook('Jaana', false);
    expect(s.g.companionLooks.get('Jaana')).toEqual({ ...was, main: was.main + 1 });
    expect(s.g.s.moves).toBe(100);
    // Jaana's figure in the Avatar's place while she was made, and the Avatar given back after.
    expect(s.avatars.some(([, lady, base]) => lady === true && base === artTile(s.g, 0x26) - (artTile(s.g, 0x26) & 3))).toBe(true);
    expect(s.avatars[s.avatars.length - 1]).toEqual([s.g.appearance, avatarLady(s.g), undefined]);
  });

  it('shows a companion in their class’s figure, its first frame: a bard Iolo’s (0x144), a fighter Geoffrey’s (0x148)', async () => {
    for (const [cls, name, base] of [
      [1, 'Iolo', 0x144],
      [2, 'Geoffrey', 0x148],
    ] as const) {
      const s = inBritain(true);
      Object.assign(s.g.s.members[1], { name, cls, sex: '\x0b' });
      lines(s, [K.Escape, 'Party looks', name, Pad.B]);
      await run(s.g);
      expect(s.avatars.some(([, lady, b]) => lady === false && b === base)).toBe(true);
    }
  });

  it('keeps a companion’s look by class, whatever they are called', async () => {
    const s = inBritain(true);
    s.g.s.members[1].name = 'Member1'; // a druid not named Jaana
    lines(s, [K.Escape, 'Party looks', 'Member1', K.Down, K.Down, K.Down, K.Right, K.Down, K.Down, K.Down, K.Down, Pad.A]);
    await run(s.g);
    expect([...s.g.companionLooks.keys()]).toEqual(['Jaana']);
  });

  it("offers a companion a figure of their own, their class's first, and draws them in it as it is chosen", async () => {
    const s = inBritain(true);
    // Jaana: Figure right twice (her class's, the druid, then the tinker, then the knight); up to Done.
    const at = (name: string): number => FIGURES.findIndex((f) => f.name === name);
    lines(s, [K.Escape, 'Party looks', 'Jaana', K.Right, K.Right, K.Up, Pad.A]);
    await run(s.g);
    expect(s.g.companionLooks.get('Jaana')!.figure).toBe(at('Knight'));
    const druid = artTile(s.g, 0x26) - (artTile(s.g, 0x26) & 3);
    expect(FIGURES[at('Druid')].base).toBe(druid);
    const bases = s.avatars.flatMap(([, , b]) => (b === undefined ? [] : [b]));
    expect(bases.slice(0, 3)).toEqual([druid, FIGURES[at('Tinker')].base, FIGURES[at('Knight')].base]);
  });

  it('goes straight to the Avatar’s screen for a party of one, and keeps the look', async () => {
    const s = inBritain(false);
    lines(s, [K.Escape, 'Party looks', K.Right, K.Up, Pad.A]);
    await run(s.g);
    expect(s.titles).not.toContain('Whose reflection?');
    expect(s.titles).toContain('Appearance');
    expect(s.g.appearance).toEqual({ ...DEFAULT_APPEARANCE, figure: 1 });
    expect(s.avatars[s.avatars.length - 1]).toEqual([{ ...DEFAULT_APPEARANCE, figure: 1 }, avatarLady(s.g), undefined]);
  });

  it('leaves the look as it was on B', async () => {
    const s = inBritain(true);
    lines(s, [K.Escape, 'Party looks', 'Jaana', K.Right, Pad.B]);
    await run(s.g);
    expect(s.g.companionLooks.size).toBe(0);
    expect(s.g.appearance).toEqual(DEFAULT_APPEARANCE);
  });

  it("is the Pause menu's Party looks, in a town or in Britannia - never A's menu, Ultima IV having no mirror (the owner's, 2026-11-30)", async () => {
    /** The labels of the menu `key` opens. */
    const offered = async (s: ReturnType<typeof inBritain>, key: number): Promise<string[]> => {
      let labels: string[] = [];
      let n = 0;
      s.p.next = () => {
        if (n++ === 0) return key;
        labels = s.g.menuShown?.labels ?? [];
        return undefined;
      };
      await run(s.g);
      return labels;
    };
    expect(await offered(inBritain(false), Pad.A)).not.toContain('Mirror');
    expect(await offered(inBritain(false), Pad.A)).not.toContain('Party looks');
    expect(await offered(inBritain(false), K.Escape)).toContain('Party looks');
    expect(await offered(inBritain(false, false), K.Escape)).toContain('Party looks');
    const ega = inBritain(false);
    ega.g.options.tiles = 'pc-ega';
    expect(await offered(ega, K.Escape)).not.toContain('Party looks');
    const unmade = inBritain(false);
    unmade.g.remastered = null;
    expect(await offered(unmade, K.Escape)).not.toContain('Party looks');
  });

  /** The visit to `shop` in Britain, by `script`, as far as the keys go; the labels of its Buy or Sell menu. */
  const visit = async (s: ReturnType<typeof inBritain>, shop: Shop, script: (string | number)[]): Promise<string[]> => {
    let labels: string[] = [];
    s.g.inPlay = true; // a shop is visited in play (a menu at the title leaves its panel the title's: menu.ts titlePanel)
    lines(s, script);
    const next = s.p.next!;
    s.p.next = () => {
      if (s.g.menuShown?.title === 'Buy or Sell') labels = s.g.menuShown.labels;
      return next();
    };
    await shop(s.g, null).catch((e: Error) => {
      if (!/ran out of keys/.test(e.message)) throw e;
    });
    return labels;
  };

  it('offers Change looks at an armourer in Remastered: Party looks’ screen, free (the owner’s, 2026-12-14)', async () => {
    const s = inBritain(true);
    const gold = s.g.s.gold;
    const labels = await visit(s, armour, [
      'Change looks',
      'Jaana',
      K.Down,
      K.Down,
      K.Down,
      K.Right,
      K.Down,
      K.Down,
      K.Down,
      K.Down,
      Pad.A,
    ]);
    expect(labels).toEqual(['Buy', 'Sell', 'Change looks']);
    expect(s.titles).toContain('Whose reflection?');
    const was = presetLook('Jaana', false);
    expect(s.g.companionLooks.get('Jaana')).toEqual({ ...was, main: was.main + 1 });
    expect(s.g.s.gold).toBe(gold);
  });

  it('offers no Change looks at a weaponsmith, nor at an armourer but in Remastered', async () => {
    expect(await visit(inBritain(false), weapons, [Pad.B])).toEqual(['Buy', 'Sell']);
    const ega = inBritain(false);
    ega.g.options.tiles = 'pc-ega';
    expect(await visit(ega, armour, [Pad.B])).toEqual(['Buy', 'Sell']);
  });
});

/** A companion's looks offered as they join (the owner's, 2026-12-14): Party looks' screen for them, in Remastered. */
describe('the looks screen as a companion joins', () => {
  beforeEach(() => memoryStore());
  afterEach(() => useStore());

  /** Beside Britain's companion, an Avatar they will join; the menus titled as the talk goes, and its end. */
  const joining = async (remastered: boolean): Promise<{ titles: string[]; joined: string; ended: boolean }> => {
    const s = seen(remastered);
    const g = s.g;
    Object.assign(g.options, { input: 'letters', dialog: 'log', rules: 'story' });
    [g.s.x, g.s.y] = g.data.exe.places[5];
    enter(g, () => {});
    for (let i = 0; i < 32; i++) g.monsters.movement[i] = 0;
    const slot = g.monsters.talk.indexOf(1);
    [g.s.x, g.s.y] = [g.monsters.x[slot] - 1, g.monsters.y[slot]];
    g.random = () => 0xfe;
    Object.assign(g.s.members[0], { cls: 7, hp: 800, maxHp: 800 });
    g.karma.starts = [20, 20, 20, 20, 20, 20, 20, 35];
    syncKarma(g);
    const titles: string[] = [];
    const script = [...keys('join\r'), K.Enter];
    s.p.next = () => {
      const title = g.menuShown?.title;
      if (title && titles[titles.length - 1] !== title) titles.push(title);
      if (g.s.size > 1 && title === g.s.members[1].name) return Pad.B; // their look left as it is
      return waitsForKey(g) ? K.Space : script.shift();
    };
    let ended = true;
    await talkTo(g, 'E').catch((e: Error) => {
      if (!/ran out of keys/.test(e.message)) throw e;
      ended = false;
    });
    return { titles, joined: g.s.size > 1 ? g.s.members[1].name : '', ended };
  };

  it('shows the one who joins their looks, as the talk ends, in Remastered', async () => {
    const r = await joining(true);
    expect(r.joined).not.toBe('');
    expect(r.titles).toContain(r.joined);
    expect(r.titles).not.toContain('Whose reflection?');
    expect(r.ended).toBe(true);
  });

  it('shows nothing more as they join in another look', async () => {
    const r = await joining(false);
    expect(r.joined).not.toBe('');
    expect(r.titles).not.toContain(r.joined);
  });
});

/**
 * The Appearance screen's box over the mirror's scene (Ultima V's #72, menu.ts framedBox's room): Ultima IV's title
 * keeps a dialog to eleven rows, the box is twelve, so it takes the screen's top, its frame ending above the scene's
 * border (y 96) - not centred on the screen, where the scene, drawn each step of the walk, covered its last rows.
 */
describe('the Appearance screen’s box, above the mirror’s scene', () => {
  /** The box's frame (EGA pixels, inclusive) at Ultima IV's title, or in play after it, for the Avatar or a companion. */
  const frameOf = async (inPlay: boolean, who?: { name: string; base: number; lady: boolean }): Promise<number[]> => {
    const s = seen();
    const g = s.g;
    new TitleMenu(g, new U4Title(g).content());
    g.inPlay = inPlay;
    let frame: number[] = [];
    s.p.draw.chrome = (_on, _row, only) => {
      if (only) frame = [...only];
    };
    s.p.keys.push(Pad.B);
    await chooseLook(
      g,
      { ...DEFAULT_APPEARANCE },
      u4Mirror(g, () => false),
      who,
    );
    return frame;
  };

  it('at the title, from the screen’s top to above the scene’s border, every row in it', async () => {
    const frame = await frameOf(false);
    expect(frame[1]).toBe(0);
    expect(frame[3]).toBe(MIRROR_RECT[1] - 9);
  });

  it('in a town’s mirror, and for a companion, above the scene too', async () => {
    expect((await frameOf(true))[3]).toBeLessThanOrEqual(MIRROR_RECT[1] - 9);
    expect((await frameOf(false, { name: 'Iolo', base: 0x22, lady: false }))[3]).toBeLessThanOrEqual(MIRROR_RECT[1] - 9);
  });
});
