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
 * to "M.P. too low!". With Classic input a keyboard player's letters as 1985's: C, the member's number, the spell's
 * letter, the arrows (with Controller input the keyboard is a controller: keyboardPad.ts).
 *
 * Below ground (plan 7a): Light as a torch (dungeon.ts light), X-it out, Y-up and Z-down a level to a bare cell, Dispel
 * and Energy on the cell ahead. View's map is Peer's (peer.ts vision), a level's below.
 */

import { K, Pad } from '../../game/io.ts';
import type { Item } from '../../game/menu.ts';
import { Colour } from '../../ui/colours.ts';
import type { MagicLine } from '../data/magicText.ts';
import { auraIs, setAura, type AuraKind } from './aura.ts';
import type { Foe } from './battle.ts';
import { FLEEING } from './blows.ts';
import { chestInFight, chestRisk, chestUnder, openChest } from './chest.ts';
import { keepsEighth } from './virtue.ts';
import { foeAt, nextSquare, strikeShown, wake, type CombatView } from './combat.ts';
import { crosshair } from './freeAim.ts';
import { promptKey } from './keyboardPad.ts';
import { clearLine, distance, lineSquares, rangedU5, SPELL_RANGE } from './ranged.ts';
import { fly, sleptShown } from './fightShow.ts';
import { boxTitle, clearBoxTitle, enhanced } from './enhanced.ts';
import { MOUTH_INDEX, setMouth } from './abyssMouth.ts';
import type { Mark } from './shops.ts';
import type { U4Game } from './game.ts';
import { BALLOON, manaCap, walkable, type Dir } from './move.ts';
import { inWindow, windowAt } from './wanderers.ts';
import { worldTile } from '../data/maps.ts';
import { chooseSpell, type MagicView } from './spellCard.ts';
import { BACK, chooseInPlay, type Back } from './playList.ts';
import { pickMember } from './memberPick.ts';
import { ABYSS, ahead, cell, light, reached, setCell, stepFrom } from './dungeon.ts';
import { paid } from './karma/engine.ts';
import { logMark } from './karma/tint.ts';
import { playEffect } from '../audio/effects.ts';
import { shaken, warble } from './sounding.ts';

/** A spell's question answered: a member, a way, a phase, a field and a way - or null, backed out of (B). */
type Answer = number | Dir | { field: number; d: Dir } | Aimed | { field: number; at: [number, number] } | null;

/** A square chosen with Ranged: Ultima V's crosshair (freeAim.ts). */
interface Aimed {
  at: [number, number];
}
const aimed = (a: Answer): a is Aimed | { field: number; at: [number, number] } => typeof a === 'object' && a !== null && 'at' in a;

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
const LORD_BRITISH = 0x5e;
/** The spell Resurrect (D_216E's R). */
const RESURRECT = 17;
const BALRON = 0xfc;
/** C_636D: the undead - ghost, phantom... (TIL_9C, TIL_BC, TIL_C4, TIL_E4). */
const UNDEAD = new Set([0x9c, 0xbc, 0xc4, 0xe4]);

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

/** AskChara ("Who:"): a member by name or number; the bar on the first `likely` is true of, the only one unasked. */
async function askWho(g: U4Game, view: MagicView, likely: (i: number) => boolean): Promise<number | null> {
  const s = g.s;
  const start = Math.max(
    0,
    s.members.slice(0, s.size).findIndex((_, i) => likely(i)),
  );
  // The only one it could help taken without asking (Ultima V's whoActs; the owner's, 2026-12-09).
  const at = await pickMember(g, (w) => view.panel(w), 'Who', { start, alone: likely }); // on the party panel (memberPick.ts)
  return at < 0 ? null : at;
}

/**
 * AskDir ("Dir:"): a controller's way from a menu (North, East, South, West); a keyboard's by the arrows, as 1985's.
 * `only`: the ways offered, the rest left off the menu and their arrows unheard (Cast (Dispel): the ways to a field).
 */
