import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { useStore } from '../../src/game/keyStore.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { runeLetter, syllables } from '../../src/u4/data/codexText.ts';
import { readTalk, type TalkRecord } from '../../src/u4/data/talk.ts';
import type { U4Game } from '../../src/u4/game/game.ts';
import { flow, visionSeen } from '../../src/u4/game/journal.ts';
import {
  COMPANIONS_BARRED,
  DUNGEON_WAYS,
  companionHint,
  hints,
  ITEM_TELLERS,
  runeHint,
  RUNES_BARRED,
  MANTRA_TELLERS,
  RUNE_TELLERS,
  STONE_TELLERS,
  SYLLABLE_KEEPERS,
  THING_TELLERS,
  THINGS_BARRED,
  thingHint,
  type Teller,
} from '../../src/u4/game/journalHints.ts';
import { journalTop, MYSTERY, type JournalLine } from '../../src/u4/game/journalPages.ts';
import { DUNGEON_PARTY } from '../../src/u4/game/dungeonAdvice.ts';
import { says } from '../../src/u4/game/talk.ts';
import { creatureName } from '../../src/u4/data/avatarExe.ts';
import { wrap } from '../../src/game/menu.ts';
import { walkable } from '../../src/u4/game/move.ts';
import { U4Game as Game } from '../../src/u4/game/game.ts';
import { FakePlatform } from '../helpers.ts';
import { enter, PLACE_FILES } from '../../src/u4/game/town.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { data, memoryStore, party } from './magicHelpers.ts';
import { fillVirtue } from './karmaHelpers.ts';
import { syncEighths } from '../../src/u4/game/karma/engine.ts';

beforeAll(() => useLexicon(u4Lexicon(data)));
beforeEach(memoryStore);
afterEach(() => useStore());

const exe = data.exe;
const record = ([place, n]: Teller): TalkRecord => readTalk(data.files.get(`${PLACE_FILES[place - 1]}.TLK`))[n - 1]!;
/** All a record can say, one paragraph, and its two keywords. */
const told = (t: Teller): string => {
  const r = record(t);
  return flow([r.job, r.health, r.answer1, r.answer2, r.question, r.yes, r.no, r.keyword1, r.keyword2].join(' '));
};

/** The top line named `name`'s own lines. */
const page = (g: U4Game, name: string): JournalLine[] => journalTop(g).find((l) => l.label.startsWith(name))!.open!.lines;
/** Everything a page shows without a hint asked: its labels, notes and what A reads. */
const shown = (lines: JournalLine[]): string =>
  lines.map((l) => [l.label, l.note ?? '', ...(l.read ?? []).map((r) => r.text)].join(' ')).join(' | ');
/** Everything the journal shows at all, its hints aside. */
const everything = (g: U4Game): string => {
  const out: string[] = [];
  const walk = (lines: JournalLine[]): void => {
    out.push(shown(lines));
    for (const l of lines) if (l.open) walk(l.open.lines);
  };
  walk(journalTop(g));
  return out.join(' || ');
};
const whole = (w: string): RegExp => new RegExp(`(^|[^a-z])${w}([^a-z]|$)`, 'i');

/** Every square of `map` reached from (x0, y0) on foot, a closed door opened; a locked one too with `key`, an energy
 *  field too with `fields`. */
function reach(map: Uint8Array, x0: number, y0: number, key: boolean, fields: boolean): Set<number> {
  const [DOOR, LOCKED, ENERGY] = [0x3b, 0x3a, 0x45];
  const seen = new Set([y0 * 32 + x0]);
  const queue = [[x0, y0]];
  for (let i = 0; i < queue.length; i++) {
    const [x, y] = queue[i];
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const [nx, ny] = [x + dx, y + dy];
      const n = ny * 32 + nx;
      if (nx < 0 || ny < 0 || nx > 31 || ny > 31 || seen.has(n)) continue;
      const t = map[n];
      if (!(walkable(t) || t === DOOR || (key && t === LOCKED) || (fields && t === ENERGY))) continue;
      seen.add(n);
      queue.push([nx, ny]);
    }
  }
  return seen;
}

/** What bars a square of place `place` from its way in, as journalHints.ts's Barred: undefined for nothing. */
function barred(place: number): (x: number, y: number) => 'key' | 'keyAndFields' | undefined {
  const g = new Game(data, new FakePlatform());
  [g.s.x, g.s.y] = exe.places[place - 1];
  enter(g, () => {});
  const map = g.town!.map;
  const [open, key, all] = [
    reach(map, g.s.x, g.s.y, false, false),
    reach(map, g.s.x, g.s.y, true, false),
    reach(map, g.s.x, g.s.y, true, true),
  ];
  return (x, y) => (open.has(y * 32 + x) ? undefined : key.has(y * 32 + x) ? 'key' : all.has(y * 32 + x) ? 'keyAndFields' : undefined);
}

/** The Tips' basics, before the advice for the way (journalHints.ts tips). */
const BASICS = [
  'First steps',
  'Talking',
  'Food',
  'Healing',
  'Camping',
  'Poison',
  'Magic',
  'Levels',
  'Virtue',
  'Doors and chests',
  'Dungeons',
  'Travel',
  'Saving',
  'The Quest',
];

