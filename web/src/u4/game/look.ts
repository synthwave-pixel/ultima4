/**
 * look.ts
 *
 * Look (the port's: Ultima IV has no Look command, only the townsfolk's LOOK topic; the owner's, 2026-12-01): a
 * command of A's menu in a town or Britannia, a way asked as Ultima V's Look asks it, no turn spent, said in the log.
 * What is on the square that way: a townsman with a conversation as his LOOK answers ("You see a solemn bard."),
 * anyone or anything else by its 1985 name (avatarExe.ts creatureName), else the square itself in the port's words.
 * A secret door is a wall to the eye, as it is to the party.
 */

import { worldTile } from '../data/maps.ts';
import { creatureName } from '../data/avatarExe.ts';
import { isOpenMouth } from './abyssMouth.ts';
import { slotAt } from './attack.ts';
import type { U4Game } from './game.ts';
import type { Dir } from './move.ts';

/** Lord British's tile, and where his answers begin in his topics (lordBritish.ts ANSWERED: from name on). */
const LORD_BRITISH = 0x5e;
const LB_ANSWERED = 3;

const STEP: Record<Dir, [number, number]> = { W: [-1, 0], N: [0, -1], E: [1, 0], S: [0, 1] };

/** The squares in the port's words, as "You see" goes on: Britannia's and a town's (0x00-0x7f). */
const SQUARES: Record<number, string> = {
  0x00: 'deep water',
  0x01: 'water',
  0x02: 'shallow water',
  0x03: 'swamp',
  0x04: 'grassland',
  0x05: 'scrub',
  0x06: 'forest',
  0x07: 'hills',
  0x08: 'mountains',
  0x09: 'a dungeon entrance',
  0x0a: 'a towne',
  0x0b: 'a castle',
  0x0c: 'a village',
  0x0d: "Lord British's castle",
  0x0e: "Lord British's castle",
  0x0f: "Lord British's castle",
  0x10: 'a ship',
  0x11: 'a ship',
  0x12: 'a ship',
  0x13: 'a ship',
  0x14: 'a horse',
  0x15: 'a horse',
  0x16: 'a tiled floor',
  0x17: 'a bridge',
  0x18: 'a balloon',
  0x19: 'a bridge',
  0x1a: 'a bridge',
  0x1b: 'a ladder up',
  0x1c: 'a ladder down',
  0x1d: 'ruins',
  0x1e: 'a shrine',
  0x30: 'a pillar',
  0x35: 'a mast',
  0x36: "a ship's wheel",
  0x37: 'boulders',
  0x38: 'someone asleep',
  0x39: 'a wall',
  0x3a: 'a locked door',
  0x3b: 'a door',
  0x3c: 'a chest',
  0x3d: 'an ankh',
  0x3e: 'a brick floor',
  0x3f: 'a wooden floor',
  0x40: 'a moongate',
  0x41: 'a moongate',
  0x42: 'a moongate',
  0x43: 'a moongate',
  0x44: 'a poison field',
  0x45: 'an energy field',
  0x46: 'a fire field',
  0x47: 'a sleep field',
  0x49: 'a wall',
  0x4a: 'an altar',
  0x4b: 'a campfire',
  0x4c: 'lava',
  0x7a: 'a counter',
  0x7b: 'a counter',
  0x7c: 'a counter',
  0x7d: 'a counter',
  0x7e: 'darkness',
  0x7f: 'a wall',
};
for (const t of [0x31, 0x32, 0x33, 0x34, 0x48]) SQUARES[t] = "a ship's hull";
for (let t = 0x60; t <= 0x79; t++) SQUARES[t] = 'a sign';

/** The square's words, for any square (a tile with none: what it is not known). */
export const squareWords = (tile: number): string => SQUARES[tile] ?? 'nothing of note';

/** A 1985 name as "You see" goes on: "a guard", "an orc" - one already a name of its own (Lord British) as it is. */
function named(name: string): string {
  const n = name.trim();
  if (/^(a|an|the) /i.test(n)) return n.charAt(0).toLowerCase() + n.slice(1);
  // A name of its own: more than one word capitalised (Lord British), as it is.
  if (/^[A-Z][a-z]* [A-Z]/.test(n)) return n;
  const word = n.toLowerCase();
  return `${/^[aeiou]/.test(word) ? 'an' : 'a'} ${word}`;
}

/**
 * A figure as "You see" (and "Blocked by", move.ts; Talk's answer, talk.ts) goes on: one the squares name - a ship, a
 * horse, the balloon, a chest a fight left - by the square's words (1985's name for them is the Phantom's: Paws'
 * horses), anyone or anything else by its 1985 name.
 */
export function figureWords(g: U4Game, tile: number): string {
  return SQUARES[tile] ?? named(creatureName(g.data.exe, tile));
}

/** The board alone (0x7D): a table of one square, the throne's arms - and set in a castle's wall, a window. */
export const BOARD_ALONE = 0x7d;
/** The walls a window stands in: the brick wall and the stone. */
const WALLS = new Set([0x7f, 0x39]);

/**
 * Whether a square of 1985's board alone (BOARD_ALONE) is a window: walls on both sides of it, north and south or west
 * and east, as in the keeps' corners of Lord British's castle, Serpent's Hold and the towns' (the owner's, 2026-12-08:
 * 1985 draws them as its tables). `at(dx, dy)` the map's tile that far from it, undefined off the map.
 */
