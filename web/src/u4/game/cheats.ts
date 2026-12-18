/**
 * cheats.ts
 *
 * Ultima IV's Cheats page (the port's; 1985 had none), on its Pause menu after Settings (pause.ts), with Ultima V's
 * two tiers and their UX whole (game/cheats.ts, game/menu.ts cheatsMenu; `docs/u4-walkthrough-audit.md` section 11):
 * the players' tier, always offered, small help with the grind, an escape to Lord British and a ship summoned (the
 * owner's, after 12d: a ship is otherwise had only from a pirate); the development tier, in red, offered only while the
 * development cheats are on (devMode.ts: the dev server, ?dev, the desktop's --dev, or the Konami code entered at this
 * list, konami.ts) - shortcuts that skip the climb or the story and may break a game.
 *
 * Ultima IV's play loop takes up where the party is from its state each round (play.ts run, dungeonPlay.ts
 * playDungeon), so a cheat that moves the party sets the place - the town loaded, the dungeon taken up, Britannia's
 * creatures kept or given back - and returns; nothing is thrown, as Ultima V's Relocate is.
 *
 * Add word (plan 9d, `docs/u4-endgame-audit.md` section 3): a word from a guide, or remembered from another game, made
 * known as if heard, so the lists offer it where it may be said; only a word Ultima IV answers to is kept
 * (u4Lexicon.ts). The Word of Passage, kept whole, marks its three syllables heard - the journal shows them and the
 * Codex's lists offer them (codex.ts) - and "infinity" is offered whole at the top of the Codex's last list.
 *
 * Modern charges the players' tier (the karma spec's "Modes"): each cheat applied is a wrong, Honesty 1 into its debt,
 * atoned at its shrine - quietly, no line said and nothing tinted. Story charges nothing, nor does the development
 * tier in any mode, nor Modern while the development cheats are on. Its Karma... shows the working of Story's and Modern's karma (karma/model.ts) beside Classic's.
 */

import { devMode, enableDevMode } from '../../devMode.ts';
import { Konami } from '../../game/konami.ts';
import { choose, letterPicker, showText, wrap } from '../../game/menu.ts';
import { key } from '../../game/words.ts';
import { Colour } from '../../ui/colours.ts';
import { worldTile } from '../data/maps.ts';
import { readParty } from '../state/party.ts';
import { ABYSS_MOUTH } from './abyss.ts';
import { slayFoes, standAgain } from './combat.ts';
import { inChamber } from './codex.ts';
import { ABYSS, enterDungeon, FIRST_DUNGEON } from './dungeon.ts';
import type { U4Game } from './game.ts';
import { levelUp, TOP_LEVEL } from './lordBritish.ts';
import { isShip, manaCap, ON_FOOT, SHIP_W, walkable } from './move.ts';
import { ITEM } from './search.ts';
import { copyNpcs, leave, load } from './town.ts';
import { craftSlot } from './slots.ts';
import { addStock, stockCap } from './stock.ts';
import { classMay, readyArm } from './arms.ts';
import { atoneAll, elevate, isEighth, meterOf, wrong } from './karma/engine.ts';
import { virtueWorking } from './karma/report.ts';
import { buildSources } from './karma/sources.ts';

/** What a cheat did that may have done nothing (Add word with no word): its line, and whether it took effect. */
export interface Applied {
  said: string;
  done: boolean;
}

export interface Cheat {
  label: string;
  /** Whether it makes sense here and now (Exit dungeon only below ground, Slay every foe only in a fight). */
  available(g: U4Game): boolean;
  /** Do it; a line saying what happened (with whether it did anything, where it may not have). */
  apply(g: U4Game): Promise<string | Applied> | string | Applied;
}

/** Add word's answer for the word `typed`: learnt where Ultima IV answers to it (Ultima V's words). */
export const addWord = (g: U4Game, typed: string): string => wordAdded(g, typed).said;

