/**
 * magic.ts
 *
 * Cast (CMD_Cast, U4_SPELL.C): who casts ("Player:", in a fight the member whose turn it is), the spell ("Spell:"),
 * and its handler (D_216E) - the 26, A Awaken to Z Z-down. A spell wants a mixture of it ("None left!") and its cost
 * in magic points (D_208C: "M.P. too low!", the mixture spent); some work only in places ("Outdoors Only!", "Combat
 * Only!", "Dungeon Only!": C_6409, C_6428, C_6447); and Negate at work fails the party's own (C_63B4).
 *
 * The owner's rules (docs/fixing-1985.md, "Magic"): the Apple II's design - the mixture and the magic both paid at
 * the spell's letter (cmd_cast), so a spell refused where it is cast costs both; Blink, Gate, Dispel and Open from the
 * balloon; View refused in a fight; the PC's bugs fixed. The port's: every question a menu, B at any of a spell's
 * own questions leaving the cast with nothing spent, and the spell list's grey (spellCard.ts) so no mixture is lost
 * to "M.P. too low!". A keyboard player's letters as 1985's: C, the member's number, the spell's letter, the arrows.
 *
 * Dungeons are plan 7: the dungeon-only spells say "Dungeon Only!" as 1985 does outside one, and their effects in one
 * are a hook (dungeonSpell). View's map is Peer's (plan 5c): viewStub.
 */

import { K, Pad } from '../../game/io.ts';
import { choose, type Item } from '../../game/menu.ts';
import { Colour } from '../../ui/colours.ts';
import type { MagicLine } from '../data/magicText.ts';
import { auraIs, setAura, type AuraKind } from './aura.ts';
import { openChest } from './chest.ts';
import type { U4Game } from './game.ts';
import { manaCap, walkable, type Dir } from './move.ts';
import { windowAt } from './wanderers.ts';
import { worldTile } from '../data/maps.ts';
import { chooseSpell, type MagicView } from './spellCard.ts';

/** A spell's question answered: a member, a way, a phase, a field - or null, backed out of (B). */
type Answer = number | Dir | null;

interface Handler {
  /** Where it will not work (asked before anything else, the cost paid as the Apple's): the line said, or 'failed'. */
  refuse?(g: U4Game): MagicLine | 'failed' | null;
  /** Its question. */
  ask?(g: U4Game, view: MagicView, caster: number): Promise<Answer>;
  /** Its effect, the cost paid: false for "Failed!". */
  run(g: U4Game, view: MagicView, caster: number, answer: Answer): boolean | Promise<boolean>;
}

/** An aura's ten turns (SPL_Jinx and its fellows). */
const AURA_TURNS = 10;
const SHIP_LAST = 0x13;

const conscious = (g: U4Game, i: number): boolean => ['G', 'P'].includes(g.s.members[i].status);
const alive = (g: U4Game, i: number): boolean => ['G', 'P', 'S'].includes(g.s.members[i].status);
const inFight = (g: U4Game): boolean => g.battle !== null;
const outdoors = (g: U4Game): boolean => !inFight(g) && g.s.location === 0;
const inDungeon = (g: U4Game): boolean => !inFight(g) && g.inDungeon;
const aboardShip = (g: U4Game): boolean => g.s.transport <= SHIP_LAST;

/** C_6409, C_6428, C_6447: the places a spell keeps to. */
const outdoorsOnly = (g: U4Game): MagicLine | null => (outdoors(g) ? null : 'outdoorsOnly');
const combatOnly = (g: U4Game): MagicLine | null => (inFight(g) ? null : 'combatOnly');
const dungeonOnly = (g: U4Game): MagicLine | null => (inDungeon(g) ? null : 'dungeonOnly');

/** AskChara ("Who:"): a member by name or number; the bar on the first `likely` is true of. */
async function askWho(g: U4Game, view: MagicView, likely: (i: number) => boolean): Promise<number | null> {
  const s = g.s;
  const items: Item[] = s.members.slice(0, s.size).map((m, i) => ({ label: m.name, key: 0x31 + i }));
  const start = Math.max(
    0,
    items.findIndex((_, i) => likely(i)),
  );
  const at = await choose(g, 'Who', items, start);
  view.draw();
  return at < 0 ? null : at;
}

