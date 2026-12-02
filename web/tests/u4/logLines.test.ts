/**
 * The log's command lines (the exploratory tester's report, plan 2026-11-22): every command a player chooses on A's
 * menu names itself after the prompt, as its key does, so the prompt's arrow stands before a command, never before an
 * answer ("Opened!", "Health", "Yes") or a save's note ("(saved)"); one prompt at a time, across Britannia and a
 * dungeon; a fighter's line once, though a menu is backed out of. By keys and the pad's buttons, through U4Play.
 */

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { setDevMode } from '../../src/devMode.ts';
import { K, Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { fight, slayFoes, startFight, type CombatView } from '../../src/u4/game/combat.ts';
import type { U4Game } from '../../src/u4/game/game.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { enter } from '../../src/u4/game/town.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import type { FakePlatform } from '../helpers.ts';
import { inDungeon } from './dungeonHelpers.ts';
import { field } from './fightHelpers.ts';
import { data, memoryStore, party } from './magicHelpers.ts';

beforeEach(() => {
  memoryStore();
  useLexicon(u4Lexicon(data));
});
afterEach(() => {
  useStore();
  setDevMode(false);
});

/** The prompt as Enhanced draws it: the border's cap (enhanced.ts printPrompt), 1985's arrow (0x10) in Retro. */
const PROMPT = '\x02';
/** The log's rows (0x0b-0x17, columns 0x18-0x27) with anything on, as the screen shows them. */
const log = (p: FakePlatform): string[] =>
  p.rows
    .slice(0x0b, 0x18)
    .map((r) => r.slice(0x18, 0x28).join('').trimEnd())
    .filter((r) => r !== '');

/**
 * Keys by what is shown: at each key read, `next` is given the menu shown (null at a prompt or page) and gives the key,
 * or nothing to end. A menu's line is chosen by `pick`: Down till the bar is on the line `label` begins, then A.
 */
function script(g: U4Game, p: FakePlatform, steps: (string | number)[]): void {
  let i = 0;
  p.next = () => {
    const step = steps[i];
    if (step === undefined) return undefined;
    if (typeof step === 'number') {
      i++;
      return step;
    }
    const m = g.menuShown;
    if (!m) return Pad.A; // the prompt: A's menu
    if (m.labels[m.at].startsWith(step)) {
      i++;
      return Pad.A;
    }
    return K.Down;
  };
}

const play = async (g: U4Game): Promise<void> => expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);

/** Britain, the party beside someone with a conversation, its first townsman west of them; they never turn away. */
function inBritain(): ReturnType<typeof party> {
  const it = party();
  g4(it.g);
  return it;
}
function g4(g: U4Game): void {
  [g.s.x, g.s.y] = g.data.exe.places[5]; // Britain
  enter(g, () => {});
  const n = g.monsters;
  for (let i = 0; i < 32; i++) n.movement[i] = 0;
  g.random = () => 0xfe;
}

describe('the log grows up from its foot (Ultima V’s journeyOnward)', () => {
  it('starts on its last row, in either interface', async () => {
    for (const tileSet of ['standard', 'original'] as const) {
      const { g, p } = inBritain();
      g.options.tileSet = tileSet;
      p.keys.push(Pad.A); // the first prompt, then A's menu
      await play(g);
      const w = g.text.windows[2];
      expect(w.y, tileSet).toBe(w.bottom - w.top);
    }
  });
});

describe("A's menu's commands name themselves", () => {
  it('Talk: "Talk-" and the way on one line (Ultima V’s Talk-North), then the topics asked on lines of their own', async () => {
    const { g, p } = inBritain();
    const n = g.monsters;
    const julio = n.talk.indexOf(14);
    [g.s.x, g.s.y] = [n.x[julio] - 1, n.y[julio]];
    script(g, p, ['Talk (east)', 'Name', Pad.B]);
    await play(g);
    const rows = log(p);
    expect(rows).toContain(`${PROMPT}Talk-East`);
    expect(rows).toContain('Name');
    expect(rows.filter((r) => r.startsWith(PROMPT) && r !== PROMPT && !r.startsWith(`${PROMPT}Talk`))).toEqual([]);
  });

  it('Open: "Open:" and the way, then "Opened!" on its own line', async () => {
    const { g, p } = inBritain();
    const t = g.town!;
    // A door with open ground beside it, west of the door, nobody about.
    let at = -1;
    for (let i = 0; i < 32 * 32 && at < 0; i++) if (t.map[i] === 0x3b && i % 32 > 0 && [0x3e, 0x3f, 0x04].includes(t.map[i - 1])) at = i;
    expect(at).toBeGreaterThan(0);
    [g.s.x, g.s.y] = [(at % 32) - 1, Math.floor(at / 32)];
    for (let i = 0; i < 32; i++) g.monsters.baseTile[i] = 0;
    script(g, p, ['Open (east)']);
    await play(g);
    const rows = log(p);
    expect(rows).toContain(`${PROMPT}Open: East`);
    expect(rows).toContain('Opened!');
  });

  it('Enter: where, then "(saved)" - never "(saved)" after the prompt', async () => {
    const { g, p } = party();
    [g.s.x, g.s.y] = g.data.exe.places[5];
    script(g, p, ['Enter']);
    await play(g);
    const rows = log(p);
    const entered = rows.findIndex((r) => r.startsWith(`${PROMPT}Enter`));
    expect(entered).toBeGreaterThanOrEqual(0);
    expect(rows.indexOf('(saved)', entered)).toBeGreaterThan(entered);
    expect(rows.some((r) => r.startsWith(`${PROMPT}(saved)`))).toBe(false);
  });

  it('the Pause menu\'s Save game: named, then "(saved)", then the prompt', async () => {
    const { g, p } = party();
    script(g, p, [Pad.Start, 'Save game']);
    await play(g);
    const rows = log(p);
    expect(rows.slice(-3)).toEqual([`${PROMPT}Save game`, '(saved)', PROMPT]);
  });

  it("below, the Journal and the Map name themselves as Britannia's do: no bare prompt left", async () => {
    const { g, p } = inDungeon();
    g.s.flying = 200;
    g.hooks.showMap = async () => {};
    script(g, p, ['Journal', Pad.B, 'Map', Pad.B]);
    await play(g);
    const rows = log(p);
    expect(rows).toContain(`${PROMPT}Journal`);
    expect(rows).toContain(`${PROMPT}Map`);
    expect(rows.slice(0, -1)).not.toContain(PROMPT);
  });
});