/** Add word's answer (addWord), and whether it took effect: a word learnt, or the Word's syllables marked heard. */
function wordAdded(g: U4Game, typed: string): Applied {
  const word = typed.trim().toLowerCase();
  if (!word) return { said: 'No word added.', done: false };
  const before = new Set(g.words.all());
  g.words.learn(g, word);
  const added = g.words.all().filter((w) => !before.has(w));
  const passage = g.data.exe.codex.passage;
  // The Word whole: its syllables heard, by principle (journal.ts), as the three lords would have given them.
  const thePassage = key(word) === key(passage) && g.words.knows(passage);
  const heard = g.journal.syllables.length;
  if (thePassage) for (const i of [0, 1, 2]) if (!g.journal.syllables.includes(i)) g.journal.syllables.push(i);
  const done = added.length > 0 || g.journal.syllables.length > heard;
  const syllables = thePassage ? ' Its three syllables are in the journal.' : '';
  if (added.length)
    return {
      said: `Known now: ${added.join(', ')}. ${added.length === 1 ? 'It is offered where it' : 'They are offered where they'} may be said.${syllables}`,
      done,
    };
  return { said: g.words.knows(word) ? `${word} is known already.${syllables}` : `Nobody in Britannia answers to ${word}.`, done };
}

const cap = (v: number, n: number, max: number): number => Math.min(max, v + n);
/** A consumable's stock with `n` more, by stock.ts (999, Classic's 99; never lowered). */
const more = (g: U4Game, v: number, n: number): number => addStock(v, n, stockCap(g.options.rules, 'consumable'));
const members = (g: U4Game): number[] => Array.from({ length: g.s.size }, (_, i) => i);
/**
 * Neither in a fight nor in the Codex's chamber (codex.ts), whose questions go on whatever a cheat did and whose door
 * puts the party out at the Abyss's mouth, its own size again: no cheat that moves the party, or changes its size.
 */
const notInFight = (g: U4Game): boolean => !g.battle && !inChamber(g);

/** Food is kept in hundredths of a ration, 9999 rations at most (provisions.ts). */
const RATION = 100;
const MOST_FOOD = 999900;
/** The mystic weapon, the magic axe and the mystic armour (AVATAR.EXE's lists' places). */
const [MYSTIC_WEAPON, MAGIC_AXE, MYSTIC_ARMOUR] = [15, 11, 7];
/** The reagents a shop sells (the first six); nightshade and mandrake, found by the new moons, are the last two. */
const BOUGHT_REAGENTS = 6;

/**
 * The horse, ship or balloon the party rides left behind, as X-it leaves it (move.ts C_4164: the first free place of
 * the things' 24 in Britannia's table, else one of 16-31 at random, never over another craft: slots.ts) - at the party's square in Britannia, or at the
 * place's door from inside one - and the party on foot.
 */
export function leaveCraft(g: U4Game): void {
  const s = g.s;
  if (s.transport === ON_FOOT) return;
  const outside = g.outdoors;
  const n = outside ? g.monsters : g.outMonsters;
  let i = 31;
  while (i >= 8 && n.baseTile[i] !== 0) i--;
  if (i === 7) i = craftSlot(n, (g.random(0, 255) & 15) | 0x10, outside ? [s.x, s.y] : [s.outX, s.outY]);
  n.tile[i] = n.baseTile[i] = s.transport;
  [n.x[i], n.y[i]] = outside ? [s.x, s.y] : [s.outX, s.outY];
  [n.prevX[i], n.prevY[i]] = [n.x[i], n.y[i]];
  n.movement[i] = n.talk[i] = 0;
  s.transport = ON_FOOT;
  s.flying = 0;
  g.gallop = false; // as X-it ends it (CMD_X_it: D_95C6 = 0)
}

/**
 * Lord British's castle's second floor, by him, where his raising of a fallen party wakes it (death.ts C_0EB1) - the
 * party alive and as it was: Britannia's creatures kept (from Britannia; a town's or a dungeon's already are), out of
 * any dungeon, its way out the castle's door.
 */
export function toCastle(g: U4Game): void {
  const s = g.s;
  leaveCraft(g);
  if (g.outdoors) {
    g.restoreWorld(); // the place's map in the window's place (play.ts enter)
    g.outMonsters = copyNpcs(g.monsters);
  }
  g.dungeon = null;
  s.location = 1;
  [s.x, s.y, s.z, s.outX, s.outY, s.flying] = [0x13, 0x08, 0, 0x56, 0x6c, 0];
  load(g, 'LCB_2', 2);
}

