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
import { MANTRA_TELLERS, placeCalled, teller, type Teller } from '../journalHints.ts';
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

const capital = (s: string): string => `${s.charAt(0).toUpperCase()}${s.slice(1)}`;
/** A townsman's name as a hint gives it: capitalised, without the full stop some records end it with ("a poor beggar."). */
const named = (name: string): string => capital(name.replace(/\.+$/, ''));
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

/** An action virtue's repeatable that would raise it, in the port's words (one each). */
const REPEAT_HINT: Readonly<Partial<Record<number, string>>> = {
  [COMPASSION]: 'A fight with a harmless creature left, none of it harmed',
  [VALOR]: 'A victory over evil foes',
  [JUSTICE]: 'A victory in which no fleeing foe is struck',
  [HONOR]: 'A victory with none of the party fled',
};

/**
 * The open first acts of a quest virtue, a family to a line where there are many of a kind (the spells, the shrines):
 * by the id's family, what each names (a town, a virtue, a name from the label), and the line they make together.
 */
const FAMILIES: readonly { prefix: string; each: (g: U4Game, s: Source) => string; line: (names: string[]) => string[] }[] = [
  {
    prefix: 'a:alms:',
    each: (g, s) => placeCalled(g, s.where!),
    line: (towns) => [...new Set(towns)].map((t) => `A beggar in ${t} not yet given to`),
  },
  {
    prefix: 'a:beggarHeard:',
    each: (g, s) => placeCalled(g, s.where!),
    line: (towns) => [...new Set(towns)].map((t) => `A beggar in ${t} not yet heard`),
  },
  {
    prefix: 'a:vendor:',
    each: (g, s) => placeCalled(g, s.where!),
    line: (towns) => towns.map((t) => `The reagent shop in ${t}, paid in full`),
  },
  { prefix: 'a:trade:', each: (g, s) => placeCalled(g, s.where!), line: (towns) => [`An honest trade in ${towns.join(', ')}`] },
  {
    prefix: 'a:shrine:',
    each: (g, s) => virtueName(g, last(s.id)),
    line: (vs) => [`A cycle of meditation at the Shrine of ${vs.join(', ')}`],
  },
  { prefix: 'a:hawkwind:', each: (g, s) => virtueName(g, last(s.id)), line: (vs) => [`Hawkwind asked of ${vs.join(', ')}`] },
  { prefix: 'a:mix:', each: (g, s) => g.data.exe.reagentNames[last(s.id)], line: (rs) => [`A reagent first mixed: ${rs.join(', ')}`] },
  { prefix: 'a:spell:', each: (g, s) => g.data.exe.spellNames[last(s.id)], line: (ss) => [`A spell first cast: ${ss.join(', ')}`] },
  { prefix: 'a:gate:', each: () => '', line: () => ['A moongate not yet travelled'] },
  {
    prefix: 'a:undead:',
    each: (_g, s) => s.label.slice(s.label.indexOf(': ') + 2),
    line: (cs) => [`The undead first laid to rest: ${cs.join(', ')}`],
  },
];

/** A deed still open, the thing and the place: "The rune, in Trinsic", "The Shrine of Honor". */
function deedHint(g: U4Game, s: Source): string {
  const [, kind, what] = s.id.split(':');
  const n = Number(what);
  switch (kind) {
    case 'town':
      return `${placeCalled(g, s.where!)}, not yet entered`;
    case 'mantra':
      return `The mantra, in ${placeCalled(g, MANTRA_TELLERS[n][0])}`;
    case 'rune': {
      const row = g.data.exe.items.search.runes.find((r) => r.bit === 1 << n);
      return row ? `The rune, in ${placeCalled(g, row.place)}` : 'The rune';
    }
    case 'shrine':
      return `The Shrine of ${virtueName(g, n)}`;
    case 'vision1':
    case 'vision2':
      return `A vision at the Shrine of ${virtueName(g, n)}`;
    case 'companion':
      return `${person(g, [5 + n, 1])}, to join the party`;
    case 'dungeon':
      return `The dungeon ${placeCalled(g, dungeonOf(n))}`;
    case 'stone':
      return n < 6 ? `The stone, in the dungeon ${placeCalled(g, 17 + n)}` : `The stone of ${virtueName(g, n)}`;
    case 'thing':
      return `The ${what}`;
    default:
      return s.label;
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
 * (a lie) or humbly (a boast), a vendor owed, with the gold - and a debt to atone; then, under 99, each pool not full: the words still to be had (who
 * and where), an action virtue's repeatable or a quest virtue's open first acts, the deeds (the thing and the place).
 * Never a source paid only after the virtue's elevation, nor one in no offer, nor a misfortune that pays.
 */
export function openHints(g: U4Game, v: number): string[] {
  const rec = g.karma;
  const src = buildSources(g.data);
  const out: string[] = [];
  // The askers with a boast or a lie to put right: named once, as such, never again as a word still to be had.
  const answering = new Set<string>();
  for (const key of rec.open) {
    const [kind, where] = key.split(':') as [Wrong, string];
    if (kind === 'boast' || kind === 'lie') answering.add(where);
    if (!WRONGS[kind]?.pays.some(([pv]) => pv === v)) continue;
    if (kind === 'vendor') {
      const owed = owedTo(g, Number(where));
      if (owed > 0) out.push(`The reagent shop in ${placeCalled(g, vendorPlace(g, Number(where)))}: ${owed}gp`);
    } else out.push(`Answer ${person(g, at(where))}, ${kind === 'boast' ? 'humbly' : 'truly'}`);
  }
  if (Object.keys(rec.debt[v] ?? {}).some((k) => !rec.open.includes(k))) out.push(`Atone at the Shrine of ${virtueName(g, v)}`);
  const r = readVirtue(rec, src, v, g.s.members[0].cls);
  if (rec.elevated[v] || r.meter >= FULL_METER) return out;
  const pool = (p: Source['pool']): Source[] => src.all.filter((s) => s.pool === p && open(g, s, v));
  if (r.word.fill < 1)
    for (const s of pool('word')) {
      if (!s.leads && answering.has(`${s.where}.${s.who}`)) continue;
      out.push(
        s.leads
          ? askers(
              g,
              s.leads.map((l) => [l.where, l.who]),
            )
          : person(g, [s.where!, s.who!]),
      );
    }
  if (!QUEST_VIRTUES.has(v)) {
    const repeat = REPEAT_HINT[v];
    if (r.action.A < ACTION_FULL && repeat) out.push(repeat);
  } else if ((r.action.fill ?? 1) < 1) {
    const acts = pool('action');
    const grouped = new Set<Source>();
    for (const f of FAMILIES) {
      const mine = acts.filter((s) => s.id.startsWith(f.prefix));
      mine.forEach((s) => grouped.add(s));
      if (mine.length) out.push(...f.line(mine.map((s) => f.each(g, s))));
    }
    for (const s of acts) if (!grouped.has(s)) out.push(s.label);
  }
  if (r.deed.fill < 1) for (const s of pool('deed')) out.push(deedHint(g, s));
  return [...new Set(out)];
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
    `Mercy shown: ${counted(g, 'mercy')}`,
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
