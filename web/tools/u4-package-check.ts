/**
 * u4-package-check.ts (run by CI on each build of the site, and by hand on a desktop build)
 *
 * The packages carry no game file (docs/u4-release-audit.md, section 4.4): every file of a built site (web/dist), of
 * the desktop app's copy of it (desktop/app) or of a built app (an .app, an unpacked build, every file inside an
 * app.asar too) compared byte for byte against every one of Ultima IV's files the developer has - gamedata/ultima4
 * (the Upgrade's folder in it too), gamedata/steam-ultima4, gamedata/other and every zip among them - and any file
 * named as one of the game's own. The player supplies the game; a package that carried any of it would ship it.
 * The one file allowed is the Upgrade's music the site plays (freeware by its readme, credited beside it), as the
 * publication check allows it (u4-publish-check.ts).
 *
 * The game's files are needed only for their fingerprints, which can be taken first and the files then removed, as CI
 * removes them before it builds. Run from web/:
 *
 *   node --import ./tools/node-ts.mjs tools/u4-package-check.ts --prints=<file>          (take the fingerprints)
 *   node --import ./tools/node-ts.mjs tools/u4-package-check.ts [--against=<file>] <dir or .asar>...
 *
 * Without --against it reads ../gamedata itself. Exits 1 when a package holds a game file, 2 when it cannot run (no
 * game files and no fingerprints, a path that is not there).
 */

import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readZip } from '../src/install/zip.ts';

export interface GameFile {
  /** Where it is, from gamedata (a zip's entries after the zip's own path and a `!`). */
  name: string;
  bytes: Uint8Array;
}

/** The game's files by fingerprint, and the game's own file names (upper case), as kept between runs. */
export interface Prints {
  bytes: Record<string, string>;
  names: string[];
}

export interface Find {
  path: string;
  why: 'bytes' | 'name';
  /** The game file it is, or bears the name of. */
  game: string;
}

/** Package files allowed though they are one of the files here: the path's end, and why. */
export const ALLOWED: Record<string, string> = {
  'u4music/LARGE.XMI': 'the Ultima 4 Upgrade’s music, freeware by its readme, with its credits in u4music/README.txt',
};

const sha256 = (b: Uint8Array): string => createHash('sha256').update(b).digest('hex');

/** Every file under `dir`, as [path from `dir` joined by `/`, full path]. */
function walk(dir: string, rel = ''): [string, string][] {
  return readdirSync(join(dir, rel)).flatMap((n): [string, string][] => {
    const r = rel ? `${rel}/${n}` : n;
    const full = join(dir, r);
    return statSync(full).isDirectory() ? walk(dir, r) : [[r, full]];
  });
}

/** The game's files under `gamedata`: the two copies' and the other editions', and every zip's entries among them. */
export async function gameFiles(gamedata: string): Promise<GameFile[]> {
  const out: GameFile[] = [];
  const zips: [string, string][] = [];
  for (const dir of ['ultima4', 'steam-ultima4', 'other']) {
    if (!existsSync(join(gamedata, dir))) continue;
    for (const [rel, full] of walk(join(gamedata, dir))) {
      out.push({ name: `${dir}/${rel}`, bytes: new Uint8Array(readFileSync(full)) });
      if (/\.zip$/i.test(rel)) zips.push([`${dir}/${rel}`, full]);
    }
  }
  for (const n of readdirSync(gamedata)) if (/^Ultima_IV.*\.zip$/i.test(n)) zips.push([n, join(gamedata, n)]);
  for (const [name, full] of zips)
    for (const e of await readZip(new Uint8Array(readFileSync(full)))) out.push({ name: `${name}!${e.path}`, bytes: e.data });
  return out;
}

/**
 * The fingerprints of `files` (an empty file is no fingerprint: any package may hold one) and the names of the game's
 * own files: those at the copies' roots and in the Upgrade's folder, but a readme's.
 */
export function gamePrints(files: GameFile[]): Prints {
  const bytes: Record<string, string> = {};
  const names = new Set<string>();
  for (const f of files) {
    if (f.bytes.length > 0) bytes[sha256(f.bytes)] ??= f.name;
    if (/^(ultima4|steam-ultima4|ultima4\/upgrade)\/[^/]+$/.test(f.name)) {
      const base = basename(f.name).toUpperCase();
      if (!/^(README|RUN)\./.test(base)) names.add(base);
    }
  }
  return { bytes, names: [...names].sort() };
}