/** The players' tier: always offered. */
export const CHEATS: Cheat[] = [
  {
    label: 'Full restore',
    available: () => true,
    apply(g) {
      // Every member Good, whole and their magic full, the dead raised: a member asleep in a fight is awake (its
      // status is the fight's too); one fallen in a fight stands on its field again beside the living (a room's after
      // its foes are beaten too, which lasts till the party walks out) - not one who has left it.
      for (const m of members(g)) {
        const p = g.s.members[m];
        if (p.status === 'D' && g.battle) standAgain(g, m);
        p.status = 'G';
        p.hp = p.maxHp;
        p.mp = manaCap(p.cls, p.int);
      }
      // The ship sailed mended too (Ultima V's #58): 50 its hull whole (move.ts boarding, the "A ship" cheat).
      if (isShip(g.s.transport)) g.s.hull = 50;
      return 'Everyone is whole again.';
    },
  },
  {
    // An escape home (the port's): where Lord British raises a fallen party, alive.
    label: 'Return to castle',
    available: notInFight,
    apply(g) {
      toCastle(g);
      return "Lord British's castle, by his throne.";
    },
  },
  {
    // The owner's, after 12d: a ship is had otherwise only from a pirate beaten, and a whirlpool leaves the party's on
    // Lock Lake, which no sea reaches. Offered where the party has none to sail the sea with.
    label: 'Summon a ship',
    available: (g) => notInFight(g) && !hasShip(g) && shipBerth(g) !== null,
    apply(g) {
      const [x, y] = shipBerth(g)!;
      const n = britannia(g);
      let i = 31;
      while (i >= 8 && n.baseTile[i] !== 0) i--;
      if (i === 7) i = craftSlot(n, (g.random(0, 255) & 15) | 0x10);
      [n.tile[i], n.baseTile[i], n.x[i], n.y[i], n.prevX[i], n.prevY[i], n.movement[i], n.talk[i]] = [SHIP_W, SHIP_W, x, y, x, y, 0, 0];
      return "A ship waits on the water by Lord British's castle.";
    },
  },
  {
    label: 'Gold +500',
    available: () => true,
    apply(g) {
      g.s.gold = cap(g.s.gold, 500, 9999);
      return `Gold: ${g.s.gold}.`;
    },
  },
  {
    label: 'Food +100',
    available: () => true,
    apply(g) {
      g.s.food = cap(g.s.food, 100 * RATION, MOST_FOOD);
      return `Food: ${Math.floor(g.s.food / RATION)}.`;
    },
  },
  {
    label: 'Gems, keys, torches',
    available: () => true,
    apply(g) {
      const s = g.s;
      s.gems = more(g, s.gems, 10);
      s.keys = more(g, s.keys, 10);
      s.torches = more(g, s.torches, 10);
      return 'Ten of each more.';
    },
  },
  {
    label: 'Reagents',
    available: () => true,
    apply(g) {
      for (let i = 0; i < BOUGHT_REAGENTS; i++) g.s.reagents[i] = more(g, g.s.reagents[i], 30);
      return `Thirty more of each: ${g.data.exe.reagentNames.slice(0, BOUGHT_REAGENTS).join(', ')}.`;
    },
  },
  {
    label: 'Add word',
    available: () => true,
    async apply(g) {
      const typed = String.fromCharCode(...(await letterPicker(g, false, true, true)).filter((c) => c >= 0x20 && c < 0x7f));
      return wordAdded(g, typed);
    },
  },
];

/** The Shrine of Spirituality's place (31): its square in AVATAR.EXE's table is Humility's - the moongates reach it. */
const SPIRITUALITY_SHRINE = 31;
const FIRST_SHRINE = 25;
/** The four ways, west, north, east, south (a ship's facings' order). */
const STEPS: readonly [number, number][] = [
  [-1, 0],
  [0, -1],
  [1, 0],
  [0, 1],
];
/** C_2A38: water a ship may sail onto. */
const sailable = (t: number): boolean => t < 0x02 || (t >= 0x8c && t < 0x90);
/** Where a ship may be had: the water beside a party on foot in Britannia, no creature on it - its way, or null. */
function shipSide(g: U4Game): { x: number; y: number; d: number } | null {
  const s = g.s;
  if (!g.outdoors || g.battle || s.transport !== ON_FOOT) return null;
  const n = g.monsters;
  for (let d = 0; d < 4; d++) {
    const [x, y] = [(s.x + STEPS[d][0]) & 0xff, (s.y + STEPS[d][1]) & 0xff];
    const taken = n.baseTile.some((t, i) => t !== 0 && n.x[i] === x && n.y[i] === y);
    if (sailable(worldTile(g.world, x, y)) && !taken) return { x, y, d };
  }
  return null;
}

