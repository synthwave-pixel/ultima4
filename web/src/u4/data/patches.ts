/**
 * patches.ts
 *
 * Small fixes to the player's data files, applied as they are read: a few bytes each, each saying what it fixes.
 *
 * V101 is Origin's own v1.01 (GOG's copy has it, with FIXES.TXT listing it); Steam sells v1.00, so its players get
 * the same game only by these. A file is patched only where every one of its patched bytes holds either the v1.00 or
 * the v1.01 value; a file with any other value there is one neither version shipped (a mod's, installed with the
 * player's say-so), and is left exactly as it is.
 */

import type { GameFiles } from '../../data/files.ts';

export interface Patch {
  file: string;
  offset: number;
  from: number;
  to: number;
  why: string;
}

export const V101: readonly Patch[] = [
  { file: 'COVE.TLK', offset: 4032, from: 0x00, to: 0x06, why: 'Charm in Cove asks her question (after her second keyword)' },
  { file: 'LCB.TLK', offset: 2592, from: 0x00, to: 0x06, why: "Water in Lord British's castle asks its question" },
  { file: 'MINOC.TLK', offset: 1728, from: 0x0a, to: 0x06, why: 'Alkerion in Minoc asks his question' },
  { file: 'SKARA.TLK', offset: 0, from: 0x00, to: 0x06, why: 'Shamino in Skara Brae asks his question' },
  { file: 'YEW.TLK', offset: 2539, from: 0x45, to: 0x4e, why: "The beggar in Yew's prison answers to SINN, not SINE" },
  { file: 'SERPENT.ULT', offset: 1276, from: 0x01, to: 0x02, why: "A guard at Serpent's Hold speaks as a guard (his conversation number)" },
  {
    file: 'SERPENT.ULT',
    offset: 1277,
    from: 0x01,
    to: 0x02,
    why: "The other guard at Serpent's Hold speaks as a guard (his conversation number)",
  },
];

/** Applies the patches to copies of the files they recognise; the names of the files changed. */
export function applyPatches(files: GameFiles, patches: readonly Patch[] = V101): string[] {
  const byFile = new Map<string, Patch[]>();
  for (const p of patches) byFile.set(p.file, [...(byFile.get(p.file) ?? []), p]);
  const changed: string[] = [];
  for (const [file, list] of byFile) {
    if (!files.has(file)) continue;
    const data = files.get(file);
    // A file with a byte of neither version is not one these patches were made for.
    if (!list.every((p) => data[p.offset] === p.from || data[p.offset] === p.to)) continue;
    if (list.every((p) => data[p.offset] === p.to)) continue;
    const copy = data.slice();
    for (const p of list) copy[p.offset] = p.to;
    files.set(file, copy);
    changed.push(file);
  }
  return changed;
}
