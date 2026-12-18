/**
 * Test helpers for Ultima IV: the developer's own copies of the game (gamedata/README.md) - GOG's in
 * gamedata/ultima4 (v1.01 data), the Upgrade's files in its upgrade/ folder, and Steam's in gamedata/steam-ultima4
 * (v1.00 data). Each is read once.
 */

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GameFiles } from '../../src/data/files.ts';
import { K, Pad } from '../../src/game/io.ts';
import type { GameCore } from '../../src/game/gameCore.ts';
import type { FakePlatform } from '../helpers.ts';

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

/** Each step a menu line chosen by its label (the bar moved down to it from where it stands), or a key as it is. */
export function steps(g: GameCore, p: FakePlatform, script: (string | number)[]): void {
  let downs = 0;
  let i = 0;
  p.next = () => {
    if (downs > 0) {
      downs--;
      return K.Down;
    }
    const s = script[i];
    if (typeof s === 'number') {
      i++;
      return s;
    }
    if (s === undefined) return undefined;
    const labels = g.menuShown?.labels ?? [];
    // (A line's runs of spaces one: a shop's prices stand in a column, shops.ts priced.)
    const at = labels.findIndex((l) => l === s || l.replace(/ {2,}/g, ' ') === s);
    if (at < 0) throw new Error(`no line ${s} in ${JSON.stringify(g.menuShown?.labels)}`);
    i++;
    // Two answers side by side (menu.ts chooseAcross): Left or Right to it, then A.
    if (g.menuShown?.across) {
      script.splice(i, 0, Pad.A);
      return at === 0 ? K.Left : K.Right;
    }
    // Down from where the bar stands (a menu may open on its last choice: the talk menus), round past the last line.
    const by = (at - (g.menuShown?.at ?? 0) + labels.length) % labels.length;
    if (by === 0) return Pad.A;
    downs = by - 1;
    script.splice(i, 0, Pad.A);
    return K.Down;
  };
}
