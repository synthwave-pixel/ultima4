/**
 * The pilot of a dungeon (dungeonPlay.test), planning by the port's own walk (src/u4/game/dungeonReach.ts): a room's
 * ways out from the side come in by. The walk's parts are re-exported for the reach check (reach.test).
 */

import { K, Pad } from '../../src/game/io.ts';
import { readDungeon } from '../../src/u4/data/dungeons.ts';
import { ahead, canAdvance, DUNGEON_FILES, ladderDown, ladderUp, stepFrom } from '../../src/u4/game/dungeon.ts';
import { roomExits } from '../../src/u4/game/dungeonReach.ts';
import type { U4Game } from '../../src/u4/game/game.ts';
import { walkable } from '../../src/u4/game/move.ts';
import { reachFoe } from '../../src/u4/game/combat.ts';
export { node, partySides, roomExits, roomSides, walkDungeon, type Node } from '../../src/u4/game/dungeonReach.ts';
/** The four ways, W N E S, as [facing, dx, dy]. */
const DIRS: [number, number, number][] = [
  [0, -1, 0],
  [1, 0, -1],
  [2, 1, 0],
  [3, 0, 1],
];

/** What the pilot aims at: a cell to stand on (and Search there), or a room to come into. */
export interface Goal {
  loc: number;
  z: number;
  x: number;
  y: number;
  /** Search there on coming (a stone's altar). */
  search?: boolean;
  /** An altar of the Abyss: answered there on coming - A, Use stones, the virtue, the colour (C_0311). */
  altar?: { virtue: string; colour: string };
}

const ARROW = [K.Left, K.Up, K.Right, K.Down];

/**
 * The pilot: a party of one walked to each goal in turn by the controller alone, at every key the game asks for - the
 * d-pad to turn and advance, A's menu to Klimb, Descend, Cast Dispel at a field, Search and an Abyss altar's Use
 * stones (its virtue and stone from their menus); in a fight, the d-pad off
 * the field (a room by the side that leads on, a corridor's by the nearest). It plans afresh each time, by the
 * dungeons' files for the rooms (roomExits) and the level as it stands for the rest. Undefined when every goal is met.
 */
