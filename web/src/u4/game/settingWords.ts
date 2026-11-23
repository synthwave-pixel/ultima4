/**
 * settingWords.ts
 *
 * What Ultima IV's Gameplay and Appearance lines say where Ultima V's words would be wrong (settings.ts
 * useSettingWords): the rules by what Ultima IV's own change (docs/u4-features.md, The rules), Classic 1985's as
 * Thine Adventure names it (newGame.ts CLASSIC_YEAR); the Retro interface and the DOS font 1985's; Ultima IV's
 * states' letters. The port's own words, each within the four rows under its list. The rest are Ultima V's, true here.
 * At sea (wanderers.ts harmFor): the hull never sinks the ship, and in Story no blow kills - a fight lost aboard still
 * does (death.ts SHIP_LOST), so neither note says the sea never kills.
 */

import { useSettingWords, type SettingWords } from '../../game/settings.ts';
import { CLASSIC_YEAR } from './newGame.ts';

export const U4_SETTING_WORDS: SettingWords = {
  rules: {
    story: 'As Modern, never hungry; no blow at sea kills; asks ere an Eighth is lost.',
    modern: 'Poison, hunger never kill; XP shared; a hull never sinks; arms kept at death.',
    classic: `As in ${CLASSIC_YEAR}, as the Apple II has it: deadly, XP unshared.`,
  },
  interface: {
    standard: `Enhanced: smooth motion, combat aids. Retro: ${CLASSIC_YEAR}'s.`,
    original: `Retro: ${CLASSIC_YEAR}'s. Enhanced: smooth motion, combat aids.`,
  },
  // Good shows no letter (enhanced.ts): Ultima IV has no fourth state.
  statusLetters: "P, S or D on the frame beside a member, as well as their name's colour.",
  font: {
    sixtyfour: "SixtyFour: the port's own letters.",
    dos: `DOS: the ${CLASSIC_YEAR} game's own letters, 8 by 8.`,
  },
};

/** Ultima IV's settings words, set by its entries (main.ts, the dev title) with its looks and sound. */
export function useU4SettingWords(): void {
  useSettingWords(U4_SETTING_WORDS);
}
