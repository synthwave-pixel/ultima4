/**
 * savedSettings.ts
 *
 * The settings a save keeps and is taken up in (the owner's, 2026-12-07): the game's own - Gameplay's and
 * Appearance's lines, the rules above all, and Auto combat - so a game saved under Classic plays on under Classic
 * whatever the setting stood at when it is loaded, silently. The device's are left as the player set them: Input, the
 * Keyboard's names, Max input, Auto Pause, the Audio and the Battery saver.
 */

import type { GameCore } from '../../game/gameCore.ts';
import { FONTS, looksOffered, normaliseOptions, saveOptions, type FontChoice, type Options } from '../../game/settings.ts';
import type { Ranged } from './ranged.ts';

type U4Options = Options & { ranged?: Ranged };

/** The settings a save keeps, by their keys in the options. */
export const SAVED_SETTINGS = [
  'rules',
  'ranged',
  'tileSet',
  'autoAim',
  'snapTargets',
  'quickFights',
  'autoCombat',
  'tiles',
  'font',
  'dialog',
  'scanlines',
  'pcScanlines',
  'smoothMotion',
  'statusLetters',
  'dungeonMap',
  'dungeonView',
] as const satisfies readonly (keyof U4Options)[];

export type SavedSettings = Partial<Pick<U4Options, (typeof SAVED_SETTINGS)[number]>>;

/** The settings to keep with a save. */
export function settingsToSave(o: Options): SavedSettings {
  const from: U4Options = o;
  return Object.fromEntries(SAVED_SETTINGS.flatMap((k) => (from[k] === undefined ? [] : [[k, from[k]]])));
}

/** Each kept setting's own check, where settings.ts normaliseOptions has none: a value this build has. */
const VALID: Partial<Record<(typeof SAVED_SETTINGS)[number], (v: unknown) => boolean>> = {
  ranged: (v) => v === 'u4' || v === 'u5',
  tileSet: (v) => v === 'standard' || v === 'original',
  autoAim: (v) => typeof v === 'boolean',
  scanlines: (v) => typeof v === 'boolean',
  pcScanlines: (v) => typeof v === 'boolean',
  statusLetters: (v) => typeof v === 'boolean',
  dungeonMap: (v) => v === 'off' || v === 'small' || v === 'full',
  dungeonView: (v) => v === 'mini' || v === 'full',
  // Not normaliseOptions': it gives a Retro player with no font the game's own letters, a carry-over of its own.
  font: (v) => FONTS.includes(v as FontChoice),
};

/**
 * A save's settings taken up (a save from before they were kept has none, and changes nothing): each the save has and
 * this build can use laid over the player's, the look put to one the interface offers, kept as the player's own and
 * applied. Nothing said.
 */
export function takeSavedSettings(g: GameCore, saved: unknown): void {
  if (!saved || typeof saved !== 'object') return;
  const raw = saved as Record<string, unknown>;
  const checked = normaliseOptions(raw) as Record<string, unknown>;
  const o: U4Options = g.options;
  const into = o as unknown as Record<string, unknown>;
  let changed = false;
  for (const k of SAVED_SETTINGS) {
    // What normaliseOptions dropped or changed it has checked; what it never looks at, checked here.
    const v = VALID[k] ? (VALID[k](raw[k]) ? raw[k] : undefined) : checked[k];
    if (v === undefined || o[k] === v) continue;
    into[k] = v;
    changed = true;
  }
  // A look the interface does not offer (Remastered under Retro, or one this game has not): the first it does.
  const looks = looksOffered(o.tileSet);
  if (!looks.includes(o.tiles)) {
    o.tiles = looks[0];
    changed = true;
  }
  if (!changed) return;
  saveOptions(o);
  g.hooks.applyOptions?.(o);
}
