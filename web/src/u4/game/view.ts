/**
 * view.ts
 *
 * The 11x11 view of Britannia around the party (U4_ANIM.C): the map's squares (C_3B35), the creatures and things on
 * them and the moongate (C_3960, C_39BA), and what the party can see of them (C_38BB, C_376F): rays from the party's
 * square, stopped by mountains, forest, walls and the like, everything they do not reach shown as 0x7E (black).
 *
 * The world is 256 squares each way and wraps (worldTile): a party at its edge sees the far side.
 */

import { worldTile, type Npcs } from '../data/maps.ts';

/** A square the party cannot see. */
export const UNSEEN = 0x7e;
/** What stops a ray: mountains, forest... (C_376F), and the unseen. */
const OPAQUE = new Set([0x06, 0x08, 0x49, UNSEEN, 0x7f]);

export const SIZE = 11;
const MID = 5;

/** C_3B35: Britannia's squares around (cx, cy), row by row. */
export function worldWindow(world: Uint8Array, cx: number, cy: number): Uint8Array {
  const out = new Uint8Array(SIZE * SIZE);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) out[y * SIZE + x] = worldTile(world, cx + x - MID, cy + y - MID);
  return out;
}

/** C_3B83: a place's squares around (cx, cy), grass beyond its 32x32. */
export function townWindow(map: Uint8Array, cx: number, cy: number): Uint8Array {
  const out = new Uint8Array(SIZE * SIZE);
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      const [mx, my] = [cx + x - MID, cy + y - MID];
      out[y * SIZE + x] = mx < 0 || my < 0 || mx > 31 || my > 31 ? 0x04 : map[my * 32 + mx];
    }
  return out;
}

/** C_3960, C_39BA: the creatures and things shown (their frame, `tile`; the chests under the rest) and the moongate, laid on the squares. */
export function layThings(map: Uint8Array, npcs: Npcs, cx: number, cy: number, gate: { x: number; y: number; tile: number } | null): void {
  for (let i = npcs.tile.length - 1; i >= 0; i--) {
    const x = (npcs.x[i] - cx + MID) & 0xff;
    const y = (npcs.y[i] - cy + MID) & 0xff;
    if (npcs.tile[i] && x < SIZE && y < SIZE) map[y * SIZE + x] = npcs.tile[i];
  }
  if (gate?.tile) {
    const x = (gate.x - cx + MID) & 0xff;
    const y = (gate.y - cy + MID) & 0xff;
    if (x < SIZE && y < SIZE) map[y * SIZE + x] = gate.tile;
  }
}

/** The squares beside the party's, before the party is drawn on its own (C_39BA's tile_cur, tile_north...). */
export interface Around {
  here: number;
  north: number;
  south: number;
  east: number;
  west: number;
}

export function around(map: Uint8Array): Around {
  return {
    here: map[MID * SIZE + MID],
    north: map[(MID - 1) * SIZE + MID],
    south: map[(MID + 1) * SIZE + MID],
    east: map[MID * SIZE + MID + 1],
    west: map[MID * SIZE + MID - 1],
  };
}

/** C_376F: one ray, from (x, y) on in (dx, dy), fanning out to the sides. */
function ray(seen: Uint8Array, map: Uint8Array, dx: number, dy: number, x: number, y: number): void {
  if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return;
  const i = y * SIZE + x;
  if (seen[i] !== UNSEEN) return;
  const t = map[i];
  seen[i] = t;
  if (OPAQUE.has(t)) return;
  x += dx;
  y += dy;
  ray(seen, map, dx, dy, x, y);
  if (dx & dy) {
    ray(seen, map, dx, dy, x, y - dy);
    ray(seen, map, dx, dy, x - dx, y);
  } else {
    const nx = dx === 0 ? 1 : 0;
    const ny = dy === 0 ? 1 : 0;
    ray(seen, map, nx * dy + dx, dy - ny * dx, dy + x, y - dx);
    ray(seen, map, dx - nx * dy, ny * dx + dy, x - dy, dx + y);
  }
}

/** C_38BB: what the party sees of `map` (its own square as it is), the rest UNSEEN. */
export function raycast(map: Uint8Array): Uint8Array {
  const seen = new Uint8Array(SIZE * SIZE).fill(UNSEEN);
  seen[MID * SIZE + MID] = map[MID * SIZE + MID];
  ray(seen, map, 0, -1, 5, 4);
  ray(seen, map, 0, 1, 5, 6);
  ray(seen, map, -1, 0, 4, 5);
  ray(seen, map, 1, 0, 6, 5);
  ray(seen, map, 1, 1, 6, 6);
  ray(seen, map, 1, -1, 6, 4);
  ray(seen, map, -1, 1, 4, 6);
  ray(seen, map, -1, -1, 4, 4);
  return seen;
}

/** Whether creature tile `t` flips between two frames (the walkers), rather than turning through four (0x90 on). */
const twoFrames = (t: number): boolean => (t >= 0x84 && t <= 0x8e) || (t >= 0x20 && t <= 0x2e) || (t >= 0x50 && t <= 0x5e);

/** C_3605's creature frames: walkers flip between two frames, the larger creatures turn through four. */
export function animateCreatures(npcs: Npcs, rand: (mask: number) => number): void {
  for (let i = 0; i < 32; i++) {
    const t = npcs.baseTile[i];
    if (twoFrames(t)) {
      // At the fastest machine's pace, half the time (U4_RND2(1)), and then 192 in 256.
      if (rand(1) !== 0 && 192 > rand(0xff)) npcs.tile[i] = ((npcs.tile[i] & 1) | t) ^ 1;
    } else if (t >= 0x90) {
      if (192 > rand(0xff)) npcs.tile[i] = ((npcs.tile[i] + 1) & 3) | t;
    } else if (t !== 0x80) npcs.tile[i] = t;
  }
}

/**
 * A fight's foes' frames, as C_3605 turns the creatures' out of one (the play-test of 2026-12-09: the figures stood
 * still in a fight): each foe shown as its own kind (`base`) turns through its frames; one shown as something else (a
 * mimic still a chest) is left so.
 */
export function animateFoes(foes: readonly ({ tile: number; base: number } | null)[], rand: (mask: number) => number): void {
  for (const f of foes) {
    if (!f) continue;
    if (twoFrames(f.base & ~1)) {
      const t = f.base & ~1;
      if ((f.tile & ~1) === t && rand(1) !== 0 && 192 > rand(0xff)) f.tile ^= 1;
    } else if (f.base >= 0x90) {
      const t = f.base & ~3;
      if ((f.tile & ~3) === t && 192 > rand(0xff)) f.tile = ((f.tile + 1) & 3) | t;
    }
  }
}
