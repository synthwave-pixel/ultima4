/**
 * shopText.ts
 *
 * The shops' words and tables (U4_SHOPS.C, and the counters' rows from U4_TALK.C), read from the player's own
 * AVATAR.EXE: every merchant's name, ware, price and line, the rumours and Hawkwind's counsel. Each is read at the place
 * the decompile's address puts it: the data segment is EXEPACKed, so the shops' text and tables lie at D + 0xF27B up to
 * the guild's table of places (D_5196, whose run of zeros is packed) and at D + 0xF273 after it, and the counters'
 * rows (D_2CD4) at D + 0xF2AB with ten zeros packed. The PC's cursor bytes round a question (\x12, \b) are left out.
 */

/** The ten kinds of shop, in C_A686's order (D_2D54). */
export const SHOP_KINDS = ['weapons', 'armour', 'food', 'pub', 'reagents', 'healer', 'inn', 'guild', 'horses', 'hawkwind'] as const;
export type ShopKind = (typeof SHOP_KINDS)[number];

/** An armoury's lines (weapons' and armour's alike: C_CD80/C_D1D0, C_CD1D/C_D16D, C_CEBE/C_D2F8). */
export interface ArmsLines {
  welcome: string;
  buyOrSell: string;
  wares: string;
  interest: string;
  cantPay: string;
  howMany: string;
  tooBad: string;
  fine: string;
  short: string;
  anythingElse: string;
  whichSell: string;
  youSell: string;
  notOwn: string;
  howManyOf: string;
  sellHowMany: string;
  swine: string;
  give: string;
  gpFor: string;
  them: string;
  it: string;
  giveOne: string;
  gpForThat: string;
  deal: string;
  refused: string;
  sold: string;
  bye: string;
  /** The buying's opening ("Very Good!", "Well then,"). */
  opening: string;
}

export interface ArmsShop {
  names: string[];
  keepers: string[];
  /** By place (1-16 as 0-15): the shop's number, 1 up; 0 none. */
  byPlace: number[];
  /** Each shop's wares (0 none). */
  wares: number[][];
  prices: number[];
  /** What each ware is, said before "How many" (the ware's number less one). */
  describe: string[];
  lines: ArmsLines;
}

export interface ShopTables {
  /** D_2CD4: by place (0-15), the counter's row of each of the first eight kinds (0 none). */
  rows: number[][];
  weapons: ArmsShop;
  armour: ArmsShop;
  food: { names: string[]; keepers: string[]; byPlace: number[]; prices: number[]; lines: Record<FoodLine, string> };
  pub: {
    names: string[];
    keepers: string[];
    byPlace: number[];
    dishes: string[];
    plates: number[];
    /** D_5F34: the topics a pub knows of (the last, "mandrake root", the PC's other way to ask of mandrake). */
    topics: string[];
    /** D_5EF8: the gold a rumour wants, by topic. */
    rumourPrices: number[];
    rumours: string[];
    lines: Record<PubLine, string>;
  };
  reagents: { names: string[]; keepers: string[]; byPlace: number[]; prices: number[][]; lines: Record<ReagentLine, string> };
  healer: { names: string[]; keepers: string[]; byPlace: number[]; services: string[]; lines: Record<HealerLine, string> };
  inn: {
    names: string[];
    keepers: string[];
    byPlace: number[];
    rooms: string[];
    roomX: number[];
    roomY: number[];
    prices: number[];
    /** D_5672 ... D_567A: the Wayfarer's (Minoc's) three rooms. */
    threeX: number[];
    threeY: number[];
    threePrices: number[];
    lines: Record<InnLine, string>;
  };
  guild: {
    names: string[];
    keepers: string[];
    byPlace: number[];
    prices: number[];
    amounts: number[];
    describe: string[];
    /** The goods as the list names them (three: the sextant is item D, unnamed). */
    goods: string[];
    lines: Record<GuildLine, string>;
  };
  horses: Record<HorseLine, string>;
  hawkwind: { counsel: string[][]; lines: Record<SeerLine, string> };
}

type FoodLine = 'welcome' | 'good' | 'no' | 'best' | 'gp' | 'howMany' | 'tooBad' | 'cantAfford' | 'onlyAfford' | 'packs' | 'thanks' | 'bye';
type PubLine =
  | 'specialty'
  | 'whichCosts'
  | 'plates'
  | 'cantAfford'
  | 'onlyAfford'
  | 'plate'
  | 'tooMany'
  | 'mug'
  | 'wontPay'
  | 'notGold'
  | 'know'
  | 'cantHelp'
  | 'foggy'
  | 'sorry'
  | 'dontHave'
  | 'says'
  | 'anythin'
  | 'welcome'
  | 'whatll'
  | 'hereYe'
  | 'bye';