describe('what bars a rune or a companion (journalHints.ts RUNES_BARRED, COMPANIONS_BARRED)', () => {
  it('is what the places’ maps put between the way in and each, and the hints say so', () => {
    const { g } = party(1);
    for (let v = 0; v < 8; v++) {
      const place = exe.items.search.runes.find((r) => r.bit === 1 << v)!.place;
      const at = exe.items.search.finds.find((f) => f.what === 'rune' && f.place === place)!;
      expect([v, barred(place)(at.x, at.y)]).toEqual([v, RUNES_BARRED[v]]);
    }
    for (let cls = 0; cls < 8; cls++) {
      const place = 5 + cls;
      const t = new Game(data, new FakePlatform());
      [t.s.x, t.s.y] = exe.places[place - 1];
      enter(t, () => {});
      const i = t.monsters.talk.indexOf(1); // TLK_join's companion: the town's record 1
      expect([cls, barred(place)(t.monsters.x[i], t.monsters.y[i])]).toEqual([cls, COMPANIONS_BARRED[cls]]);
    }
    // No hint names a lock or a key (the owner's, 2026-12-14): Story's and Modern's are opened by townsfolk
    // (keptDoors.ts), and Classic's players find their own way in. Valor's fields, which want a spell in every mode, are.
    for (const rules of ['classic', 'story'] as const) {
      g.options.rules = rules;
      expect(runeHint(g, 2)).toMatch(/ Energy fields stand in the way: a spell clears them\.$/);
      for (const h of [runeHint(g, 2), runeHint(g, 0), companionHint(g, 2), companionHint(g, 0)]) expect(h).not.toMatch(/locked|key/i);
    }
    expect(hints(g).places).toMatch(/locked doors/);
  });
  it('is what the places’ maps put between the way in and each thing Search finds there (THINGS_BARRED), and the hints say so', () => {
    const { g } = party(1);
    for (const f of exe.items.search.finds.filter((f) => f.place > 0 && f.what !== 'rune'))
      expect([f.what, barred(f.place)(f.x, f.y)]).toEqual([f.what, THINGS_BARRED[f.what]]);
    expect(THINGS_BARRED).toEqual({ book: 'key', mysticArmour: 'key' });
    // Named by no hint (the owner's, 2026-12-14): the library and the grove are opened by Lady Beth and Sir Simon.
    const locked = /locked|key/i;
    expect(thingHint(g, ITEM_TELLERS.book, THINGS_BARRED.book)).not.toMatch(locked);
    expect(thingHint(g, THING_TELLERS.mysticArmour, THINGS_BARRED.mysticArmour)).not.toMatch(locked);
    const hintsOf = (name: string): string[] => page(g, name).map((l) => l.hint ?? '');
    expect([...hintsOf('Three relics'), ...hintsOf('Other things')].filter((h) => /locked door/.test(h))).toEqual([]);
  });
});

/** WORLD.MAP's squares from (x0, y0) by steps onto ground `ok` (wrapping as Britannia does), the first square counted. */
function region(x0: number, y0: number, ok: (t: number) => boolean): Set<number> {
  const seen = new Set([y0 * 256 + x0]);
  const queue = [[x0, y0]];
  for (let i = 0; i < queue.length; i++) {
    const [x, y] = queue[i];
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const [nx, ny] = [(x + dx) & 0xff, (y + dy) & 0xff];
      const n = ny * 256 + nx;
      if (seen.has(n) || !ok(data.world[n])) continue;
      seen.add(n);
      queue.push([nx, ny]);
    }
  }
  return seen;
}

