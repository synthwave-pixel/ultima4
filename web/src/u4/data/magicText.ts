/**
 * magicText.ts
 *
 * Magic's words and its one table (U4_SPELL.C, U4_MIX.C), read from the player's own AVATAR.EXE: what casting and
 * mixing say, the four ways' names, and the recipes (D_277E) - each spell's reagents as bits, 0x80 Sulfur Ash down to
 * 0x01 Mandrake, byte for byte the Apple II's `mixture_table` (MIX.s). The data segment is EXEPACKed: U4_SPELL.C's
 * strings lie at D + 0xF2B3 (as its costs, D_208C, avatarExe.ts spellMp), U4_MIX.C's and the recipes at D + 0xF2AB,
 * and the common answers (w_NoneLeft, w_Disabled, w_NotHere) with the text, at D + 0xF272. Ultima IV's spells have no
 * words of power: a spell's name (avatarExe.ts spellNames) is all 1985 says of it. The PC's cursor bytes round a
 * question (\x12, \b) and the newlines are left out.
 */

/** What casting and mixing say, named for what they say. */
export type MagicLine =
  | 'failed'
  | 'outdoorsOnly'
  | 'combatOnly'
  | 'dungeonOnly'
  | 'energyType'
  | 'toPhase'
  | 'fromDir'
  | 'castSpell'
  | 'player'
  | 'spell'
  | 'mpTooLow'
  | 'mixReagents'
  | 'forSpell'
  | 'reagent'
  | 'nothingMixed'
  | 'youMix'
  | 'success'
  | 'fizzles'
  | 'noneLeft'
  | 'disabled'
  | 'notHere'
  | 'what';

export interface MagicTables {
  /** D_277E: each spell's reagents (0x80 >> reagent), A to Z. */
  recipes: number[];
  lines: Record<MagicLine, string>;
  /** AskDir's names of the four ways: North, South, East, West. */
  ways: string[];
  /** The party panel's lists (C_4BC7, C_4C42): Reagents, Mixtures. */
  titles: { reagents: string; mixtures: string };
}

/** D_20A6 on (U4_SPELL.C), in the order they lie: null where a line is a prompt the port's menus ask instead. */
const SPELL_LINES: (MagicLine | null)[] = [
  'failed',
  'outdoorsOnly',
  'combatOnly',
  'dungeonOnly',
  null, // "Dir: " (C_6466)
  null, // "Who:" (SPL_Awaken)
  null, // "Dir: " (SPL_Blink)
  null, // "Who:" (SPL_Cure)
  null, // "Dir: " (SPL_Dispel)
  'energyType',
  null, // "Dir: " (SPL_Energy)
  'toPhase',
  null, // "Who?" (SPL_Heal)
  null, // "Who:" (SPL_Resurrect)
  'fromDir',
  'castSpell',
  'player',
  'spell',
  null, // "!\n", after the spell's name
  'mpTooLow',
];
/** D_270C on (U4_MIX.C). */
const MIX_LINES: MagicLine[] = ['mixReagents', 'forSpell', 'reagent', 'nothingMixed', 'youMix', 'success', 'fizzles'];

const SPELL_TEXT = 0x11359; // D_20A6 + 0xF2B3
const MIX_TEXT = 0x119b7; // D_270C + 0xF2AB
const RECIPES = 0x11a29; // D_277E + 0xF2AB
const NONE_LEFT = 0xf8f8;
const DISABLED = 0xf8ce;
const NOT_HERE = 0xf8c3;
const WHAT = 0xf8b4;
const WAYS = 0xf907;
const TITLES = 0x10c60;

/** `count` NUL-ended strings from `at`. */
function strings(exe: Uint8Array, at: number, count: number): string[] {
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    let end = at;
    while (exe[end] !== 0) end++;
    out.push(String.fromCharCode(...exe.subarray(at, end)));
    at = end + 1;
  }
  return out;
}

/** A line as said: its newlines and the cursor's bytes gone, and the space after a prompt's colon. */
const clean = (s: string): string =>
  [...s]
    .filter((c) => c >= ' ')
    .join('')
    .trim();

export function readMagic(exe: Uint8Array): MagicTables {
  const lines = {} as Record<MagicLine, string>;
  strings(exe, SPELL_TEXT, SPELL_LINES.length).forEach((s, i) => {
    const name = SPELL_LINES[i];
    if (name) lines[name] = clean(s);
  });
  strings(exe, MIX_TEXT, MIX_LINES.length).forEach((s, i) => (lines[MIX_LINES[i]] = clean(s)));
  for (const [name, at] of [
    ['noneLeft', NONE_LEFT],
    ['disabled', DISABLED],
    ['notHere', NOT_HERE],
    ['what', WHAT],
  ] as const)
    lines[name] = clean(strings(exe, at, 1)[0]);
  const [reagents, mixtures] = strings(exe, TITLES, 2);
  return { recipes: [...exe.subarray(RECIPES, RECIPES + 26)], lines, ways: strings(exe, WAYS, 4), titles: { reagents, mixtures } };
}
