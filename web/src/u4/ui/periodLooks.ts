/**
 * periodLooks.ts
 *
 * Ultima IV's period looks, one row each (`docs/u4-looks-audit.md`; plan 10a): what a look is made of and where it comes
 * from - its tiles and what moves them, its colours (a skin of colours alone: the line view's ink, the frame's two, the
 * sign's), its line dungeon, the Look line's words, and whether the player's copy has it. U4Looks (looks.ts) makes a
 * look by its row, the dungeon's view draws its row's line view (dungeonView.ts lineLook), the Looks offered are the
 * rows the copy has (u4LooksOffered), in LOOK_ORDER.
 *
 * A look added (10b's Apple II, 10c's C64) is a row here and its own files: its maker, its LineLook (lineLooks.ts's
 * shape), its colours (colourSkin over skins.ts SKIN_SPECS's, as Ultima V's machine looks have them).
 */

import type { GameFiles } from '../../data/files.ts';
import type { Tiles } from '../../game/settings.ts';
import type { TileEffects } from '../../ui/animate.ts';
import { egaTileArt } from '../../ui/egaTiles.ts';
import { APPLE_GREEN, APPLE_WHITE, SKIN_SPECS, type Skin } from '../../ui/skins.ts';
import type { StandardArt } from '../../ui/standardArt.ts';
import { vgaPalette } from '../data/shapes.ts';
import { PC_CGA, PC_EGA, PC_VGA, type LineLook } from '../game/lineLooks.ts';
import { C64 } from '../game/c64Lines.ts';
import { cgaMade, hasUpgrade, vgaMade } from './pcLooks.ts';
import { APPLE_COLOUR, APPLE_MONO } from '../game/apple2Lines.ts';
import { appleMade } from './apple2Look.ts';
import { c64Skin, loadC64 } from './c64Look.ts';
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

/** A period look's row. */
export interface PeriodLook {
  /** What the Look line says of it (three rows at most), in Ultima IV's terms. */
  note: string;
  /** Whether the player's copy has what it is made from; none, every copy has. */
  installed?: (files: GameFiles) => boolean;
  /** Its tiles, and what moves them, made the first time it is chosen. */
  make: (src: LookSources) => LookMade | Promise<LookMade>;
  /** Its colours alone (colourSkin): the line view's ink, the frame's two, the sign's; null, the EGA's own (PC EGA). */
  skin: (files: GameFiles) => Skin | null;
  /** Its line dungeon. */
  line: LineLook;
}

/**
 * A skin of colours alone: no pictures (Ultima IV's dungeon is drawn in lines), `colours` its ink, frame and sign. Its
 * lettering (Skin.text) is its ink - the machine's own colours, its white for white - with a greyed line's two greys
 * (EGA 7 and 8) in `dim` where the ink would show them as white or not at all: the CGA's light grey is its white, the
 * Apple has no grey, a monochrome monitor lights one tint.
 */
export function colourSkin(name: Tiles, colours: Pick<Skin, 'ink' | 'sign' | 'frame'>, dim?: number): Skin {
  const text = colours.ink.slice();
  if (dim !== undefined) text[7] = text[8] = rgba(dim);
  return { name, ...colours, text, piece: () => null };
}

/** 0xRRGGBB as RGBA in memory order, opaque. */
function rgba(c: number): number {
  return (0xff000000 | ((c & 0xff) << 16) | (c & 0xff00) | ((c >> 16) & 0xff)) >>> 0;
}

/**
 * A machine's colours (Ultima V's, skins.ts SKIN_SPECS) as a colour skin, its greyed lines (a disabled line, a note)
 * at half its white (the owner's, 2026-12-15: grey, or a much darker shade of the look's colour, whatever the look): the
 * CGA's dark grey, the Apple's grey, a monitor's half tint. A grey the CGA's palette and the Apple's colours lack, read
 * as greyed before the palette is kept.
 */
function machineSkin(name: Tiles): Skin {
  const colours = SKIN_SPECS[name]!.colours;
  const w = colours.frame.white;
  const half = (((w >> 17) & 0x7f) << 16) | (((w >> 9) & 0x7f) << 8) | ((w >> 1) & 0x7f);
  return colourSkin(name, colours, half);
}

/**
 * The Upgrade's colours, from the player's U4VGA.PAL: its first sixteen the EGA's at the VGA's levels (the line view's
 * ink), its frame the tubes of its own START (palette 9 and 73: 0x4141ff and 0xc2c2ff), its sign white on black in that
 * blue's border.
 */
