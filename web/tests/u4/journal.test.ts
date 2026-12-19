import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { syllables } from '../../src/u4/data/codexText.ts';
import { heardBy, readTalk, type TalkRecord } from '../../src/u4/data/talk.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { CLUE_STEMS, clueFields, flow, heard, MAX_NOTES, newJournalState, shrineHeard, VISION } from '../../src/u4/game/journal.ts';
import { journalTop, placeCount } from '../../src/u4/game/journalPages.ts';
import { knowsU4 } from '../../src/u4/ui/worldMap.ts';
import { forgetCharacter } from '../../src/u4/game/title.ts';
import { parseU4, restoreU4, serializeU4 } from '../../src/u4/game/saves.ts';
import { shrine, type ShrineView } from '../../src/u4/game/shrine.ts';
import { says, talkTo } from '../../src/u4/game/talk.ts';
import { enter, PLACE_FILES } from '../../src/u4/game/town.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { FakePlatform } from '../helpers.ts';
import { steps } from './helpers.ts';
import { data, memoryStore, party } from './magicHelpers.ts';
import { atShop, fakeView } from './shopHelpers.ts';

beforeAll(() => useLexicon(u4Lexicon(data)));
beforeEach(memoryStore);
afterEach(() => useStore());

const [MOONGLOW, BRITAIN, YEW, LYCAEUM, MINOC] = [5, 6, 8, 2, 9];
const talk = (loc: number): (TalkRecord | null)[] => readTalk(data.files.get(`${PLACE_FILES[loc - 1]}.TLK`));

/** A game in place `loc`, its people still, the party talking to the one of conversation record `n`. */
function talkingTo(loc: number, n: number): { g: U4Game; p: FakePlatform; r: TalkRecord; slot: number } {
  const p = new FakePlatform();
  const g = new U4Game(data, p);
  g.options.input = 'controller';
  g.s.size = 1;
  [g.s.x, g.s.y] = data.exe.places[loc - 1];
  enter(g, () => {});
  for (let i = 0; i < 32; i++) g.monsters.movement[i] = 0;
  const slot = g.monsters.talk.indexOf(n);
  g.talkingTo = slot;
  return { g, p, r: g.town!.talk[n - 1]!, slot };
}

