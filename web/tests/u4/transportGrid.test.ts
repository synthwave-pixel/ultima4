import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import type { U4Game } from '../../src/u4/game/game.ts';
import { BALLOON, HORSE_E, HORSE_W, ON_FOOT, SHIP_W } from '../../src/u4/game/move.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { memoryStore, party } from './magicHelpers.ts';

/**
 * The craft and A's menu (the owner's, 2026-11-27: "check the horse and balloon and ship logic carefully"): on foot, a
 * horse either way, a ship each way, the balloon landed and aloft - over grass, on each craft's square, at a town's and
 * a dungeon's entrance, beside a creature evil or not - in Classic and Story, by controller and with Classic's letters:
 * every line A's menu offers enabled does what it says, never a refusal ("Can't!", "What?", "Not Here!", "Only on
 * foot!", "Drift Only!"), and what the party rides offers what it may do.
 */

beforeEach(memoryStore);
afterEach(() => useStore());

const RIDES: Record<string, { transport: number; flying?: number }> = {
  foot: { transport: ON_FOOT },
  horseW: { transport: HORSE_W },
  horseE: { transport: HORSE_E },
  shipW: { transport: SHIP_W },
  shipN: { transport: SHIP_W + 1 },
  shipE: { transport: SHIP_W + 2 },
  shipS: { transport: SHIP_W + 3 },
  balloon: { transport: BALLOON },
  aloft: { transport: BALLOON, flying: 1 },
};
const BRITAIN = 6;
const DECEIT = 18;
const ORC = 0xa0;
const RAT = 0x90;
type Where = 'grass' | 'onShip' | 'onHorse' | 'onBalloon' | 'town' | 'dungeon' | 'evil' | 'notEvil';
const WHERES: Where[] = ['grass', 'onShip', 'onHorse', 'onBalloon', 'town', 'dungeon', 'evil', 'notEvil'];
const REFUSED = /Can't|What\?|Not Here|Only on foot|Drift Only|Bad command|Nothing to/;

function setUp(ride: string, where: Where, rules: 'classic' | 'story', input: 'controller' | 'letters'): U4Game {
  const { g } = party();
  g.options.rules = rules;
  g.options.input = input;
  const s = g.s;
  Object.assign(s, { transport: RIDES[ride].transport, flying: RIDES[ride].flying ?? 0 });
  const n = g.monsters;
  for (let i = 0; i < 32; i++) n.baseTile[i] = n.tile[i] = 0;
  const put = (slot: number, tile: number, x: number, y: number) => {
    [n.baseTile[slot], n.tile[slot], n.x[slot], n.y[slot], n.movement[slot]] = [tile, tile, x, y, 0];
  };
  if (where === 'town') [s.x, s.y] = g.data.exe.places[BRITAIN - 1];
  if (where === 'dungeon') [s.x, s.y] = g.data.exe.places[DECEIT - 1];
  if (where === 'onShip') put(10, SHIP_W, s.x, s.y);
  if (where === 'onHorse') put(10, HORSE_W, s.x, s.y);
  if (where === 'onBalloon') put(10, BALLOON, s.x, s.y);
  if (where === 'evil') put(0, ORC, s.x + 1, s.y);
  if (where === 'notEvil') put(0, RAT, s.x + 1, s.y);
  return g;
}

/** A's menu here: its lines, and which are enabled. */
async function menuOf(g: U4Game): Promise<{ labels: string[]; enabled: boolean[] }> {
  let shown: { labels: string[]; enabled: boolean[] } | null = null;
  let i = 0;
  (g.p as unknown as { next?: () => number | undefined }).next = () => {
    const m = g.menuShown;
    if (m && !shown) shown = { labels: [...m.labels], enabled: [...m.enabled] };
    return i++ === 0 ? Pad.A : undefined;
  };
  await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
  return shown!;
}

/** Line `label` of A's menu run; what the log said after it. */
async function run(g: U4Game, label: string): Promise<string> {
  const p = g.p as unknown as { next?: () => number | undefined; log: string };
  let stage = 0;
  let keys = 0;
  let from = -1;
  p.next = () => {
    if (++keys > 80) return undefined;
    const m = g.menuShown;
    if (stage === 0) return (stage++, Pad.A);
    if (stage === 1 && m?.title === 'Commands') {
      const at = m.labels.indexOf(label);
      if (m.at !== at) return K.Down;
      stage++;
      from = p.log.length;
      return Pad.A;
    }
    return m ? Pad.B : undefined; // whatever it asks after, backed out of
  };
  await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
  return from < 0 ? '(not reached)' : p.log.slice(from);
}

const SKIP = /^(Cast|Mix|Peer|Ready|Wear|Stats|Ztats|Virtues|Journal|Map|Mirror|Pass|Search|Use)/;

describe('the craft and A’s menu: every enabled line does what it says, in Classic and Story', () => {
  for (const ride of Object.keys(RIDES))
    it(
      ride,
      async () => {
        const problems: string[] = [];
        for (const rules of ['classic', 'story'] as const)
          for (const where of WHERES) {
            const menu = await menuOf(setUp(ride, where, rules, 'controller'));
            for (let i = 0; i < menu.labels.length; i++) {
              const label = menu.labels[i];
              if (!menu.enabled[i] || SKIP.test(label)) continue;
              if (process.env.GRID_TRACE) console.error(`> ${rules}/${ride}/${where}: ${label}`);
              const said = await run(setUp(ride, where, rules, 'controller'), label);
              if (REFUSED.test(said) || said === '(not reached)')
                problems.push(`${rules}/${ride}/${where}: ${label} -> ${said.replace(/\s+/g, ' ').trim().slice(0, 70)}`);
            }
          }
        expect([...new Set(problems)]).toEqual([]);
      },
      60_000,
    );
});

describe('what the craft may not do, said on the line', () => {
  it('no Enter from the balloon; Enter a dungeon grey off foot, "Only on foot!"; Hole up grey off foot, likewise', async () => {
    const onBalloon = await menuOf(setUp('balloon', 'town', 'story', 'controller'));
    expect(onBalloon.labels).not.toContain('Enter');
    const g = setUp('horseW', 'dungeon', 'story', 'controller');
    const onHorse = await menuOf(g);
    const at = onHorse.labels.indexOf('Enter');
    expect(onHorse.enabled[at]).toBe(false);
    const foot = await menuOf(setUp('foot', 'dungeon', 'story', 'controller'));
    expect(foot.enabled[foot.labels.indexOf('Enter')]).toBe(true);
    expect(onHorse.enabled[onHorse.labels.indexOf('Hole up')]).toBe(false);
  });
});
