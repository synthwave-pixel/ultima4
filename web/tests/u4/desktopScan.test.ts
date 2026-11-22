import { mkdirSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { findCopies, gameFolderName, roots } from '../../../desktop/scan.cjs';
import { complete, identify } from '../../src/install/gameFiles.ts';
import { ULTIMA4 } from '../../src/u4/install/spec.ts';

/**
 * The desktop app's Scan for game files... finding Ultima IV (docs/u4-release-audit.md, section 4.1): folders named
 * like it, AVATAR.EXE in them (desktop/brand.cjs), and the Upgrade's files read beside the names the installer asks
 * for (ULTIMA4.extra), from GOG's copy and Steam's.
 */

const GAMEDATA = fileURLToPath(new URL('../../../gamedata', import.meta.url));

describe("the scan's folder names", () => {
  it("are Ultima IV's: GOG's, Steam's, the zip's, with a trademark sign or more after", () => {
    for (const n of [
      'u4',
      'U4',
      'ultima4',
      'ULTIMA4',
      'Ultima 4',
      'Ultima IV',
      'Ultima IV™.app',
      'Ultima™ IV',
      'Ultima® 4',
      'Ultima_IV',
      'ultima-4',
      'Ultima IV - Quest of the Avatar',
      'Ultima 4.app',
    ])
      expect(gameFolderName(n), n).toBe(true);
  });

  it("are no other game's", () => {
    for (const n of [
      'Ultima V',
      'Ultima V™.app',
      'Ultima VI',
      'Ultima 5',
      'Ultima 6',
      'u5',
      'ultima5',
      'ultima44',
      'u4x',
      'Ultima IVX',
      'Documents',
    ])
      expect(gameFolderName(n), n).toBe(false);
  });
});

describe("the Upgrade's files, read beside the names (ULTIMA4.extra)", () => {
  // As desktop/scan.cjs and Android's picker (GameFolderPlugin.java, with find) compile it: ignoring case.
  const extra = (): RegExp => new RegExp(ULTIMA4.extra!, 'i');

  it("are its pictures, palettes and music in a folder named upgrade, at the copy's root or below", () => {
    for (const p of ['upgrade/SHAPES.VGA', 'UPGRADE/u4vga.pal', 'Upgrade/LARGE.XMI', 'upgrade/START.EGA', 'Ultima IV/upgrade/SHAPES.VGA'])
      expect(extra().test(p), p).toBe(true);
  });

  it('are nothing else', () => {
    for (const p of ['SHAPES.VGA', 'LARGE.XMI', 'upgrade/AVATAR.EXE', 'upgrade/x/SHAPES.VGA', 'old-upgrade/X.VGA', 'upgrade/README.TXT'])
      expect(extra().test(p), p).toBe(false);
  });
});

describe("finding the player's copies", () => {
  let home: string;
  beforeAll(() => {
    home = mkdtempSync(join(tmpdir(), 'u4-scan-'));
    mkdirSync(join(home, 'GOG Games'));
    symlinkSync(join(GAMEDATA, 'ultima4'), join(home, 'GOG Games', 'ultima4'));
    symlinkSync(join(GAMEDATA, 'ultima5'), join(home, 'ultima5'));
    mkdirSync(join(home, 'lib', 'steamapps', 'common'), { recursive: true });
    symlinkSync(join(GAMEDATA, 'steam-ultima4'), join(home, 'lib', 'steamapps', 'common', 'Ultima IV'));
  });
  afterAll(() => rmSync(home, { recursive: true, force: true }));

  const scan = () =>
    findCopies(
      // The Mac's roots, but those outside this made-up home (/Applications, where a real copy may be installed).
      roots({ platform: 'darwin', home, env: {}, appDir: join(home, 'apps'), drives: [], steamLibraries: [join(home, 'lib')] }).filter(
        (r) => r.startsWith(home),
      ),
      [...ULTIMA4.required],
      {
        platform: 'darwin',
        home,
        extra: ULTIMA4.extra!,
      },
    );

  it("finds GOG's copy and Steam's, and not Ultima V's", () => {
    expect(scan().map((c) => c.where)).toEqual(['~/GOG Games/ultima4', '~/lib/steamapps/common/Ultima IV']);
  });

  it("installs GOG's copy with the Upgrade's VGA look and music", () => {
    const gog = scan()[0];
    const id = identify(gog.files, ULTIMA4);
    expect([id.missing, id.wrong, id.changed, id.damaged]).toEqual([[], [], [], []]);
    expect(complete(id)).toBe(true);
    for (const n of ['UPGRADE/SHAPES.VGA', 'UPGRADE/U4VGA.PAL', 'UPGRADE/LARGE.XMI', 'UPGRADE/START.EGA'])
      expect(id.files.has(n), n).toBe(true);
  });

  it("installs Steam's copy, without the DOS game's saves", () => {
    const steam = scan()[1];
    expect(steam.files.some((f) => /\.SAV$/i.test(f.path))).toBe(false);
    const id = identify(steam.files, ULTIMA4);
    expect([id.missing, id.wrong, id.damaged]).toEqual([[], [], []]);
    expect(complete(id)).toBe(true);
  });
});
