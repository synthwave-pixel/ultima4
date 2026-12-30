/**
 * use.ts
 *
 * Use (U4_USE.C): the thing named and what it does where it is used - the bell rung, the book read and the candle lit
 * at the Abyss's mouth, in that order (C_0487, C_04C0, C_0501: the way into the Abyss, abyss.ts); the horn sounded in
 * Britannia, ten turns that keep the Isle of Deeds' daemons away (C_0553, C_27D9); the wheel mounted on a whole ship
 * (C_058C: its hull 99); the skull held aloft - every creature about gone, every virtue down 5 (C_05CE) - or cast into
 * the Abyss from its mouth, every virtue up 10; the stones and the key with no place to be used outside a dungeon.
 * Elsewhere "Hmm...No effect!". Every line and word is AVATAR.EXE's (itemText.ts).
 *
 * The port's: 1985's typed word becomes a list of what the party holds, a line for each (D_0434's words), B using
 * nothing; the skull's line says it costs karma ("Skull!", as Ultima V's port marks such lines). The owner's rules
 * (docs/fixing-1985.md, "Items"): the Apple II's design - the skull held aloft is kept (the PC lost it); the bugs
 * fixed - the stones' line alone outside a dungeon (the PC fell on into the altar room's question), the skull's karma
 * at the Abyss (the Apple's wrote it past the virtues), and in a fight only the fight's foes and Britannia's creatures
 * gone (the PC's took every thing on the map, the party's ship and balloon among them). Plans to come: the stones on a
 * dungeon's altars and in its altar rooms (C_0311, C_01E1: plan 7), on the Abyss's altars (abyss.ts abyssAltar, plan 9c).
 */

import { QUEST_WEIGHT, questXp } from './questXp.ts';
import type { Item } from '../../game/menu.ts';
import { BACK, chooseInPlay, type Back } from './playList.ts';
import type { Usable } from '../data/itemText.ts';
import { setAura } from './aura.ts';
import { routDaemons } from './hornRout.ts';
import type { U4Game } from './game.ts';
import { playEffect } from '../audio/effects.ts';
import { ITEM, KEY_COLOURS } from './search.ts';
import { deed, keepsEighth, lowers } from './virtue.ts';
import { cell, setCell } from './dungeon.ts';
import { ABYSS_MOUTH, abyssAltar, atMouth, onAbyssAltar, USED } from './abyss.ts';
import { colourFlash, flashAfter, shakeAfter, soundAfter } from './sounding.ts';
import { PRINCIPLE_FLASH, SKULL_FLASH, spoken } from './questShow.ts';
import { atRiskAll, movedSince, movesMark, pay, skullAloft, skullCast, wrong } from './karma/engine.ts';
import { logMark, tintSince } from './karma/tint.ts';

/** What Use needs of the screen: the log, the party panel, the view. */
export interface UseView {
  say(text: string): void;
  panel(): void;
  draw(): void;
  /** The Pause menu, where the screen has one: the Codex's chamber opens it from its menus (codex.ts). */
  pause?(): Promise<unknown>;
}

export { ABYSS_MOUTH };
/** The horn's ten turns (spell_cnt). */
const HORN_TURNS = 10;
const SHIP_LAST = 0x13;
const HULL_WHOLE = 50;
const HULL_WHEEL = 99;
const LORD_BRITISH = 0x5e;
/** Britannia's creatures, slots 0-7 (8-31 are its vehicles, the chests after: slots.ts). */
const CREATURES = 8;

const has = (g: U4Game, bit: number): boolean => (g.s.items & (1 << bit)) !== 0;
const atAbyss = (g: U4Game): boolean => atMouth(g);
const bits = (n: number): number => [...n.toString(2)].filter((c) => c === '1').length;

/** How many of each the party holds: the stones, the key's parts; one or none of the rest. */
function count(g: U4Game, what: Usable): number {
  const s = g.s;
  if (what === 'stones') return bits(s.stones);
  if (what === 'key') return bits(s.items & ((1 << ITEM.keyC) | (1 << ITEM.keyL) | (1 << ITEM.keyT)));
  return has(g, ITEM[what]) ? 1 : 0;
}

