/**
 * abyssMouth.ts
 *
 * The Abyss's mouth in Britannia (0xE9, 0xE9: AVATAR.EXE's place 24), as Enhanced shows it (the owner's, 2026-12-14).
 * 1985 marks it with nothing but the fire field on its square, which Dispel makes lava like the rest. In Enhanced Dispel
 * opens it instead: the field gone for good (lava under it, as 1985's Dispel leaves it, never put back as the window
 * moves on), a whirlpool of lava drawn there with a black heart (viewArt.ts drawSquares, the look's own whirlpool
 * recoloured: framebuffer.ts lavaWhirl), harmless to stand on (ground.ts), named by Look (look.ts); kept in a save.
 */

import type { U4Game } from './game.ts';

/** The Abyss's mouth in Britannia (C_0487 and its fellows' 0xE9, 0xE9; AVATAR.EXE's place 24). */
export const ABYSS_MOUTH: [number, number] = [0xe9, 0xe9];
/** Its index in WORLD.MAP. */
export const MOUTH_INDEX = ABYSS_MOUTH[1] * 256 + ABYSS_MOUTH[0];
const LAVA = 0x4c;
/** The whirlpool's two frames (0x8C, 0x8D), which the open mouth is drawn from. */
export const WHIRLPOOL = 0x8c;

/** Whether the party stands on the mouth's square in Britannia. */
export const atMouth = (g: U4Game): boolean => g.s.location === 0 && g.s.x === ABYSS_MOUTH[0] && g.s.y === ABYSS_MOUTH[1];

/** The mouth opened (Dispel in Enhanced) or shut again (a save from before): its square lava, or the field it was. */
export function setMouth(g: U4Game, open: boolean): void {
  g.mouthOpen = open;
  g.world[MOUTH_INDEX] = open ? LAVA : g.data.world[MOUTH_INDEX];
  g.worldEdits.delete(MOUTH_INDEX);
}

/** Whether Britannia's square (x, y) is the open mouth. */
export const isOpenMouth = (g: U4Game, x: number, y: number): boolean =>
  g.mouthOpen && (x & 0xff) === ABYSS_MOUTH[0] && (y & 0xff) === ABYSS_MOUTH[1];