export function pilot(g: U4Game, goals: Goal[], met: (goal: Goal) => boolean): () => number | undefined {
  const files = new Map(DUNGEON_FILES.map((n, i) => [0x11 + i, readDungeon(g.data.files.get(`${n}.DNG`))]));
  const queued: (number | string)[] = [];
  const level = (loc: number, z: number): Uint8Array => (loc === g.s.location ? g.dungeon!.levels[z] : files.get(loc)!.levels[z]);
  /** A place in the walk: a cell (`f` -1), or a room's cell come into going `f`. */
  type At = [number, number, number, number, number];
  /** Where a step to (x, y) going `f` lands: the cell, or the room it is. */
  const land = (loc: number, z: number, x: number, y: number, f: number): At =>
    (level(loc, z)[y * 8 + x] & 0xf0) === 0xd0 ? [loc, z, x, y, f] : [loc, z, x, y, -1];
  /** The moves from a place: a facing advanced (or a room's side left by), 'up', 'down'. */
  const moves = ([loc, z, x, y, f]: At): [number | 'up' | 'down', At][] => {
    if (f >= 0)
      return roomExits(files, loc, z, x, y, f, g.s.size).map(([to, side]): [number, At] => {
        const [nx, ny] = stepFrom(x, y, side);
        return [side, land(to, z, nx, ny, side)];
      });
    const out: [number | 'up' | 'down', At][] = [];
    const c = level(loc, z)[y * 8 + x];
    for (const [d] of DIRS) {
      const [nx, ny] = stepFrom(x, y, d);
      const n = level(loc, z)[ny * 8 + nx];
      if (canAdvance(n) || n === 0xa1) out.push([d, land(loc, z, nx, ny, d)]);
    }
    if (ladderUp(c) && z > 0) out.push(['up', [loc, z - 1, x, y, -1]]);
    if (ladderDown(c) && z < 7) out.push(['down', [loc, z + 1, x, y, -1]]);
    return out;
  };
  /** The first move of the shortest way from `from` to the goal (a cell; a room's cell, come into any way), and its length. */
  const plan = (from: At, goal: Goal): { first: number | 'up' | 'down' | 'here'; length: number } | null => {
    const key = (n: At): string => n.join(',');
    const reached = (n: At): boolean => n[0] === goal.loc && n[1] === goal.z && n[2] === goal.x && n[3] === goal.y;
    if (reached(from)) return { first: 'here', length: 0 };
    const firsts = new Map<string, number | 'up' | 'down'>();
    const dist = new Map<string, number>([[key(from), 0]]);
    const queue = [from];
    while (queue.length) {
      const at = queue.shift()!;
      const k = key(at);
      for (const [move, to] of moves(at)) {
        const tk = key(to);
        if (dist.has(tk)) continue;
        dist.set(tk, dist.get(k)! + 1);
        firsts.set(tk, k === key(from) ? move : firsts.get(k)!);
        if (reached(to)) return { first: firsts.get(tk)!, length: dist.get(tk)! };
        queue.push(to);
      }
    }
    return null;
  };
  /** In a fight: the side to leave by (W N E S), and the d-pad's step there for the member whose turn it is. */
  const fightKey = (goal: Goal): number => {
    const b = g.battle!;
    const at = b.party[b.turn]!;
    let sides = [0, 1, 2, 3];
    const room = b.room;
    if (room && (room.exitX || room.exitY)) sides = [room.exitX < 0 ? 0 : room.exitX > 0 ? 2 : room.exitY < 0 ? 1 : 3];
    else if (room) {
      // The side the plan leaves by, from the room come into as the party came.
      const s = g.s;
      const way = plan([s.location, s.z, s.x, s.y, s.facing], goal);
      if (way && typeof way.first === 'number') sides = [way.first, ...sides.filter((x) => x !== way.first)];
    }
    const isField = (t: number): boolean => t >= 0x44 && t <= 0x47;
    /**
     * The first step (its facing) from the member to where it is asked: off the field by `side`, or onto (tx, ty) -
     * through fields too where `fields` (one to be dispelled first).
     */
    const toward = (side: number, tx = -1, ty = -1, fields = false): number | null => {
      const seen = new Map<number, number>([[at.y * 11 + at.x, -1]]);
      const queue = [[at.x, at.y]];
      while (queue.length) {
        const [x, y] = queue.shift()!;
        for (const [f, dx, dy] of DIRS) {
          const [nx, ny] = [x + dx, y + dy];
          const first = seen.get(y * 11 + x)! < 0 ? f : seen.get(y * 11 + x)!;
          if (nx < 0 || ny < 0 || nx > 10 || ny > 10) {
            if (f === side) return first;
            continue;
          }
          if (nx === tx && ny === ty) return first;
          const t = b.field[ny * 11 + nx];
          if (seen.has(ny * 11 + nx) || !(walkable(t) || (fields && isField(t)))) continue;
          seen.set(ny * 11 + nx, first);
          queue.push([nx, ny]);
        }
      }
      return null;
    };
    /** A step (its facing) found through fields: taken, or the field beside dispelled (Cast, Dispel, the way). */
    const take = (f: number): number => {
      const [nx, ny] = [at.x + DIRS[f][1], at.y + DIRS[f][2]];
      // A foe standing in the way (one that stays put beside the party, as the Abyss's do): struck from A's menu, in a
      // secret door too (0x49, fixed: 1985 struck no one there) - or, should the weapon not reach, shaken by Tremor.
      if (b.foes.some((foe) => foe && foe.x === nx && foe.y === ny)) {
        const d = (['W', 'N', 'E', 'S'] as const)[f];
        if (reachFoe(g, b.turn, d) >= 0) queued.push(`Attack (${['west', 'north', 'east', 'south'][f]})`);
        else queued.push('Cast', 'Tremor');
        return Pad.A;
      }
      if (!isField(b.field[ny * 11 + nx])) return ARROW[f];
      // A's Cast (Dispel), first beside a field (magic.ts dispelLine): the way asked only beside more than one.
      const ways = g.data.exe.magic.ways; // North, South, East, West
      const fieldsBeside = DIRS.filter(([, dx, dy]) => {
        const [x, y] = [at.x + dx, at.y + dy];
        return x >= 0 && y >= 0 && x <= 10 && y <= 10 && isField(b.field[y * 11 + x]);
      }).length;
      queued.push('Cast (Dispel)', ...(fieldsBeside > 1 ? [[ways[3], ways[0], ways[2], ways[1]][f]] : []));
      return Pad.A;
    };
    // The triggers that open something (their tile one to walk on, a place of theirs not), but the one stood on.
    const openers = (room?.triggers ?? []).filter(
      (t) =>
        t.tile &&
        walkable(t.tile) &&
        !(t.at[0] === at.x && t.at[1] === at.y) &&
        [t.to1, t.to2].some(([px, py]) => px | py && !walkable(b.field[py * 11 + px])),
    );
    // The side, then a trigger to open it, each first by the field as it is and then through its fields.
    for (const fields of [false, true]) {
      const step = toward(sides[0], -1, -1, fields);
      if (step !== null) return take(step);
      for (const t of openers) {
        const s2 = toward(-1, t.at[0], t.at[1], fields);
        if (s2 !== null) return take(s2);
      }
    }
    for (const side of sides.slice(1)) {
      const step = toward(side);
      if (step !== null) return ARROW[step];
    }
    return K.Space;
  };
  let goal = 0;
  return () => {
    // A menu line asked for by its label (as helpers.ts steps): the bar moved down to it, A.
    if (queued.length) {
      const q = queued[0];
      if (typeof q === 'number') return queued.shift() as number;
      const labels = g.menuShown?.labels ?? [];
      const at = labels.findIndex((l) => l.startsWith(q));
      if (at < 0) throw new Error(`no line ${q} in ${JSON.stringify(labels)}`);
      if ((g.menuShown?.at ?? 0) === at) {
        queued.shift();
        return Pad.A;
      }
      return (g.menuShown?.at ?? 0) < at ? K.Down : K.Up;
    }
    while (goal < goals.length && met(goals[goal])) goal++;
    if (goal === goals.length) return undefined;
    const aim = goals[goal];
    if (g.menuShown) return Pad.B;
    if (g.battle) return fightKey(aim);
    if (!g.inDungeon) throw new Error(`out of the dungeon at ${g.s.location}`);
    const s = g.s;
    const way = plan([s.location, s.z, s.x, s.y, -1], aim);
    if (!way) throw new Error(`no way from ${[s.location, s.z, s.x, s.y].join(',')} to ${JSON.stringify(aim)}`);
    if (way.first === 'here') {
      queued.push(Pad.A, ...(aim.altar ? ['Use stones', aim.altar.virtue, aim.altar.colour] : ['Search']));
      return queued.shift() as number;
    }
    if (way.first === 'up' || way.first === 'down') {
      queued.push(Pad.A, way.first === 'up' ? 'Climb' : 'Descend');
      return queued.shift() as number;
    }
    const f = way.first;
    if (s.facing !== f) return ((f - s.facing) & 3) === 1 ? K.Right : K.Left;
    if (ahead(g) === 0xa1) {
      queued.push(Pad.A, 'Cast (Dispel)'); // A's line for the field ahead (magic.ts dispelLine)
      return queued.shift() as number;
    }
    return K.Up;
  };
}
