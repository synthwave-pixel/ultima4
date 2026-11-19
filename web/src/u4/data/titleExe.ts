/**
 * titleExe.ts
 *
 * What TITLE.EXE holds of the title and a new game, read from the player's copy (SRC-TITLE/DATA.C, TITLE_0.C,
 * TITLE_1.C): Lord British's signature, the two creatures' frames and the order they play in, the gypsy's gifts of
 * strength, dexterity and intelligence by virtue, where each virtue's new Avatar begins, and the title's view of
 * Britannia (the mirror's scene, u4/game/mirror.ts). The data segment begins
 * 0x4000 into the file: a table at DS:D_xxxx is at 0x4000 + 0xxxxx (D_346E, the signature, at 0x746E).
 *
 * Only one TITLE.EXE is known, the 1.01's (GOG's and, as Steam ships it, the same file): 44672 bytes.
 */

/** TITLE.EXE's size, the one copy known. */
export const TITLE_EXE_SIZE = 44672;

const DS = 0x4000;

export interface TitleTables {
  /** Lord British's signature (D_346E): dots, each [x, y] on the screen, two pixels wide (C_02D1). */
  signature: [number, number][];
  /** The daemon's frames in turn (D_3380, 128, read on into D_33F8 as TITLE.EXE does) and the dragon's (D_33F8, 64). */
  daemonFrames: number[];
  dragonFrames: number[];
  /** A frame's place in ANIMATE.EGA: its row (D_3438), and its column in bytes of 8 pixels for each (D_344A, D_345C). */
  frameY: number[];
  daemonX: number[];
  dragonX: number[];
  /** The gypsy's gifts by virtue, Honesty first (D_30B2 strength, D_30BA dexterity, D_30C2 intelligence). */
  strGift: number[];
  dexGift: number[];
  intGift: number[];
  /** Where a new Avatar of each virtue begins (D_30DC, D_30E4). */
  startX: number[];
  startY: number[];
  /** The title's view of Britannia (D_3683): 19 by 5 squares, a row at a time, as C_05A4 draws it at y 104. */
  view: number[];
}

/** TITLE.EXE's tables; throws where the file is not the one known. */
export function readTitleExe(exe: Uint8Array): TitleTables {
  if (exe.length !== TITLE_EXE_SIZE) throw new Error(`TITLE.EXE: ${exe.length} bytes, expected ${TITLE_EXE_SIZE}`);
  const bytes = (at: number, n: number): number[] => [...exe.subarray(DS + at, DS + at + n)];
  const signature: [number, number][] = [];
  for (let at = DS + 0x346e; exe[at] !== 0; at += 2) {
    if (at >= DS + 0x3683) throw new Error('TITLE.EXE: the signature runs on');
    signature.push([exe[at] + 20, 191 - exe[at + 1]]);
  }
  return {
    signature,
    daemonFrames: bytes(0x3380, 128),
    dragonFrames: bytes(0x33f8, 64),
    frameY: bytes(0x3438, 18),
    daemonX: bytes(0x344a, 18),
    dragonX: bytes(0x345c, 18),
    strGift: bytes(0x30b2, 8),
    dexGift: bytes(0x30ba, 8),
    intGift: bytes(0x30c2, 8),
    startX: bytes(0x30dc, 8),
    startY: bytes(0x30e4, 8),
    view: bytes(0x3683, 19 * 5),
  };
}
