/**
 * pause.ts
 *
 * Ultima IV's Pause menu (the port's; Ultima V's menu.ts pauseMenu, whose lines are its Game's): Start, Select or
 * Escape at a prompt - or the window losing focus, with Auto Pause on - holds the game and offers what is not part of
 * playing: Auto combat, the settings (Audio, Gameplay with the Interface, Appearance with the Look, Settings), and the
 * saving and leaving of the game. Each settings list is the title's own (menu.ts, GameCore's); an interface, a look or
 * a font changed in play lays the screen out again as its list closes (U4Play.relayout), as Ultima V's Gameplay does.
 *
 * Party order is 1985's New Order (arms.ts newOrder), set seldom, so here as Ultima V has it rather than on A's menu (N
 * still asks it with letters): chosen, the menu closes and the command asks which two, spending the turn. Cheats is
 * Ultima IV's own page (cheats.ts: Ultima V's two tiers, plan 12a). Not Ultima V's Help or Tips (its own pages), Update (the
 * title's), nor Load a save (play cannot take a save up where it stands: the title's Journey Onward does).
 * Saving is where 1985's Q saves - Britannia or below ground (saves.ts canAutosave) - never in a fight or a town, nor
 * in the Codex's chamber (its menus open this one: codex.ts), where the party is put aside.
 *
 * Start or Select in a menu while in play opens it over the menu (game/input.ts menuKey asks g.play.pause, which U4Play
 * fills: Ultima V's PlayHooks seam), the menu as it was after. There a command is part done (a potion taken before it
 * is given to anyone), so what would keep or change the game in the middle of it is grey, as Ultima V's midCommand:
 * the saving, Party order (itself a command), and Cheats - Ultima IV's move the party in place, no Relocate thrown
 * through the command as Ultima V's.
 */

import { K, LOST_FOCUS, Pad } from '../../game/io.ts';
import { appearanceMenu, audioMenu, choose, confirm, gameplayMenu, settingsMenu, showText, wrap, type Item } from '../../game/menu.ts';
import { saveCodec } from '../../game/saveCodec.ts';
import { autosave, chooseSave, localSave, savedWhen, type Kept } from '../../game/storage.ts';
import { TakenUp } from './death.ts';
import { restoreU4, type U4SaveData } from './saves.ts';
import { AUTO_COMBAT } from '../../game/settings.ts';
import { AUTO_COMBAT_NAMES, AUTO_COMBAT_NOTES, setAutoCombat } from './autocombat.ts';
import { mirrorOffered } from './enhanced.ts';
import type { U4Game } from './game.ts';
import { inChamber } from './codex.ts';
import { cheatsMenu } from './cheats.ts';

/** What the Pause menu needs of the play screen: drawn again under it, or laid out again for a new interface or look. */
export interface PauseView {
  redraw(): void;
  relayout(): Promise<void>;
}

/**
 * Whether a key at a prompt opens the Pause menu: Start, Select, a lost focus (Auto Pause: ui/pageHooks.ts sends it only
 * while a command is waited for), and Escape - but in a fight with letters, where Escape is 1985's pass (Ultima V's
 * input.ts rule).
 */
export function opensPause(g: U4Game, key: number, inFight: boolean): boolean {
  if (key === Pad.Start || key === Pad.Select || key === LOST_FOCUS) return true;
  return key === K.Escape && (!inFight || g.options.input === 'controller');
}

/** A line of the menu: what it does; 'leave' closes the menu after, 'partyOrder' closes it for New Order. */
type Line = Item & { act?: () => Promise<'leave' | 'partyOrder' | void> };

/** Where the Pause menu was opened: `overMenu`, over a menu in play (Start or Select there), a command part done. */
export interface PausedAt {
  overMenu?: boolean;
}

/** Ultima V's words for what cannot be had inside a command. */
const MID_COMMAND = 'Not in the middle of a command: finish it, then pause.';

/** Why Party order cannot be had here (Ultima V's reasons), or null where it can. */
function noPartyOrder(g: U4Game, at: PausedAt): string | null {
  if (g.battle) return 'Not in a fight.';
  if (at.overMenu) return MID_COMMAND;
  return g.s.size >= 3 ? null : 'Needs two companions to swap: the Avatar always leads.';
}

/** Why the party's looks cannot be changed here, or null where they can: not in a fight, nor partway through a command. */
function noLooks(g: U4Game, at: PausedAt): string | null {
  if (g.battle) return 'Not in a fight.';
  return at.overMenu ? MID_COMMAND : null;
}

/** Why the game cannot be saved here, or null where it can. */
function noSave(g: U4Game, at: PausedAt): string | null {
  if (g.battle) return 'Not in a fight.';
  if (inChamber(g)) return "Not in the Codex's chamber: the game was saved on the Abyss's last level.";
  if (at.overMenu) return MID_COMMAND;
  if (saveCodec().canAutosave(g)) return null;
  return 'Not in a town: saved in Britannia or below ground, as in 1985.'; // (four rows of 21 at most: menu.ts NOTE_ROWS)
}

/** `text` printed in the log (play.ts's MESSAGES), whatever window was being drawn in, as storage.ts autosave prints. */
function say(g: U4Game, text: string): void {
  const t = g.text;
  const was = t.current;
  t.select(LOG);
  g.print(`${text}\n`);
  t.select(was);
}

/** The log's window (play.ts's MESSAGES). */
const LOG = 2;

/** The settings that change how the screen is laid out or drawn: the interface, the look, the font. */
const screenOf = (g: U4Game): string => [g.options.tileSet, g.options.tiles, g.options.font].join();

