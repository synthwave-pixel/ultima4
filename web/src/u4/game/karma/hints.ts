/**
 * karma/hints.ts
 *
 * What Story's and Modern's journal shows of a virtue's karma (the spec's "What the player sees"): its three pools in
 * words (poolBands), the hint button's list of what is still open to it (openHints), and the counts of acts its card
 * keeps (statLines). Never a karma number: the gold owed to a vendor is the one number a hint gives, and the stats are
 * counts of acts. The words are the port's own; the names of people, places and things are the game's (the TLK
 * records', AVATAR.EXE's).
 */

import type { U4Game } from '../game.ts';
import {
  DUNGEON_WAYS,
  ITEM_TELLERS,
  MANTRA_TELLERS,
  named,
  placeCalled,
  STONE_TELLERS,
  teller,
  whereIs,
  type Teller,
} from '../journalHints.ts';
import { COMPASSION, HONESTY, HONOR, HUMILITY, JUSTICE, SACRIFICE, SPIRITUALITY, VALOR } from '../virtue.ts';
import { MISFORTUNES } from './engine.ts';
import { readVirtue, type VirtueReading } from './model.ts';
import { ASKERS, buildSources, QUEST_VIRTUES, WRONGS, type Source, type Wrong } from './sources.ts';
import { owedTo } from './vendors.ts';

const ACTION_FULL = 37;
/** Under it, actions read Fallen. */
const FALLEN = 0;
const FULL_METER = 99;

/** A word or deed pool's fill in words: none, some, a third, two thirds, full. */
function fillWord(fill: number): string {
  if (fill >= 1) return 'Full';
  if (fill >= 2 / 3) return 'Strong';
  if (fill >= 1 / 3) return 'Growing';
  return fill > 0 ? 'Begun' : 'Untried';
}

/**
 * A virtue's three pools in words: words and deeds by fill (Untried, Begun, Growing, Strong, Full); actions by A against
 * the virtue's start (Fallen under 0, Faltering under the start, Steady, Upright three quarters of the way from the
 * start to 37, Exemplary at 37 - checked first).
 */
export function poolBands(r: VirtueReading, start: number): { word: string; action: string; deed: string } {
  const A = r.action.A;
  const action =
    A >= ACTION_FULL
      ? 'Exemplary'
      : A < FALLEN
        ? 'Fallen'
        : A < start
          ? 'Faltering'
          : A >= start + (3 / 4) * (ACTION_FULL - start)
            ? 'Upright'
            : 'Steady';
  return { word: fillWord(r.word.fill), action, deed: fillWord(r.deed.fill) };
}

const virtueName = (g: U4Game, v: number): string => g.data.exe.names[151 + v];
/** "<Name>, in <place>": a townsman by their record's name and the place's. */
function person(g: U4Game, t: Teller): string {
  const { name, place } = teller(g, t);
  return `${named(name)}, in ${place}`;
}
/** Several askers, either paying once (the candle's two): "<A> or <B>, in <place>" where they share it. */
function askers(g: U4Game, list: readonly Teller[]): string {
  const places = new Set(list.map(([p]) => p));
  if (places.size > 1) return list.map((t) => person(g, t)).join(' or ');
  return `${list.map((t) => named(teller(g, t).name)).join(' or ')}, in ${placeCalled(g, list[0][0])}`;
}
/** "<place>.<record>" as a teller. */
function at(id: string): Teller {
  const [place, record] = id.split('.').map(Number);
  return [place, record];
}
/** The id's last part ("a:spell:12" 12). */
const last = (id: string): number => Number(id.slice(id.lastIndexOf(':') + 1));

/** The reagent shop's place (1-16) for vendor `shop` (0-3, the shops' order). */
const vendorPlace = (g: U4Game, shop: number): number => g.data.exe.shops.reagents.byPlace.indexOf(shop + 1) + 1;

/** A virtue's dungeon (Deceit ... Shame, Hythloth for Humility; Spirituality's the Abyss). */
const dungeonOf = (v: number): number => (v === HUMILITY ? 23 : v === SPIRITUALITY ? 24 : 17 + v);

