import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/**
 * The pilot's server (tools/pilot/u4/serve.mjs) keeps a grid run's story moments (the owner's, 2026-12-16): each the
 * game's export, posted by bot.moment, written to <moments>/<run>/<name>.json - showcase4/full/ at the repository's
 * root, or MOMENTS_DIR here.
 */

const PORT = 5398;
const url = `http://127.0.0.1:${PORT}`;
let server: ChildProcess;
let dir: string;
let keepDir: string;

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'u4-moments-'));
  keepDir = mkdtempSync(join(tmpdir(), 'u4-kept-'));
  server = spawn(process.execPath, [new URL('../../tools/pilot/u4/serve.mjs', import.meta.url).pathname], {
    env: { ...process.env, PORT: String(PORT), MOMENTS_DIR: dir, KEEP_DIR: keepDir },
    stdio: 'ignore',
  });
  for (let n = 0; n < 50; n++) {
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('serve.mjs did not start');
});

afterAll(() => {
  server?.kill();
  rmSync(dir, { recursive: true, force: true });
  rmSync(keepDir, { recursive: true, force: true });
});

describe("the pilot's story moments", () => {
  it("writes a moment to its run's folder", async () => {
    const body = '{"game":"ultima4","save":"AAAA"}';
    const res = await fetch(`${url}/moment?run=8-apple2e&name=shrine-honesty-2`, { method: 'POST', body });
    expect(await res.text()).toBe('kept');
    expect(readFileSync(join(dir, '8-apple2e', 'shrine-honesty-2.json'), 'utf8')).toBe(body);
  });

  it('reads a moment back for a run taken up from it (the Abyss compared, 2026-12-17); none is a 404', async () => {
    const body = '{"game":"ultima4","save":"BBBB"}';
    await fetch(`${url}/moment?run=6-apple2&name=abyss-mouth`, { method: 'POST', body });
    const res = await fetch(`${url}/moment?run=6-apple2&name=abyss-mouth`);
    expect([res.status, await res.text()]).toEqual([200, body]);
    expect((await fetch(`${url}/moment?run=6-apple2&name=none`)).status).toBe(404);
  });

  it('keeps a run or name to plain characters, nothing written outside the folder', async () => {
    await fetch(`${url}/moment?run=../../x&name=../y`, { method: 'POST', body: '{}' });
    expect(existsSync(join(dir, 'x', 'y.json'))).toBe(true);
    expect(existsSync(join(dir, '..', 'x'))).toBe(false);
  });

  it("keeps a run's saves and log in KEEP_DIR where it is set (a run served from another checkout)", async () => {
    await fetch(`${url}/keep?name=save-g8-tour`, { method: 'POST', body: '{"a":1}' });
    expect(readFileSync(join(keepDir, 'save-g8-tour.json'), 'utf8')).toBe('{"a":1}');
    expect(await (await fetch(`${url}/keep?name=save-g8-tour`)).text()).toBe('{"a":1}');
  });
});