/**
 * The Pause menu: the game held while it is up; no turn, nothing of the game's moved. 'partyOrder' where Party order
 * was chosen: the prompt's to ask (newOrder), as a command.
 */
export async function pauseMenu(g: U4Game, view: PauseView, at: PausedAt = {}): Promise<'partyOrder' | void> {
  /** A list of settings opened, the screen laid out again where it changed what the screen is. */
  const settings = (open: () => Promise<number>) => async (): Promise<void> => {
    const was = screenOf(g);
    await open();
    if (screenOf(g) !== was) await view.relayout();
  };
  g.pause(true);
  try {
    let bar = 0;
    for (;;) {
      const why = noSave(g, at);
      // A saving line greyed says why, the bar resting on it (Item.rest).
      const saving: Partial<Item> = why ? { enabled: false, rest: true, note: why } : {};
      const auto = g.options.autoCombat;
      const lines: Line[] = [
        { label: 'Resume' },
        {
          // A press goes round Off, Allies and All (plan 4b's line, on the fight's A menu too); no turn.
          label: `Auto combat: ${AUTO_COMBAT_NAMES[auto]}`,
          note: AUTO_COMBAT_NOTES[auto],
          act: async () => setAutoCombat(g, AUTO_COMBAT[(AUTO_COMBAT.indexOf(auto) + 1) % AUTO_COMBAT.length]),
        },
        {
          // Party order (Ultima V's line), greyed where it cannot be had, saying why, the bar resting on it.
          label: 'Party order',
          ...(noPartyOrder(g, at) ? { enabled: false, rest: true, note: noPartyOrder(g, at)! } : {}),
          act: async () => 'partyOrder' as const,
        },
        // The party's looks (mirror.ts: Ultima V's Appearance screen in a scene of Ultima IV's own), Remastered's alone.
        // Here, not on A's menu: Ultima IV has no mirror in its world (the owner's, 2026-11-30).
        ...(mirrorOffered(g)
          ? [
              {
                label: 'Party looks',
                ...(noLooks(g, at) ? { enabled: false, rest: true } : {}),
                note: noLooks(g, at) ?? "The Avatar's and companions' figures, skin, hair and clothes.",
                act: async () => {
                  const { atMirror } = await import('./mirror.ts');
                  await atMirror(g);
                },
              },
            ]
          : []),
        { label: 'Audio', note: 'The soundtrack, the sound effects, and how loud each is.', act: settings(() => audioMenu(g)) },
        { label: 'Gameplay', note: 'How the game plays: interface, input, rules and more.', act: settings(() => gameplayMenu(g)) },
        {
          label: 'Appearance',
          note: 'How the game looks: the look, font, dialog, scanlines, smooth motion.',
          act: settings(() => appearanceMenu(g)),
        },
        { label: 'Settings', act: settings(() => settingsMenu(g)) },
        // Ultima IV's Cheats page (cheats.ts): Ultima V's two tiers - the players', and the development cheats in red.
        {
          label: 'Cheats',
          // Over a menu, grey (a cheat that moves the party would leave the command where it was).
          ...(at.overMenu ? { enabled: false, rest: true } : {}),
          note: at.overMenu ? MID_COMMAND : 'Help with the grind; with the development cheats on, shortcuts in red.',
          act: () => cheatsMenu(g),
        },
        {
          label: 'Save game',
          ...saving,
          act: async () => {
            view.redraw();
            // Named in the log after the prompt, as a command is, the save's note under it (storage.ts autosave).
            say(g, 'Save game');
            autosave(g);
            return 'leave';
          },
        },
        {
          // The last save or one of the seven before it taken up again (storage.ts), as Ultima V's Pause menu and All is
          // lost offer them (the owner's, 2026-12-13): asked first, all played since undone. Anywhere, a fight too, but
          // not over a command's menu.
          label: 'Load a save',
          ...(at.overMenu ? { enabled: false, rest: true, note: MID_COMMAND } : {}),
          act: async () => {
            const kept = localSave.all<U4SaveData>();
            if (kept.length === 0) {
              await showText(g, 'Load a save', wrap('No game has been saved yet.'));
              return;
            }
            const chosen = (await chooseSave(g, 'Load a save', kept)) as Kept<U4SaveData> | null;
            if (!chosen) return;
            if (
              !(await confirm(g, `Back to the game saved ${savedWhen(chosen.data.written, Date.now(), true)}? All played since is undone.`))
            )
              return;
            g.draw.chromeBox?.(null);
            restoreU4(g, chosen.data);
            throw new TakenUp(); // a fresh play screen from it (main.ts), as All is lost's
          },
        },
        {
          label: 'Save and quit',
          ...saving,
          act: async () => {
            if (!(await confirm(g, 'Save the game and leave off playing?'))) return;
            // Left only once it is kept: where it could not be, the player is told, and plays on.
            if (!localSave.write(g)) {
              await showText(
                g,
                'Not saved!',
                wrap('The game could not be saved here. It goes on as it was; the saves before are as they were.'),
              );
              return;
            }
            location.reload();
            return 'leave';
          },
        },
      ];
      bar = await choose(g, 'Paused', lines, bar);
      if (bar <= 0) break;
      const done = await lines[bar].act?.();
      if (done === 'leave') return;
      if (done === 'partyOrder') {
        view.redraw();
        return done;
      }
      view.redraw();
    }
  } finally {
    g.pause(false);
  }
  view.redraw();
}