/** Britannia's creatures and things: those on the map, or those kept while the party is in a place or below. */
const britannia = (g: U4Game): U4Game['monsters'] => (g.outdoors ? g.monsters : g.outMonsters);
/** Where a whirlpool sets the party's ship down (wanderers.ts hazards, C_7918): on Lock Lake. */
const LOCK_LAKE = 0x4e * 256 + 0x7f;
const lakes = new WeakMap<Uint8Array, Uint8Array>();
/** Lock Lake's water: the squares a ship there can sail, none of them the open sea's (WORLD.MAP's). */
function lockLake(world: Uint8Array): Uint8Array {
  let lake = lakes.get(world);
  if (lake) return lake;
  lake = new Uint8Array(65536);
  const queue = [LOCK_LAKE];
  lake[LOCK_LAKE] = 1;
  for (let h = 0; h < queue.length; h++) {
    const [x, y] = [queue[h] & 0xff, queue[h] >> 8];
    for (const [dx, dy] of STEPS) {
      const j = ((y + dy) & 0xff) * 256 + ((x + dx) & 0xff);
      if (!lake[j] && sailable(world[j])) {
        lake[j] = 1;
        queue.push(j);
      }
    }
  }
  lakes.set(world, lake);
  return lake;
}
const onLake = (g: U4Game, x: number, y: number): boolean => lockLake(g.world)[(y & 0xff) * 256 + (x & 0xff)] === 1;

/** Whether the party has a ship to sail the sea with: aboard one, or one left, not on Lock Lake. */
function hasShip(g: U4Game): boolean {
  const s = g.s;
  const [x, y] = g.outdoors ? [s.x, s.y] : [s.outX, s.outY];
  if (isShip(s.transport) && !onLake(g, x, y)) return true;
  const n = britannia(g);
  for (let i = 8; i < 32; i++) if (isShip(n.baseTile[i]) && !onLake(g, n.x[i], n.y[i])) return true;
  return false;
}

/** The square outside Lord British's castle's gate, where the party comes out (Return to castle's outX, outY). */
const CASTLE_GATE: [number, number] = [0x56, 0x6c];
/**
 * Summon a ship's berth: the open sea's water nearest the castle's gate (beside land, nothing on it, not the party's
 * square) - just south of it, as WORLD.MAP has it.
 */
function shipBerth(g: U4Game): [number, number] | null {
  const n = britannia(g);
  const s = g.s;
  let best: [number, number] | null = null;
  let far = Infinity;
  for (let dy = -6; dy <= 6; dy++)
    for (let dx = -6; dx <= 6; dx++) {
      const d = Math.abs(dx) + Math.abs(dy);
      if (d >= far) continue;
      const [x, y] = [(CASTLE_GATE[0] + dx) & 0xff, (CASTLE_GATE[1] + dy) & 0xff];
      if (worldTile(g.world, x, y) >= 0x02 || onLake(g, x, y)) continue;
      if (!STEPS.some(([sx, sy]) => walkable(worldTile(g.world, x + sx, y + sy)))) continue;
      if (n.baseTile.some((t, i) => t !== 0 && n.x[i] === x && n.y[i] === y)) continue;
      if (g.outdoors && s.x === x && s.y === y) continue;
      [best, far] = [[x, y], d];
    }
  return best;
}

/**
 * One step up for virtue `v`: from 99, elevated (an Eighth of Avatarhood, shared by both karma systems: karma/engine.ts
 * elevate). Below it, Classic's to 99, ready for its shrine; Story's and Modern's a full atonement (the owner's,
 * 2026-11-30: karma/engine.ts atoneAll) - its debt and wrongs gone, the meter what the new model reads then, never a
 * 99 it would drop back from.
 */
function raiseVirtue(g: U4Game, v: number): void {
  const k = g.s.karma;
  if (isEighth(g, v)) return;
  if (meterOf(g, v) === 99) elevate(g, v);
  else if (g.options.rules !== 'classic') atoneAll(g, v);
  else k[v] = 99;
}

