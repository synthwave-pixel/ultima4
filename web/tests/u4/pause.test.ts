import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { K, LOST_FOCUS, Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { localSave } from '../../src/game/storage.ts';
import { fight } from '../../src/u4/game/combat.ts';
import type { U4Game } from '../../src/u4/game/game.ts';
import { pauseMenu } from '../../src/u4/game/pause.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { enter } from '../../src/u4/game/town.ts';
import type { FakePlatform } from '../helpers.ts';
import { seen } from './viewHelpers.ts';
import { DECEIT, inDungeon } from './dungeonHelpers.ts';
import { field } from './fightHelpers.ts';
import { script, type Shown } from './menuScript.ts';
import { memoryStore, party } from './magicHelpers.ts';
import { takeUp, TakenUp } from '../../src/u4/game/death.ts';
import { testArt } from './remasteredHelpers.ts';
import { worldTile } from '../../src/u4/data/maps.ts';
import { liftDungeonMap } from '../../src/game/dungeonMap.ts';
import { useLooks } from '../../src/game/settings.ts';
import { U4_LOOKS } from '../../src/u4/ui/periodLooks.ts';

/**
 * Ultima IV's Pause menu (pause.ts; Ultima V's menu.ts pauseMenu, its lines where Ultima IV has them): opened at a
 * prompt by Start, Select, Escape or a lost focus, by pad alone.
 */

beforeEach(memoryStore);
afterEach(() => useStore());

const LINES = [
  'Resume',
  'Party order',
  'Audio',
  'Gameplay',
  'Appearance',
  'System',
  'Manage Saves',
  'Cheats',
  'Save game',
  'Save and quit',
];

const ranOut = (play: Promise<unknown>) => expect(play).rejects.toThrow(/ran out of keys/);
const paused = (seen: Shown[]): Shown[] => seen.filter((s) => s.title === 'Paused');

describe('the Pause menu at Britannia’s prompt', () => {
  it('opens on Start with Ultima IV’s lines; Resume spends no turn', async () => {
    const { g, p } = party(1);
    const moves = g.s.moves;
    const seen = script(g, p, [Pad.Start, 'Resume']);
    await ranOut(new U4Play(g).run());
    expect(paused(seen)[0]?.labels).toEqual(LINES);
    expect(g.s.moves).toBe(moves);
    expect(g.paused).toBe(false);
  });

  it('opens on Select, Escape and a lost focus; the prompt waits as a command’s', async () => {
    for (const key of [Pad.Select, K.Escape, LOST_FOCUS]) {
      const { g, p } = party(1);
      let waiting = false;
      const seen = script(g, p, [key, 'Resume']);
      const next = p.next!;
      p.next = () => ((waiting ||= g.awaitingCommand), next());
      await ranOut(new U4Play(g).run());
      expect(paused(seen), String(key)).toHaveLength(1);
      expect(waiting).toBe(true);
    }
  });

  it('turns Auto combat round Off, Allies, All in Gameplay, kept', async () => {
    const { g, p } = party(1);
    script(g, p, [Pad.Start, 'Gameplay', 'Auto combat: Off', 'Auto combat: Allies', Pad.B, Pad.B]);
    await ranOut(new U4Play(g).run());
    expect(g.options.autoCombat).toBe('all');
  });

  it('saves in Britannia: (saved), the menu closed', async () => {
    const { g, p } = party(1);
    const writes = localSave.writes;
    script(g, p, [Pad.Start, 'Save game']);
    await ranOut(new U4Play(g).run());
    expect(localSave.writes - writes).toBe(2); // play's own start, and this one
    expect(p.log).toMatch(/\(saved\)[^]*\(saved\)/);
  });

  it('loads the last save or one of the seven before it, asked first, as Ultima V’s (the owner’s, 2026-12-13)', async () => {
    const { g, p } = party(1);
    [g.s.x, g.s.y, g.s.gold] = [40, 50, 777];
    expect(localSave.write(g)).toBe(true);
    [g.s.x, g.s.y, g.s.gold] = [60, 70, 5];
    // The play's own save at its start the last; the one before it chosen (each save two rows: when, then where), then Yes.
    script(g, p, [Pad.Start, 'Manage Saves', 'Load a save', K.Down, Pad.A, 'Yes']);
    const taken = await new U4Play(g).run().catch((e: unknown) => e);
    expect(taken).toBeInstanceOf(TakenUp);
    takeUp(g, taken as TakenUp);
    expect([g.s.x, g.s.y, g.s.gold]).toEqual([40, 50, 777]);
    expect(g.paused).toBe(false);
  });

  it('loads nothing where No is said', async () => {
    const { g, p } = party(1);
    g.s.gold = 5;
    script(g, p, [Pad.Start, 'Manage Saves', 'Load a save', Pad.A, 'No', Pad.B, Pad.B, Pad.B]);
    await ranOut(new U4Play(g).run());
    expect(g.s.gold).toBe(5);
  });

  it('Manage Saves is no settings list: nothing saved or applied as its lines are gone through (the final review)', async () => {
    const { g, p } = party(1);
    const applied = vi.fn();
    g.hooks.applyOptions = applied;
    script(g, p, [Pad.Start, 'Manage Saves', 'Load a save', Pad.A, 'No', Pad.B, Pad.B, Pad.B]);
    await ranOut(new U4Play(g).run());
    expect(applied).not.toHaveBeenCalled();
  });

  it('greys both saving lines in a town, saying why', async () => {
    const { g, p } = party(1);
    [g.s.x, g.s.y] = g.data.exe.places[5];
    enter(g, () => {});
    const seen = script(g, p, [Pad.Start, Pad.B]);
    await ranOut(new U4Play(g).run());
    const m = paused(seen)[0];
    expect([m.enabled[8], m.enabled[9]]).toEqual([false, false]);
    expect(m.enabled[6]).toBe(true); // Manage Saves: a save may be loaded here, as Ultima V's (a fight going badly is when it is wanted)
  });

  it('says why in full: the note fits the four rows at the menu’s foot, nothing cut', async () => {
    const { g, p } = party(1);
    [g.s.x, g.s.y] = g.data.exe.places[5];
    enter(g, () => {});
    let note = '';
    const seen = script(g, p, [Pad.Start, 'Save game']);
    const next = p.next!;
    p.next = () => {
      if (g.menuShown?.labels[g.menuShown.at] === 'Save game')
        note = p.rows
          .slice(19, 23)
          .map((r) => r.slice(1, 22).join('').trim())
          .join(' ')
          .trim();
      return next();
    };
    await ranOut(new U4Play(g).run());
    expect(paused(seen).length).toBeGreaterThan(0);
    expect(note).toMatch(/^Not in a town/);
    expect(note).toMatch(/\.$/);
  });
});

describe('the Pause menu below ground and in a fight', () => {
  it('opens below ground on Start, saving offered, no turn', async () => {
    const { g, p } = inDungeon(DECEIT, 1);
    const moves = g.s.moves;
    const seen = script(g, p, [Pad.Start, Pad.B]);
    await ranOut(new U4Play(g).run());
    const m = paused(seen)[0];
    expect(m.labels).toEqual(LINES);
    expect(m.enabled[8]).toBe(true);
    expect(g.s.moves).toBe(moves);
  });

  it('greys saving in a fight: Not in a fight.', async () => {
    const { g, p } = field([[8, 8]]);
    let note = '';
    const seen = script(g, p, Array<number>(8).fill(K.Down));
    const next = p.next!;
    p.next = () => {
      const k = next();
      if (g.menuShown?.at === 8) note = g.menuShown.labels[8];
      return k;
    };
    await expect(pauseMenu(g, { redraw: () => {}, relayout: async () => {} })).rejects.toThrow(/ran out of keys/);
    const m = paused(seen)[0];
    expect([m.enabled[8], m.enabled[9]]).toEqual([false, false]);
    expect(m.enabled[6]).toBe(true); // Manage Saves: a save may be loaded here, as Ultima V's (a fight going badly is when it is wanted)
    expect(note).toBe('Save game'); // the bar rests on the grey line (its note says why)
  });

  it('a member’s Start opens it and keeps the turn; Escape too by controller, a pass with letters', async () => {
    for (const [input, key, opens] of [
      ['controller', Pad.Start, true],
      ['controller', K.Escape, true],
      ['letters', K.Escape, false],
    ] as const) {
      const { g, p, view, said } = field([[8, 8]]);
      g.options.input = input;
      let opened = 0;
      view.pause = async () => void opened++;
      p.keys.push(key);
      await expect(fight(g, view)).rejects.toThrow(/ran out of keys/);
      expect(opened, `${input} ${key}`).toBe(opens ? 1 : 0);
      expect(said.includes('Pass'), `${input} ${key}`).toBe(!opens);
    }
  });
});

/** The game in Enhanced Remastered (the test art); the chrome's switches kept. */
function remasteredIn(g: U4Game, p: FakePlatform): boolean[] {
  Object.assign(g.options, { tileSet: 'standard', tiles: 'modern-pc' });
  g.remastered = testArt();
  const chromes: boolean[] = [];
  p.draw.chrome = (on) => void chromes.push(on);
  return chromes;
}

/** The log's rows on the screen (columns 24-39, rows 12-23: both interfaces' logs hold them). */
const logText = (p: FakePlatform): string =>
  p.rows
    .slice(12, 24)
    .map((r) => r.slice(24, 40).join(''))
    .join('|');

/**
 * Thirteen rounds of a pass, a move west and one east: the log filled, as a game played has it (its last line the last
 * move). Each turn unlike the last and the one before it, none folds (ui/text.ts: a move made again would be counted on
 * its line, a pass and a move in turn on theirs) - below ground the moves are turns.
 */
const FILL = Array.from({ length: 13 }, () => [K.Space, K.Left, K.Right]).flat();
/** Pause, Appearance, Interface: to Retro (Remastered asks first: Yes), out of both. */
const TO_RETRO = [...FILL, Pad.Start, 'Appearance', 'Interface: Enhanced', 'Yes', Pad.B, Pad.B];

/**
 * Laid out as 1985's: the game's screen up (the chrome on, as Ultima V's in either interface: Retro draws no copper, a
 * look's frame flat), the log's window from row 12, the panel's "1-", the log's last lines kept.
 */
function retro(g: U4Game, p: FakePlatform, chromes: boolean[], kept: RegExp): void {
  expect(chromes.at(-1)).toBe(true);
  expect(g.text.windows[2].top).toBe(0x0c);
  expect(p.rows[1].slice(24, 26).join('')).toBe('1-');
  expect(logText(p)).toMatch(kept);
  // The log's cursor on the row it stood on: the bottom one, the log full.
  expect(g.text.windows[2].top + g.text.windows[2].y).toBe(0x17);
}

describe('an interface or look changed in play: the screen laid out again', () => {
  it('in Britannia: Enhanced to Retro and back, the log kept, the moons on the border', async () => {
    const { g, p } = party(1);
    const chromes = remasteredIn(g, p);
    script(g, p, [...TO_RETRO]);
    await ranOut(new U4Play(g).run());
    retro(g, p, chromes, /Pass/);
    expect(p.rows[0][11]).not.toBe(' ');
    expect(g.options.tiles).toBe('pc-ega');
    // And back: Enhanced's chrome, log and panel.
    script(g, p, [Pad.Start, 'Appearance', 'Interface: Retro', Pad.B, Pad.B]);
    await ranOut(new U4Play(g).run());
    expect(chromes.at(-1)).toBe(true);
    expect(g.text.windows[2].top).toBe(11);
    expect(p.rows[1].slice(24, 40).join('')).toMatch(/^M0/);
    expect(logText(p)).toMatch(/Pass/);
    expect(g.text.windows[2].top + g.text.windows[2].y).toBe(0x17);
  });

  it('in a town', async () => {
    const { g, p } = party(1);
    [g.s.x, g.s.y] = g.data.exe.places[5];
    enter(g, () => {});
    const chromes = remasteredIn(g, p);
    script(g, p, [...TO_RETRO]);
    await ranOut(new U4Play(g).run());
    retro(g, p, chromes, /Pass/);
  });

  it('below ground: the level on the border', async () => {
    const { g, p } = inDungeon(DECEIT, 1);
    const chromes = remasteredIn(g, p);
    script(g, p, [...TO_RETRO]);
    await ranOut(new U4Play(g).run());
    retro(g, p, chromes, new RegExp(g.data.exe.dungeon.lines.pass));
    expect(p.rows[0].slice(11, 13).join('')).toBe(`L${g.s.z + 1}`);
  });

  it('in a fight: the field kept, the same member’s turn', async () => {
    const { g, p } = party(1);
    let at = -1;
    for (let i = 0; i < 256 * 256 && at < 0; i++) {
      const [x, y] = [i & 0xff, i >> 8];
      if (x < 250 && worldTile(g.data.world, x, y) === 0x04 && worldTile(g.data.world, x + 1, y) === 0x04) at = i;
    }
    [g.s.x, g.s.y] = [at & 0xff, at >> 8];
    const n = g.monsters;
    n.tile[0] = n.baseTile[0] = 0xc0; // an orc, east
    [n.x[0], n.y[0], n.prevX[0], n.prevY[0]] = [g.s.x + 1, g.s.y, g.s.x + 1, g.s.y];
    const chromes = remasteredIn(g, p);
    script(g, p, [Pad.A, 'Attack (east)', ...TO_RETRO.slice(FILL.length)]);
    await ranOut(new U4Play(g).run());
    expect(chromes.at(-1)).toBe(true);
    expect(g.text.windows[2].top).toBe(0x0c);
    expect(p.rows[1].slice(24, 26).join('')).toBe('1-');
    expect(logText(p)).toMatch(/M0 with/);
    // The same member's turn after, their line still standing in the log laid out again (not named twice).
    expect(p.log.match(/M0 with/g)?.length).toBe(1);
  });

  it('a look changed: the view drawn in PC EGA’s own tiles, and Remastered’s again', async () => {
    useLooks(U4_LOOKS.filter((t) => t === 'modern-pc' || t.startsWith('pc-'))); // the PC's (10b's Apples: apple2Rows.test.ts)
    try {
      const s = seen();
      Object.assign(s.g.s, { location: 0, transport: 0x1f });
      [s.g.s.x, s.g.s.y] = [86, 109]; // grass below Castle Britannia
      script(s.g, s.p, [Pad.Start, 'Appearance', 'Look: Remastered', Pad.B, Pad.B]);
      await ranOut(new U4Play(s.g).run());
      expect([s.g.options.tiles, s.at(5, 5).tile]).toEqual(['pc-ega', 0x1f]); // Ultima IV's own Avatar
      script(s.g, s.p, [Pad.Start, 'Appearance', 'Look: PC EGA', Pad.B, Pad.B]);
      await ranOut(new U4Play(s.g).run());
      expect([s.g.options.tiles, s.at(5, 5).tile]).toEqual(['pc-cga', 0x1f]); // the CGA's art at Ultima IV's own numbers
      script(s.g, s.p, [Pad.Start, 'Appearance', 'Look: PC CGA', Pad.B, Pad.B]);
      await ranOut(new U4Play(s.g).run());
      expect(s.g.options.tiles).toBe('modern-pc');
      expect(s.at(5, 5).tile).not.toBe(0x1f); // the art's
    } finally {
      useLooks(null);
    }
  });

  it('a look changed below ground in Retro: the view drawn again in the new look’s inks at once', async () => {
    useLooks(U4_LOOKS);
    try {
      const { g, p } = inDungeon(DECEIT);
      Object.assign(g.options, { tileSet: 'original', tiles: 'pc-ega', input: 'controller' });
      g.s.flying = 50; // lit
      const pens: number[] = [];
      p.draw.line = () => void pens.push(p.draw.pen);
      script(g, p, [Pad.Start, 'Appearance', 'Look: PC EGA', Pad.B, Pad.B]);
      let switched = -1;
      const next = p.next!;
      p.next = () => {
        if (switched < 0 && g.options.tiles === 'pc-cga') switched = pens.length;
        return next();
      };
      await ranOut(new U4Play(g).run());
      expect(g.options.tiles).toBe('pc-cga');
      expect(switched).toBeGreaterThan(0);
      // PC EGA's faces green and blue before; PC CGA's cyan and magenta (EGA 3 and 5, its skin's ink) after.
      expect(pens.slice(0, switched).some((c) => c === 1 || c === 2)).toBe(true);
      const after = new Set(pens.slice(switched));
      expect(after.has(3) || after.has(5)).toBe(true);
      expect(after.has(1) || after.has(2)).toBe(false);
    } finally {
      useLooks(null);
    }
  });

  it('draws the view again when a look’s art is made after it was chosen, but not under a menu or the Pause menu', async () => {
    const { g, p } = party(1);
    remasteredIn(g, p);
    let tiles = 0;
    p.draw.tile = () => void tiles++;
    const counts: number[] = [];
    p.next = () => {
      if (counts.length === 0) {
        const at = tiles;
        g.play.settingChanged?.();
        counts.push(tiles - at);
        g.pause(true);
        const held = tiles;
        g.play.settingChanged?.();
        counts.push(tiles - held);
        g.pause(false);
      }
      return undefined;
    };
    await ranOut(new U4Play(g).run());
    expect(counts[0]).toBeGreaterThan(0);
    expect(counts[1]).toBe(0);
    expect('relayout' in g.play).toBe(true);
  });
});

/** The screen's text, its rows joined (a menu's note at its foot among them). */
const screen = (p: FakePlatform): string =>
  p.rows
    .map((r) => r.join(''))
    .join(' ')
    .replace(/\s+/g, ' ');

describe('Party order on the Pause menu (Ultima V’s; 1985’s New Order)', () => {
  it('is offered with two companions or more, grey with fewer or in a fight, saying why', async () => {
    for (const [size, open] of [
      [1, false],
      [2, false],
      [3, true],
      [8, true],
    ] as const) {
      const { g, p } = party(size);
      let note = '';
      const seen = script(g, p, [Pad.Start, K.Down]);
      const next = p.next!;
      p.next = () => {
        if (g.menuShown?.at === 1) note = screen(p);
        return next();
      };
      await ranOut(new U4Play(g).run());
      expect(paused(seen)[0].enabled[1], `party of ${size}`).toBe(open);
      if (!open) expect(note).toContain('Needs two companions to swap: the Avatar always leads.');
    }
    const fighting = field([[8, 8]], 3);
    let note = '';
    const seen = script(fighting.g, fighting.p, [K.Down]);
    const next = fighting.p.next!;
    fighting.p.next = () => {
      if (fighting.g.menuShown?.at === 1) note = screen(fighting.p);
      return next();
    };
    await expect(pauseMenu(fighting.g, { redraw: () => {}, relayout: async () => {} })).rejects.toThrow(/ran out of keys/);
    expect(paused(seen)[0].enabled[1]).toBe(false);
    expect(note).toContain('Not in a fight.');
  });

  it('chosen, asks New Order’s two and spends the turn; below ground too', async () => {
    for (const make of [() => party(3), () => inDungeon(DECEIT, 3)]) {
      const { g, p } = make();
      const moves = g.s.moves;
      script(g, p, [Pad.Start, 'Party order', 'M1', 'M2']);
      await ranOut(new U4Play(g).run());
      expect(g.s.members.slice(0, 3).map((m) => m.name)).toEqual(['M0', 'M2', 'M1']);
      expect(g.s.moves).toBe(moves + 1);
    }
  });

  it('notes a saving line greyed in a fight', async () => {
    const { g, p } = field([[8, 8]]);
    let note = '';
    script(g, p, Array<number>(8).fill(K.Down));
    const next = p.next!;
    p.next = () => {
      if (g.menuShown?.at === 8) note = screen(p);
      return next();
    };
    await expect(pauseMenu(g, { redraw: () => {}, relayout: async () => {} })).rejects.toThrow(/ran out of keys/);
    expect(note).toContain('Not in a fight.');
  });
});

/** Every character printed, kept (the prompt is 0x10 in Ultima IV's own font). */
function printed(p: FakePlatform): () => string {
  let raw = '';
  const print = p.text.printChar.bind(p.text);
  p.text.printChar = (ch: number) => {
    // The borders' caps (the panel's, the moons') are no prompt: the prompt is the log's.
    if (ch !== 0x02 || p.text.current === 2) raw += String.fromCharCode(ch);
    print(ch);
  };
  return () => raw;
}
/** The prompt as Enhanced draws it: the border's cap (enhanced.ts printPrompt). */
const PROMPT = String.fromCharCode(0x02);
/** Two prompts with nothing between on one line of the log. */
const doubled = (raw: string): boolean => raw.split('\n').some((line) => line.split(PROMPT).length > 2);

describe('the Pause menu, held: nothing of the game moves, the prompt as it stood', () => {
  it('turns no clock: the wind, the moons, a balloon aloft where it was (I3)', async () => {
    const { g, p } = party(1);
    Object.assign(g.s, { transport: 0x18, flying: 1 });
    const play = new U4Play(g);
    const states: string[] = [];
    script(g, p, [Pad.Start, 'Resume']);
    const next = p.next!;
    p.next = () => {
      if (!g.menuShown) states.push(JSON.stringify([play.wind, play.moons, g.s.x, g.s.y]));
      return next();
    };
    await ranOut(play.run());
    expect(states).toHaveLength(2);
    expect(states[1]).toBe(states[0]);
  });

  it('holds the game while it is up', async () => {
    const { g, p } = party(1);
    const held: boolean[] = [];
    script(g, p, [Pad.Start, 'Resume']);
    const next = p.next!;
    p.next = () => (held.push(g.paused), next());
    await ranOut(new U4Play(g).run());
    expect(held).toEqual([false, true, false]);
  });

  it('leaves no doubled prompt, in Britannia or below ground (m1)', async () => {
    for (const make of [() => party(1), () => inDungeon(DECEIT, 1)]) {
      const { g, p } = make();
      const raw = printed(p);
      script(g, p, [Pad.Start, 'Resume', Pad.Start, 'Resume', Pad.A, Pad.B]);
      await ranOut(new U4Play(g).run());
      expect(doubled(raw()), JSON.stringify(raw())).toBe(false);
    }
  });

  it('leaves one prompt, in the new interface’s own, when the Interface is switched from the Pause menu (batch 3)', async () => {
    for (const make of [() => party(1), () => inDungeon(DECEIT, 1)]) {
      const { g, p } = make();
      remasteredIn(g, p);
      script(g, p, [Pad.Start, 'Appearance', 'Interface: Enhanced', 'Yes', Pad.B, Pad.B]);
      await ranOut(new U4Play(g).run());
      expect(g.options.tileSet).toBe('original');
      const rows = p.rows.map((r) => r.slice(24, 40).join('').trimEnd());
      const last = rows.findLastIndex((r) => r.includes('\x10') || r.includes('\x02'));
      expect(rows[last], JSON.stringify(rows)).toBe('\x10'); // Retro's arrow alone, the Enhanced cap gone
    }
  });

  /** The log's rows (columns 24-39, rows 11-23) holding a prompt, Retro's arrow or Enhanced's cap. */
  const prompts = (p: FakePlatform): string[] =>
    p.rows
      .slice(11, 24)
      .map((r) => r.slice(24, 40).join('').trimEnd())
      .filter((r) => r.includes('\x10') || r.includes('\x02'));

  it('leaves one prompt, Enhanced’s cap, when the Interface is switched from Retro to Enhanced', async () => {
    for (const make of [() => party(1), () => inDungeon(DECEIT, 1)]) {
      const { g, p } = make();
      Object.assign(g.options, { tileSet: 'original', tiles: 'pc-ega' });
      script(g, p, [Pad.Start, 'Appearance', 'Interface: Retro', Pad.B, Pad.B]);
      await ranOut(new U4Play(g).run());
      expect(g.options.tileSet).toBe('standard');
      expect(prompts(p)).toEqual(['\x02']); // the cap alone, Retro's arrow gone
    }
  });

  it('leaves one prompt when only the font is changed (the interface as it was)', async () => {
    for (const make of [() => party(1), () => inDungeon(DECEIT, 1)]) {
      const { g, p } = make();
      remasteredIn(g, p);
      const font = g.options.font;
      script(g, p, [Pad.Start, 'Appearance', `Font: ${'SixtyFour'}`, Pad.B, Pad.B]);
      await ranOut(new U4Play(g).run());
      expect(g.options.font).not.toBe(font);
      expect(prompts(p)).toEqual(['\x02']);
    }
  });

  it('leaves one prompt when the Interface is switched from the Pause menu over an open Commands menu', async () => {
    for (const make of [() => party(1), () => inDungeon(DECEIT, 1)]) {
      const { g, p } = make();
      remasteredIn(g, p);
      const seen = script(g, p, [Pad.A, Pad.Start, 'Appearance', 'Interface: Enhanced', 'Yes', Pad.B, Pad.B, Pad.B]);
      await ranOut(new U4Play(g).run());
      expect(paused(seen)).toHaveLength(2); // over the Commands menu, and back from Gameplay
      expect(seen.at(-1)?.title).toBe('Commands'); // the menu again after, then B out of it
      expect(g.options.tileSet).toBe('original');
      expect(prompts(p)).toEqual(['\x10']);
    }
  });

  it('prompts on a row of its own after Save game (m2), the menu closed (Space then passes)', async () => {
    const { g, p } = party(1);
    const raw = printed(p);
    script(g, p, [Pad.Start, 'Save game', K.Space]);
    await ranOut(new U4Play(g).run());
    // The log's rows: Save game named after the prompt, "(saved)" under it, then the prompt on the next and Pass
    // after it (the tester's report, plan 2026-11-22: never "(saved)" after a prompt).
    const rows = p.rows.map((r) => r.slice(24, 40).join('').trimEnd());
    const saved = rows.lastIndexOf('(saved)');
    expect(rows[saved - 1], JSON.stringify(rows)).toBe(`${PROMPT}Save game`);
    expect(rows[saved + 1], JSON.stringify(rows)).toBe(`${PROMPT}Pass`);
    expect(raw()).toContain('(saved)');
  });

  it('waits on a command below ground and on a member’s turn (Auto Pause’s lost focus)', async () => {
    const below = inDungeon(DECEIT, 1);
    let waiting = false;
    below.p.next = () => ((waiting ||= below.g.awaitingCommand), undefined);
    await ranOut(new U4Play(below.g).run());
    expect(waiting).toBe(true);
    const f = field([[8, 8]]);
    let fighting = false;
    f.p.next = () => ((fighting ||= f.g.awaitingCommand), undefined);
    await expect(fight(f.g, f.view)).rejects.toThrow(/ran out of keys/);
    expect(fighting).toBe(true);
  });

  it('saves and quits on Yes: the game kept, the page reloaded', async () => {
    const reload = vi.fn();
    vi.stubGlobal('location', { reload });
    try {
      const { g, p } = party(1);
      const writes = localSave.writes;
      script(g, p, [Pad.Start, 'Save and quit', 'Yes']);
      await ranOut(new U4Play(g).run());
      expect(localSave.writes - writes).toBe(2); // play's own start, and this one
      expect(reload).toHaveBeenCalledTimes(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('lays the screen out again for a new font', async () => {
    const { g, p } = party(1);
    const chromes = remasteredIn(g, p);
    script(g, p, [Pad.Start, 'Appearance', `Font: ${'SixtyFour'}`, Pad.B, Pad.B]);
    await ranOut(new U4Play(g).run());
    expect(g.options.font).not.toBe('sixtyfour');
    expect(chromes.filter((c) => c)).toHaveLength(2); // play's own layout, and the relayout
  });

  it('draws nothing under a menu when a look’s art is made', async () => {
    const { g, p } = party(1);
    remasteredIn(g, p);
    let tiles = 0;
    p.draw.tile = () => void tiles++;
    let drawn = -1;
    script(g, p, [Pad.A]);
    const next = p.next!;
    p.next = () => {
      if (g.menuShown && drawn < 0) {
        const at = tiles;
        g.play.settingChanged?.();
        drawn = tiles - at;
      }
      return next();
    };
    await ranOut(new U4Play(g).run());
    expect(drawn).toBe(0);
  });
});

describe('below ground, the small map over the log', () => {
  it('is lifted as the screen is laid out for Retro, the log whole again', async () => {
    const { g, p } = inDungeon(DECEIT, 1);
    remasteredIn(g, p);
    const over: boolean[] = [];
    script(g, p, [...TO_RETRO]);
    const next = p.next!;
    p.next = () => (over.push(g.mapOverLog), next());
    await ranOut(new U4Play(g).run());
    expect(over[0]).toBe(true); // the Enhanced screen's map over the log, at the first prompt
    expect(g.mapOverLog).toBe(false);
  });

  it('keeps the log under the map through a relayout that leaves it there (a font changed)', async () => {
    const { g, p } = inDungeon(DECEIT, 1);
    remasteredIn(g, p);
    script(g, p, [K.Space, K.Space, Pad.Start, 'Appearance', 'Font: SixtyFour', Pad.B, Pad.B]);
    await ranOut(new U4Play(g).run());
    expect(g.mapOverLog).toBe(true);
    liftDungeonMap(g); // the map taken off: the log under it as it was
    expect(logText(p)).toMatch(new RegExp(g.data.exe.dungeon.lines.pass));
  });
});
