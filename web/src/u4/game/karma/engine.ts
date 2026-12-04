/**
 * karma/engine.ts
 *
 * The calls the game makes of Story's and Modern's karma (the spec's "The model" and "Two systems, side by side"): a
 * source paid, a repeatable done, a wrong, a wrong put right, atonement, the skull, an elevation - each kept in the
 * record (record.ts) in every mode, as both systems run in every mode. Where the new model is live (record.live, which
 * syncKarma keeps to the rules: Story and Modern), each change is read again (model.ts) into g.s.karma, PARTY.SAV's
 * eight in 1985's meaning (1-99, 0 an Eighth), and an act that brings an elevated virtue's meter down under 99 loses
 * its Eighth, as 1985's karma_dec did. Classic's numbers move by virtue.ts deed() alone.
 */

import type { U4Game } from '../game.ts';
import { sayInTint, tintSince } from './tint.ts';
import { paidXp } from '../questXp.ts';
import { debtOf, readVirtue } from './model.ts';
import { addOnce, type KarmaRecord } from './record.ts';
import { buildSources, QUEST_VIRTUES, REPEATS, WRONGS, type Repeatable, type Sources, type Wrong } from './sources.ts';

export type Say = (text: string) => void;

const VIRTUES = 8;
const ACTION_FULL = 37;
const ACTION_FLOOR = -33;
/** What a cycle meditated at the virtue's own shrine pays of its debt. */
const ATONE_A_CYCLE = 3;
/** The wrongs that land once ever per key (Jude's promise broken), marked in `done`. */
const ONCE: ReadonlySet<Wrong> = new Set(['judeBroken']);
const EPSILON = 1e-9;

const sourcesOf = (g: U4Game): Sources => buildSources(g.data);
const avatarClass = (g: U4Game): number => g.s.members[0].cls;
const newLive = (g: U4Game): boolean => g.karma.live === 'new';

/**
 * Virtue v's meter as the model computes it, unrounded, an Eighth or not (its pools' shares less the mark uncovered:
 * an Eighth makes only the meter read 0): what an act lowering an elevated virtue is measured by.
 */
function computed(rec: KarmaRecord, src: Sources, v: number, cls: number): number {
  const r = readVirtue(rec, src, v, cls);
  return r.word.share + r.action.share + r.deed.share - r.mark;
}

/** The elevated virtues' computed meters now, by virtue (the others left out). */
function elevatedMeters(rec: KarmaRecord, src: Sources, cls: number): Map<number, number> {
  const out = new Map<number, number>();
  for (let v = 0; v < VIRTUES; v++) if (rec.elevated[v]) out.set(v, computed(rec, src, v, cls));
  return out;
}

/** Every virtue's computed meter now (computed), in virtue order. */
const allMeters = (rec: KarmaRecord, src: Sources, cls: number): number[] =>
  Array.from({ length: VIRTUES }, (_, v) => computed(rec, src, v, cls));

/** The elevated virtues an act lowered under 99: `before` their meters before it (elevatedMeters). */
function lostBy(rec: KarmaRecord, src: Sources, cls: number, before: ReadonlyMap<number, number>): number[] {
  const lost: number[] = [];
  for (const [v, was] of before) {
    const now = computed(rec, src, v, cls);
    if (now < was - EPSILON && Math.round(now) < 99) lost.push(v);
  }
  return lost;
}

/** The meters written to g.s.karma (an Eighth 0), where the new model is live. */
function writeMeters(g: U4Game): void {
  const rec = g.karma;
  const src = sourcesOf(g);
  const cls = avatarClass(g);
  for (let v = 0; v < VIRTUES; v++) g.s.karma[v] = readVirtue(rec, src, v, cls).meter;
}

/**
 * A change to the record, then - where the new model is live - its consequence: the karma's moves counted (a rise of
 * any virtue's meter up, a fall down: g.karmaMoves, for the tint), each elevated virtue it brought down under 99 loses
 * its Eighth (the line said; Classic's 0 there made 99, as karma_dec makes it), and the meters written. Classic live,
 * the record alone changes, and nothing is counted.
 */
