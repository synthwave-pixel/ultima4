/**
 * showcase.ts
 *
 * Ultima IV's showcase saves: games to import (Manage Saves, Import saved game) at the game's sights, each with a party
 * of the level, arms and quest a player would have there - for trying the game, screenshots and video, and testing,
 * the late game and the ending above all. Built from PARTY.NEW with the developer's own DOS files (gamedata/), as the
 * tests are, and written as exported games into showcase4/ at the top of the repository (its README lists them).
 *
 *   npm run saves              (all of them)
 *   npm run saves -- 17-bell   (only those named)
 *
 * Every one is the same Avatar, "Avatar", so each import offers to replace the last (kept among its earlier saves)
 * rather than filling the eight places for characters. Modern rules; the game's other settings its defaults.
 *
 * A save made in a town is taken up outside it (saves.ts restoreU4, as 1985's): the party stands on the town's square,
 * to Enter. One made below ground - a dungeon, the Abyss - is taken up where it was.
 */

import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { useLexicon } from '../../src/game/lexicon.ts';
import { useSaves } from '../../src/game/saveCodec.ts';
import { DEFAULTS, useSettingsSplit, type Options } from '../../src/game/settings.ts';
import { asciiJson, exportText } from '../../src/game/transfer.ts';
import type { Appearance } from '../../src/game/appearance.ts';
import { U4_DEFAULTS, U4_SPLIT } from '../../src/u4/game/savedSettings.ts';
import { readTitleExe } from '../../src/u4/data/titleExe.ts';
import { readNpcs } from '../../src/u4/data/maps.ts';
import { craftSlot } from '../../src/u4/game/slots.ts';
import { readParty } from '../../src/u4/state/party.ts';
import { ABYSS_MOUTH, USED } from '../../src/u4/game/abyss.ts';
import { classMay } from '../../src/u4/game/arms.ts';
import { CHEATS, DEV_CHEATS, addWord } from '../../src/u4/game/cheats.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { ABYSS, canRetreat, cell, enterDungeon, light, NORTH, EAST, SOUTH, WEST } from '../../src/u4/game/dungeon.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { atoneAll, elevate, syncEighths } from '../../src/u4/game/karma/engine.ts';
import { newKarmaRecord } from '../../src/u4/game/karma/record.ts';
import { levelFor, raiseTo, TOP_LEVEL } from '../../src/u4/game/lordBritish.ts';
import { BALLOON, manaCap, SHIP_W } from '../../src/u4/game/move.ts';
import { gypsy, newParty, readingFor, startsOf } from '../../src/u4/game/newGame.ts';
import { ultima4Saves } from '../../src/u4/game/saves.ts';
import { ITEM } from '../../src/u4/game/search.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { cameTo } from '../../src/u4/game/journal.ts';
import { FakePlatform } from '../../tests/helpers.ts';
import { u4Files } from '../../tests/u4/helpers.ts';

const OUT = fileURLToPath(new URL('../../../showcase4/', import.meta.url));
/** The saves for testing Ultima V's import (IMPORT_SET), beside the showcases. */
const IMPORT_OUT = `${OUT}u5-import/`;

const data = loadU4Data(u4Files());
useLexicon(u4Lexicon(data));
useSaves(ultima4Saves);
const title = readTitleExe(data.files.get('TITLE.EXE'));

/** The virtues, as the karma and the classes number them. */
const V = { honesty: 0, compassion: 1, valor: 2, justice: 3, sacrifice: 4, honor: 5, spirituality: 6, humility: 7 };
/** The places, as AVATAR.EXE numbers them (1-32). */
const P = {
  castle: 1,
  lycaeum: 2,
  britain: 6,
  magincia: 12,
  buccaneersDen: 14,
  deceit: 17,
  shrineOfCompassion: 26,
} as const;

/** The arms by stage: the first each member's class may ready (weapons, then armour), as AVATAR.EXE numbers them. */
type Stage = 'start' | 'early' | 'mid' | 'late' | 'end';
const ARMS: Record<Exclude<Stage, 'start'>, { weapons: number[]; armour: number[] }> = {
  // Swords and maces, leather and cloth.
  early: { weapons: [6, 4, 2, 1], armour: [2, 1] },
  // Crossbows, swords and maces; chain.
  mid: { weapons: [6, 8, 4, 2, 1], armour: [3, 2, 1] },
  // The magic arms and armour.
  late: { weapons: [12, 11, 13, 14, 6, 2, 1], armour: [6, 5, 4, 3, 2, 1] },
  // The mystic arms, readied by all.
  end: { weapons: [15], armour: [7] },
};

