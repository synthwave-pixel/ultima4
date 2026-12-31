/**
 * u4sounds.ts
 *
 * Ultima IV's sound page (u4sounds.html, the dev server): everything its map (u4/audio/soundMap.ts) has, to hear and
 * to tweak by ear - its nine tunes (u4/audio/tunes.ts) in every arrangement each soundtrack plays them in, a button
 * each; each place and set piece of the map's music section, played as the game asks for it (PcSound.music, in the
 * Music picked); each event of its effects section, played as the game plays it (PcSound.named), a button an
 * argument. The sections fill as plans 11b (effects) and 11c (music) fill the map: this page needs no change for them.
 */

import { arrangementsFor, SOUNDTRACKS, type Arrangement, type Occasion, type Soundtrack } from '../audio/soundtracks.ts';
import { EFFECTS_CHOICES, effectsOf, type EffectsChoice, SOUND_CHOICES, soundtrackOf, type SoundChoice } from '../game/settings.ts';
import { u4Effects, useU4Sound } from '../u4/audio/effects.ts';
import { EFFECT_MAP, MUSIC_MAP, type EffectEntry, type MusicEntry } from '../u4/audio/soundMap.ts';
import { U4_TUNE_NAMES, U4_TUNES } from '../u4/audio/tunes.ts';
import { MusicPlayer } from '../ui/music.ts';
import { musicGain, PcSound } from '../ui/sound.ts';

useU4Sound();

const CHOICE_NAMES: Record<SoundChoice, string> = {
  classical: 'Classical',
  electronic: 'Electronic',
  ambient: 'Ambient',
  upgrade: 'Upgrade (2001)',
};
const EFFECTS_NAMES: Record<EffectsChoice, string> = {
  match: 'Match music',
  classical: 'Classical',
  electronic: 'Electronic',
  ambient: 'Ambient',
  speaker: 'PC speaker',
};
const SOUNDTRACK_NAMES: Record<Soundtrack, string> = {
  classical: 'Classical',
  electronic: 'Electronic',
  remastered: 'Ambient (Remastered)',
  original: 'Upgrade (Original)',
};
const OCCASIONS: (Occasion | undefined)[] = [undefined, 'title', 'shrine', 'introduction', 'closing', 'night'];

/** The game's own sound, as Ultima IV's entry makes it: its map's effects, its tunes. */
const sound = new PcSound({ words: (_address, count) => new Array<number>(count).fill(0) }, u4Effects());
const main = document.getElementById('main')!;
const choice = document.getElementById('choice') as HTMLSelectElement;
const effectsChoice = document.getElementById('effectsChoice') as HTMLSelectElement;
const musicLevel = document.getElementById('music') as HTMLInputElement;
const effectsLevel = document.getElementById('effects') as HTMLInputElement;

/** The Music and Sound FX choices and the levels picked above, given to the sound. */
function apply(): void {
  const c = choice.value as SoundChoice;
  sound.setMusicVoice(soundtrackOf(c));
  sound.setEffects(effectsOf({ soundChoice: c, effectsChoice: effectsChoice.value as EffectsChoice }), Number(effectsLevel.value));
  sound.setMusic(Number(musicLevel.value));
  arrangements.volume(musicGain(Number(musicLevel.value)));
}

/** A cell's button. */
function button(cell: HTMLElement, text: string, title: string, act: () => void): HTMLButtonElement {
  const b = Object.assign(document.createElement('button'), { textContent: text, title });
  b.addEventListener('click', () => {
    sound.unlock();
    act();
  });
  cell.appendChild(b);
  return b;
}

/** A section: its heading, and its table with `columns`, or a line saying it is empty and which plan fills it. */
function section(title: string, columns: string[], empty: string | null): HTMLTableSectionElement | null {
  main.appendChild(Object.assign(document.createElement('h2'), { textContent: title }));
  if (empty) {
    main.appendChild(Object.assign(document.createElement('p'), { className: 'empty', textContent: empty }));
    return null;
  }
  const table = document.createElement('table');
  const head = table.createTHead().insertRow();
  for (const c of columns) head.appendChild(Object.assign(document.createElement('th'), { textContent: c }));
  main.appendChild(table);
  return table.createTBody();
}