/** AskDir ("Dir:"): a controller's way from a menu (North, East, South, West); a keyboard's by the arrows, as 1985's. */
export async function askWay(g: U4Game, view: MagicView, title: string, start: Dir = 'N'): Promise<Dir | null> {
  const ways = g.data.exe.magic.ways; // North, South, East, West
  const order: [Dir, string][] = [
    ['N', ways[0]],
    ['E', ways[2]],
    ['S', ways[1]],
    ['W', ways[3]],
  ];
  if (g.options.input === 'controller') {
    const at = await choose(
      g,
      title,
      order.map(([, label]) => ({ label })),
      order.findIndex(([d]) => d === start),
    );
    view.draw();
    if (at < 0) return null;
    view.say(order[at][1]);
    return order[at][0];
  }
  const keys: Partial<Record<number, Dir>> = { [K.Up]: 'N', [K.Down]: 'S', [K.Left]: 'W', [K.Right]: 'E' };
  for (;;) {
    const k = await g.p.waitKey(() => view.idle?.());
    const d = keys[k];
    if (d) {
      view.say(order.find(([w]) => w === d)![1]);
      return d;
    }
    if (k === Pad.B || k === K.Escape || k === K.Space) return null;
  }
}

/** w_Failed. */
const failed = (g: U4Game, view: MagicView): void => view.say(g.data.exe.magic.lines.failed);

/** SPL_Jinx, SPL_Negate, SPL_Protection, SPL_Quickness: the aura, ten turns. */
const aura = (kind: AuraKind): Handler => ({
  run: (g) => {
    setAura(g, kind, AURA_TURNS);
    return true;
  },
});

/** A status mended (SPL_Awaken, SPL_Cure, SPL_Resurrect): `from` to Good, else "Failed!". */
const mend = (from: string, refuse: Handler['refuse'] = () => null): Handler => ({
  refuse,
  ask: (g, view) => askWho(g, view, (i) => g.s.members[i].status === from),
  run: (g, _view, _caster, who) => {
    const m = g.s.members[who as number];
    if (m.status !== from) return false;
    m.status = 'G'; // Resurrect: with the hit points death left (both 1985 versions), as the healer's raising
    return true;
  },
});

/** The dungeon's effects (Light, X-it, Y-up, Z-down; Dispel's and Energy's in a dungeon): plan 7's. */
function dungeonSpell(): boolean {
  return false;
}

/** View's effect: Peer's map (C_C403, U4_PEER.C) is plan 5c's - until then, said not yet. */
function viewStub(view: MagicView): boolean {
  view.say('Not yet!');
  return true;
}

const STEP: Record<Dir, [number, number]> = { W: [-1, 0], N: [0, -1], E: [1, 0], S: [0, 1] };
const byte = (n: number): number => n & 0xff;
/** The fields: poison, lightning, fire, sleep (TIL_44-47). */
const isField = (t: number): boolean => t >= 0x44 && t <= 0x47;
/** WindDir by the way asked (DIR_W, DIR_N, DIR_E, DIR_S). */
const WIND: Record<Dir, number> = { W: 0, N: 1, E: 2, S: 3 };

/**
 * SPL_Blink: from the party's square to the window's edge (the 32x32 the game holds about it, D_959C) the way asked,
 * then back to the first square the party may stand on (C_2999); "Failed!" where there is none but its own, or near
 * the Abyss (both coordinates 0xC0 or more).
 */
function blink(g: U4Game, view: MagicView, d: Dir): boolean {
  const s = g.s;
  if ((s.x & s.y) >= 0xc0) return false;
  const w = view.window?.() ?? windowAt(s.x, s.y);
  const [ox, oy] = [byte(s.x - w.x * 16), byte(s.y - w.y * 16)];
  const [dx, dy] = STEP[d];
  let [x, y] = [ox, oy];
  while (x < 32 && y < 32) [x, y] = [byte(x + dx), byte(y + dy)];
  do [x, y] = [byte(x - dx), byte(y - dy)];
  while ((x !== ox || y !== oy) && !walkable(worldTile(g.world, w.x * 16 + x, w.y * 16 + y)));
  if (x === ox && y === oy) return false;
  [s.x, s.y] = [byte(s.x + x - ox), byte(s.y + y - oy)];
  view.leapt?.();
  return true;
}

