/**
 * known4.ts
 *
 * Writes src/u4/install/known.ts: the fingerprint (size and CRC-32) of each file the port reads from MS-DOS
 * Ultima IV, as GOG's copy (v1.01 data) and Steam's (v1.00 data) have it - both, where they differ. Fingerprints, not
 * the files: nothing of the game is in them. Run, with both copies in ../gamedata (gamedata/README.md):
 *
 *   npm run known4
 */

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fingerprint } from '../../src/install/gameFiles.ts';
import { REQUIRED_U4 } from '../../src/u4/install/spec.ts';

const COPIES = ['ultima4', 'steam-ultima4'].map((c) => fileURLToPath(new URL(`../../../gamedata/${c}`, import.meta.url)));
const OUT = fileURLToPath(new URL('../../src/u4/install/known.ts', import.meta.url));

const lines = REQUIRED_U4.map((name) => {
  const prints: string[] = [];
  for (const copy of COPIES) {
    const file = join(copy, name);
    if (!existsSync(file)) continue;
    const p = fingerprint(new Uint8Array(readFileSync(file)));
    if (!prints.includes(p)) prints.push(p);
  }
  if (prints.length === 0) throw new Error(`${name} is in neither copy`);
  return `  '${name}': [${prints.map((p) => `'${p}'`).join(', ')}],`;
});

writeFileSync(
  OUT,
  `/**
 * known.ts - written by tools/install/known4.ts (npm run known4); not edited by hand.
 *
 * Each Ultima IV file the port reads, as the known copies have it (GOG's v1.01 and Steam's v1.00): its size and
 * CRC-32 (install/gameFiles.ts fingerprint). A file that is none of these is told of when it is installed - edited,
 * or damaged - and installed all the same if the player says so.
 */

export const KNOWN_U4: Record<string, string[]> = {
${lines.join('\n')}
};
`,
);
console.log(`${REQUIRED_U4.length} files written to ${OUT}`);