/** The party for a stage: companions joined (after the Avatar), the level, gold and food. */
interface PartyOf {
  stage: Stage;
  level: number;
  /** How many companions have joined (0-7), in PARTY.NEW's order. */
  companions: number;
  gold: number;
  /** Rations. */
  food: number;
}

/** How the Avatar is addressed, as the save keeps it: Sir (characterQuestions.ts; 0x0c is Lady). */
const SIR = 0x0b;

/** How the Avatar is addressed as Lady (characterQuestions.ts). */
const LADY = 0x0c;

/** How a game is begun: the class's virtue chosen (Choose thy virtue), or else the gypsy's answers drawn from `seed`. */
interface Start {
  virtue?: number;
  seed?: number;
  name?: string;
  address?: number;
  rules?: Options['rules'];
}

/** A game begun as the gypsy reads it (newGame.ts): the Avatar, "Avatar", of `virtue`'s class, at its town. */
function begin(virtue: number): U4Game {
  return beginAs({ virtue });
}

/** A game begun as `o` says (begin's defaults: "Avatar", Sir, Modern). */
function beginAs(o: Start): U4Game {
  const p = new FakePlatform();
  const g = new U4Game(data, p);
  g.options = { ...DEFAULTS, rules: o.rules ?? 'modern' };
  let r = o.seed ?? 1;
  const rand = (n: number): number => ((r = (r * 1103515245 + 12345) & 0x7fffffff) >> 8) % n;
  g.random = (lo, hi) => lo + rand(hi - lo + 1);
  // Consult the gypsy: each answer drawn as a player might give it.
  const reading = o.virtue === undefined ? gypsy(title, (a, b) => (rand(2) === 0 ? a : b), rand) : readingFor(title, o.virtue, rand);
  g.s = newParty(data.files.get('PARTY.NEW'), title, o.name ?? 'Avatar', o.address ?? SIR, reading);
  g.karma = newKarmaRecord(startsOf(reading));
  // The seven questions kept, as a new game keeps them (newGame.ts), so the export carries them for Ultima V's import.
  g.gypsy = reading.asked.map(({ a, b, won }) => ({ a, b, won }));
  g.monsters = readNpcs(new Uint8Array(256));
  g.outMonsters = readNpcs(new Uint8Array(256));
  g.words.clear();
  syncEighths(g);
  g.inPlay = true;
  return g;
}

/** A member raised level by level to `level`, as Lord British raises them (raiseTo), its experience the level's. */
function raise(g: U4Game, i: number, level: number): void {
  const m = g.s.members[i];
  for (let l = Math.max(2, levelFor(m.xp) + 1); l <= level; l++) raiseTo(m, l, () => g.random(0, 255));
  if (level > 1) m.xp = Math.max(m.xp, 100 << (level - 2));
  m.status = 'G';
  m.hp = m.maxHp;
  m.mp = manaCap(m.cls, m.int);
}

/** The party for its stage: the companions joined, levels, arms readied, gold and food. */
function party(g: U4Game, p: PartyOf): void {
  const s = g.s;
  const fresh = readParty(data.files.get('PARTY.NEW'));
  // PARTY.NEW's seven, the Avatar's own class's companion (swapped into the Avatar's place by newParty) left out.
  const others = fresh.members.filter((m) => m.cls !== s.members[0].cls).slice(0, 7);
  for (let i = 0; i < p.companions; i++) s.members[1 + i] = { ...others[i] };
  for (let i = 1 + p.companions; i < 8; i++) s.members[i] = { ...fresh.members[0], name: '' };
  s.size = 1 + p.companions;
  for (let i = 0; i < s.size; i++) raise(g, i, p.level);
  if (p.stage !== 'start') {
    const arms = ARMS[p.stage];
    for (let i = 0; i < s.size; i++) {
      s.members[i].weapon = arms.weapons.find((w) => classMay(g, 'weapon', i, w)) ?? s.members[i].weapon;
      s.members[i].armour = arms.armour.find((a) => classMay(g, 'armour', i, a)) ?? s.members[i].armour;
    }
  }
  s.gold = p.gold;
  s.food = p.food * 100;
}

