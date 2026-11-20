/**
 * speaker.ts (Ultima IV)
 *
 * 1985's PC speaker sounds, rendered as the port's own code (facts of the routines' loop counts, nothing read from the
 * player's files at run time): AVATAR.EXE's thirteen routines (U4_SOUND.ASM's `sound(n, x)`, the Apple II's numbers),
 * the screen shake's clicks and the title's dissolve, as DOSBox runs them at its default speed (docs/u4-sound-audit.md
 * 2.1). For Upgrade (2001), and softened where a suite has no sound of its own (ui/sound.ts GameEffects).
 *
 * A stub until plan 11b: every sound is none (silence, and no wait). 11b replaces this file, keeping its exports.
 */

/**
 * One of 1985's speaker sounds: a routine of U4_SOUND.ASM's table (0-12: footstep, blocked, what, cannon, player
 * attack, foe attack, damage, firewalk, alert, spell effect, cast, drown, twister) with its argument - where `arg` is
 * absent, the call's own (soundMap.ts) - or the screen shake's clicks, or the title's dissolve.
 */
export type SpeakerSound = { routine: number; arg?: number } | 'shake' | 'dissolve';

/** `sound` as 1985's speaker sounded it, called with `arg`: 44.1 kHz, full scale (0 or 1); null for none. */
export function speakerSound(sound: SpeakerSound, arg?: number): Float32Array | null {
  void sound;
  void arg;
  return null;
}
