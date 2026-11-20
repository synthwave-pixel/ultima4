/**
 * periodLooks.ts
 *
 * Ultima IV's period looks, one row each (`docs/u4-looks-audit.md`; plan 10a): what a look is made of and where it comes
 * from - its tiles and what moves them, its colours (a skin of colours alone: the line view's ink, the frame's two, the
 * sign's), its line dungeon, the Look line's words, and whether the player's copy has it.
 */

import type { GameFiles } from '../../data/files.ts';
import type { TileEffects } from '../../ui/animate.ts';
import type { StandardArt } from '../../ui/standardArt.ts';
import type { Lettering } from './remastered.ts';

/** What a look's maker is handed. */
export interface LookSources {
  /** The player's files (the Upgrade's as UPGRADE/<NAME>, as the installer keeps them). */
  files: GameFiles;
  /** The screen's EGA tiles (tiles.ts u4Tiles), as U4TileEffects flows them: a look's art redraws a tile when its changes. */
  screenTiles: Uint8Array;
  /** The port's lettering, for the Enhanced interface; Retro letters in CHARSET.EGA (the screen's fonts) whatever the art. */
  lettering: Lettering | null;
}

/** A look made: its tiles, and what moves them beside the EGA's (ticked with it, in step); none, nothing of its own. */
export interface LookMade {
  art: StandardArt;
  effects?: TileEffects;
}