const cheat = (label: string) => {
  const c = [...CHEATS, ...DEV_CHEATS].find((x) => x.label === label);
  if (!c) throw new Error(`no cheat ${label}`);
  return c;
};
/** A cheat's effect, uncharged (applyCheat's Modern Honesty is for a player's own use of it). */
async function apply(g: U4Game, label: string): Promise<void> {
  await cheat(label).apply(g);
}

/** The runes of `virtues`, found. */
const runes = (g: U4Game, virtues: number[]): void => virtues.forEach((v) => (g.s.runes |= 1 << v));
/** Every mantra heard (the shrines' words), the lists offering them at the shrines. */
const mantras = (g: U4Game): void => data.exe.shrine.mantras.forEach((m) => void addWord(g, m));

/** Virtue `v` taken to an Eighth of Avatarhood, as its shrine elevates it (karma/engine.ts). */
function eighth(g: U4Game, v: number): void {
  cameTo(g, v); // the shrine come to, as the journal marks it on arrival
  atoneAll(g, v);
  runes(g, [v]);
  elevate(g, v);
}

/** Virtue `v` atoned whole in the new model (the debt gone, the meter what it reads then). */
const atone = (g: U4Game, v: number): void => atoneAll(g, v);

/** The water where the inlet to the Abyss's isle ends, beside the landing (journalHints.ts DUNGEON_WAYS 'abyss'). */
const INLET: [number, number] = [0xe6, 0xe0];

/** The channel's end below the Shrine of Humility's valley, where a ship comes in; the grass of the landing beside it. */
const CHANNEL: [number, number] = [0xe7, 0xcf];

/** Their ship moored at (x, y) on the water, the party ashore (as Board finds it there). */
function moored(g: U4Game, [x, y]: [number, number]): void {
  const n = g.monsters;
  const i = craftSlot(n, 0x10, [x, y]);
  [n.baseTile[i], n.tile[i], n.x[i], n.y[i], n.movement[i], n.talk[i]] = [SHIP_W, SHIP_W, x, y, 0, 0];
  [g.shipX, g.shipY] = [x, y];
  g.s.hull = 50;
}

/** The party on foot on Britannia's square (x, y). */
function at(g: U4Game, x: number, y: number): void {
  const s = g.s;
  [s.location, s.x, s.y, s.z, s.flying] = [0, x, y, 0, 0];
}
/** The party on place `loc`'s square in Britannia, to Enter (a town's save is taken up there in any case). */
const before = (g: U4Game, loc: number): void => at(g, ...data.exe.places[loc - 1]);

/** Into dungeon `loc` (17-24) at its first level, as Enter takes the party in (dungeon.ts enterDungeon). */
function below(g: U4Game, loc: number): void {
  const s = g.s;
  const [x, y] = loc === ABYSS ? ABYSS_MOUTH : data.exe.places[loc - 1];
  [s.location, s.x, s.y, s.outX, s.outY, s.z, s.flying] = [loc, x, y, x, y, 0, 0];
  if (!enterDungeon(g, () => {})) throw new Error('not on foot');
  // A torch lit (two torches' turns), so the view shows from the first move.
  light(g);
  light(g);
}

/** The squares beside (x, y) on level z, and the way from each to face it. */
function besideOf(g: U4Game, z: number, x: number, y: number): [number, number, number][] {
  return [
    [x, (y + 1) & 7, NORTH],
    [x, (y - 1) & 7, SOUTH],
    [(x + 1) & 7, y, WEST],
    [(x - 1) & 7, y, EAST],
  ].filter(([cx, cy]) => canRetreat(cell(g, z, cx, cy)) && (cell(g, z, cx, cy) & 0xf0) !== 0xb0) as [number, number, number][];
}

/** Level z's altar (0xB_): the first found, or null. */
function altarOn(g: U4Game, z: number): [number, number] | null {
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if ((cell(g, z, x, y) & 0xf0) === 0xb0) return [x, y];
  return null;
}

/** The party beside the dungeon's altar - the deepest level's that has one - facing it. */
function besideAltar(g: U4Game): void {
  const s = g.s;
  for (let z = 7; z >= 0; z--) {
    const a = altarOn(g, z);
    if (!a) continue;
    const side = besideOf(g, z, a[0], a[1]);
    if (side.length === 0) continue;
    const [x, y, facing] = side[0];
    [s.z, s.x, s.y, s.facing] = [z, x, y, facing];
    return;
  }
  throw new Error(`no altar in ${g.placeName()}`);
}

