/**
 * avatarExe.ts
 *
 * The tables and names that live only in AVATAR.EXE, read from the player's own copy at the offsets they sit at in
 * it. Offsets are file offsets in the one AVATAR.EXE known (GOG's and Steam's are the same file); any other - a
 * patched or repacked one - is refused rather than read wrong.
 *
 * The places are numbered as the game numbers them: 0 Castle Britannia ("Britannia"), 1-15 the towns, castles and
 * villages, 16-23 the dungeons (23 the Abyss), 24-31 the shrines. The moongates go from Moonglow's round to
 * Magincia's.
 */

import { fingerprint } from '../../install/gameFiles.ts';
import { readCodex, type CodexText } from './codexText.ts';
import { readDungeonText, type DungeonText } from './dungeonText.ts';
import { readEndText, type EndText } from './endText.ts';
import { unpackExe } from './exepack.ts';
import { readItems, type ItemTables } from './itemText.ts';
import { readMagic, type MagicTables } from './magicText.ts';
import { readShops, type ShopTables } from './shopText.ts';
import { readShrine, type ShrineText } from './shrineText.ts';
import { readZtats, type ZtatsText } from './ztatsText.ts';
import { readArmsText, type ArmsText } from './armsText.ts';

/** The known AVATAR.EXE (size and CRC-32): GOG's v1.01 and Steam's. */
export const KNOWN_AVATAR_EXE: readonly string[] = ['98208:c8ff0061'];

export interface AvatarTables {
  placeNames: string[];
  places: [number, number][];
  moongates: [number, number][];
  spellNames: string[];
  spellMp: number[];
  reagentNames: string[];
  classNames: string[];
  monsterNames: string[];
  weaponNames: string[];
  armourNames: string[];
  weaponValues: number[];
  armourValues: number[];
  /** D_23D2: each creature's power (the 36 creatures by C_7C25's index, then the 16 townsfolk): hit points, blow, worth. */
  monsterHp: number[];
  /** D_2406: the creature a pack of each may bring as its leader (C_7E7E). */
  monsterPartners: number[];
  /** D_242A: how many of each come at most (C_7E7E, as the Apple II reads it). */
  monsterGroups: number[];
  /** D_2468: the weapons that shoot (0xFF): the sling, bow, crossbow, oil, magic axe, magic bow, wand. */
  weaponRanged: number[];
  /** D_2334: the classes that may ready each weapon (bit 0x80 >> class). */
  weaponClasses: number[];
  /** D_2334[16-23]: the classes that may wear each armour (CMD_Wear, bit 0x80 >> class). */
  armourClasses: number[];
  /** The shops' words and tables (shopText.ts). */
  shops: ShopTables;
  /** Magic's words and recipes (magicText.ts). */
  magic: MagicTables;
  /** The items' words and tables: Search, Use, Peer, Hole up (itemText.ts, from the unpacked image). */
  items: ItemTables;
  /** The shrines' words, mantras, visions and runes' pictures (shrineText.ts, from the unpacked image). */
  shrine: ShrineText;
  /** The dungeons' words and Peer's glyphs for a level (dungeonText.ts, from the unpacked image). */
  dungeon: DungeonText;
  /** The Codex's words: the Word of Passage, the principles, INFINITY (codexText.ts, from the unpacked image). */
  codex: CodexText;
  /** The endgame's words: the Abyss's altars, the Codex, the ending, the return squares (endText.ts). */
  end: EndText;
  /** Ztats' labels, titles and letters (ztatsText.ts, from the unpacked image). */
  ztats: ZtatsText;
  /** Ready's, Wear's and New Order's words (armsText.ts, from the unpacked image). */
  arms: ArmsText;
  /** C_0EB1: what is said as the party dies, from "All is Dark..." to "I feel motion..." (the Avatar's name after the sixth). */
  deathSays: string[];
  /** C_0EB1: Lord British's words to the party raised. */
  raisedSays: string;
  /** C_280A's fleet (D_08EC, D_08F4, D_08FC): eight pirate ships, where and which way each faces. */
  pirateFleet: { x: number; y: number; facing: number }[];
  /** D_1E98: the game's names by its own index, 1-159 (0 is empty): creatures, weapons, townsfolk, places... */
  names: string[];
  /** D_6FF0: what Lord British answers to (U4_LB.C), in his order: bye, help, health, name ... virtue. */
  lbTopics: string[];
  /** D_7028: his answers to the topics from name on (lbTopics[3...]), with the 1985 line breaks. */
  lbAnswers: string[];
  /** C_E21E: his help, by the rule that names it (lordBritish.ts helpFor), each a part he pauses after. */
  lbHelp: string[][];
  /** The rest of what he says (C_E59B, C_E442, C_E4C3). */
  lbSays: LbSays;
}

/** Lord British's own lines (U4_LB.C), named for what they say. */
export interface LbSays {
  heSays: string;
  health: string;
  good: string;
  heal: string;
  level: string;
  ask: string;
  rises: string;
  come: string;
  sits: string;
  howHelp: string;
  liveAgain: string;
  welcome: string;
  worthy: string;
  theeAlso: string;
  cannot: string;
  whatElse: string;
  farewell: string;
}

