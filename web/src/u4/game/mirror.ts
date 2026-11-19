/**
 * mirror.ts
 *
 * Ultima IV's mirror (plan 8g): Ultima V's Appearance screen (game/appearanceMenu.ts chooseLook) in a scene of Ultima
 * IV's own, read from the player's files - under the menu the title's view of Britannia (TITLE.EXE's D_3683, the 19
 * by 5 squares C_05A4 draws at y 104 inside the title's box), the Avatar standing on the grass before Lord British's
 * castle; behind the menu the player's Britannia (WORLD.MAP) grown to the large figure's size, as Ultima V's drawWorld
 * lays its own, the figure on the grass before the same castle, Britain's bay to the west. Drawn in Remastered's art
 * (viewArt.ts artTile), the only look the mirror is offered in. Ultima IV has no mirror in its world: the title's view
 * stands for the bedroom Ultima V shows its own in.
 */

import { LADY } from '../../game/appearance.ts';
import { chooseLook, LARGE_AT, type MirrorScene } from '../../game/appearanceMenu.ts';
import type { Place } from '../../game/io.ts';
import { choose } from '../../game/menu.ts';
import { readTitleExe } from '../data/titleExe.ts';
import { companionKey, companionLook } from './dressing.ts';
import { remastered } from './enhanced.ts';
import { avatarLady, type U4Game } from './game.ts';
import { aroundOf, artTile, groundNear, U4_GROUNDS } from './viewArt.ts';

/** Where C_05A4 draws the title's view (EGA pixels, inclusive): the scene's place under the menu. */
export const MIRROR_RECT: readonly [number, number, number, number] = [8, 104, 311, 183];
const COLUMNS = 19;
const ROWS = 5;
/** The Avatar's square in the title's view: the grass before Lord British's castle (D_3683's 0x0D-0x0F above it). */
export const VIEW_SQUARE: readonly [number, number] = [16, 1];
/** Britannia's square the large figure stands on: the grass before Lord British's castle, the bay to the west. */
export const WORLD_SQUARE: readonly [number, number] = [86, 108];
/** The large figure's square (appearanceMenu.ts LARGE_AT's), and the world behind the menu: above the scene's place. */
const LARGE = 48;
const ABOVE: [number, number, number, number] = [0, 0, 319, MIRROR_RECT[1] - 9];
const GRASS = 0x04;
/** The walking Avatar's first frame: the one being made is drawn in its place (Draw.avatar). */
const AVATAR = 0x14c;

/** How a square of a map (`at`, Ultima IV's tile at a square) is drawn: its art, the ground under a thing, its place (Britannia's, map 0). */
function squareArt(
  g: U4Game,
  at: (x: number, y: number) => number,
  x: number,
  y: number,
): { tile: number; ground: number | undefined; place: Place | undefined } {
  const t = at(x, y);
  const near = (dx: number, dy: number): number => at(x + dx, y + dy);
  const ground = U4_GROUNDS.has(t) ? undefined : artTile(g, groundNear(t, near, GRASS));
  const r = remastered(g);
  return { tile: artTile(g, t), ground, place: r ? { map: 0, x, y, around: aroundOf(r, near, GRASS) } : undefined };
}

/**
 * Ultima IV's mirror scene (MirrorScene): `lady`, how the Avatar is addressed (at the new game, the address just
 * chosen; in play, PARTY.SAV's); `banner`, the title's own way of naming it in its box's bottom border.
 */
export function u4Mirror(g: U4Game, lady: () => boolean, banner: (name: string) => void = () => {}): MirrorScene {
  const view = readTitleExe(g.data.files.get('TITLE.EXE')).view;
  // Beyond the view's edge, its edge's square.
  const inView = (x: number, y: number): number =>
    view[Math.max(0, Math.min(ROWS - 1, y)) * COLUMNS + Math.max(0, Math.min(COLUMNS - 1, x))];
  const world = g.world;
  const inWorld = (x: number, y: number): number => world[(y & 0xff) * 256 + (x & 0xff)];
  return {
    rect: MIRROR_RECT,
    world: () => {
      const fx = g.p.fx;
      g.draw.pen = 0;
      g.draw.fill(...ABOVE);
      if (!fx.tileLarge) return;
      const [wx, wy] = WORLD_SQUARE;
      const [lx, ly] = LARGE_AT;
      for (let dy = -Math.ceil(ly / LARGE); ly + dy * LARGE <= ABOVE[3]; dy++)
        for (let dx = -Math.ceil(lx / LARGE); lx + dx * LARGE <= ABOVE[2]; dx++) {
          const s = squareArt(g, inWorld, (wx + dx) & 0xff, (wy + dy) & 0xff);
          fx.tileLarge(s.tile, lx + dx * LARGE, ly + dy * LARGE, LARGE, ABOVE, s.ground, s.place);
        }
    },
    scene: (step) => {
      const fx = g.p.fx;
      const [ax, ay] = VIEW_SQUARE;
      for (let y = 0; y < ROWS; y++)
        for (let x = 0; x < COLUMNS; x++) {
          const [px, py] = [MIRROR_RECT[0] + x * 16, MIRROR_RECT[1] + y * 16];
          const s = squareArt(g, inView, x, y);
          // The one being made, standing over the square's own tile (Ultima V's drawScene).
          if (x === ax && y === ay) fx.tilePx(AVATAR + (step & 3), px, py, s.tile, s.ground, s.place);
          else fx.tilePx(s.tile, px, py, s.ground, undefined, s.place);
        }
    },
    banner,
    lady,
  };
}

/**
 * The mirror in play (Ultima V's look.ts at a mirror; play.ts offers it on A's menu in a castle, town or village):
 * whose reflection, where the party is more than the Avatar, then the screen - the Avatar's look, or a companion's
 * colours in their class's figure, kept by their class's companion (dressing.ts companionKey). Done keeps it, B leaves
 * it as it was; the Avatar is drawn in their own look again after, either way.
 */
export async function atMirror(g: U4Game): Promise<void> {
  const s = g.s;
  const party = Array.from({ length: s.size }, (_, m) => ({ label: s.members[m].name }));
  const m = party.length > 1 ? await choose(g, 'Whose reflection?', party, 0, true) : 0;
  const scene = u4Mirror(g, () => avatarLady(g));
  if (m === 0) {
    const look = await chooseLook(g, g.appearance, scene);
    if (look) {
      g.appearance = look;
      g.draw.avatar?.(look, avatarLady(g));
    }
  } else if (m > 0) {
    const p = s.members[m];
    const key = companionKey(g, m);
    // Their figure the class's, as the party is drawn (viewArt.ts partyFigures): its first frame.
    const figure = artTile(g, 0x20 + p.cls * 2);
    const who = { name: p.name, base: figure - (figure & 3), lady: p.sex.charCodeAt(0) === LADY };
    const look = await chooseLook(g, companionLook(g, m), scene, who);
    if (look && key) g.companionLooks.set(key, look);
  }
}