type ReagentLine =
  | 'blind'
  | 'iAm'
  | 'need'
  | 'veryWell'
  | 'interest'
  | 'weSell'
  | 'for'
  | 'howMany'
  | 'thatWillBe'
  | 'youPay'
  | 'notGold'
  | 'veryGood'
  | 'iSee'
  | 'anythingElse'
  | 'bye';
type HealerLine =
  | 'asks'
  | 'who'
  | 'noOne'
  | 'wiltPay'
  | 'cannotAid'
  | 'notPoison'
  | 'cureCost'
  | 'purse'
  | 'free'
  | 'healthy'
  | 'healCost'
  | 'purseNo'
  | 'notDead'
  | 'raiseCost'
  | 'blood'
  | 'greatHelp'
  | 'welcome'
  | 'peace'
  | 'perform'
  | 'need'
  | 'more'
  | 'bye';
type InnLine =
  | 'stroll'
  | 'morning'
  | 'horse'
  | 'welcome'
  | 'iAm'
  | 'lodging'
  | 'beds'
  | 'takeIt'
  | 'betterDeal'
  | 'cantStay'
  | 'pleasant'
  | 'rats'
  | 'wrongPlace';
type GuildLine =
  | 'avast'
  | 'asks'
  | 'welcome'
  | 'seeGoods'
  | 'goodMate'
  | 'what'
  | 'willBuy'
  | 'grmbl'
  | 'buzz'
  | 'fine'
  | 'seeMore'
  | 'bye';
type HorseLine = 'welcome' | 'shame' | 'forOnly' | 'best' | 'notGold' | 'breed';
type SeerLine =
  | 'onlyWith'
  | 'returnWhen'
  | 'revived'
  | 'welcome'
  | 'intro'
  | 'firstPath'
  | 'otherPath'
  | 'notSubject'
  | 'partial'
  | 'shrine'
  | 'farewell';

/** Where a shop's string or table at address `d` lies in the file: the packed run at D_5196 moves what follows it. */
const at = (d: number): number => d + (d < 0x5196 ? 0xf27b : 0xf273);

/**
 * The text at `d`, to its NUL - or to a byte no text has (above 0x7F: the guild's goodbye's NUL is in a packed run) -
 * without the cursor bytes.
 */
function text(exe: Uint8Array, d: number): string {
  let i = at(d);
  let s = '';
  while (exe[i] !== 0 && exe[i] < 0x80) s += String.fromCharCode(exe[i++]);
  return s
    .split('')
    .filter((c) => c === '\n' || c >= ' ')
    .join('');
}

/** `n` strings one after another from `d`. */
function texts(exe: Uint8Array, d: number, n: number): string[] {
  const out: string[] = [];
  let i = at(d);
  for (let k = 0; k < n; k++) {
    let end = i;
    while (exe[end] !== 0) end++;
    out.push(
      String.fromCharCode(...exe.subarray(i, end))
        .split('')
        .filter((c) => c === '\n' || c >= ' ')
        .join(''),
    );
    i = end + 1;
  }
  return out;
}

const bytes = (exe: Uint8Array, d: number, n: number): number[] => [...exe.subarray(at(d), at(d) + n)];
const words = (exe: Uint8Array, d: number, n: number): number[] =>
  Array.from({ length: n }, (_, i) => exe[at(d) + 2 * i] | (exe[at(d) + 2 * i + 1] << 8));
const chunks = <T>(list: T[], size: number): T[][] =>
  Array.from({ length: list.length / size }, (_, i) => list.slice(i * size, i * size + size));

/** Lines named by address. */
function named<K extends string>(exe: Uint8Array, map: Record<K, number>): Record<K, string> {
  const out = {} as Record<K, string>;
  for (const k of Object.keys(map) as K[]) out[k] = text(exe, map[k]);
  return out;
}

/** D_2CD4, 16 places of 8: literal to Skara Brae's row's seventh, ten zeros packed (Skara's last, Magincia's, Paws' first). */
function rows(exe: Uint8Array): number[][] {
  const from = 0x2cd4 + 0xf2ab;
  const all = [...exe.subarray(from, from + 87), ...Array<number>(10).fill(0), ...exe.subarray(from + 87 + 7, from + 87 + 7 + 31)];
  return chunks(all, 8);
}

/** The labels of a list said as "A-Torches\nB-..." (the guild's goods, the healer's services). */
const listed = (said: string): string[] => [...said.matchAll(/^[A-Z]-(.+)$/gm)].map((m) => m[1].trim());