function change<T>(g: U4Game, say: Say, act: () => T): T {
  if (!newLive(g)) return act();
  const src = sourcesOf(g);
  const cls = avatarClass(g);
  const before = elevatedMeters(g.karma, src, cls);
  const was = allMeters(g.karma, src, cls);
  const out = act();
  const rec = g.karma;
  const now = allMeters(rec, src, cls);
  if (now.some((m, v) => m > was[v] + EPSILON)) g.karmaMoves.up++;
  if (now.some((m, v) => m < was[v] - EPSILON)) g.karmaMoves.down++;
  for (const v of lostBy(rec, src, cls, before)) {
    say(g.data.exe.shrine.lines.lostEighth);
    rec.elevated[v] = false;
    if (rec.classic[v] === 0) rec.classic[v] = 99;
  }
  writeMeters(g);
  return out;
}

/** What a new entry may add to virtue v's debt before its actions (A = s + E - X) reach -33. */
function debtRoom(rec: KarmaRecord, src: Sources, v: number, cls: number): number {
  const { A, debt } = readVirtue(rec, src, v, cls).action; // debt: X, capped; A + X = s + E
  return Math.max(0, A + debt - debtOf(rec, v) - ACTION_FLOOR);
}

/** `n` paid off virtue v's debt, its oldest entries first (an entry paid off gone); what was left of `n`. */
function payDebt(rec: KarmaRecord, v: number, n: number): number {
  const debt = rec.debt[v];
  for (const key of Object.keys(debt)) {
    if (n <= 0) break;
    const paid = Math.min(n, debt[key]);
    debt[key] -= paid;
    n -= paid;
    if (debt[key] <= EPSILON) delete debt[key];
  }
  return n;
}

/** An action virtue's gain: its debt first, then its earned value, never past full (37 - s). */
function gain(rec: KarmaRecord, v: number, n: number): void {
  const left = payDebt(rec, v, n);
  rec.earned[v] = Math.min(Math.max(0, ACTION_FULL - rec.starts[v]), rec.earned[v] + left);
}

/**
 * A once-only source paid (its id from sources.ts): false if it is unknown, done already, or forfeit. A word or deed
 * fills its pool by share; an action pays an action virtue's debt first, then its earned value, and fills a quest
 * virtue's action pool by share.
 */
export function pay(g: U4Game, id: string, say: Say): boolean {
  const s = sourcesOf(g).byId.get(id);
  const rec = g.karma;
  if (!s || rec.done.includes(id) || rec.forfeit.includes(id)) return false;
  const done = change(g, say, () => {
    rec.done.push(id);
    if (s.pool === 'action') for (const [v, points] of s.pays) if (!QUEST_VIRTUES.has(v)) gain(rec, v, points * (s.weight ?? 1));
    return true;
  });
  // A milestone of the quest among them: its experience (questXp.ts, Story and Modern).
  paidXp(g, id, say);
  return done;
}

/** A repeatable done (an action virtue's, the spec's table): counted, and each of its virtues' gains (debt first). */
export function repeat(g: U4Game, kind: Repeatable, say: Say): void {
  const rec = g.karma;
  change(g, say, () => {
    rec.counts[kind] = (rec.counts[kind] ?? 0) + 1;
    for (const [v, points] of REPEATS[kind]) gain(rec, v, points);
  });
}

/** A stats counter added to (`n`, 1 if none): a count of acts the journal and the record's questions read, never karma. */
export function count(g: U4Game, stat: string, n = 1): void {
  g.karma.counts[stat] = (g.karma.counts[stat] ?? 0) + n;
}

/**
 * A wrong (sources.ts WRONGS) into the debt under `key`: "lie:13.12", "vendor:2", "townChest". One to put right
 * lands once while its key is open (record.open), whatever is paid of it meanwhile; an atoned one adds to its entry
 * each time, but Jude's promise broken lands once ever. No
 * entry takes the actions under -33. True if it landed.
 */
export function wrong(g: U4Game, kind: Wrong, key: string, say: Say): boolean {
  const rec = g.karma;
  if (!lands(rec, kind, key)) return false;
  return change(g, say, () => {
    land(rec, sourcesOf(g), avatarClass(g), kind, key);
    return true;
  });
}

/** Whether wrong `kind` lands under `key`: not one to put right whose key is open still, nor a once-only one landed. */
const lands = (rec: KarmaRecord, kind: Wrong, key: string): boolean =>
  !(WRONGS[kind].mend === 'putRight' && rec.open.includes(key)) && !(ONCE.has(kind) && rec.done.includes(`x:${key}`));

/** Wrong `kind` landed under `key` (lands): its key open or marked once, its entries added, none past -33. */
function land(rec: KarmaRecord, src: Sources, cls: number, kind: Wrong, key: string): void {
  const w = WRONGS[kind];
  if (w.mend === 'putRight') rec.open.push(key);
  if (ONCE.has(kind)) rec.done.push(`x:${key}`);
  for (const [v, points] of w.pays) {
    const n = Math.min(-points, debtRoom(rec, src, v, cls));
    if (n > 0) rec.debt[v][key] = (rec.debt[v][key] ?? 0) + n;
  }
}

