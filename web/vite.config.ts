import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { devU4Data } from './tools/dev/u4data.ts';
import { withoutUltima5Music } from './tools/dev/u4build.ts';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import basicSsl from '@vitejs/plugin-basic-ssl';
import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { configDefaults } from 'vitest/config';

/** The developer's own copy of the DOS files, for the tests and the dev server (gamedata/README.md). */
const GAMEDATA = fileURLToPath(new URL('../gamedata/ultima5', import.meta.url));
/** The developer's own copy of Ultima IV, for its tests (`npm run test:u4`; gamedata/README.md). */
const GAMEDATA_U4 = fileURLToPath(new URL('../gamedata/ultima4', import.meta.url));

/** /debug in development: the debug index (debug.html), its query kept - rather than the game, the server's fallback. */
function debugIndex(): Plugin {
  return {
    name: 'debug-index',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const m = /^\/debug\/?(\?.*)?$/.exec(req.url ?? '');
        if (!m) return next();
        res.statusCode = 302;
        res.setHeader('Location', `/debug.html${m[1] ?? ''}`);
        res.end();
      });
    },
  };
}

/** The Ultima IV files the dev server's scan gives (the tests read their own: GAMEDATA, U4_GAMEDATA). */
const SCAN_DATA = fileURLToPath(new URL('../gamedata/ultima4', import.meta.url));
const UPGRADE_FILE = /\.(EGA|VGA|PAL|XMI)$/i;

/**
 * Development only: serves ../gamedata/ultima4 at /gamedata/, with an index at /gamedata/index.json, for the installer's Scan for game
 * files... (install/sources.ts webCopy): the game the app starts. Never part of a production build.
 */
function devGameData(): Plugin {
  return {
    name: 'dev-gamedata',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/gamedata/', (req, res, next) => {
        const name = decodeURIComponent((req.url ?? '/').slice(1).split('?')[0]);
        try {
          if (name === 'index.json') {
            const files = readdirSync(SCAN_DATA).filter((f) => statSync(join(SCAN_DATA, f)).isFile());
            // The Upgrade's pictures, palettes and music, from its folder (u4/install/spec.ts keeps them).
            const upgrade = join(SCAN_DATA, 'upgrade');
            if (existsSync(upgrade)) for (const f of readdirSync(upgrade)) if (UPGRADE_FILE.test(f)) files.push(`upgrade/${f}`);
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify(files));
            return;
          }
          if (name.includes('..') || (name.includes('/') && !(/^upgrade\/[^/]+$/.test(name) && UPGRADE_FILE.test(name)))) return next();
          res.setHeader('Content-Type', 'application/octet-stream');
          res.end(readFileSync(join(SCAN_DATA, name)));
        } catch {
          next();
        }
      });
    },
  };
}

/**
 * The tests. The readers and rules run in Node against the developer's own DOS files in ../gamedata/ultima5; without
 * them `npm test` stops at once and says what is needed, rather than passing on a handful. `npm run test:nodata`
 * (--mode nodata) runs those that need none - the files that neither use tests/helpers.ts nor name gamedata - as a
 * checkout without the game (a CI runner) can. `npm run test:u4` (--mode u4) runs Ultima IV's, in tests/u4, against
 * ../gamedata/ultima4 and ../gamedata/steam-ultima4.
 */
