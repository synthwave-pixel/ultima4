/**
 * karma-report.ts
 *
 * A save's karma worked out in full (the spec's "The report"), so a save a player sends in answers "why isn't Honor
 * 99?" on its own: per virtue, Classic's number and the new meter, each pool's raw, offer, bar, fill and surplus, the
 * debt's entries, every source done or open with its amount, and the counters; then the flags for what cannot happen
 * (what the saved record holds that restoring it drops, an unknown source id, actions outside -33..37, a meter over
 * 99, a chest debt over 3 a chest counted). Run
 * from web/ with Ultima IV's files in gamedata/ultima4:
 *
 *   node --import ./tools/node-ts.mjs tools/u4/karma-report.ts <save.json>
 *
 * It reads the record as saved (no rules applied), so it shows what the save holds. Exits 1 when it flags anything,
 * 2 when it cannot run.
 */

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GameFiles } from '../../src/data/files.ts';
import { fromBase64 } from '../../src/game/saveCodec.ts';
import { loadU4Data, type U4Data } from '../../src/u4/game/data.ts';
import { karmaFlags, virtueWorking } from '../../src/u4/game/karma/report.ts';
import { newKarmaRecord, startsForClass, validKarmaRecord } from '../../src/u4/game/karma/record.ts';
import { buildSources } from '../../src/u4/game/karma/sources.ts';
import { parseU4 } from '../../src/u4/game/saves.ts';
import { readParty } from '../../src/u4/state/party.ts';

/** The report on a save's text, and the flags it ends with (`parseU4` throws, with its reason, on what is no save). */
export function karmaCheck(saveJson: string, data: U4Data): { text: string; flags: string[] } {
  const d = parseU4(saveJson);
  const s = readParty(fromBase64(d.save));
  const cls = s.members[0].cls;
  // As restoreU4 reads it: the saved record as far as it is sound, a save from before it an empty one.
  // What the save holds that restoring it would drop (a negative earned, a debt entry under 0), flagged as saved.
  const faults: string[] = [];
  const rec = validKarmaRecord(d.karma, () => newKarmaRecord(startsForClass(cls), s.karma), faults);
  const src = buildSources(data);
  const names = data.exe.names.slice(151, 159);
  const classic = rec.live === 'classic' ? s.karma : rec.classic;
  const out = [`Karma record: ${rec.live === 'classic' ? "Classic's numbers live" : "the model's meters live"}, Avatar ${names[cls]}.`, ''];
  for (let v = 0; v < 8; v++) out.push(...virtueWorking(rec, src, v, cls, names[v], classic[v], true), '');
  const flags = [...faults.map((f) => `saved record: ${f}`), ...karmaFlags(rec, src, cls, names)];
  out.push(flags.length ? `Flags:\n${flags.map((f) => `  ${f}`).join('\n')}` : 'Flags: none.');
  return { text: out.join('\n'), flags };
}

/** The report on a save's text. */
export const karmaReport = (saveJson: string, data: U4Data): string => karmaCheck(saveJson, data).text;

/** Ultima IV's files at the top of gamedata/ultima4. */
function gameData(): U4Data {
  const dir = fileURLToPath(new URL('../../../gamedata/ultima4', import.meta.url));
  if (!existsSync(join(dir, 'AVATAR.EXE'))) {
    console.error(`The report needs Ultima IV's files in ${dir} (gamedata/README.md).`);
    process.exit(2);
  }
  const files = readdirSync(dir)
    .filter((f) => statSync(join(dir, f)).isFile())
    .map((f) => [f, new Uint8Array(readFileSync(join(dir, f)))] as [string, Uint8Array]);
  return loadU4Data(new GameFiles(files));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1].replace(/^file:\/\//, '')) {
  const path = process.argv[2];
  if (!path) {
    console.error('usage: node --import ./tools/node-ts.mjs tools/u4/karma-report.ts <save.json>');
    process.exit(2);
  }
  let r: { text: string; flags: string[] };
  try {
    r = karmaCheck(readFileSync(path, 'utf8'), gameData());
  } catch (e) {
    console.error(`${path}: ${(e as Error).message}`);
    process.exit(2);
  }
  console.log(r.text);
  process.exit(r.flags.length ? 1 : 0);
}
