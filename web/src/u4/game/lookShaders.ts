/**
 * lookShaders.ts
 *
 * The shader each of Ultima IV's looks starts with (Appearance's Shader; settings.ts useLookShaders), after Ultima III's
 * tile sets (the owner's, 2026-12-25): a colour monitor's mask for the Apple's and the EGA's colours, an LCD for the
 * CGA's four, a Trinitron's stripes for the rest - Remastered's too, and a soft glow for the Upgrade's VGA (2026-12-26).
 * A change of look brings its own; the player may choose another after. The Apple looks were always scanlined before
 * there was a Shader setting (2026-12-15), and a player from then goes on seeing them so, and Remastered plain.
 */

import type { LookShaders } from '../../game/settings.ts';

export const U4_LOOK_SHADERS: LookShaders = {
  starts: {
    'modern-pc': 'Aperture grille',
    'pc-ega': 'Hyllian CRT',
    'pc-cga': 'Sameboy LCD',
    'pc-vga': 'Soft glow',
    apple2: 'Hyllian CRT',
    apple2e: 'Aperture grille',
    apple2c: 'Aperture grille',
    x68k: 'Aperture grille',
    'x68k-original': 'Aperture grille',
    c64: 'Aperture grille',
  },
  lined: ['apple2', 'apple2e', 'apple2c'],
};
