import { beforeAll, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { readTown } from '../../src/u4/data/maps.ts';
import { readTalk, type TalkRecord } from '../../src/u4/data/talk.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { dungeonHeard, flow, heard, runeHeard, shrineHeard } from '../../src/u4/game/journal.ts';
import { runeHint } from '../../src/u4/game/journalHints.ts';
import { journalTop } from '../../src/u4/game/journalPages.ts';
import { healthLeads, standIn, talkTo } from '../../src/u4/game/talk.ts';
import { enter, load, PLACE_FILES } from '../../src/u4/game/town.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { knowsU4 } from '../../src/u4/ui/worldMap.ts';
import { FakePlatform } from '../helpers.ts';
import { steps, u4Files } from './helpers.ts';
import { dungeonAdvice } from '../../src/u4/game/dungeonAdvice.ts';

const data = loadU4Data(u4Files());
beforeAll(() => useLexicon(u4Lexicon(data)));

const LORD_BRITISH = 0x5e;
const [LCB, MOONGLOW, BRITAIN, YEW, MINOC, TRINSIC, SKARA, MAGINCIA, DEN, VESPER] = [1, 5, 6, 8, 9, 10, 11, 12, 14, 15];
const talkOf = (loc: number): (TalkRecord | null)[] => readTalk(data.files.get(`${PLACE_FILES[loc - 1]}.TLK`));
const floorsOf = (loc: number): (1 | 2)[] => (loc === LCB ? [1, 2] : [1]);
const npcsOf = (loc: number, floor: 1 | 2) => readTown(data.files.get(`${loc === LCB ? `LCB_${floor}` : PLACE_FILES[loc - 1]}.ULT`)).npcs;

/** A game in place `loc` (on `floor` of the castle), its people still, the party west of figure `slot`. */
function meet(loc: number, slot: number, floor: 1 | 2 = 1): { g: U4Game; p: FakePlatform } {
  const p = new FakePlatform();
  const g = new U4Game(data, p);
  g.options.input = 'controller';
  g.s.size = 1;
  [g.s.x, g.s.y] = data.exe.places[loc - 1];
  enter(g, () => {});
  if (floor === 2) load(g, 'LCB_2', 2);
  for (let i = 0; i < 32; i++) g.monsters.movement[i] = 0;
  beside(g, slot);
  g.random = () => 0xfe; // never turning away, never saying a name unasked
  return { g, p };
}
const beside = (g: U4Game, slot: number): void => void ([g.s.x, g.s.y] = [g.monsters.x[slot] - 1, g.monsters.y[slot]]);

/** The menus shown as each key is waited for (their labels and dimming), the keys given in turn, then B's. */
function drive(g: U4Game, p: FakePlatform, keys: number[]): { labels: string[]; dim: boolean[] }[] {
  const shown: { labels: string[]; dim: boolean[] }[] = [];
  let n = 0;
  p.next = () => {
    shown.push({ labels: [...(g.menuShown?.labels ?? [])], dim: [...(g.menuShown?.dim ?? [])] });
    return n < keys.length ? keys[n++] : K.Escape;
  };
  return shown;
}

/** Whether `label` is on the first menu shown, and dimmed there. */
const lineOf = (shown: { labels: string[]; dim: boolean[] }[], label: string): { on: boolean; dim: boolean } => {
  const m = shown.find((s) => s.labels.length > 1)!;
  const i = m.labels.indexOf(label);
  return { on: i >= 0, dim: i >= 0 && m.dim[i] };
};

/**
 * The figures that should be stand-ins, worked out from the files themselves: in each place (the castle's two floors
 * together), a conversation with a name of its own (not "a guard", "the gate guard.") given to more than one figure,
 * every figure after the first (the lowest slot); Lord British's figure is his own. The pairs and the ghosts named as
 * such are kept, and the two whose name is only their job (the Den's Sailor, Vesper's Guard) are plain roles.
 */
function expectedStandIns(): string[] {
  const kept = new Set(['1.Jester Twin', '15.Twin Gates', '12.Ghostly', '14.Sailor', '15.Guard']);
  const out: string[] = [];
  for (let loc = 1; loc <= 16; loc++) {
    const talk = talkOf(loc);
    const by = new Map<number, string[]>();
    for (const floor of floorsOf(loc)) {
      const n = npcsOf(loc, floor);
      for (let slot = 0; slot < 32; slot++) {
        const rec = n.talk[slot];
        if (!n.tile[slot] || !rec || n.baseTile[slot] === LORD_BRITISH) continue;
        by.set(rec, [...(by.get(rec) ?? []), `${loc}.${floor}.${slot}`]);
      }
    }
    for (const [rec, figs] of by) {
      const name = talk[rec - 1]?.name ?? '';
      if (figs.length < 2 || /^(a|an|the) /i.test(name) || kept.has(`${loc}.${name}`)) continue;
      out.push(...figs.slice(1));
    }
  }
  return out.sort();
}

describe('the townsfolk 1985 gave one conversation twice or more (the owner’s, 2026-12-09)', () => {
  it('makes a stand-in of every figure after the first of a named conversation, and of no one else', async () => {
    const expected = expectedStandIns();
    expect(expected).toHaveLength(13); // Britain's two drinkers, and the eleven new
    const found: string[] = [];
    for (let loc = 1; loc <= 16; loc++)
      for (const floor of floorsOf(loc)) {
        const n = npcsOf(loc, floor);
        for (let slot = 0; slot < 32; slot++) {
          // (Vesper's one figure whose conversation number is past the 16 has nothing to say: no one's stand-in.)
          if (!n.tile[slot] || !talkOf(loc)[n.talk[slot] - 1] || n.baseTile[slot] === LORD_BRITISH) continue;
          const { g, p } = meet(loc, slot, floor);
          drive(g, p, []);
          await talkTo(g, 'E');
          expect(standIn(g, slot), `${loc}.${floor}.${slot}`).toBe(!/Your Interest/.test(p.log)); // the pilot's own test
          if (!/Your Interest/.test(p.log)) {
            found.push(`${loc}.${floor}.${slot}`);
            // A look and one line of its own, said by the record's own pronoun; never the record's name nor its look.
            const r = g.town!.talk[n.talk[slot] - 1]!;
            const said = p.log.replace(/\s+/g, ' ');
            expect(said, `${loc}.${floor}.${slot}`).toMatch(new RegExp(`You meet .+ ${r.pronoun} says: `));
            expect(said, `${loc}.${floor}.${slot}`).not.toContain(`I am ${flow(r.name)}`);
            expect(said.toLowerCase(), `${loc}.${floor}.${slot}`).not.toContain(flow(r.look).toLowerCase().replace(/[.!]$/, ''));
          }
        }
      }
    expect(found.sort()).toEqual(expected);
  }, 60_000);

  it('gives each stand-in a line of its own, teaching no keyword anyone answers to', async () => {
    const keywords: string[] = [];
    for (let loc = 1; loc <= 16; loc++)
      for (const r of talkOf(loc)) if (r) keywords.push(...[r.keyword1, r.keyword2].map((k) => k.trim()).filter(Boolean));
    const lines = new Set<string>();
    for (const id of expectedStandIns()) {
      const [loc, floor, slot] = id.split('.').map(Number);
      const { g, p } = meet(loc, slot, floor as 1 | 2);
      const before = keywords.map((k) => g.words.forStub(k, false));
      drive(g, p, []);
      await talkTo(g, 'E');
      expect(
        keywords.filter((k, i) => g.words.forStub(k, false) !== before[i]),
        id,
      ).toEqual([]);
      lines.add(p.log.trim());
    }
    expect(lines.size).toBe(13);
  }, 30_000);

  it('keeps the first figure of each as it was: Yew’s Druid, still with her shrine', async () => {
    const { g, p } = meet(YEW, 1);
    const shown = drive(g, p, []);
    await talkTo(g, 'E');
    expect(p.log).toMatch(/wandering druid/);
    expect(lineOf(shown, 'Job').on).toBe(true);
  });

  it('greys a topic for every figure of a conversation once one of them has answered it', async () => {
    // Yew's gate guards: its record 2, slots 29 and 30.
    const { g, p } = meet(YEW, 29);
    expect([g.monsters.talk[29], g.monsters.talk[30]]).toEqual([2, 2]);
    steps(g, p, ['Job', 'Take leave']);
    await talkTo(g, 'E');
    beside(g, 30);
    const shown = drive(g, p, []);
    await talkTo(g, 'E');
    expect(lineOf(shown, 'Job')).toEqual({ on: true, dim: true });
    expect(lineOf(shown, 'Name')).toEqual({ on: true, dim: false });
  });

  it('greys nothing for someone else who stands in the same slot on the castle’s other floor', async () => {
    // Slot 10: Joshua (record 1) on the first floor, record 4 on the second.
    const { g, p } = meet(LCB, 10);
    steps(g, p, ['Job', 'Take leave']);
    await talkTo(g, 'E');
    load(g, 'LCB_2', 2);
    for (let i = 0; i < 32; i++) g.monsters.movement[i] = 0;
    expect(g.monsters.talk[10]).toBe(4);
    beside(g, 10);
    const shown = drive(g, p, []);
    await talkTo(g, 'E');
    expect(lineOf(shown, 'Job')).toEqual({ on: true, dim: false });
  });

  it('still greys what an older save heard, kept by the figure', async () => {
    const { g, p } = meet(YEW, 30);
    g.words.markHeard(YEW, 29, 'job'); // as saved before: by the figure that answered
    const shown = drive(g, p, []);
    await talkTo(g, 'E');
    expect(lineOf(shown, 'Job').dim).toBe(true);
  });

  it('calls the Den’s sailors and Vesper’s hulking guards by their job, not as a name', async () => {
    for (const [loc, rec, said] of [
      [DEN, 3, 'I am a sailor'],
      [VESPER, 2, 'I am a guard'],
    ] as const) {
      const slot = npcsOf(loc, 1).talk.indexOf(rec);
      const { g, p } = meet(loc, slot);
      steps(g, p, ['Name', 'Take leave']);
      await talkTo(g, 'E');
      expect(p.log).toContain(said);
      expect(p.log).not.toMatch(/I am (Sailor|Guard)/);
    }
  });
});

describe('Health in the controller’s menu (the owner’s, 2026-12-09)', () => {
  it('is not offered where the answer only says again a word the job already said', async () => {
    for (const [loc, rec] of [
      [YEW, 7], // Silent
      [VESPER, 2], // the hulk
      [BRITAIN, 8], // Cricket
      [TRINSIC, 16], // a guard
    ] as const) {
      const { g, p } = meet(loc, npcsOf(loc, 1).talk.indexOf(rec));
      const shown = drive(g, p, []);
      await talkTo(g, 'E');
      expect(lineOf(shown, 'Health').on, `${loc}.${rec}`).toBe(false);
      expect(lineOf(shown, 'Job').on, `${loc}.${rec}`).toBe(true);
    }
  });

  it('is offered still where it leads on: Brigant’s question after it, Sprite’s hunger', async () => {
    for (const [loc, rec] of [
      [DEN, 10],
      [BRITAIN, 16],
    ] as const) {
      const { g, p } = meet(loc, npcsOf(loc, 1).talk.indexOf(rec));
      const shown = drive(g, p, []);
      await talkTo(g, 'E');
      expect(lineOf(shown, 'Health').on, `${loc}.${rec}`).toBe(true);
    }
  });
});

describe('every conversation in every place, once each (no one else changed)', () => {
  it('drops Health from those four alone, and says another name for the sailors and Vesper’s guards alone', async () => {
    const noHealth: string[] = [];
    const renamed: string[] = [];
    let offered = 0;
    for (let loc = 1; loc <= 16; loc++) {
      const talk = talkOf(loc);
      const seen = new Set<number>();
      for (const floor of floorsOf(loc)) {
        const n = npcsOf(loc, floor);
        for (let slot = 0; slot < 32; slot++) {
          const rec = n.talk[slot];
          const r = talk[rec - 1];
          if (!n.tile[slot] || !r || n.baseTile[slot] === LORD_BRITISH || seen.has(rec)) continue;
          seen.add(rec);
          const { g, p } = meet(loc, slot, floor);
          const shown = drive(g, p, [Pad.A]); // the bar on Name, the first line
          await talkTo(g, 'E');
          expect(shown.find((m) => m.labels.length > 1)!.labels[0], `${loc}.${rec}`).toBe('Name');
          const health = lineOf(shown, 'Health').on;
          if (health) offered++;
          if (!health && healthLeads(r)) noHealth.push(`${loc}.${rec}`);
          if (!p.log.replace(/\s+/g, ' ').includes(`I am ${flow(r.name)}`)) renamed.push(`${loc}.${rec}`);
        }
      }
    }
    expect(noHealth.sort()).toEqual(['10.16', '15.2', '6.8', '8.7']);
    expect(offered).toBe(29);
    expect(renamed.sort()).toEqual(['14.3', '15.2']);
  }, 60_000);
});

describe('a shrine’s whereabouts told by someone whose talk is of its virtue (the owner’s, 2026-12-09)', () => {
  const told = (loc: number, rec: number, field: 'answer1' | 'answer2' | 'no'): U4Game => {
    const slot = npcsOf(loc, 1).talk.indexOf(rec);
    const { g } = meet(loc, slot);
    g.talkingTo = slot;
    heard(g, g.town!.talk[rec - 1]![field]);
    return g;
  };

  it('takes Yew’s Druid’s directions as Justice’s shrine heard of, and Merida’s, Dergin’s and Simple’s as theirs', () => {
    expect(shrineHeard(told(YEW, 16, 'answer2'), 3)?.text).toMatch(/east then north/);
    expect(shrineHeard(told(MINOC, 15, 'no'), 4)).not.toBeNull(); // Sacrifice
    expect(shrineHeard(told(TRINSIC, 13, 'no'), 5)).not.toBeNull(); // Honor
    expect(shrineHeard(told(VESPER, 7, 'answer2'), 7)).not.toBeNull(); // Humility
  });

  it('takes the directions of those whose talk names no virtue as their towne’s, and the dark island and the gate as ways (the journal audit, 2026-12-10)', () => {
    expect(shrineHeard(told(MOONGLOW, 13, 'no'), 0)?.text).toMatch(/isle to the north/); // Calabrini: Honesty
    expect(shrineHeard(told(MAGINCIA, 10, 'answer2'), 7)?.text).toMatch(/north bank/); // Wierdrum: Humility
    const joseph = told(VESPER, 9, 'answer2');
    expect(shrineHeard(joseph, 7)?.text).toMatch(/dark island/); // Joseph: Humility
    expect(shrineHeard(told(SKARA, 13, 'no'), 6)?.text).toMatch(/gate of full moons/); // the Ankh: Spirituality
    expect([0, 1, 2, 3, 4, 5, 6].map((v) => shrineHeard(joseph, v))).toEqual(Array(7).fill(null));
  });

  it('hears of a stone named by its virtue: Minoc’s Alkerion’s of sacrifice (orange), Moonglow’s Tyrone’s of honesty (blue)', () => {
    expect(told(MINOC, 7, 'answer2').journal.named).toEqual(['stone:4']);
    expect(told(MOONGLOW, 16, 'answer1').journal.named).toEqual(['stone:0']);
  });

  it('takes no other virtue’s shrine from them, nor a word of a shrine that says not where it is', () => {
    const druid = told(YEW, 16, 'answer2');
    expect([0, 1, 2, 4, 5, 6, 7].map((v) => shrineHeard(druid, v))).toEqual(Array(7).fill(null));
    const learn = meet(YEW, 1).g;
    learn.talkingTo = 1;
    heard(learn, learn.town!.talk[15]!.answer1); // "at the shrine", no way there
    expect(shrineHeard(learn, 3)).toBeNull();
  });

  it('reads a note taken before this, as an older save keeps it', () => {
    const { g } = meet(YEW, 1);
    g.journal.notes.push({ who: 'Druid', place: YEW, text: flow(g.town!.talk[15]!.answer2), move: 0, words: ['shrine'] });
    expect(shrineHeard(g, 3)).not.toBeNull();
  });
});

describe('a rune’s whereabouts heard (journal.ts runeHeard; the owner’s, 2026-12-10)', () => {
  const told = (loc: number, rec: number, field: 'answer1' | 'answer2' | 'no'): U4Game => {
    const slot = npcsOf(loc, 1).talk.indexOf(rec);
    const { g } = meet(loc, slot);
    g.talkingTo = slot;
    heard(g, g.town!.talk[rec - 1]![field]);
    return g;
  };
  /** The line that says where each virtue's rune lies: its teller, and the field. */
  const WHERE: [number, number, 'answer1' | 'answer2' | 'no'][] = [
    [5, 15, 'answer2'],
    [6, 5, 'answer2'],
    [7, 11, 'answer2'],
    [8, 5, 'no'],
    [9, 13, 'answer2'],
    [10, 7, 'answer2'],
    [11, 13, 'answer2'],
    [13, 10, 'answer2'],
  ];
  const lies = (v: number): number => data.exe.items.search.runes.find((r) => r.bit === 1 << v)!.place;
  const runes = (g: U4Game) => journalTop(g).find((l) => l.label.startsWith('Runes'))!.open!.lines;

  it('hides the town in the hint till heard: only who knows; then the town, the page’s line heard where', () => {
    WHERE.forEach(([loc, rec, field], v) => {
      const { g } = meet(loc, 0);
      expect(runeHeard(g, v), `${v}`).toBeNull();
      expect(runeHint(g, v), `${v}`).toMatch(/knows where its rune lies/);
      expect(runeHint(g, v), `${v}`).not.toMatch(/lies hidden in/);
      const heardIt = told(loc, rec, field);
      expect(runeHeard(heardIt, v)?.text, `${v}`).toContain(flow(heardIt.town!.talk[rec - 1]![field]));
      expect(runeHint(heardIt, v), `${v}`).toMatch(/^Its rune lies hidden in /);
      expect(runes(heardIt)[v].note, `${v}`).toBe('Heard where.');
      expect(
        [0, 1, 2, 3, 4, 5, 6, 7].filter((o) => runeHeard(heardIt, o)),
        `${v}`,
      ).toEqual([v]);
      expect(lies(v)).toBeGreaterThan(0);
    });
  });

  it('keeps Spirituality’s castle and Humility’s Paws out of the hint till told', () => {
    const { g } = meet(11, 0);
    expect(runeHint(g, 6)).not.toMatch(/castle/);
    expect(runeHint(told(11, 13, 'answer2'), 6)).toMatch(/castle/);
    expect(runeHint(told(13, 9, 'answer1'), 7)).toMatch(/^Its rune lies hidden in Paws/); // Wheatpin too
  });

  it('takes Talfourd’s "hidden well" for nothing: his penance in a cell says where', () => {
    expect(runeHeard(told(8, 5, 'answer2'), 3)).toBeNull();
  });
});

describe('a dungeon heard of (journal.ts dungeonHeard; the owner’s, 2026-12-10)', () => {
  const told = (loc: number, rec: number, field: 'answer1' | 'answer2' | 'yes' | 'no'): U4Game => {
    const slot = npcsOf(loc, 1).talk.indexOf(rec);
    expect(slot, `${loc}.${rec}`).toBeGreaterThanOrEqual(0);
    const { g } = meet(loc, slot);
    g.talkingTo = slot;
    heard(g, g.town!.talk[rec - 1]![field]);
    return g;
  };
  const ALL = [0, 1, 2, 3, 4, 5, 6, 7];
  const heardOf = (g: U4Game): number[] => ALL.filter((d) => dungeonHeard(g, d));
  const [JHELOM, PAWS_ABBEY] = [7, 3];
  const dungeons = (g: U4Game) => journalTop(g).find((l) => l.label.startsWith('Dungeons'))!.open!.lines;

  it('hears of each dungeon by its name in a townsman’s words (Deceit, Despise, Destard, Wrong, Covetous, Shame, Hythloth, the Abyss)', () => {
    expect(heardOf(told(MOONGLOW, 16, 'answer1'))).toEqual([0]); // Tyrone: Deceit
    expect(heardOf(told(BRITAIN, 7, 'answer1'))).toEqual([1]); // Joe: Despise
    expect(heardOf(told(JHELOM, 4, 'answer1'))).toEqual([2]); // Bengrod: Destard
    expect(heardOf(told(YEW, 16, 'yes'))).toEqual([3]); // the Druid: 'Wrong'
    expect(heardOf(told(JHELOM, 4, 'yes'))).toEqual([4, 5, 6]); // Bengrod: Covetous, Shame and Hythloth
    expect(heardOf(told(TRINSIC, 4, 'answer1'))).toEqual([5]); // Skitle: 'Shame'
    expect(heardOf(told(DEN, 8, 'answer2'))).toEqual([6]); // Scirlock: Hythloth
    expect(heardOf(told(PAWS_ABBEY, 16, 'answer2'))).toEqual([7]); // Brother Antos: the abyss
  });

  it('takes no dungeon from a word that only looks like one: a shame, the wrong cell', () => {
    expect(heardOf(told(YEW, 9, 'yes'))).toEqual([]); // "the wrong cell"
    expect(heardOf(told(MAGINCIA, 6, 'answer1'))).toEqual([]); // "shame cometh after"
    expect(heardOf(told(MAGINCIA, 6, 'yes'))).toEqual([]);
    expect(heardOf(told(MOONGLOW, 3, 'no'))).toEqual([]); // "Shame!"
  });

  it('says so on its journal line, reads who told it, and offers View; the world map names it', () => {
    const g = told(MOONGLOW, 16, 'answer1');
    const deceit = dungeons(g)[0];
    expect(deceit.note).toBe(`Heard of. ${dungeonAdvice(0)}`);
    expect(deceit.view).toBe('place:17');
    expect(deceit.read!.map((r) => r.text).join(' ')).toContain('dungeon of Deceit');
    expect(knowsU4(g, 'place:17')).toBe(true);
    expect(knowsU4(g, 'place:18')).toBe(false);
    expect(dungeons(g)[1].note).toBe(`Not yet entered. ${dungeonAdvice(1)}`);
    expect(dungeons(g)[1].view).toBeUndefined();
  });

  it('files the note under Dungeons in the clues heard, greyed once the dungeon is entered', () => {
    const g = told(JHELOM, 4, 'answer1'); // Bengrod: Destard
    const topic = () =>
      journalTop(g)
        .find((l) => l.label.startsWith('Clues heard'))!
        .open!.lines.find((l) => l.label.startsWith('Dungeons'))!;
    expect(topic().read![1].dim).toBe(false);
    g.journal.entered.push(19);
    expect(topic().read![1].dim).toBe(true);
  });
});
