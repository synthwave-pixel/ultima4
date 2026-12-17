// Beside Ultima IV's pilot (bot.js), on port 5199: the bot served as it is on disk, outside the dev server - whose
// module graph takes in a script fetched through it, so that an edit to the bot would reload the game mid-run - and the
// run's keeping: `bot.keep(name)` and `bot.keepLog()` post the saved game and the run's log here, to
// screenshots/u4-pilot/<name>.json at the repository's root (ignored by git), and `bot.fetchKept(name)` reads one back.
// `node web/tools/pilot/u4/serve.mjs` from anywhere (`PORT=5293 node ...` for another port beside a run on 5199).
// A grid run's story moments (`bot.moment(name)`, the owner's, 2026-12-16) go to showcase4/full/<run>/<name>.json at the
// repository's root (ignored by git; MOMENTS_DIR for another folder): each the game's export, imported as a showcase is.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
// KEEP_DIR (and MOMENTS_DIR) for a run served from another checkout, its keeping in the main one's folders.
const out = process.env.KEEP_DIR || path.resolve(here, '../../../../screenshots/u4-pilot');
fs.mkdirSync(out, { recursive: true });
const moments = process.env.MOMENTS_DIR || path.resolve(here, '../../../../showcase4/full');
/** A run's or a moment's name as a folder's or a file's: letters, digits, _ and - alone. */
const plain = (s, or) => (s || '').replace(/[^\w-]/g, '') || or;
const PORT = Number(process.env.PORT) || 5199;

http
  .createServer((req, res) => {
    // The dev server's page alone (this machine's), not any site.
    const origin = req.headers.origin ?? '';
    if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Headers', '*');
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }
    const url = new URL(req.url, 'http://x');
    const name = (url.searchParams.get('name') || 'kept').replace(/[^\w.-]/g, '');
    if (url.pathname === '/bot.js') {
      res.setHeader('Content-Type', 'text/javascript');
      res.setHeader('Cache-Control', 'no-store');
      res.end(fs.readFileSync(path.join(here, 'bot.js')));
      return;
    }
    if (url.pathname === '/moment' && req.method === 'POST') {
      const dir = path.join(moments, plain(url.searchParams.get('run'), 'run'));
      const file = path.join(dir, `${plain(url.searchParams.get('name'), 'moment')}.json`);
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', () => {
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(file, Buffer.concat(chunks));
        res.end('kept');
      });
      return;
    }
    // A moment read back (the Abyss compared, 2026-12-17: a run taken up from its mouth's save, bot.abyssRun).
    if (url.pathname === '/moment') {
      const file = path.join(moments, plain(url.searchParams.get('run'), 'run'), `${plain(url.searchParams.get('name'), 'moment')}.json`);
      if (!fs.existsSync(file)) {
        res.writeHead(404);
        res.end('');
        return;
      }
      res.setHeader('Content-Type', 'application/json');
      res.end(fs.readFileSync(file));
      return;
    }
    if (url.pathname === '/keep' && req.method === 'POST') {
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', () => {
        fs.writeFileSync(path.join(out, `${name}.json`), Buffer.concat(chunks));
        res.end('kept');
      });
      return;
    }
    if (url.pathname === '/keep') {
      const file = path.join(out, `${name}.json`);
      if (!fs.existsSync(file)) {
        res.writeHead(404);
        res.end('');
        return;
      }
      res.setHeader('Content-Type', 'application/json');
      res.end(fs.readFileSync(file));
      return;
    }
    res.end('ok');
  })
  .listen(PORT, '127.0.0.1', () => console.log(`Ultima IV's pilot: the bot and its keeping on http://localhost:${PORT}, kept to ${out}`));
