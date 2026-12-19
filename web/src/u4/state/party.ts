/**
 * party.ts
 *
 * PARTY.SAV (and PARTY.NEW, a new game's): the whole of the party's state, 502 bytes, as U4.H's struct tParty lays
 * it out. Every field is read and written at its offset; the bytes no field covers (and a name's bytes after its
 * end) are kept from the file read, so a save written back unchanged is the same file.
 */

/**
 * One of the eight (struct tChara, 0x27 bytes).
 *
 * The Ultima IV -> Ultima V transfer contract (docs/u4-to-u5-transfer.md): Ultima V's own transfer read member 0's record from PARTY.SAV
 * at 0x08 - hit points, max, experience, strength, dexterity, intelligence, magic (u16 LE, record +0x00 to +0x0C), the
 * name (+0x14, 16 bytes), the sex (+0x24: 0x0B male, 0x0C female) and the class (+0x25, 0-7) - and the karma list
 * (0x146, 0 an Eighth). Keep them where and as they are: the Ultima V port imports this port's export by them.
 */
/** Where a member's poison came from (Member.spare's low bits; ground.ts): swamp's never kills, a poison field's always may. */
export const POISON_FROM = { swamp: 1, field: 2 } as const;

export interface Member {
  hp: number;
  maxHp: number;
  xp: number;
  str: number;
  dex: number;
  int: number;
  mp: number;
  /**
   * +0x0E, two bytes 1985 does not use: the port keeps where a member's poison came from in them (POISON_FROM), as
   * the ground decides how it hurts (ground.ts).
   */
  spare: number;
  weapon: number;
  armour: number;
  name: string;
  /** The sex's letter as the game stores it. */
  sex: string;
  cls: number;
  /** G good, P poisoned, S asleep, D dead. */
  status: string;
}

export interface Party {
  /** The file as read (502 bytes), the base a write starts from. */
  raw: Uint8Array;
  counter: number;
  moves: number;
  members: Member[];
  food: number;
  gold: number;
  /** Honesty, Compassion, Valor, Justice, Sacrifice, Honor, Spirituality, Humility. */
  karma: number[];
  torches: number;
  gems: number;
  keys: number;
  sextants: number;
  armours: number[];
  weapons: number[];
  reagents: number[];
  mixtures: number[];
  items: number;
  x: number;
  y: number;
  stones: number;
  runes: number;
  size: number;
  transport: number;
  /** Aloft in the balloon, or a torch's light left, in a dungeon. */
  flying: number;
  trammel: number;
  felucca: number;
  hull: number;
  metLordBritish: number;
  lastCamp: number;
  lastFound: number;
  lastMeditation: number;
  lastKarmaTalk: number;
  outX: number;
  outY: number;
  facing: number;
  z: number;
  location: number;
}

export const PARTY_SIZE = 0x1f6;
const MEMBER = 0x27;

type Kind = 'u8' | 'u16' | 's16' | 'u32' | 's32';
type Scalar = Exclude<keyof Party, 'raw' | 'members' | 'karma' | 'armours' | 'weapons' | 'reagents' | 'mixtures'>;
type List = 'karma' | 'armours' | 'weapons' | 'reagents' | 'mixtures';