describe("the journal's state (journal.ts)", () => {
  it('keeps the journal in the save; an old save’s is empty', () => {
    const { g } = talkingTo(MOONGLOW, 3);
    g.s.moves = 1234;
    g.journal.shrines.push(2);
    g.journal.syllables.push(1);
    g.journal.notes.push({ who: 'Cromwell', place: MOONGLOW, text: 'a clue', move: 1234, words: ['mantra'] });
    const saved = serializeU4(g);
    const back = new U4Game(data, new FakePlatform());
    restoreU4(back, parseU4(JSON.stringify(saved)));
    expect(back.journal).toEqual(g.journal);
    expect(back.journal.entered).toEqual([MOONGLOW]);
    // A save from before the journal: an empty one, never a fault; nor from a damaged one.
    const old = { ...saved } as Partial<typeof saved>;
    delete old.journal;
    restoreU4(back, parseU4(JSON.stringify(old)));
    expect(back.journal).toEqual(newJournalState());
    restoreU4(back, parseU4(JSON.stringify({ ...saved, journal: { entered: 'x', notes: [{ who: 1 }] } })));
    expect(back.journal).toEqual(newJournalState());
  });

  it('drops a save’s castle topics marked by the slot, which both floors shared; keeps the rest (playtest F04)', () => {
    const g = new U4Game(data, new FakePlatform());
    g.words.markHeard(1, 5, 'job'); // before 2026-12-09: the castle's slot 5, on either floor
    g.words.markHeard(1, heardBy(3), 'job'); // by the record, as now
    g.words.markHeard(1, 7, 'lb.12'); // Lord British's own, by his slot
    g.words.markHeard(MOONGLOW, 5, 'job'); // another place's, one map
    const back = new U4Game(data, new FakePlatform());
    restoreU4(back, parseU4(JSON.stringify(serializeU4(g))));
    expect(back.words.wasHeard(1, 5, 'job')).toBe(false);
    expect(back.words.wasHeard(1, heardBy(3), 'job')).toBe(true);
    expect(back.words.wasHeard(1, 7, 'lb.12')).toBe(true);
    expect(back.words.wasHeard(MOONGLOW, 5, 'job')).toBe(true);
  });

  it('notes a clue as it is said: who, where, the move; and never what is no clue', async () => {
    // Moonglow's Cromwell (record 3): his MANT answer is the Shrine of Honesty's mantra.
    const { g, r } = talkingTo(MOONGLOW, 3);
    g.s.moves = 4321;
    await says(g, r.job);
    expect(g.journal.notes).toEqual([]);
    await says(g, r.answer2);
    expect(g.journal.notes).toEqual([
      { who: flow(r.look).replace(/[.!]$/, ''), place: MOONGLOW, text: flow(r.answer2), move: 4321, words: ['mantra', 'shrine'] },
    ]);
    expect(g.journal.heard).toContain(`${MOONGLOW}.3.answer2`);
    // Said again: one note. His name heard, he is named in the notes after.
    await says(g, r.answer2);
    expect(g.journal.notes).toHaveLength(1);
    await says(g, `${r.pronoun} says: I am ${flow(r.name)}`);
    await says(g, r.yes);
    expect(g.journal.notes.at(-1)?.who).toBe(flow(r.name));
  });

  it('says "Journal updated" in the log when a clue is taken down, once a move (Ultima V’s, the owner’s, 2026-11-27)', async () => {
    const { g, p, r } = talkingTo(MOONGLOW, 3);
    g.options.dialog = 'log';
    const updated = (): number => (p.log.match(/Journal updated/g) ?? []).length;
    await says(g, r.job);
    expect(updated()).toBe(0); // no clue
    await says(g, r.answer2);
    expect(updated()).toBe(1);
    await says(g, `${r.pronoun} says: I am ${flow(r.name)}`);
    await says(g, r.answer2); // said again: no note, nothing said
    expect(updated()).toBe(1);
  });

  it('takes down a reply after a clue’s question with its question', async () => {
    // Yew's Talfourd (record 5): his question follows RUNE; the No tells where the rune is (TELLS: no clue's word in it).
    const { g, r } = talkingTo(YEW, 5);
    expect(r.keyword2.trim()).toBe('RUNE');
    expect(clueFields(g, r).get('reply')?.fields).toEqual(['no']);
    await says(g, r.no);
    expect(g.journal.notes.map((n) => n.text)).toEqual([`${flow(r.question)} ${flow(r.no)}`]);
    expect(g.journal.notes[0].words).toEqual(['rune']);
    expect(g.journal.heard).toContain(`${YEW}.5.reply`);
    // The stems are the clue words' four letters.
    expect(CLUE_STEMS.MANT).toBe('mantra');
    expect(CLUE_STEMS.STON).toBe('stone');
  });

  it('counts a clue’s reply heard by the answer that tells it alone, never the other (playtest F05, issue #27)', async () => {
    // Britain's Shapero (13): the Yes tells, by its clue's word; the No tells nothing - not taken down, not heard.
    const shapero = talkingTo(BRITAIN, 13);
    expect(clueFields(shapero.g, shapero.r).get('reply')?.fields).toEqual(['yes']);
    await says(shapero.g, shapero.r.no);
    expect(shapero.g.journal.notes).toEqual([]);
    expect(shapero.g.journal.heard).not.toContain(`${BRITAIN}.13.reply`);
    await says(shapero.g, shapero.r.yes);
    expect(shapero.g.journal.heard).toContain(`${BRITAIN}.13.reply`);
    // Where the answer that tells names no clue's word, the port's table says which (TELLS): Minoc's Jude's Yes.
    const jude = talkingTo(MINOC, 6);
    expect(clueFields(jude.g, jude.r).get('reply')?.fields).toEqual(['yes']);
    // Both telling (Yew's Druid, 16), or neither (Moonglow's Daranor, 11): either answer, as before.
    const druid = talkingTo(YEW, 16);
    expect(clueFields(druid.g, druid.r).get('reply')?.fields).toEqual(['yes', 'no']);
    const daranor = talkingTo(MOONGLOW, 11);
    expect(clueFields(daranor.g, daranor.r).get('reply')?.fields).toEqual(['yes', 'no']);
  });

  it('leaves the topic that asks a clue’s question unheard (not dimmed) till the answer that tells is given', async () => {
    // Yew's Talfourd: Rune asks his humility question; the boast tells nothing, the humble No where the rune is.
    const { g, p, slot } = talkingTo(YEW, 5);
    g.talkingTo = -1;
    g.random = () => 0xff; // never turned away
    g.words.add('rune');
    [g.s.x, g.s.y] = [g.monsters.x[slot] - 1, g.monsters.y[slot]];
    const asked = (): boolean => g.words.wasHeard(YEW, heardBy(5), 'keyword2');
    steps(g, p, ['Rune', 'Yes', Pad.B]);
    await talkTo(g, 'E', fakeView());
    expect(asked()).toBe(false);
    expect(g.journal.heard).not.toContain(`${YEW}.5.reply`);
    steps(g, p, ['Rune', 'No', Pad.B]);
    await talkTo(g, 'E', fakeView());
    expect(asked()).toBe(true);
    expect(g.journal.heard).toContain(`${YEW}.5.reply`);
  });

  // Experience for the quest (questXp.ts, the owner's, 2026-12-04): the Word whole, and a place's clues all heard.
  it('pays each living member 0.05 of a level for the Word of Passage whole, once (Story and Modern)', async () => {
    const parts = syllables(data.exe.codex.passage);
    const { g, r } = talkingTo(LYCAEUM, 1);
    g.options.rules = 'modern';
    g.s.members[0].xp = 0;
    g.journal.syllables.push(1, 2);
    await says(g, `${r.answer2} ${parts[0]}y well.`); // not whole: nothing
    expect(g.s.members[0].xp).toBe(0);
    await says(g, r.yes);
    expect(g.journal.syllables.length).toBe(3);
    expect(g.s.members[0].xp).toBe(5); // the first level: 100 to the second
    await says(g, r.yes);
    expect(g.s.members[0].xp).toBe(5);
  });

  it('pays each living member 0.03 of a level as a place’s last clue is heard, once (Story and Modern)', async () => {
    const { g, r, slot } = talkingTo(MOONGLOW, 3);
    g.options.rules = 'modern';
    g.s.members[0].xp = 0;
    g.journal.entered.push(MOONGLOW);
    // Every clue of the place heard but record 3's first.
    const [first] = clueFields(g, r).keys();
    g.town!.talk.forEach((t, i) => {
      if (!t) return;
      for (const id of clueFields(g, t).keys()) if (!(i === 2 && id === first)) g.journal.heard.push(`${MOONGLOW}.${i + 1}.${id}`);
    });
    expect(placeCount(g, MOONGLOW).all - placeCount(g, MOONGLOW).heard).toBe(1);
    g.talkingTo = slot;
    await says(g, flow(r[clueFields(g, r).get(first)!.fields[0]]));
    expect(placeCount(g, MOONGLOW).heard).toBe(placeCount(g, MOONGLOW).all);
    expect(g.s.members[0].xp).toBe(3); // the first level: 100 to the second
  });

  it('hears a syllable only whole, from its keeper', async () => {
    const parts = syllables(data.exe.codex.passage);
    const { g, r } = talkingTo(LYCAEUM, 1);
    await says(g, `${r.answer2} ${parts[0]}y well.`); // "...very well": no syllable
    expect(g.journal.syllables).toEqual([]);
    await says(g, r.yes);
    expect(g.journal.syllables).toEqual([0]);
    expect(g.journal.notes.at(-1)?.words).toContain('syllable');
  });

  it('hears of things, stones and companions by name', async () => {
    const { g } = talkingTo(BRITAIN, 7); // Joe: "The yellow stone is in the dungeon Despise..."
    const joe = talk(BRITAIN)[6]!;
    expect(g.journal.named).toEqual([]);
    await says(g, joe.answer1);
    expect(g.journal.named).toEqual([`stone:${data.exe.items.stoneColours.indexOf('Yellow')}`]);
    // A companion named (the roster's, not the Avatar's own class).
    const s = g.s;
    const other = s.members.find((m) => m.cls !== s.members[0].cls)!;
    g.talkingTo = -1;
    await says(g, `Seek out ${other.name}, they say.`);
    expect(g.journal.named).toContain(`companion:${other.cls}`);
    // What the party sees of someone is no word of theirs.
    await says(g, 'You see a mystic wizard with a book.');
    expect(g.journal.named).not.toContain('book');
    await says(g, 'Seek the silver horn.');
    expect(g.journal.named).toContain('horn');
  });

  it('remembers the shrine come to, the vision seen, the place entered, the companion refused', async () => {
    // Entered: Britain.
    const { g, p, slot } = talkingTo(BRITAIN, 1);
    expect(g.journal.entered).toEqual([BRITAIN]);
    // Britain's companion (record 1, the bard's class) refused: the Avatar's bard virtue too low.
    g.talkingTo = -1;
    g.options.rules = 'classic'; // Classic's numbers set
    g.s.members[0].cls = 0;
    g.s.karma[1] = 30;
    g.s.members[0].maxHp = 800;
    g.random = () => 0xfe;
    [g.s.x, g.s.y] = [g.monsters.x[slot] - 1, g.monsters.y[slot]];
    g.words.markHeard(g.s.location, slot, 'job'); // his Job asked before: Join on the menu (talk.ts)
    steps(g, p, ['Join', Pad.B]);
    await talkTo(g, 'E', fakeView());
    expect(g.journal.refused).toEqual([1]);
    expect(g.journal.named).toContain('companion:1');
    // The Shrine of Honesty come to without its rune; with it, a cycle's vision seen.
    const m = party(1);
    const view: ShrineView = { say: () => {}, panel: () => {}, show: () => {}, draw: () => {} };
    [m.g.s.x, m.g.s.y] = data.exe.places[0x18];
    m.g.s.runes = 0;
    await shrine(m.g, view, 0x19);
    expect(m.g.journal.shrines).toEqual([0]);
    expect(m.g.journal.visions).toEqual([]);
    m.g.s.runes = 0xff;
    m.g.s.moves = 250;
    m.g.s.lastMeditation = 0;
    m.g.words.add('ahm');
    steps(m.g, m.p, ['Honesty', '2', 'Ahm', 'Ahm', Pad.A, Pad.A]);
    await shrine(m.g, view, 0x19);
    expect(m.g.journal.visions).toEqual([1]);
    expect(m.g.journal.notes.at(-1)).toMatchObject({ who: VISION, place: 0x19, text: flow(data.exe.shrine.visions[0][1]) });
  });

  it('notes Hawkwind’s counsel', async () => {
    const { g, p, dir } = atShop(data, 1, 'hawkwind');
    g.s.members[0].status = 'G';
    g.options.rules = 'classic'; // Classic's numbers set
    g.s.karma[0] = 10;
    steps(g, p, ['Honesty', 'Take leave']);
    await talkTo(g, dir, fakeView());
    const counsel = flow(data.exe.shops.hawkwind.counsel[0][0]);
    // His name his own words' ("I am Hawkwind, Seer of Souls").
    const name = /I am (\w+)/.exec(data.exe.shops.hawkwind.lines.intro)![1];
    expect(g.journal.notes.find((n) => n.text === counsel)?.who).toBe(name);
  });

  it('notes Hawkwind’s counsel under Other, and never a merchant’s own words; a pub’s rumour by its keeper', async () => {
    const { g } = talkingTo(BRITAIN, 1);
    const merchant = g.monsters.baseTile.indexOf(0x52);
    expect(merchant).toBeGreaterThanOrEqual(0);
    g.talkingTo = merchant;
    heard(g, 'Welcome unto The Mystic Heal! Magic Keys and strong stones for sale.');
    heard(g, data.exe.shops.hawkwind.lines.intro);
    expect(g.journal.notes).toEqual([]);
    const pub = data.exe.shops.pub;
    heard(g, `${pub.keepers[0]}${pub.lines.says}${pub.rumours[0]}`);
    expect(g.journal.notes).toMatchObject([{ who: pub.keepers[0], text: flow(pub.rumours[0]) }]);
    const seer = atShop(data, 1, 'hawkwind');
    seer.g.s.members[0].status = 'G';
    seer.g.s.karma.fill(10);
    steps(seer.g, seer.p, [...data.exe.names.slice(151, 159), 'Take leave']);
    await talkTo(seer.g, seer.dir, fakeView());
    expect(seer.g.journal.notes.length).toBe(8);
    expect(seer.g.journal.notes.every((n) => n.words.length === 0)).toBe(true);
  });

  it('completes every place when every line of every record is heard', () => {
    const g = new U4Game(data, new FakePlatform());
    for (let place = 1; place <= 16; place++) {
      g.s.location = place;
      g.town = { map: new Uint8Array(1024), talk: talk(place), floor: 1, door: null };
      g.journal.entered.push(place);
    }
    expect(
      journalTop(g)
        .find((l) => l.label.startsWith('Places'))!
        .label.trimEnd()
        .endsWith('0/16'),
    ).toBe(true);
    for (let place = 1; place <= 16; place++) {
      g.s.location = place;
      const records = talk(place);
      g.town = { map: new Uint8Array(1024), talk: records, floor: 1, door: null };
      records.forEach((r, i) => {
        if (!r) return;
        [g.monsters.talk[0], g.monsters.baseTile[0], g.talkingTo] = [i + 1, 0x20, 0];
        // What a conversation can say: the topics, and the question's answers only where a question is asked.
        for (const f of ['job', 'health', 'answer1', 'answer2'] as const) heard(g, r[f]);
        if (r.questionAfter) for (const f of ['question', 'yes', 'no'] as const) heard(g, r[f]);
      });
      const { heard: had, all } = placeCount(g, place);
      expect([place, had]).toEqual([place, all]);
    }
    expect(
      journalTop(g)
        .find((l) => l.label.startsWith('Places'))!
        .label.trimEnd()
        .endsWith('16/16'),
    ).toBe(true);
    // Every note a thorough game takes is kept: every place's clues, the visions, Hawkwind's counsel, Lord British's
    // answers and the pubs' rumours, all together, are fewer than the most kept.
    let clues = 0;
    for (let place = 1; place <= 16; place++) for (const r of talk(place)) if (r) clues += clueFields(g, r).size;
    const most = clues + 24 + data.exe.shops.hawkwind.counsel.flat().length + data.exe.lbAnswers.length + data.exe.shops.pub.rumours.length;
    expect(MAX_NOTES).toBeGreaterThanOrEqual(most);
    expect(g.journal.notes.length).toBeGreaterThan(150);
  });

  it('never counts a boast among a place’s clues: a humble player can hear them all (the owner’s)', () => {
    const g = new U4Game(data, new FakePlatform());
    let boasts = 0;
    for (let place = 1; place <= 16; place++) {
      const records = talk(place);
      g.journal = newJournalState();
      g.s.location = place;
      g.town = { map: new Uint8Array(1024), talk: records, floor: 1, door: null };
      records.forEach((r, i) => {
        if (!r) return;
        if (r.humility && clueFields(g, r).has('yes')) boasts++; // still taken down when said
        [g.monsters.talk[0], g.monsters.baseTile[0], g.talkingTo] = [i + 1, 0x20, 0];
        for (const f of ['job', 'health', 'answer1', 'answer2'] as const) heard(g, r[f]);
        // Yes to a humility question is a boast, and costs karma: the humble answer only.
        if (r.questionAfter)
          for (const f of ['question', ...(r.humility ? (['no'] as const) : (['yes', 'no'] as const))] as const) heard(g, r[f]);
      });
      const { heard: had, all } = placeCount(g, place);
      expect([place, had]).toEqual([place, all]);
    }
    expect(boasts).toBeGreaterThan(0);
  });

  it('keeps only the latest reason a companion would not join', async () => {
    const { g, p, slot } = talkingTo(BRITAIN, 1);
    g.talkingTo = -1;
    g.options.rules = 'classic'; // Classic's numbers set
    g.s.members[0].cls = 0;
    g.s.karma[1] = 30;
    g.s.members[0].maxHp = 800;
    g.random = () => 0xfe;
    [g.s.x, g.s.y] = [g.monsters.x[slot] - 1, g.monsters.y[slot]];
    g.words.markHeard(g.s.location, slot, 'job'); // his Job asked before: Join on the menu (talk.ts)
    steps(g, p, ['Join', Pad.B]);
    await talkTo(g, 'E', fakeView());
    expect(g.journal.refused).toEqual([1]);
    // The virtue raised, the party's experience now too little: no longer refused for the virtue.
    g.s.karma[1] = 60;
    g.s.members[0].maxHp = 100;
    steps(g, p, ['Join', Pad.B]);
    await talkTo(g, 'E', fakeView());
    expect(g.journal.refused).toEqual([]);
  });

  it('forgets the journal with the character', () => {
    const { g } = talkingTo(BRITAIN, 1);
    g.journal.notes.push({ who: 'x', place: 6, text: 'y', move: 1, words: [] });
    forgetCharacter(g);
    expect(g.journal).toEqual(newJournalState());
    expect(g.notes).toEqual([]);
  });
});

