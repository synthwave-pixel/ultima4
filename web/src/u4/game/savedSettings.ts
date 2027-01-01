/**
 * savedSettings.ts
 *
 * Ultima IV's settings in two (the owner's, 2026-12-15; settings.ts useSettingsSplit): the game's own (GAME_SETTINGS)
 * kept with the character, changed the moment the player changes them, and the machine's (MACHINE_SETTINGS) kept with
 * the device. A save carries a copy of the game's (since 2026-12-07), taken up only where the character's record lacks
 * a key (an older or imported game): loading never takes a character back to the settings they had when they saved.
 * Snap targets is neither: never kept, always on, so Snap attacks alone decides (snap.ts).
 */

import type { GameCore } from '../../game/gameCore.ts';
import {
  DEFAULTS,
  FONTS,
  looksOffered,
  normaliseOptions,
  saveOptions,
  storedGameKeys,
  takeLook,
  type FontChoice,
  type Options,
  type SettingsSplit,
} from '../../game/settings.ts';
import { U4_LOOK_SHADERS } from './lookShaders.ts';
import type { TorchOptions } from './autoTorches.ts';
import type { Ranged } from './ranged.ts';

type U4Options = TorchOptions & { ranged?: Ranged };

/** The game's own settings, kept with the character and copied into each save, by their keys in the options. */
export const GAME_SETTINGS = [
  'tileSet',
  'rules',
  'ranged',
  'autoAim',
  'quickFights',
  'autoCombat',
  'autoTorches',
  'tiles',
  'font',
  'dialog',
  'shader',
  'statusLetters',
  'smoothMotion',
  'dungeonMap',
  'dungeonView',
  'soundChoice',
  'effectsChoice',
] as const satisfies readonly (keyof U4Options)[];

/** The machine's settings, kept with the device for every character. */
export const MACHINE_SETTINGS = [
  'input',
  'keyboard',
  'maxInput',
  'autoPause',
  'musicLevel',
  'effectsLevel',
  'batterySaver',
] as const satisfies readonly (keyof Options)[];

/** Ultima IV's defaults: the engine's, and Ultima V's ranged fights (Modern's and Story's; a missing one reads as Ultima IV's). */
export const U4_DEFAULTS: Options & { ranged: Ranged; autoTorches: boolean } = {
  ...DEFAULTS,
  ranged: 'u5',
  autoTorches: false,
  shader: U4_LOOK_SHADERS.starts[DEFAULTS.tiles],
};

/**
 * Ultima IV's split (main.ts; the owner's, 2026-12-15). A character kept from before it who never chose Ranged fought
 * Ultima IV's way (no `ranged` read as 'u4'), and keeps that over the defaults' 'u5' (the final review, 2026-12-15).
 */
export const U4_SPLIT: SettingsSplit = {
  game: GAME_SETTINGS,
  machine: MACHINE_SETTINGS,
  defaults: U4_DEFAULTS,
  moved: { ranged: 'u4' },
};

export type SavedSettings = Partial<Pick<U4Options, (typeof GAME_SETTINGS)[number]>>;

/** The settings to keep with a save. */
export function settingsToSave(o: Options): SavedSettings {
  const from: U4Options = o;
  return Object.fromEntries(GAME_SETTINGS.flatMap((k) => (from[k] === undefined ? [] : [[k, from[k]]])));
}

/** Each kept setting's own check, where settings.ts normaliseOptions has none: a value this build has. */
const VALID: Partial<Record<(typeof GAME_SETTINGS)[number], (v: unknown) => boolean>> = {
  ranged: (v) => v === 'u4' || v === 'u5',
  tileSet: (v) => v === 'standard' || v === 'original',
  autoAim: (v) => typeof v === 'boolean',
  autoTorches: (v) => typeof v === 'boolean',
  statusLetters: (v) => typeof v === 'boolean',
  dungeonMap: (v) => v === 'off' || v === 'small' || v === 'full',
  dungeonView: (v) => v === 'mini' || v === 'full',
  // Not normaliseOptions': it gives a Retro player with no font the game's own letters, a carry-over of its own.
  font: (v) => FONTS.includes(v as FontChoice),
};

/**
 * A save's settings taken up (a save from before they were kept has none, and changes nothing): each the save has and
 * this build can use, where the character's own record does not already say it (the record wins: approach A), laid
 * over the player's, the look put to one the interface offers, kept as the character's own and applied. Nothing said.
 */
export function takeSavedSettings(g: GameCore, saved: unknown): void {
  if (!saved || typeof saved !== 'object') return;
  const raw = saved as Record<string, unknown>;
  const checked = normaliseOptions(raw) as Record<string, unknown>;
  const o: U4Options = g.options;
  const into = o as unknown as Record<string, unknown>;
  let changed = false;
  const theirs = storedGameKeys();
  for (const k of GAME_SETTINGS) {
    if (theirs.has(k)) continue;
    // What normaliseOptions dropped or changed it has checked; what it never looks at, checked here.
    const v = VALID[k] ? (VALID[k](raw[k]) ? raw[k] : undefined) : checked[k];
    if (v === undefined || o[k] === v) continue;
    into[k] = v;
    changed = true;
  }
  // A look the interface does not offer (Remastered under Retro, or one this game has not): the first it does.
  const looks = looksOffered(o.tileSet);
  if (!looks.includes(o.tiles)) {
    takeLook(o, looks[0]);
    changed = true;
  }
  if (!changed) return;
  saveOptions(o);
  g.hooks.applyOptions?.(o);
}