/** Everything the Abyss and the Codex ask: the eight Eighths, stones, runes, the three, the key, the Word. */
function questDone(g: U4Game): void {
  for (let v = 0; v < 8; v++) eighth(g, v);
  const s = g.s;
  s.runes = s.stones = 0xff;
  for (const it of ['skull', 'candle', 'book', 'bell', 'keyC', 'keyL', 'keyT', 'horn', 'wheel'] as const) s.items |= 1 << ITEM[it];
  addWord(g, data.exe.codex.passage);
  mantras(g);
}

interface Showcase {
  file: string;
  where: string;
  who: string;
  make(): Promise<U4Game>;
}

const SHOWCASES: Showcase[] = [
  {
    file: '01-new-game',
    where: 'Moonglow: a new game, as the gypsy sends a mage of Honesty to it',
    who: 'the Avatar alone, as the game starts',
    async make() {
      return begin(V.honesty);
    },
  },
  {
    file: '02-britain',
    where: "Britain's gate, Lord British's castle across the water",
    who: 'level 2, three companions, leather, 400 gold',
    async make() {
      const g = begin(V.compassion);
      party(g, { stage: 'early', level: 2, companions: 2, gold: 400, food: 300 });
      before(g, P.britain);
      return g;
    },
  },
  {
    file: '03-moongate',
    where: 'Beside the moongate by Moonglow as it opens under the twin moons',
    who: 'level 3, a party of three',
    async make() {
      const g = begin(V.honesty);
      party(g, { stage: 'early', level: 3, companions: 2, gold: 300, food: 300 });
      [g.s.trammel, g.s.felucca] = [0, 0];
      const [gx, gy] = data.exe.moongates[0];
      at(g, gx, gy + 2);
      return g;
    },
  },
  {
    file: '04-lycaeum',
    where: 'The Lycaeum, the hall of the mages, its telescope and library inside',
    who: 'level 3, reagents and spells mixed',
    async make() {
      const g = begin(V.honesty);
      party(g, { stage: 'early', level: 3, companions: 2, gold: 600, food: 300 });
      await apply(g, 'Reagents');
      await apply(g, 'Mix 10 of every spell');
      before(g, P.lycaeum);
      return g;
    },
  },
  {
    file: '05-shrine',
    where: 'The Shrine of Compassion, its rune and mantra known: Enter and meditate',
    who: 'level 3, Compassion almost elevated',
    async make() {
      const g = begin(V.compassion);
      party(g, { stage: 'early', level: 3, companions: 2, gold: 300, food: 300 });
      runes(g, [V.compassion]);
      mantras(g);
      atone(g, V.compassion);
      before(g, P.shrineOfCompassion);
      return g;
    },
  },
  {
    file: '06-buccaneers-den',
    where: "Buccaneer's Den, the pirates' island town",
    who: 'level 4, chain, 1500 gold for its shops',
    async make() {
      const g = begin(V.valor);
      party(g, { stage: 'mid', level: 4, companions: 3, gold: 1500, food: 400 });
      before(g, P.buccaneersDen);
      return g;
    },
  },
  {
    file: '07-frigate',
    where: "Aboard a frigate off Buccaneer's Den, a pirate ship near",
    who: 'level 4, a party of four',
    async make() {
      const g = begin(V.valor);
      party(g, { stage: 'mid', level: 4, companions: 3, gold: 800, food: 400 });
      const s = g.s;
      at(g, 136, 162);
      [s.transport, s.hull] = [SHIP_W, 50];
      const n = g.monsters;
      [n.tile[0], n.baseTile[0], n.x[0], n.y[0], n.prevX[0], n.prevY[0]] = [0x80, 0x80, 133, 164, 133, 164];
      return g;
    },
  },
  {
    file: '08-balloon',
    where: "Aloft in the balloon over Lord British's castle: Drift with the wind, land on grass",
    who: 'level 5, a party of five',
    async make() {
      const g = begin(V.justice);
      party(g, { stage: 'mid', level: 5, companions: 4, gold: 800, food: 500 });
      at(g, 86, 110);
      [g.s.transport, g.s.flying] = [BALLOON, 1];
      g.tipsShown.add('balloon');
      return g;
    },
  },
  {
    file: '09-magincia',
    where: 'Magincia, the city fallen to pride, its ruins and their ghosts',
    who: 'level 5, a party of five',
    async make() {
      const g = begin(V.humility);
      party(g, { stage: 'mid', level: 5, companions: 4, gold: 800, food: 500 });
      before(g, P.magincia);
      return g;
    },
  },
  {
    file: '10-deceit',
    where: 'Deceit, the first level, torches in the pack',
    who: 'level 5, a party of five, chain and crossbows',
    async make() {
      const g = begin(V.honesty);
      party(g, { stage: 'mid', level: 5, companions: 4, gold: 800, food: 500 });
      await apply(g, 'Gems, keys, torches');
      below(g, P.deceit);
      return g;
    },
  },
  {
    file: '11-dungeon-altar',
    where: 'Deceit, beside the altar that keeps its stone: Search it',
    who: 'level 6, a party of six, the magic arms',
    async make() {
      const g = begin(V.honesty);
      party(g, { stage: 'late', level: 6, companions: 5, gold: 1500, food: 600 });
      await apply(g, 'Gems, keys, torches');
      below(g, P.deceit);
      besideAltar(g);
      return g;
    },
  },
  {
    file: '12-castle-level-8',
    where: "Outside Lord British's castle: the companions joined, as the least of the quest lets them, and nothing more",
    who: "all eight at level 8, the magic arms; each companion's virtue high enough to join, nothing more",
    async make() {
      const g = begin(V.compassion);
      party(g, { stage: 'late', level: TOP_LEVEL, companions: 7, gold: 1000, food: 800 });
      // Each companion joins once the Avatar's virtue of their class is 40 or more (talk.ts join): the reading's
      // starts are 45 at least, so no quest more than the levels is needed.
      before(g, P.castle);
      return g;
    },
  },
  {
    file: '13-avatarhood',
    where: "Outside Lord British's castle, a partial Avatar in all eight virtues: an audience with him",
    who: 'all eight at level 8, every rune and Eighth',
    async make() {
      const g = begin(V.honesty);
      party(g, { stage: 'late', level: TOP_LEVEL, companions: 7, gold: 2000, food: 800 });
      for (let v = 0; v < 8; v++) eighth(g, v);
      mantras(g);
      before(g, P.castle);
      return g;
    },
  },
  {
    file: '14-abyss-mouth',
    where:
      'On the hills by the mouth of the Great Stygian Abyss, the ship moored in the inlet: cross the lava, Use the bell, book and candle, then Enter',
    who: 'all eight at level 8, mystic arms, the quest done: the stones, the key, the Word of Passage',
    async make() {
      const g = await endgame();
      // On foot, two lava squares from the mouth: no ship sails the lava ringed by mountains (the owner's, 2026-12-14).
      at(g, ABYSS_MOUTH[0] + 2, ABYSS_MOUTH[1] - 1);
      // Their ship moored where the inlet ends, at the landing the walk in starts from.
      moored(g, INLET);
      return g;
    },
  },
  {
    file: '15-abyss',
    where: "The Abyss's first level, the bell, book and candle used: all eight levels and their altars below",
    who: 'all eight at level 8, mystic arms, the quest done',
    async make() {
      const g = await endgame();
      for (const t of ['bell', 'book', 'candle'] as const) g.s.items |= 1 << USED[t];
      below(g, ABYSS);
      return g;
    },
  },
  {
    file: '16-codex',
    where: "The Abyss's eighth level, on its altar: Use the stones, answer it, and the Codex's chamber and the ending are next",
    who: 'all eight at level 8, mystic arms, the quest done',
    async make() {
      const g = await endgame();
      for (const t of ['bell', 'book', 'candle'] as const) g.s.items |= 1 << USED[t];
      below(g, ABYSS);
      // Its altar is reached only through the rooms about it: the party stands on it, the rooms' fights passed.
      const s = g.s;
      const a = altarOn(g, 7);
      if (!a) throw new Error('the Abyss has no altar on its eighth level');
      // Facing west, back towards the rooms it came through.
      [s.z, s.x, s.y, s.facing] = [7, a[0], a[1], WEST];
      return g;
    },
  },
  {
    file: '17-bell',
    where:
      "Aboard ship on the Bell's square, in the sea: Search for it, then sail to the Abyss's isle, walk to its mouth and Use the three",
    who: 'all eight at level 8, mystic arms, the quest done but for the Bell',
    async make() {
      const g = await endgame();
      const s = g.s;
      s.items &= ~(1 << ITEM.bell);
      const bell = data.exe.items.search.finds.find((f) => f.what === 'bell');
      if (!bell) throw new Error('no square for the Bell');
      at(g, bell.x, bell.y);
      [s.transport, s.hull] = [SHIP_W, 50];
      return g;
    },
  },
  {
    file: '18-spirituality',
    where:
      "Beside the moongate that opens when both moons are full, a little before they are: wait for it (Hole up's wait for the gate), step in, and the Shrine of Spirituality",
    who: 'level 5, a party of five, the rune of Spirituality and its mantra, the virtue ready to be elevated',
    async make() {
      const g = begin(V.spirituality);
      party(g, { stage: 'mid', level: 5, companions: 4, gold: 800, food: 500 });
      runes(g, [V.spirituality]);
      mantras(g);
      atone(g, V.spirituality);
      // Trammel's full phase names this gate; both moons full as it opens. Taken up at Trammel's and Felucca's third
      // phases, the moons come round to it within a few turns (moons.ts: the counters from the saved phases).
      const [gx, gy] = data.exe.moongates[4];
      at(g, gx, gy + 1);
      [g.s.trammel, g.s.felucca] = [3, 3];
      return g;
    },
  },
  {
    file: '19-humility',
    where:
      'Ashore above the valley of the Shrine of Humility, their ship moored in the channel: Use the Horn and walk south to the shrine, or walk without it and meet the daemons',
    who: 'level 6, a party of six, the magic arms, the Silver Horn, the rune of Humility and its mantra, the virtue ready',
    async make() {
      const g = begin(V.humility);
      party(g, { stage: 'late', level: 6, companions: 5, gold: 1500, food: 800 });
      runes(g, [V.humility]);
      mantras(g);
      atone(g, V.humility);
      g.s.items |= 1 << ITEM.horn;
      // At the valley's head, its last grass: every step south from here to the shrine is in the daemons' reach.
      at(g, 0xe7, 0xd3);
      moored(g, CHANNEL);
      return g;
    },
  },
  {
    file: '20-skull',
    where: "Aboard ship on the Skull of Mondain's square, in the sea, both moons new: Search for it",
    who: 'level 7, a party of seven, the magic arms',
    async make() {
      const g = begin(V.justice);
      party(g, { stage: 'late', level: 7, companions: 6, gold: 2000, food: 1000 });
      const skull = data.exe.items.search.finds.find((f) => f.what === 'skull');
      if (!skull) throw new Error('no square for the Skull');
      at(g, skull.x, skull.y);
      const s = g.s;
      [s.transport, s.hull] = [SHIP_W, 50];
      // Found only while both moons are new: some twenty turns of it from here.
      [s.trammel, s.felucca] = [0, 0];
      return g;
    },
  },
];

