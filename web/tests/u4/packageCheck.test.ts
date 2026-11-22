import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { checkPackage, gamePrints, packageFiles, type Prints } from '../../tools/u4-package-check.ts';

/**
 * The package check (tools/u4-package-check.ts) on made-up files: a package holding a game file's bytes, or a file
 * named as one, is found; one byte changed, an empty file and the allowed music are not.
 */

const enc = (s: string): Uint8Array => new TextEncoder().encode(s);
const GAME = [
  { name: 'ultima4/AVATAR.EXE', bytes: enc('MZ made-up program') },
  { name: 'ultima4/WORLD.MAP', bytes: enc('a made-up map of a made-up world') },
  { name: 'ultima4/upgrade/LARGE.XMI', bytes: enc('made-up music') },
  { name: 'ultima4/README.TXT', bytes: enc('a readme') },
  { name: 'ultima4/EMPTY.DAT', bytes: new Uint8Array(0) },
  { name: 'other/disk.d64', bytes: enc('a made-up disk image') },
  { name: 'Ultima_IV.zip!ultima4/TOWN.TLK', bytes: enc('made-up words of a made-up town') },
];
const prints = gamePrints(GAME);

const temps: string[] = [];
afterAll(() => {
  for (const d of temps) rmSync(d, { recursive: true, force: true });
});

describe('the package check', () => {
  it("finds a file that is one of the game's, wherever it is and whatever its name", () => {
    const finds = checkPackage(
      [
        { path: 'assets/map.bin', bytes: enc('a made-up map of a made-up world') },
        { path: 'disk.bin', bytes: enc('a made-up disk image') },
        { path: 'town', bytes: enc('made-up words of a made-up town') },
      ],
      prints,
    );
    expect(finds).toEqual([
      { path: 'assets/map.bin', why: 'bytes', game: 'ultima4/WORLD.MAP' },
      { path: 'disk.bin', why: 'bytes', game: 'other/disk.d64' },
      { path: 'town', why: 'bytes', game: 'Ultima_IV.zip!ultima4/TOWN.TLK' },
    ]);
  });

  it("finds a file named as one of the game's own, in any case", () => {
    expect(checkPackage([{ path: 'x/avatar.exe', bytes: enc('other bytes') }], prints)).toEqual([
      { path: 'x/avatar.exe', why: 'name', game: 'AVATAR.EXE' },
    ]);
  });

  it("finds nothing in a file one byte off, an empty file, a readme's name, or the Upgrade's music the site plays", () => {
    const map = enc('a made-up map of a made-up world');
    map[3] ^= 1;
    expect(
      checkPackage(
        [
          { path: 'map.bin', bytes: map },
          { path: 'empty', bytes: new Uint8Array(0) },
          { path: 'README.TXT', bytes: enc('ours') },
          { path: 'u4music/LARGE.XMI', bytes: enc('made-up music') },
        ],
        prints,
      ),
    ).toEqual([]);
    // The music anywhere else is the game's file.
    expect(checkPackage([{ path: 'music/x.xmi', bytes: enc('made-up music') }], prints)).toHaveLength(1);
  });

  it('reads a folder whole, an asar inside it too', () => {
    const dir = mkdtempSync(join(tmpdir(), 'u4-pkg-'));
    temps.push(dir);
    mkdirSync(join(dir, 'app', 'sub'), { recursive: true });
    writeFileSync(join(dir, 'app', 'sub', 'a.txt'), 'a');
    writeFileSync(join(dir, 'app', 'b.bin'), 'a made-up map of a made-up world');
    const asarCli = fileURLToPath(new URL('../../../desktop/node_modules/@electron/asar/bin/asar.js', import.meta.url));
    execFileSync(process.execPath, [asarCli, 'pack', join(dir, 'app'), join(dir, 'app.asar')]);
    const paths = [...packageFiles(dir)].map((f) => f.path).sort();
    expect(paths).toEqual(['app.asar', 'app.asar/b.bin', 'app.asar/sub/a.txt', 'app/b.bin', 'app/sub/a.txt']);
    expect(
      checkPackage(packageFiles(dir), prints)
        .map((f) => f.path)
        .sort(),
    ).toEqual(['app.asar/b.bin', 'app/b.bin']);
  });

  it('reads an archive given alone with the files kept unpacked beside it', () => {
    const dir = mkdtempSync(join(tmpdir(), 'u4-pkg-'));
    temps.push(dir);
    mkdirSync(join(dir, 'app'));
    writeFileSync(join(dir, 'app', 'a.txt'), 'a');
    writeFileSync(join(dir, 'app', 'b.bin'), 'a made-up map of a made-up world');
    const asarCli = fileURLToPath(new URL('../../../desktop/node_modules/@electron/asar/bin/asar.js', import.meta.url));
    execFileSync(process.execPath, [asarCli, 'pack', join(dir, 'app'), join(dir, 'app.asar'), '--unpack', '*.bin']);
    const paths = [...packageFiles(join(dir, 'app.asar'))].map((f) => f.path).sort();
    expect(paths).toEqual(['app.asar', 'app.asar.unpacked/b.bin', 'app.asar/a.txt']);
    expect(checkPackage(packageFiles(join(dir, 'app.asar')), prints).map((f) => f.path)).toEqual(['app.asar.unpacked/b.bin']);
  });

  it('keeps its fingerprints in a file, checked against later without the game, and exits 1 on a find', () => {
    const dir = mkdtempSync(join(tmpdir(), 'u4-pkg-'));
    temps.push(dir);
    const file = join(dir, 'prints.json');
    writeFileSync(file, JSON.stringify(prints));
    expect(JSON.parse(readFileSync(file, 'utf8')) as Prints).toEqual(prints);
    mkdirSync(join(dir, 'clean'));
    writeFileSync(join(dir, 'clean', 'index.html'), '<p>ours</p>');
    mkdirSync(join(dir, 'dirty'));
    writeFileSync(join(dir, 'dirty', 'WORLD.MAP'), 'a made-up map of a made-up world');
    const tool = fileURLToPath(new URL('../../tools/u4-package-check.ts', import.meta.url));
    const web = fileURLToPath(new URL('../..', import.meta.url));
    const run = (target: string) =>
      spawnSync(process.execPath, ['--import', './tools/node-ts.mjs', tool, `--against=${file}`, target], { cwd: web, encoding: 'utf8' });
    expect(run(join(dir, 'clean')).status).toBe(0);
    const dirty = run(join(dir, 'dirty'));
    expect(dirty.status).toBe(1);
    expect(dirty.stdout).toContain('WORLD.MAP is the game’s ultima4/WORLD.MAP');
    expect(run(join(dir, 'nowhere')).status).toBe(2);
    // Fingerprints it cannot read are no check at all: it cannot run, which is not a find.
    writeFileSync(join(dir, 'broken.json'), '{ not json');
    const broken = spawnSync(
      process.execPath,
      ['--import', './tools/node-ts.mjs', tool, `--against=${join(dir, 'broken.json')}`, join(dir, 'clean')],
      {
        cwd: web,
        encoding: 'utf8',
      },
    );
    expect(broken.status).toBe(2);
  });
});