/**
 * Virtue v's karma worked out (Karma..., the development tier; the spec's "The report"): Classic's number beside the
 * new model's meter; each pool's raw, offer, bar, fill and surplus; the actions' A against the start, the debt's
 * entries, the skull's mark; and the record's counters (karma/report.ts, which the report tool prints in full).
 */
export function karmaWorking(g: U4Game, v: number): string {
  return virtueWorking(g.karma, buildSources(g.data), v, g.s.members[0].cls, g.data.exe.names[151 + v], g.s.karma[v]).join(' ');
}

/**
 * Go to (the development cheat): out of the place or dungeon the party is in, Britannia's creatures given back, the
 * craft left where it stood; then place `loc` (1-32): a dungeon (but the Abyss) gone into at its first level, as
 * CMD_Enter goes in; anywhere else, the party on foot on its square in Britannia, to Enter as a player would.
 */
function goTo(g: U4Game, loc: number): void {
  const s = g.s;
  leaveCraft(g);
  if (!g.outdoors) leave(g, () => {});
  const [x, y] = loc === ABYSS ? ABYSS_MOUTH : g.data.exe.places[loc - 1];
  [s.x, s.y, s.z, s.flying] = [x, y, 0, 0];
  // A town's, the Abyss's or a shrine's square (25-32, past the dungeons): no dungeon of its own to go into.
  if (loc < FIRST_DUNGEON || loc === ABYSS || loc >= FIRST_SHRINE) return;
  g.restoreWorld(); // the dungeon's in the window's place (play.ts enter)
  s.location = loc;
  [s.outX, s.outY] = [x, y];
  enterDungeon(g, () => {});
}

