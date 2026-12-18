import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { K } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { worldTile } from '../../src/u4/data/maps.ts';
import { notEvil } from '../../src/u4/game/blows.ts';
import type { U4Game } from '../../src/u4/game/game.ts';
import { SHIP_W } from '../../src/u4/game/move.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { memoryStore, party } from './magicHelpers.ts';
import { syncEighths } from '../../src/u4/game/karma/engine.ts';

/**
 * Walking into an evil creature in Britannia attacks it (Ultima V's outdoors.ts; the owner's, 2026-11-27, evil only):
 * the Attack the menu's line would make; and sailing into one the ship faces (the owner's, 2026-12-06, as Ultima V's
 * ship). A creature not evil - whose attack costs karma - is "Blocked!", named in Enhanced ("Blocked by a rat!"), and
 * in a town walking into anyone never attacks (fixing-1985.md).
 */

/** The log's words, its wrapping undone. */
const flat = (text: string): string => text.replace(/\s+/g, ' ');

beforeEach(memoryStore);
afterEach(() => useStore());

/** Britannia, the party on foot, `tile` east of it in slot 0; a Right, then whatever follows ends the run. */
async function intoCreature(tile: number, setUp: (g: U4Game) => void = () => {}) {
  const { g, p } = party();
  setUp(g);
  const s = g.s;
  const n = g.monsters;
  for (let i = 0; i < 8; i++) n.baseTile[i] = n.tile[i] = 0;
  [n.baseTile[0], n.tile[0], n.x[0], n.y[0], n.movement[0]] = [tile, tile, s.x + 1, s.y, 0];
  syncEighths(g); // the live numbers the rules' (the play loop's first turn would swap them)
  const karma = [...s.karma];
  let i = 0;
  p.next = () => {
    return i++ === 0 ? K.Right : undefined;
  };
  await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
  return { g, p, karma };
}

const ORC = 0x90 + 0x10; // 0xa0: an evil creature (not notEvil)

describe('walking into a creature in Britannia', () => {
  it('attacks an evil one', async () => {
    expect(notEvil(ORC)).toBe(false);
    const { p } = await intoCreature(ORC);
    expect(p.log).toMatch(/Attack:\s+East/); // the party's own attack, not the creature's on its turn
    expect(p.log).not.toMatch(/Blocked/);
  });

  it('is Blocked by one not evil, and costs no karma', async () => {
    const RAT = 0x90; // a creature not evil
    expect(notEvil(RAT)).toBe(true);
    const { p, g, karma } = await intoCreature(RAT);
    expect(flat(p.log)).toContain('Blocked by a rat!'); // named in Enhanced (the owner's, 2026-12-06)
    expect(p.log).not.toMatch(/Attack:\s+East/);
    expect([...g.s.karma]).toEqual(karma);
  });
});

/** Britannia's first water square with `east` beside it, east (a ship's way). */
function seaBeside(g: U4Game, east: (t: number) => boolean): [number, number] {
  for (let y = 0; y < 256; y++)
    for (let x = 0; x < 255; x++) if (worldTile(g.world, x, y) === 0x01 && east(worldTile(g.world, x + 1, y))) return [x, y];
  throw new Error('no such water');
}

/** At sea, the ship facing `facing` (0 west, 1 north, 2 east, 3 south). */
const aboard =
  (facing: number, east: (t: number) => boolean = (t) => t <= 0x01) =>
  (g: U4Game) => {
    [g.s.x, g.s.y] = seaBeside(g, east);
    g.s.transport = SHIP_W + facing;
  };

describe('sailing into something (the owner’s, 2026-12-06, as Ultima V’s ship)', () => {
  const PIRATES = 0x82; // a pirate ship, evil

  it('attacks an evil creature or a pirate ship the ship faces', async () => {
    expect(notEvil(PIRATES)).toBe(false);
    const { p } = await intoCreature(PIRATES, aboard(2));
    expect(p.log).toMatch(/Attack:\s+East/);
    expect(p.log).not.toMatch(/Blocked/);
  });

  it('turns to it first where the ship faces another way, as ever', async () => {
    const { g, p } = await intoCreature(PIRATES, aboard(1));
    expect(p.log).not.toMatch(/Attack:\s+East/);
    expect(g.s.transport).toBe(SHIP_W + 2);
  });

  it('is Blocked by a creature not evil, named', async () => {
    const SEAHORSE = 0x8a;
    expect(notEvil(SEAHORSE)).toBe(true);
    const { p } = await intoCreature(SEAHORSE, aboard(2));
    expect(flat(p.log)).toContain('Blocked by a seahorse!');
    expect(p.log).not.toMatch(/Attack:/);
  });

  it('is Blocked by shallows, and by land, in Enhanced; Retro says Blocked! alone', async () => {
    const shallows = await intoCreature(
      0,
      aboard(2, (t) => t === 0x02),
    );
    expect(flat(shallows.p.log)).toContain('Blocked by shallows!');
    const land = await intoCreature(
      0,
      aboard(2, (t) => t === 0x04),
    );
    expect(flat(land.p.log)).toContain('Blocked by land!');
    const retro = await intoCreature(0, (g) => ((g.options.tileSet = 'original'), aboard(2, (t) => t === 0x04)(g)));
    expect(retro.p.log).toMatch(/Blocked!/);
    expect(retro.p.log).not.toMatch(/Blocked by/);
  });
});