function tests(mode: string): string[] {
  const dir = fileURLToPath(new URL('tests', import.meta.url));
  const noData = (sub: string) =>
    readdirSync(join(dir, sub))
      .filter((f) => f.endsWith('.test.ts') && !/helpers|gamedata/i.test(readFileSync(join(dir, sub, f), 'utf8')))
      .map((f) => `tests/${sub ? `${sub}/` : ''}${f}`);
  // And Ultima IV's release pins (its desktop and Android ids, the package check, its pictures and its README's links),
  // which need no game files, so that a checkout without them (a fork's pull request) still sees one moved back.
  if (mode === 'nodata') return [...noData(''), ...noData('u4').filter((f) => /^tests\/u4\/(desktop|packageCheck|release)/.test(f))];
  if (mode === 'u4') {
    if (process.env.VITEST && !existsSync(join(GAMEDATA_U4, 'AVATAR.EXE'))) {
      console.error(
        [
          '',
          `The Ultima IV tests need Ultima IV's DOS files (AVATAR.EXE and the rest) in ${GAMEDATA_U4}`,
          "- the player's own copy, from GOG or Steam; gamedata/README.md says where each goes.",
          '',
        ].join('\n'),
      );
      process.exit(1);
    }
    return ['tests/u4/**/*.test.ts'];
  }
  if (process.env.VITEST && !existsSync(join(GAMEDATA, 'DATA.OVL'))) {
    console.error(
      [
        '',
        `The tests need Ultima V's DOS files (DATA.OVL and the rest) in ${GAMEDATA}`,
        "- the player's own copy, from GOG or the original disks; gamedata/README.md says where each goes.",
        'Without them, `npm run test:nodata` runs the tests that need no game files.',
        '',
      ].join('\n'),
    );
    process.exit(1);
  }
  // Ultima IV's tests too where its files are here (a checkout with only Ultima V's runs Ultima V's).
  return existsSync(join(GAMEDATA_U4, 'AVATAR.EXE')) ? ['tests/**/*.test.ts'] : ['tests/*.test.ts'];
}

/** Ultima V's brand, for Ultima V's tests (tests/brand.ultima5.ts). */
const BRAND_U5 = fileURLToPath(new URL('tests/brand.ultima5.ts', import.meta.url));

/**
 * Ultima V's tests that pin what this repository changes on purpose, left out of its runs: the desktop app's names and
 * ids (desktop/brand.cjs) are Ultima IV's here, which tests/u4/desktopBrand.test.ts pins; ultima5 runs them.
 */
const NOT_HERE = ['tests/desktopBrand.ultima5.test.ts'];

/** The tests by game: Ultima V's (all but tests/u4) and Ultima IV's; a game with none is left out. */
function split(globs: string[]): [string, string[]][] {
  const u4 = globs.filter((g) => g.startsWith('tests/u4'));
  const u5 = globs.flatMap((g) => (g === 'tests/**/*.test.ts' ? ['tests/*.test.ts'] : g.startsWith('tests/u4') ? [] : [g]));
  if (globs.includes('tests/**/*.test.ts')) u4.push('tests/u4/**/*.test.ts');
  return (
    [
      ['ultima5', u5],
      ['ultima4', u4],
    ] as [string, string[]][]
  ).filter(([, g]) => g.length > 0);
}

