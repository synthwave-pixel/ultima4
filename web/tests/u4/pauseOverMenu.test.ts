/**
 * Start or Select in a menu during play opens the Pause menu over it (Ultima V's PlayHooks.pause seam, ultima5
 * c9cfddd: game/input.ts menuKey asks g.play.pause, which U4Play fills): the menu the same after, the bar where it
 * was; saving, Party order and Cheats grey over a menu, the command part done. Every mode. By the pad alone, through
 * the page's own hooks (pageHarness.ts).
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { useSaves } from '../../src/game/saveCodec.ts';
import { fight } from '../../src/u4/game/combat.ts';
import type { U4Game } from '../../src/u4/game/game.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { ultima4Saves } from '../../src/u4/game/saves.ts';
import { enter } from '../../src/u4/game/town.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { plainName } from '../../src/u4/game/plainName.ts';
import type { FakePlatform } from '../helpers.ts';
import { field } from './fightHelpers.ts';
import { party } from './magicHelpers.ts';
import { PAD, pageHarness, type PageRun } from './pageHarness.ts';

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
afterEach(() => {
  useStore();
  vi.unstubAllGlobals();
});

/** A menu as it was shown when a key was read; null at a prompt. */
interface Seen {
  title: string;
  at: number;
  labels: string[];
  enabled: boolean[];
  screen: string;
}

/**
 * The game's keys pressed on the pad through the page: at each key it reads, `next` is told what was shown and gives
 * the button to press (one key pushed for it), or nothing to end the script. What was shown at each read, in turn.
 */
function drive(g: U4Game, p: FakePlatform, run: PageRun, next: (seen: Seen | null, i: number) => number | undefined): Seen[] {
  const seen: Seen[] = [];
  p.next = () => {
    const m = g.menuShown;
    const now = m && {
      title: m.title,
      at: m.at,
      labels: [...m.labels],
      enabled: [...m.enabled],
      screen: p.rows.map((r) => r.join('')).join('\n'),
    };
    seen.push(now as Seen);
    const button = next(now, seen.length - 1);
    if (button === undefined) return undefined;
    const codes = run.press(button);
    expect(codes.length, `button ${button}`).toBe(1);
    return codes[0];
  };
  return seen;
}

const MID = 'Not in the middle of a command';
const greyed = (s: Seen, label: string): boolean => s.enabled[s.labels.indexOf(label)] === false;