/**
 * An action virtue's way to raise it again and again, in the port's words (one each): its repeatable - Compassion's, which
 * has none since the harmless left in peace pays once (2026-12-04), the beggars' alms, its own acts.
 */
const REPEAT_HINT: Readonly<Partial<Record<number, string>>> = {
  [COMPASSION]: 'Alms to the beggars of Britannia',
  [VALOR]: 'A victory over evil foes',
  [JUSTICE]: 'A victory over outlaws: rogues, pirates, gremlins',
  [HONOR]: 'A victory with none of the party fled',
};

/**
 * Where a hint is had: a place (1-16), the wrongs to put right (first), or elsewhere - the land, below, anywhere (last).
 * Its line under that heading (`short`: the place said by the heading), and whole (`flat`: openHints's, the place in it).
 */
type At = number | 'right' | 'elsewhere';
interface Hint {
  at: At;
  short: string;
  flat: string;
}
/** A hint whose line says it whole, with nothing for a heading to say. */
const whole = (at: At, text: string): Hint => ({ at, short: text, flat: text });

/**
 * The open first acts of a quest virtue had in a place, one a source, under the place's heading: what each is there, and
 * whole, with its town.
 */
const IN_PLACE: readonly { prefix: string; short: string; flat: (town: string) => string }[] = [
  { prefix: 'a:alms:', short: 'A beggar not yet given to', flat: (t) => `A beggar in ${t} not yet given to` },
  { prefix: 'a:beggarHeard:', short: 'A beggar not yet heard', flat: (t) => `A beggar in ${t} not yet heard` },
  { prefix: 'a:vendor:', short: 'The reagent shop, paid in full', flat: (t) => `The reagent shop in ${t}, paid in full` },
  { prefix: 'a:trade:', short: 'An honest trade', flat: (t) => `An honest trade in ${t}` },
];

/**
 * The open first acts of a quest virtue had anywhere, a family to a line where there are many of a kind (the spells, the
 * shrines): by the id's family, what each names, the line they make together, and where (Hawkwind's, his castle).
 */
const FAMILIES: readonly { prefix: string; at: At; each: (g: U4Game, s: Source) => string; line: (names: string[]) => string }[] = [
  {
    prefix: 'a:shrine:',
    at: 'elsewhere',
    each: (g, s) => virtueName(g, last(s.id)),
    line: (vs) => `A cycle of meditation at the Shrine of ${vs.join(', ')}`,
  },
  { prefix: 'a:hawkwind:', at: 1, each: (g, s) => virtueName(g, last(s.id)), line: (vs) => `Hawkwind asked of ${vs.join(', ')}` },
  {
    prefix: 'a:mix:',
    at: 'elsewhere',
    each: (g, s) => g.data.exe.reagentNames[last(s.id)],
    line: (rs) => `A reagent first mixed: ${rs.join(', ')}`,
  },
  {
    prefix: 'a:spell:',
    at: 'elsewhere',
    each: (g, s) => g.data.exe.spellNames[last(s.id)],
    line: (ss) => `A spell first cast: ${ss.join(', ')}`,
  },
  { prefix: 'a:gate:', at: 'elsewhere', each: () => '', line: () => 'A moongate not yet travelled' },
  {
    prefix: 'a:undead:',
    at: 'elsewhere',
    each: (_g, s) => s.label.slice(s.label.indexOf(': ') + 2),
    line: (cs) => `The undead first laid to rest: ${cs.join(', ')}`,
  },
];

/** The first acts had in a place no source names: Hawkwind's counsel and Lord British's help, in his castle. */
const HAD_AT: Readonly<Record<string, number>> = { 'a:hawkwindFirst': 1, 'a:lbHelp': 1 };

