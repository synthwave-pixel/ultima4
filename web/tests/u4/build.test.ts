import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { withoutUltima5Music } from '../../tools/dev/u4build.ts';

/**
 * Ultima IV's build (vite.config.ts): Ultima V's music - its sixteen tunes and their renders in public/music, kept in
 * the tree for clean merges from ultima5 - left out of what is built, the rest of public/ (the effects, Ultima IV's
 * own music) kept.
 */

let out = '';
afterEach(() => rmSync(out, { recursive: true, force: true }));

describe('Ultima IV’s build', () => {
  it('leaves Ultima V’s music out, and keeps the effects and Ultima IV’s own music', async () => {
    out = mkdtempSync(join(tmpdir(), 'u4build-'));
    for (const dir of ['music/remastered', 'sfx', 'u4music/remastered']) mkdirSync(join(out, dir), { recursive: true });
    writeFileSync(join(out, 'music', 'BRITLAND.XMI'), 'x');
    writeFileSync(join(out, 'music', 'remastered', 'BRITLAND.0000abcd.ogg'), 'x');
    writeFileSync(join(out, 'sfx', 'classical.0000abcd.ogg'), 'x');
    writeFileSync(join(out, 'u4music', 'remastered', 'TOWNS.0000abcd.ogg'), 'x');
    const plugin = withoutUltima5Music();
    expect(plugin.apply).toBe('build');
    await plugin.prune(out);
    expect(existsSync(join(out, 'music'))).toBe(false);
    expect(existsSync(join(out, 'sfx', 'classical.0000abcd.ogg'))).toBe(true);
    expect(existsSync(join(out, 'u4music', 'remastered', 'TOWNS.0000abcd.ogg'))).toBe(true);
  });
});