/** Each arrangement played on its own, as its render made it (a context and player of the page's own). */
const arrangements = (() => {
  let ctx: AudioContext | null = null;
  const player = new MusicPlayer(() => ctx, musicGain(6));
  return {
    async play(tune: string, arrangement: Arrangement): Promise<void> {
      sound.music(0);
      ctx ??= new AudioContext();
      if (ctx.state === 'suspended') await ctx.resume();
      const entry = U4_TUNES.manifest[tune]?.[arrangement];
      if (!entry) return;
      const bytes = await (await fetch(`${import.meta.env.BASE_URL}${U4_TUNES.folder}/${entry.file}`)).arrayBuffer();
      player.play(`${arrangement}/${tune}`, await ctx.decodeAudioData(bytes), entry.loopStart, entry.loopEnd);
    },
    stop: () => player.stop(),
    volume: (v: number) => player.setVolume(v),
  };
})();

function tunes(): void {
  const rendered = U4_TUNE_NAMES.some((t) => Object.keys(U4_TUNES.manifest[t] ?? {}).length > 0);
  const body = section(
    'The tunes',
    ['#', 'Tune', ...SOUNDTRACKS.map((s) => SOUNDTRACK_NAMES[s])],
    rendered ? null : 'Not rendered yet (plan 11c: LARGE.XMI in public/u4music, rendered by the shared render).',
  );
  if (!body) return;
  U4_TUNE_NAMES.forEach((tune, i) => {
    const tr = body.insertRow();
    tr.insertCell().textContent = String(i + 1);
    tr.insertCell().innerHTML = `<b>${tune}</b>`;
    for (const soundtrack of SOUNDTRACKS) {
      const cell = tr.insertCell();
      const all = [...new Set(OCCASIONS.flatMap((o) => arrangementsFor(soundtrack, tune, o, U4_TUNES.picks)))];
      for (const a of all.filter((a) => U4_TUNES.manifest[tune]?.[a]))
        button(cell, a, `${tune} in ${a}`, () => void arrangements.play(tune, a));
    }
  });
}

function music(): void {
  const map: Readonly<Record<string, MusicEntry>> = MUSIC_MAP;
  const rows = Object.entries(map);
  const body = section(
    'The music section',
    ['Name', 'What', 'Tune', 'Occasion', 'Holds', ''],
    rows.length ? null : "Empty until plan 11c fills the map's music section.",
  );
  for (const [name, m] of rows) {
    const tr = body!.insertRow();
    tr.insertCell().innerHTML = `<b>${name}</b>`;
    tr.insertCell().textContent = m.what;
    tr.insertCell().textContent = m.tune ? U4_TUNE_NAMES[m.tune - 1] : '(silence)';
    tr.insertCell().textContent = m.occasion ?? '';
    tr.insertCell().textContent = m.holds;
    button(tr.insertCell(), 'Play', `as the game asks for it, in the Music picked`, () => {
      arrangements.stop();
      sound.music(m.tune, m.occasion);
    });
  }
}

function effects(): void {
  const map: Readonly<Record<string, EffectEntry>> = EFFECT_MAP;
  const rows = Object.entries(map);
  const body = section(
    'The effects section',
    ['Name', 'What', '1985', 'Suites', '', ''],
    rows.length ? null : "Empty until plan 11b fills the map's effects section.",
  );
  for (const [name, e] of rows) {
    const tr = body!.insertRow();
    tr.insertCell().innerHTML = `<b>${name}</b>`;
    tr.insertCell().textContent = e.what;
    const sp = e.speaker;
    tr.insertCell().textContent = !sp
      ? 'silent'
      : typeof sp === 'string'
        ? sp
        : `sound(${sp.routine}${sp.arg !== undefined ? `, ${sp.arg}` : ''})`;
    tr.insertCell().textContent = typeof e.suite === 'function' ? 'by its argument' : (e.suite ?? "1985's, softened");
    tr.insertCell().textContent = [e.timed && 'timed', e.unducked && 'unducked'].filter(Boolean).join(', ');
    const cell = tr.insertCell();
    for (const arg of e.args ?? [undefined])
      button(cell, arg === undefined ? 'Play' : String(arg), name, () => void sound.named(name, arg));
  }
}

for (const c of SOUND_CHOICES)
  choice.appendChild(Object.assign(document.createElement('option'), { value: c, textContent: CHOICE_NAMES[c] }));
for (const c of EFFECTS_CHOICES)
  effectsChoice.appendChild(Object.assign(document.createElement('option'), { value: c, textContent: EFFECTS_NAMES[c] }));
for (const input of [choice, effectsChoice, musicLevel, effectsLevel]) input.addEventListener('change', apply);
document.getElementById('stop')!.addEventListener('click', () => {
  sound.music(0);
  arrangements.stop();
});
apply();
tunes();
music();
effects();