/** The Abyss's party: the eight at level 8, mystic arms, every spell, the quest done. */
async function endgame(): Promise<U4Game> {
  const g = begin(V.honesty);
  party(g, { stage: 'end', level: TOP_LEVEL, companions: 7, gold: 3000, food: 2000 });
  questDone(g);
  for (const c of ['Mystic arms', 'Reagents', 'Nightshade, mandrake', 'Mix 10 of every spell', 'Gems, keys, torches']) await apply(g, c);
  return g;
}

/**
 * Saves for testing Ultima V's import of an Avatar (docs/u4-to-u5-transfer.md): each its own character, together
 * covering what the import reads - names short, long and spaced, Sir and Lady, the three rule sets, both kinds of
 * reading, looks and companions' looks, some mantras and shrines (Spirituality's among them), all eight elevated,
 * and the older saves' missing fields. Written as a real export is, the game's own settings alone (U4_SPLIT).
 */
interface ImportCase {
  file: string;
  what: string;
  make(): Promise<string>;
}

/** Game `g` exported as the game exports it, then `edit` applied to the JSON (an older save's fields taken out). */
function exported(g: U4Game, edit: (d: Record<string, unknown>) => void = () => {}): string {
  useSettingsSplit(U4_SPLIT);
  try {
    const d = JSON.parse(exportText(g)!) as Record<string, unknown>;
    edit(d);
    return asciiJson(d);
  } finally {
    useSettingsSplit(null);
  }
}

