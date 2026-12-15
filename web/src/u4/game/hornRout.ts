/**
 * hornRout.ts
 *
 * The Silver Horn blown where its daemons are (the owner's, 2026-12-14): in the valley that leads down to the Shrine of
 * Humility, under Story and Modern, every daemon there is driven off - those on the map, and those on a fight's field,
 * the fight over - and nothing comes of it: no fight played, no experience, no karma, nothing left behind. Anywhere
 * else the horn drives off nothing, so it is never a way to be rid of daemons at large. Classic keeps 1985's horn: it
 * only keeps more from coming while it sounds (move.ts C_2C8A).
 */

import type { U4Game } from './game.ts';

/** A daemon (its base tile, on the map and on the field). */
export const DAEMON = 0xf0;

/**
 * The valley about the Shrine of Humility, ringed by mountains, and the channel's end a ship comes in by: the squares
 * the horn drives daemons off, and where the party must stand to do it. (The daemons come out on its way south, x
 * 0xe5-0xe9, y 0xd4-0xd8: move.ts C_2C8A.)
 */
const VALLEY = { x0: 0xe0, x1: 0xf0, y0: 0xce, y1: 0xd9 } as const;

/** Whether Britannia's square (x, y) is in the valley. */
export const inValley = (x: number, y: number): boolean => x >= VALLEY.x0 && x <= VALLEY.x1 && y >= VALLEY.y0 && y <= VALLEY.y1;

/**
 * The horn blown: in the valley, under Story and Modern, every daemon there gone - off the map, and off the field of a
 * fight with them (its end marked routed: combat.ts endFight gives nothing for it). Whether any were.
 */
export function routDaemons(g: U4Game): boolean {
  const s = g.s;
  if (g.options.rules === 'classic' || s.location !== 0 || g.inDungeon || g.town || !inValley(s.x, s.y)) return false;
  let any = false;
  const n = g.monsters;
  for (let i = 0; i < n.baseTile.length; i++)
    if (n.baseTile[i] === DAEMON && inValley(n.x[i], n.y[i])) {
      n.baseTile[i] = n.tile[i] = n.movement[i] = 0;
      any = true;
    }
  const b = g.battle;
  if (b && !b.room)
    b.foes.forEach((f, i) => {
      if (f?.base !== DAEMON) return;
      b.foes[i] = null;
      b.routed = true;
      any = true;
    });
  return any;
}
