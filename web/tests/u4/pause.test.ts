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
import { DECEIT, inDungeon } from './dungeonHelpers.ts';
import { field } from './fightHelpers.ts';
import { memoryStore, party } from './magicHelpers.ts';

/**
 * Ultima IV's Pause menu (pause.ts; Ultima V's menu.ts pauseMenu, its lines where Ultima IV has them): opened at a
 * prompt by Start, Select, Escape or a lost focus, by pad alone.
 */

beforeEach(memoryStore);
afterEach(() => useStore());

const LINES = ['Resume', 'Auto combat: Off', 'Audio', 'Gameplay', 'Appearance', 'Settings', 'Save game', 'Save and quit'];

interface Shown {
  title: string;
  labels: string[];
  enabled: boolean[];
  at: number;
}

/**
 * Keys for the platform: each a key as it is, or a line of the menu up chosen by its label (the bar moved there from
 * where it stands, counting only the lines it lands on). Each menu seen is kept as first shown.
 */
function script(g: U4Game, p: FakePlatform, keys: (string | number)[]): Shown[] {
  const seen: Shown[] = [];
  const queue: number[] = [];
  let i = 0;
  p.next = () => {
    const m = g.menuShown;
    if (m && (seen.at(-1)?.title !== m.title || seen.at(-1)?.labels.join() !== m.labels.join()))
      seen.push({ title: m.title, labels: [...m.labels], enabled: [...m.enabled], at: m.at });
    if (queue.length) return queue.shift();
    const k = keys[i++];
    if (typeof k !== 'string') return k;
    if (!m) throw new Error(`no menu for ${k}`);
    const to = m.labels.indexOf(k);
    if (to < 0) throw new Error(`no line ${k} in ${JSON.stringify(m.labels)}`);
    const landing = m.labels.map((_, j) => j).filter((j) => m.enabled[j] !== false);
    const downs = landing.indexOf(to) - landing.indexOf(m.at);
    if (downs < 0) throw new Error(`${k} above the bar`);
    queue.push(...Array<number>(downs).fill(K.Down), Pad.A);
    return queue.shift();
  };
  return seen;
}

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
    expect([m.enabled[6], m.enabled[7]]).toEqual([false, false]);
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
    expect(m.enabled[6]).toBe(true);
    expect(g.s.moves).toBe(moves);
  });

  it('greys saving in a fight: Not in a fight.', async () => {
    const { g, p } = field([[8, 8]]);
    let note = '';
    const seen = script(g, p, [K.Down, K.Down, K.Down, K.Down, K.Down, K.Down]);
    const next = p.next!;
    p.next = () => {
      const k = next();
      if (g.menuShown?.at === 6) note = g.menuShown.labels[6];
      return k;
    };
    await expect(pauseMenu(g, { redraw: () => {}, relayout: async () => {} })).rejects.toThrow(/ran out of keys/);
    const m = paused(seen)[0];
    expect([m.enabled[6], m.enabled[7]]).toEqual([false, false]);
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
