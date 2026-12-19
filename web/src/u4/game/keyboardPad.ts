/**
 * keyboardPad.ts
 *
 * The keyboard read as a controller at Ultima IV's own prompts (the owner's, 2026-11-20): in Controller input a
 * keyboard is a controller everywhere, as Ultima V reads it (game/input.ts asPad) - W A S D the d-pad, Z and Enter A,
 * X, Space and Escape B, Q / C X, E . V Y Y - and any other letter does nothing. Classic input keeps 1985's letters.
 * (Ultima IV's menus read keys through game/menu.ts, which reads them so already.)
 */

import { asPad } from '../../game/input.ts';
import { enhanced } from './enhanced.ts';
import type { U4Game } from './game.ts';

/**
 * A key typed or pressed, as a controller's in Controller input (asPad): a letter that is no button waited past, as if
 * never typed. In Classic input the key as typed. Start, Select, Escape and a lost focus are left as they are (asPad's),
 * for opensPause.
 */
export function padKey(g: U4Game, raw: number): number {
  return g.options.input === 'controller' ? asPad(g, raw) : raw;
}

/** Where each game stood at its last command: the scene (place, floor, level, fight) and the square. */
const stood = new WeakMap<U4Game, { scene: string; x: number; y: number }>();

/**
 * A command asked for in a new scene breaks the keys held down (Ultima V's input.ts noteScene; the owner's,
 * 2026-11-27), so a direction held does not walk on into what comes next: a place entered or left, a floor of Lord
 * British's castle, a dungeon's level, a fight begun or ended, or a jump of more than a square (a moongate, a
 * whirlpool) - measured the short way round Britannia (256 squares) or a dungeon's level (8), which wrap. A gallop's two
 * squares are a step.
 */
export function noteScene(g: U4Game): void {
  const s = g.s;
  const scene = `${s.location}:${g.town?.floor ?? 0}:${g.inDungeon ? s.z : 0}:${g.inCombat ? 1 : 0}`;
  const was = stood.get(g);
  stood.set(g, { scene, x: s.x, y: s.y });
  if (!was) return;
  const wrap = g.outdoors ? 0x100 : g.inDungeon ? 8 : 0;
  // A horse at a gallop goes two squares a command (move.ts): a step, not a jump (issue #13).
  const reach = g.gallop ? 2 : 1;
  const near = (d: number): boolean => {
    if (wrap === 0) return Math.abs(d) <= reach;
    const m = ((d % wrap) + wrap) % wrap;
    return Math.min(m, wrap - m) <= reach;
  };
  const jumped = !g.inCombat && !(near(s.x - was.x) && near(s.y - was.y));
  if (jumped || scene !== was.scene) g.p.breakHolds?.();
}

/** Ultima V's turning cursor (game/input.ts rawKey): its four frames, from 5, in the font's symbols. */
const CURSOR_FIRST = 5;
const CURSOR_FRAMES = 4;

/**
 * The next key at a prompt (waitKey, `idle` meanwhile), read by padKey: never a letter that is no button - the keys
 * held let go first where the scene is new (noteScene). In Enhanced,
 * where `cursor` asks it (not Ztats' pages), Ultima V's cursor turns where the text's cursor stands, a frame each idle,
 * and the key rubs it out (input.ts rawKey); never drawn, nothing is rubbed out. Retro shows none, as 1985.
 */
export async function promptKey(g: U4Game, idle: () => void, cursor = true): Promise<number> {
  noteScene(g);
  const t = g.text;
  let frame = 0;
  let drawn = false;
  const put = (c: number): void => {
    const was = t.advance;
    t.advance = false;
    t.printChar(c);
    t.advance = was;
  };
  const turning = cursor && enhanced(g);
  // Where the wait begins an empty line (a shrine's, the Codex's pages: what was said ends in a line break), the cursor
  // turns one space after the line above's last word, where the eye is - at the empty line's start it read as nothing,
  // half under the frame (a play-test of 2026-12-09); the text's cursor put back after. No room there: where it stands.
  const w = t.win;
  const home = { x: w.x, y: w.y };
  const above = home.x === 0 && home.y > 0 ? t.screenText(w.top + home.y - 1, w.left, w.right).trimEnd().length : -1;
  const end = above > 0 && above + 1 <= w.right - w.left ? { x: above + 1, y: home.y - 1 } : null;
  // Set, not moveTo: the log's fold (text.ts) is not broken by a cursor that only visits (moveTo forgets the run).
  const at = (p: { x: number; y: number }): void => {
    w.x = p.x;
    w.y = p.y;
  };
  const wait = turning
    ? (): void => {
        if (end) at(end);
        put(CURSOR_FIRST + frame);
        if (end) at(home);
        frame = (frame + 1) % CURSOR_FRAMES;
        drawn = true;
        idle();
      }
    : idle;
  try {
    for (;;) {
      const k = padKey(g, await g.p.waitKey(wait));
      if (k !== 0) return k;
    }
  } finally {
    if (drawn) {
      if (end) at(end);
      put(0x20);
      if (end) at(home);
    }
  }
}
