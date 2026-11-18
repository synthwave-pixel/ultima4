/**
 * Test helpers for Ultima IV's shops: a game in a place, the party across the counter from the merchant of a kind of
 * shop, and a play screen that does nothing.
 */

import type { U4Data } from '../../src/u4/game/data.ts';
import { SHOP_KINDS, type ShopKind } from '../../src/u4/data/shopText.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import type { Dir } from '../../src/u4/game/move.ts';
import { shopAt, type Mark, type ShopView } from '../../src/u4/game/shops.ts';
import { enter } from '../../src/u4/game/town.ts';
import { FakePlatform } from '../helpers.ts';

const STEP: [Dir, number, number][] = [
  ['N', 0, -1],
  ['E', 1, 0],
  ['S', 0, 1],
  ['W', -1, 0],
];

/** A game in place `loc` (1-16), the townsfolk standing still. */
export function inPlace(data: U4Data, loc: number): { g: U4Game; p: FakePlatform } {
  const p = new FakePlatform();
  const g = new U4Game(data, p);
  g.options.input = 'controller';
  [g.s.x, g.s.y] = data.exe.places[loc - 1];
  enter(g, () => {});
  const n = g.monsters;
  // Hawkwind follows the party about his room (0x80), up to his counter when it stands across it: put there.
  for (let i = 0; i < 32; i++) if (loc === 1 && n.baseTile[i] === 0x52 && n.x[i] === 9 && n.y[i] === 27) n.y[i] = 26;
  for (let i = 0; i < 32; i++) n.movement[i] = 0;
  return { g, p };
}

/** Every merchant's counter in the place: where the party stands, which way the merchant is, the shop found there. */
export function counters(g: U4Game): { x: number; y: number; dir: Dir; kind: number; floor: number }[] {
  const n = g.monsters;
  const map = g.town!.map;
  const out: { x: number; y: number; dir: Dir; kind: number; floor: number }[] = [];
  const inside = (x: number, y: number): boolean => x >= 0 && y >= 0 && x <= 31 && y <= 31;
  for (let i = 0; i < 32; i++) {
    if (n.baseTile[i] !== 0x52) continue;
    for (const [dir, dx, dy] of STEP) {
      const [cx, cy] = [n.x[i] - dx, n.y[i] - dy];
      const [x, y] = [cx - dx, cy - dy];
      if (!inside(x, y) || !inside(cx, cy)) continue;
      const counter = map[cy * 32 + cx];
      if (counter < 0x60 || counter > 0x7e) continue;
      out.push({ x, y, dir, kind: shopAt(g, cy), floor: map[y * 32 + x] });
    }
  }
  return out;
}

/** A game in place `loc`, the party at the counter of its shop of `kind`: the way to the merchant. */
export function atShop(data: U4Data, loc: number, kind: ShopKind): { g: U4Game; p: FakePlatform; dir: Dir } {
  const { g, p } = inPlace(data, loc);
  const c = counters(g).find((k) => k.kind === SHOP_KINDS.indexOf(kind) && FLOORS.includes(k.floor));
  if (!c) throw new Error(`no ${kind} in place ${loc}`);
  [g.s.x, g.s.y] = [c.x, c.y];
  return { g, p, dir: c.dir };
}

/** A play screen that draws nothing, keeping each weighing the panel was asked to show; a fight's words to the log. */
export function fakeView(g?: U4Game): ShopView & { weighed: (Mark | null)[][] } {
  const v = {
    weighed: [] as (Mark | null)[][],
    panel(weigh?: (member: number) => Mark | null): void {
      if (weigh) v.weighed.push(Array.from({ length: 8 }, (_, i) => weigh(i)));
    },
    combat: { draw: () => {}, say: (t: string) => void g?.print(`${t}\n`), idle: () => {}, panel: () => {} },
  };
  return v;
}

/** Everything printed, its line breaks and runs of spaces one space (the log wraps the merchant's words). */
export const said = (p: FakePlatform): string => p.log.replace(/\s+/g, ' ');

/** The floors a party stands on before a counter: brick, the tiled floor of Hawkwind's anteroom, the grass before Paws' grocer. */
export const FLOORS = [0x3e, 0x16, 0x04];