describe('how each dungeon is reached (journalHints.ts DUNGEON_WAYS), as the world map has it', () => {
  /** move.ts C_2A38: water a ship sails. */
  const sails = (t: number): boolean => t < 0x02 || (t >= 0x8c && t < 0x90);
  const GRASS = 0x04;
  const at = ([x, y]: readonly number[]): number => y * 256 + x;
  /** The open sea: the water a ship sails from beside Britain. */
  const sea = region(0x80, 0x80, sails);
  /** A dungeon's land: the squares walked to from its mouth; the sea's squares beside them; its grass. */
  const land = (place: number) => {
    const squares = region(...exe.places[place - 1], walkable);
    const shore = new Set<number>();
    for (const n of squares)
      for (const d of [1, -1, 256, -256])
        if (sails(data.world[(n + d + 65536) % 65536]) && sea.has((n + d + 65536) % 65536)) shore.add(n + d);
    return { squares, shore, grass: [...squares].filter((n) => data.world[n] === GRASS).length };
  };
  /** Whether no castle, towne or village (1-16), nor a moongate, lies on the dungeon's land: no road leads there. */
  const cutOff = (place: number): boolean => {
    const { squares } = land(place);
    return !exe.places.slice(0, 16).some((p) => squares.has(at(p))) && !exe.moongates.some((p) => squares.has(at(p)));
  };

  it('finds Deceit, Covetous, Shame, Hythloth and the Abyss cut off from every road, and the hints say how each is reached', () => {
    const { g } = party(1);
    const dungeons = Array.from({ length: 8 }, (_, i) => 17 + i);
    expect(dungeons.filter(cutOff)).toEqual([17, 21, 22, 23, 24]);
    expect(Object.keys(DUNGEON_WAYS).map(Number)).toEqual([17, 21, 22, 23, 24]);
    // Deceit: a small isle of its own, with the open sea about it.
    const deceit = land(17);
    expect(DUNGEON_WAYS[17]).toBe('isle');
    expect(deceit.squares.size).toBeLessThan(10);
    expect(deceit.shore.size).toBeGreaterThan(0);
    // Covetous: its mouth its whole land, the sea beside it.
    const covetous = land(21);
    expect(DUNGEON_WAYS[21]).toBe('shore');
    expect([covetous.squares.size, covetous.shore.size > 0, covetous.grass]).toEqual([1, true, 0]);
    // Shame: a little land in the mountains, the open sea reaching it at one square.
    const shame = land(22);
    expect(DUNGEON_WAYS[22]).toBe('inlet');
    expect([shame.squares.size < 10, shame.shore.size, shame.grass]).toEqual([true, 1, 0]);
    // Hythloth: no water a ship sails touches its valley (Lord British's ladder leads in: dungeon.test, doors.test).
    const hythloth = land(23);
    expect(DUNGEON_WAYS[23]).toBe('valley');
    expect(hythloth.shore.size).toBe(0);
    // The Abyss: the open sea touches its land at one square; no grass, where alone the balloon lands (CMD_Descend).
    const abyss = land(24);
    expect(DUNGEON_WAYS[24]).toBe('abyss');
    expect([abyss.shore.size, abyss.grass]).toEqual([1, 0]);
    // The fleet (C_280A): eight pirate ships, every one on the sea's water by the Abyss's one landing square.
    const [landing] = [...abyss.shore];
    const [lx, ly] = [landing % 256, Math.floor(landing / 256)];
    expect(exe.pirateFleet).toHaveLength(8);
    for (const f of exe.pirateFleet) {
      expect(sea.has(at([f.x, f.y]))).toBe(true);
      expect(Math.max(Math.abs(f.x - lx), Math.abs(f.y - ly))).toBeLessThan(16);
    }
    // The journal's Dungeons page carries each.
    const hints = page(g, 'Dungeons').map((l) => l.hint ?? '');
    expect(hints).toHaveLength(8);
    const ship = /bring a ship[.:]/i;
    expect(hints.map((h) => ship.test(h))).toEqual([true, false, false, false, true, true, false, true]);
    expect(hints[0]).toMatch(/small isle/);
    expect(hints[4]).toMatch(/shore.*mountains/);
    expect(hints[5]).toMatch(/inlet of the sea/);
    expect(hints[6]).toMatch(/no ship/i);
    expect(hints[6]).toMatch(new RegExp(`below ${exe.names[92]}'s castle`));
    expect(hints[7]).toMatch(/inlet of the sea/);
    expect(hints[7]).toMatch(/balloon cannot land/);
    expect(hints[7]).toMatch(/pirate ships lie in wait/);
    expect(hints[7]).toMatch(/across the lagoon/);
    for (const i of [1, 2, 3]) expect(hints[i]).toMatch(/^It lies [^.]*\. Carry spells: /); // no way in to tell: the spells alone (dungeonSpells.test)
  });

  it("recommends each dungeon's party for its push to level 8, entered or not (the owner's, 2026-12-18)", () => {
    const { g } = party(1);
    expect(DUNGEON_PARTY).toHaveLength(8);
    const notes = page(g, 'Dungeons').map((l) => l.note ?? '');
    DUNGEON_PARTY.forEach(([size, level], d) => {
      expect(size).toBeGreaterThanOrEqual(1);
      expect(size).toBeLessThanOrEqual(8);
      expect(level).toBeGreaterThanOrEqual(1);
      expect(level).toBeLessThanOrEqual(8);
      expect(notes[d]).toMatch(new RegExp(`Recommend at least ${size} characters? at level ${level} to clear\\.$`));
    });
    expect(notes[0]).toMatch(/^Not yet entered\. Recommend/);
  });

  it('finds Cove on an isle of Lock Lake, which no sea reaches, and its hint says a whirlpool takes a ship there to stay', () => {
    const { g } = party(1);
    // Where a whirlpool sets a ship down (wanderers.ts hazards): a lake of its own, not the open sea.
    const lake = region(0x7f, 0x4e, sails);
    expect(sea.has(at([0x7f, 0x4e]))).toBe(false);
    expect(lake.size).toBeLessThan(1000);
    // Cove's isle: the lake's water beside it, the open sea's nowhere; grass where a balloon lands.
    const cove = land(16);
    const water = new Set<number>();
    for (const n of cove.squares)
      for (const d of [1, -1, 256, -256]) if (sails(data.world[(n + d + 65536) % 65536])) water.add((n + d + 65536) % 65536);
    expect(water.size).toBeGreaterThan(0);
    expect([...water].every((n) => lake.has(n))).toBe(true);
    expect([cove.shore.size, cove.grass > 0]).toEqual([0, true]);
    const hint = page(g, 'Places')
      .map((l) => l.hint ?? '')
      .filter((h) => /whirlpool/.test(h));
    expect(hint).toHaveLength(1);
    expect(hint[0]).toMatch(/lake no sea reaches/);
    expect(hint[0]).toMatch(/ship stays/);
    expect(hint[0]).toMatch(/balloon/);
  });
});