/** The development tier: offered only while the development cheats are on (devMode.ts); shown in red. */
export const DEV_CHEATS: Cheat[] = [
  {
    label: 'Raise every level',
    available: notInFight,
    apply(g) {
      // A level each, as Lord British gives it (lordBritish.ts C_E4C3), at the experience for the next.
      for (const m of members(g)) {
        const p = g.s.members[m];
        const next = Math.min(TOP_LEVEL, Math.floor(p.maxHp / 100) + 1);
        if (p.maxHp < next * 100) p.xp = Math.max(p.xp, 100 << (next - 2));
      }
      levelUp(g.s, () => g.random(0, 255));
      return 'The party is stronger.';
    },
  },
  {
    label: 'Exit dungeon',
    available: (g) => g.inDungeon && notInFight(g),
    apply(g) {
      const name = g.placeName();
      leave(g, () => {});
      return `Out of ${name}.`;
    },
  },
  {
    label: 'Auto kill: Off',
    available: (g) => !g.autoKill,
    apply(g) {
      g.autoKill = true;
      return 'Every foe will fall at the start of each turn of the party, until this is turned off.';
    },
  },
  {
    label: 'Auto kill: On',
    available: (g) => g.autoKill,
    apply(g) {
      g.autoKill = false;
      return 'The party fights its own fights again.';
    },
  },
  {
    label: 'Slay every foe',
    available: (g) => g.battle !== null,
    apply(g) {
      const n = slayFoes(g);
      return n === 0 ? 'No foe stands.' : `${n} ${n === 1 ? 'foe' : 'foes'} slain.`;
    },
  },
  {
    label: 'Mix 10 of every spell',
    available: () => true,
    apply(g) {
      for (let i = 0; i < g.data.exe.spellNames.length; i++) g.s.mixtures[i] = more(g, g.s.mixtures[i], 10);
      return 'Every spell mixed.';
    },
  },
  {
    // Found, not bought: by the new moons at their squares (search.ts) - a stretch of the quest.
    label: 'Nightshade, mandrake',
    available: () => true,
    apply(g) {
      for (let i = BOUGHT_REAGENTS; i < 8; i++) g.s.reagents[i] = more(g, g.s.reagents[i], 30);
      return `Thirty more of each: ${g.data.exe.reagentNames.slice(BOUGHT_REAGENTS).join(', ')}.`;
    },
  },
  {
    label: "The quest's items",
    available: () => true,
    apply(g) {
      const s = g.s;
      s.runes = s.stones = 0xff;
      for (const it of ['skull', 'candle', 'book', 'bell', 'keyC', 'keyL', 'keyT', 'horn', 'wheel'] as const) s.items |= 1 << ITEM[it];
      return 'The runes, the stones, the bell, book and candle, the horn, wheel and skull, the key in three parts.';
    },
  },
  {
    // The eight alone, the rest of the quest still to be had: the dungeons' altars, the balloon's and the new moons'
    // stones skipped, the key's parts still to be made of them below (the owner's, 2026-11-28, for the pilot's full run).
    label: 'The stones',
    available: () => true,
    apply(g) {
      g.s.stones = 0xff;
      return 'The eight stones.';
    },
  },
  {
    label: 'Mystic arms',
    available: () => true,
    apply(g) {
      // Eight of each, as Search gives them (search.ts MYSTIC).
      g.s.weapons[15] = g.s.armours[7] = 8;
      return `${g.data.exe.weaponNames[15]}, ${g.data.exe.armourNames[7]}: eight of each.`;
    },
  },
  {
    // Late-game gear at one stroke (the owner's, 2026-12-17: the pilot's "maxxed" Abyss, set beside its grind's): every
    // mixture and reagent, the purse, food, gems, keys and torches to their caps; eight mystic weapons and armour and
    // eight magic axes in the pack, and each member readied with the best weapon and armour their class may ready (the
    // highest of the list it allows, given where it is not held: a mage's wand); everyone whole, their magic full. This
    // Ultima IV has no ammunition or potions to fill.
    label: 'End game',
    available: notInFight,
    apply(g) {
      const s = g.s;
      const most = stockCap(g.options.rules, 'consumable');
      for (let i = 0; i < g.data.exe.spellNames.length; i++) s.mixtures[i] = Math.max(s.mixtures[i], most);
      for (let i = 0; i < s.reagents.length; i++) s.reagents[i] = Math.max(s.reagents[i], most);
      [s.gems, s.keys, s.torches] = [s.gems, s.keys, s.torches].map((n) => Math.max(n, most));
      s.gold = Math.max(s.gold, 9999);
      s.food = Math.max(s.food, MOST_FOOD);
      for (const w of [MYSTIC_WEAPON, MAGIC_AXE]) s.weapons[w] = Math.max(s.weapons[w], 8);
      s.armours[MYSTIC_ARMOUR] = Math.max(s.armours[MYSTIC_ARMOUR], 8);
      for (const m of members(g)) {
        for (const [kind, top] of [
          ['weapon', MYSTIC_WEAPON],
          ['armour', MYSTIC_ARMOUR],
        ] as const) {
          let w = top;
          while (w > 0 && !classMay(g, kind, m, w)) w--;
          const held = kind === 'weapon' ? s.weapons : s.armours;
          const now = kind === 'weapon' ? s.members[m].weapon : s.members[m].armour;
          if (w === 0 || now === w) continue;
          held[w] = Math.max(held[w], 1);
          readyArm(g, kind, m, w);
        }
        const p = s.members[m];
        p.status = 'G';
        p.hp = p.maxHp;
        p.mp = manaCap(p.cls, p.int);
      }
      return 'Every spell mixed, every reagent, the mystic arms readied: the end game.';
    },
  },
  {
    label: 'The companions',
    available: (g) => g.s.size < 8 && notInFight(g),
    apply(g) {
      // The seven as a new game holds them (PARTY.NEW, the Avatar's own place swapped in by newGame.ts), all joined.
      const fresh = readParty(g.data.files.get('PARTY.NEW'));
      for (let i = g.s.size; i < 8; i++) if (!g.s.members[i].name) g.s.members[i] = fresh.members[i];
      g.s.size = 8;
      return 'All seven companions are with thee.';
    },
  },
  {
    label: 'Raise a virtue...',
    available: () => true,
    async apply(g) {
      const names = g.data.exe.names.slice(151, 159);
      const i = await choose(g, 'Raise a virtue', [...names.map((n) => ({ label: n })), { label: 'All eight' }]);
      if (i < 0) return 'No virtue raised.';
      const which = i === 8 ? [0, 1, 2, 3, 4, 5, 6, 7] : [i];
      for (const v of which) raiseVirtue(g, v);
      return which.map((v) => `${names[v]}: ${isEighth(g, v) ? 'elevated' : meterOf(g, v)}.`).join(' ');
    },
  },
  {
    label: 'Karma...',
    available: () => true,
    async apply(g) {
      const names = g.data.exe.names.slice(151, 159);
      const v = await choose(
        g,
        'Karma',
        names.map((n) => ({ label: n })),
      );
      return v < 0 ? 'No virtue read.' : karmaWorking(g, v);
    },
  },
  {
    label: 'Go to...',
    available: notInFight,
    async apply(g) {
      const exe = g.data.exe;
      const of = exe.shrine.lines.shrineOf.replace(/^the /i, '');
      const shrineOf = of[0].toUpperCase() + of.slice(1);
      const places = exe.placeNames
        .map((name, i) => ({ loc: i + 1, label: i + 1 >= FIRST_SHRINE ? `${shrineOf} ${name}` : name }))
        .filter((p) => p.loc !== SPIRITUALITY_SHRINE);
      const i = await choose(g, 'Go to', places);
      if (i < 0) return 'Stayed.';
      goTo(g, places[i].loc);
      return places[i].label;
    },
  },
  {
    label: 'A ship',
    available: (g) => shipSide(g) !== null,
    apply(g) {
      const at = shipSide(g)!;
      const s = g.s;
      [s.x, s.y, s.transport, s.hull] = [at.x, at.y, SHIP_W + at.d, 50];
      return `Aboard a frigate, facing ${['west', 'north', 'east', 'south'][at.d]}.`;
    },
  },
];

