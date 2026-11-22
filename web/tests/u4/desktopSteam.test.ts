import { mkdirSync, mkdtempSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { cloudPatch, cloudRules, isMacPatched, macPatch, type KvNode } from '../../../desktop/appinfo.cjs';
import { APP_ID, findGame, isSteamLaunch, saveDir } from '../../../desktop/steam.cjs';
import { loadAll, writeKey } from '../../../desktop/steamSaves.cjs';

/**
 * Steam's Ultima IV (app 3067510, EA's) as the desktop app knows it (docs/u4-release-audit.md, sections 3.2, 4.2 and
 * 4.3): its app id, its folder, the Mac launch it is given, and a Steam launch's saves kept where EA's one cloud rule,
 * *.SAV recursive from the game's folder, syncs them - never as one of the DOS game's own saves, never in the folder's
 * root beside them, and never as a file half written.
 */

const ULTIMA4 = 3067510;
/** The DOS game's own saves, in the game's folder, which the same rule syncs: never to be written or named. */
const DOS_SAVES = ['PARTY.SAV', 'MONSTERS.SAV', 'OUTMONST.SAV', 'DNGMAP.SAV'];
/** EA's cloud rule for the app (*.SAV, root gameinstall, path empty, recursive): what Steam Cloud syncs. */
const synced = (path: string): boolean => /\.SAV$/.test(path.split('/').pop()!);

const temps: string[] = [];
const temp = (): string => {
  const d = mkdtempSync(join(tmpdir(), 'u4-steam-'));
  temps.push(d);
  return d;
};
afterAll(() => {
  for (const d of temps) rmSync(d, { recursive: true, force: true });
});

/** Every file under `dir`, as paths from it joined by `/`. */
function files(dir: string, rel = ''): string[] {
  return readdirSync(join(dir, rel)).flatMap((n) => {
    const p = rel ? `${rel}/${n}` : n;
    return statSync(join(dir, p)).isDirectory() ? files(dir, p) : [p];
  });
}

describe("Steam's Ultima IV", () => {
  it('is app 3067510, and a launch of Ultima V (3067520) is not its', () => {
    expect(APP_ID).toBe('3067510');
    expect(isSteamLaunch({ SteamAppId: '3067510' })).toBe(true);
    expect(isSteamLaunch({ SteamAppId: '3067520' })).toBe(false);
  });

  it("is found by its manifest's folder, Ultima IV; a library with only Ultima V's has none", () => {
    const lib = temp();
    mkdirSync(join(lib, 'steamapps', 'common', 'Ultima IV'), { recursive: true });
    mkdirSync(join(lib, 'steamapps', 'common', 'Ultima V'), { recursive: true });
    const manifest = (id: number, dir: string) => `"AppState"\n{\n\t"appid"\t\t"${id}"\n\t"installdir"\t\t"${dir}"\n}\n`;
    const read = (p: string): string | null => (existsSync(p) ? readFileSync(p, 'utf8') : null);
    writeFileSync(join(lib, 'steamapps', 'appmanifest_3067520.acf'), manifest(3067520, 'Ultima V'));
    expect(findGame([lib], read, existsSync)).toBeNull();
    writeFileSync(join(lib, 'steamapps', 'appmanifest_3067510.acf'), manifest(ULTIMA4, 'Ultima IV'));
    expect(findGame([lib], read, existsSync)).toEqual({ library: lib, folder: join(lib, 'steamapps', 'common', 'Ultima IV') });
  });
});

describe("a Steam launch's saves", () => {
  it("are kept in the game's folder under ultima4-sp/<account>, one GAME.SAV a key, read back as written", () => {
    const game = temp();
    const dir = saveDir(game, '12345');
    expect(dir).toBe(join(game, 'ultima4-sp', '12345'));
    const keys = { 'ultima4.save.1': 'one', 'ultima4.settings': '{"a":1}', 'ultima4.save.party/2': 'two' };
    for (const [k, v] of Object.entries(keys)) expect(writeKey(dir, k, v)).toBe(true);
    expect(loadAll(dir)).toEqual(keys);
    const written = files(game);
    expect(written.length).toBe(3);
    for (const f of written) {
      expect(f.startsWith('ultima4-sp/12345/'), f).toBe(true);
      expect(f.endsWith('/GAME.SAV'), f).toBe(true);
    }
  });

  it("are every one synced by EA's rule, none is the DOS game's, none in the folder's root, and none half written", () => {
    const game = temp();
    const dir = saveDir(game, '7');
    writeKey(dir, 'ultima4.save.1', 'x');
    for (const f of files(game)) {
      expect(synced(f), f).toBe(true);
      expect(DOS_SAVES).not.toContain(f.split('/').pop());
      expect(f.includes('/'), f).toBe(true);
    }
    // The write goes through a temporary file renamed into place, which the rule must not take while it is written.
    expect(synced(relative(game, join(dir, 'k', 'GAME.SAV.tmp')))).toBe(false);
  });
});

describe("the Mac's launch and macOS Sync, on EA's entry for Ultima IV", () => {
  const STR = 1;
  const INT32 = 2;
  const str = (k: string, v: string): KvNode => [STR, k, v];
  const map = (k: string, kids: KvNode[]): KvNode => [0, k, kids];
  // As api.steamcmd.net has 3067510: Windows alone, a DOSBox launch, one cloud rule *.SAV.
  const ea = (): KvNode[] => [
    map('appinfo', [
      [INT32, 'appid', ULTIMA4],
      map('common', [str('name', 'Ultima IV'), str('oslist', 'windows')]),
      map('config', [
        str('installdir', 'Ultima IV'),
        map('launch', [map('0', [str('executable', 'DOSBOX\\Ultima IV.exe'), str('workingdir', 'DOSBOX')])]),
      ]),
      map('ufs', [
        map('savefiles', [
          map('0', [
            str('root', 'gameinstall'),
            str('path', ''),
            str('pattern', '*.SAV'),
            map('platforms', [str('1', 'Windows')]),
            [INT32, 'recursive', 1],
          ]),
        ]),
      ]),
    ]),
  ];

  it('gets the Ultima IV SP launcher as its macOS launch, named Ultima IV Enhanced Edition', () => {
    const { kv, changed } = macPatch(ea(), 'Ultima IV SP.app');
    expect(changed).toBe(true);
    expect(isMacPatched(kv, 'Ultima IV SP.app')).toBe(true);
    const text = JSON.stringify(kv);
    expect(text).toContain('Ultima IV SP.app');
    expect(text).toContain('Ultima IV Enhanced Edition');
    expect(text).not.toMatch(/Ultima V\b|3067520|SAVED\.GAM/);
  });

  it('keeps the one rule, *.SAV, and adds MacOS to it', () => {
    const { kv } = cloudPatch(ea());
    expect(cloudRules(kv)).toEqual(['*.SAV: Windows, MacOS']);
  });
});