/** "To Phase:": the moongate of a phase, 1-8 (the 0 1985 took for none is B). */
async function askPhase(g: U4Game, view: MagicView): Promise<number | null> {
  const items: Item[] = g.data.exe.moongates.map((_, i) => ({ label: `Phase ${i + 1}`, key: 0x31 + i }));
  const at = await choose(g, g.data.exe.magic.lines.toPhase.replace(/:$/, ''), items, 0);
  view.draw();
  return at < 0 ? null : at;
}

/**
 * SPL_Dispel out of a fight: a field beside the party, the way asked, made the ground the party stands on - in a
 * town on its map, in Britannia on the window's (put back as the window moves on: U4Game.restoreWorld). In a
 * dungeon, plan 7's.
 */
function dispel(g: U4Game, view: MagicView, caster: number, d: Dir): boolean {
  const s = g.s;
  if (inDungeon(g)) return dungeonSpell();
  if (inFight(g)) return dispelInFight(g, caster, d);
  const [x, y] = [s.x + STEP[d][0], s.y + STEP[d][1]];
  const town = g.town;
  if (town) {
    if (x < 0 || y < 0 || x > 31 || y > 31 || !isField(town.map[y * 32 + x])) return false;
    town.map[y * 32 + x] = town.map[s.y * 32 + s.x];
  } else {
    const i = byte(y) * 256 + byte(x);
    if (!isField(g.world[i])) return false;
    g.world[i] = worldTile(g.world, s.x, s.y);
    g.worldEdits.add(i);
  }
  view.draw();
  return true;
}

/** Dispel in a fight (task 6 of plan 5b). */
function dispelInFight(_g: U4Game, _caster: number, _d: Dir): boolean {
  return false;
}

/** D_216E: the handlers, A to Z. */
const HANDLERS: Handler[] = [
  /* A Awaken */ mend('S'),
  /* B Blink */ {
    refuse: (g) => (aboardShip(g) ? 'failed' : outdoorsOnly(g)),
    ask: (g, view) => askWay(g, view, 'Blink'),
    run: (g, view, _caster, d) => blink(g, view, d as Dir),
  },
  /* C Cure */ mend('P'),
  /* D Dispel */ {
    ask: (g, view) => (inDungeon(g) ? Promise.resolve<Dir>('N') : askWay(g, view, 'Dispel')),
    run: (g, view, caster, d) => dispel(g, view, caster, d as Dir),
  },
  /* E Energy */ { refuse: (g) => (inFight(g) || inDungeon(g) ? null : 'failed'), run: () => false },
  /* F Fireball */ { refuse: combatOnly, run: () => false },
  /* G Gate */ {
    refuse: (g) => (aboardShip(g) ? 'failed' : outdoorsOnly(g)),
    ask: askPhase,
    run: (g, view, _caster, phase) => {
      [g.s.x, g.s.y] = g.data.exe.moongates[phase as number];
      view.leapt?.();
      return true;
    },
  },
  /* H Heal */ {
    ask: (g, view) => askWho(g, view, (i) => alive(g, i) && g.s.members[i].hp < g.s.members[i].maxHp),
    run: (g, _view, _caster, who) => {
      const m = g.s.members[who as number];
      if (!alive(g, who as number)) return false;
      m.hp = Math.min(m.maxHp, m.hp + (g.random(0, 255) % 25) + 75);
      return true;
    },
  },
  /* I Iceball */ { refuse: combatOnly, run: () => false },
  /* J Jinx */ aura('J'),
  /* K Kill */ { refuse: combatOnly, run: () => false },
  /* L Light */ { refuse: dungeonOnly, run: dungeonSpell },
  /* M Magic Missile */ { refuse: combatOnly, run: () => false },
  /* N Negate */ aura('N'),
  /* O Open */ {
    run: (g, view) => {
      openChest(g, -1, (t) => view.say(t));
      return true;
    },
  },
  /* P Protection */ aura('P'),
  /* Q Quickness */ aura('Q'),
  /* R Resurrect */ mend('D', (g) => (inFight(g) ? 'failed' : null)),
  /* S Sleep */ { refuse: combatOnly, run: () => false },
  /* T Tremor */ { refuse: combatOnly, run: () => false },
  /* U Undead */ { refuse: combatOnly, run: () => false },
  /* V View */ { refuse: (g) => (inFight(g) ? 'failed' : null), run: (_g, view) => viewStub(view) },
  /* W Winds */ {
    refuse: outdoorsOnly,
    ask: (g, view) => askWay(g, view, g.data.exe.magic.lines.fromDir.replace(/:$/, '')),
    run: (_g, view, _caster, d) => {
      view.setWind?.(WIND[d as Dir]);
      return true;
    },
  },
  /* X X-it */ { refuse: dungeonOnly, run: dungeonSpell },
  /* Y Y-up */ { refuse: dungeonOnly, run: dungeonSpell },
  /* Z Z-down */ { refuse: dungeonOnly, run: dungeonSpell },
];

