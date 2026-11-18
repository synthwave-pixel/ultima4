/**
 * avatarExe.ts
 *
 * The tables and names that live only in AVATAR.EXE, read from the player's own copy at the offsets they sit at in
 * it. Offsets are file offsets in the one AVATAR.EXE known (GOG's and Steam's are the same file); any other - a
 * patched or repacked one - is refused rather than read wrong.
 *
 * The places are numbered as the game numbers them: 0 Castle Britannia ("Britannia"), 1-15 the towns, castles and
 * villages, 16-23 the dungeons (23 the Abyss), 24-31 the shrines. The moongates go from Moonglow's round to
 * Magincia's.
 */

import { fingerprint } from '../../install/gameFiles.ts';

/** The known AVATAR.EXE (size and CRC-32): GOG's v1.01 and Steam's. */
export const KNOWN_AVATAR_EXE: readonly string[] = ['98208:c8ff0061'];

export interface AvatarTables {
  placeNames: string[];
  places: [number, number][];
  moongates: [number, number][];
  spellNames: string[];
  spellMp: number[];
  reagentNames: string[];
  classNames: string[];
  monsterNames: string[];
  weaponNames: string[];
  armourNames: string[];
  weaponValues: number[];
  armourValues: number[];
  monsterHp: number[];
  /** D_1E98: the game's names by its own index, 1-159 (0 is empty): creatures, weapons, townsfolk, places... */
  names: string[];
}

/** `count` NUL-ended strings from `at`. */
function strings(exe: Uint8Array, at: number, count: number): string[] {
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    let end = at;
    while (exe[end] !== 0) end++;
    out.push(String.fromCharCode(...exe.subarray(at, end)));
    at = end + 1;
  }
  return out;
}

const bytes = (exe: Uint8Array, at: number, count: number): number[] => [...exe.subarray(at, at + count)];
const pairs = (exe: Uint8Array, xs: number, ys: number, count: number): [number, number][] =>
  Array.from({ length: count }, (_, i) => [exe[xs + i], exe[ys + i]]);

export function readAvatarExe(exe: Uint8Array): AvatarTables {
  if (!KNOWN_AVATAR_EXE.includes(fingerprint(exe))) throw new Error('AVATAR.EXE: not a known copy');
  return {
    placeNames: strings(exe, 0x1101e, 32),
    places: pairs(exe, 0xfb01, 0xfb21, 32),
    moongates: pairs(exe, 0xfad1, 0xfad9, 8),
    spellNames: strings(exe, 0x10f6c, 26),
    spellMp: bytes(exe, 0x1133f, 26),
    reagentNames: strings(exe, 0x10f1b, 8),
    classNames: strings(exe, 0x10eaa, 8),
    monsterNames: strings(exe, 0x10ca6, 36),
    weaponNames: strings(exe, 0x10d9c, 16),
    armourNames: strings(exe, 0x10e1d, 8),
    weaponValues: bytes(exe, 0x11703, 16),
    armourValues: bytes(exe, 0x11713, 8),
    monsterHp: bytes(exe, 0x11685, 52),
    names: ['', ...strings(exe, 0x10ca6, 159)],
  };
}

/** C_1513: what a figure is called (U4_UTIL.C): a creature by its tile, a townsman by his trade, else a Phantom. */
export function creatureName(t: AvatarTables, tile: number): string {
  if (tile >= 0x80) return t.names[tile >= 0x90 ? 9 + ((tile - 0x80) >> 2) - 4 : 1 + ((tile - 0x80) >> 1)];
  if (tile === 0x38) return t.names[159];
  if (tile < 0x20 || tile >= 0x60 || (tile >= 0x30 && tile < 0x50)) return t.names[20];
  return t.names[77 + ((tile & 0x1f) >> 1)];
}