/**
 * The Use list: a line for each thing held, in D_0434's order, by its word (the plural, where it has one and more
 * than one is held); the skull's marked where it costs karma.
 */
export function held(g: U4Game): { what: Usable; word: string; label: string }[] {
  const out: { what: Usable; word: string; label: string }[] = [];
  for (const { word, what } of g.data.exe.items.use.words) {
    const n = count(g, what);
    const was = out.find((o) => o.what === what);
    if (n === 0 || (was && n === 1)) continue;
    const line = { what, word, label: `${word.charAt(0).toUpperCase()}${word.slice(1)}${what === 'skull' && !atAbyss(g) ? '!' : ''}` };
    if (was) Object.assign(was, line);
    else out.push(line);
  }
  return out;
}

/**
 * CMD_Use: "Use which item:" and the list of what is held; the thing used. False where the list is left (B: nothing
 * used, no turn); true otherwise, "None owned!" where nothing is held.
 */
export function useCommand(g: U4Game, view: UseView): Promise<boolean>;
export function useCommand(g: U4Game, view: UseView, fromMenu: boolean): Promise<boolean | Back>;
export async function useCommand(g: U4Game, view: UseView, fromMenu = false): Promise<boolean | Back> {
  const l = g.data.exe.items.use.lines;
  const things = held(g);
  if (things.length === 0) {
    view.say(l.which);
    view.say(l.noneOwned);
    return true;
  }
  const lines: Item[] = things.map((t) => ({ label: t.label }));
  const i = await chooseInPlay(g, l.which.replace(/:$/, ''), lines, 0); // a box low in the view (playList.ts)
  view.draw();
  // B: nothing used - or, asked from a Commands menu, that menu again (B one level back: playList.ts).
  if (i < 0) return fromMenu ? BACK : false;
  // Story asks before the skull held aloft would lose an Eighth (decision 5): No uses nothing, no turn.
  if (things[i].what === 'skull' && !atAbyss(g) && !(await keepsEighth(g, aloftRisk(g)))) {
    view.draw();
    return false;
  }
  view.say(`${l.which} ${things[i].word}`);
  await useItem(g, view, things[i].what);
  view.panel();
  view.draw();
  return true;
}

/**
 * A line of A's naming the thing: as U and its word typed - said so, then used. "Use stones" on an altar of the Abyss
 * (C_0311); "Use Bell", "Use Book", "Use Candle" at its mouth (the owner's, 2026-12-14: abyss.ts toUseAtMouth).
 */
export async function useNamed(g: U4Game, view: UseView, what: Usable): Promise<void> {
  const thing = held(g).find((t) => t.what === what);
  if (!thing) return;
  view.say(`${g.data.exe.items.use.lines.which} ${thing.word}`);
  await useItem(g, view, what);
  view.panel();
  view.draw();
}

/** A's "Use stones" on an altar of the Abyss (useNamed). */
export const useStones = (g: U4Game, view: UseView): Promise<void> => useNamed(g, view, 'stones');