export async function askWay(g: U4Game, view: MagicView, title: string, start: Dir = 'N', only?: readonly Dir[]): Promise<Dir | null> {
  const ways = g.data.exe.magic.ways; // North, South, East, West
  const order = (
    [
      ['N', ways[0]],
      ['E', ways[2]],
      ['S', ways[1]],
      ['W', ways[3]],
    ] as [Dir, string][]
  ).filter(([d]) => !only || only.includes(d));
  if (g.options.input === 'controller') {
    const at = await chooseInPlay(
      g,
      title,
      order.map(([, label]) => ({ label })),
      Math.max(
        0,
        order.findIndex(([d]) => d === start),
      ),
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
    if (d && order.some(([w]) => w === d)) {
      view.say(order.find(([w]) => w === d)![1]);
      return d;
    }
    if (k === Pad.B || k === K.Escape || k === K.Space) return null;
  }
}

/** w_Failed. */
const failed = (g: U4Game, view: MagicView): void => {
  view.say(g.data.exe.magic.lines.failed);
  void playEffect(g, 'failed'); // sound(8)
};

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
    // Awaken in a fight: their next turn kept in Story and Modern (combat.ts wake).
    if (from === 'S') wake(g, who as number);
    // Resurrect: back on their feet at 1 hit point in every rule set, as the healer's raising (the owner's, 2026-12-08;
    // both 1985 versions left the 0 death did, a member Good with nothing to stand on).
    else {
      m.status = 'G';
      m.hp = Math.max(m.hp, 1);
    }
    return true;
  },
});

/**
 * SPL_Y_up's and SPL_Z_down's landing: 32 tries of a random cell of level `z`, the first bare one (exactly 0), or null.
 */
export function randomBare(g: U4Game, z: number): [number, number] | null {
  for (let k = 32; k > 0; k--) {
    const x = g.random(0, 255) & 7;
    const y = g.random(0, 255) & 7;
    if (cell(g, z, x, y) === 0) return [x, y];
  }
  return null;
}

/**
 * SPL_Y_up (-1) and SPL_Z_down (1): a level up or down to a bare cell - "Failed!" in the Abyss, at the bottom, or for
 * none; up from level 1 out. A level so reached is reached as by a ladder (dungeon.ts reached).
 */
function climbSpell(g: U4Game, view: MagicView, by: -1 | 1): boolean {
  const s = g.s;
  if (s.location === ABYSS || (by > 0 && s.z === 7)) return false;
  if (s.z + by < 0) {
    s.z = -1; // DNG_main's way out
    return true;
  }
  const to = randomBare(g, s.z + by);
  if (!to) return false;
  s.z += by;
  [s.x, s.y] = to;
  reached(g, (t) => view.say(t), logMark(g));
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
  // The window the game holds, or - the party out of it (a balloon that drifted on) - one read afresh about it.
  let w = view.window?.() ?? windowAt(s.x, s.y);
  if (!inWindow(w, s.x, s.y)) w = windowAt(s.x, s.y);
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
  const at = await chooseInPlay(g, g.data.exe.magic.lines.toPhase.replace(/:$/, ''), items, 0);
  view.draw();
  return at < 0 ? null : at;
}

/**
 * SPL_Dispel out of a fight: a field beside the party, the way asked, made the ground the party stands on - in a
 * town on its map, in Britannia on the window's (put back as the window moves on: U4Game.restoreWorld); below, the
 * cell ahead's.
 */
function dispel(g: U4Game, view: MagicView, caster: number, d: Dir): boolean {
  const s = g.s;
  // Below: the cell ahead's field gone to corridor (no way asked).
  if (inDungeon(g)) {
    if ((ahead(g) & 0xf0) !== 0xa0) return false;
    const [x, y] = stepFrom(s.x, s.y, s.facing);
    setCell(g, s.z, x, y, 0);
    return true;
  }
  if (inFight(g)) return dispelInFight(g, caster, d);
  const [x, y] = [s.x + STEP[d][0], s.y + STEP[d][1]];
  const town = g.town;
  if (town) {
    if (x < 0 || y < 0 || x > 31 || y > 31 || !isField(town.map[y * 32 + x])) return false;
    town.map[y * 32 + x] = town.map[s.y * 32 + s.x];
  } else {
    const i = byte(y) * 256 + byte(x);
    if (!isField(g.world[i])) return false;
    // The Abyss's mouth, in Enhanced: opened, for good (abyssMouth.ts), not made the caster's ground as 1985 makes it.
    if (i === MOUTH_INDEX && enhanced(g)) {
      setMouth(g, true);
      view.draw();
      return true;
    }
    g.world[i] = worldTile(g.world, s.x, s.y);
    g.worldEdits.add(i);
  }
  view.draw();
  return true;
}

/** The square `d` of member `caster` in a fight, or null off the field. */
function besideInFight(g: U4Game, caster: number, d: Dir): number | null {
  const at = g.battle!.party[caster]!;
  const [x, y] = [at.x + STEP[d][0], at.y + STEP[d][1]];
  return x < 0 || y < 0 || x > 10 || y > 10 ? null : y * 11 + x;
}

/** SPL_Dispel in a fight: a field beside the caster made the ground the caster stands on. */
function dispelInFight(g: U4Game, caster: number, d: Dir): boolean {
  const b = g.battle!;
  const at = b.party[caster]!;
  const i = besideInFight(g, caster, d);
  if (i === null || !isField(b.field[i])) return false;
  b.field[i] = b.field[at.y * 11 + at.x];
  return true;
}

