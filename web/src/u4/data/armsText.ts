/**
 * armsText.ts
 *
 * The words of CMD_Ready (C_7631), CMD_Wear (C_7732), their refusal (C_75DC) and CMD_NewOrder (C_7034) - U4_LOCAT.C and
 * U4_Q_N_V.C - read from the player's AVATAR.EXE as DOS has it unpacked (exepack.ts), at the image's data segment
 * (itemText.ts DS) + the decompile's D_ address, as ztatsText.ts reads Ztats': each as it lies, the PC's control bytes
 * (\n, and the cursor's \x12 and \b round AskChara's answer) left out.
 */

import { DS } from './itemText.ts';

export type ArmsWord =
  | 'readyWeapon'
  | 'readyWeaponFight'
  | 'forWho'
  | 'wearArmour'
  | 'a'
  | 'mayNot'
  | 'newOrder'
  | 'exchange'
  | 'with'
  | 'mustLead';

export type ArmsText = Record<ArmsWord, string>;

/** Each word's D_ address. */
const AT: Record<ArmsWord, number> = {
  readyWeapon: 0x235b, // "Ready a weapon\n"
  readyWeaponFight: 0x234c, // "Ready Weapon!\n" (in a fight; the weapons' list's title)
  forWho: 0x236b, // "for:\x12\x12\b"
  wearArmour: 0x237e, // "Wear Armour\n"
  a: 0x2322, // "\nA " (C_75DC)
  mayNot: 0x2326, // " may NOT use "
  newOrder: 0x2206, // "New Order!\n"
  exchange: 0x2212, // "Exchange #\x12\x12\b"
  with: 0x2220, // "    with #\x12\x12\b"
  mustLead: 0x21f4, // ", You must lead!\n"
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

export function readArmsText(image: Uint8Array): ArmsText {
  return Object.fromEntries(Object.entries<number>(AT).map(([k, d]) => [k, word(image, d)])) as ArmsText;
}
