import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { useStore } from '../../src/game/keyStore.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { setDevMode } from '../../src/devMode.ts';
import type { Rules } from '../../src/game/settings.ts';
import { readTitleExe } from '../../src/u4/data/titleExe.ts';
import { K } from '../../src/game/io.ts';
import { applyCheat, CHEATS, cheatsMenu, DEV_CHEATS, karmaWorking } from '../../src/u4/game/cheats.ts';
import type { U4Game } from '../../src/u4/game/game.ts';
import { journalTop, type JournalLine } from '../../src/u4/game/journalPages.ts';
import { elevate, MISFORTUNES, pay, repeat, syncEighths, wrong } from '../../src/u4/game/karma/engine.ts';
import { placeCalled, teller } from '../../src/u4/game/journalHints.ts';
import { hintGroups, openHints, poolBands, statLines } from '../../src/u4/game/karma/hints.ts';
import { debtOf, readVirtue } from '../../src/u4/game/karma/model.ts';
import { newKarmaRecord } from '../../src/u4/game/karma/record.ts';
import { buildSources } from '../../src/u4/game/karma/sources.ts';
import { ledger } from '../../src/u4/game/karma/vendors.ts';
import { readingFor, startsOf } from '../../src/u4/game/newGame.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { data, memoryStore, party } from './magicHelpers.ts';
import { script } from './menuScript.ts';

beforeAll(() => useLexicon(u4Lexicon(data)));
beforeEach(memoryStore);
afterEach(() => useStore());

const [HONESTY, , VALOR, , SACRIFICE, HONOR, SPIRITUALITY, HUMILITY] = [0, 1, 2, 3, 4, 5, 6, 7];
const PAWS = 13;
const nothing = (): void => {};

/** A new character of `virtue`'s class (the gypsy's reading for it), under `rules`, the live numbers synced. */
function newCharacter(virtue: number, rules: Rules = 'story'): U4Game {
  return withLog(virtue, rules).g;
}

/** newCharacter's, with its screen (FakePlatform: the log printed). */
function withLog(virtue: number, rules: Rules = 'story'): { g: U4Game; p: ReturnType<typeof party>['p'] } {
  const { g, p } = party(1);
  const reading = readingFor(readTitleExe(data.files.get('TITLE.EXE')), virtue, () => 0);
  g.s.members[0].cls = virtue;
  g.s.karma = reading.karma.slice();
  g.karma = newKarmaRecord(startsOf(reading));
  g.options.rules = rules;
  syncEighths(g);
  return { g, p };
}

/** Virtue v's card on the Virtues page. */
const card = (g: U4Game, v: number): JournalLine => journalTop(g)[0].open!.lines[v];
/** What the card's page reads. */
const reads = (g: U4Game, v: number): string[] => card(g, v).read!.map((r) => r.text);