/** The data segment: AVATAR.EXE's text addresses (D_7058...) sit at this file offset more. */
const DS = 0xf272;
/** His tables' pointers are one byte on from the decompile's addresses (D_639A "bye" is at DS + 0x639B). */
const DS_POINTERS = DS + 1;
/** C_E21E's parts, by rule, as indices of the strings from D_7058 ("He says: " is the first). */
const HELP_PARTS = [[1, 2, 3], [4, 5], [6, 7, 8, 9], [10, 11, 12], [13, 14], [15], [16], [17, 18], [19, 20, 21]];
/** The rest of the strings from D_7058, in the order they lie (the "!\n"s at 35 and 39 are the code's own). */
const SAYS: (keyof LbSays | null)[] = [
  'heSays',
  ...Array<null>(21).fill(null),
  'health',
  'good',
  'heal',
  'level',
  'ask',
  'rises',
  'come',
  'sits',
  'howHelp',
  'liveAgain',
  'welcome',
  'worthy',
  'theeAlso',
  null,
  'cannot',
  'whatElse',
  'farewell',
  null,
];

/**
 * D_7028's answers, each read from its pointer to the next. The abyss's (19) is broken in the PC's AVATAR.EXE: seven
 * stray bytes and a NUL after "Britannia!", so the 1985 PC game stops there; the Apple II says it all (fixing-1985.md).
 * The printable runs of each are kept, a line apart.
 */
function answers(exe: Uint8Array): string[] {
  const at = Array.from({ length: 24 }, (_, i) => DS_POINTERS + (exe[DS + 0x7028 + 2 * i] | (exe[DS + 0x7029 + 2 * i] << 8)));
  return at.map((from, i) => {
    let to = at[i + 1] ?? from;
    if (i === at.length - 1) while (exe[to] !== 0) to++;
    const text = String.fromCharCode(...exe.subarray(from, to));
    return text
      .split(/[^\n -~]+/)
      .filter((part) => part.trim())
      .join('\n');
  });
}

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

const bytes = (exe: Uint8Array, at: number, count: number): number[] => [...exe.subarray(at, at + count)];
const pairs = (exe: Uint8Array, xs: number, ys: number, count: number): [number, number][] =>
  Array.from({ length: count }, (_, i) => [exe[xs + i], exe[ys + i]]);

export function readAvatarExe(exe: Uint8Array): AvatarTables {
  if (!KNOWN_AVATAR_EXE.includes(fingerprint(exe))) throw new Error('AVATAR.EXE: not a known copy');
  const image = unpackExe(exe);
  return {
    placeNames: strings(exe, 0x1101e, 32),
    places: pairs(exe, 0xfb01, 0xfb21, 32),
    moongates: pairs(exe, 0xfad1, 0xfad9, 8),
    // The files' "Dispell" (both 1985 versions) shown as "Dispel" (the owner's).
    spellNames: strings(exe, 0x10f6c, 26).map((n) => n.replace(/^Dispell$/, 'Dispel')),
    spellMp: bytes(exe, 0x1133f, 26),
    reagentNames: strings(exe, 0x10f1b, 8),
    classNames: strings(exe, 0x10eaa, 8),
    monsterNames: strings(exe, 0x10ca6, 36),
    weaponNames: strings(exe, 0x10d9c, 16),
    armourNames: strings(exe, 0x10e1d, 8),
    weaponValues: bytes(exe, 0x11703, 16),
    armourValues: bytes(exe, 0x11713, 8),
    monsterHp: bytes(exe, 0x11685, 52),
    // The data segment is packed here (EXEPACK): 0xF2B3 + D, measured, not the 0xF272 + D of the text.
    monsterPartners: bytes(exe, 0x116b9, 36),
    monsterGroups: bytes(exe, 0x116dd, 36),
    weaponRanged: bytes(exe, 0x1171b, 16),
    weaponClasses: bytes(exe, 0x115e7, 16),
    armourClasses: bytes(exe, 0x115f7, 8),
    shops: readShops(exe),
    magic: readMagic(exe),
    items: readItems(image),
    shrine: readShrine(image),
    dungeon: readDungeonText(image),
    codex: readCodex(image),
    end: readEndText(image),
    ztats: readZtats(image),
    arms: readArmsText(image),
    deathSays: strings(exe, 0xf7b6, 7),
    raisedSays: strings(exe, 0xf841, 1)[0],
    pirateFleet: Array.from({ length: 8 }, (_, i) => ({ x: exe[0xfba9 + i], y: exe[0xfbb1 + i], facing: exe[0xfbb9 + i] })),
    names: ['', ...strings(exe, 0x10ca6, 159)],
    lbTopics: strings(exe, DS_POINTERS + 0x639a, 27),
    lbAnswers: answers(exe),
    ...lordBritishSays(strings(exe, DS + 0x7058, 40)),
  };
}

function lordBritishSays(all: string[]): Pick<AvatarTables, 'lbHelp' | 'lbSays'> {
  const lbSays = {} as LbSays;
  SAYS.forEach((name, i) => {
    if (name) lbSays[name] = all[i];
  });
  return { lbHelp: HELP_PARTS.map((parts) => parts.map((i) => all[i])), lbSays };
}

/** C_1513: what a figure is called (U4_UTIL.C): a creature by its tile, a townsman by his trade, else a Phantom. */
export function creatureName(t: AvatarTables, tile: number): string {
  if (tile >= 0x80) return t.names[tile >= 0x90 ? 9 + ((tile - 0x80) >> 2) - 4 : 1 + ((tile - 0x80) >> 1)];
  if (tile === 0x38) return t.names[159];
  if (tile < 0x20 || tile >= 0x60 || (tile >= 0x30 && tile < 0x50)) return t.names[20];
  return t.names[77 + ((tile & 0x1f) >> 1)];
}