/** The fight's view for the blows a spell strikes (strikeFoe says what it did). */
const fightView = (view: MagicView): CombatView => ({
  draw: () => view.draw(),
  say: (t) => view.say(t),
  idle: () => view.idle?.(),
  panel: () => view.panel(),
  show: view.show,
});

/**
 * A missile's flight from member `caster` the way `d` (COM_CheckHitable, COM_GetFighterId): the squares it crosses,
 * the foe's the last, and the foe (-1 where it meets none).
 */
function missilePath(g: U4Game, caster: number, d: Dir): { squares: [number, number][]; foe: number } {
  const b = g.battle!;
  let { x, y } = b.party[caster]!;
  const squares: [number, number][] = [];
  for (;;) {
    const n = nextSquare(b, x, y, d);
    if (!n) return { squares, foe: -1 };
    [x, y] = n;
    squares.push(n);
    const f = foeAt(b, x, y);
    if (f >= 0) return { squares, foe: f };
  }
}

/**
 * Ranged: Ultima V's question for a spell (freeAim.ts crosshair): a square within SPELL_RANGE of the caster, from the
 * nearest foe in a clear line (else the caster's own), LB and RB going round those foes.
 */
async function aimSpell(g: U4Game, view: MagicView, caster: number): Promise<Aimed | null> {
  const b = g.battle!;
  const at = b.party[caster]!;
  const targets = b.foes
    .map((f, j) => (f && distance(at.x, at.y, f.x, f.y) <= SPELL_RANGE && clearLine(b, at.x, at.y, f.x, f.y) ? j : -1))
    .filter((j) => j >= 0)
    .sort((j, k) => distance(at.x, at.y, b.foes[j]!.x, b.foes[j]!.y) - distance(at.x, at.y, b.foes[k]!.x, b.foes[k]!.y));
  const first = targets.length ? b.foes[targets[0]]! : null;
  const fv = fightView(view);
  const square = await crosshair(g, fv, caster, SPELL_RANGE, () => promptKey(g, () => view.idle?.()), first && [first.x, first.y], targets);
  view.draw();
  return square && { at: square };
}

/**
 * A spell's flight to a square chosen (Ranged: Ultima V): the squares crossed up to it - stopped short by ground no
 * blow enters, and then none struck - the foe on it struck, never missed (Ultima V's attack spells).
 */
function aimedPath(g: U4Game, caster: number, [x, y]: [number, number]): { squares: [number, number][]; foe: number } {
  const b = g.battle!;
  const from = b.party[caster]!;
  const squares = lineSquares(from.x, from.y, x, y);
  if (!clearLine(b, from.x, from.y, x, y)) {
    const k = squares.findIndex(([sx, sy]) => !clearLine(b, from.x, from.y, sx, sy));
    return { squares: squares.slice(0, Math.max(0, k)), foe: -1 };
  }
  return { squares, foe: foeAt(b, x, y) };
}

/** SPL_Energy at a square chosen (Ranged: Ultima V): laid where a clear line reaches and the ground takes it. */
function energyAt(g: U4Game, view: MagicView, caster: number, a: { field: number; at: [number, number] }): boolean {
  const b = g.battle!;
  const from = b.party[caster]!;
  const [x, y] = a.at;
  if ((x === from.x && y === from.y) || !clearLine(b, from.x, from.y, x, y) || !walkable(b.field[y * 11 + x])) return false;
  b.field[y * 11 + x] = a.field;
  view.draw();
  return true;
}

/** The foe a missile from member `caster` flies to, the way `d`, or -1. */
const missileFoe = (g: U4Game, caster: number, d: Dir): number => missilePath(g, caster, d).foe;

/**
 * C_6466: Magic Missile, Fireball, Iceball, Kill - a missile from the caster the way asked, to the first foe in
 * its line ("Failed!" for none), struck for its damage: Magic Missile 16-31 and 48-63 (a roll under 64 with 16's bit),
 * Fireball under 128 with 24's bits, Iceball under 224 with 32's, Kill 232 (both versions alike). The bar starts on a
 * way with a foe in line. Its bolt (`tile`, C_6466's hit_tile: 0x4D, 0x4F, 0x4E, 0x8C) flown square by square and
 * shown on the foe as it strikes.
 */