/** D_0434's routines: `what` used. */
export async function useItem(g: U4Game, view: UseView, what: Usable): Promise<void> {
  const s = g.s;
  const l = g.data.exe.items.use.lines;
  const say = (t: string): void => view.say(t);
  const noEffect = (): void => say(l.noEffect);
  if (what === 'stones' && g.inDungeon) {
    // C_0311 below: in an altar room, the key (C_01E1); on a corridor's altar, the Abyss's alone (abyss.ts).
    if (g.battle?.room) return altarRoomKey(g, view);
    if (onAbyssAltar(g)) return abyssAltar(g, view);
    noEffect();
  } else if (what === 'stones' || what === 'key') {
    // C_0311, C_044C: no place for the stones outside a dungeon; the key's, the Codex's (plan 9d).
    say(l.noPlace);
  } else if (what === 'bell' || what === 'book' || what === 'candle') {
    // C_0487, C_04C0, C_0501: at the Abyss's mouth, each after the one before it.
    const before = what === 'book' ? USED.bell : what === 'candle' ? USED.book : -1;
    if (!atAbyss(g) || (before >= 0 && !has(g, before))) return noEffect();
    s.items |= 1 << USED[what];
    // Each with a sound of its own, flashed in Enhanced in the colour the Codex's finale gives its principle; its line
    // the dialog box's in Dialog Play (the owner's, 2026-12-14).
    void playEffect(g, RITE_SOUNDS[what]);
    colourFlash(g, PRINCIPLE_FLASH[what], true);
    await spoken(g, view, l[what]);
    if (what === 'candle') soundAfter(g, 'tremor'); // the Earth trembles: sound(6), shakefx
    if (what === 'candle') shakeAfter(g);
  } else if (what === 'horn') {
    // C_0553: in Britannia, the horn's ten turns (spell_sta 1).
    if (s.location !== 0) return noEffect();
    say(l.horn);
    void playEffect(g, 'hornBlown');
    // Flashed in Courage's colour in Enhanced, the Bell's (the owner's, 2026-12-14); and in the valley of the Shrine of
    // Humility, its daemons driven off (hornRout.ts: Story and Modern).
    colourFlash(g, PRINCIPLE_FLASH.bell, true);
    setAura(g, 'H', HORN_TURNS);
    if (routDaemons(g)) say('The daemons flee!');
  } else if (what === 'wheel') {
    // C_058C: aboard ship in Britannia, its hull whole.
    if (s.location !== 0 || s.transport > SHIP_LAST || s.hull !== HULL_WHOLE) return noEffect();
    say(l.wheel);
    void playEffect(g, 'wheelMounted');
    s.hull = HULL_WHEEL;
  } else await skull(g, view);
}

/** The bell's, book's and candle's sounds at the Abyss's mouth (the owner's, 2026-12-14; 1985's were silent). */
const RITE_SOUNDS = { bell: 'bellRung', book: 'bookRead', candle: 'candleLit' } as const;

/** C_05CE's three shakes, each to the tremor, the view flashed (Gra_09) between them. */
function skullShakes(g: U4Game): void {
  for (let k = 0; k < 3; k++) {
    if (k > 0) flashAfter(g, SKULL_FLASH);
    soundAfter(g, 'tremor');
    shakeAfter(g);
  }
}

/** Jude's promise (Minoc's record 6: Yes to his question, the word paid) to cast the skull away. */
const JUDE = 'w:9.6';
const promised = (g: U4Game): boolean => g.karma.done.includes(JUDE);
/** Jude's promise broken (karma/engine.ts wrong): its once-only key. */
const BROKEN = 'judeBroken';

/**
 * The Eighths the skull held aloft would lose, in the live system: Classic's column, or the new model's mark and, the
 * promise made, Jude's promise broken, landing together (karma/engine.ts atRiskAll).
 */
function aloftRisk(g: U4Game): number[] {
  if (g.options.rules === 'classic') return lowers(g, 'skullAloft');
  return atRiskAll(g, promised(g) ? [['mark'], ['judeBroken', BROKEN]] : [['mark']]);
}

/**
 * C_05CE: at the Abyss's mouth the skull cast in, every virtue up 10, gone for good; anywhere else held aloft, every
 * creature about gone - a fight's foes, Britannia's creatures, a town's people - all but Lord British, every virtue
 * down 5, the skull kept (the Apple II's).
 */