export default defineConfig(({ mode }) => ({
  // VITE_BASE lets a deployment under a sub-path (GitHub Pages) prefix asset URLs.
  base: process.env.VITE_BASE ?? '/',
  plugins: [
    devGameData(),
    devU4Data(),
    // Ultima V's music (public/music) left out of Ultima IV's build (tools/dev/u4build.ts).
    withoutUltima5Music(),
    debugIndex(),
    // `npm run dev:https`: the dev server over HTTPS, on a certificate of its own making (the browser warns once), so
    // another device on the network has what only a secure page may use - the clipboard (Copy to clipboard).
    { ...basicSsl(), apply: (_, env) => env.command === 'serve' && env.mode === 'https' },
    // An installable app that works offline. The game files are the player's
    // own and live in IndexedDB, not in the precache.
    VitePWA({
      registerType: 'prompt',
      manifest: {
        name: 'Ultima IV',
        short_name: 'Ultima IV',
        description: 'Ultima IV: Quest of the Avatar, on a new engine, with your own copy of the game',
        display: 'standalone',
        orientation: 'landscape',
        background_color: '#000000',
        theme_color: '#000000',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // The music (some 60 MB) is not fetched with the page: each tune is fetched the first time it plays, then kept
        // (runtimeCaching below). The XMI files are only the render's source (tools/music). The effects are: the three
        // suites (some 5 MB, tools/sfx/render.ts) are fetched with the page, so an effect never waits on the network and
        // changing the Sound never needs it.
        globPatterns: ['**/*.{js,css,html,png,gif,jpg,svg,wav,json,webmanifest,ttf,otf}', 'sfx/*.ogg'],
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
        globIgnores: [
          // A shared link's picture (index.html og:image), for the sites that show it, not the game.
          'share.jpg',
          'tiles.html',
          'deltas.html',
          'grass.html',
          'appearance.html',
          'sounds.html',
          'pictures.html',
          'dungeon.html',
          'frames.html',
          'mapcells.html',
          'runes.html',
          'controllers.html',
          'debug.html',
          'assets/tiles-*.js',
          'assets/deltas-*.js',
          'assets/grass-*.js',
          'assets/appearance-*.js',
          'assets/sounds-*.js',
          'assets/pictures-*.js',
          'assets/dungeon-*.js',
          'assets/mapcells-*.js',
          'assets/runes-*.js',
          'assets/controllers-*.js',
          'assets/debug-*.js',
        ],
        runtimeCaching: [
          {
            // A file is named for what it holds (BRITLAND.3fa9c01d.ogg: tools/music/render.ts), so a tune rendered again
            // is a new URL and never the old one kept; the old entries age out.
            urlPattern: /\/music\/[a-z]+\/[A-Z0-9]+\.[0-9a-f]{8}\.ogg$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'music',
              expiration: { maxEntries: 160, maxAgeSeconds: 90 * 24 * 60 * 60 },
              rangeRequests: true,
            },
          },
          {
            // Ultima IV's (tools/music/u4render.ts), named the same way.
            urlPattern: /\/u4music\/[a-z]+\/[A-Z0-9]+\.[0-9a-f]{8}\.ogg$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'u4music',
              expiration: { maxEntries: 80, maxAgeSeconds: 90 * 24 * 60 * 60 },
              rangeRequests: true,
            },
          },
        ],
        navigateFallbackDenylist: [
          /\/flatpak\//,
          /\/(tiles|deltas|grass|appearance|sounds|pictures|dungeon|frames|mapcells|runes|controllers|debug)\.html(\?|$)/,
        ],
      },
    }),
  ],
  // Open on the local network (--host), so a phone or another machine can play the dev build.
  server: { port: 5173, host: true },
  build: {
    target: 'es2022',
    // The game, and the test pages (tiles, deltas, grass, appearance, sounds, pictures, dungeon, frames, mapcells, runes, controllers) and their index (debug), which nothing links to.
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('index.html', import.meta.url)),
        tiles: fileURLToPath(new URL('tiles.html', import.meta.url)),
        deltas: fileURLToPath(new URL('deltas.html', import.meta.url)),
        grass: fileURLToPath(new URL('grass.html', import.meta.url)),
        appearance: fileURLToPath(new URL('appearance.html', import.meta.url)),
        sounds: fileURLToPath(new URL('sounds.html', import.meta.url)),
        pictures: fileURLToPath(new URL('pictures.html', import.meta.url)),
        dungeon: fileURLToPath(new URL('dungeon.html', import.meta.url)),
        frames: fileURLToPath(new URL('frames.html', import.meta.url)),
        mapcells: fileURLToPath(new URL('mapcells.html', import.meta.url)),
        runes: fileURLToPath(new URL('runes.html', import.meta.url)),
        controllers: fileURLToPath(new URL('controllers.html', import.meta.url)),
        debug: fileURLToPath(new URL('debug.html', import.meta.url)),
      },
    },
  },
  test: {
    environment: 'node',
    // A CI runner's few cores run many test files at once, and the heavier drawing tests overrun the 5 s default there.
    testTimeout: process.env.CI ? 30000 : 5000,
    // Two projects: Ultima V's tests, which come down from ultima5 unchanged, see Ultima V's brand (tests/
    // brand.ultima5.ts in brand.ts's place: its keys, its name, its repository); Ultima IV's see the app's own.
    projects: [
      ...split(tests(mode)).map(([name, include]) => ({
        extends: true as const,
        test: { name, include, ...(name === 'ultima5' ? { exclude: [...configDefaults.exclude, ...NOT_HERE] } : {}) },
        ...(name === 'ultima5' ? { resolve: { alias: [{ find: /^(?:\.{1,2}\/)+(?:src\/)?brand\.ts$/, replacement: BRAND_U5 }] } } : {}),
      })),
    ],
  },
}));
