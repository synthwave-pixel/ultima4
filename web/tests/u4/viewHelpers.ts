/**
 * The view as drawn, for Ultima IV's view tests: every square's last tile call (Draw.tile) and moongate (Draw.moongate)
 * kept by its square, on a FakePlatform; the game in Enhanced Remastered with the test art, or as a test sets it.
 */

import type { Dressing, Place, ViewDrawn } from '../../src/game/io.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { FakePlatform } from '../helpers.ts';
import { u4Files } from './helpers.ts';
import { testArt } from './remasteredHelpers.ts';

export const data = loadU4Data(u4Files());

export interface Drawn {
  tile: number;
  ground?: number | undefined;
  place?: Place | undefined;
  tint?: number | undefined;
  floor?: number | undefined;
  /** The figure's dressing (Draw.dressAs) while it was drawn. */
  dress: Dressing | null;
  /** A moongate rising: its rows and floor. */
  gate?: { rows: number; floor: string };
}

export interface Seen {
  g: U4Game;
  p: FakePlatform;
  /** The square (x, y)'s last drawing. */
  at(x: number, y: number): Drawn;
  /** Each viewDrawn given, in order. */
  views: (ViewDrawn | null)[];
}

/** A game on a FakePlatform recording the view; `remastered`, Enhanced Remastered with the test art (else as set). */
export function seen(remastered = true): Seen {
  const p = new FakePlatform();
  const squares = new Map<string, Drawn>();
  const views: (ViewDrawn | null)[] = [];
  let dress: Dressing | null = null;
  p.draw.tile = (tile, x, y, ground, place, tint, floor) => void squares.set(`${x},${y}`, { tile, ground, place, tint, floor, dress });
  p.draw.moongate = (rows, floor, x, y) => void squares.set(`${x},${y}`, { tile: -1, dress, gate: { rows, floor } });
  p.draw.dressAs = (d) => void (dress = d);
  p.draw.viewDrawn = (v) => void views.push(v);
  const g = new U4Game(data, p);
  g.options.input = 'controller';
  // One member, awake (PARTY.NEW's party is none: play would wait for no key).
  g.s.size = 1;
  Object.assign(g.s.members[0], { status: 'G', hp: 100, maxHp: 100, cls: 2 });
  if (remastered) {
    Object.assign(g.options, { tileSet: 'standard', tiles: 'modern-pc' });
    g.remastered = testArt();
  }
  return {
    g,
    p,
    at: (x, y) => {
      const d = squares.get(`${x},${y}`);
      if (!d) throw new Error(`square ${x},${y} not drawn`);
      return d;
    },
    views,
  };
}

/** The view drawn once (U4Play's first tick), the game then waiting for a key it is not given. */
export async function drawOnce(s: Seen): Promise<void> {
  await new U4Play(s.g).run().catch((e: unknown) => {
    if (!(e instanceof Error) || !/ran out of keys/.test(e.message)) throw e;
  });
}
