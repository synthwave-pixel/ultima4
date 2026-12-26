/**
 * newGame.ts
 *
 * Ultima IV's new game, after TITLE.EXE (C_3030, C_2883, C_2C12, C_2E04): the Avatar's name and how the Avatar is
 * addressed (the engine's own questions, characterQuestions.ts, as Ultima V asks them), Thine Adventure (a preset of
 * every game setting: presets.ts), Classic's look or in Remastered the Avatar's (Ultima V's Appearance screen, in
 * Ultima IV's mirror scene: mirror.ts); then the story
 * (storyPages.ts), the gypsy's reading - in Classic her seven questions on the cards (gypsyCards.ts), in Story and
 * Modern those or a virtue chosen from a menu, the owner's decision 1(b) - and the farewell's two pages. Then the
 * party: PARTY.NEW, the virtue's companion swapped into the Avatar's place, the Avatar's name, address and the
 * gypsy's strength, dexterity and intelligence, the karma she gave, alone, beside the virtue's town; no creatures
 * about.
 */

import { DEFAULT_APPEARANCE, LADY } from '../../game/appearance.ts';
import { askAddress, askName } from '../../game/characterQuestions.ts';
import { choose } from '../../game/menu.ts';
import { takeLook } from '../../game/settings.ts';
import { readNpcs } from '../data/maps.ts';
import type { TitleTables } from '../data/titleExe.ts';
import { readParty, type Party } from '../state/party.ts';
import { mirrorOffered } from './enhanced.ts';
import { applyPreset, askClassicLook, type Preset } from './presets.ts';
import type { U4Game } from './game.ts';
import { farewell, tellStory } from './storyPages.ts';
import { consultGypsy, threadBeads } from './gypsyCards.ts';
import type { Indexed } from '../data/shapes.ts';
import { chosenCard, storyArt } from '../ui/storyPicture.ts';
import { loadLookPictures } from '../ui/lookPictures.ts';
import { StoryScreen } from './storyScreen.ts';
import { syncEighths } from './karma/engine.ts';
import { COPPER, inTone } from './tone.ts';
import { newKarmaRecord } from './karma/record.ts';

/** Ultima IV came out in 1985: Classic plays it as it was then. */
export const CLASSIC_YEAR = 1985;
/**
 * Thine Adventure's three rules, each with its note: Ultima V's question (characterQuestions.ts askAdventure) in
 * Ultima IV's words - its Modern eases no fight, and Story's easing is the one there is (docs/u4-features.md, The
 * rules; the owner's, 2026-12-01).
 */
export const ADVENTURES = [
  { label: 'Modern (recommended)', note: 'Poison, hunger never kill. XP shared.' },
  { label: `Classic (as in ${CLASSIC_YEAR})`, note: `As in ${CLASSIC_YEAR}: deadly, XP unshared.` },
  { label: 'Story (relaxed)', note: 'As Modern, never hungry; fights eased.' },
];

/**
 * How the new character plays (Thine Adventure, asked right after Lady or Sir: the owner's, 2026-12-15): Modern, Classic
 * or Story, each a preset of every game setting (presets.ts), Classic's look asked after it; null on B.
 */
async function askAdventure(g: U4Game): Promise<Preset | null> {
  const i = await choose(g, 'Thine Adventure', ADVENTURES, 0, true);
  if (i < 0) return null;
  const preset: Preset = i === 1 ? 'classic' : i === 0 ? 'modern' : 'story';
  applyPreset(g.options, preset);
  g.hooks.applyOptions?.(g.options);
  return preset;
}

/** The Avatar's name: eleven letters at most (C_2656, its limit of 12 less one). */
export const NAME_MAX = 11;

/** One of the gypsy's questions: its two virtues (a < b, a the left card's), and the one chosen. */
export interface Question {
  a: number;
  b: number;
  won: number;
}

/** What the gypsy's reading gave: the karma for each virtue, and the Avatar's strength, dexterity, intelligence. */
export interface Reading {
  karma: number[];
  str: number;
  dex: number;
  int: number;
  /** The virtue the last question was won by: the Avatar's (lastVirtue). */
  virtue: number;
  /** The seven questions in turn (the abacus's beads, C_2B2A). */
  asked: Question[];
}

/**
 * The gypsy's seven questions (C_2C12), asked one at a time: each sets two virtues against each other, none asked
 * twice before every other has been (four questions, then two of their winners, then the last two); the one chosen
 * gains 5 karma and its gifts. Yields each question's two virtues (a < b), given back the one chosen; returns the
 * reading. `rand(n)` is 0 to n - 1, for which two are asked.
 */
