import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { tuneSet, tuneSource, useTunes } from '../../src/audio/tuneSet.ts';
import { readXmiEvents, xmiSequenceCount } from '../../src/audio/xmi.ts';
import { GameCore } from '../../src/game/gameCore.ts';
import { TUNE_FILES } from '../../src/game/music.ts';
import { effectsNote, musicNote, soundNote, useAudioWords } from '../../src/game/settings.ts';
import { playEffect, U4_AUDIO_WORDS, u4Effects, useU4Sound } from '../../src/u4/audio/effects.ts';
import { EFFECT_MAP, MUSIC_MAP, type EffectEntry, type EffectName, type MusicEntry } from '../../src/u4/audio/soundMap.ts';
import type { SpeakerSound } from '../../src/u4/audio/speaker.ts';
import { U4_TUNE_NAMES, U4_TUNES, U4Tune } from '../../src/u4/audio/tunes.ts';
import { FakePlatform } from '../helpers.ts';
import { U4_GAMEDATA } from './helpers.ts';

/**
 * Ultima IV's sound frame (plan 11a): its nine tunes named as the Upgrade's driver numbers them, each a sequence of
 * LARGE.XMI; its map made the effects the engine's sound plays by name; and its entries setting both, with the Audio
 * lines in its own words.
 */

afterEach(() => {
  useTunes(null);
  useAudioWords(null);
});

describe('Ultima IV’s tunes', () => {
  it('are the Upgrade’s nine, numbered as its driver asks for them, each LARGE.XMI’s sequence before its number', () => {
    expect(U4_TUNES.names).toEqual(U4_TUNE_NAMES);
    expect(U4_TUNE_NAMES).toHaveLength(9);
    expect(U4_TUNE_NAMES[U4Tune.Towns - 1]).toBe('TOWNS');
    expect(U4_TUNE_NAMES[U4Tune.RuleBritannia - 1]).toBe('RULEBRITANNIA');
    expect(U4_TUNE_NAMES[U4Tune.Combat - 1]).toBe('COMBAT');
    expect(U4_TUNE_NAMES[U4Tune.Fanfare - 1]).toBe('FANFARE');
    U4_TUNE_NAMES.forEach((name, i) => expect(tuneSource(U4_TUNES, name)).toEqual({ file: 'LARGE.XMI', sequence: i }));
    expect(U4_TUNES.heardOnce).toEqual(['FANFARE']);
    expect(U4_TUNES.folder).toBe('u4music');
    expect(U4_TUNES.manifestFile).toBe('src/u4/audio/u4MusicManifest.json');
    // Not one shares a name with Ultima V's, whose per-tune tables (the render's treatments) are keyed by name.
    for (const name of U4_TUNE_NAMES) expect(TUNE_FILES).not.toContain(name);
  });

  const large = join(U4_GAMEDATA, 'upgrade', 'LARGE.XMI');
  it.skipIf(!existsSync(large))('are all in the player’s LARGE.XMI (GOG’s Upgrade), each with its notes', () => {
    const file = new Uint8Array(readFileSync(large));
    expect(xmiSequenceCount(file)).toBe(9);
    for (let i = 0; i < 9; i++) {
      const { events, length } = readXmiEvents(file, i);
      expect(
        events.some((e) => e.kind === 'on'),
        U4_TUNE_NAMES[i],
      ).toBe(true);
      expect(length, U4_TUNE_NAMES[i]).toBeGreaterThan(30); // the shortest, Combat, some 41 s (audit 2.2)
    }
  });
});

describe('Ultima IV’s entries', () => {
  it('set its tunes and its Audio words', () => {
    useU4Sound();
    expect(tuneSet()).toBe(U4_TUNES);
    expect(effectsNote('speaker')).toBe('PC speaker: the beeps and clicks of 1985.');
    expect(effectsNote('classical')).toBeUndefined(); // Ultima V's words
    expect(soundNote('upgrade')).toBeUndefined();
    expect(musicNote()).toBeUndefined(); // "The Upgrade's music": its Upgrade's now
    expect(U4_AUDIO_WORDS.effects?.speaker?.length).toBeLessThanOrEqual(63); // three rows of the menu's 21 columns
  });
});

describe('Ultima IV’s map, as the sound plays it', () => {
  const beep = new Float32Array(10);
  const MAP: Record<string, EffectEntry> = {
    bump: { what: 'a bump', speaker: { routine: 1 }, suite: 'blocked', unducked: true },
    gate: { what: 'a gate', speaker: { routine: 9, arg: 0xa0 }, suite: 'moongate', timed: true },
    cast: { what: 'a cast', speaker: { routine: 10 }, suite: (mp) => `spell${mp / 5}` },
    hush: { what: 'nothing then', speaker: null, suite: 'cue:Withdraw' },
  };
  const heard: [SpeakerSound, number | undefined][] = [];
  const fx = u4Effects(MAP, (sound, arg) => (heard.push([sound, arg]), beep));

  it('gives each effect 1985’s speaker, called with the call’s argument', () => {
    expect(fx.speaker('bump')).toBe(beep);
    expect(fx.speaker('cast', 15)).toBe(beep);
    expect(heard).toEqual([
      [{ routine: 1 }, undefined],
      [{ routine: 10 }, 15],
    ]);
    expect(fx.speaker('hush')).toBeNull();
  });

  it('gives the suites’ sound, by the argument where the entry asks it', () => {
    expect(fx.suite('bump')).toBe('blocked');
    expect(fx.suite('cast', 15)).toBe('spell3');
    expect(fx.suite('hush')).toBe('cue:Withdraw');
  });

  it('waits out and leaves unducked what the entries say', () => {
    expect([...fx.timed]).toEqual(['gate']);
    expect([...fx.unducked]).toEqual(['bump']);
  });

  it('plays nothing for a name it lacks', () => {
    expect(fx.speaker('constructor')).toBeNull();
    expect(fx.suite('nosuch')).toBe('silent');
    expect(fx.suite('constructor')).toBe('silent'); // not the object's own
  });

  it('is the map’s own: each entry says what it is, each tune one of the nine (or silence)', () => {
    const real = u4Effects();
    const effects: Readonly<Record<string, EffectEntry>> = EFFECT_MAP;
    const music: Readonly<Record<string, MusicEntry>> = MUSIC_MAP;
    for (const [name, e] of Object.entries(effects)) {
      expect(e.what, name).not.toBe('');
      expect(real.suite(name, e.args?.[0])).not.toBeUndefined();
    }
    for (const [name, m] of Object.entries(music)) {
      expect(m.what, name).not.toBe('');
      expect(m.tune, name).toBeGreaterThanOrEqual(U4Tune.None);
      expect(m.tune, name).toBeLessThanOrEqual(U4Tune.Fanfare);
    }
    expect(real.suite('nosuch')).toBe('silent');
  });
});

/** Invented names, whatever the map holds. */
const ZAP = 'testZap' as string as EffectName;
const BUMP = 'testBump' as string as EffectName;

describe('an effect played (playEffect)', () => {
  it('asks the sound for it by name and argument, and nothing with the effects off', async () => {
    const p = new FakePlatform();
    const g = new GameCore(p);
    const calls: [string, number | undefined][] = [];
    p.sound.named = (name, arg) => (calls.push([name, arg]), Promise.resolve());
    await playEffect(g, ZAP, 15);
    g.soundOff = true;
    await playEffect(g, BUMP);
    expect(calls).toEqual([['testZap', 15]]);
  });

  it('is nothing where the sound names none', async () => {
    const g = new GameCore(new FakePlatform());
    await expect(playEffect(g, ZAP)).resolves.toBeUndefined();
  });
});
