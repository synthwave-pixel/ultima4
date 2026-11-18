/**
 * patches.ts
 *
 * Small fixes to the player's data files, applied as they are read: a few bytes each, each saying what it fixes.
 *
 * V101 is Origin's own v1.01 (GOG's copy has it, with FIXES.TXT listing it); Steam sells v1.00, so its players get
 * the same game only by these. Each patch changes a byte only where it holds the v1.00 value; a byte already at the
 * v1.01 value is left; any other value means a file neither version shipped, and is refused.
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

/** Applies each patch whose byte holds its v1.00 value, to copies of the files; the names of the files changed. */
export function applyPatches(files: GameFiles, patches: readonly Patch[] = V101): string[] {
  const changed = new Map<string, Uint8Array>();
  for (const p of patches) {
    if (!files.has(p.file)) continue;
    const data = changed.get(p.file) ?? files.get(p.file);
    const b = data[p.offset];
    if (b === p.to) continue;
    if (b !== p.from) throw new Error(`${p.file} at ${p.offset}: neither v1.00 nor v1.01`);
    const copy = changed.get(p.file) ?? data.slice();
    copy[p.offset] = p.to;
    changed.set(p.file, copy);
  }
  for (const [name, data] of changed) files.set(name, data);
  return [...changed.keys()];
}