/** Spirituality's shrine stands on no square (journalHints.ts virtueHint): said so, never how it is reached. */
const shrineWhere = (g: U4Game, v: number): string => {
  if (v === SPIRITUALITY) return 'on no square of the land';
  const [x, y] = g.data.exe.places[25 + v - 1];
  return whereIs(g, x, y);
};
/** A dungeon (17-24) named and placed: "the dungeon Deceit, north-east of Moonglow"; Hythloth's way in, from below. */
const dungeonWhere = (g: U4Game, place: number): string => {
  const [x, y] = g.data.exe.places[place - 1];
  const below = DUNGEON_WAYS[place] === 'valley' ? `, its way in below ${placeCalled(g, 1)}` : '';
  return `the dungeon ${placeCalled(g, place)}, ${whereIs(g, x, y, place)}${below}`;
};
/** Who tells of a thing (a teller), under their place's heading: "<Name> <says>"; whole, "<Name>, in <place>, <says>". */
const told = (g: U4Game, what: string, t: Teller, says: string): Hint => ({
  at: t[0],
  short: `${what}: ${named(teller(g, t).name)} ${says}`,
  flat: `${what}: ${person(g, t)}, ${says}`,
});

/** A deed still open: the thing and where it is had - the place it is in, or where it lies, or who tells of it. */
function deedHint(g: U4Game, s: Source): Hint {
  const [, kind, what] = s.id.split(':');
  const n = Number(what);
  switch (kind) {
    case 'town':
      return { at: s.where!, short: 'Not yet entered', flat: `${placeCalled(g, s.where!)}, not yet entered` };
    case 'mantra': {
      const t = MANTRA_TELLERS[n];
      return { at: t[0], short: `The mantra: ${named(teller(g, t).name)} knows it`, flat: `The mantra, in ${placeCalled(g, t[0])}` };
    }
    case 'rune': {
      const row = g.data.exe.items.search.runes.find((r) => r.bit === 1 << n);
      return row
        ? { at: row.place, short: 'The rune, hidden here', flat: `The rune, in ${placeCalled(g, row.place)}` }
        : whole('elsewhere', 'The rune');
    }
    case 'shrine':
      return whole('elsewhere', `The Shrine of ${virtueName(g, n)}, ${shrineWhere(g, n)}`);
    case 'vision1':
    case 'vision2':
      return whole('elsewhere', `A vision at the Shrine of ${virtueName(g, n)}, ${shrineWhere(g, n)}`);
    case 'companion':
      return {
        at: 5 + n,
        short: `${named(teller(g, [5 + n, 1]).name)}, to join the party`,
        flat: `${person(g, [5 + n, 1])}, to join the party`,
      };
    case 'dungeon': {
      const d = dungeonWhere(g, dungeonOf(n));
      return whole('elsewhere', `${d.charAt(0).toUpperCase()}${d.slice(1)}`);
    }
    case 'stone':
      return n < 6 ? whole('elsewhere', `The stone, in ${dungeonWhere(g, 17 + n)}`) : told(g, 'The stone', STONE_TELLERS[n], 'knows of it');
    case 'thing':
      return what in ITEM_TELLERS
        ? told(g, `The ${what}`, ITEM_TELLERS[what as keyof typeof ITEM_TELLERS], 'tells of it')
        : whole('elsewhere', `The ${what}`);
    default:
      return whole(s.where ?? 'elsewhere', s.label);
  }
}

/** Whether source `s` pays virtue v, and is in its pool's offer (neither late nor bonus) and neither done nor forfeit. */
function open(g: U4Game, s: Source, v: number): boolean {
  const rec = g.karma;
  if (s.late || s.bonus || !s.pays.some(([pv]) => pv === v)) return false;
  if (s.id === `d:companion:${g.s.members[0].cls}`) return false; // the Avatar's own calling's never joins
  if (MISFORTUNES.has(s.id)) return false; // bad luck that pays comes of play, never sought
  return !rec.done.includes(s.id) && !rec.forfeit.includes(s.id);
}

/**
 * What is still open to virtue v (the hint button, the spec's): the wrongs to put right - an asker to answer truly
 * (a lie) or humbly (a boast), a vendor owed, with the gold - and a debt to atone; then, under 99, each pool not full: the
 * words still to be had (who and where), an action virtue's repeatable or a quest virtue's open first acts, the deeds
 * (the thing and where it is had). Never a source paid only after the virtue's elevation, nor one in no offer, nor a
 * misfortune that pays.
 */
