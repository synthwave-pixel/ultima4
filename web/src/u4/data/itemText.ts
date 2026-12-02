/**
 * itemText.ts
 *
 * The items' words and tables (U4_SRCH.C, U4_USE.C, U4_PEER.C, U4_HOLE.C), read from the player's own AVATAR.EXE as
 * DOS has it unpacked (exepack.ts): every line Search, Use, Peer and Hole up say; where 1985 hides each thing (D_2920:
 * the place, the square, and the routine that gives it) and each rune's bit (D_2904); the words Use answers to
 * (D_0434); the tile classes of Peer's map (D_2F72); the camp's ambushers (D_26B8); the stones' colours (D_0884).
 * All lie at one data segment of the image, DS + the decompile's D_ address. What each row of the search table and
 * each use word does is named by its routine's code address (a fact of AVATAR.EXE's code, pinned in the tests). The
 * newlines and the PC's cursor bytes round a question (\x12, \b) are left out.
 */

/** The image offset of the data segment (D_0000), measured: "Peer at " (D_3012) and every other line test it. */
export const DS = 0xf0d0;

/** What a square of the search table holds, by its routine (C_8DAA ... C_90C5). */
export type Find =
  | 'mandrake'
  | 'nightshade'
  | 'bell'
  | 'horn'
  | 'wheel'
  | 'skull'
  | 'blackStone'
  | 'whiteStone'
  | 'book'
  | 'candle'
  | 'telescope'
  | 'mysticArmour'
  | 'mysticWeapons'
  | 'rune';

/** What a use word works, by its routine (C_0311 ... C_05CE). */
export type Usable = 'stones' | 'bell' | 'book' | 'candle' | 'key' | 'horn' | 'wheel' | 'skull';

const FINDS: Record<number, Find> = {
  0x8daa: 'mandrake',
  0x8de0: 'nightshade',
  0x8e16: 'bell',
  0x8e46: 'horn',
  0x8e77: 'wheel',
  0x8ea8: 'skull',
  0x8ee8: 'blackStone',
  0x8f21: 'whiteStone',
  0x8f51: 'book',
  0x8f81: 'candle',
  0x8fb1: 'telescope',
  0x9027: 'mysticArmour',
  0x9076: 'mysticWeapons',
  0x90c5: 'rune',
};
const USES: Record<number, Usable> = {
  0x311: 'stones',
  0x44c: 'key',
  0x487: 'bell',
  0x4c0: 'book',
  0x501: 'candle',
  0x553: 'horn',
  0x58c: 'wheel',
  0x5ce: 'skull',
};

type SearchLine =
  | 'youFind'
  | 'nothingHere'
  | 'droppedSome'
  | 'mandrake'
  | 'nightshade'
  | 'bell'
  | 'horn'
  | 'wheel'
  | 'skull'
  | 'blackStone'
  | 'whiteStone'
  | 'book'
  | 'candle'
  | 'knob'
  | 'select'
  | 'mysticArmour'
  | 'mysticWeapons'
  | 'runeOf'
  | 'search';
type UseLine = 'noEffect' | 'noneOwned' | 'noPlace' | 'bell' | 'book' | 'candle' | 'horn' | 'wheel' | 'skullAloft' | 'skullCast' | 'which';
type PeerLine = 'peerAt' | 'aGem';
type CampLine = 'ambushed' | 'holeUp' | 'resting' | 'noEffect' | 'healed';

export interface ItemTables {
  search: {
    lines: Record<SearchLine, string>;
    /** D_2920: the place (0 Britannia, else U4_LOC.H's), the square, what lies there. */
    finds: { place: number; x: number; y: number; what: Find }[];
    /** D_2904: each rune's place and its bit of Party.mRunes, Honesty's first. */
    runes: { place: number; bit: number }[];
  };
  use: { lines: Record<UseLine, string>; words: { word: string; what: Usable }[] };
  /** D_2F72: each tile below 0x80, the class of its dots on Peer's map (C_B9EF's cases 1-12; 0 none). */
  peer: { lines: Record<PeerLine, string>; classes: number[] };
  camp: { lines: Record<CampLine, string>; ambushers: number[]; fields: { dungeon: string; outdoors: string } };
  /** w_NotHere, w_OnlyOnFoot, w_DriftOnly, w_What, w_Cant_t. */
  common: { notHere: string; onlyOnFoot: string; driftOnly: string; what: string; cant: string };
  /** CMD_Locate's words: the latitude's and longitude's letters go between them. */
  locate: { with: string; sextant: string; longitude: string };
  /** D_0884: the stones, Blue to Black (Party.mStones' bits 0-7). */
  stoneColours: string[];
}

