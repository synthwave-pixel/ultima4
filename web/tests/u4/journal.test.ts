import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { syllables } from '../../src/u4/data/codexText.ts';
import { readTalk, type TalkRecord } from '../../src/u4/data/talk.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { CLUE_STEMS, clueFields, flow, newJournalState, VISION } from '../../src/u4/game/journal.ts';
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

const [MOONGLOW, BRITAIN, YEW, LYCAEUM] = [5, 6, 8, 2];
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

  it('takes down a reply after a clue’s question with its question', async () => {
    // Yew's Talfourd (record 5): his question follows RUNE; the No tells where the rune is.
    const { g, r } = talkingTo(YEW, 5);
    expect(r.keyword2.trim()).toBe('RUNE');
    expect(clueFields(g, r).get('reply')?.fields).toEqual(['yes', 'no']);
    await says(g, r.no);
    expect(g.journal.notes.map((n) => n.text)).toEqual([`${flow(r.question)} ${flow(r.no)}`]);
    expect(g.journal.notes[0].words).toEqual(['rune']);
    expect(g.journal.heard).toContain(`${YEW}.5.reply`);
    // The stems are the clue words' four letters.
    expect(CLUE_STEMS.MANT).toBe('mantra');
    expect(CLUE_STEMS.STON).toBe('stone');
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
    g.s.members[0].cls = 0;
    g.s.karma[1] = 30;
    g.s.members[0].maxHp = 800;
    g.random = () => 0xfe;
    [g.s.x, g.s.y] = [g.monsters.x[slot] - 1, g.monsters.y[slot]];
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
    g.s.karma[0] = 10;
    steps(g, p, ['Honesty', 'Take leave']);
    await talkTo(g, dir, fakeView());
    const counsel = flow(data.exe.shops.hawkwind.counsel[0][0]);
    // His name his own words' ("I am Hawkwind, Seer of Souls").
    const name = /I am (\w+)/.exec(data.exe.shops.hawkwind.lines.intro)![1];
    expect(g.journal.notes.find((n) => n.text === counsel)?.who).toBe(name);
  });
});