const SCALARS: [Scalar, number, Kind][] = [
  ['counter', 0x000, 'u32'],
  ['moves', 0x004, 'u32'],
  ['food', 0x140, 's32'],
  ['gold', 0x144, 'u16'],
  ['torches', 0x156, 'u16'],
  ['gems', 0x158, 'u16'],
  ['keys', 0x15a, 'u16'],
  ['sextants', 0x15c, 'u16'],
  ['items', 0x1d2, 'u16'],
  ['x', 0x1d4, 'u8'],
  ['y', 0x1d5, 'u8'],
  ['stones', 0x1d6, 'u8'],
  ['runes', 0x1d7, 'u8'],
  ['size', 0x1d8, 'u16'],
  ['transport', 0x1da, 'u16'],
  ['flying', 0x1dc, 'u16'],
  ['trammel', 0x1de, 'u16'],
  ['felucca', 0x1e0, 'u16'],
  ['hull', 0x1e2, 'u16'],
  ['metLordBritish', 0x1e4, 'u16'],
  ['lastCamp', 0x1e6, 'u16'],
  ['lastFound', 0x1e8, 'u16'],
  ['lastMeditation', 0x1ea, 'u16'],
  ['lastKarmaTalk', 0x1ec, 'u16'],
  ['outX', 0x1ee, 'u8'],
  ['outY', 0x1ef, 'u8'],
  ['facing', 0x1f0, 'u16'],
  ['z', 0x1f2, 's16'],
  ['location', 0x1f4, 'u16'],
];
const LISTS: [List, number, number][] = [
  ['karma', 0x146, 8],
  ['armours', 0x15e, 8],
  ['weapons', 0x16e, 16],
  ['reagents', 0x18e, 8],
  ['mixtures', 0x19e, 26],
];
type Stat = Exclude<keyof Member, 'name' | 'sex' | 'status' | 'cls'>;
const STATS: [Stat, number][] = [
  ['hp', 0x00],
  ['maxHp', 0x02],
  ['xp', 0x04],
  ['str', 0x06],
  ['dex', 0x08],
  ['int', 0x0a],
  ['mp', 0x0c],
  ['spare', 0x0e],
  ['weapon', 0x10],
  ['armour', 0x12],
];

function get(v: DataView, at: number, k: Kind): number {
  return k === 'u8'
    ? v.getUint8(at)
    : k === 'u16'
      ? v.getUint16(at, true)
      : k === 's16'
        ? v.getInt16(at, true)
        : k === 'u32'
          ? v.getUint32(at, true)
          : v.getInt32(at, true);
}

function put(v: DataView, at: number, k: Kind, n: number): void {
  if (k === 'u8') v.setUint8(at, n);
  else if (k === 'u16') v.setUint16(at, n, true);
  else if (k === 's16') v.setInt16(at, n, true);
  else if (k === 'u32') v.setUint32(at, n, true);
  else v.setInt32(at, n, true);
}

export function readParty(data: Uint8Array): Party {
  if (data.length !== PARTY_SIZE) throw new Error(`PARTY: ${data.length} bytes, expected ${PARTY_SIZE}`);
  const raw = data.slice();
  const v = new DataView(raw.buffer);
  const p = { raw } as Party;
  for (const [f, at, k] of SCALARS) p[f] = get(v, at, k);
  for (const [f, at, n] of LISTS) p[f] = Array.from({ length: n }, (_, i) => v.getUint16(at + i * 2, true));
  p.members = Array.from({ length: 8 }, (_, i) => {
    const at = 8 + i * MEMBER;
    const m = {} as Member;
    for (const [f, o] of STATS) m[f] = v.getUint16(at + o, true);
    const name = raw.subarray(at + 0x14, at + 0x24);
    const end = name.indexOf(0);
    m.name = String.fromCharCode(...name.subarray(0, end < 0 ? 16 : end));
    m.sex = String.fromCharCode(raw[at + 0x24]);
    m.cls = raw[at + 0x25];
    m.status = String.fromCharCode(raw[at + 0x26]);
    return m;
  });
  return p;
}

/** The party as its 502 bytes, written over a copy of the file it was read from (or zeros). */
export function writeParty(p: Party): Uint8Array {
  const out = p.raw?.length === PARTY_SIZE ? p.raw.slice() : new Uint8Array(PARTY_SIZE);
  const v = new DataView(out.buffer);
  for (const [f, at, k] of SCALARS) put(v, at, k, p[f]);
  for (const [f, at, n] of LISTS) for (let i = 0; i < n; i++) v.setUint16(at + i * 2, p[f][i] ?? 0, true);
  p.members.slice(0, 8).forEach((m, i) => {
    const at = 8 + i * MEMBER;
    for (const [f, o] of STATS) v.setUint16(at + o, m[f], true);
    const name = [...m.name.slice(0, 15)].map((c) => c.charCodeAt(0) & 0xff);
    out.set(name, at + 0x14);
    out[at + 0x14 + name.length] = 0;
    out[at + 0x24] = m.sex.charCodeAt(0) & 0xff;
    out[at + 0x25] = m.cls;
    out[at + 0x26] = m.status.charCodeAt(0) & 0xff;
  });
  return out;
}