/** The line at D_`d`: its newlines and cursor bytes gone. */
/** The NUL-terminated line at data offset `d`, its line breaks kept (`line` drops them). */
function withBreaks(image: Uint8Array, d: number): string {
  let end = DS + d;
  while (image[end] !== 0) end++;
  return [...image.subarray(DS + d, end)]
    .filter((c) => c >= 0x20 || c === 0x0a)
    .map((c) => String.fromCharCode(c))
    .join('');
}

function line(image: Uint8Array, d: number): string {
  let end = DS + d;
  while (image[end] !== 0) end++;
  return [...image.subarray(DS + d, end)]
    .filter((c) => c >= 0x20)
    .map((c) => String.fromCharCode(c))
    .join('')
    .trim();
}

const word = (image: Uint8Array, d: number): number => image[DS + d] | (image[DS + d + 1] << 8);

/** Named lines at their D_ addresses. */
function lines<K extends string>(image: Uint8Array, at: Record<K, number>): Record<K, string> {
  return Object.fromEntries(Object.entries<number>(at).map(([k, d]) => [k, line(image, d)])) as Record<K, string>;
}

export function readItems(image: Uint8Array): ItemTables {
  // D_2920: five bytes a row (place, x, y, the routine), ended by a row of zeros.
  const finds: ItemTables['search']['finds'] = [];
  for (let d = 0x2920; word(image, d + 3) !== 0; d += 5) {
    const what = FINDS[word(image, d + 3)];
    if (!what) throw new Error(`search table: routine 0x${word(image, d + 3).toString(16)}`);
    finds.push({ place: image[DS + d], x: image[DS + d + 1], y: image[DS + d + 2], what });
  }
  // D_0434: a word's pointer and its routine's, ended by an empty word.
  const words: ItemTables['use']['words'] = [];
  for (let d = 0x434; image[DS + word(image, d)] !== 0; d += 4) {
    const what = USES[word(image, d + 2)];
    if (!what) throw new Error(`use table: routine 0x${word(image, d + 2).toString(16)}`);
    words.push({ word: line(image, word(image, d)), what });
  }
  return {
    search: {
      lines: lines(image, {
        youFind: 0x2798,
        nothingHere: 0x27a6,
        droppedSome: 0x27b5,
        mandrake: 0x27c4,
        nightshade: 0x27d4,
        bell: 0x27e1,
        horn: 0x27f7,
        wheel: 0x2807,
        skull: 0x2828,
        blackStone: 0x284a,
        whiteStone: 0x285c,
        book: 0x286e,
        candle: 0x2882,
        knob: 0x2897,
        select: 0x28c3,
        mysticArmour: 0x28d2,
        mysticWeapons: 0x28e2,
        runeOf: 0x28f3,
        search: 0x2914,
      }),
      finds,
      runes: Array.from({ length: 8 }, (_, i) => ({ place: image[DS + 0x2904 + 2 * i], bit: image[DS + 0x2905 + 2 * i] })),
    },
    use: {
      // The keys' "No place to Use them!" is its own copy (C_044C's, D_0294); the stones' is D_01BF.
      lines: lines(image, {
        noEffect: 0xee,
        noneOwned: 0x100,
        noPlace: 0x1bf,
        bell: 0x2ab,
        book: 0x2c6,
        candle: 0x2ec,
        horn: 0x319,
        wheel: 0x339,
        skullAloft: 0x36b,
        skullCast: 0x3a5,
        which: 0x40e,
      }),
      words,
    },
    peer: {
      lines: lines(image, { peerAt: 0x3012, aGem: 0x301b }),
      classes: [...image.subarray(DS + 0x2f72, DS + 0x2f72 + 128)],
    },
    camp: {
      lines: lines(image, { ambushed: 0x26ac, holeUp: 0x26c0, resting: 0x26e2, noEffect: 0x26ee, healed: 0x26fa }),
      ambushers: [...image.subarray(DS + 0x26b8, DS + 0x26b8 + 8)],
      fields: { dungeon: line(image, 0x26d0), outdoors: line(image, 0x26d9) },
    },
    common: lines(image, { notHere: 0x606, onlyOnFoot: 0x61c, driftOnly: 0x933, what: 0x5f7, cant: 0x5fe }),
    // CMD_Locate's (the sextant's): "Locate position with ", "sextant\n Latitude: ", "\"\nLongitude: " - their line
    // breaks kept, each coordinate on its own line as 1985 prints it.
    locate: { with: withBreaks(image, 0x22ea), sextant: withBreaks(image, 0x2300), longitude: withBreaks(image, 0x2314) },
    stoneColours: Array.from({ length: 8 }, (_, i) => line(image, word(image, 0x884 + 2 * i))),
  };
}
