import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { manageSavesMenu } from '../../src/game/characterMenu.ts';
import { editionLines, gameplayLines, settingLines } from '../../src/game/menu.ts';
import { DEFAULTS } from '../../src/game/settings.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { manageSavesLines, systemLines, titleSettingsLines, u4AppearanceLines, u4GameplayLines } from '../../src/u4/game/settingsLists.ts';
import { rangedLine } from '../../src/u4/game/ranged.ts';
import { U4_DEFAULTS } from '../../src/u4/game/savedSettings.ts';
import { newGame } from '../helpers.ts';
import { memoryStore, party } from './magicHelpers.ts';
import { script } from './menuScript.ts';

const labels = (lines: { label: string }[]): string[] => lines.map((l) => l.label);
const ranOut = (play: Promise<unknown>) => expect(play).rejects.toThrow(/ran out of keys/);

beforeEach(memoryStore);
afterEach(() => useStore());

/** The menus as the owner laid them out (2026-12-15): each setting where it belongs, the machine's apart in System. */
describe('the settings lists', () => {
  it('Gameplay: Rules, Auto combat, Quick fights, Ranged, Snap attacks', () => {
    const { g } = party(1);
    g.options = { ...U4_DEFAULTS, input: 'controller' };
    expect(labels(u4GameplayLines(g))).toEqual([
      'Back',
      'Rules: Modern',
      'Auto combat: Off',
      'Quick fights: Off',
      'Ranged: Ultima V',
      'Snap attacks: On',
    ]);
  });

  it('Snap attacks says it also marks the target; no Snap targets line', () => {
    const { g } = party(1);
    const snap = u4GameplayLines(g).find((l) => l.label.startsWith('Snap attacks'))!;
    expect(snap.note).toMatch(/mark/i);
    expect(labels(u4GameplayLines(g)).some((l) => l.startsWith('Snap targets'))).toBe(false);
  });

  it('Appearance: the Interface first, then the look’s lines', () => {
    const { g } = party(1);
    const lines = labels(u4AppearanceLines(g));
    expect(lines.slice(0, 4)).toEqual(['Back', 'Interface: Enhanced', 'Look: Remastered', 'Status letters: Off']);
    expect(lines).toContain('Scanlines: Off');
    expect(lines).toContain('Smooth motion: On');
  });

  it('System: Max input, Auto Pause, Battery saver; Input and Keyboard after a keyboard press', () => {
    const { g } = party(1);
    g.lastSource = 'gamepad';
    expect(labels(systemLines(g))).toEqual(['Back', 'Max input: Medium', 'Auto Pause: Off', 'Battery saver: Off']);
    g.lastSource = 'keyboard';
    expect(labels(systemLines(g)).slice(1, 3)).toEqual(['Input: Controller', 'Keyboard: Auto']);
  });

  it('Manage Saves: Load a save, Export, Import, the edition', () => {
    const { g } = party(1);
    expect(labels(manageSavesLines(g, {}))).toEqual(['Back', 'Load a save', 'Export saved game', 'Import saved game', 'Enhanced Edition']);
  });

  it('load a save is grey mid-command', () => {
    const { g } = party(1);
    const load = manageSavesLines(g, { overMenu: true })[1];
    expect(load.enabled).toBe(false);
    expect(load.note).toMatch(/middle of a command/);
  });

  it('the title’s Settings holds Audio’s two levels and System only', () => {
    const { g } = party(1);
    expect(labels(titleSettingsLines(g))).toEqual(['Back', 'Audio', 'System']);
  });

  it('Retro under Remastered in Appearance asks and changes to PC EGA', async () => {
    const { g, p } = party(1);
    p.keys.push(K.Down, Pad.A); // No, then Yes
    await u4AppearanceLines(g)[1].act?.();
    expect(g.options).toMatchObject({ tileSet: 'original', tiles: 'pc-ega' });
  });
});

describe('the Pause menu laid out anew', () => {
  it('has no Auto combat or Load a save line: Resume, Party order, Audio, Gameplay, Appearance, System, Manage Saves', async () => {
    const { g, p } = party(1);
    const seen = script(g, p, [Pad.Start, 'Resume']);
    await ranOut(new U4Play(g).run());
    expect(seen.find((s) => s.title === 'Paused')?.labels).toEqual([
      'Resume',
      'Party order',
      'Audio',
      'Gameplay',
      'Appearance',
      'System',
      'Manage Saves',
      'Cheats',
      'Save game',
      'Save and quit',
    ]);
  });

  it('the title’s Settings opens Audio with the two levels alone', async () => {
    const { g, p } = party(1);
    const seen = script(g, p, ['Audio', Pad.B, Pad.B]);
    await titleSettingsMenuOf(g);
    expect(seen.find((s) => s.title === 'Audio')?.labels).toEqual(['Back', 'Music level: 60%', 'Sound FX level: 80%']);
  });
});

/** The title's Settings as Ultima IV opens it (GameHooks.titleSettings). */
async function titleSettingsMenuOf(g: Parameters<typeof titleSettingsLines>[0]): Promise<number> {
  const { titleSettingsMenu } = await import('../../src/u4/game/settingsLists.ts');
  return titleSettingsMenu(g);
}

describe('the title’s Manage Saves', () => {
  it('ends with the edition lines (GameHooks.manageSavesLines)', async () => {
    const { g, p } = newGame();
    g.hooks.manageSavesLines = () => editionLines(g);
    let shown: string[] = [];
    p.next = () => {
      if (g.menuShown?.title === 'Manage Saves') shown = [...g.menuShown.labels];
      return Pad.B;
    };
    await manageSavesMenu(g, async () => {});
    expect(shown.at(-1)).toBe('Enhanced Edition');
  });
});

describe('Ultima V’s Settings and Gameplay are unchanged', () => {
  it('lists the same lines as before with no hooks', () => {
    const { g } = newGame();
    g.options = { ...DEFAULTS };
    g.lastSource = 'gamepad';
    expect(labels(settingLines(g, true))).toEqual(['Back', 'Battery saver: Off', 'Audio', 'Gameplay', 'Appearance', 'Enhanced Edition']);
    expect(labels(gameplayLines(g))).toEqual([
      'Back',
      'Interface: Enhanced',
      'Auto Pause: Off',
      'Rules: Modern',
      'Snap attacks: On',
      'Snap targets: On',
      'Max input: Medium',
      'Quick fights: Off',
    ]);
    g.hooks.gameplayLines = () => [rangedLine(g)];
    expect(labels(gameplayLines(g))).toContain('Ranged: Ultima IV'); // a missing Ranged reads as Ultima IV's
  });
});
