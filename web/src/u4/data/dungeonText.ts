/**
 * dungeonText.ts
 *
 * The dungeons' words (U4_DNG.C, U4_EVT.C, U4_SRCH2.C, U4_COMBB.C, U4_COMBC.C, U4_GET.C - its "Who opens?" Britannia's
 * too - U4_USE.C's altar room,
 * U4_EXPLO.C's way in, U4_ANIM.C's border) and Peer's glyphs for a level (D_2FF2, U4_PEER.C), read from the player's
 * own AVATAR.EXE as DOS has it unpacked (exepack.ts), at the data segment's DS + the decompile's D_ address, as
 * itemText.ts reads the items'. The newlines and the PC's cursor bytes round a question (\x12, \b) are left out; the
 * direction names keep the spaces that right-align them in the border ("DIR: North", "DIR:  East").
 */

import { DS } from './itemText.ts';

export type DungeonLine =
  | 'badCommand'
  | 'starving'
  | 'dark'
  | 'advance'
  | 'retreat'
  | 'turnLeft'
  | 'turnRight'
  | 'klimb'
  | 'up'
  | 'toLevel'
  | 'descend'
  | 'downToLevel'
  | 'winds'
  | 'rocks'
  | 'pit'
  | 'search'
  | 'nothing'
  | 'orb'
  | 'touches'
  | 'disabled'
  | 'strength'
  | 'dexterity'
  | 'intelligence'
  | 'noEffect'
  | 'fountain'
  | 'drinks'
  | 'refreshing'
  | 'nasty'
  | 'delicious'
  | 'choke'
  | 'findThe'
  | 'stone'
  | 'altarRoomOf'
  | 'love'
  | 'truth'
  | 'courage'
  | 'leaveRoom'
  | 'intoDungeon'
  | 'sameExit'
  | 'ignite'
  | 'getChest'
  | 'holes'
  | 'alreadyUsed'
  | 'keyThird'
  | 'enterDungeon'
  | 'intoDepths'
  | 'blocked'
  | 'pass'
  | 'zzzzz'
  | 'whoOpens';

/** Each line's D_ address. */
const LINES: Record<DungeonLine, number> = {
  badCommand: 0x2626,
  starving: 0x263a,
  dark: 0x2648,
  advance: 0x2654,
  retreat: 0x265d,
  turnLeft: 0x2666,
  turnRight: 0x2671,
  klimb: 0x267d,
  up: 0x2684,
  toLevel: 0x2689,
  descend: 0x2693,
  downToLevel: 0x269c,
  winds: 0x29a9,
  rocks: 0x29b2,
  pit: 0x29c3,
  search: 0x2f52,
  nothing: 0x2f5d,
  orb: 0x2e06,
  touches: 0x2e23,
  disabled: 0x2e33,
  strength: 0x2e3f,
  dexterity: 0x2e4d,
  intelligence: 0x2e5c,
  noEffect: 0x2df0,
  fountain: 0x2eae,
  drinks: 0x2ec4,
  refreshing: 0x2edf,
  nasty: 0x2ef1,
  delicious: 0x2f01,
  choke: 0x2f13,
  findThe: 0x2f3a,
  stone: 0x2f49,
  altarRoomOf: 0x25b9,
  love: 0x25cd,
  truth: 0x25d3,
  courage: 0x25da,
  leaveRoom: 0x25f4,
  intoDungeon: 0x2601,
  sameExit: 0x239e,
  ignite: 0x22da,
  getChest: 0x22a6,
  holes: 0x0081,
  alreadyUsed: 0x00ad,
  keyThird: 0x00bc,
  enterDungeon: 0x176c,
  intoDepths: 0x1898,
  blocked: 0x0929,
  pass: 0x04ca,
  zzzzz: 0x2633,
  whoOpens: 0x2298,
};
/** C_353D's names, by Party._dir (W 0, N 1, E 2, S 3), and t_callback's "DIR:". */
const DIR_NAMES = [0x1647, 0x1632, 0x1640, 0x1639];
const DIR_LABEL = 0x167c;
/** D_2FF2: Peer's glyph for each kind of cell, sixteen words. */
const PEER_GLYPHS = 0x2ff2;

export interface DungeonText {
  lines: Record<DungeonLine, string>;
  /** D_2FF2: the glyph (Ultima IV's own font) Peer draws for each kind of cell (its high nibble). */
  peerGlyphs: number[];
  /** C_353D's direction names by Party._dir, right-aligned as printed: "  West", " North", "  East", " South". */
  dirNames: string[];
  /** "DIR:", before the direction in the bottom border. */
  dirLabel: string;
}

/** The text at D_`d`, to its NUL. */
function raw(image: Uint8Array, d: number): string {
  let end = DS + d;
  while (image[end] !== 0) end++;
  return String.fromCharCode(...image.subarray(DS + d, end));
}

/** A line: its newlines and cursor bytes gone. */
const line = (image: Uint8Array, d: number): string =>
  [...raw(image, d)]
    .filter((c) => c >= ' ')
    .join('')
    .trim();

export function readDungeonText(image: Uint8Array): DungeonText {
  return {
    lines: Object.fromEntries(Object.entries<number>(LINES).map(([k, d]) => [k, line(image, d)])) as Record<DungeonLine, string>,
    peerGlyphs: Array.from({ length: 16 }, (_, i) => image[DS + PEER_GLYPHS + 2 * i]),
    dirNames: DIR_NAMES.map((d) => raw(image, d)),
    dirLabel: raw(image, DIR_LABEL),
  };
}
