/**
 * presets.ts
 *
 * The three ways to play a new game, asked at Thine Adventure right after Lady or Sir (the owner's, 2026-12-15): each
 * sets every game setting (savedSettings.ts GAME_SETTINGS) so a new player has three good starts rather than a page of
 * choices. Modern and Story are the full updated game, Remastered and all; Classic is 1985's, its look asked (C64 first).
 * Each takes its own soundtrack: Story Ambient, Classic Upgrade (2001), Modern Classical.
 */

import { choose, tilesNote } from '../../game/menu.ts';
import { looksOffered, TILES_NAMES, type Options, type Tiles } from '../../game/settings.ts';
import type { U4Game } from './game.ts';
import { U4_DEFAULTS } from './savedSettings.ts';

export type Preset = 'modern' | 'story' | 'classic';

/** The look Classic's list starts on. */
export const CLASSIC_FIRST_LOOK: Tiles = 'c64';

/** Modern's and Story's look: the updated game's. */
const UPDATED = {
  tileSet: 'standard',
  ranged: 'u5',
  autoAim: true,
  tiles: 'modern-pc',
  dialog: 'play',
  scanlines: false,
  pcScanlines: true,
  smoothMotion: true,
  statusLetters: false,
} as const;

const COLUMNS: Record<Preset, Partial<Options> & { ranged: 'u4' | 'u5' }> = {
  modern: { ...UPDATED, rules: 'modern', soundChoice: 'classical' },
  story: { ...UPDATED, rules: 'story', soundChoice: 'ambient' },
  classic: {
    tileSet: 'original',
    rules: 'classic',
    ranged: 'u4',
    autoAim: false,
    tiles: CLASSIC_FIRST_LOOK,
    dialog: 'log',
    scanlines: true,
    pcScanlines: true,
    smoothMotion: false,
    statusLetters: true,
    soundChoice: 'upgrade',
  },
};

/** Every game setting of `o` as preset `p` has it: Ultima IV's defaults, then the preset's own. */
export function applyPreset(o: Options, p: Preset): void {
  const game = { ...U4_DEFAULTS, ...COLUMNS[p] };
  Object.assign(o, {
    tileSet: game.tileSet,
    rules: game.rules,
    ranged: game.ranged,
    autoAim: game.autoAim,
    quickFights: game.quickFights,
    autoCombat: game.autoCombat,
    tiles: game.tiles,
    font: game.font,
    dialog: game.dialog,
    scanlines: game.scanlines,
    pcScanlines: game.pcScanlines,
    statusLetters: game.statusLetters,
    smoothMotion: game.smoothMotion,
    dungeonMap: game.dungeonMap,
    dungeonView: game.dungeonView,
    soundChoice: game.soundChoice,
  });
}

/** Classic's look, from Retro's looks, each with the Look line's note, C64 first; null on B. */
export async function askClassicLook(g: U4Game): Promise<Tiles | null> {
  const looks = looksOffered('original');
  const items = looks.map((t) => ({ label: TILES_NAMES[t], note: tilesNote(t) }));
  const i = await choose(g, 'Look', items, Math.max(0, looks.indexOf(CLASSIC_FIRST_LOOK)), true);
  return i < 0 ? null : looks[i];
}