async function skull(g: U4Game, view: UseView): Promise<void> {
  const s = g.s;
  const l = g.data.exe.items.use.lines;
  const say = (t: string): void => view.say(t);
  const since = logMark(g);
  const before = movesMark(g);
  if (atAbyss(g)) {
    await spoken(g, view, l.skullCast);
    soundAfter(g, 'skullCast');
    skullShakes(g); // sound(6) and shakefx three times, the view flashed between (C_05CE)
    s.items = (s.items | (1 << ITEM.castSkull)) & ~(1 << ITEM.skull);
    deed(g, 'skullCast', say);
    // The new model (karma/engine.ts): the mark lifted, the deed of it; Jude's promise kept, made and never broken.
    skullCast(g, say);
    if (promised(g) && !g.karma.done.includes(`x:${BROKEN}`)) pay(g, 'a:judeKept', say);
    tintSince(g, since, movedSince(g, before));
    return;
  }
  await spoken(g, view, l.skullAloft);
  skullShakes(g);
  const b = g.battle;
  if (b) {
    b.foes.forEach((f, i) => void (f && f.base !== LORD_BRITISH && (b.foes[i] = null)));
    b.skulled = true; // a fight the skull ended: no victory of the new model's (combat.ts endFight, roomLeft)
  }
  const n = g.monsters;
  // Below ground every slot is a creature's, and each one's mark in its cell goes with it (B4: 1985 left the marks,
  // the creatures standing where they were and fought when met).
  if (g.inDungeon)
    for (let i = 31; i >= 0; i--) {
      if (!n.tile[i]) continue;
      const z = n.movement[i];
      setCell(g, z, n.x[i], n.y[i], cell(g, z, n.x[i], n.y[i]) & 0xf0);
      [n.tile[i], n.baseTile[i], n.x[i], n.y[i], n.movement[i]] = [0, 0, 0, 0, 0];
    }
  for (let i = (g.town ? n.baseTile.length : CREATURES) - 1; i >= 0; i--)
    if (n.baseTile[i] !== LORD_BRITISH) [n.tile[i], n.baseTile[i], n.movement[i], n.talk[i]] = [0, 0, 0, 0];
  deed(g, 'skullAloft', say);
  // The new model (karma/engine.ts): the skull's mark, once ever; Jude's promise, made, broken (once).
  skullAloft(g, say);
  if (promised(g)) wrong(g, 'judeBroken', BROKEN, say);
  tintSince(g, since, movedSince(g, before));
}

/**
 * C_01E1: the stones Used in an altar room by the member on its middle square (5,5): "There are holes for 4 stones.
 * What colors:", four stones asked (1985's typed colours, the port's menus of the stones held, one put in gone from the
 * next, so "Already used!" cannot be asked for; with fewer than four held, the menu after the last "None owned!" as
 * 1985's colour not held), and for the room's four (D_010E) the part of the Three
 * Part Key not yet held: "Thou doth find one third of the Three Part Key!" - else "Hmm...No effect!". B at a stone
 * leaves it, as 1985's empty answer did, saying nothing.
 */
async function altarRoomKey(g: U4Game, view: UseView): Promise<void> {
  const s = g.s;
  const b = g.battle!;
  const l = g.data.exe.items.use.lines;
  const w = g.data.exe.dungeon.lines;
  const at = b.party[b.turn];
  const altar = b.room!.altar;
  if (!at || at.x !== 5 || at.y !== 5 || altar < 0) return view.say(l.noEffect);
  view.say(w.holes);
  const colours = g.data.exe.items.stoneColours;
  let put = 0;
  for (let n = 0; n < 4; n++) {
    const held = colours.map((label, i) => ({ label, i })).filter(({ i }) => s.stones & (1 << i) && !(put & (1 << i)));
    // The stones held all put in before the fourth: C_01E1's colour not held, "None owned!" (never an empty menu).
    if (held.length === 0) return view.say(l.noneOwned);
    const k = await chooseInPlay(
      g,
      String.fromCharCode(0x41 + n),
      held.map(({ label }) => ({ label })),
      0,
    );
    view.draw();
    if (k < 0) return;
    put |= 1 << held[k].i;
  }
  const part = [ITEM.keyT, ITEM.keyL, ITEM.keyC][altar];
  // The stones put in, right or wrong, sounded as the Abyss's altars sound them (the owner's, 2026-12-13).
  if (KEY_COLOURS[altar] !== put || has(g, part)) {
    void playEffect(g, 'altarWrong');
    return view.say(l.noEffect);
  }
  void playEffect(g, 'altarRight');
  s.items |= 1 << part;
  view.say(w.keyThird);
  questXp(g, `key:${part}`, QUEST_WEIGHT.keyPart, (t) => view.say(t)); // experience for the quest (Story and Modern)
}