describe("the journal's facts (journalHints.ts)", () => {
  it('names who tells of each thing as the player’s files have it', () => {
    // The mantras: each said whole - Humility's as pride's, turned about (Magincia's ghost).
    exe.shrine.mantras.forEach((m, v) => {
      const text = told(MANTRA_TELLERS[v]);
      expect(whole(m).test(text) || whole([...m].reverse().join('')).test(text)).toBe(true);
    });
    // The runes: a RUNE keyword, or the rune named; each in the town the rune lies in but Spirituality's (Skara Brae's
    // ankh tells of the one in Lord British's castle).
    RUNE_TELLERS.forEach((t, v) => {
      expect(told(t)).toMatch(/\brunes?\b/i);
      const lies = exe.items.search.runes.find((r) => r.bit === 1 << v)!.place;
      expect(t[0] === lies).toBe(v !== 6);
    });
    expect(told(STONE_TELLERS[6])).toMatch(/\bwhite stone\b/i);
    expect(told(STONE_TELLERS[7])).toMatch(/\bblack stone\b/i);
    for (const [what, t] of Object.entries(ITEM_TELLERS)) expect(told(t)).toMatch(new RegExp(`\\b${what}\\b`, 'i'));
    const things: Record<string, RegExp> = {
      horn: /\bhorn\b/i,
      wheel: /\bwheel\b/i,
      skull: /\bskull\b/i,
      sextant: /\bsextants?\b/i,
      telescope: /\btelescope\b/i,
      mysticArmour: /\bmystic armou?r\b/i,
      mysticWeapons: /\bmystic weapons\b/i,
    };
    for (const [what, t] of Object.entries(THING_TELLERS)) expect(told(t)).toMatch(things[what]);
    syllables(exe.codex.passage).forEach((syl, i) => expect(told(SYLLABLE_KEEPERS[i])).toMatch(new RegExp(`'${syl}'`, 'i')));
  });

  it('pins what lies where: the stones by dungeon, the visions’ things, Spirituality’s shrine', () => {
    // D_0884's stones by dungeon (Deceit's first): as Britain's Joe and Yew's druid say of the yellow and the green.
    const c = exe.items.stoneColours;
    expect(told([6, 7])).toMatch(new RegExp(`${c[1]} stone is in the dungeon ${exe.placeNames[17]}`, 'i'));
    expect(told([8, 16])).toMatch(new RegExp(`${c[3]} stone in '${exe.placeNames[19]}'`, 'i'));
    // The third vision of Valor, Honesty, Compassion: the bell, book, candle; of Spirituality, Humility: the stones.
    const third = (v: number): string => exe.shrine.visions[v][2];
    expect([third(2), third(0), third(1)].map((t) => /\b(bell|book|candle)\b/i.exec(t)?.[1].toLowerCase())).toEqual([
      'bell',
      'book',
      'candle',
    ]);
    expect(third(6)).toMatch(new RegExp(`${c[6]} Stone`, 'i'));
    expect(third(7)).toMatch(new RegExp(`${c[7]} Stone`, 'i'));
    // Spirituality's shrine has no square: its place is Humility's.
    expect(exe.places[30]).toEqual(exe.places[31]);
  });
});