describe('the journal’s karma (karma/hints.ts, journalPages.ts)', () => {
  it('reads a new Story paladin’s Honor in its three pools: no words or deeds yet, actions at their start', () => {
    const g = newCharacter(HONOR);
    expect(reads(g, HONOR)).toEqual(expect.arrayContaining(['In word: Untried', 'In action: Untried', 'In deed: Untried']));
    // Every virtue's actions read by their fill as its words and deeds do, whatever its picks.
    const other = newCharacter(VALOR);
    expect(reads(other, HONOR)).toContain('In action: Untried');
  });

  it('cuts the bands where the spec does: every part by its fill', () => {
    const r = readVirtue(newKarmaRecord(Array<number>(8).fill(0)), buildSources(data), HONOR, 0);
    const at = (word: number, action: number, deed = 0) =>
      poolBands({
        ...r,
        word: { ...r.word, fill: word },
        action: { ...r.action, fill: action },
        deed: { ...r.deed, fill: deed },
      });
    expect([0, 0.01, 1 / 3, 2 / 3, 1, 1.2].map((f) => at(f, 0).word)).toEqual(['Untried', 'Begun', 'Growing', 'Strong', 'Full', 'Full']);
    expect([0, 0.01, 1 / 3, 2 / 3, 1, 2].map((f) => at(0, f).action)).toEqual(['Untried', 'Begun', 'Growing', 'Strong', 'Full', 'Full']);
    expect(at(0, 0, 0.5).deed).toBe('Growing');
  });

  it('reads words Growing after the three Trinsic pledges', () => {
    const g = newCharacter(HONOR);
    for (const id of ['w:10.3', 'w:10.12', 'w:10.14']) pay(g, id, nothing);
    expect(reads(g, HONOR)).toContain('In word: Growing');
  });

  it('names who is still to ask on the hint button: 10.3, "<name>, in Trinsic", while his pledge is open', () => {
    const g = newCharacter(HONOR);
    const n = teller(g, [10, 3]).name;
    const who = `${n.charAt(0).toUpperCase()}${n.slice(1)}`;
    expect(openHints(g, HONOR)).toContain(`${who}, in Trinsic`);
    expect(card(g, HONOR).hint).toMatch(new RegExp(`\\n\\nTrinsic:\\n(.+\\. )?${who}[.]`));
    pay(g, 'w:10.3', nothing);
    expect(openHints(g, HONOR)).not.toContain(`${who}, in Trinsic`);
    // A companion's own question carries no karma (2026-12-18): Dupre is asked of nothing.
    expect(openHints(g, HONOR)).not.toContain('Dupre, in Trinsic');
    // Never a source after the virtue's elevation (the Abyss's altars), and never a karma number.
    expect(openHints(g, HONOR).join(' ')).not.toMatch(/altar|\d/i);
  });

  it('names each asker as a name, never with the record’s own full stop before “, in”', () => {
    // Some records' names end in a full stop ("a poor beggar.", "the gate guard."): a hint names them without it.
    for (const v of [0, 1, 2, 3, 4, 5, 6, 7]) {
      const g = newCharacter(v);
      for (const w of [0, 1, 2, 3, 4, 5, 6, 7]) for (const line of openHints(g, w)) expect(line).not.toMatch(/\.,/);
    }
  });

  it('groups the hint by place: what to put right first, then each place in turn, then the rest', () => {
    const g = newCharacter(VALOR); // (a paladin's own companion, Honor's, never joins)
    wrong(g, 'townChest', 'townChest', nothing);
    const groups = hintGroups(g, HONOR);
    expect(groups[0]).toEqual({ title: 'To put right', lines: [`Atone at the Shrine of ${data.exe.names[151 + HONOR]}`] });
    expect(groups.at(-1)!.title).toBe('Elsewhere');
    // The places between, each once, in the places' order, each named as a sentence begins.
    const titles = Array.from({ length: 16 }, (_, i) => {
      const t = placeCalled(g, i + 1);
      return `${t.charAt(0).toUpperCase()}${t.slice(1)}`;
    });
    const places = groups.slice(1, -1).map((x) => titles.indexOf(x.title));
    expect(places.every((n) => n >= 0)).toBe(true);
    expect(places).toEqual([...places].sort((a, b) => a - b));
    expect(new Set(places).size).toBe(places.length);
    // Under its place, a townsman by name alone; his companion to join; the place's own deeds.
    const trinsic = groups.find((x) => x.title === 'Trinsic')!.lines;
    const n = teller(g, [10, 3]).name;
    expect(trinsic).toContain(`${n.charAt(0).toUpperCase()}${n.slice(1)}`);
    expect(trinsic).toContain('Not yet entered');
    expect(trinsic.some((l) => l.endsWith(', to join the party'))).toBe(true);
    // Hawkwind's counsel and Lord British's help: under his castle.
    const castle = groups.find((x) => x.title.endsWith("'s castle"));
    expect(hintGroups(g, HUMILITY)[0].lines).toEqual(expect.arrayContaining(['Lord British first asked for help']));
    expect(hintGroups(g, SPIRITUALITY).some((x) => x.lines.includes("Hawkwind's counsel first heard"))).toBe(true);
    expect(castle === undefined || castle === groups[1]).toBe(true);
    // The card's hint: a group a paragraph, its heading on a line of its own, a blank line between.
    expect(card(g, HONOR).hint).toMatch(/^Still open:\n\nTo put right:\nAtone at the Shrine of [A-Za-z]+\.\n\n/);
  });

  it('says where each deed still open lies: the shrine, the dungeon, its stone, the things and who tells of them', () => {
    const g = newCharacter(HONOR);
    const honor = data.exe.names[151 + HONOR];
    const shame = placeCalled(g, 17 + HONOR);
    const flat = openHints(g, HONOR);
    expect(flat.some((h) => new RegExp(`^The Shrine of ${honor}, (beside|[a-z-]+ of) [A-Z]`).test(h))).toBe(true);
    expect(flat.some((h) => new RegExp(`^A vision at the Shrine of ${honor}, (beside|[a-z-]+ of) [A-Z]`).test(h))).toBe(true);
    expect(flat.some((h) => new RegExp(`^The dungeon ${shame}, (beside|[a-z-]+ of) [A-Z]`).test(h))).toBe(true);
    expect(flat.some((h) => new RegExp(`^The stone, in the dungeon ${shame}, (beside|[a-z-]+ of) [A-Z]`).test(h))).toBe(true);
    // The book, of truth, Honor's: under the Lycaeum, where its teller is.
    const lycaeum = hintGroups(g, HONOR).find((x) => x.title === 'The Lycaeum')!.lines;
    expect(lycaeum.some((l) => /^The book: [A-Z].* tells of it$/.test(l))).toBe(true);
    // Hythloth, Humility's: its way in below Lord British's castle.
    const humble = openHints(newCharacter(HONOR), HUMILITY);
    expect(humble.some((h) => h.startsWith(`The dungeon ${placeCalled(g, 23)}, `) && h.endsWith(`below ${placeCalled(g, 1)}`))).toBe(true);
  });

  it('names the gold owed to a vendor, the one number a hint gives, and the shrine to atone at', () => {
    const g = newCharacter(HONOR);
    const shop = data.exe.shops.reagents.byPlace[PAWS - 1] - 1;
    ledger(g, shop, 0, 5, nothing);
    expect(openHints(g, HONESTY)).toContain('The reagent shop in Paws: 10gp');
    expect(card(g, HONOR).hint).toContain('The reagent shop in Paws: 10gp');
    wrong(g, 'townChest', 'townChest', nothing);
    expect(openHints(g, HONOR)).toContain(`Atone at the Shrine of ${data.exe.names[151 + HONOR]}`);
  });

  it('names an open repeatable for an action virtue under full, and a quest virtue’s open firsts', () => {
    const g = newCharacter(HONOR);
    expect(openHints(g, VALOR).length).toBeGreaterThan(0);
    expect(openHints(g, 4).some((h) => / in [A-Z][a-z]+ not yet given to$/.test(h))).toBe(true);
  });

  it('never hints a misfortune that pays: they come of play, not sought', () => {
    const g = newCharacter(HONOR);
    const src = buildSources(data);
    const labels = [...MISFORTUNES.keys()].map((id) => src.byId.get(id)!.label);
    expect(labels).toHaveLength(8);
    const hinted = [...openHints(g, SACRIFICE), ...openHints(g, HUMILITY)];
    for (const l of labels) expect(hinted).not.toContain(l);
    // (Their virtues' other firsts are still hinted.)
    expect(hinted).toContain(src.byId.get('a:bloodFirst')!.label);
  });

  it('asks a boast put right humbly and a lie truly, each asker on one line', () => {
    const g = newCharacter(HONOR);
    const name = (where: number, who: number): string => {
      const n = teller(g, [where, who]).name;
      return `${n.charAt(0).toUpperCase()}${n.slice(1)}, in ${teller(g, [where, who]).place}`;
    };
    const boaster = name(12, 6);
    const liar = name(13, 12);
    expect(openHints(g, HUMILITY)).toContain(boaster);
    expect(openHints(g, HONESTY)).toContain(liar);
    wrong(g, 'boast', 'boast:12.6', nothing);
    wrong(g, 'lie', 'lie:13.12', nothing);
    expect(openHints(g, HUMILITY)).toContain(`Answer ${boaster}, humbly`);
    expect(openHints(g, HUMILITY)).not.toContain(boaster);
    expect(openHints(g, HONESTY)).toContain(`Answer ${liar}, truly`);
    expect(openHints(g, HONESTY)).not.toContain(liar);
  });

  it('counts Valor’s victories on its card', () => {
    const g = newCharacter(HONOR);
    for (let i = 0; i < 3; i++) repeat(g, 'victory', nothing);
    expect(statLines(g, VALOR)).toContain('Victories: 3');
    // Behind Y on its page (the owner's, 2026-12-02): the counts its hint shows, "Y: Hint" at the page's foot.
    expect(reads(g, VALOR)).not.toContain('Victories: 3');
    expect(reads(g, VALOR).at(-1)).toBe('Y: Hint');
    expect(card(g, VALOR).more!.map((r) => r.text)).toContain('Victories: 3');
    expect(statLines(g, VALOR)).toContain(`Dungeon levels reached: 0 of 56`);
  });

  it('shows Classic’s card as it was: no pools, stats or open hints', () => {
    const g = newCharacter(HONOR, 'classic');
    for (let i = 0; i < 3; i++) repeat(g, 'victory', nothing);
    const all = [...reads(g, HONOR), ...reads(g, VALOR)].join(' | ');
    expect(all).not.toMatch(/In word|In action|In deed|Victories/);
    expect(all).not.toContain('Y: Hint');
    expect(card(g, HONOR).more).toBeUndefined();
    expect(card(g, HONOR).hint).not.toContain('Dupre, in Trinsic');
    expect(card(g, HONOR).hint).toMatch(/^It rises/);
  });
});

