/**
 * karma/migrate.ts
 *
 * A save from before the record (the spec's "Two systems": its record begun empty) has its record filled in from what
 * its own state proves was done: a source the party can never do again (a rune found, a companion joined) left open
 * would hold its pool's bar up for good, so a mid-game save could never reach 99. Each source the save proves is
 * marked done (paid, as the engine pays it, nothing said). What the save cannot prove stays open. (A companion's own
 * question, once forfeit as they joined, carries no karma now: the owner's, 2026-12-18.)
 */

import { readTown } from '../../data/maps.ts';
import { heardBy } from '../../data/talk.ts';
import { readParty, type Party } from '../../state/party.ts';
import { DUNGEON_VIRTUE, FIRST_DUNGEON } from '../dungeon.ts';
import type { U4Game } from '../game.ts';
import { mantraHeard } from '../journal.ts';
import { holdsMystic, ITEM } from '../search.ts';
import { PLACE_FILES } from '../town.ts';
import { pay } from './engine.ts';
import type { KarmaRecord } from './record.ts';
import { ASKERS, buildSources, type Lead, type Sources } from './sources.ts';

const VIRTUES = 8;
const FIRST_TOWN = 5;
/** The things found by their item bits (search.ts ITEM), and the principles' things among them. */
const FOUND = ['skull', 'candle', 'book', 'bell', 'horn', 'wheel'] as const;
const THINGS: ReadonlySet<string> = new Set(['book', 'candle', 'bell']);

/** Each map of place `where` (Castle Britannia's two floors), its slots' TLK records. */
function talkOf(g: U4Game, where: number): Uint8Array[] {
  const file = PLACE_FILES[where - 1];
  return (where === 1 ? ['LCB_1', 'LCB_2'] : [file]).map((f) => readTown(g.data.files.get(`${f}.ULT`)).npcs.talk);
}

/** Whether lead `l`'s keyword was asked of its giver and answered (talk.ts topicSaid, by the record; before, the slot). */
function leadHeard(g: U4Game, l: Lead): boolean {
  if (g.words.wasHeard(l.where, heardBy(l.who), l.topic)) return true;
  return talkOf(g, l.where).some((talk) => [...talk].some((who, slot) => who === l.who && g.words.wasHeard(l.where, slot, l.topic)));
}

/** The source ids the save's state proves done. */
export function provenDone(g: U4Game): string[] {
  const s = g.s;
  const j = g.journal;
  const out: string[] = [];
  const has = (bit: number): boolean => (s.items & (1 << bit)) !== 0;
  const runes = g.data.exe.items.search.runes;
  const elevated = (v: number): boolean => s.karma[v] === 0;
  for (let v = 0; v < VIRTUES; v++) {
    // A rune held (an elevation needs it at the shrine).
    if (s.runes & runes[v].bit || elevated(v)) out.push(`d:rune:${v}`, `d:find:rune${v}`);
    if (s.stones & (1 << v)) out.push(`d:stone:${v}`, `d:find:stone${v}`);
    // A vision is had meditating at the shrine, an elevation too: both the shrine entered and a cycle there.
    const visions = j.visions.filter((n) => Math.floor(n / 3) === v).length;
    if (visions >= 1 || elevated(v)) out.push(`d:shrine:${v}`, `a:shrine:${v}`);
    if (visions >= 1) out.push(`d:vision1:${v}`);
    if (visions >= 2) out.push(`d:vision2:${v}`);
    if (mantraHeard(g, v) || elevated(v)) out.push(`d:mantra:${v}`);
  }
  for (const t of FOUND)
    if (has(ITEM[t]) || (t === 'skull' && has(ITEM.castSkull))) {
      out.push(`d:find:${t}`);
      if (THINGS.has(t)) out.push(`d:thing:${t}`);
    }
  if (has(ITEM.castSkull)) out.push('d:skull');
  if (holdsMystic(g, 'armour')) out.push('d:find:mysticArmour');
  if (holdsMystic(g, 'weapon')) out.push('d:find:mysticWeapons');
  for (const m of s.members.slice(1, s.size)) out.push(`d:companion:${m.cls}`);
  for (const loc of j.entered) {
    if (loc >= FIRST_TOWN && loc < FIRST_TOWN + VIRTUES) out.push(`d:town:${loc - FIRST_TOWN}`);
    const d = loc - FIRST_DUNGEON;
    if (d >= 0 && d < DUNGEON_VIRTUE.length) out.push(`d:dungeon:${DUNGEON_VIRTUE[d]}`);
  }
  // Lord British alone raises a level: the Avatar's, past the level its class began at (PARTY.NEW's of the class).
  const cls = s.members[0].cls;
  const began = readParty(g.data.files.get('PARTY.NEW')).members.find((m) => m.cls === cls);
  const level = (hp: number): number => Math.max(1, Math.floor(hp / 100));
  if (began) for (let n = level(began.maxHp) + 1; n <= level(s.members[0].maxHp); n++) out.push(`a:lbRaise:${n}`);
  // The leads asked of their givers.
  for (const x of buildSources(g.data).all) if (x.leads?.some((l) => leadHeard(g, l))) out.push(x.id);
  return out;
}