const missile = (tile: number, damage: (roll: number) => number): Handler => ({
  refuse: combatOnly,
  ask: (g, view, caster) =>
    rangedU5(g)
      ? aimSpell(g, view, caster)
      : askWay(g, view, 'Dir', (['N', 'E', 'S', 'W'] as Dir[]).find((d) => missileFoe(g, caster, d) >= 0) ?? 'N'),
  run: async (g, view, caster, d) => {
    const { squares, foe } = aimed(d) ? aimedPath(g, caster, d.at) : missilePath(g, caster, d as Dir);
    const fv = fightView(view);
    await fly(g, fv, squares, tile);
    if (foe < 0) {
      fv.show?.clear();
      return false;
    }
    await strikeShown(g, fv, foe, caster, damage(g.random(0, 255)), tile, true);
    view.draw();
    return true;
  },
});

/** A foe frightened (Tremor, Undead): its hit points down to the fleeing 23 - never up (both versions raised a weaker one). */
function frighten(f: Foe): void {
  f.hp = Math.min(f.hp, FLEEING - 1);
}

/**
 * SPL_Sleep: every foe but the undead and the Balron asleep where the roll is its hit points or more (the Apple's); in
 * Enhanced each pulsed as it falls asleep (fightShow.ts).
 */
async function sleep(g: U4Game, view: MagicView): Promise<boolean> {
  const slept: [number, number][] = [];
  for (const f of g.battle!.foes)
    if (f && !UNDEAD.has(f.base) && f.base !== BALRON && g.random(0, 255) >= f.hp) {
      f.asleep = true;
      slept.push([f.x, f.y]);
    }
  await sleptShown(g, view, slept);
  return true;
}

/**
 * SPL_Tremor (the Apple's spell_tremor): each foe under 192 hit points, Lord British spared - half the time struck for
 * 255, a quarter of the time frightened.
 */
async function tremor(g: U4Game, view: MagicView, caster: number): Promise<boolean> {
  const b = g.battle!;
  await shaken(g); // SPL_Tremor's shakefx, before the foes are struck
  for (let i = 15; i >= 0; i--) {
    const f = b.foes[i];
    if (!f || f.base === LORD_BRITISH || f.hp >= 192) continue;
    const r = g.random(0, 255);
    if (r & 0x80)
      await strikeShown(g, fightView(view), i, caster, 0xff, 0x4f, true); // SPL_Tremor's 0x4F on each
    else if ((r & 1) === 0) frighten(f);
  }
  view.draw();
  return true;
}

/** SPL_Undead: each of the undead, half the time, frightened. */
function undead(g: U4Game): boolean {
  for (const f of g.battle!.foes) if (f && UNDEAD.has(f.base) && (g.random(0, 255) & 0x80) === 0) frighten(f);
  return true;
}

/** "Energy type?": poison, lightning, fire or sleep (P, L, F, S), the field's tile. */
async function askField(g: U4Game, view: MagicView): Promise<number | null> {
  const items: Item[] = ['Poison', 'Lightning', 'Fire', 'Sleep'].map((label) => ({ label, key: label.charCodeAt(0) }));
  const at = await chooseInPlay(g, g.data.exe.magic.lines.energyType.replace(/\?$/, ''), items, 0);
  view.draw();
  return at < 0 ? null : 0x44 + at;
}

/** SPL_Energy: in a fight, the field asked laid beside the caster the way asked, on ground one may stand on. */
function energy(g: U4Game, view: MagicView, caster: number, a: { field: number; d: Dir }): boolean {
  // Below: the field laid on the cell ahead if it is bare; else "Failed!" with nothing laid (the Apple's; the PC laid it
  // over whatever stood there and said Failed!).
  if (inDungeon(g)) {
    if (ahead(g) !== 0) return false;
    const [x, y] = stepFrom(g.s.x, g.s.y, g.s.facing);
    setCell(g, g.s.z, x, y, 0xa0 | (a.field & 3));
    return true;
  }
  const b = g.battle!;
  const i = besideInFight(g, caster, a.d);
  if (i === null || !walkable(b.field[i])) return false;
  b.field[i] = a.field;
  view.draw();
  return true;
}

