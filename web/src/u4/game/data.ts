/**
 * data.ts
 *
 * Ultima IV's files as the game reads them: a copy of the player's, brought to v1.01 where it is Steam's v1.00
 * (data/patches.ts), its broken rooms mended (ROOM_FIXES) and a keyword's slip (TALK_FIXES), with AVATAR.EXE's tables and the world read once.
 */

import { GameFiles } from '../../data/files.ts';
import { readAvatarExe, type AvatarTables } from '../data/avatarExe.ts';
import { readWorld } from '../data/maps.ts';
import { applyPatches, ROOM_FIXES, TALK_FIXES } from '../data/patches.ts';

export interface U4Data {
  /** The player's files, patched (the caller's own are left as they were). */
  files: GameFiles;
  /** AVATAR.EXE's names and tables. */
  exe: AvatarTables;
  /** WORLD.MAP, 256x256, row by row. */
  world: Uint8Array;
  /** The files v1.01's fixes were applied to (none for GOG's copy). */
  patched: string[];
}

export function loadU4Data(given: GameFiles): U4Data {
  const files = new GameFiles(given.names().map((n) => [n, given.get(n)]));
  const patched = applyPatches(files);
  applyPatches(files, ROOM_FIXES); // the broken rooms of both versions (not v1.01's: not counted)
  applyPatches(files, TALK_FIXES); // a keyword neither version could be asked by (not v1.01's either)
  return { files, exe: readAvatarExe(files.get('AVATAR.EXE')), world: readWorld(files.get('WORLD.MAP')), patched };
}
