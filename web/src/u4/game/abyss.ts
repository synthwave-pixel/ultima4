/**
 * abyss.ts
 *
 * The Great Stygian Abyss (plan 9c). Its mouth (location 0x18's square in Britannia, 0xE9, 0xE9): C_3FB9 lets in a
 * party holding the bell, book and candle that has rung, read and lit them there (use.ts) - else "Can't!" - and
 * C_3F03 takes it below (dungeon.ts enterDungeon, on foot only); nothing else is asked at the door (the key, the Word
 * of Passage, the party of eight and Avatarhood are the Codex's: codex.ts). Below, its eight levels are any
 * dungeon's (dungeon.ts, dungeonPlay.ts; its 64 rooms battle.ts roomIndex), read afresh on every entry (O6).
 *
 * Each level's altar (tile 0xB0) asks, when the stones are Used on it (C_0311 at location 0x18, U4_USE.C): what virtue
 * stems from the level's principles (the eighth: what virtue exists independently of them) - its own virtue - then
 * "Color:", its own stone (level z's, Party.mStones' bit z). Answered, the altar is a ladder down in the level held
 * (gone on the next entry, O6); on the eighth, the Codex (codex.ts). A wrong word or stone "Hmm...No effect!", a
 * colour not held "You have none!", an empty answer nothing; nothing is lost.
 *
 * The port's (docs/u4-endgame-audit.md section 3): A's menu offers Enter on the mouth grey, "Can't!" its note, while a
 * bit is missing, and Use first while one of the three is still to use there; on an altar of the Abyss, "Use stones"
 * first. The virtue is a menu of the eight the party knows (all, from the gypsy's reading: u4Lexicon's startingWords),
 * the stone a menu of those held (as an altar room's, use.ts altarRoomKey); B at either is 1985's empty answer -
 * nothing said, the turn spent. Keyboard input types both, matched on four letters (the Apple's, as the shrines).
 */

import { liftDungeonMap } from '../../game/dungeonMap.ts';
import { chooseTwoColumns } from '../../game/menu.ts';
import { ABYSS, here, setCell } from './dungeon.ts';
import type { U4Game } from './game.ts';
import { playEffect } from '../audio/effects.ts';
import { codexChamber, voice, voiceDone } from './codex.ts';
import { starsShown } from './codexStars.ts';
import { speechOn } from '../../game/speech.ts';
import { movedSince, movesMark, pay } from './karma/engine.ts';
import { knownInk, logMark, tintSince } from './karma/tint.ts';
import { ITEM } from './search.ts';
import { matches, readWord } from './talk.ts';
import type { UseView } from './use.ts';

/** The Abyss's mouth in Britannia (C_0487 and its fellows' 0xE9, 0xE9; AVATAR.EXE's place 24). */
export const ABYSS_MOUTH: [number, number] = [0xe9, 0xe9];
/** U4.H's ST_USE_ bits: the bell rung, the book read, the candle lit. */
export const USED = { candle: 10, book: 11, bell: 12 } as const;
const THREE = ['bell', 'book', 'candle'] as const;

const has = (g: U4Game, bit: number): boolean => (g.s.items & (1 << bit)) !== 0;

/** Whether the party stands on the mouth's square in Britannia. */
export const atMouth = (g: U4Game): boolean => g.s.location === 0 && g.s.x === ABYSS_MOUTH[0] && g.s.y === ABYSS_MOUTH[1];

/** C_3FB9's test: the bell, book and candle held, and each used at the mouth. */
export function abyssOpen(g: U4Game): boolean {
  return THREE.every((t) => has(g, ITEM[t]) && has(g, USED[t]));
}

/** At the mouth, one of the three held and not yet used there: Use goes first on A's menu. */
export function stillToUse(g: U4Game): boolean {
  return atMouth(g) && THREE.some((t) => has(g, ITEM[t]) && !has(g, USED[t]));
}

/** D_1E98[151 + v]: the virtues' names. */
const NAMES = 151;
/** The eighth level: its altar the Codex's door. */
const LAST = 7;
const ALTAR = 0xb0;
const LADDER_DOWN = 0x20;
/** C_0311's u4_gets: the virtue's 13 letters, the colour's 11. */
const VIRTUE_LETTERS = 13;
const COLOUR_LETTERS = 11;

/** Whether the party stands on an altar of the Abyss (C_0311's `tile_cur == 0xb0 && _loc == 0x18`), out of a fight. */
export const onAbyssAltar = (g: U4Game): boolean => g.s.location === ABYSS && !g.battle && (here(g) & 0xf0) === ALTAR;

/**
 * One of `words` answered: by a two-column list of the `offered` (their indexes; B none), or typed in Keyboard input and matched
 * on four letters (Escape or an empty line none). The index answered, -1 for a typed word none of them, null for none.
 * In Story and Modern the word `mark` (the level's own, where offered) is marked and the cursor starts on it (the
 * owner's, 2026-12-11: the answer is the party's to know - the virtues in the Abyss's order, the stone found for each).
 */