/** SPL_Open: the chest underfoot, every trap evaded (C_722F(-1)); in a fight the chest under the caster (C_7337). */
function open(g: U4Game, view: MagicView, caster: number): boolean {
  const say = (t: string): void => view.say(t);
  const b = g.battle;
  if (!b) {
    openChest(g, -1, say);
    return true;
  }
  if (chestInFight(g, caster, say)) view.draw();
  return true;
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
    run: (g, view, caster, d) => {
      const done = dispel(g, view, caster, d as Dir);
      if (done) void playEffect(g, 'dispel');
      return done;
    },
  },
  /* E Energy */ {
    refuse: (g) => (inFight(g) || inDungeon(g) ? null : 'failed'),
    ask: async (g, view, caster) => {
      const field = await askField(g, view);
      if (field === null) return null;
      if (inDungeon(g)) return { field, d: 'N' };
      if (rangedU5(g)) {
        const a = await aimSpell(g, view, caster);
        return a && { field, at: a.at };
      }
      const d = await askWay(g, view, 'Dir');
      return d && { field, d };
    },
    run: (g, view, caster, a) => {
      const done = aimed(a)
        ? energyAt(g, view, caster, a as { field: number; at: [number, number] })
        : energy(g, view, caster, a as { field: number; d: Dir });
      if (done) void playEffect(g, 'energyField');
      return done;
    },
  },
  /* F Fireball */ missile(0x4f, (r) => (r % 128) | 24),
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
  /* I Iceball */ missile(0x4e, (r) => (r % 224) | 32),
  /* J Jinx */ aura('J'),
  /* K Kill */ missile(0x8c, () => 232),
  /* L Light */ { refuse: dungeonOnly, run: (g) => (light(g), true) },
  /* M Magic Missile */ missile(0x4d, (r) => (r % 64) | 16),
  /* N Negate */ aura('N'),
  /* O Open */ {
    // Story's question before a town's own chest would lose an Eighth (virtue.ts keepsEighth), as Get's (play.ts):
    // No, the cast backed out of ('unasked'), nothing spent.
    ask: async (g) => (!g.battle && chestUnder(g) === 'map' && !(await keepsEighth(g, chestRisk(g))) ? null : 0),
    run: open,
  },
  /* P Protection */ aura('P'),
  /* Q Quickness */ aura('Q'),
  /* R Resurrect */ mend('D', (g) => (inFight(g) ? 'failed' : null)),
  /* S Sleep */ { refuse: combatOnly, run: sleep },
  /* T Tremor */ { refuse: combatOnly, run: tremor },
  /* U Undead */ { refuse: combatOnly, run: undead },
  /* V View */ {
    refuse: (g) => (inFight(g) ? 'failed' : null),
    // SPL_View: Peer's map (C_C403), no gem spent.
    run: async (_g, view) => {
      await view.vision?.();
      return true;
    },
  },
  /* W Winds */ {
    refuse: outdoorsOnly,
    ask: (g, view) => askWay(g, view, g.data.exe.magic.lines.fromDir.replace(/:$/, '')),
    run: (_g, view, _caster, d) => {
      view.setWind?.(WIND[d as Dir]);
      return true;
    },
  },
  /* X X-it */ { refuse: dungeonOnly, run: (g) => ((g.s.z = -1), true) },
  /* Y Y-up */ { refuse: dungeonOnly, run: (g, view) => climbSpell(g, view, -1) },
  /* Z Z-down */ { refuse: dungeonOnly, run: (g, view) => climbSpell(g, view, 1) },
];

/**
 * CMD_Cast from the spell on, member `caster` casting `spell` (on `given`, a member already chosen, where it asks who):
 * its name said; "None left!" with none mixed; the
 * mixture spent and "M.P. too low!" with too little magic; refused where it will not work, both paid in Classic (in
 * Story and Modern nothing spent, 'backed'); its question;
 * both paid (C_63B4), "Failed!" under Negate; its effect. 'unasked' where its question was backed out of (B): nothing
 * spent, the spells to be offered again (B one level back: castBy).
 */
export async function castSpell(
  g: U4Game,
  view: MagicView,
  caster: number,
  spell: number,
  given?: number | Dir | (() => Promise<Dir | null>),
): Promise<'cast' | 'backed' | 'unasked'> {
  const s = g.s;
  const m = s.members[caster];
  const exe = g.data.exe;
  const l = exe.magic.lines;
  const h = HANDLERS[spell];
  const since = logMark(g);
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
  // Story and Modern refuse a spell for its place before anything is spent, the turn too (the owner's).
  if (refused && g.options.rules !== 'classic') {
    if (refused !== 'failed') view.say(l[refused]);
    else failed(g, view);
    return 'backed';
  }
  if (refused) {
    pay();
    if (refused !== 'failed') view.say(l[refused]);
    failed(g, view);
    return 'cast';
  }
  // `given`: whom the spell is for, already chosen (shortcutCasts: A's menu's Cast (Heal), Cast (Cure)) - not asked.
  // Or a question of the caller's own (Cast (Dispel): only the ways to a field).
  const asks = typeof given === 'function';
  const answer = asks ? await given() : given !== undefined ? given : h.ask ? await h.ask(g, view, caster) : null;
  if ((h.ask || asks) && answer === null) return 'unasked';
  pay();
  await playEffect(g, 'castNotes', cost); // C_63B4: sound(10, the cost), then the warble flashed
  await warble(g, 'warble', 0x60 + spell);
  if (auraIs(g, 'N') || !(await h.run(g, view, caster, answer))) failed(g, view);
  else firsts(g, view, spell, caster, answer, since);
  view.panel();
  return 'cast';
}

