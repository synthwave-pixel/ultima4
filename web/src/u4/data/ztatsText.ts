/**
 * ztatsText.ts
 *
 * Ztats' words (U4_Z.C): the member's page's labels (C_4689), the party's pages' titles and lines (C_4832 ... C_4C42),
 * the stones' and runes' letters (D_199A, D_19A4), and CMD_Ztats' own ("Ztats", "Ztats for:"), read from the player's
 * AVATAR.EXE as DOS has it unpacked (exepack.ts), at the image's data segment (itemText.ts DS) + the decompile's D_
 * address. Each is kept as it lies - " Torches"'s space and "Bell "'s are the page's own spacing - with the PC's
 * control bytes (\n, and the cursor's \x12 and \b round AskChara's answer) left out.
 */

import { DS } from './itemText.ts';

export type ZtatsWord =
  | 'mp'
  | 'lv'
  | 'str'
  | 'hp'
  | 'dex'
  | 'hm'
  | 'int'
  | 'ex'
  | 'w'
  | 'a'
  | 'weapons'
  | 'hands'
  | 'armour'
  | 'noArmour'
  | 'equipment'
  | 'torches'
  | 'gems'
  | 'keys'
  | 'sextants'
  | 'items'
  | 'stones'
  | 'runes'
  | 'bell'
  | 'book'
  | 'candl'
  | 'partKey'
  | 'horn'
  | 'wheel'
  | 'skull'
  | 'stoneLetters'
  | 'runeLetters'
  | 'reagents'
  | 'mixtures'
  | 'ztats'
  | 'ztatsFor';

export type ZtatsText = Record<ZtatsWord, string>;

/** Each word's D_ address in U4_Z.C. */
const AT: Record<ZtatsWord, number> = {
  mp: 0x18d6,
  lv: 0x18da,
  str: 0x18de,
  hp: 0x18e3,
  dex: 0x18e7,
  hm: 0x18ec,
  int: 0x18f0,
  ex: 0x18f5,
  w: 0x18f9,
  a: 0x18fc,
  weapons: 0x18ff,
  hands: 0x1907,
  armour: 0x1917,
  noArmour: 0x191e,
  equipment: 0x192c,
  torches: 0x1936,
  gems: 0x193f,
  keys: 0x1945,
  sextants: 0x194b,
  items: 0x1955,
  stones: 0x195b,
  runes: 0x1963,
  bell: 0x196a,
  book: 0x1970,
  candl: 0x1976,
  partKey: 0x197c,
  horn: 0x1988,
  wheel: 0x198d,
  skull: 0x1993,
  stoneLetters: 0x199a,
  runeLetters: 0x19a4,
  reagents: 0x19ad,
  mixtures: 0x19b6,
  ztats: 0x19dc,
  ztatsFor: 0x19e3,
};

/** The word at D_`d`, as it lies but for its control bytes. */
function word(image: Uint8Array, d: number): string {
  let end = DS + d;
  while (image[end] !== 0) end++;
  return [...image.subarray(DS + d, end)]
    .filter((c) => c >= 0x20)
    .map((c) => String.fromCharCode(c))
    .join('');
}

export function readZtats(image: Uint8Array): ZtatsText {
  return Object.fromEntries(Object.entries<number>(AT).map(([k, d]) => [k, word(image, d)])) as ZtatsText;
}