/**
 * Cheat `c` applied: what it said. In Modern a cheat of the players' tier that took effect is charged Honesty 1 (the
 * wrong `cheat`), quietly - nothing tinted, no line of its own; an Eighth it loses is always said, after the cheat's
 * own words. Not while the development cheats are on (the owner's, 2026-12-17: the pilot's and the developers' Modern
 * games take them freely, the pilot counting what it took).
 */
export async function applyCheat(g: U4Game, c: Cheat): Promise<string> {
  const out = await c.apply(g);
  const { said, done } = typeof out === 'string' ? { said: out, done: true } : out;
  if (!done || g.options.rules !== 'modern' || !CHEATS.includes(c) || devMode()) return said;
  const lost: string[] = [];
  wrong(g, 'cheat', 'cheat', (t) => void lost.push(t), { told: false }); // quietly: an Eighth lost alone is said
  return [said, ...lost].join(' ');
}

/** The cheats offered here and now. */
export function cheatsFor(g: U4Game, dev: boolean): Cheat[] {
  return (dev ? [...CHEATS, ...DEV_CHEATS] : CHEATS).filter((c) => c.available(g));
}

/**
 * The Cheats page (Ultima V's cheatsMenu): a cheat picked, what it did shown; B leaves it. The Konami code, while the
 * development cheats are off, turns them on (devMode.ts): said in the log, the list drawn again with them in it.
 */
export async function cheatsMenu(g: U4Game): Promise<void> {
  const konami = new Konami();
  const seen = g.choiceSeen;
  g.choiceSeen = (k, raw, title) => {
    // The Cheats list alone: not a menu a cheat opens (Add word's, Go to's), nor the Pause menu over it.
    if (devMode() || title !== 'Cheats') return undefined;
    const got = konami.feed(k, raw);
    if (got !== 'done') return got;
    enableDevMode();
    const t = g.text;
    const was = t.current;
    t.select(2); // the log (play.ts MESSAGES)
    g.print('\nDev cheats enabled - CAN BREAK YOUR GAME!\n');
    t.select(was);
    return 'again';
  };
  let at = 0;
  try {
    for (;;) {
      const list = cheatsFor(g, devMode());
      // The development tier's in red, to tell them from the players'.
      at = await choose(
        g,
        'Cheats',
        list.map((c) => ({ label: c.label, colour: DEV_CHEATS.includes(c) ? Colour.brightRed : undefined })),
        Math.min(at, list.length - 1),
      );
      if (at === -2) {
        at = 0;
        continue;
      }
      if (at < 0) return;
      const said = await applyCheat(g, list[at]);
      await showText(g, 'Cheats', wrap(said));
    }
  } finally {
    g.choiceSeen = seen;
  }
}
