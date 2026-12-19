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
import {
  atoneAll,
  elevate,
  MISFORTUNES,
  pay,
  putRight,
  repeat,
  skullAloft,
  skullCast,
  syncEighths,
  wrong,
} from '../../src/u4/game/karma/engine.ts';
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

const [HONESTY, COMPASSION, VALOR, , SACRIFICE, HONOR, SPIRITUALITY, HUMILITY] = [0, 1, 2, 3, 4, 5, 6, 7];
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
    expect(reads(g, HONOR)).toEqual(expect.arrayContaining(['In word: Untried', 'In action: Untried', 'Quests:']));
    expect(reads(g, HONOR)).not.toContain('In deed: Untried');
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

  it('groups the hint by place: the wrongs first, then each place in turn, then the rest', () => {
    const g = newCharacter(VALOR); // (a paladin's own companion, Honor's, never joins)
    wrong(g, 'townChest', 'townChest', nothing);
    const groups = hintGroups(g, HONOR);
    expect(groups[0]).toEqual({
      title: 'Wrongs',
      lines: [`A town's chest taken (-6). Atone at the Shrine of ${data.exe.names[151 + HONOR]}`],
    });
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
    expect(card(g, HONOR).hint).toMatch(/^Still open:\n\nWrongs:\nA town's chest taken \(-6\)\. Atone at the Shrine of [A-Za-z]+\.\n\n/);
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

  it('lists the skull’s mark on every virtue’s Wrongs while it stands, gone once the skull is cast (the final review’s)', () => {
    const g = newCharacter(HONOR);
    skullAloft(g, nothing);
    skullAloft(g, nothing);
    for (const v of [HONESTY, COMPASSION, HONOR]) expect(openHints(g, v)[0]).toBe("The skull's mark (-10). Cast the skull into the Abyss");
    skullCast(g, nothing);
    expect(openHints(g, HONOR).some((l) => /skull/i.test(l))).toBe(false);
  });

  it('names a seller paid short with what it cost and how it is cleared, and the shrine to atone at', () => {
    const g = newCharacter(HONOR);
    const shop = data.exe.shops.reagents.byPlace[PAWS - 1] - 1;
    ledger(g, shop, 0, 5, nothing);
    const [h, j, o] = [HONESTY, 3, HONOR].map((v) => data.exe.names[151 + v]);
    // Each virtue's line names its own shrine - atoning there clears that line alone (the final review's).
    const line = `A reagent seller in Paws paid short (-8). Repay the reagent seller in Paws, or atone at the Shrine of ${h} (her gold stays owed)`;
    expect(openHints(g, HONESTY)).toContain(line);
    expect(openHints(g, 3)).toContain(
      `A reagent seller in Paws paid short (-4). Repay the reagent seller in Paws, or atone at the Shrine of ${j} (her gold stays owed)`,
    );
    expect(card(g, HONOR).hint).toContain('A reagent seller in Paws paid short (-4)');
    wrong(g, 'townChest', 'townChest', nothing);
    expect(openHints(g, HONOR)).toContain(`A town's chest taken (-6). Atone at the Shrine of ${o}`);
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
    const [honesty, humility] = [HONESTY, HUMILITY].map((v) => data.exe.names[151 + v]);
    expect(openHints(g, HUMILITY)).toContain(
      `A boast to ${boaster} (-8). Reply humbly to ${boaster}, or atone at the Shrine of ${humility}`,
    );
    expect(openHints(g, HUMILITY)).not.toContain(boaster);
    expect(openHints(g, HONESTY)).toContain(`A lie to ${liar} (-6). Tell the truth to ${liar}, or atone at the Shrine of ${honesty}`);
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

  it('shows Classic only "visit Hawkwind" on the virtue page: no band, no pools, no karma hints', () => {
    const g = newCharacter(HONOR, 'classic');
    for (let i = 0; i < 3; i++) repeat(g, 'victory', nothing);
    const all = [...reads(g, HONOR), ...reads(g, VALOR)].join(' | ');
    expect(all).not.toMatch(/In word|In action|In deed|Quests|Victories/);
    expect(all).not.toContain('Y: Hint');
    expect(reads(g, HONOR).filter((l) => /Hawkwind/.test(l))).toHaveLength(1);
    expect(card(g, HONOR).more).toBeUndefined();
    const bands = /Astray|Wavering|Seeking|Steadfast|Ready/;
    for (const v of [0, 1, 2, 3, 4, 5, 6, 7]) {
      expect(card(g, v).label).not.toMatch(bands);
      expect(card(g, v).note ?? '').not.toMatch(bands);
    }
    // The hint: where its shrine, mantra and rune are, never how its karma rises.
    expect(card(g, HONOR).hint).not.toContain('Dupre, in Trinsic');
    expect(card(g, HONOR).hint).not.toMatch(/rises|falls/);
    expect(card(g, HONOR).hint).toMatch(/^Its shrine/);
    // An Eighth says so still.
    elevate(g, HONOR);
    expect(card(g, HONOR).label).toMatch(/Elevated$/);
  });

  it("lists Honesty's open lie with its cost and both remedies under Wrongs, first", () => {
    const g = newCharacter(HONESTY);
    wrong(g, 'lie', 'lie:13.12', nothing);
    const who = `${teller(g, [13, 12]).name.charAt(0).toUpperCase()}${teller(g, [13, 12]).name.slice(1).replace(/\.+$/, '')}, in ${placeCalled(g, 13)}`;
    const honesty = data.exe.names[151 + HONESTY];
    expect(hintGroups(g, HONESTY)[0]).toEqual({
      title: 'Wrongs',
      lines: [`A lie to ${who} (-6). Tell the truth to ${who}, or atone at the Shrine of ${honesty}`],
    });
    expect(openHints(g, HONESTY)[0]).toBe(`A lie to ${who} (-6). Tell the truth to ${who}, or atone at the Shrine of ${honesty}`);
  });

  it('drops the entry once atoned or put right; a vendor still owed keeps a gold line', () => {
    const g = newCharacter(HONESTY);
    wrong(g, 'cheat', 'cheat', nothing);
    wrong(g, 'lie', 'lie:13.12', nothing);
    expect(hintGroups(g, HONESTY)[0].lines).toHaveLength(2);
    putRight(g, 'lie:13.12', nothing);
    expect(hintGroups(g, HONESTY)[0].lines).toEqual([`A cheat (-2). Atone at the Shrine of ${data.exe.names[151]}`]);
    atoneAll(g, HONESTY);
    expect(hintGroups(g, HONESTY)[0].title).not.toBe('Wrongs');
    // Moonglow's seller shorted 5: owed 10; her entry atoned away, the gold still owed.
    ledger(g, 0, 1, 6, nothing);
    const moonglow = placeCalled(g, 5);
    expect(hintGroups(g, HONESTY)[0].lines[0]).toMatch(
      new RegExp(`^A reagent seller in ${moonglow} paid short \\(-8\\)\\. Repay the reagent seller in ${moonglow}, or atone`),
    );
    atoneAll(g, HONESTY);
    expect(hintGroups(g, HONESTY)[0]).toEqual({
      title: 'Wrongs',
      lines: [`The reagent seller in ${moonglow} is still owed 10gp. Repay her`],
    });
  });

  it("names the deed part's quests on the virtue page (town, mantra, rune, shrine, visions, dungeon, stone, companion, bell/book/candle), done or not", () => {
    const g = newCharacter(VALOR); // a fighter: Compassion's companion, the bard, is one to join
    const src = buildSources(data);
    const quests = src.all.filter(
      (s) =>
        s.pool === 'deed' &&
        s.pays.some(([v]) => v === COMPASSION) &&
        !s.late &&
        !s.bonus &&
        !s.incidental &&
        s.id !== `d:companion:${VALOR}`,
    );
    const kinds = new Set(quests.map((s) => s.id.split(':')[1]));
    expect([...kinds].sort()).toEqual(['companion', 'dungeon', 'mantra', 'rune', 'shrine', 'stone', 'thing', 'town', 'vision1', 'vision2']);
    pay(g, `d:town:${COMPASSION}`, nothing);
    const read = card(g, COMPASSION).read!;
    const at = read.findIndex((r) => r.text === 'Quests:');
    expect(at).toBeGreaterThan(0);
    const rows = read.slice(at + 1, at + 1 + quests.length);
    // Each short, the virtue the page's: one row each.
    expect(rows.map((r) => r.text)).toEqual([
      `${placeCalled(g, 6).charAt(0).toUpperCase()}${placeCalled(g, 6).slice(1)} entered`,
      'Its mantra heard',
      'Its rune found',
      'Its shrine entered',
      'Its first vision',
      'Its second vision',
      'Its companion joined',
      'Its dungeon entered',
      'Its stone found',
      'A relic found', // the candle, unnamed till heard of
    ]);
    expect(rows.every((r) => r.text.length <= 20)).toBe(true);
    g.journal.named.push('candle');
    expect(card(g, COMPASSION).read!.at(at + quests.length)!.text).toBe('The candle found');
    expect(rows.map((r) => r.dim)).toEqual(quests.map((s) => s.id !== `d:town:${COMPASSION}`));
  });

  it('has no Compassion repeatable hint', () => {
    const g = newCharacter(HONOR);
    expect(openHints(g, COMPASSION)).not.toContain('Alms to the beggars of Britannia');
    expect(openHints(g, VALOR)).toContain('A victory over evil foes');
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