describe("Start in Britannia's command menu", () => {
  it('opens Pause over it, its saving, Party order and Cheats grey; B goes back to the menu as it was', async () => {
    const { g, p } = party();
    const run = await pageHarness(g);
    let save = -1;
    let paused: Seen | null = null;
    const seen = drive(g, p, run, (s, i) => {
      if (i === 0) return PAD.A; // the prompt: A's menu
      if (i === 1 || i === 2) return PAD.Down; // its bar down two
      if (i === 3) return PAD.Start;
      if (s?.title === 'Paused' && save < 0) {
        paused = s;
        save = s.labels.indexOf('Save game');
      }
      // Down to Save game, where its note says why it is grey; then B, back to the menu; B out of it; done.
      if (s?.title === 'Paused' && s.at < save) return PAD.Down;
      if (s?.title === 'Paused') return PAD.B;
      if (s?.title === 'Commands') return PAD.B;
      return undefined;
    });
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    const commands = seen[3];
    expect(commands.title).toBe('Commands');
    expect(commands.at).toBeGreaterThan(seen[1].at); // the bar moved
    expect(paused).not.toBeNull();
    for (const label of ['Save game', 'Save and quit', 'Party order', 'Cheats']) expect(greyed(paused!, label), label).toBe(true);
    expect(greyed(paused!, 'Resume')).toBe(false);
    expect(greyed(paused!, 'Gameplay')).toBe(false);
    const onSave = seen.find((s) => s?.title === 'Paused' && s.at === save)!;
    expect(onSave.screen.replace(/\s+/g, ' ')).toContain(MID);
    // B out of Pause: the same menu, its bar where it was, its lines the same.
    const back = seen[seen.findIndex((s) => s?.title === 'Paused') + save + 1];
    expect([back.title, back.at, back.labels]).toEqual(['Commands', commands.at, commands.labels]);
    // B out of the menu: the prompt, no turn spent on any of it.
    expect(seen.at(-1)).toBeNull();
  });

  it('offers Load a save in Manage Saves over it: a save is loaded anywhere (the owner’s, 2027-01-01)', async () => {
    const { g, p } = party();
    const run = await pageHarness(g);
    let manage = -1;
    let saves: Seen | null = null;
    drive(g, p, run, (s, i) => {
      if (i === 0) return PAD.A; // the prompt: A's menu
      if (i === 1) return PAD.Start;
      if (s?.title === 'Paused' && manage < 0) manage = s.labels.indexOf('Manage Saves');
      if (s?.title === 'Paused' && s.at < manage) return PAD.Down;
      if (s?.title === 'Paused' && s.at === manage && !saves) return PAD.A;
      if (s?.title === 'Manage Saves' && !saves) saves = s;
      if (s?.title === 'Manage Saves' || s?.title === 'Paused' || s?.title === 'Commands') return PAD.B;
      return undefined;
    });
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(saves).not.toBeNull();
    expect(greyed(saves!, 'Load a save')).toBe(false);
  });

  it('Select does the same, and a line chosen after does its command', async () => {
    const { g, p } = party();
    const run = await pageHarness(g);
    let back: Seen | null = null;
    const seen = drive(g, p, run, (s, i) => {
      if (i === 0) return PAD.A;
      if (i === 1) return PAD.Select;
      if (s?.title === 'Paused') return PAD.B;
      if (s?.title === 'Commands' && !back) {
        back = s;
        // Up from the top: the last line, the Journal (no Pass: B passes).
        return PAD.Up;
      }
      if (s?.title === 'Commands') return PAD.A;
      return undefined;
    });
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(seen.some((s) => s?.title === 'Paused')).toBe(true);
    expect(back!.at).toBe(seen[1].at);
    expect(seen.at(-2)?.labels[seen.at(-2)!.at]).toBe('Journal');
    expect(p.log).toContain('Journal');
  });

  it("at the prompt itself Start's Pause saves, where 1985 saves (Britannia)", async () => {
    const { g, p } = party();
    const run = await pageHarness(g);
    let paused: Seen | null = null;
    drive(g, p, run, (s, i) => {
      if (i === 0) return PAD.Start;
      if (s?.title === 'Paused' && !paused) {
        paused = s;
        return PAD.B;
      }
      return undefined;
    });
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(greyed(paused!, 'Save game')).toBe(false);
    expect(greyed(paused!, 'Cheats')).toBe(false);
  });
});

describe("Start in a talk's menu", () => {
  it('opens Pause over it; after, the view under the talk drawn whole again, then the boxes over it', async () => {
    const { g, p } = party();
    useLexicon(u4Lexicon(g.data));
    g.options.dialog = 'play'; // the townsman's words in the speech box, the menu low in the view
    [g.s.x, g.s.y] = g.data.exe.places[5]; // Britain
    enter(g, () => {});
    const n = g.monsters;
    for (let i = 0; i < 32; i++) n.movement[i] = 0;
    const julio = n.talk.indexOf(14);
    [g.s.x, g.s.y] = [n.x[julio] - 1, n.y[julio]];
    g.random = () => 0xfe; // he never turns away
    const run = await pageHarness(g);
    // Each drawing of the view: whether something lay over it (g.covers: the talk's menu, the speech box), whose
    // squares are left undrawn; and where the Pause menu closed.
    const drawn: (boolean | 'closed')[] = [];
    p.draw.viewDrawn = (v) => void drawn.push(v?.covered ?? false);
    let interest: Seen | null = null;
    const seen = drive(g, p, run, (s, i) => {
      if (i === 0 || i === 1) return PAD.A; // A's menu, its first line Talk (east)
      if (s?.title === 'Your Interest' && !interest) {
        interest = s;
        return PAD.Start;
      }
      if (s?.title === 'Paused') {
        drawn.push('closed');
        return PAD.B;
      }
      return undefined;
    });
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(interest).not.toBeNull();
    expect(seen.at(-1)?.title).toBe('Your Interest');
    expect(seen.at(-1)?.at).toBe(interest!.at);
    // The view drawn after the Pause menu, with nothing kept over it: the Pause menu's panel covered it all.
    const after = drawn.slice(drawn.lastIndexOf('closed') + 1);
    expect(after.length).toBeGreaterThan(0);
    expect(after[0]).toBe(false);
  });
});

