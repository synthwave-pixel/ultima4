/**
 * u4data.ts
 *
 * Development only: serves the developer's Ultima IV (../gamedata/ultima4, its upgrade/ folder as UPGRADE/<name>) at
 * /gamedata-u4/, with an index at /gamedata-u4/index.json, for the Ultima IV pages while the game itself still starts
 * Ultima V (the cut-over plan). Never part of a production build.
 */

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';

const U4 = fileURLToPath(new URL('../../../gamedata/ultima4', import.meta.url));

export function devU4Data(): Plugin {
  return {
    name: 'dev-gamedata-u4',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/gamedata-u4/', (req, res, next) => {
        const name = decodeURIComponent((req.url ?? '/').slice(1).split('?')[0]);
        try {
          if (name === 'index.json') {
            const files = readdirSync(U4).filter((f) => statSync(join(U4, f)).isFile());
            const upgrade = join(U4, 'upgrade');
            if (existsSync(upgrade)) for (const f of readdirSync(upgrade)) files.push(`UPGRADE/${f}`);
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify(files));
            return;
          }
          if (name.includes('..')) return next();
          const path = name.startsWith('UPGRADE/') ? join(U4, 'upgrade', name.slice(8)) : join(U4, name);
          res.setHeader('Content-Type', 'application/octet-stream');
          res.end(readFileSync(path));
        } catch {
          next();
        }
      });
    },
  };
}