/**
 * A spell cast that worked, in the new model (karma/engine.ts, every mode): the spell first cast; Cure and Heal first
 * cast on another member; a companion first raised - the cast's words, said since `since` (logMark), tinted.
 */
function firsts(g: U4Game, view: MagicView, spell: number, caster: number, on: unknown, since: number): void {
  const say = (t: string): void => view.say(t);
  paid(g, `a:spell:${spell}`, say, since);
  const other = typeof on === 'number' && on !== caster;
  if (spell === CURE && other) paid(g, 'a:curedOther', say, since);
  if (spell === HEAL && other) paid(g, 'a:healedOther', say, since);
  if (spell === RESURRECT) paid(g, 'a:raised', say, since);
}

/**
 * What each member's row shows while the caster is chosen, or the Commands menu's bar is on Cast or Mix (watchMana): their
 * magic in the hit points' place, as Ultima V's panel shows mana (frame.ts) - in Enhanced over the most their class and
 * intelligence hold ("50/60"), in 1985's panel "M:50"; a dash, grey, for one whose class holds none.
 */
export function magicMarks(g: U4Game): (i: number) => { text: string; colour: number } | null {
  return (i) => {
    const m = g.s.members[i];
    if (i >= g.s.size) return null;
    const cap = manaCap(m.cls, m.int);
    if (!cap) return { text: enhanced(g) ? '-' : 'M: -', colour: Colour.darkGray };
    return { text: enhanced(g) ? `${m.mp}/${cap}` : `M:${String(m.mp).padStart(2)}`, colour: Colour.mana };
  };
}

/**
 * While a Commands menu is up, its bar on the line `isMagic` names (Cast, Mix): the panel shows each member's magic
 * (magicMarks) and, in Enhanced, the box's top border says Mana, as Ultima V's command menu does (offers.ts); off it,
 * the hit points again. Chains the menu's earlier watcher; the function given back ends it, the panel put back. (As
 * ztats.ts watchXp shows experience on Ztats.)
 */
export function watchMana(g: U4Game, panel: (weigh?: (m: number) => Mark | null) => void, isMagic: (at: number) => boolean): () => void {
  const was = g.choiceWatch;
  let shown = false;
  g.choiceWatch = (at, title) => {
    const on = title === 'Commands' && isMagic(at);
    // Off it: the panel put back before the earlier watchers draw theirs (the XP on Ztats), and drawn after theirs on it.
    if (shown && !on) {
      shown = false;
      panel();
      if (enhanced(g)) clearBoxTitle(g);
    }
    was?.(at, title);
    if (!on) return;
    shown = true;
    panel(magicMarks(g));
    if (enhanced(g)) boxTitle(g, 'Mana');
  };
  return () => {
    g.choiceWatch = was;
    if (!shown) return;
    shown = false;
    panel();
    if (enhanced(g)) clearBoxTitle(g);
  };
}

/** How many spells member `i` could cast now: a mixture of it and the magic for it. */
/** A spell the moment calls for, cast from A's menu without further asking: who casts it, and on whom (or no one). */
export interface Shortcut {
  spell: number;
  caster: number;
  on: number | null;
  label: string;
}

const [CURE, HEAL, LIGHT, WINDS] = [2, 7, 11, 22];

/**
 * The spells the moment calls for, out of a fight (Ultima V's magic.ts shortcutCasts, the ultima3 port's; the owner's,
 * 2026-11-27), each where someone can cast it - its mixture mixed, their magic enough, awake: a heal while anyone is
 * hurt, for the one worst off; a cure while anyone is poisoned, likewise; a light in a dungeon's dark; winds aloft in
 * the balloon. The caster the
 * one of the most magic. Named as Ultima V's lines are, "Cast (Heal)".
 */
export function shortcutCasts(g: U4Game): Shortcut[] {
  const s = g.s;
  const exe = g.data.exe;
  if (inFight(g)) return [];
  const caster = (spell: number): number => {
    let best = -1;
    for (let i = 0; i < s.size; i++)
      if (
        conscious(g, i) &&
        s.mixtures[spell] > 0 &&
        s.members[i].mp >= exe.spellMp[spell] &&
        (best < 0 || s.members[i].mp > s.members[best].mp)
      )
        best = i;
    return best;
  };
  const worst = (needs: (i: number) => boolean): number => {
    let at = -1;
    const ratio = (i: number): number => s.members[i].hp / Math.max(1, s.members[i].maxHp);
    for (let i = 0; i < s.size; i++) if (needs(i) && (at < 0 || ratio(i) < ratio(at))) at = i;
    return at;
  };
  const out: Shortcut[] = [];
  const offer = (spell: number, on: number | null): void => {
    const by = caster(spell);
    if (by >= 0) out.push({ spell, caster: by, on, label: `Cast (${exe.spellNames[spell]})` });
  };
  const hurt = worst((i) => alive(g, i) && s.members[i].hp < s.members[i].maxHp);
  if (hurt >= 0) offer(HEAL, hurt);
  const poisoned = worst((i) => s.members[i].status === 'P');
  if (poisoned >= 0) offer(CURE, poisoned);
  if (inDungeon(g) && s.flying === 0) offer(LIGHT, null);
  // Aloft in the balloon in Britannia, Winds to steer it (playtest F30): the way asked as the spell asks it.
  if (s.location === 0 && s.transport === BALLOON && s.flying) offer(WINDS, null);
  return out;
}