export function readShops(exe: Uint8Array): ShopTables {
  const armsLines = (m: Record<keyof ArmsLines, number>): ArmsLines => named(exe, m);
  const goodMate = text(exe, 0x50bc);
  const perform = text(exe, 0x5a76);
  return {
    rows: rows(exe),
    weapons: {
      names: texts(exe, 0x41a8, 6),
      keepers: texts(exe, 0x4205, 6),
      byPlace: bytes(exe, 0x46f2, 16),
      wares: chunks(bytes(exe, 0x46ba, 24), 4),
      prices: words(exe, 0x46d2, 16),
      describe: texts(exe, 0x422c, 14),
      lines: armsLines({
        welcome: 0x48c7,
        buyOrSell: 0x48da,
        opening: 0x471e,
        wares: 0x472d,
        interest: 0x4737,
        cantPay: 0x4749,
        howMany: 0x476f,
        tooBad: 0x478d,
        fine: 0x468a,
        short: 0x4652,
        anythingElse: 0x4798,
        whichSell: 0x47ab,
        youSell: 0x47c6,
        notOwn: 0x47d3,
        howManyOf: 0x47fc,
        sellHowMany: 0x4806,
        swine: 0x4830,
        give: 0x4851,
        gpFor: 0x4862,
        them: 0x486a,
        it: 0x4870,
        giveOne: 0x4874,
        gpForThat: 0x4885,
        deal: 0x4892,
        refused: 0x489c,
        sold: 0x48b4,
        bye: 0x4910,
      }),
    },
    armour: {
      names: texts(exe, 0x4928, 5),
      // The Apple II's armourers by shop (the owner's): Jean at Windsor, Valiant, Pierre, Limpy, Big John at the Den - the
      // PC's six names (Winston, Valiant, Jean, Pierre, Limpy, Big John) without Winston, and its unsaid Big John said.
      keepers: ((k) => [k[2], k[1], k[3], k[4], k[5]])(texts(exe, 0x4972, 6)),
      byPlace: bytes(exe, 0x4bec, 16),
      wares: chunks(bytes(exe, 0x4bc4, 24), 4),
      prices: words(exe, 0x4bdc, 8),
      describe: texts(exe, 0x499d, 6),
      lines: armsLines({
        welcome: 0x4d99,
        buyOrSell: 0x4dac,
        opening: 0x4c08,
        wares: 0x4c17,
        interest: 0x4c23,
        cantPay: 0x4c35,
        howMany: 0x4c5d,
        tooBad: 0x4c7b,
        fine: 0x4b99,
        short: 0x4b63,
        anythingElse: 0x4c86,
        whichSell: 0x4c99,
        youSell: 0x4ca5,
        notOwn: 0x4cb2,
        howManyOf: 0x4ccf,
        sellHowMany: 0x4cd9,
        swine: 0x4d03,
        give: 0x4d24,
        gpFor: 0x4d32,
        them: 0x4d3a,
        it: 0x4d40,
        giveOne: 0x4d44,
        gpForThat: 0x4d55,
        deal: 0x4d62,
        refused: 0x4d6c,
        sold: 0x4d86,
        bye: 0x4dd9,
      }),
    },
    food: {
      names: texts(exe, 0x61a4, 5),
      keepers: texts(exe, 0x61eb, 5),
      byPlace: bytes(exe, 0x636c, 16),
      prices: words(exe, 0x637c, 5),
      lines: named(exe, {
        welcome: 0x620d,
        good: 0x6220,
        no: 0x626d,
        best: 0x6283,
        gp: 0x62b4,
        howMany: 0x62b8,
        tooBad: 0x62e5,
        cantAfford: 0x6301,
        onlyAfford: 0x6319,
        packs: 0x632e,
        thanks: 0x6337,
        bye: 0x6355,
      }),
    },
    pub: {
      names: texts(exe, 0x5b16, 6),
      keepers: texts(exe, 0x5b6d, 6),
      byPlace: bytes(exe, 0x5ee8, 16),
      dishes: texts(exe, 0x5b9e, 6),
      plates: words(exe, 0x5f28, 6),
      topics: texts(exe, 0x5bec, 7),
      rumourPrices: words(exe, 0x5ef8, 6),
      rumours: texts(exe, 0x5c34, 6),
      lines: named(exe, {
        specialty: 0x5e68,
        whichCosts: 0x5e7a,
        plates: 0x5e89,
        cantAfford: 0x5eb3,
        onlyAfford: 0x5ecb,
        plate: 0x5ee0,
        tooMany: 0x5f4e,
        mug: 0x5f7e,
        wontPay: 0x5fb7,
        notGold: 0x5ff2,
        know: 0x6023,
        cantHelp: 0x6044,
        foggy: 0x606b,
        sorry: 0x60c2,
        dontHave: 0x60e4,
        says: 0x6122,
        anythin: 0x612a,
        welcome: 0x613d,
        whatll: 0x6150,
        hereYe: 0x6176,
        bye: 0x6196,
      }),
    },
    reagents: {
      names: texts(exe, 0x3f5c, 4),
      keepers: texts(exe, 0x3f92, 4),
      byPlace: bytes(exe, 0x4170, 16),
      prices: chunks(bytes(exe, 0x4190, 24), 6),
      lines: named(exe, {
        blind: 0x3fae,
        iAm: 0x3fdf,
        need: 0x3fe7,
        veryWell: 0x4008,
        interest: 0x4068,
        weSell: 0x407a,
        for: 0x408f,
        howMany: 0x4095,
        thatWillBe: 0x40b7,
        youPay: 0x40d1,
        notGold: 0x40e5,
        veryGood: 0x4106,
        iSee: 0x4113,
        anythingElse: 0x4121,
        bye: 0x4133,
      }),
    },
    healer: {
      names: texts(exe, 0x567e, 10),
      keepers: texts(exe, 0x5715, 10),
      byPlace: bytes(exe, 0x5788, 16),
      services: listed(perform),
      lines: named(exe, {
        asks: 0x5764,
        who: 0x576c,
        noOne: 0x577f,
        wiltPay: 0x57c0,
        cannotAid: 0x57d3,
        notPoison: 0x57ed,
        cureCost: 0x580c,
        purse: 0x582c,
        free: 0x5860,
        healthy: 0x58a6,
        healCost: 0x58c7,
        purseNo: 0x58e9,
        notDead: 0x5931,
        raiseCost: 0x594a,
        blood: 0x59b6,
        greatHelp: 0x59f5,
        welcome: 0x5a23,
        peace: 0x5a31,
        perform: 0x5a76,
        need: 0x5ab0,
        more: 0x5abe,
        bye: 0x5adf,
      }),
    },
    inn: {
      names: texts(exe, 0x51c6, 7),
      keepers: texts(exe, 0x5238, 7),
      byPlace: bytes(exe, 0x5484, 16),
      rooms: texts(exe, 0x5263, 7),
      roomX: bytes(exe, 0x5494, 7),
      roomY: bytes(exe, 0x549c, 7),
      prices: bytes(exe, 0x54a4, 7),
      threeX: bytes(exe, 0x5672, 3),
      threeY: bytes(exe, 0x5676, 3),
      threePrices: bytes(exe, 0x567a, 3),
      lines: named(exe, {
        stroll: 0x544b,
        morning: 0x54d6,
        horse: 0x54e1,
        welcome: 0x5514,
        iAm: 0x5534,
        lodging: 0x553c,
        beds: 0x555e,
        takeIt: 0x5571,
        betterDeal: 0x557e,
        cantStay: 0x55ac,
        pleasant: 0x55da,
        rats: 0x5600,
        wrongPlace: 0x5639,
      }),
    },
    guild: {
      names: texts(exe, 0x4f2a, 2),
      keepers: texts(exe, 0x4f48, 2),
      // D_5196: thirteen zeros (packed, with the goodbye's NUL before them), then Buccaneer's Den's 1 and Vesper's 2.
      byPlace: [...Array<number>(13).fill(0), ...bytes(exe, 0x51a3, 3)],
      prices: words(exe, 0x51a6, 4),
      amounts: words(exe, 0x51ae, 4),
      describe: texts(exe, 0x4f68, 4),
      goods: listed(goodMate),
      lines: named(exe, {
        avast: 0x5056,
        asks: 0x508a,
        welcome: 0x508f,
        seeGoods: 0x50a2,
        goodMate: 0x50bc,
        what: 0x5102,
        willBuy: 0x5112,
        grmbl: 0x5123,
        buzz: 0x5135,
        fine: 0x5158,
        seeMore: 0x516a,
        bye: 0x517e,
      }),
    },
    horses: named(exe, { welcome: 0x4dec, shame: 0x4e1f, forOnly: 0x4e57, best: 0x4e62, notGold: 0x4ecc, breed: 0x4ef9 }),
    hawkwind: {
      // D_3F0C: five bands (under 20, 40, 60, 99, and 99) of the eight virtues' counsel, one after another from D_316E.
      counsel: chunks(texts(exe, 0x316e, 40), 8),
      lines: named(exe, {
        onlyWith: 0x3cd9,
        returnWhen: 0x3d00,
        revived: 0x3d0f,
        welcome: 0x3d1d,
        intro: 0x3d29,
        firstPath: 0x3d95,
        otherPath: 0x3dc3,
        notSubject: 0x3dfc,
        partial: 0x3e30,
        shrine: 0x3e8a,
        farewell: 0x3ebc,
      }),
    },
  };
}
