import { afterEach, beforeEach, describe, expect, it } from 'vitest';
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
import { testArt } from './remasteredHelpers.ts';
import { worldTile } from '../../src/u4/data/maps.ts';
import { useLooks } from '../../src/game/settings.ts';
import { U4_LOOKS } from '../../src/u4/game/enhanced.ts';

/**
 * Ultima IV's Pause menu (pause.ts; Ultima V's menu.ts pauseMenu, its lines where Ultima IV has them): opened at a
 * prompt by Start, Select, Escape or a lost focus, by pad alone.
 */

beforeEach(memoryStore);
afterEach(() => useStore());

const LINES = ['Resume', 'Auto combat: Off', 'Party order', 'Audio', 'Gameplay', 'Appearance', 'Settings', 'Save game', 'Save and quit'];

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

  it('turns Auto combat round Off, Allies, All, kept', async () => {
    const { g, p } = party(1);
    script(g, p, [Pad.Start, 'Auto combat: Off', 'Auto combat: Allies', Pad.B]);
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

  it('greys both saving lines in a town, saying why', async () => {
    const { g, p } = party(1);
    [g.s.x, g.s.y] = g.data.exe.places[5];
    enter(g, () => {});
    const seen = script(g, p, [Pad.Start, Pad.B]);
    await ranOut(new U4Play(g).run());
    const m = paused(seen)[0];
    expect([m.enabled[7], m.enabled[8]]).toEqual([false, false]);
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
    expect(m.enabled[7]).toBe(true);
    expect(g.s.moves).toBe(moves);
  });

  it('greys saving in a fight: Not in a fight.', async () => {
    const { g, p } = field([[8, 8]]);
    let note = '';
    const seen = script(g, p, [K.Down, K.Down, K.Down, K.Down, K.Down, K.Down, K.Down]);
    const next = p.next!;
    p.next = () => {
      const k = next();
      if (g.menuShown?.at === 7) note = g.menuShown.labels[7];
      return k;
    };
    await expect(pauseMenu(g, { redraw: () => {}, relayout: async () => {} })).rejects.toThrow(/ran out of keys/);
    const m = paused(seen)[0];
    expect([m.enabled[7], m.enabled[8]]).toEqual([false, false]);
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

/** Thirteen passes: the log filled, as a game played has it (its last line the last pass). */
const FILL = Array<number>(13).fill(K.Space);
/** Pause, Gameplay, Interface: to Retro (Remastered asks first: Yes), out of both. */
const TO_RETRO = [...FILL, Pad.Start, 'Gameplay', 'Interface: Enhanced', 'Yes', Pad.B, Pad.B];

/** Laid out as 1985's: the chrome off, the log's window from row 12, the panel's "1-", the log's last lines kept. */
function retro(g: U4Game, p: FakePlatform, chromes: boolean[], kept: RegExp): void {
  expect(chromes.at(-1)).toBe(false);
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
    script(g, p, [Pad.Start, 'Gameplay', 'Interface: Retro', Pad.B, Pad.B]);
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
    expect(chromes.at(-1)).toBe(false);
    expect(g.text.windows[2].top).toBe(0x0c);
    expect(p.rows[1].slice(24, 26).join('')).toBe('1-');
    expect(logText(p)).toMatch(/M0 with/);
    expect(p.log.match(/M0 with/g)?.length).toBe(2); // the same member's turn after
  });

  it('a look changed: the view drawn in PC EGA’s own tiles, and Remastered’s again', async () => {
    useLooks(U4_LOOKS);
    try {
      const s = seen();
      Object.assign(s.g.s, { location: 0, transport: 0x1f });
      [s.g.s.x, s.g.s.y] = [86, 109]; // grass below Castle Britannia
      script(s.g, s.p, [Pad.Start, 'Appearance', 'Look: Remastered', Pad.B, Pad.B]);
      await ranOut(new U4Play(s.g).run());
      expect([s.g.options.tiles, s.at(5, 5).tile]).toEqual(['pc-ega', 0x1f]); // Ultima IV's own Avatar
      script(s.g, s.p, [Pad.Start, 'Appearance', 'Look: PC EGA', Pad.B, Pad.B]);
      await ranOut(new U4Play(s.g).run());
      expect(s.g.options.tiles).toBe('modern-pc');
      expect(s.at(5, 5).tile).not.toBe(0x1f); // the art's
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
      const seen = script(g, p, [Pad.Start, K.Down, K.Down]);
      const next = p.next!;
      p.next = () => {
        if (g.menuShown?.at === 2) note = screen(p);
        return next();
      };
      await ranOut(new U4Play(g).run());
      expect(paused(seen)[0].enabled[2], `party of ${size}`).toBe(open);
      if (!open) expect(note).toContain('Needs two companions to swap: the Avatar always leads.');
    }
    const fighting = field([[8, 8]], 3);
    let note = '';
    const seen = script(fighting.g, fighting.p, [K.Down, K.Down]);
    const next = fighting.p.next!;
    fighting.p.next = () => {
      if (fighting.g.menuShown?.at === 2) note = screen(fighting.p);
      return next();
    };
    await expect(pauseMenu(fighting.g, { redraw: () => {}, relayout: async () => {} })).rejects.toThrow(/ran out of keys/);
    expect(paused(seen)[0].enabled[2]).toBe(false);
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
    script(g, p, Array<number>(7).fill(K.Down));
    const next = p.next!;
    p.next = () => {
      if (g.menuShown?.at === 7) note = screen(p);
      return next();
    };
    await expect(pauseMenu(g, { redraw: () => {}, relayout: async () => {} })).rejects.toThrow(/ran out of keys/);
    expect(note).toContain('Not in a fight.');
  });
});