const DISPEL = 3;
const WAYS: readonly Dir[] = ['N', 'E', 'S', 'W'];

/**
 * The ways to a field Dispel would take, cast now: beside the party in Britannia or a town, beside member `member` in a
 * fight; below ground the cell ahead ('N': Dispel there asks no way).
 */
export function fieldWays(g: U4Game, member = -1): Dir[] {
  const s = g.s;
  if (inFight(g))
    return member < 0 || !g.battle!.party[member] ? [] : WAYS.filter((d) => isField(g.battle!.field[besideInFight(g, member, d) ?? -1]));
  if (inDungeon(g)) return (ahead(g) & 0xf0) === 0xa0 ? ['N'] : [];
  const town = g.town;
  return WAYS.filter((d) => {
    const [x, y] = [s.x + STEP[d][0], s.y + STEP[d][1]];
    if (town) return x >= 0 && y >= 0 && x <= 31 && y <= 31 && isField(town.map[y * 32 + x]);
    return isField(g.world[byte(y) * 256 + byte(x)]);
  });
}

/** A's menu's Cast (Dispel): who casts it, the ways to the fields, and whether it can be cast (else why not). */
export interface DispelLine {
  label: string;
  caster: number;
  ways: Dir[];
  enabled: boolean;
  note?: string;
}

/**
 * Cast (Dispel) for A's menu (the owner's, 2026-12-14), where a field lies beside (fieldWays); null where none does. In
 * a fight member `member` casts it; out of one, the member awake with the most magic. Grey, its note saying why, where
 * none is mixed or no one awake has the magic for it.
 */
export function dispelLine(g: U4Game, member = -1): DispelLine | null {
  const ways = fieldWays(g, member);
  if (!ways.length) return null;
  const s = g.s;
  const exe = g.data.exe;
  const label = `Cast (${exe.spellNames[DISPEL]})`;
  const able = (i: number): boolean => i >= 0 && conscious(g, i) && s.members[i].mp >= exe.spellMp[DISPEL];
  let caster = -1;
  if (inFight(g)) caster = able(member) ? member : -1;
  else for (let i = 0; i < s.size; i++) if (able(i) && (caster < 0 || s.members[i].mp > s.members[caster].mp)) caster = i;
  if (s.mixtures[DISPEL] === 0) return { label, caster, ways, enabled: false, note: exe.magic.lines.noneLeft };
  if (caster < 0) return { label, caster, ways, enabled: false, note: exe.magic.lines.mpTooLow };
  return { label, caster, ways, enabled: true };
}

/** Cast (Dispel) chosen: "Cast Spell!", and Dispel by its caster - the way to a lone field taken, else asked among theirs. */
export function castDispel(g: U4Game, view: MagicView, line: DispelLine): Promise<'cast' | 'backed' | 'unasked'> {
  view.say(g.data.exe.magic.lines.castSpell);
  const [first] = line.ways;
  const given = line.ways.length === 1 ? first : () => askWay(g, view, 'Dispel', first, line.ways);
  return castSpell(g, view, line.caster, DISPEL, given);
}

/** A shortcut cast (shortcutCasts): "Cast Spell!", and the spell by its caster on its member, nothing asked. */
export async function castShortcut(g: U4Game, view: MagicView, sc: Shortcut): Promise<boolean> {
  view.say(g.data.exe.magic.lines.castSpell);
  const cast = await castSpell(g, view, sc.caster, sc.spell, sc.on ?? undefined);
  return cast === 'cast';
}

function ready(g: U4Game, i: number): number {
  const exe = g.data.exe;
  return exe.spellMp.filter((cost, sp) => g.s.mixtures[sp] > 0 && g.s.members[i].mp >= cost).length;
}

/**
 * CMD_Cast out of a fight: "Cast Spell!", who casts ("Player:" - their magic on the panel, the bar on the one with
 * the most they could cast; asked only where more than one could cast), "Disabled!" for one asleep, the spell, the
 * cast. False where nothing was cast (B) - or, asked from a Commands menu (`fromMenu`), BACK where B was pressed at the
 * caster (or, the caster unasked, at the spells): that menu again. B at the spells goes back to a caster asked for.
 */