export function* rounds(t: TitleTables, rand: (n: number) => number): Generator<[number, number], Reading, number> {
  const r: Reading = { karma: Array<number>(8).fill(50), str: 15, dex: 15, int: 15, virtue: 0, asked: [] };
  const used = Array<number>(8).fill(0);
  for (let q = 0; q < 7; q++) {
    // After the fourth and the sixth, the winners may be asked again (the losers, 0xff, never).
    if (q === 4 || q === 6) for (let v = 0; v < 8; v++) if (used[v] < 0x80) used[v] = 0;
    // TITLE.EXE draws again until it finds one not asked; one drawn from those not asked is the same chance, and ends.
    const free = (but = -1): number => {
      const open = [0, 1, 2, 3, 4, 5, 6, 7].filter((v) => !used[v] && v !== but);
      return open[rand(open.length)];
    };
    let a = free();
    let b = free(a);
    if (b < a) [a, b] = [b, a];
    const won: number = yield [a, b];
    const lost = won === a ? b : a;
    r.asked.push({ a, b, won });
    r.virtue = won;
    used[won] = 1;
    r.karma[won] += 5;
    r.str += t.strGift[won];
    r.dex += t.dexGift[won];
    r.int += t.intGift[won];
    used[lost] = 0xff;
  }
  return r;
}

/** The gypsy's seven questions (rounds), each answered at once by `pick(a, b)`, the virtue chosen of a and b (a < b). */
export function gypsy(t: TitleTables, pick: (a: number, b: number) => number, rand: (n: number) => number): Reading {
  const asking = rounds(t, rand);
  let r = asking.next(0);
  while (!r.done) r = asking.next(pick(...r.value));
  return r.value;
}

/** The reading that ends in `virtue`: it wins every question it is in; the others fall as `rand` says. */
export function readingFor(t: TitleTables, virtue: number, rand: (n: number) => number): Reading {
  return gypsy(t, (a, b) => (a === virtue ? a : b === virtue ? b : rand(2) === 0 ? a : b), rand);
}

/**
 * Story's and Modern's starts from a reading (the spec's "The scale"): 0 and 2.5 a pick, the picks each virtue's
 * gypsy's fives ((karma - 50) / 5) - three picks, the class's virtue, 7.5.
 */
export const startsOf = (r: Reading): number[] => r.karma.map((k) => 2.5 * ((k - 50) / 5));

/** The new party (C_2E04): PARTY.NEW's, made the Avatar's as the reading and the answers say. */
export function newParty(partyNew: Uint8Array, t: TitleTables, name: string, address: number, r: Reading): Party {
  const p = readParty(partyNew);
  p.x = t.startX[r.virtue];
  p.y = t.startY[r.virtue];
  p.size = 1;
  p.karma = r.karma.slice();
  [p.members[0], p.members[r.virtue]] = [p.members[r.virtue], p.members[0]];
  const m = p.members[0];
  m.name = name;
  m.str = r.str;
  m.int = r.int;
  m.dex = r.dex;
  m.sex = String.fromCharCode(address);
  return p;
}

/**
 * The questions' rows, in the title's box (C_3030): the question at 16, each of its lines centred in the box; the
 * name's eleven letters at row 19, centred from column 14 (1985's 12 sat left of the menu under it).
 */
const QUESTION_ROW = 16;
const NAME_ROW_AT = (40 - NAME_MAX) >> 1;
/** The row the name is typed on (characterQuestions.ts askName). */
const NAME_ROW = 0x13;
/** The name's menu under it, in the box's last three rows (Ultima V's stands a row lower). */
const NAME_MENU_ROW = 0x14;

/** What the questions ask of the title around them: its box emptied inside, and the title drawn again whole. */
export interface TitleBox {
  clearBox(): void;
  redraw(): void;
  /** `name` in the box's bottom border (the copyright's place); an empty name, the border bare. */
  banner?(name: string): void;
}

/**
 * The questions, in the title's box: the name, how the Avatar is addressed (B goes back to the name), Thine Adventure
 * (B back to the address), in Classic its look (B back to Thine Adventure), else the Avatar's look where the mirror is
 * offered (B back to Thine Adventure), and the virtue; the game made anew from them. False if the player backed out of the name. A new character's looks begin afresh, as Ultima V's intro.ts has it.
 */