describe('one prompt at a time', () => {
  // Retro's prompt: 1985's arrow.
  const PROMPT = '\x10';
  // In Retro, where the log is whole below as above (Enhanced's small map covers its top rows there: logInSight).
  it('a cheat that goes from Britannia into a dungeon leaves one prompt, not two (Retro)', async () => {
    setDevMode(true);
    const { g, p } = party();
    g.options.tileSet = 'original';
    script(g, p, [Pad.Start, 'Cheats', 'Go to', 'Deceit', Pad.B, Pad.B, Pad.B]);
    await play(g);
    expect(g.inDungeon).toBe(true);
    const rows = log(p);
    expect(rows.filter((r) => r.split(PROMPT).length > 2)).toEqual([]);
    expect(rows.filter((r) => r === PROMPT)).toEqual([PROMPT]); // the one, the last
    expect(rows.at(-1)).toBe(PROMPT);
  });

  it('and one out of a dungeon into Britannia leaves its prompt standing, not none nor two (Retro)', async () => {
    setDevMode(true);
    const { g, p } = inDungeon();
    g.options.tileSet = 'original';
    g.s.flying = 200;
    script(g, p, [Pad.Start, 'Cheats', 'Exit dungeon', Pad.B, Pad.B, Pad.B]);
    await play(g);
    expect(g.inDungeon).toBe(false);
    const rows = log(p);
    expect(rows.some((r) => r.startsWith(`${PROMPT}(saved)`))).toBe(false); // the save's note not after the prompt
    expect(rows.filter((r) => r.split(PROMPT).length > 2)).toEqual([]);
    expect(rows.filter((r) => r === PROMPT)).toEqual([PROMPT]);
    expect(rows.at(-1)).toBe(PROMPT);
  });
});

/**
 * Batch 3, item 7: the log's blank lines beside Ultima V's. Ultima V says "*** CONFLICT ***" on a line of its own,
 * none blank about it; Enhanced trims 1985's blank lines about "*** Combat ***" so. A place's name keeps its blank line
 * and "(saved)" its line: Ultima V prints both too (outdoors.ts enterSettlement's "\n\n", storage.ts autosave).
 */
describe('a fight begun: "*** Combat ***"', () => {
  for (const [look, want] of [
    ['standard', ['Attack-North', '*** Combat ***', 'Mariah with']],
    ['original', ['Attack-North', '', '*** Combat ***', '', 'Mariah with']],
  ] as const)
    it(`${look === 'standard' ? 'Enhanced: no blank line about it, as Ultima V' : 'Retro: 1985’s blank lines'}`, async () => {
      const f = field([]);
      const g = f.g;
      g.options.tileSet = look;
      g.text.setWindow(2, 0x18, 0xc, 0x26, 0x17); // the log as play.ts lays it (LOG_RIGHT)
      g.text.select(2);
      g.text.moveTo(0, 0);
      const view: CombatView = {
        ...f.view,
        say: (t) => {
          g.text.select(2);
          g.print(`${t}\n`);
        },
      };
      view.say('Attack-North');
      f.p.keys.push(Pad.B);
      expect(await startFight(g, view, 0xc0, null, async (gg) => void slayFoes(gg))).toBe('won');
      const rows = f.p.rows.slice(0x0c, 0x18).map((r) => r.slice(0x18, 0x27).join('').trimEnd());
      const from = rows.indexOf('Attack-North');
      expect(rows.slice(from, from + want.length)).toEqual(want); // the first fighter's line next
    });
});

describe("a fighter's line", () => {
  it('is said once though the menu is backed out of, then the turn played', async () => {
    const f = field([[9, 9]]);
    const g = f.g;
    const view: CombatView = {
      ...f.view,
      say: (t) => {
        g.text.select(2);
        g.print(`${t}\n`);
      },
    };
    g.text.setWindow(2, 0x18, 0xc, 0x26, 0x17); // the log as play.ts lays it (LOG_RIGHT)
    g.text.select(2);
    f.p.keys.push(Pad.A, Pad.B, Pad.A, Pad.B, Pad.B);
    await expect(fight(g, view)).rejects.toThrow(/ran out of keys/);
    const rows = log(f.p);
    const pass = rows.indexOf('Pass');
    expect(pass).toBeGreaterThan(0);
    // The member's line ("<name> with" over the weapon, wrapped), once before the Pass.
    expect(rows.slice(0, pass).filter((r) => /\bwith$/.test(r))).toHaveLength(1);
  });
});