/** The record of a save from before it (just begun: restoreU4) filled in from the save: the sources its state proves done paid. */
export function migrateKarma(g: U4Game): void {
  for (const id of provenDone(g)) pay(g, id, () => {});
}

/**
 * A loaded record's retired ids dropped (saves.ts restoreU4): done and forfeit ids no source has now, the old
 * belied-confession marks and their debts, and the wrongs no asker charges now (the owner's, 2026-12-18): a boast
 * kept open for an asker no longer a boast (the always/never askers', a companion's) and a lie for an avatar question.
 * Hawkwind's old sources (one a virtue asked, and his first counsel) become his one source, done if any was.
 * A dungeon reached to level 8 has its deepest act (a:deepest:<d>) besides.
 */
export function dropRetired(rec: KarmaRecord, src: Sources): void {
  if (rec.done.some((id) => id.startsWith('a:hawkwind:') || id === 'a:hawkwindFirst') && !rec.done.includes('a:hawkwind'))
    rec.done.push('a:hawkwind');
  // A dungeon taken to level 8 before its deepest became an act of its own (2026-12-18): the act had (none for the
  // Abyss's - no such source, so dropped below as any retired id is).
  for (const id of [...rec.done]) {
    const m = /^d:depth:(\d):8$/.exec(id);
    if (m && !rec.done.includes(`a:deepest:${m[1]}`)) rec.done.push(`a:deepest:${m[1]}`);
  }
  const kept = (id: string): boolean => (id.startsWith('x:') ? !id.startsWith('x:belied:') : src.byId.has(id));
  rec.done = rec.done.filter(kept);
  rec.forfeit = rec.forfeit.filter(kept);
  const retired = (key: string): boolean =>
    key.startsWith('belied:') ||
    (key.startsWith('boast:') && !ASKERS.humble.includes(key.slice(6))) ||
    (key.startsWith('lie:') && ASKERS.secret.includes(key.slice(4)));
  rec.open = rec.open.filter((key) => !retired(key));
  for (const d of rec.debt) for (const key of Object.keys(d)) if (retired(key)) delete d[key];
}

/**
 * A saved record brought up to version 2, before it is validated (saves.ts restoreU4); anything else (none, junk, a
 * version-2 record) passed on as it is. Version 1 kept both tracks in one place: where the new model was live, PARTY.SAV's
 * eight bytes held its meters and the record held Classic's numbers. Parted (the owner's, 2026-12-18), the bytes are
 * Classic's alone: Classic's numbers go back into `s.karma` (an Eighth the record held as 0), and `live` and `classic`
 * go. The scale changed with it (karma/model.ts): a start of 20 + 5 a pick becomes 2.5 a pick, each wrong's entry is
 * doubled as the wrongs were, the skull's once-only mark of 1 becomes one use's 5, and the action virtues' earned value
 * goes (their repeatables' counts are kept, and read now).
 */
export function upgradeKarma(raw: unknown, s: Party): unknown {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return raw;
  const o = raw as Record<string, unknown>;
  if (o.version === 2) return raw;
  const out: Record<string, unknown> = { ...o, version: 2 };
  const classic = o.classic;
  const elevated: unknown[] = Array.isArray(o.elevated) ? o.elevated : [];
  if (o.live === 'new' && Array.isArray(classic) && classic.length === VIRTUES)
    for (let v = 0; v < VIRTUES; v++) {
      const k: unknown = classic[v];
      if (elevated[v] === true) s.karma[v] = 0;
      else if (typeof k === 'number' && Number.isInteger(k) && k >= 0 && k <= 99) s.karma[v] = k || 99;
    }
  delete out.live;
  delete out.classic;
  const num = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
  if (Array.isArray(o.starts)) out.starts = o.starts.map((x: unknown) => (num(x) ? Math.max(0, (x - 20) / 2) : x));
  if (Array.isArray(o.debt))
    out.debt = o.debt.map((d: unknown) =>
      d && typeof d === 'object' && !Array.isArray(d)
        ? Object.fromEntries(Object.entries(d as Record<string, unknown>).map(([k, n]) => [k, num(n) ? n * 2 : n]))
        : d,
    );
  if (o.mark === 1) out.mark = 5;
  delete out.earned;
  return out;
}