describe("the journal's pages (journalPages.ts)", () => {
  it('lists the quest’s parts with their counts', () => {
    const { g } = party(1);
    expect(journalTop(g).map((l) => l.label)).toEqual([
      'Virtues           0/8',
      'Runes             0/8',
      'Stones            0/8',
      'Three relics      0/3',
      'A key             0/3',
      'A word            0/3',
      'Other things      0/6',
      'Places           0/16',
      'Dungeons          0/8',
      'Companions        0/7',
      'Clues heard         0',
      'Tips               22',
    ]);
    expect(journalTop(g).every((l) => l.label.length === 21)).toBe(true);
  });

  it('gives Tips from the start, each a title, a short note and its page; the gremlin’s by the rules (the owner’s, after 12e)', () => {
    const { g } = party(1);
    const tips = page(g, 'Tips');
    const n = exe.spellNames;
    expect(tips.map((t) => t.label.trim())).toEqual([
      ...BASICS,
      n[19],
      n[20],
      n[3],
      n[13],
      'Poison and sleep',
      'Leaving a room',
      'Gremlins',
      'The Abyss',
    ]);
    // First steps sends the party to the moongates near its start (the owner's, 2026-12-08).
    expect(tips[0].read!.map((r) => r.text).join(' ')).toMatch(/Be sure to explore the moongates nearby/);
    for (const t of tips) {
      expect(t.label.length, t.label).toBeLessThanOrEqual(21);
      expect(t.enabled ?? true, t.label).toBe(true);
      expect(wrap(t.note ?? '').length, t.label).toBeLessThanOrEqual(4); // the list's foot (menu.ts NOTE_ROWS)
      expect(t.read?.map((r) => r.text).join(' ').length, t.label).toBeGreaterThan(40);
    }
    const tip = (title: string): string =>
      tips
        .find((t) => t.label.trim() === title)!
        .read!.map((r) => r.text)
        .join(' ');
    expect(tip(n[19])).toContain(creatureName(exe, 0xec)); // the zorn in rock
    expect(tip(n[19])).toMatch(/rock/);
    expect(tip(n[19])).not.toMatch(/spell/); // Sleep and Undead reach a foe in rock as well (magic.ts)
    expect(tip(n[20])).toMatch(/turns to flee/); // frightened, it makes for the edge (foes.ts foeTurn), not gone at once
    expect(tip(n[20])).not.toMatch(/flees the field/);
    expect(tip(n[3])).toMatch(/Dungeons page/);
    expect(tip(n[13])).toContain(creatureName(exe, 0xb0));
    expect(tip(n[13])).toContain(creatureName(exe, 0xfc));
    expect(tip('Poison and sleep')).toMatch(/poisoned/i);
    expect(tip('Leaving a room')).toMatch(/no virtue/);
    expect(tip('The Abyss')).toMatch(/pirate ships/i);
    const gremlins = (rules: 'story' | 'modern' | 'classic'): string => {
      g.options.rules = rules;
      return page(g, 'Tips')
        .find((t) => t.label.trim() === 'Gremlins')!
        .read!.map((r) => r.text)
        .join(' ');
    };
    expect(gremlins('classic')).toMatch(/25 rations each turn/);
    expect(gremlins('modern')).toMatch(/15 rations/);
    expect(gremlins('modern')).toMatch(/lands/);
    expect(gremlins('story')).toMatch(/5 rations/);
    for (const rules of ['story', 'modern', 'classic'] as const) expect(gremlins(rules)).toContain(creatureName(exe, 0xa8));
  });

  it("leads the Tips with the basics, Ultima IV's own, the shops' towns from the files and the rules in play (the owner's, 2026-11-30)", () => {
    const { g } = party(1);
    const tip = (title: string): string =>
      page(g, 'Tips')
        .find((t) => t.label.trim() === title)!
        .read!.map((r) => r.text)
        .join(' ');
    const called = (loc: number): string => (loc === 1 ? `${exe.names[92]}'s castle` : exe.placeNames[loc - 1].replace(/^The /, 'the '));
    const towns = (byPlace: readonly number[]): string[] => byPlace.flatMap((n, i) => (n ? [called(i + 1)] : []));
    const shops = exe.shops;
    for (const town of towns(shops.food.byPlace)) expect(tip('Food')).toContain(town);
    for (const town of towns(shops.healer.byPlace)) expect(tip('Healing')).toContain(town);
    for (const town of towns(shops.reagents.byPlace)) expect(tip('Magic')).toContain(town);
    for (const town of towns(shops.guild.byPlace)) expect(tip('Dungeons')).toContain(town);
    expect(tip('Healing')).toContain(exe.names[92]);
    expect(tip('Levels')).toMatch(/6400/);
    expect(tip('Levels')).toContain(exe.names[92]);
    expect(tip('Travel')).toContain(called(13)); // the stables, Paws
    expect(tip('Saving')).toMatch(/never in a town/);
    // Hunger and poison by the rules in play.
    const both = (rules: 'story' | 'modern' | 'classic'): string => {
      g.options.rules = rules;
      return `${tip('Food')} ${tip('Poison')}`;
    };
    expect(both('classic')).toMatch(/can starve to death/);
    expect(both('classic')).toMatch(/poison can kill/);
    expect(both('modern')).toMatch(/half their hit points/);
    expect(both('modern')).toMatch(/one hit point/);
    expect(both('story')).toMatch(/never hurts/);
    expect(both('story')).toMatch(/one hit point/);
    // Talking as it is now: walking into someone, Name and Job first, no Look on the menu (Look is a command), Health
    // only where it leads, Join for a town's companion alone.
    expect(tip('Talking')).toMatch(/Walk into someone/);
    expect(tip('Talking')).not.toMatch(/Name, Job and Health/);
    expect(tip('Talking')).not.toMatch(/Look shows/);
    expect(tip('Talking')).toMatch(/Health is offered only where/);
    expect(tip('Talking')).toMatch(/Join, for a town's companion/);
    // Experience by the rules: the quest's milestones pay too in Story and Modern (questXp.ts), fights alone in Classic.
    const levels = (rules: 'story' | 'modern' | 'classic'): string => {
      g.options.rules = rules;
      return tip('Levels');
    };
    expect(levels('classic')).toMatch(/Experience comes from fights\./);
    expect(levels('classic')).not.toMatch(/quest/);
    for (const rules of ['story', 'modern'] as const) expect(levels(rules)).toMatch(/fights and from the quest/);
    // Nothing of Ultima V's: no shop hours, no shipwrights, no levels at camp.
    const all = page(g, 'Tips')
      .flatMap((t) => t.read!.map((r) => r.text))
      .join(' ');
    expect(all).not.toMatch(/shipwright|shop hours|at night|Iolo's hut|Blackthorn/i);
  });

  it('keeps a virtue’s shrine, rune, mantra, visions and rune letter till they are earned', () => {
    const { g } = party(1);
    g.options.rules = 'classic'; // 1985's numbers
    g.s.karma.fill(50);
    const honesty = (): JournalLine => page(g, 'Virtues')[0];
    // Classic's row: the name alone, Hawkwind telling how it fares (the owner's, 2026-12-18).
    expect(honesty().label.trimEnd()).toBe(exe.names[151]);
    expect(honesty().note).toBe('Nothing yet known of its shrine.');
    const ahm = exe.shrine.mantras[0];
    expect(everything(g)).not.toMatch(whole(ahm));
    // A word that only begins as a mantra is none (Justice's "beh": "behind").
    g.words.add('behind');
    expect(shown(page(g, 'Virtues'))).not.toMatch(whole(exe.shrine.mantras[3]));
    g.words.add(ahm);
    g.journal.shrines.push(0);
    g.s.runes = 1;
    expect(honesty().note).toBe(`Shrine found. Rune held. Mantra: ${ahm.toUpperCase()}.`);
    // The visions: none read till seen; seen, read in full.
    expect(shown([honesty()])).not.toContain(exe.shrine.visions[0][0]);
    visionSeen(g, 0, 1);
    expect(honesty().read!.map((r) => r.text)).toContain(exe.shrine.visions[0][0]);
    expect(shown([honesty()])).not.toContain(exe.shrine.visions[0][1]);
    // The rune's letter only on its own line, elevated.
    expect(shown(page(g, 'Virtues'))).not.toMatch(/Elevated|its rune [A-Z]/);
    g.s.karma[0] = 0;
    expect(honesty().label.trimEnd().endsWith('Elevated')).toBe(true);
    expect(honesty().note).toContain(`Elevated: its rune ${runeLetter(exe.codex, 0)}.`);
    expect(shown(page(g, 'Virtues').slice(1))).not.toMatch(/its rune [A-Z]/);
    expect(journalTop(g)[0].label.endsWith('1/8')).toBe(true);
  });

  it('keeps each rune a mystery till held', () => {
    const { g } = party(1);
    expect(page(g, 'Runes').map((l) => l.note)).toEqual(Array<string>(8).fill(MYSTERY));
    g.s.runes = 1 << 2;
    expect(page(g, 'Runes')[2]).toMatchObject({ label: `${exe.names[153]}${'held'.padStart(21 - exe.names[153].length)}`, note: 'Held.' });
    expect(page(g, 'Runes').filter((l) => l.note === MYSTERY)).toHaveLength(7);
  });

  it('names a stone only once heard of or held; the white and black’s hint only once known', () => {
    const { g } = party(1);
    const c = exe.items.stoneColours;
    expect(page(g, 'Stones').map((l) => l.label)).toEqual(Array<string>(8).fill('Mystery...'));
    for (const colour of c) expect(everything(g)).not.toMatch(whole(colour));
    expect(page(g, 'Stones')[6].hint).toBe('Nothing is known of it yet.');
    g.journal.named.push('stone:1');
    g.s.stones = 1;
    expect(page(g, 'Stones')[0].label.startsWith(c[0])).toBe(true);
    expect(page(g, 'Stones')[0].note).toBe(`Held. ${exe.names[151]}'s stone.`);
    expect(page(g, 'Stones')[1]).toMatchObject({ label: c[1].padEnd(21), note: 'Heard of.' });
    // The white stone: the vision that tells of it seen, its teller named in the hint (none of its square).
    visionSeen(g, 6, 3);
    expect(page(g, 'Stones')[6].label.startsWith(c[6])).toBe(true);
    expect(page(g, 'Stones')[6].hint).toContain(flow(record(STONE_TELLERS[6]).name));
  });

  it('names the bell, book and candle, the key and the Word only once heard of: none in the 1985 manuals (the owner’s, 2026-12-08)', () => {
    const { g } = party(1);
    const labels = (): string[] =>
      journalTop(g)
        .slice(3, 6)
        .map((l) => l.label.replace(/\s+\d\/3$/, ''));
    const hidden = journalTop(g).slice(3, 6);
    expect(labels()).toEqual(['Three relics', 'A key', 'A word']);
    for (const l of hidden) {
      expect(l.open!.title, l.label).toBe(l.label.replace(/\s+\d\/3$/, ''));
      expect(l.hint, l.label).not.toMatch(/bell|book|candle|key|syllable|passage|altar|castle/i);
    }
    expect(everything(g)).not.toMatch(/\b(bell|book|candle|three-part|word of passage)\b/i);
    // Each by its own clue: a relic heard of, a note of the key taken down, a syllable heard.
    g.journal.named.push('candle');
    expect(labels()).toEqual(['Bell Book Candle', 'A key', 'A word']);
    g.journal.notes.push({ who: 'Someone', place: 6, text: 'a key in three parts', move: 1, words: ['key'] });
    expect(labels()).toEqual(['Bell Book Candle', 'Three-part key', 'A word']);
    g.journal.syllables.push(0);
    expect(labels()).toEqual(['Bell Book Candle', 'Three-part key', 'Word of Passage']);
    expect(journalTop(g)[4].hint).toMatch(/altar rooms/);
    // A part held, or a note of the Word, names them as well.
    const b = party(1).g;
    b.s.items |= 1 << 7;
    b.journal.notes.push({ who: 'Someone', place: 6, text: 'the word', move: 1, words: ['word of passage'] });
    expect(
      journalTop(b)
        .slice(4, 6)
        .map((l) => l.label.replace(/\s+\d\/3$/, '')),
    ).toEqual(['Three-part key', 'Word of Passage']);
  });

  it('keeps the bell, book and candle unnamed till heard of, and their order till their visions are seen', () => {
    const { g } = party(1);
    expect(page(g, 'Three relics').map((l) => l.label)).toEqual(Array<string>(3).fill('Mystery...'));
    g.journal.named.push('bell');
    expect(page(g, 'Bell Book Candle')[0].note).toBe('Heard of.');
    expect(page(g, 'Bell Book Candle')[0].read).toBeUndefined();
    visionSeen(g, 2, 3); // Valor's third: the bell's order
    expect(page(g, 'Bell Book Candle')[0].read!.map((r) => r.text)).toEqual([exe.shrine.visions[2][2]]);
    g.s.items |= 1 << 4;
    expect(page(g, 'Bell Book Candle')[0].label.trimEnd().endsWith('held')).toBe(true);
    g.s.items |= 1 << 12;
    expect(page(g, 'Bell Book Candle')[0].label.trimEnd().endsWith('used')).toBe(true);
    expect(page(g, 'Bell Book Candle')[1].label).toBe('Mystery...');
  });

  it('shows the key’s parts held by principle, and each syllable only once heard', () => {
    const { g } = party(1);
    const parts = syllables(exe.codex.passage);
    expect(page(g, 'A key').map((l) => l.note)).toEqual(['Not held.', 'Not held.', 'Not held.']);
    g.s.items |= 1 << 6; // ST_KEY_L
    expect(page(g, 'Three-part key')[1].note).toBe('Held.');
    for (const p of parts) expect(everything(g)).not.toMatch(whole(p));
    g.journal.syllables.push(1);
    const word = page(g, 'Word of Passage');
    expect(word[1].label.trimEnd().endsWith(parts[1].toUpperCase())).toBe(true);
    expect(shown([word[0], word[2]])).not.toMatch(whole(`(${parts[0]}|${parts[2]})`));
    expect(everything(g)).not.toMatch(new RegExp(exe.codex.passage, 'i'));
  });

  it('keeps the other things unnamed till heard of or held', () => {
    const { g } = party(1);
    expect(page(g, 'Other things').every((l) => l.label === 'Mystery...')).toBe(true);
    g.journal.named.push('horn');
    g.s.sextants = 2;
    g.s.items |= 1 << 1; // the skull cast
    const lines = page(g, 'Other things');
    expect(lines[0].label.startsWith('Horn')).toBe(true);
    expect(lines[0].note).toBe('Heard of.');
    expect(lines[3].label.trimEnd().endsWith(' 2')).toBe(true);
    expect(lines[2]).toMatchObject({ note: 'Cast into the Abyss.' });
    expect(lines[1].label).toBe('Mystery...');
  });

  it('shows a place’s clues only as they are heard', async () => {
    const { g } = party(1);
    expect(page(g, 'Places')[4]).toMatchObject({ note: 'Not yet entered.' });
    expect(page(g, 'Places')[4].read).toBeUndefined();
    [g.s.x, g.s.y] = exe.places[4];
    enter(g, () => {});
    const moonglow = (): JournalLine => page(g, 'Places')[4];
    const all = Number(/(\d+)$/.exec(moonglow().label)![1]);
    expect(all).toBeGreaterThan(3);
    expect(moonglow().label.trimEnd().endsWith(`0/${all}`)).toBe(true);
    const cromwell = record([5, 3]);
    expect(shown([moonglow()])).not.toContain(flow(cromwell.answer2));
    g.talkingTo = g.monsters.talk.indexOf(3);
    await says(g, cromwell.answer2);
    expect(moonglow().label.trimEnd().endsWith(`1/${all}`)).toBe(true);
    expect(moonglow().read!.map((r) => r.text)).toContain(flow(cromwell.answer2));
    expect(moonglow().read!.at(-1)).toEqual({ text: `${all - 1} more to hear.`, dim: true });
  });

  it('tells of a dungeon’s stone only once held', () => {
    const { g } = party(1);
    // (Each note then recommends the dungeon's party: dungeonAdvice.ts.)
    const state = (l: JournalLine): string => (l.note ?? '').replace(/ Recommend .*$/, '');
    expect(page(g, 'Dungeons').map(state)).toEqual(Array<string>(8).fill('Not yet entered.'));
    g.s.stones = 1;
    expect(state(page(g, 'Dungeons')[0])).toBe('Not yet entered. Its stone held.');
    // The Abyss by its last word, its name too long for the line.
    expect(page(g, 'Dungeons')[7].label.trimEnd()).toBe(`The ${/(\w+)!*$/.exec(exe.placeNames[23])![1]}`);
  });

  it('keeps a companion by calling till met, and says one refused', () => {
    const { g } = party(1);
    const s = g.s;
    const names = s.members.slice(1).map((m) => m.name);
    expect(page(g, 'Companions')).toHaveLength(7);
    for (const n of names) expect(shown(page(g, 'Companions'))).not.toContain(n);
    const iolo = s.members.find((m, i) => i > 0 && m.cls === 1)!;
    g.journal.named.push('companion:1');
    g.journal.refused.push(1);
    const line = page(g, 'Companions').find((l) => l.label.startsWith(iolo.name))!;
    expect(line.note).toBe(`Would not join: ${exe.names[152]} too low.`);
  });

  it('keeps the clues heard by topic, greyed once done with', () => {
    const { g } = party(1);
    expect(page(g, 'Clues heard')).toEqual([{ label: 'Nothing yet.', note: 'Talk to everyone.', hint: '', enabled: false }]);
    const text = flow(record([5, 3]).answer2); // Honesty's mantra
    g.journal.notes.push({ who: 'Cromwell', place: 5, text, move: 99, words: ['mantra', 'shrine'] });
    const mantras = page(g, 'Clues heard').find((l) => l.label.startsWith('Mantras'))!;
    expect(mantras.read![0]).toEqual({ text: `Cromwell, ${exe.placeNames[4]}, move 99:`, dim: false });
    expect(mantras.read![1]).toEqual({ text, dim: false });
    g.s.karma[0] = 0; // Honesty elevated: done with
    const done = page(g, 'Clues heard').find((l) => l.label.startsWith('Mantras'))!;
    expect(done.read![1]).toEqual({ text, dim: true });
    expect(done.label.trimEnd().endsWith('0/1')).toBe(true);
  });

  it('never gives away a mantra, a syllable or the stones a part of the key takes in a hint', () => {
    const { g } = party(1);
    g.journal.visions.push(...Array.from({ length: 24 }, (_, i) => i));
    g.journal.named.push('stone:6', 'stone:7');
    const hints: string[] = [];
    const walk = (lines: JournalLine[]): void => {
      for (const l of lines) {
        hints.push(l.hint);
        if (l.open) walk(l.open.lines);
      }
    };
    walk(journalTop(g));
    const all = hints.join(' ');
    for (const m of exe.shrine.mantras) expect(all).not.toMatch(whole(m));
    for (const p of syllables(exe.codex.passage)) expect(all).not.toMatch(whole(p));
    expect(all).not.toMatch(new RegExp(exe.codex.infinity, 'i'));
    // The key's hints name no colour.
    for (const l of page(g, 'A key')) for (const c of exe.items.stoneColours) expect(l.hint).not.toMatch(whole(c));
    // Nor the moons (Spirituality's gate, the black stone's night), nor a number.
    expect(all).not.toMatch(/\bmoons?\b|\d/i);
  });

  it('lists the bell, book and candle in the order they were learnt of, the mysteries after', () => {
    const { g } = party(1);
    g.journal.named.push('candle');
    expect(page(g, 'Bell Book Candle').map((l) => l.label.trimEnd())).toEqual(['Candle', 'Mystery...', 'Mystery...']);
    g.journal.named.push('bell');
    expect(page(g, 'Bell Book Candle').map((l) => l.label.trimEnd())).toEqual(['Candle', 'Bell', 'Mystery...']);
  });

  it('fits every name whole on its line, the state in its note where both will not fit', () => {
    const { g } = party(1);
    g.options.rules = 'story';
    syncEighths(g);
    fillVirtue(g, 6);
    g.karma.debt[6].x = 29; // a meter of 70, Steadfast: "Spirituality" and it are one letter too many
    const spirituality = page(g, 'Virtues')[6];
    expect(spirituality.name).toBe(exe.names[157]);
    expect(spirituality.label.trimEnd()).toBe(exe.names[157]);
    expect(spirituality.note?.startsWith('Steadfast.')).toBe(true);
    // Classic's row says no band at all (Hawkwind tells it): nothing in its note either; an Eighth says so.
    g.options.rules = 'classic';
    g.s.karma.fill(70);
    expect(page(g, 'Virtues')[6].note ?? '').not.toMatch(/Steadfast/);
    g.s.karma[6] = 0;
    expect(page(g, 'Virtues')[6].label).toBe(`${exe.names[157]} Elevated`);
    expect(page(g, 'Virtues')[6].name).toBe(exe.names[157]);
    for (const l of journalTop(g)) expect(l.label.startsWith(l.name ?? '')).toBe(true);
  });

  it('shows Humility’s mantra as it was heard, turned about, never as it is', async () => {
    const { g } = party(1);
    const lum = exe.shrine.mantras[7];
    const mul = [...lum].reverse().join('');
    g.talkingTo = -1;
    await says(g, `The mantra for pride is '${mul.toUpperCase()}'.`);
    const humility = page(g, 'Virtues')[7];
    expect(humility.note).toContain(`Mantra heard: ${mul.toUpperCase()}.`);
    expect(everything(g)).not.toMatch(whole(lum));
    // No other mantra is heard turned about.
    for (const m of exe.shrine.mantras.slice(0, 7)) await says(g, `It is '${[...m].reverse().join('')}'.`);
    expect(
      page(g, 'Virtues')
        .slice(0, 7)
        .map((l) => l.note),
    ).toEqual(Array<string>(7).fill('Nothing yet known of its shrine.'));
  });
});
