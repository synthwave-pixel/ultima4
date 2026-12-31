import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GameCore } from '../../src/game/gameCore.ts';
import { appearanceLines, audioLines, gameplayLines, settingLines, wrap } from '../../src/game/menu.ts';
import { EFFECTS_CHOICES, FONTS, RULES, SOUND_CHOICES, useAudioWords, useLooks, useSettingWords } from '../../src/game/settings.ts';
import { useU4Sound } from '../../src/u4/audio/effects.ts';
import { CLASSIC_YEAR } from '../../src/u4/game/newGame.ts';
import { U4_SETTING_WORDS, useU4SettingWords } from '../../src/u4/game/settingWords.ts';
import { LOOK_ORDER, u4LookNotes } from '../../src/u4/ui/periodLooks.ts';
import { FakePlatform } from '../helpers.ts';

/**
 * Ultima IV's own words for the settings' notes (u4/game/settingWords.ts, through settings.ts useSettingWords), with
 * its Look and Audio words (useLooks' notes, useAudioWords): every note fits the four rows at the foot of its list, and
 * none says Ultima V's year or what only Ultima V has.
 */

beforeEach(() => {
  useLooks(LOOK_ORDER, u4LookNotes());
  useU4Sound();
  useU4SettingWords();
});
afterEach(() => {
  useLooks(null);
  useAudioWords(null);
  useSettingWords(null);
});

/** Every note of every list of settings, in each interface, each of Ultima IV's looks, each font, Sound and rules. */
function everyNote(): { where: string; note: string }[] {
  const g = new GameCore(new FakePlatform());
  g.lastSource = 'keyboard'; // the Input line with it
  const out: { where: string; note: string }[] = [];
  for (const tileSet of ['standard', 'original'] as const)
    for (const tiles of LOOK_ORDER)
      for (const font of FONTS)
        for (const soundChoice of SOUND_CHOICES)
          for (const rules of RULES)
            for (const statusLetters of [false, true]) {
              Object.assign(g.options, { tileSet, tiles, font, soundChoice, rules, statusLetters });
              g.options.effectsChoice =
                EFFECTS_CHOICES[(SOUND_CHOICES.indexOf(soundChoice) + RULES.indexOf(rules)) % EFFECTS_CHOICES.length];
              for (const s of [...settingLines(g, true), ...gameplayLines(g), ...appearanceLines(g), ...audioLines(g)])
                if (s.note) out.push({ where: `${tileSet} ${tiles} ${s.label}`, note: s.note });
            }
  return out;
}

describe("Ultima IV's settings notes", () => {
  it('each fit the four rows at the foot of the list', () => {
    for (const { where, note } of everyNote()) expect(wrap(note).length, `${where}: ${note}`).toBeLessThanOrEqual(4);
  });

  it("never say Ultima V's year, its name, or what Ultima IV has not (the Path, a C for charmed, the Modern look)", () => {
    for (const { where, note } of everyNote()) {
      expect(note, where).not.toMatch(/1988|Ultima V\b|\bPath\b|\bD or C\b|Modern look/);
    }
  });

  it("say Classic is 1985's, as the new character's Thine Adventure does", () => {
    expect(CLASSIC_YEAR).toBe(1985);
    expect(U4_SETTING_WORDS.rules?.classic).toMatch(new RegExp(`^As in ${CLASSIC_YEAR}\\b`));
    expect(U4_SETTING_WORDS.interface?.standard).toContain(`${CLASSIC_YEAR}'s`);
    expect(U4_SETTING_WORDS.interface?.original).toContain(`${CLASSIC_YEAR}'s`);
    expect(U4_SETTING_WORDS.font?.dos).toContain(`${CLASSIC_YEAR}`);
  });

  it("give every rules choice, both interfaces and the status letters their own words, Ultima IV's letters alone", () => {
    expect(Object.keys(U4_SETTING_WORDS.rules ?? {}).sort()).toEqual([...RULES].sort());
    expect(Object.keys(U4_SETTING_WORDS.interface ?? {}).sort()).toEqual(['original', 'standard']);
    // Ultima IV's states: Good shows no letter (u4/game/enhanced.ts), Poisoned, Sleeping and Dead their own.
    expect(U4_SETTING_WORDS.statusLetters).toMatch(/^P, S or D /);
  });

  it("are set by Ultima IV's entries, the game's and the dev title's, beside its looks and sound", () => {
    for (const entry of ['../../src/u4/main.ts', '../../src/dev/u4title.ts']) {
      const src = readFileSync(new URL(entry, import.meta.url), 'utf8');
      expect(src, entry).toMatch(/useU4Sound\(\);\n\s*useU4SettingWords\(\);/);
    }
  });
});
