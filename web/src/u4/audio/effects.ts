/**
 * effects.ts (Ultima IV)
 *
 * Ultima IV's sound, set up for the engine's: its map (soundMap.ts) made the effects the sound plays by name
 * (ui/sound.ts GameEffects: 1985's speaker for each, the suites' sound, what is waited out and what never lowers the
 * music), its tunes (tunes.ts) the music's set, and the Audio lines in its own words. The game sounds an event with
 * playEffect. Nothing here to tweak: the map is the place.
 */

import { useTunes } from '../../audio/tuneSet.ts';
import type { GameCore } from '../../game/gameCore.ts';
import { useAudioWords, type AudioWords } from '../../game/settings.ts';
import type { GameEffects } from '../../ui/sound.ts';
import { EFFECT_MAP, type EffectEntry, type EffectName } from './soundMap.ts';
import { speakerSound, type SpeakerSound } from './speaker.ts';
import { U4_TUNES } from './tunes.ts';

/**
 * The map as the sound plays it (PcSound's GameEffects): 1985's speaker for each effect, called with the call's
 * argument (speaker.ts takes it where the entry gives none); what the suites play, by the argument where the entry
 * asks it; and the names the game waits out and the ones that never lower the music, from the entries' flags. A name
 * the map lacks plays nothing. (`map` and `render`: the tests' own.)
 */
export function u4Effects(
  map: Readonly<Record<string, EffectEntry>> = EFFECT_MAP,
  render: (sound: SpeakerSound, arg?: number) => Float32Array | null = speakerSound,
): GameEffects {
  const entry = (name: string): EffectEntry | undefined => (Object.hasOwn(map, name) ? map[name] : undefined);
  const named = (flag: 'timed' | 'unducked'): Set<string> => new Set(Object.keys(map).filter((name) => map[name][flag]));
  return {
    speaker: (name, arg) => {
      const sound = entry(name)?.speaker;
      return sound ? render(sound, arg) : null;
    },
    suite: (name, arg) => {
      const e = entry(name);
      if (!e) return 'silent';
      return typeof e.suite === 'function' ? e.suite(arg ?? 0) : e.suite;
    },
    timed: named('timed'),
    unducked: named('unducked'),
  };
}

/**
 * Sound effect `name` of the map, called with `arg` (a spell's cost, its number: as the map's entry takes it), and wait
 * as the map says: nothing with the effects off (the Sound FX level at none), or where the sound names none (the
 * tests' platform, a hush).
 */
export function playEffect(g: GameCore, name: EffectName, arg?: number): Promise<void> {
  if (g.soundOff) return Promise.resolve();
  return g.sound.named?.(name, arg) ?? Promise.resolve();
}

/** The Audio lines' words that are Ultima IV's own (audit §6): its speaker is 1985's; "The Upgrade's music" is its Upgrade's now. */
export const U4_AUDIO_WORDS: AudioWords = {
  sound: { upgrade: "Upgrade (2001): the Upgrade's MIDI and 1985's PC speaker." },
};

/** Ultima IV's music and Audio words, set by its entries (main.ts, the dev title) before any music is asked for. */
export function useU4Sound(): void {
  useTunes(U4_TUNES);
  useAudioWords(U4_AUDIO_WORDS);
}
