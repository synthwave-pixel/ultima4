/**
 * settingsLists.ts
 *
 * Ultima IV's settings menus (the owner's, 2026-12-15): each setting where it belongs, the game's own (kept with the
 * character, savedSettings.ts GAME_SETTINGS) in Gameplay and Appearance, the machine's in Audio's levels and System.
 * The Pause menu holds them all; the title's Settings the machine's alone, a character's settings being chosen when
 * they are made (presets.ts). The lines are the engine's (menu.ts), arranged here.
 *
 *  - Gameplay: Rules, Auto combat, Quick fights, Ranged, Snap attacks (Snap targets follows Snap attacks).
 *  - Appearance: the Interface, then the look's lines.
 *  - System: Input and Keyboard (after a keyboard press), Max input, Auto Pause, Battery saver.
 *  - Manage Saves: Load a save, Export, Import, the edition.
 */

import {
  appearanceLines,
  autoPauseLine,
  batterySaverLine,
  choose,
  confirm,
  editionLines,
  effectsLevelLine,
  inputLines,
  interfaceLine,
  maxInputLine,
  musicLine,
  optionsMenu,
  quickFightsLine,
  restoreView,
  rulesLine,
  showText,
  snapAttacksLine,
  transferLines,
  wrap,
  type Setting,
} from '../../game/menu.ts';
import { keyLabel } from '../../game/keyPlaces.ts';
import { AUTO_COMBAT } from '../../game/settings.ts';
import { chooseSave, localSave, savedWhen, type Kept } from '../../game/storage.ts';
import { AUTO_COMBAT_NAMES, AUTO_COMBAT_NOTES, setAutoCombat } from './autocombat.ts';
import { TakenUp } from './death.ts';
import type { U4Game } from './game.ts';
import { rangedLine } from './ranged.ts';
import { restoreU4, type U4SaveData } from './saves.ts';

const BACK: Setting = { label: 'Back', note: '' };

/** Where the Pause menu was opened: over a command's menu, a save not to be loaded (pause.ts PausedAt). */
export interface OpenedAt {
  overMenu?: boolean;
}

/** Said of a line greyed over a command's menu. */
export const MID_COMMAND = 'Not in the middle of a command: finish it, then pause.';

/** Gameplay: how the game plays. */
export function u4GameplayLines(g: U4Game): Setting[] {
  const o = g.options;
  const auto = o.autoCombat;
  return [
    BACK,
    rulesLine(g),
    {
      // A press goes round Off, Allies and All (plan 4b's line, on the fight's A menu too).
      label: `Auto combat: ${AUTO_COMBAT_NAMES[auto]}`,
      note: AUTO_COMBAT_NOTES[auto],
      act: () => setAutoCombat(g, AUTO_COMBAT[(AUTO_COMBAT.indexOf(auto) + 1) % AUTO_COMBAT.length]),
    },
    quickFightsLine(g),
    rangedLine(g),
    // The foe it would strike marked too: Snap targets follows it (snap.ts markSnap).
    snapAttacksLine(
      g,
      `X (keyboard ${keyLabel(o.keyboard, 'KeyQ')} or ${keyLabel(o.keyboard, 'KeyC')}) strikes the foe marked; walking into one strikes it too.`,
    ),
  ];
}

/** Appearance: the Interface first (Retro's or Enhanced's screen), then the look's own lines. */
export function u4AppearanceLines(g: U4Game): Setting[] {
  return [BACK, interfaceLine(g), ...appearanceLines(g).slice(1)];
}

/** System: the machine's - how it is played on this device. */
export function systemLines(g: U4Game): Setting[] {
  return [BACK, ...inputLines(g), maxInputLine(g), autoPauseLine(g), batterySaverLine(g)];
}

/**
 * The last save or one of those before it taken up again (storage.ts), as Ultima V's Pause menu and All is lost offer
 * them (the owner's, 2026-12-13): asked first, all played since undone. Anywhere, a fight too, but not over a
 * command's menu.
 */
function loadSaveLine(g: U4Game, at: OpenedAt): Setting {
  return {
    label: 'Load a save',
    note: 'An earlier save of this game, all played since undone.',
    ...(at.overMenu ? { enabled: false, rest: true, note: MID_COMMAND } : {}),
    act: async () => {
      const kept = localSave.all<U4SaveData>();
      if (kept.length === 0) {
        await showText(g, 'Load a save', wrap('No game has been saved yet.'));
        return;
      }
      const chosen = (await chooseSave(g, 'Load a save', kept)) as Kept<U4SaveData> | null;
      if (!chosen) return;
      if (!(await confirm(g, `Back to the game saved ${savedWhen(chosen.data.written, Date.now(), true)}? All played since is undone.`)))
        return;
      g.draw.chromeBox?.(null);
      restoreU4(g, chosen.data);
      throw new TakenUp(); // a fresh play screen from it (main.ts), as All is lost's
    },
  };
}

/** Manage Saves in play: a save loaded, the game carried out or in, and which edition this is. */
export function manageSavesLines(g: U4Game, at: OpenedAt): Setting[] {
  return [BACK, loadSaveLine(g, at), ...transferLines(g), ...editionLines(g)];
}

/**
 * Manage Saves in play: a list of what can be done, not of settings - so, as the title's Manage Saves (characterMenu.ts),
 * nothing is saved or applied as its lines are gone through, and the music is not held under it.
 */
export async function manageSavesMenu(g: U4Game, at: OpenedAt): Promise<number> {
  let bar = 0;
  for (;;) {
    const now = manageSavesLines(g, at);
    bar = await choose(g, 'Manage Saves', now, bar);
    if (bar <= 0) {
      await restoreView(g);
      return 0;
    }
    const done = await now[bar].act?.();
    if (typeof done === 'number') return done;
  }
}

/** The title's Settings: the machine's alone - Audio's two levels, and System. */
export function titleSettingsLines(g: U4Game): Setting[] {
  return [
    BACK,
    {
      label: 'Audio',
      note: 'How loud the music and the sound effects are.',
      act: () => optionsMenu(g, 'Audio', () => [BACK, musicLine(g), effectsLevelLine(g)]).then(() => undefined),
    },
    {
      label: 'System',
      note: 'Input, the keyboard, Max input, Auto Pause, the battery saver.',
      act: () => optionsMenu(g, 'System', () => systemLines(g)).then(() => undefined),
    },
  ];
}

/** The title's Settings (GameHooks.titleSettings). */
export const titleSettingsMenu = (g: U4Game): Promise<number> => optionsMenu(g, 'Settings', () => titleSettingsLines(g));