/** The game's settings as a player might have left them, under `rules`. */
const setOptions = (g: U4Game, rules: Options['rules'], o: Partial<Options & { ranged: 'u4' | 'u5' }>): void => {
  g.options = { ...U4_DEFAULTS, ...o, rules };
};
const look = (figure: number, skin: number, hair: number, main: number, trim: number): Appearance => ({ figure, skin, hair, main, trim });
/** Mantra `v` heard, and the shrines `come` to. */
const heardMantras = (g: U4Game, vs: number[]): void => vs.forEach((v) => void addWord(g, data.exe.shrine.mantras[v]));
const cameToAll = (g: U4Game, vs: number[]): void => vs.forEach((v) => cameTo(g, v));

const IMPORT_SET: ImportCase[] = [
  {
    file: 'u5-01-gwenllian',
    what: "Lady, Classic; a 9-letter name; the gypsy consulted; her own look, no companions; the Retro interface, PC EGA, the DOS font, Ultima IV's ranged fights",
    async make() {
      const g = beginAs({ seed: 7, name: 'Gwenllian', address: LADY, rules: 'classic' });
      setOptions(g, 'classic', { tileSet: 'original', tiles: 'pc-ega', font: 'dos', ranged: 'u4' });
      g.appearance = look(1, 6, 4, 9, 13);
      return exported(g);
    },
  },
  {
    file: 'u5-02-jo',
    what: "Sir, Story; a 2-letter name; the gypsy consulted; three companions' looks (Iolo in his trade's figure); 3 mantras; 2 shrines; Apple Color, the legible font",
    async make() {
      const g = beginAs({ seed: 23, name: 'Jo', rules: 'story' });
      party(g, { stage: 'early', level: 3, companions: 2, gold: 300, food: 200 });
      setOptions(g, 'story', { tiles: 'apple2', font: 'legible', ranged: 'u5' });
      g.appearance = look(7, 1, 2, 3, 0);
      g.companionLooks = new Map([
        ['Iolo', look(-1, 2, 5, 4, 14)],
        ['Dupre', look(10, 5, 7, 1, 15)],
        ['Shamino', look(8, 3, 1, 6, 0)],
      ]);
      heardMantras(g, [V.honesty, V.valor, V.humility]);
      cameToAll(g, [V.honesty, V.valor]);
      return exported(g);
    },
  },
  {
    file: 'u5-03-ravenna',
    what: "Lady, Modern; Spirituality chosen; 2 mantras; the shrines of Compassion and Spirituality come to (Ultima V marks only Compassion's); Sharp Shukumei tiles, the dyslexic font",
    async make() {
      const g = beginAs({ virtue: V.spirituality, seed: 41, name: 'Ravenna', address: LADY });
      party(g, { stage: 'mid', level: 5, companions: 2, gold: 800, food: 400 });
      setOptions(g, 'modern', { tiles: 'x68k', font: 'dyslexic' });
      g.appearance = look(8, 4, 3, 11, 14);
      heardMantras(g, [V.compassion, V.spirituality]);
      cameToAll(g, [V.compassion, V.spirituality]);
      return exported(g);
    },
  },
  {
    file: 'u5-04-bartholomew',
    what: "Sir, Modern; an 11-letter name (the longest a player can type); the gypsy consulted; the quest done, all eight elevated (every karma byte 0); all eight companions' looks; all mantras and shrines; C64 tiles",
    async make() {
      const g = beginAs({ seed: 59, name: 'Bartholomew' });
      party(g, { stage: 'end', level: TOP_LEVEL, companions: 7, gold: 3000, food: 2000 });
      questDone(g);
      cameToAll(g, [0, 1, 2, 3, 4, 5, 6, 7]);
      setOptions(g, 'modern', { tiles: 'c64' });
      g.appearance = look(9, 7, 8, 15, 12);
      g.companionLooks = new Map([
        ['Mariah', look(1, 0, 1, 10, 13)],
        ['Iolo', look(2, 1, 2, 5, 0)],
        ['Geoffrey', look(10, 2, 3, 0, 15)],
        ['Jaana', look(5, 3, 4, 4, 14)],
        ['Julia', look(6, 4, 5, 7, 1)],
        ['Dupre', look(0, 5, 6, 12, 13)],
        ['Shamino', look(-1, 6, 7, 3, 2)],
        ['Katrina', look(4, 7, 0, 8, 0)],
      ]);
      return exported(g);
    },
  },
  {
    file: 'u5-05-thessaly',
    what: 'Lady, Story; an 8-letter name (nothing cut); a game begun before v1.0.17: no gypsy key, karma.starts alone',
    async make() {
      const g = beginAs({ seed: 71, name: 'Thessaly', address: LADY, rules: 'story' });
      setOptions(g, 'story', {});
      return exported(g, (d) => delete d.gypsy);
    },
  },
  {
    file: 'u5-06-oswin',
    what: 'Sir, Classic; Sacrifice chosen; the oldest kind of save: neither gypsy nor karma.starts, only the class',
    async make() {
      const g = beginAs({ virtue: V.sacrifice, seed: 83, name: 'Oswin', rules: 'classic' });
      setOptions(g, 'classic', {});
      return exported(g, (d) => {
        delete d.gypsy;
        delete (d.karma as Record<string, unknown>).starts;
      });
    },
  },
  {
    file: 'u5-07-ann-marie',
    what: "Lady, Modern; a name with a space, 9 characters; Justice chosen; Katrina's look from before the look format's mark (no v: her trade's figure), Julia's with it",
    async make() {
      const g = beginAs({ virtue: V.justice, seed: 89, name: 'Ann Marie', address: LADY });
      party(g, { stage: 'early', level: 2, companions: 1, gold: 150, food: 100 });
      setOptions(g, 'modern', { font: 'legible' });
      g.companionLooks = new Map([
        ['Julia', look(2, 1, 1, 2, 3)],
        ['Katrina', look(3, 5, 6, 9, 14)],
      ]);
      return exported(g, (d) => delete (d.companions as Record<string, Record<string, unknown>>).Katrina.v);
    },
  },
  {
    file: 'u5-08-corwin',
    what: 'Sir, Modern; the gypsy consulted; a save with no settings (as before 2026-12-07)',
    async make() {
      const g = beginAs({ seed: 97, name: 'Corwin' });
      setOptions(g, 'modern', {});
      return exported(g, (d) => delete d.settings);
    },
  },
];