describe('the cheats’ karma (cheats.ts)', () => {
  const gold = CHEATS.find((c) => c.label === 'Gold +500')!;
  // A player's game: the development cheats off (the tests' own default is on, as the dev server's).
  beforeEach(() => setDevMode(false));
  afterEach(() => setDevMode(true));

  it('charges nothing while the development cheats are on: the pilot’s and the developers’ Modern (the owner’s, 2026-12-17)', async () => {
    setDevMode(true);
    const { g } = withLog(HONOR, 'modern');
    await applyCheat(g, gold);
    await applyCheat(g, CHEATS.find((c) => c.label === 'Full restore')!);
    expect(debtOf(g.karma, HONESTY)).toBe(0);
  });

  it('charges a Modern cheat Honesty 2, quietly: the cheat’s own words, nothing more', async () => {
    const { g, p } = withLog(HONOR, 'modern');
    const log = p.log;
    expect(await applyCheat(g, gold)).toBe(`Gold: ${g.s.gold}.`);
    expect(debtOf(g.karma, HONESTY)).toBe(2);
    expect(p.log).toBe(log);
    await applyCheat(g, gold);
    expect(debtOf(g.karma, HONESTY)).toBe(4);
  });

  it('charges nothing for a Modern cheat that did nothing: Add word with no word', async () => {
    const { g, p } = withLog(HONOR, 'modern');
    g.options.input = 'letters';
    script(g, p, ['Add word', K.Enter, K.Enter, K.Escape]);
    await cheatsMenu(g);
    expect(p.log).toContain('No word added.');
    expect(debtOf(g.karma, HONESTY)).toBe(0);
  });

  it('says the Eighth a Modern cheat loses, after the cheat’s own words', async () => {
    const g = newCharacter(HONOR, 'modern');
    const src = buildSources(data);
    for (const s of src.all) if (!s.late && !s.bonus && s.pays.some(([v]) => v === HONESTY)) g.karma.done.push(s.id);
    syncEighths(g);
    expect(readVirtue(g.karma, src, HONESTY, HONOR).meter).toBe(99);
    elevate(g, HONESTY);
    const said = await applyCheat(g, gold);
    expect(said).toBe(`Gold: ${g.s.gold}. ${data.exe.shrine.lines.lostEighth}`);
    expect(g.karma.elevated[HONESTY]).toBe(false);
  });

  it('charges a Story cheat nothing, nor a development cheat in Modern', async () => {
    const g = newCharacter(HONOR, 'story');
    await applyCheat(g, gold);
    expect(debtOf(g.karma, HONESTY)).toBe(0);
    const m = newCharacter(HONOR, 'modern');
    await applyCheat(m, DEV_CHEATS.find((c) => c.label === 'Mix 10 of every spell')!);
    expect(debtOf(m.karma, HONESTY)).toBe(0);
  });

  it('shows the working on the development tier: Classic’s number beside the meter, the pools, the debt, the counters', () => {
    expect(DEV_CHEATS.some((c) => c.label === 'Karma...')).toBe(true);
    const g = newCharacter(HONOR, 'modern');
    ledger(g, data.exe.shops.reagents.byPlace[PAWS - 1] - 1, 0, 5, nothing);
    repeat(g, 'victory', nothing);
    const text = karmaWorking(g, HONOR);
    expect(text).toMatch(/Classic \d+, meter \d+/);
    expect(text).toMatch(/Word: once 0, incidental 0, offered \d+/);
    // The vendor owed: Honor 4 into its debt, after the cap - the good its start alone.
    expect(text).toMatch(/Action: once 0, incidental 0, offered \d+/);
    expect(text).toMatch(/Deed: once 0, incidental 0, offered \d+/);
    expect(text).toMatch(/Good 7\.50? \(start 7\.5\), debt 4, mark 0\./);
    expect(text).toContain('Debt: vendor:2 4.');
    expect(text).toContain('victory 1');
  });
});