describe('a shrine’s whereabouts heard (journalPages.ts shrineHeard; the owner’s, 2026-12-01)', () => {
  it('shows Shapero’s directions on Compassion’s page once he tells them, till the shrine is found', async () => {
    const { g, p, slot } = talkingTo(BRITAIN, 13); // Shapero: Julio, then the quest, Yes
    [g.s.x, g.s.y] = [g.monsters.x[slot] - 1, g.monsters.y[slot]];
    g.random = () => 0xfe;
    const compassion = (): ReturnType<typeof journalTop>[number] =>
      journalTop(g).find((l) => l.label.startsWith('Virtues'))!.open!.lines[1];
    expect(compassion().note).toBe('Nothing yet known of its shrine.');
    expect(compassion().view).toBeUndefined();
    expect(knowsU4(g, 'place:26')).toBe(false);
    steps(g, p, ['Job', 'Julio', 'Yes', 'Take leave']);
    await talkTo(g, 'E');
    const told = shrineHeard(g, 1);
    expect(told?.text).toMatch(/shrine of compassion/i);
    expect(compassion().note).toContain('Shrine: heard where.');
    const read = compassion().read!.map((r) => r.text);
    expect(read[0]).toBe('Its shrine: not yet found, but heard of:');
    expect(read[1]).toContain(told!.text);
    // X: View, the world map on Compassion's shrine (place 26), named there now, not "Shrine?".
    expect(compassion().view).toBe('place:26');
    expect(knowsU4(g, 'place:26')).toBe(true);
    expect(knowsU4(g, 'place:25')).toBe(false);
    // Found, it says so, the heard-of gone.
    g.journal.shrines.push(1);
    expect(compassion().read![0].text).toBe('Its shrine: found.');
    expect(compassion().note).not.toContain('heard where');
    expect(shrineHeard(g, 0)).toBeNull();
  });
});
