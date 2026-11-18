/**
 * Test helpers for Ultima IV: the developer's own copies of the game (gamedata/README.md) - GOG's in
 * gamedata/ultima4 (v1.01 data), the Upgrade's files in its upgrade/ folder, and Steam's in gamedata/steam-ultima4
 * (v1.00 data). Each is read once.
 */

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GameFiles } from '../../src/data/files.ts';

export const U4_GAMEDATA = fileURLToPath(new URL('../../../gamedata/ultima4', import.meta.url));
const STEAM = fileURLToPath(new URL('../../../gamedata/steam-ultima4', import.meta.url));
const UPGRADE = join(U4_GAMEDATA, 'upgrade');

/** The files at the top of a folder, each named by `name` (upper-cased by GameFiles). */
function folder(dir: string, name: (f: string) => string = (f) => f): GameFiles {
  return new GameFiles(
    readdirSync(dir)
      .filter((f) => statSync(join(dir, f)).isFile())
      .map((f) => [name(f), new Uint8Array(readFileSync(join(dir, f)))] as [string, Uint8Array]),
  );
}

const once = <T>(make: () => T): (() => T) => {
  let made: T | undefined;
  return () => (made ??= make());
};

/** GOG's copy, top level only (not upgrade/). */
export const u4Files = once(() => folder(U4_GAMEDATA));

/** Steam's copy, its game files (not DOSBOX/ or Extras/). */
export const steamFiles = once(() => folder(STEAM));

/** The Upgrade's files, each named UPGRADE/<NAME>, as the installer keeps them. */
export const upgradeFiles = once(() => folder(UPGRADE, (f) => `UPGRADE/${f}`));