/**
 * A wrong put right (the asker answered truly, the vendor repaid): its key no longer open, and what is left of its
 * entry gone in every virtue. True if anything was.
 */
export function putRight(g: U4Game, key: string, say: Say): boolean {
  const rec = g.karma;
  if (!rec.open.includes(key) && !rec.debt.some((d) => key in d)) return false;
  return change(g, say, () => {
    rec.open = rec.open.filter((k) => k !== key);
    for (const d of rec.debt) delete d[key];
    return true;
  });
}

/**
 * `cycles` meditated at virtue v's own shrine: 3 a cycle off its debt, oldest entries first; never an earning, and so
 * never an Eighth lost. What it paid.
 */
export function atone(g: U4Game, v: number, cycles: number, say: Say = () => {}): number {
  const rec = g.karma;
  const want = ATONE_A_CYCLE * Math.max(0, cycles);
  if (want === 0 || Object.keys(rec.debt[v]).length === 0) return 0;
  return change(g, say, () => want - payDebt(rec, v, want));
}

/**
 * Virtue v's debt atoned in full at once (the development tier's Raise a virtue, the owner's, 2026-11-30): every entry of
 * its debt gone, and a wrong to put right that now owes no virtue anything no longer asked for - but a vendor still owed
 * gold, which only the gold settles. Never an earning, and so never an Eighth lost.
 */
export function atoneAll(g: U4Game, v: number, say: Say = () => {}): void {
  const rec = g.karma;
  change(g, say, () => {
    rec.debt[v] = {};
    rec.open = rec.open.filter((key) => key.startsWith('vendor:') || rec.debt.some((d) => key in d));
  });
}

/** A word lost for good by a false first answer (the question's `w:` id); a word already paid stays paid. */
export function forfeitWord(g: U4Game, id: string): void {
  const rec = g.karma;
  if (rec.done.includes(id) || rec.forfeit.includes(id)) return;
  // Forfeiting only lowers what is open, so the bar: no meter falls by it.
  change(
    g,
    () => {},
    () => addOnce(rec.forfeit, id),
  );
}

/** The skull held aloft: every virtue's mark of 1, once ever (none once it has been cast). */
export function skullAloft(g: U4Game, say: Say): void {
  const rec = g.karma;
  if (rec.mark === 1 || rec.done.includes('d:skull')) return;
  change(g, say, () => {
    rec.mark = 1;
  });
}

/** The skull cast into the Abyss: the mark lifted, and the deed of it paid (`d:skull`). */
export function skullCast(g: U4Game, say: Say): void {
  const rec = g.karma;
  change(g, say, () => {
    rec.mark = 0;
  });
  pay(g, 'd:skull', say);
}

/**
 * Virtue v elevated (the shrine's three cycles at 99): an Eighth shared by both systems - the record notes it, and
 * Classic's number and g.s.karma read 0, whichever is live.
 */
export function elevate(g: U4Game, v: number): void {
  g.karma.elevated[v] = true;
  g.karma.classic[v] = 0;
  g.s.karma[v] = 0;
}

/** An act atRiskAll weighs: a wrong under its key (none: as a new entry), or the skull's mark. */
export type Risked = readonly [kind: Wrong | 'mark', key?: string];

/**
 * The elevated virtues the wrong `kind` (or the skull's mark) would lose, the new model live: for Story's question
 * before the act (virtue.ts keepsEighth). With `key`, the wrong as it would land under it (none where its key is
 * open); without, as a new entry. Classic live, none: only the live system loses an Eighth.
 */
export function atRisk(g: U4Game, kind: Wrong | 'mark', key = `?${kind}`): number[] {
  return atRiskAll(g, [[kind, key]]);
}

/**
 * The elevated virtues the `acts` landing together would lose (atRisk's, each on the one copy of the record in turn):
 * two wrongs of one act - the skull's mark and Jude's promise broken - can
 * lose an Eighth that neither loses alone.
 */
