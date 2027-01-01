/**
 * presets.ts
 *
 * The three ways to play a new game, asked at Thine Adventure right after Lady or Sir (the owner's, 2026-12-15): each
 * sets every game setting (savedSettings.ts GAME_SETTINGS) so a new player has three good starts rather than a page of
 * choices. Modern and Story are the full updated game, Remastered and all; Classic is 1985's, its look asked (C64 first).
 * Each takes its own soundtrack: Story Ambient, Classic Upgrade (2001), Modern Classical.
 */

import { choose, tilesNote } from '../../game/menu.ts';
import { looksOffered, takeLook, TILES_NAMES, type Options, type Tiles } from '../../game/settings.ts';
import type { U4Game } from './game.ts';
import { U4_LOOK_SHADERS } from './lookShaders.ts';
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
    autoTorches: game.autoTorches,
    tiles: game.tiles,
    font: game.font,
    dialog: game.dialog,
    shader: U4_LOOK_SHADERS.starts[game.tiles],
    statusLetters: game.statusLetters,
    smoothMotion: game.smoothMotion,
    dungeonMap: game.dungeonMap,
    dungeonView: game.dungeonView,
    soundChoice: game.soundChoice,
    effectsChoice: game.effectsChoice,
  });
}

/**
 * Classic's look, from Retro's looks, each with the Look line's note, C64 first; null on B. Boxed over Thine Adventure,
 * and each look shown as the bar reaches it (the owner's, 2026-12-15): applied, and the title drawn again in it by
 * `redraw` - its frames, its letters, its creatures. On B the look it began with is put back, and the title drawn
 * again for Thine Adventure, the Look's box gone.
 */
export async function askClassicLook(g: U4Game, redraw: () => void = () => {}): Promise<Tiles | null> {
  const looks = looksOffered('original');
  const items = looks.map((t) => ({ label: TILES_NAMES[t], note: tilesNote(t) }));
  const { tiles: began, shader: beganShader } = g.options;
  const show = (t: Tiles): void => {
    takeLook(g.options, t);
    g.hooks.applyOptions?.(g.options);
    redraw();
  };
  const watch = g.choiceWatch;
  g.choiceWatch = (at, title) => {
    if (title !== 'Look') return watch?.(at, title);
    if (looks[at] === g.options.tiles) return false;
    show(looks[at]);
    return true;
  };
  try {
    const i = await choose(g, 'Look', items, Math.max(0, looks.indexOf(CLASSIC_FIRST_LOOK)), 'over');
    if (i >= 0) return looks[i];
    show(began);
    if (beganShader !== undefined && g.options.shader !== beganShader) {
      g.options.shader = beganShader;
      g.hooks.applyOptions?.(g.options);
    }
    return null;
  } finally {
    g.choiceWatch = watch;
  }
}