function hints(g: U4Game, v: number): Hint[] {
  const rec = g.karma;
  const src = buildSources(g.data);
  const out: Hint[] = [];
  // The askers with a boast or a lie to put right: named once, as such, never again as a word still to be had.
  const answering = new Set<string>();
  for (const key of rec.open) {
    const [kind, where] = key.split(':') as [Wrong, string];
    if (kind === 'boast' || kind === 'lie') answering.add(where);
    if (!WRONGS[kind]?.pays.some(([pv]) => pv === v)) continue;
    if (kind === 'vendor') {
      const owed = owedTo(g, Number(where));
      if (owed > 0) out.push(whole('right', `The reagent shop in ${placeCalled(g, vendorPlace(g, Number(where)))}: ${owed}gp`));
    } else out.push(whole('right', `Answer ${person(g, at(where))}, ${kind === 'boast' ? 'humbly' : 'truly'}`));
  }
  if (Object.keys(rec.debt[v] ?? {}).some((k) => !rec.open.includes(k)))
    out.push(whole('right', `Atone at the Shrine of ${virtueName(g, v)}`));
  const r = readVirtue(rec, src, v, g.s.members[0].cls);
  if (rec.elevated[v] || r.meter >= FULL_METER) return out;
  const pool = (p: Source['pool']): Source[] => src.all.filter((s) => s.pool === p && open(g, s, v));
  if (r.word.fill < 1)
    for (const s of pool('word')) {
      if (!s.leads && answering.has(`${s.where}.${s.who}`)) continue;
      const tellers: Teller[] = s.leads ? s.leads.map((l) => [l.where, l.who]) : [[s.where!, s.who!]];
      const places = new Set(tellers.map(([p]) => p));
      out.push(
        places.size > 1
          ? whole('elsewhere', askers(g, tellers))
          : { at: tellers[0][0], short: tellers.map((t) => named(teller(g, t).name)).join(' or '), flat: askers(g, tellers) },
      );
    }
  if (!QUEST_VIRTUES.has(v)) {
    const repeat = REPEAT_HINT[v];
    if (r.action.A < ACTION_FULL && repeat) out.push(whole('elsewhere', repeat));
  } else if ((r.action.fill ?? 1) < 1) {
    const acts = pool('action');
    const grouped = new Set<Source>();
    for (const f of IN_PLACE)
      for (const s of acts.filter((x) => x.id.startsWith(f.prefix))) {
        grouped.add(s);
        out.push({ at: s.where!, short: f.short, flat: f.flat(placeCalled(g, s.where!)) });
      }
    for (const f of FAMILIES) {
      const mine = acts.filter((s) => s.id.startsWith(f.prefix));
      mine.forEach((s) => grouped.add(s));
      if (mine.length) out.push(whole(f.at, f.line(mine.map((s) => f.each(g, s)))));
    }
    for (const s of acts) if (!grouped.has(s)) out.push(whole(s.where ?? HAD_AT[s.id] ?? 'elsewhere', s.label));
  }
  if (r.deed.fill < 1) for (const s of pool('deed')) out.push(deedHint(g, s));
  return out;
}

/** What is still open to virtue v (hints), each line whole: the place in it. */
export function openHints(g: U4Game, v: number): string[] {
  return [...new Set(hints(g, v).map((h) => h.flat))];
}

/** A heading of the hint and its lines (hintGroups). */
export interface HintGroup {
  title: string;
  lines: string[];
}

/**
 * What is still open to virtue v (hints), by where it is had (the owner's, 2026-11-30): what to put right first, then
 * each place in the places' order (Lord British's castle first), each line said under its place's name, then the rest.
 */
export function hintGroups(g: U4Game, v: number): HintGroup[] {
  const all = hints(g, v);
  const group = (title: string, of: (h: Hint) => boolean): HintGroup[] => {
    const lines = [...new Set(all.filter(of).map((h) => h.short))];
    return lines.length ? [{ title, lines }] : [];
  };
  const places = Array.from({ length: 16 }, (_, i) => i + 1).flatMap((p) => {
    const t = placeCalled(g, p);
    return group(`${t.charAt(0).toUpperCase()}${t.slice(1)}`, (h) => h.at === p);
  });
  return [...group('To put right', (h) => h.at === 'right'), ...places, ...group('Elsewhere', (h) => h.at === 'elsewhere')];
}