export function castCommand(g: U4Game, view: MagicView): Promise<boolean>;
export function castCommand(g: U4Game, view: MagicView, fromMenu: boolean): Promise<boolean | Back>;
export async function castCommand(g: U4Game, view: MagicView, fromMenu = false): Promise<boolean | Back> {
  const s = g.s;
  const exe = g.data.exe;
  // Asked from a menu, named once its first question is answered (the caster, or for a party of one the spell), so B
  // there leaves the log as it was.
  let named = false;
  const name = (): void => {
    if (!named) view.say(exe.magic.lines.castSpell);
    named = true;
  };
  if (!fromMenu) name();
  const out = fromMenu ? BACK : false;
  let best = 0;
  for (let i = 1; i < s.size; i++) if (conscious(g, i) && (!conscious(g, best) || ready(g, i) > ready(g, best))) best = i;
  // The only one with a spell to cast now is the caster unasked (Ultima V's whoActs; the owner's, 2026-12-09): B at
  // their spells then leaves the command, as for a party of one.
  const castable = Array.from({ length: s.size }, (_, i) => i).filter((i) => conscious(g, i) && ready(g, i) > 0);
  const unasked = s.size > 1 && castable.length === 1;
  for (;;) {
    let caster = unasked ? castable[0] : 0;
    if (s.size > 1 && !unasked) {
      // On the party panel, each member's magic in their hit points' place (memberPick.ts).
      caster = await pickMember(g, (w) => view.panel(w), exe.magic.lines.player.replace(/:$/, ''), { start: best, weigh: magicMarks(g) });
      if (caster < 0) return out;
      name();
    }
    if (!conscious(g, caster)) {
      name();
      view.say(exe.magic.lines.disabled);
      return true;
    }
    const cast = await castBy(g, view, caster, name);
    if (cast !== BACK) return cast;
    if (s.size < 2 || unasked) return out;
    best = caster; // back to the caster, the bar where it was
  }
}

/** A fight's view as a spell's. */
const inFightView = (view: CombatView): MagicView => ({
  say: (t) => view.say(t),
  panel: () => view.panel(),
  draw: () => view.draw(),
  idle: () => view.idle(),
  show: view.show,
});

/** Cast (Dispel) on member `i`'s Commands menu in a fight: their turn spent once it is cast; else the menu again. */
export async function dispelInFightLine(g: U4Game, view: CombatView, i: number): Promise<boolean | Back> {
  const dl = dispelLine(g, i);
  return dl?.enabled && (await castDispel(g, inFightView(view), dl)) === 'cast' ? true : BACK;
}

/**
 * CMD_Cast in a fight (COM_main's C, the Commands menu's Cast, and Y: the owner's): the member whose turn it is casts.
 * False where nothing was cast (B): the turn not spent - or, asked from the Commands menu (`fromMenu`), BACK where B
 * left the spells: that menu again.
 */
export function castInFight(g: U4Game, view: CombatView, i: number): Promise<boolean>;
export function castInFight(g: U4Game, view: CombatView, i: number, fromMenu: boolean): Promise<boolean | Back>;
export async function castInFight(g: U4Game, view: CombatView, i: number, fromMenu = false): Promise<boolean | Back> {
  const mview = inFightView(view);
  // From the Commands menu, named once a spell is taken: B at the spells leaves the log as it was.
  const name = (): void => mview.say(g.data.exe.magic.lines.castSpell);
  if (!fromMenu) name();
  g.casting = true; // Y chooses in the spell's own lists (menu.ts), as the button that began it
  try {
    const cast = await castBy(g, mview, i, fromMenu ? name : undefined);
    return cast === BACK && !fromMenu ? false : cast;
  } finally {
    g.casting = false;
  }
}

/**
 * The spell chosen by `caster` (their last the bar's first place) and cast: true where it was, false where it was not
 * (refused, nothing spent), BACK where B left the spells. B at the spell's own question offers the spells again, the
 * bar on that spell (B one level back). `named`, once, as the first spell is taken: the command's name held back by
 * a Commands menu (castCommand, castInFight).
 */
export async function castBy(g: U4Game, view: MagicView, caster: number, named?: () => void): Promise<boolean | Back> {
  let start = g.lastSpell.get(caster) ?? -1;
  for (;;) {
    const spell = await chooseSpell(g, view, caster, start);
    if (spell < 0) return BACK;
    named?.();
    named = undefined;
    const cast = await castSpell(g, view, caster, spell);
    if (cast !== 'unasked') return cast === 'cast';
    start = spell;
  }
}
