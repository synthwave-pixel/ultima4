/**
 * cheats.ts
 *
 * Ultima IV's Cheats page (the port's; 1985 had none), on its Pause menu after Settings (pause.ts), with Ultima V's
 * two tiers and their UX whole (game/cheats.ts, game/menu.ts cheatsMenu; `docs/u4-walkthrough-audit.md` section 11):
 * the players' tier, always offered, small help with the grind and an escape to Lord British; the development tier,
 * in red, offered only while the development cheats are on (devMode.ts: the dev server, ?dev, the desktop's --dev, or
 * the Konami code entered at this list, konami.ts) - shortcuts that skip the climb or the story and may break a game.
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
 * None of the players' tier costs karma (plan 12a's ruling): Ultima V charges its Modern karma's own Deeds pool, and
 * Ultima IV's Modern has no such pool, only the eight virtues the quest is made of.
 */

import { devMode, enableDevMode } from '../../devMode.ts';
import { Konami } from '../../game/konami.ts';
import { choose, letterPicker, showText, wrap } from '../../game/menu.ts';
import { key } from '../../game/words.ts';
import { Colour } from '../../ui/colours.ts';
import type { U4Game } from './game.ts';
import { manaCap, ON_FOOT } from './move.ts';
import { copyNpcs, load } from './town.ts';

export interface Cheat {
  label: string;
  /** Whether it makes sense here and now (Exit dungeon only below ground, Slay every foe only in a fight). */
  available(g: U4Game): boolean;
  /** Do it; a line saying what happened. */
  apply(g: U4Game): Promise<string> | string;
}

/** Add word's answer for the word `typed`: learnt where Ultima IV answers to it (Ultima V's words). */
export function addWord(g: U4Game, typed: string): string {
  const word = typed.trim().toLowerCase();
  if (!word) return 'No word added.';
  const before = new Set(g.words.all());
  g.words.learn(g, word);
  const added = g.words.all().filter((w) => !before.has(w));
  const passage = g.data.exe.codex.passage;
  // The Word whole: its syllables heard, by principle (journal.ts), as the three lords would have given them.
  const thePassage = key(word) === key(passage) && g.words.knows(passage);
  if (thePassage) for (const i of [0, 1, 2]) if (!g.journal.syllables.includes(i)) g.journal.syllables.push(i);
  const syllables = thePassage ? ' Its three syllables are in the journal.' : '';
  if (added.length)
    return `Known now: ${added.join(', ')}. ${added.length === 1 ? 'It is offered where it' : 'They are offered where they'} may be said.${syllables}`;
  return g.words.knows(word) ? `${word} is known already.${syllables}` : `Nobody in Britannia answers to ${word}.`;
}

const cap = (v: number, n: number, max: number): number => Math.min(max, v + n);
const members = (g: U4Game): number[] => Array.from({ length: g.s.size }, (_, i) => i);
const notInFight = (g: U4Game): boolean => !g.battle;

/** Food is kept in hundredths of a ration, 9999 rations at most (provisions.ts). */
const RATION = 100;
const MOST_FOOD = 999900;
/** The reagents a shop sells (the first six); nightshade and mandrake, found by the new moons, are the last two. */
const BOUGHT_REAGENTS = 6;

/**
 * The horse, ship or balloon the party rides left behind, as X-it leaves it (move.ts C_4164: the first free place of
 * the things' 24 in Britannia's table, else one of 16-31 at random) - at the party's square in Britannia, or at the
 * place's door from inside one - and the party on foot.
 */
export function leaveCraft(g: U4Game): void {
  const s = g.s;
  if (s.transport === ON_FOOT) return;
  const outside = g.outdoors;
  const n = outside ? g.monsters : g.outMonsters;
  let i = 31;
  while (i >= 8 && n.baseTile[i] !== 0) i--;
  if (i === 7) i = (g.random(0, 255) & 15) | 0x10;
  n.tile[i] = n.baseTile[i] = s.transport;
  [n.x[i], n.y[i]] = outside ? [s.x, s.y] : [s.outX, s.outY];
  [n.prevX[i], n.prevY[i]] = [n.x[i], n.y[i]];
  n.movement[i] = n.talk[i] = 0;
  s.transport = ON_FOOT;
  s.flying = 0;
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
      // status is the fight's too); one fallen in a fight, off the field, stands again when it is over.
      for (const m of members(g)) {
        const p = g.s.members[m];
        p.status = 'G';
        p.hp = p.maxHp;
        p.mp = manaCap(p.cls, p.int);
      }
      return 'Everyone is whole again.';
    },
  },
  {
    // An escape home (the port's): where Lord British raises a fallen party, alive.
    label: 'Return to castle',
    available: notInFight,
    apply(g) {
      toCastle(g);
      return 'Lord British’s castle, by his throne.';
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
      s.gems = cap(s.gems, 10, 99);
      s.keys = cap(s.keys, 10, 99);
      s.torches = cap(s.torches, 10, 99);
      return 'Ten of each more.';
    },
  },
  {
    label: 'Reagents',
    available: () => true,
    apply(g) {
      for (let i = 0; i < BOUGHT_REAGENTS; i++) g.s.reagents[i] = cap(g.s.reagents[i], 30, 99);
      return `Thirty more of each: ${g.data.exe.reagentNames.slice(0, BOUGHT_REAGENTS).join(', ')}.`;
    },
  },
  {
    label: 'Add word',
    available: () => true,
    async apply(g) {
      const typed = String.fromCharCode(...(await letterPicker(g, false, true, true)).filter((c) => c >= 0x20 && c < 0x7f));
      return addWord(g, typed);
    },
  },
];

/** The development tier: offered only while the development cheats are on (devMode.ts); shown in red. */
export const DEV_CHEATS: Cheat[] = [];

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
      const said = await list[at].apply(g);
      await showText(g, 'Cheats', wrap(said));
    }
  } finally {
    g.choiceSeen = seen;
  }
}