/** The count of the record's done ids beginning `prefix`, and of the sources that do: "n of N". */
function ofAll(g: U4Game, prefix: string): string {
  const all = buildSources(g.data).all.filter((s) => s.id.startsWith(prefix)).length;
  return `${g.karma.done.filter((id) => id.startsWith(prefix)).length} of ${all}`;
}
const done = (g: U4Game, prefix: string): number => g.karma.done.filter((id) => id.startsWith(prefix)).length;
const counted = (g: U4Game, name: string): number => g.karma.counts[name] ?? 0;

/** Each virtue's stats (the spec's "Stats" table): counts of acts, "n of N" where the acts are so many. */
const STATS: Readonly<Record<number, (g: U4Game) => string[]>> = {
  [HONESTY]: (g) => [
    `Vendors dealt with honestly: ${g.karma.vendors.filter((x) => x.honest).length} of ${g.karma.vendors.length}`,
    `Places traded in: ${ofAll(g, 'a:trade:')}`,
    `Vendors owed: ${g.karma.vendors.filter((x) => x.owed > 0).length}`,
  ],
  [COMPASSION]: (g) => [
    `Beggars given to: ${ofAll(g, 'a:alms:')}`,
    `Foes let go: ${counted(g, 'foeFlees')}`,
    `Fled from the harmless, none harmed: ${counted(g, 'fledInnocent')}`,
  ],
  [VALOR]: (g) => [
    `Victories: ${counted(g, 'victory')}`,
    `Rooms cleared: ${counted(g, 'roomCleared')}`,
    `The strongest kinds beaten: ${ofAll(g, 'a:strong:')}`,
    `Dungeon levels reached: ${ofAll(g, 'd:depth:')}`,
  ],
  [JUSTICE]: (g) => [
    `Outlaw kinds beaten: ${ofAll(g, 'a:outlaw:')}`,
    `Thieves caught: ${counted(g, 'thiefCaught')}`,
    `Outlaws' fights won: ${counted(g, 'outlawBeaten')}`,
    `Fled from the harmless, none harmed: ${counted(g, 'fledInnocent')}`,
    `Prisoners heard: ${done(g, 'a:prisoner:')}`,
  ],
  [SACRIFICE]: (g) => [
    `Blood given: ${counted(g, 'bloodGiven')}`,
    `Beggars given to: ${ofAll(g, 'a:alms:')}`,
    `Healer services paid for a companion: ${ofAll(g, 'a:healer:')}`,
  ],
  [HONOR]: (g) => [
    `Victories with none fled: ${counted(g, 'noneFled')}`,
    `Towns and castles kept safe: ${ofAll(g, 'a:patrol:')}`,
    `Things found: ${done(g, 'd:find:')}`,
    `Lord British's raisings: ${ofAll(g, 'a:lbRaise:')}`,
  ],
  [SPIRITUALITY]: (g) => [
    `Shrines meditated at: ${ofAll(g, 'a:shrine:')}`,
    `Virtues asked of Hawkwind: ${ofAll(g, 'a:hawkwind:')}`,
    `Moongates travelled: ${ofAll(g, 'a:gate:')}`,
    `Spells cast: ${ofAll(g, 'a:spell:')}`,
    `Reagents mixed: ${ofAll(g, 'a:mix:')}`,
    `Undead kinds laid to rest: ${ofAll(g, 'a:undead:')}`,
  ],
  [HUMILITY]: (g) => [
    `Humble answers: ${ASKERS.humble.filter((id) => g.karma.done.includes(`w:${id}`)).length} of ${ASKERS.humble.length}`,
    `Beggars heard: ${ofAll(g, 'a:beggarHeard:')}`,
  ],
};

/** Virtue v's stats lines (the spec's "Stats"): the counts the record keeps for it, never karma. */
export const statLines = (g: U4Game, v: number): string[] => STATS[v]?.(g) ?? [];