/**
 * CMD_Cast from the spell on, member `caster` casting `spell`: its name said; "None left!" with none mixed; the
 * mixture spent and "M.P. too low!" with too little magic; refused where it will not work, both paid; its question;
 * both paid (C_63B4), "Failed!" under Negate; its effect. 'backed' where a question was backed out of: nothing spent.
 */
export async function castSpell(g: U4Game, view: MagicView, caster: number, spell: number): Promise<'cast' | 'backed'> {
  const s = g.s;
  const m = s.members[caster];
  const exe = g.data.exe;
  const l = exe.magic.lines;
  const h = HANDLERS[spell];
  view.say(`${exe.spellNames[spell]}!`);
  if (s.mixtures[spell] === 0) {
    view.say(l.noneLeft);
    return 'cast';
  }
  const cost = exe.spellMp[spell];
  const pay = (): void => {
    s.mixtures[spell]--;
    m.mp -= cost;
    g.lastSpell.set(caster, spell);
    view.panel();
  };
  if (m.mp < cost) {
    s.mixtures[spell]--;
    view.say(l.mpTooLow);
    failed(g, view);
    return 'cast';
  }
  const refused = h.refuse?.(g) ?? null;
  if (refused) {
    pay();
    if (refused !== 'failed') view.say(l[refused]);
    failed(g, view);
    return 'cast';
  }
  const answer = h.ask ? await h.ask(g, view, caster) : null;
  if (h.ask && answer === null) return 'backed';
  pay();
  if (auraIs(g, 'N') || !(await h.run(g, view, caster, answer))) failed(g, view);
  view.panel();
  return 'cast';
}

/** What each member's row shows while the caster is chosen: their magic, grey for one whose class holds none. */
function magicMarks(g: U4Game): (i: number) => { text: string; colour: number } | null {
  return (i) => {
    const m = g.s.members[i];
    if (i >= g.s.size) return null;
    return { text: `${String(m.mp).padStart(3)}${m.status}`, colour: manaCap(m.cls, m.int) ? Colour.mana : Colour.darkGray };
  };
}

/** How many spells member `i` could cast now: a mixture of it and the magic for it. */
function ready(g: U4Game, i: number): number {
  const exe = g.data.exe;
  return exe.spellMp.filter((cost, sp) => g.s.mixtures[sp] > 0 && g.s.members[i].mp >= cost).length;
}

/**
 * CMD_Cast out of a fight: "Cast Spell!", who casts ("Player:" - their magic on the panel, the bar on the one with
 * the most they could cast; asked only of a party of more than one), "Disabled!" for one asleep, the spell, the cast.
 * False where nothing was cast (B).
 */
export async function castCommand(g: U4Game, view: MagicView): Promise<boolean> {
  const s = g.s;
  const exe = g.data.exe;
  view.say(exe.magic.lines.castSpell);
  let caster = 0;
  if (s.size > 1) {
    const items: Item[] = s.members.slice(0, s.size).map((m, i) => ({ label: m.name, key: 0x31 + i }));
    let best = 0;
    for (let i = 1; i < s.size; i++) if (conscious(g, i) && (!conscious(g, best) || ready(g, i) > ready(g, best))) best = i;
    view.panel(magicMarks(g));
    caster = await choose(g, exe.magic.lines.player.replace(/:$/, ''), items, best);
    view.draw();
    view.panel();
    if (caster < 0) return false;
  }
  if (!conscious(g, caster)) {
    view.say(exe.magic.lines.disabled);
    return true;
  }
  return castBy(g, view, caster);
}

/** The spell chosen by `caster` (their last the bar's first place) and cast; false where nothing was (B). */
export async function castBy(g: U4Game, view: MagicView, caster: number): Promise<boolean> {
  const spell = await chooseSpell(g, view, caster, g.lastSpell.get(caster) ?? -1);
  if (spell < 0) return false;
  return (await castSpell(g, view, caster, spell)) === 'cast';
}