async function answer(
  g: U4Game,
  view: UseView,
  title: string,
  words: string[],
  offered: number[],
  letters: number,
  mark: number | null = null,
): Promise<number | null> {
  if (g.options.input !== 'controller') {
    const typed = await readWord(g, '', letters);
    if (!typed) return null;
    return words.findIndex((w) => matches(w, typed));
  }
  const at = g.options.rules === 'classic' || mark === null ? -1 : offered.indexOf(mark);
  const ink = knownInk(g);
  // A small box low in the view, two columns, as the Codex asks (the owner's, 2026-12-13): the altar in sight.
  const i = await chooseTwoColumns(
    g,
    title,
    offered.map((k, n) => (n === at && ink !== undefined ? { label: words[k], colour: ink } : { label: words[k] })),
    Math.max(0, at),
  );
  view.draw();
  if (i < 0) return null;
  view.say(words[offered[i]]);
  return offered[i];
}

/**
 * The view while the voice speaks below ground (the altars here, the Codex's chamber in 9d): the Standard look's small
 * map lifted off the log (Ultima V's lift for a prompt), and lifted again after every draw of the view - which lays it
 * back - so the whole exchange is read; the next prompt's draw lays it back.
 */
export function voiceView(g: U4Game, view: UseView): UseView {
  liftDungeonMap(g);
  return {
    ...view,
    draw: () => {
      view.draw();
      liftDungeonMap(g);
    },
  };
}

/**
 * A line the voice speaks after its narration's colon ("... rings out:", "... says:"): with the Dialog setting's Play the
 * voice's words the play area's box, up while it is answered (voiceDone puts it away), as the Codex's voice; else the
 * log's. The narration the log's, but not in Remastered, which shows who speaks without it (the owner's, 2026-12-13).
 */
async function voiceAsks(g: U4Game, view: UseView, line: string): Promise<void> {
  const at = line.indexOf(': ');
  const remastered = starsShown(g);
  if (at < 0 || (!remastered && !speechOn(g))) return view.say(line);
  const voiced = line.slice(at + 2);
  if (!speechOn(g)) return view.say(voiced);
  if (!remastered) view.say(line.slice(0, at + 1));
  await voice(g, view, voiced, false);
  liftDungeonMap(g); // the box drawn over the view drawn again, which laid the small map back over the log
}

/** C_0311 below in the Abyss, on its altar: the virtue asked, then the stone; the altar a ladder down, or the Codex. */
export async function abyssAltar(g: U4Game, use: UseView): Promise<void> {
  const s = g.s;
  const z = s.z;
  const t = g.data.exe.end.altar;
  const noEffect = g.data.exe.items.use.lines.noEffect;
  const view = voiceView(g, use);
  const question = z === LAST ? `${t.of[z]}?` : `${t.approach}${t.of[z]}?`;
  await voiceAsks(g, view, question);
  // Its principles heard (the eighth names all three: the Codex's answers among them).
  g.words.learn(g, question);
  const names = g.data.exe.names.slice(NAMES, NAMES + 8);
  const known = names.map((n, v) => (g.words.forStub(n, true) !== null ? v : -1)).filter((v) => v >= 0);
  const v = await answer(g, view, 'Virtue', names, known, VIRTUE_LETTERS, z);
  await voiceDone(g);
  if (v === null) return;
  // The stone used, right or wrong, sounded (the owner's, 2026-12-13): an orb's, a wall's; B is nothing used.
  const wrong = (line: string): void => {
    void playEffect(g, 'altarWrong');
    view.say(line);
  };
  if (v !== z) return wrong(noEffect);
  await voiceAsks(g, view, t.useStone);
  // The stone's prompt: in Remastered only where it is typed after (Keyboard input), the list's title saying it.
  if (!starsShown(g) || g.options.input !== 'controller') view.say(t.colour);
  const colours = g.data.exe.items.stoneColours;
  const held = colours.map((_, c) => c).filter((c) => s.stones & (1 << c));
  const c = await answer(g, view, t.colour.replace(/:$/, ''), colours, held, COLOUR_LETTERS, z);
  await voiceDone(g);
  if (c === null) return;
  if (c < 0) return wrong(noEffect);
  if (!(s.stones & (1 << c))) return wrong(t.none);
  if (c !== z) return wrong(noEffect);
  void playEffect(g, 'altarRight');
  // The altar of virtue z answered: its deed in the new model (karma/engine.ts; late, in no offer, but paid whenever),
  // the altar's change tinted where it moved a virtue (one not elevated).
  const before = movesMark(g);
  // What the deed says (its experience for the quest, questXp.ts) after the altar's own words.
  const after: string[] = [];
  pay(g, `d:altar:${z}`, (text) => void after.push(text));
  if (z === LAST) {
    for (const line of after) view.say(line);
    return codexChamber(g, view);
  }
  setCell(g, z, s.x, s.y, LADDER_DOWN);
  const since = logMark(g);
  view.say(t.changes);
  tintSince(g, since, movedSince(g, before));
  for (const line of after) view.say(line);
}