export function vgaSkin(files: GameFiles): Skin {
  const pal = vgaPalette(files);
  return colourSkin('pc-vga', {
    ink: Uint32Array.from(pal.slice(0, 16), rgba),
    frame: { blue: pal[9], white: pal[73] },
    sign: { plate: 0x000000, edge: pal[9], ink: 0xffffff },
  });
}

/** Every look Ultima IV may offer, in the Look line's order: Remastered first, then the machines'. */
export const LOOK_ORDER: readonly Tiles[] = ['modern-pc', 'pc-ega', 'pc-cga', 'pc-vga', 'apple2', 'apple2e', 'apple2c', 'c64'];

/** Remastered's words on the Look line (its art is made by looks.ts, not a row's): within the note's four rows. */
const REMASTERED_NOTE = "Remastered: the port's art, redrawn for the Enhanced interface.";

/** The period looks, one row each. 10b adds the Apple II's three (apple2, apple2e, apple2c), 10c the C64's. */
export const PERIOD_LOOKS: Partial<Record<Tiles, PeriodLook>> = {
  'pc-ega': {
    note: "PC EGA: the 1985 PC game's own tiles.",
    make: (src) => {
      const art = egaTileArt(src.screenTiles, null);
      if (src.lettering) [art.font, art.runes, art.caps] = [src.lettering.font, src.lettering.runes, src.lettering.caps];
      return { art };
    },
    skin: () => null,
    line: PC_EGA,
  },
  'pc-cga': {
    note: "PC CGA: the 1985 PC game's four-colour tiles.",
    make: cgaMade,
    // Ultima V's CGA colours (skins.ts): its ink the EGA's sixteen as the CGA's four, its frame cyan and light grey.
    skin: () => machineSkin('pc-cga'),
    line: PC_CGA,
  },
  'pc-vga': {
    note: "Upgrade VGA: the fan-made VGA upgrade's 256-colour tiles.",
    installed: hasUpgrade,
    make: vgaMade,
    skin: vgaSkin,
    line: PC_VGA,
  },
  // Plan 10b: the Apple II's own tiles, shipped as sheets (tools/art/u4apple2.ts) - every copy has them - in colour and
  // on the //e's and //c's monitors (Ultima V's colours, skins.ts), its own line dungeon (apple2Lines.ts).
  apple2: {
    note: "Apple Color: the 1985 Apple II game's own tiles, in colour.",
    make: appleMade(null),
    skin: () => machineSkin('apple2'),
    line: APPLE_COLOUR,
  },
  apple2e: {
    note: "Apple //e: the Apple II's tiles on the //e's green monitor.",
    make: appleMade(APPLE_GREEN),
    skin: () => machineSkin('apple2e'),
    line: APPLE_MONO,
  },
  apple2c: {
    note: "Apple //c: the Apple II's tiles on the //c's white monitor.",
    make: appleMade(APPLE_WHITE),
    skin: () => machineSkin('apple2c'),
    line: APPLE_MONO,
  },
  // Plan 10c: the C64's tiles from the sheet shipped (c64Look.ts, tools/art/u4c64.ts), so every copy has it; its
  // line view the C64 remaster's (c64Lines.ts).
  c64: {
    note: "C64: the 1985 Commodore 64 game's own tiles, one colour to a tile.",
    make: loadC64,
    skin: c64Skin,
    line: C64,
  },
};

/** The looks the player's copy offers (settings.ts useLooks): Remastered and each row it has, in LOOK_ORDER. */
export function u4LooksOffered(files: GameFiles): Tiles[] {
  return LOOK_ORDER.filter((t) => {
    if (t === 'modern-pc') return true;
    const row = PERIOD_LOOKS[t];
    return row !== undefined && (row.installed?.(files) ?? true);
  });
}

/** The looks offered before the player's files are had (the installer's, a fresh start): those every copy has. */
export const U4_LOOKS: readonly Tiles[] = LOOK_ORDER.filter((t) => t === 'modern-pc' || (PERIOD_LOOKS[t] && !PERIOD_LOOKS[t].installed));

/** What the Look line says of each of Ultima IV's looks (settings.ts useLooks' notes). */
export function u4LookNotes(): Partial<Record<Tiles, string>> {
  const notes: Partial<Record<Tiles, string>> = { 'modern-pc': REMASTERED_NOTE };
  for (const t of LOOK_ORDER) {
    const row = PERIOD_LOOKS[t];
    if (row) notes[t] = row.note;
  }
  return notes;
}