export async function newGame(g: U4Game, t: TitleTables, box: TitleBox): Promise<boolean> {
  const text = g.text;
  const question = (): void => {
    box.clearBox();
    ['By what name shalt thou be known', 'in this world and time?'].forEach((line, i) => {
      text.moveTo((40 - line.length) >> 1, QUESTION_ROW + i);
      g.print(line);
    });
  };
  let name = '';
  let address: number | null = null;
  g.appearance = { ...DEFAULT_APPEARANCE };
  g.companionLooks.clear();
  let step: 'name' | 'address' | 'adventure' | 'look' | 'appearance' = 'name';
  for (;;) {
    if (step === 'name') {
      question();
      name = await askName(g, NAME_MAX, NAME_ROW_AT, name, NAME_MENU_ROW);
      if (!name) return false;
      step = 'address';
    } else if (step === 'address') {
      address = await askAddress(g);
      step = address === null ? 'name' : 'adventure';
    } else if (step === 'adventure') {
      const preset = await askAdventure(g);
      step = preset === null ? 'address' : preset === 'classic' ? 'look' : 'appearance';
    } else if (step === 'look') {
      // Each look shown in full as the bar reaches it: the title drawn again in it, and the questions so far.
      const look = await askClassicLook(g, () => {
        box.redraw();
        question();
        text.moveTo(NAME_ROW_AT, NAME_ROW);
        g.print(name);
      });
      if (look === null) {
        step = 'adventure';
        continue;
      }
      takeLook(g.options, look);
      g.hooks.applyOptions?.(g.options);
      break;
    } else {
      if (mirrorOffered(g)) {
        const { chooseLook } = await import('../../game/appearanceMenu.ts');
        const { u4Mirror } = await import('./mirror.ts');
        const lady = address === LADY;
        const look = await chooseLook(
          g,
          g.appearance,
          u4Mirror(
            g,
            () => lady,
            // The box's bottom border bare: no name for the scene (the owner, 2026-11-27).
            () => box.banner?.(''),
          ),
        );
        if (!look) {
          step = 'adventure';
          continue;
        }
        g.appearance = look;
      }
      break;
    }
  }
  // The story (C_2883) on a screen of its own, the title gone (Enhanced's copper too, as Ultima V's gypsy's pages), and
  // its creatures with it: the menus' waits no longer turn them over the pictures.
  g.titleIdle = null;
  g.draw.chrome?.(false);
  g.text.clearArea(0, 0, 0x27, 0x18);
  g.draw.pen = 0;
  g.draw.fill(0, 0, 319, 199);
  // The new game's pictures read once for its screens, the story's and the reading's.
  // A look's own pictures (the C64's, the Apple's: lookPictures.ts) given a moment to come; else the PC's.
  await Promise.race([loadLookPictures(g.options.tiles), new Promise((r) => setTimeout(r, 2000))]);
  const story = new StoryScreen(g, storyArt(g.data.files, g.options.tiles));
  await tellStory(g, t, story);
  const { reading, pic } = await theReading(g, t, story);
  // The farewell over the table cleared, the virtue chosen alone in the abacus's place (the owner's, 2026-12-08).
  await farewell(t, story, chosenCard(pic, story.art, t.cardFiles, reading.virtue));
  g.s = newParty(g.data.files.get('PARTY.NEW'), t, name, address!, reading);
  // Both karmas from the reading: Classic's hers, as PARTY.SAV has it; Story's and Modern's record started by her picks.
  g.karma = newKarmaRecord(startsOf(reading));
  // The seven questions kept, for Ultima V's import to ask them again (the U4 -> U5 contract: saves.ts serializeU4).
  g.gypsy = reading.asked.map(({ a, b, won }) => ({ a, b, won }));
  g.monsters = readNpcs(new Uint8Array(256));
  g.outMonsters = readNpcs(new Uint8Array(256));
  [g.shipX, g.shipY] = [0, 0]; // no ship left yet (U4Game.shipX)
  g.words.clear(); // a new Avatar knows what every one does (u4Lexicon.ts's starting words)
  syncEighths(g); // the Eighths kept shared (none yet)
  return true;
}

/**
 * The gypsy's reading by the rules (the owner's decision 1(b)): in Classic her seven questions on the cards, as 1985
 * always asked them; in Story and Modern a choice first, at her table - Consult the gypsy (the cards), or Choose thy
 * virtue (the menu, the chosen virtue winning each of its questions, the others falling as the cards would, the
 * abacus threaded as they fell). B at the choice does nothing (no way back within the reading, 1985's); B at Thy
 * Virtue goes back to the choice. The reading, and the abacus as it ends.
 */
async function theReading(g: U4Game, t: TitleTables, s: StoryScreen): Promise<{ reading: Reading; pic: Indexed }> {
  if (g.options.rules === 'classic') return consultGypsy(g, t, s);
  const items = [
    { label: 'Consult the gypsy', note: 'Her cards decide thy path, as in 1985.' },
    { label: 'Choose thy virtue', note: 'Thy virtue wins all its cards; the rest fall by chance.' },
  ];
  for (;;) {
    const i = await inTone(g, COPPER, () => choose(g, 'The Reading', items, 0, true));
    if (i === 0) return consultGypsy(g, t, s);
    if (i !== 1) continue;
    const virtue = await chooseVirtue(g);
    if (virtue < 0) continue;
    const reading = readingFor(t, virtue, (n) => g.random(0, n - 1));
    return { reading, pic: threadBeads(s.art('ABACUS'), t, reading) };
  }
}

/**
 * The virtue, from a menu: each the game's own name for it (its shrine's), what the Avatar becomes, and where the
 * journey begins (AVATAR.EXE's classes and towns, in the virtues' order); -1 for B.
 */
async function chooseVirtue(g: U4Game): Promise<number> {
  const { placeNames, classNames } = g.data.exe;
  const items = Array.from({ length: 8 }, (_, v) => ({
    label: placeNames[24 + v],
    note: `A ${classNames[v].toLowerCase()}, setting out from ${placeNames[4 + v]}.`,
  }));
  return choose(g, 'Thy Virtue', items, 0, true);
}