/** What of `files` is one of the game's: by its bytes, or by its name; the allowed (ALLOWED) left out. */
export function checkPackage(files: Iterable<{ path: string; bytes: Uint8Array }>, prints: Prints): Find[] {
  const names = new Set(prints.names);
  const finds: Find[] = [];
  for (const f of files) {
    if (Object.keys(ALLOWED).some((end) => f.path === end || f.path.endsWith(`/${end}`))) continue;
    const game = f.bytes.length > 0 ? prints.bytes[sha256(f.bytes)] : undefined;
    if (game) finds.push({ path: f.path, why: 'bytes', game });
    else {
      const base = basename(f.path).toUpperCase();
      if (names.has(base)) finds.push({ path: f.path, why: 'name', game: base });
    }
  }
  return finds;
}

/** An asar archive's files (@electron/asar, from the desktop app's packages), as [path inside it, bytes]. */
function asarFiles(archive: string): { path: string; bytes: Uint8Array }[] {
  const req = createRequire(fileURLToPath(new URL('../../desktop/package.json', import.meta.url)));
  const asar = req('@electron/asar') as {
    listPackage(a: string, o: { isPack: boolean }): string[];
    statFile(a: string, f: string, follow?: boolean): { files?: unknown; link?: string; unpacked?: boolean };
    extractFile(a: string, f: string): Buffer;
  };
  const out: { path: string; bytes: Uint8Array }[] = [];
  for (const entry of asar.listPackage(archive, { isPack: false })) {
    const f = entry.replace(/^[\\/]+/, '');
    const st = asar.statFile(archive, f, false);
    // Folders and links are not files; an unpacked file lies beside the archive, where the walk reads it.
    if ('files' in st || 'link' in st || st.unpacked) continue;
    out.push({ path: f.replaceAll('\\', '/'), bytes: new Uint8Array(asar.extractFile(archive, f)) });
  }
  return out;
}

/** Every file of a package at `path` (a folder, or an .asar): its paths from there, an archive's files inside it. */
export function* packageFiles(path: string): Generator<{ path: string; bytes: Uint8Array }> {
  const entries: [string, string][] = statSync(path).isDirectory() ? walk(path) : [[basename(path), path]];
  for (const [rel, full] of entries) {
    yield { path: rel, bytes: new Uint8Array(readFileSync(full)) };
    if (/\.asar$/i.test(rel)) for (const f of asarFiles(full)) yield { path: `${rel}/${f.path}`, bytes: f.bytes };
  }
  // An archive given alone: the files it keeps unpacked lie beside it, where a folder's walk would have read them.
  const unpacked = `${path}.unpacked`;
  if (!statSync(path).isDirectory() && existsSync(unpacked))
    for (const [rel, full] of walk(unpacked)) yield { path: `${basename(unpacked)}/${rel}`, bytes: new Uint8Array(readFileSync(full)) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2).filter((a) => a !== '--');
  const arg = (name: string): string | undefined => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
  const targets = args.filter((a) => !a.startsWith('--'));
  const stop = (message: string): never => {
    console.error(`u4-package-check: ${message}`);
    process.exit(2);
  };
  const gamedata = fileURLToPath(new URL('../../gamedata', import.meta.url));
  const fromGame = async (): Promise<Prints> => {
    if (!existsSync(join(gamedata, 'ultima4', 'AVATAR.EXE'))) stop(`no fingerprints given, and no game files in ${gamedata}`);
    return gamePrints(await gameFiles(gamedata));
  };
  try {
    const out = arg('prints');
    if (out) {
      const prints = await fromGame();
      writeFileSync(out, JSON.stringify(prints));
      console.log(`u4-package-check: ${Object.keys(prints.bytes).length} fingerprints and ${prints.names.length} names in ${out}`);
      if (targets.length === 0) process.exit(0);
    }
    const against = arg('against');
    if (targets.length === 0) stop('nothing to check: name a folder or an .asar');
    const prints = against ? (JSON.parse(readFileSync(against, 'utf8')) as Prints) : await fromGame();
    let found = 0;
    for (const t of targets) {
      if (!existsSync(t)) stop(`${t} is not there`);
      let count = 0;
      const finds = checkPackage(
        (function* () {
          for (const f of packageFiles(t)) {
            count++;
            yield f;
          }
        })(),
        prints,
      );
      for (const f of finds) console.log(`${t}: ${f.path} is ${f.why === 'bytes' ? 'the game’s' : 'named as the game’s'} ${f.game}`);
      console.log(
        `u4-package-check: ${t}: ${count} files, ${finds.length === 0 ? 'none of them the game’s' : `${finds.length} of the game’s`}`,
      );
      found += finds.length;
    }
    process.exit(found > 0 ? 1 : 0);
  } catch (e) {
    // Fingerprints or a package that will not read: no check was made, which is not a find.
    stop(e instanceof Error ? e.message : String(e));
  }
}