/** The import set's README: what each is. */
function importReadme(): string {
  const rows = IMPORT_SET.map((c) => `| [${c.file}](${c.file}.json) | ${c.what} |`).join('\n');
  return `# Saves for testing Ultima V's import

Each is its own character, made by \`npm run saves\` (web/tools/saves/showcase.ts) to cover what Ultima V's import
of an Avatar reads. What the import should make of each: docs/u4-showcase-import-tests.md.

| File | What it covers |
| --- | --- |
${rows}
`;
}

export { IMPORT_SET, SHOWCASES };

/** All of them, written afresh; or, named (`npm run saves -- 17-bell`), only those, the rest left as they are. */
async function main(only: readonly string[]): Promise<void> {
  mkdirSync(OUT, { recursive: true });
  if (!only.length) for (const f of readdirSync(OUT)) if (f.endsWith('.json')) rmSync(`${OUT}${f}`);
  const unknown = only.filter((f) => !SHOWCASES.some((sc) => sc.file === f));
  if (unknown.length) throw new Error(`no showcase ${unknown.join(', ')}`);
  for (const sc of SHOWCASES.filter((c) => !only.length || only.includes(c.file))) {
    const g = await sc.make();
    const text = exportText(g);
    if (!text) throw new Error(`${sc.file}: nothing to export`);
    writeFileSync(`${OUT}${sc.file}.json`, `${text}\n`);
    console.log(`${sc.file}.json`);
  }
  if (only.length) return;
  rmSync(IMPORT_OUT, { recursive: true, force: true });
  mkdirSync(IMPORT_OUT, { recursive: true });
  for (const c of IMPORT_SET) {
    writeFileSync(`${IMPORT_OUT}${c.file}.json`, `${await c.make()}\n`);
    console.log(`u5-import/${c.file}.json`);
  }
  writeFileSync(`${IMPORT_OUT}README.md`, importReadme());
}

if (import.meta.url === `file://${process.argv[1]}`) await main(process.argv.slice(2));