describe("Start in a fight's menu", () => {
  it('opens Pause over it, saving grey as in any fight; B back to the menu', async () => {
    const { g, p, view } = field([[8, 8]]);
    new U4Play(g); // its hooks: the Pause menu over a menu (g.play.pause)
    g.inPlay = true;
    const run = await pageHarness(g);
    const seen = drive(g, p, run, (s, i) => {
      if (i === 0) return PAD.A; // the member's turn: the fight's menu
      if (i === 1) return PAD.Down;
      if (i === 2) return PAD.Start;
      if (s?.title === 'Paused') return PAD.B;
      return undefined;
    });
    await expect(fight(g, view)).rejects.toThrow(/ran out of keys/);
    const paused = seen.find((s) => s?.title === 'Paused')!;
    for (const label of ['Save game', 'Party order', 'Cheats']) expect(greyed(paused, label), label).toBe(true);
    expect(seen[3]?.title).toBe('Paused');
    expect([seen[4]?.title, seen[4]?.at, seen[4]?.labels]).toEqual(['Commands', seen[2]?.at, seen[2]?.labels]);
  });
});

describe('Start on the Stats pages (Ztats)', () => {
  it('opens Pause over the page, saving grey; B back to the page as it was, B again to the prompt', async () => {
    const { g, p } = party(2);
    const run = await pageHarness(g);
    const stats = plainName(g, 'Ztats');
    /** Where the reads stand: 'menu' till Stats is chosen, 'page' once a member's page is up. */
    let phase: 'menu' | 'member' | 'page' | 'paused' | 'back' | 'done' = 'menu';
    let paused: Seen | null = null;
    let pageScreen = '';
    let backScreen = '';
    drive(g, p, run, (s, i) => {
      if (i === 0) return PAD.A; // the prompt: A's menu
      if (phase === 'menu' && s?.title === 'Commands') {
        if (s.labels[s.at] !== stats) return PAD.Down;
        phase = 'member';
        return PAD.A;
      }
      if (phase === 'member' && s) {
        phase = 'page';
        return PAD.A; // the first member's page
      }
      if (phase === 'page' && !s) {
        pageScreen = p.rows
          .slice(0, 9)
          .map((r) => r.slice(0x18).join(''))
          .join('\n');
        phase = 'paused';
        return PAD.Start;
      }
      if (phase === 'paused') {
        paused = s;
        phase = 'back';
        return PAD.B;
      }
      if (phase === 'back') {
        backScreen = p.rows
          .slice(0, 9)
          .map((r) => r.slice(0x18).join(''))
          .join('\n');
        phase = 'done';
        return PAD.B;
      }
      return undefined;
    });
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(paused).not.toBeNull();
    expect(paused!.title).toBe('Paused');
    for (const label of ['Save game', 'Party order', 'Cheats']) expect(greyed(paused!, label), label).toBe(true);
    // B out of Pause: the page again, drawn as it was.
    expect(backScreen).toBe(pageScreen);
    expect(g.s.moves).toBe(0);
  });
});

describe("A's menu's experience on Ztats, after the Pause menu over it (Enhanced)", () => {
  it('is drawn again on the panel the Pause menu put back', async () => {
    const { g } = party(2);
    g.options.tileSet = 'standard';
    const { watchXp } = await import('../../src/u4/game/ztats.ts');
    const drawn: boolean[] = [];
    const end = watchXp(g, { panel: (weigh) => void drawn.push(weigh !== undefined) }, (at) => at === 3);
    g.choiceWatch!(3, 'Commands'); // the bar onto Ztats: the experience
    drawn.push(false); // the Pause menu closed: the panel put back as it plays
    g.choiceWatch!(3, 'Commands'); // the menu drawn again, its bar where it was
    end();
    expect(drawn.slice(0, 3)).toEqual([true, false, true]);
  });
});

describe('outside play', () => {
  it('a menu with no game in play backs out on Start, as before (the title)', async () => {
    const { g, p } = party();
    new U4Play(g);
    g.inPlay = false;
    const { choose } = await import('../../src/game/menu.ts');
    p.keys.push(Pad.Start);
    expect(await choose(g, 'Journey', [{ label: 'One' }, { label: 'Two' }])).toBe(-1);
  });
});
