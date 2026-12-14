/**
 * mirror.ts
 *
 * Ultima IV's mirror (plan 8g): Ultima V's Appearance screen (game/appearanceMenu.ts chooseLook) in a scene of Ultima
 * IV's own, read from the player's files - under the menu the title's view of Britannia (TITLE.EXE's D_3683, the 19
 * by 5 squares C_05A4 draws at y 104 inside the title's box), the Avatar standing on the grass before Lord British's
 * castle; behind the menu the same view grown to the large figure's size, about the figure on its square (as Ultima
 * V's drawWorld lays its Britannia): the grass, the forest below (the owner, 2026-11-27). Drawn in Remastered's art
 * (viewArt.ts artTile), the only look the mirror is offered in. Ultima IV has no mirror in its world: the title's view
 * stands for the bedroom Ultima V shows its own in.
 */

import { LADY } from '../../game/appearance.ts';
import { chooseLook, LARGE_AT, MENU_SIDES, type MirrorScene } from '../../game/appearanceMenu.ts';
import { choose } from '../../game/menu.ts';
import { readTitleExe } from '../data/titleExe.ts';
import { companionKey, companionLook } from './dressing.ts';
import { avatarLady, type U4Game } from './game.ts';
import { artTile, sceneSquare } from './viewArt.ts';

/** Where C_05A4 draws the title's view (EGA pixels, inclusive): the scene's place under the menu. */
export const MIRROR_RECT: readonly [number, number, number, number] = [8, 104, 311, 183];
const COLUMNS = 19;
const ROWS = 5;
/**
 * The Avatar's square in the title's view: the grass a square below Lord British's castle (D_3683's 0x0D-0x0F two
 * above), the forest below it - the castle not over the head (the owner, 2026-11-27).
 */
export const VIEW_SQUARE: readonly [number, number] = [16, 2];
/** The large figure's square (appearanceMenu.ts LARGE_AT's), and the view grown behind the menu: above the scene's place. */
const LARGE = 48;
const ABOVE: [number, number, number, number] = [0, 0, 319, MIRROR_RECT[1] - 9];
/** The walking Avatar's first frame: the one being made is drawn in its place (Draw.avatar). */
const AVATAR = 0x14c;
/** The world behind the menu left of its box, drawn again as its water flows; right of it the figure stands on grass. */
const BESIDE: [number, number, number, number] = [0, 0, MENU_SIDES[0] - 1, ABOVE[3]];
/** How many of the screen's passes (every other tick) to each step of the water: the map's pace (play.ts ANIMATE_IDLES). */
const ANIMATE_PASSES = 2;

/**
 * Ultima IV's mirror scene (MirrorScene): `lady`, how the Avatar is addressed (at the new game, the address just
 * chosen; in play, PARTY.SAV's); `banner`, the title's own way of naming it in its box's bottom border.
 */
export function u4Mirror(g: U4Game, lady: () => boolean, banner: (name: string) => void = () => {}): MirrorScene {
  const view = readTitleExe(g.data.files.get('TITLE.EXE')).view;
  // Beyond the view's edge, its edge's square.
  const inView = (x: number, y: number): number =>
    view[Math.max(0, Math.min(ROWS - 1, y)) * COLUMNS + Math.max(0, Math.min(COLUMNS - 1, x))];
  /** The view grown behind the menu, within `clip`, about the large figure's square (Ultima V's drawWorld). */
  const grown = (clip: [number, number, number, number]): void => {
    const fx = g.p.fx;
    if (!fx.tileLarge) return;
    const [vx, vy] = VIEW_SQUARE;
    const [lx, ly] = LARGE_AT;
    for (let dy = -Math.ceil(ly / LARGE); ly + dy * LARGE <= ABOVE[3]; dy++)
      for (let dx = -Math.ceil(lx / LARGE); lx + dx * LARGE <= ABOVE[2]; dx++) {
        const [px, py] = [lx + dx * LARGE, ly + dy * LARGE];
        if (px > clip[2] || px + LARGE <= clip[0]) continue;
        const s = sceneSquare(g, inView, vx + dx, vy + dy);
        fx.tileLarge(s.tile, px, py, LARGE, clip, s.ground, s.place);
      }
  };
  const scene = (step: number): void => {
    const fx = g.p.fx;
    const [ax, ay] = VIEW_SQUARE;
    for (let y = 0; y < ROWS; y++)
      for (let x = 0; x < COLUMNS; x++) {
        const [px, py] = [MIRROR_RECT[0] + x * 16, MIRROR_RECT[1] + y * 16];
        const s = sceneSquare(g, inView, x, y);
        // The one being made, standing over the square's own tile (Ultima V's drawScene).
        if (x === ax && y === ay) fx.tilePx(AVATAR + (step & 3), px, py, s.tile, s.ground, s.place);
        else fx.tilePx(s.tile, px, py, s.ground, undefined, s.place);
      }
  };
  let passes = 0;
  return {
    rect: MIRROR_RECT,
    world: () => {
      g.draw.pen = 0;
      g.draw.fill(...ABOVE);
      grown(ABOVE);
    },
    scene,
    // While the screen waits, the water flows as on the map (play.ts idle): the view under the menu, and the world
    // behind it left of the box, drawn again in the water's next step.
    wait: (step) => {
      if (++passes % ANIMATE_PASSES !== 0) return;
      g.p.animateTiles();
      scene(step);
      grown(BESIDE);
    },
    banner,
    lady,
  };
}

/**
 * The mirror in play (Ultima V's look.ts at a mirror): the Pause menu's Party looks, an armourer's Change looks
 * (shops.ts) - whose reflection, where the party is more than the Avatar, then their screen (lookFor).
 */
export async function atMirror(g: U4Game): Promise<void> {
  const s = g.s;
  const party = Array.from({ length: s.size }, (_, m) => ({ label: s.members[m].name }));
  const m = party.length > 1 ? await choose(g, 'Whose reflection?', party, 0, true) : 0;
  if (m >= 0) await lookFor(g, m);
}

/**
 * Member `m`'s screen: the Avatar's look, or a companion's - their figure (their class's first, or any the Avatar may
 * take) and colours, kept by their class's companion (dressing.ts companionKey). Done keeps it, B leaves it as it was;
 * the Avatar is drawn in their own look again after, either way. Shown by itself as a companion joins (talk.ts).
 */
export async function lookFor(g: U4Game, m: number): Promise<void> {
  const s = g.s;
  const scene = u4Mirror(g, () => avatarLady(g));
  if (m === 0) {
    const look = await chooseLook(g, g.appearance, scene);
    if (look) {
      g.appearance = look;
      g.draw.avatar?.(look, avatarLady(g));
    }
    return;
  }
  const p = s.members[m];
  const key = companionKey(g, m);
  // Their figure the class's, as the party is drawn (viewArt.ts partyFigures): its first frame.
  const figure = artTile(g, 0x20 + p.cls * 2);
  const who = { name: p.name, base: figure - (figure & 3), lady: p.sex.charCodeAt(0) === LADY, figures: true };
  const look = await chooseLook(g, companionLook(g, m), scene, who);
  if (look && key) g.companionLooks.set(key, look);
}
