import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { SUITES } from '../../src/audio/sfxKeys.ts';
import { SFX_MANIFEST } from '../../src/ui/sfxBank.ts';
import { u4Effects } from '../../src/u4/audio/effects.ts';
import { EFFECT_MAP, type EffectEntry } from '../../src/u4/audio/soundMap.ts';
import { speakerSound } from '../../src/u4/audio/speaker.ts';

/**
 * Ultima IV's effects (docs/u4-sound-audit.md §5): each event its 1985 speaker sound for Upgrade (2001), its suite
 * sound by name or a cue for Classical, Electronic and Ambient, and what is waited out and what never lowers the
 * music. No game files.
 */

const MAP: Readonly<Record<string, EffectEntry>> = EFFECT_MAP;
const fx = u4Effects();
/** The arguments an entry is heard with: its own, or none. */
const argsOf = (e: EffectEntry): (number | undefined)[] => (e.args?.length ? [...e.args] : [undefined]);

describe('Ultima IV’s effects map', () => {
  it('has every event of §5 the port has', () => {
    expect(Object.keys(MAP).length).toBeGreaterThanOrEqual(55);
  });

  it('sounds every entry in every suite: a sound each suite has, a cue, the speaker softened, or silent by design', () => {
    for (const [name, e] of Object.entries(MAP)) {
      expect(e.what, name).not.toBe('');
      for (const arg of argsOf(e)) {
        const key = fx.suite(name, arg);
        if (key === 'silent') continue;
        if (key === null) {
          const pcm = speakerSound(e.speaker!, arg);
          expect(pcm?.length, `${name}: the speaker softened`).toBeGreaterThan(0);
          continue;
        }
        for (const suite of SUITES) expect(SFX_MANIFEST[suite].slices[key], `${name} (${arg}): ${suite} ${key}`).toBeDefined();
      }
    }
  });

  it('keeps 1985’s silence in Upgrade (2001), with the suites’ cue there', () => {
    for (const [name, e] of Object.entries(MAP)) {
      if (e.speaker !== null) continue;
      for (const arg of argsOf(e)) expect(fx.suite(name, arg), name).not.toMatch(/^silent$/);
    }
  });

  it('renders each speaker sound', () => {
    for (const [name, e] of Object.entries(MAP))
      if (e.speaker) for (const arg of argsOf(e)) expect(speakerSound(e.speaker, arg)?.length, name).toBeGreaterThan(0);
  });

  it('waits out the warbles, the cast’s notes, the hurricanes and the shakes', () => {
    expect([...fx.timed].sort()).toEqual(
      [
        'foeSleep',
        'castNotes',
        'warble',
        'shakeClicks',
        'quake',
        'moongate',
        'whirlpool',
        'twister',
        'lbHeal',
        'lbRaise',
        'blessing',
        'levelUp',
        'healed',
        'avatarhood',
      ].sort(),
    );
  });

  it('never lowers the music for the steps, blows and hits', () => {
    expect([...fx.unducked].sort()).toEqual(
      [
        'footstep',
        'hoofstep',
        'fightStep',
        'dungeonStep',
        'blocked',
        'refused',
        'badCommand',
        'cannon',
        'shotHit',
        'foeFire',
        'partyAttack',
        'foeHit',
        'foeBlow',
        'memberHurt',
        'burning',
        'groundBurn',
        'ladderUp',
        'ladderDown',
        'torch',
        'mountHorse',
      ].sort(),
    );
  });

  it('plays a spell by its cost, as Ultima V’s by its circle', () => {
    const cost = (mp: number): string | null => fx.suite('castNotes', mp);
    expect([5, 10, 15, 20, 25, 30, 40, 45].map(cost)).toEqual([
      'spell1',
      'spell2',
      'spell3',
      'spell4',
      'spell5',
      'spell6',
      'spell7',
      'spell8',
    ]);
    expect(cost(35)).toBe('spell7');
    expect(cost(50)).toBe('spell8');
  });

  it('plays a member’s death in their own voice', () => {
    expect(fx.suite('death', 0x0c)).toBe('cue:DeathFemale');
    expect(fx.suite('death', 0x0b)).toBe('cue:DeathMale');
  });

  it('is played: each name is named in the game’s rules (a call, or the step’s click, the swallowing’s choice)', () => {
    const root = fileURLToPath(new URL('../../src/u4', import.meta.url));
    const files: string[] = [];
    const walk = (dir: string): void => {
      for (const f of readdirSync(dir)) {
        const p = join(dir, f);
        if (statSync(p).isDirectory()) {
          if (f !== 'audio') walk(p);
        } else if (f.endsWith('.ts')) files.push(readFileSync(p, 'utf8'));
      }
    };
    walk(root);
    const all = files.join('\n');
    for (const name of Object.keys(MAP)) expect(all, name).toContain(`'${name}'`);
  });
});

describe('the Codex’s right answers (the owner’s, 2026-12-13)', () => {
  it('sounds each of the eleven with a sound from the adventure, none the moongate heard after', () => {
    const keys = Array.from({ length: 11 }, (_, q) => fx.suite('codexFlash', q));
    expect(new Set(keys).size).toBe(11);
    expect(keys).not.toContain('moongate');
    // Honesty to Humility, then Truth, Love and Courage.
    expect(keys).toEqual([
      'spell5',
      'raise',
      'victory1',
      fx.suite('alarm'),
      fx.suite('dispel'),
      fx.suite('levelUp'),
      'cue:Upwards',
      'shrine1',
      fx.suite('castNotes', 45),
      fx.suite('whirlpool'),
      'cue:CombatStart',
    ]);
    expect(MAP.codexFlash.args).toEqual(Array.from({ length: 11 }, (_, q) => q));
    expect(MAP.codexFire).toBeUndefined();
    // The key's flash as passage is granted: a twister swallowing a creature (the owner's, 2026-12-13).
    expect(fx.suite('codexKey')).toBe(fx.suite('swallowedTwister'));
  });
});