export function atRiskAll(g: U4Game, acts: readonly Risked[]): number[] {
  if (!newLive(g)) return [];
  const real = g.karma;
  if (!real.elevated.some((e) => e)) return [];
  const rec = structuredClone(real);
  const src = sourcesOf(g);
  const cls = avatarClass(g);
  const before = elevatedMeters(rec, src, cls);
  for (const [kind, key = `?${kind}`] of acts) {
    if (kind === 'mark') {
      if (rec.mark !== 1 && !rec.done.includes('d:skull')) rec.mark = 1;
    } else if (lands(rec, kind, key)) land(rec, src, cls, kind, key);
  }
  return lostBy(rec, src, cls, before);
}

/** The karma's moves so far (U4Game.karmaMoves), a copy: the mark movedSince reads from. */
export const movesMark = (g: U4Game): { up: number; down: number } => ({ ...g.karmaMoves });

/**
 * Which way the live new model's meters moved since `before` (movesMark), as Ultima V's movedSince: -1 a fall (which
 * outweighs a rise), 1 a rise, 0 neither - always 0 while Classic is live (no tint in Classic).
 */
export function movedSince(g: U4Game, before: { up: number; down: number }): -1 | 0 | 1 {
  const m = g.karmaMoves;
  return m.down > before.down ? -1 : m.up > before.up ? 1 : 0;
}

/** Classic's eight numbers now: g.s.karma while Classic is live, else the record's. */
export const classicKarma = (g: U4Game): readonly number[] => (g.karma.live === 'classic' ? g.s.karma : g.karma.classic);

/**
 * The live system kept to the rules (Classic's numbers for Classic, the new model's meters for Story and Modern): at a
 * new game's end, at a restore, at each turn. Where it matches, nothing - but, Classic live, an Eighth is what its
 * numbers say (a 0 is one: a save from before the record, a cheat). Where it does not, the numbers swap: g.s.karma
 * becomes the other system's, the record keeps Classic's; nothing is reconciled, and no Eighth is lost or gained.
 */
export function syncKarma(g: U4Game): void {
  const rec = g.karma;
  const k = g.s.karma;
  if (rec.live === 'classic') for (let v = 0; v < VIRTUES; v++) rec.elevated[v] = k[v] === 0;
  const want = g.options.rules === 'classic' ? 'classic' : 'new';
  if (rec.live === want) return;
  if (want === 'new') {
    rec.classic = k.slice(0, VIRTUES);
    rec.live = 'new';
    writeMeters(g);
  } else {
    for (let v = 0; v < VIRTUES; v++) k[v] = rec.elevated[v] ? 0 : rec.classic[v] || 99;
    rec.live = 'classic';
  }
}

/**
 * The meters read again into g.s.karma where the new model is live (syncKarma leaves them be where it already was): at
 * a restore, so a save's numbers from before a re-tuning of the model read as the model now has them.
 */
export function rereadMeters(g: U4Game): void {
  if (newLive(g)) writeMeters(g);
}

const HUMBLED = 'You feel... humbled.';
const SELFLESS = 'You feel... selfless.';
/**
 * The misfortunes that pay (the spec's "misfortunes that pay"): the line each says, by what it is the first of. They
 * come of play, never sought: the journal's hints never name them (karma/hints.ts).
 */
export const MISFORTUNES: ReadonlyMap<string, string> = new Map([
  ...['a:fled', 'a:slept', 'a:fell', 'a:robbed', 'a:refused'].map((id): [string, string] => [id, HUMBLED]),
  ...['a:poisoned', 'a:diedFirst', 'a:wonWithDead'].map((id): [string, string] => [id, SELFLESS]),
]);

/**
 * A misfortune that pays (id): paid, and - when it paid, outside Classic - its one line said in blue (written in the
 * tint, karma/tint.ts sayInTint: never recoloured from a mark, which may hold the act's own folded step); the act's own words stay as they were: its rise is its line's alone, never counted in the
 * karma's moves (movedSince), so the act's words, tinted by them (a hurt member's flight), are tinted by its other
 * moves only. In Classic the record keeps it and nothing is said.
 */
export function misfortune(g: U4Game, id: string, say: Say): void {
  const up = g.karmaMoves.up;
  const paidNow = pay(g, id, say);
  g.karmaMoves.up = up;
  if (!paidNow || g.options.rules === 'classic') return;
  const line = MISFORTUNES.get(id);
  if (!line) return;
  sayInTint(g, 1, () => say(line));
}

/** A source paid (pay) for the act whose words began at `since` (logMark): those words tinted blue if the meter rose. */
export function paid(g: U4Game, id: string, say: Say, since: number): void {
  const before = movesMark(g);
  pay(g, id, say);
  tintSince(g, since, movedSince(g, before));
}
