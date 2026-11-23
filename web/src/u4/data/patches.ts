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

/**
 * The places a party stands at in a room, by the side it comes in by (block 0 north, 1 east, 2 south, 3 west): `xs` and
 * `ys`, eight each, at the room's 0x40 + block * 16 in a .DNG (its levels first, 0x200 bytes, then its rooms, 0x100
 * each), where the file had all eight at (0,0).
 */
function places(file: string, room: number, block: number, xs: number[], ys: number[], why: string): Patch[] {
  const at = 0x200 + room * 0x100 + 0x40 + block * 0x10;
  return [
    ...xs.map((to, i) => ({ file, offset: at + i, from: 0, to, why })),
    ...ys.map((to, i) => ({ file, offset: at + 8 + i, from: 0, to, why })),
  ];
}

/**
 * The broken rooms of both 1985 versions, fixed in every copy (the owner's decision 1, docs/u4-dungeon-audit.md B1, B2),
 * byte for byte the Apple II remaster's (u4remasteredA2's `fixed` branch, patches/underworld/DNG.bin.patch: MagerValp's
 * C64 fixes "some dungeon rooms lack proper entry placements" and "Hythloth level 6 impassable if entered from below"),
 * at the PC's offsets. Covetous's room 11 (the Apple's third) is open in the PC's file already.
 */
export const ROOM_FIXES: readonly Patch[] = [
  ...[12, 14].flatMap((room) => [
    ...places(
      'DESTARD.DNG',
      room,
      1,
      [8, 8, 8, 9, 9, 9, 10, 10],
      [5, 6, 4, 5, 6, 4, 6, 4],
      `Destard's room ${room} has places for a party come in from the east`,
    ),
    ...places(
      'DESTARD.DNG',
      room,
      3,
      [2, 2, 2, 1, 1, 1, 0, 0],
      [5, 6, 4, 5, 6, 4, 6, 4],
      `Destard's room ${room} has places for a party come in from the west`,
    ),
  ]),
  ...places(
    'HYTHLOTH.DNG',
    7,
    1,
    [8, 8, 8, 9, 9, 9, 10, 10],
    [3, 2, 1, 3, 2, 1, 3, 1],
    "Hythloth's room 7 has places for a party come in from the east",
  ),
  ...places(
    'HYTHLOTH.DNG',
    7,
    2,
    [3, 2, 1, 3, 2, 1, 3, 1],
    [8, 8, 8, 9, 9, 9, 10, 10],
    "Hythloth's room 7 has places for a party come in from the south",
  ),
  ...[0x16, 0x98, 0x05, 0x04].map((to, i) => ({
    file: 'HYTHLOTH.DNG',
    offset: 0x200 + 9 * 0x100 + i,
    from: 0,
    to,
    why: "Hythloth's room 9 has the trigger that opens its west wall",
  })),
  ...places(
    'HYTHLOTH.DNG',
    9,
    3,
    [1, 1, 2, 3, 3, 3, 4, 1],
    [5, 4, 5, 5, 4, 6, 5, 3],
    "Hythloth's room 9 has places for a party come in from the west",
  ),
];

/**
 * Estro of the Lycaeum names his work "Research", but listens for REAS: only "reason", a word of strangers in other
 * towns, reached his first answer - the PC's slip (both its versions) and the first Apple release's; the later Apple and
 * Amiga releases read RESE, as the C64 remaster mends it ("misspelled keyword") and the Apple remaster's `fixed`
 * branch has it. Every mode, as v1.01's SINN for the Yew prisoner; the two letters at the PC's offset.
 */
export const TALK_FIXES: readonly Patch[] = [
  { file: 'LYCAEUM.TLK', offset: 2256, from: 0x41, to: 0x53, why: 'Estro answers to RESE (the research he names), not REAS' },
  { file: 'LYCAEUM.TLK', offset: 2257, from: 0x53, to: 0x45, why: 'Estro answers to RESE (the research he names), not REAS' },
];

/**
 * A fix to one of a file's strings as the port reads it (the spec's small text fixes, each in docs/fixing-1985.md):
 * the string by its number in the file's own table (TITLE.EXE's STR(i), from 1), the words `from` replaced by `to`.
 * A string without `from` (a mod's own words) is left as it is.
 */
export interface TextFix {
  file: string;
  string: number;
  from: string;
  to: string;
  why: string;
}

export const TEXT_FIXES: readonly TextFix[] = [
  {
    file: 'TITLE.EXE',
    string: 0x02,
    from: 'Honesty claim',
    to: 'Honestly claim',
    why: 'The gypsy\'s dilemma of Honesty and Valor says "Honestly claim", as the Apple II does (a PC slip, B3)',
  },
];

/** String `n` of `file` (`s`, as read) with the text fixes that are its applied. */
export function fixText(file: string, n: number, s: string): string {
  for (const f of TEXT_FIXES) if (f.file === file && f.string === n && s.includes(f.from)) s = s.replace(f.from, f.to);
  return s;
}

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