export function isWindow(at: (dx: number, dy: number) => number | undefined): boolean {
  if (at(0, 0) !== BOARD_ALONE) return false;
  const wall = (dx: number, dy: number): boolean => WALLS.has(at(dx, dy) ?? -1);
  return (wall(0, -1) && wall(0, 1)) || (wall(-1, 0) && wall(1, 0));
}

/** The waters a post stands in: deep, open and shallow. */
const WATERS = new Set([0x00, 0x01, 0x02]);

/**
 * Whether a square of the board alone (`at` as isWindow's) is a post: water beside it, as the four that stand in the
 * moat across Lord British's hall at its doorways (the owner's, 2026-12-08: no table stands in water).
 */
export function isPost(at: (dx: number, dy: number) => number | undefined): boolean {
  if (at(0, 0) !== BOARD_ALONE) return false;
  return [at(0, -1), at(1, 0), at(0, 1), at(-1, 0)].some((t) => WATERS.has(t ?? -1));
}

/** The counter's pieces: the board, its ends, and the board alone (look.ts SQUARES' "a counter"). */
const COUNTER = new Set([0x7a, 0x7b, 0x7c, BOARD_ALONE]);
/** The hull's ends and side: ashore, 1985's white stone round Lord British's fountain and Jhelom's pool. */
const HULL_ASHORE = new Set([0x31, 0x32, 0x33, 0x34, 0x48]);
/** The campfire (0x4B): set against a wall, Lord British's hearth. */
export const CAMPFIRE = 0x4b;

/** Whether a campfire's square (`at` as isWindow's) stands against a wall: a fireplace. */
export function isHearth(at: (dx: number, dy: number) => number | undefined): boolean {
  if (at(0, 0) !== CAMPFIRE) return false;
  return [at(0, -1), at(1, 0), at(0, 1), at(-1, 0)].some((t) => WALLS.has(t ?? -1));
}

/**
 * What 1985 builds of a tile borrowed for something else names as that thing, in a town (the owner's, 2026-12-08): the
 * board alone set in a wall a window, standing in water a post, apart from any counter a table (a tavern's, a bedside's); the hull's
 * pieces the white stone round a fountain or a pool; a campfire against a wall a fireplace. Undefined for the rest,
 * which their square's words name.
 */
export function townWords(map: Uint8Array, x: number, y: number): string | undefined {
  const at = (dx: number, dy: number): number | undefined => {
    const [ax, ay] = [x + dx, y + dy];
    return ax < 0 || ay < 0 || ax > 31 || ay > 31 ? undefined : map[ay * 32 + ax];
  };
  const t = at(0, 0);
  if (isWindow(at)) return 'a window';
  if (isPost(at)) return 'a post';
  if (t === BOARD_ALONE) return [at(0, -1), at(1, 0), at(0, 1), at(-1, 0)].some((n) => COUNTER.has(n ?? -1)) ? 'a counter' : 'a table';
  if (HULL_ASHORE.has(t ?? -1)) return 'white stone';
  if (isHearth(at)) return 'a fireplace';
  return undefined;
}

/** What Look sees `d` of the party: the line said in the log. */
export function lookAt(g: U4Game, d: Dir): string {
  const s = g.s;
  const [dx, dy] = STEP[d];
  const town = g.town;
  const [x, y] = town ? [s.x + dx, s.y + dy] : [(s.x + dx) & 0xff, (s.y + dy) & 0xff];
  if (town && (x < 0 || y < 0 || x > 31 || y > 31)) return 'You see the way out.';
  const slot = slotAt(g, x, y);
  if (slot >= 0) {
    const n = g.monsters;
    // Lord British: his own LOOK answer (lordBritish.ts, AVATAR.EXE's D_7028), as his audience gives it.
    if (n.baseTile[slot] === LORD_BRITISH) {
      const exe = g.data.exe;
      const at = exe.lbTopics.indexOf('look') - LB_ANSWERED;
      if (at >= 0 && exe.lbAnswers[at]) return exe.lbAnswers[at].replace(/\s*\n\s*/g, ' ').trim();
    }
    const record = town && n.talk[slot] ? town.talk[n.talk[slot] - 1] : null;
    // A townsman's LOOK, as his conversation answers it (talk.ts answer): 1985's own words.
    if (record)
      return `You see ${record.look.charAt(0).toLowerCase()}${record.look.slice(1).replace(/\s*\n\s*/g, ' ')}.`.replace(/\.\.$/, '.');
    return `You see ${figureWords(g, n.baseTile[slot] || n.tile[slot])}.`;
  }
  // The Abyss's open mouth (abyssMouth.ts), by the place's name (journalHints.ts placeCalled's).
  if (!town && isOpenMouth(g, x, y))
    return `You see the mouth of ${g.data.exe.placeNames[23].replace(/!+$/, '').replace(/^The /, 'the ')}.`;
  const tile = town ? town.map[y * 32 + x] : worldTile(g.world, x, y);
  const borrowed = town ? townWords(town.map, x, y) : undefined;
  if (borrowed) return `You see ${borrowed}.`;
  // A creature drawn into the map itself (Minoc's phantoms): its 1985 name, as a figure's.
  return `You see ${tile >= 0x80 ? figureWords(g, tile) : squareWords(tile)}.`;
}
