# Ultima IV's sound, 11a: the shared seams and Ultima IV's sound frame - Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The seams Ultima IV's sound is built on, upstream first and with no change for Ultima V (a game's own tune
set, the nth sequence of an XMI, a named effect with the game's own speaker render and timed and unducked names, the
Audio lines in a game's own words), and Ultima IV's frame on them (one sound map, its nine tunes named, the entries
setting them, Ultima V's music out of the build, a sound page), so 11b (effects) and 11c (music) run in parallel.

**Architecture:** A game describes its music as one `TuneSet` (`audio/tuneSet.ts`: names, sources, heard-once, picks,
manifest, folder) set by its entry (`useTunes`, Ultima V's by default, as `useLooks`); the player (`ui/sound.ts`) and
the render (`tools/music/render.ts renderTunes`) read it. A game names its effects through a `GameEffects` given to
`PcSound` (its speaker render, its suite key, its timed and unducked names) and plays them with `Sound.named`. Ultima
IV's map (`u4/audio/soundMap.ts`) is the only place its sound is tweaked; `u4/audio/effects.ts` turns it into the
`GameEffects` and the entries' set-up.

**Tech Stack:** TypeScript, Vite, Vitest, Web Audio; node + `tools/node-ts.mjs` for the render.

**Spec:** `docs/u4-sound-audit.md` (§4, §5, §6, §7 item 1, §8 with "The owner's answers" and "My calls", which are
taken as written); Ultima V's sound design as the baseline: `docs/superpowers/specs/2026-10-27-unified-sound-design.md`,
`docs/superpowers/plans/2026-10-27-unified-sound.md`, `web/tools/music/README.md`.

## Global Constraints

- Upstream first: every change outside `web/src/u4`, `web/tests/u4`, `web/src/dev/u4*`, `web/u4*.html`,
  `web/tools/dev`, `docs` is ONE ultima5 PR (branch `u4-sound-seams` off `origin/main`), merged into this branch, with
  no behaviour change for Ultima V and no Ultima IV text, art or music in it (test names and words invented).
- Ultima V plays and renders the same: its tests unchanged and passing; its default set, its timed and unducked names,
  its Audio notes as now.
- The Upgrade's MIDI may ship (the spec); 11a ships none of it (11c brings `LARGE.XMI`). No Ultima IV text or art.
- Owner's answers: (1)(a) the Upgrade's nine only; (2)(b) the Apple's placement where it has music, else the
  Upgrade's (11c). "My calls" as written: the speaker comes with Upgrade (2001); the suites by Ultima V's names; the
  game's timing from 1985's sound; `LARGE.XMI` in its own folder; Ultima V's music out of Ultima IV's build.
- Mappings tweakable: one map file, effects and music sections; renders re-runnable by one documented command.
- Controller-first: no new prompt in the game (the sound page is a dev page).
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. No push of ultima4, no merge
  into main. ultima5 PR #41 (`u4-looks-pc`) also touches `game/menu.ts` and `game/settings.ts`: keep this PR's hunks
  away from its (the Look lines and `Tiles`), and say so in the PR.

## Interfaces (the contract 11b and 11c build on)

Shared (from Task 1-3):

```ts
// web/src/audio/tuneSet.ts
export interface TuneSource { file: string; sequence: number }        // a file in the set's folder, its nth XMI sequence
export interface TuneSet {
  names: readonly string[];          // tune n is names[n-1] (Sound.music's number); key in picks/manifest; render's file stem
  sources?: Readonly<Record<string, TuneSource>>;  // absent for a name: { file: name, sequence: 0 }
  heardOnce: readonly string[];      // rendered with a rest before it comes round; not eased (tools/music)
  picks: Picks;                      // audio/soundtracks.ts: Classical's and Electronic's arrangements by name
  manifest: MusicManifest;           // the render's manifest (imported JSON)
  folder: string;                    // under web/public/: sources and renders; fetched from BASE_URL + folder
  manifestFile: string;              // from web/: where the render writes the manifest
}
export function useTunes(set: TuneSet | null): void;   // null: Ultima V's (game/music.ts ULTIMA5_TUNES)
export function tuneSet(): TuneSet;
export function tuneSource(set: TuneSet, name: string): TuneSource;
export function heardOnce(name: string): boolean;      // of the set in use
// web/src/audio/soundtracks.ts: export type Picks; arrangementsFor(soundtrack, name, occasion?, picks = PICKS); arrangementsOf(name, picks = PICKS)
// web/src/audio/xmi.ts: readXmiEvents(file, sequence = 0); xmiSequenceCount(file): number
// web/tools/music/render.ts: renderJobs(set, args): RenderJob[]; renderTunes(set, args): Promise<void>
// web/src/ui/sound.ts
export interface GameEffects {
  speaker(name: string, arg?: number): Float32Array | null;   // 1985's sound, 44.1 kHz, full scale; null: silent then
  suite(name: string, arg?: number): string | null;  // a suite key ('blocked', 'cue:Attack', or 'silent'); null: speaker softened
  timed: ReadonlySet<string>;        // mixer names the game waits out (replace Ultima V's TIMED for this game)
  unducked: ReadonlySet<string>;     // mixer names that never lower the music (replace Ultima V's UNDUCKED)
}
// new PcSound(words, effects?: GameEffects); PcSound.named(name, arg?)
// web/src/game/io.ts Sound: named?(name: string, arg?: number): Promise<void>
// web/src/game/settings.ts
export interface AudioWords { sound?: Partial<Record<SoundChoice, string>>; music?: string }
export function useAudioWords(words: AudioWords | null): void;
export function soundNote(c: SoundChoice): string | undefined;
export function musicNote(): string | undefined;
```

`PcSound.named(name, arg)`: the wait is 1985's: `timed` ? the speaker render's whole length : at most `PACE` (0.1 s);
no speaker render, no wait. Upgrade (2001) plays the speaker render (none where it is null). A suite plays its sound
for `suite(name, arg)` (varied in pitch where the key is in `REPEATED`), or, where the suite has no such key or the
key is null, the speaker render softened; `'silent'` plays nothing. A key the suite has but whose file has not come
yet is silent, as Ultima V's.

Ultima IV's (Tasks 5-6). **11b owns** the effects section of `soundMap.ts` and `u4/audio/speaker.ts` (replacing the
stub, same exports), and the calls in `u4/game`; **11c owns** the music section of `soundMap.ts`, `U4_PICKS` and
`U4_HEARD_ONCE` in `u4/audio/tunes.ts`, `u4MusicManifest.json` (written by the render), `web/public/u4music/`,
`web/tools/music/u4render.ts`, a `u4music` npm script, the `vite.config.ts` runtime caching of `/u4music/`, and the
music state in `u4/game`. Neither edits `u4/audio/effects.ts`, `src/dev/u4sounds.ts` or the other's section: the sound
page lists both sections as they fill.

**The shared game files** (combat, Lord British, shops, shrines, camp, death, the Codex and the end sound and change
the music at the same moments): 11c keeps its music state in a new module of its own, `web/src/u4/game/music.ts`
(the place's tune, a set piece's until the next prompt or its end), and adds to the game files only one-line calls
into it (`musicFor…(g)` / `playSetPiece(g, name)`), each on a line of its own, never inside an 11b call's statement;
11b adds only one-line `playEffect(g, …)` calls and touches no music. Where both add a line at the same spot, the plan
merged second takes both lines (sound first, then music, unless the moment says otherwise) and reruns the full suite;
neither rewrites the other's lines.

```ts
// web/src/u4/audio/tunes.ts
export const U4Tune = { None: 0, Towns: 1, Britannia: 2, Dungeons: 3, Castles: 4, RuleBritannia: 5, Shops: 6, Shrines: 7, Combat: 8, Fanfare: 9 } as const;
export const U4_TUNE_NAMES = ['TOWNS', 'BRITANNIA', 'DUNGEONS', 'CASTLES', 'RULEBRITANNIA', 'SHOPS', 'SHRINES', 'COMBAT', 'FANFARE'] as const;
export const U4_HEARD_ONCE: readonly string[];  // ['FANFARE']
export const U4_PICKS: Picks;                    // {} until 11c
export const U4_TUNES: TuneSet;                  // folder 'u4music', manifestFile 'src/u4/audio/u4MusicManifest.json', sources LARGE.XMI 0-8
// web/src/u4/audio/speaker.ts (stub; 11b)
export type SpeakerSound = { routine: number; arg?: number } | 'shake' | 'dissolve';
export function speakerSound(sound: SpeakerSound, arg?: number): Float32Array | null;   // stub: null
// web/src/u4/audio/soundMap.ts
export interface EffectEntry {
  what: string;                       // the event, for the reader and the sound page
  speaker: SpeakerSound | null;       // 1985's; a routine's arg absent: the call's own arg; null: silent in 1985
  suite: SuiteSound | ((arg: number) => SuiteSound);   // SuiteSound = string | null ('silent' one of the strings)
  timed?: boolean;                    // the picture follows the sound: waited out
  unducked?: boolean;                 // heard often: never lowers the music
  args?: readonly number[];           // the args the sound page plays it with (one button each)
}
export const EFFECT_MAP = { /* 11b */ } as const satisfies Record<string, EffectEntry>;
export type EffectName = keyof typeof EFFECT_MAP;
export interface MusicEntry {
  what: string;
  tune: number;                       // U4Tune (U4Tune.None: silence)
  occasion?: Occasion;                // its own arrangements (audio/soundtracks.ts)
  holds: 'place' | 'prompt' | 'end';  // a place's tune; a set piece's until the next prompt, or until it ends
}
export const MUSIC_MAP = { /* 11c */ } as const satisfies Record<string, MusicEntry>;
export type MusicName = keyof typeof MUSIC_MAP;
// web/src/u4/audio/effects.ts (11a; neither 11b nor 11c edits it)
export function u4Effects(map = EFFECT_MAP, render = speakerSound): GameEffects; // the tests pass their own
export function playEffect(g: GameCore, name: EffectName, arg?: number): Promise<void>; // g.soundOff: nothing
export const U4_AUDIO_WORDS: AudioWords;
export function useU4Sound(): void;                                          // useTunes(U4_TUNES) + useAudioWords(U4_AUDIO_WORDS)
```

How each plan uses it (as built, PR #42):
- **11b**: fill `EFFECT_MAP` (keep `as const satisfies Record<string, EffectEntry>`; read it elsewhere through a
  `Readonly<Record<string, EffectEntry>>` const, not a cast: lint rejects a cast once the map is filled), replace
  `speaker.ts` (same exports), call `playEffect(g, name, arg)` from `u4/game`. The mixer's names are the map's names;
  a direct `cue(g, ...)` call is `cue:<Name>` to the mixer and is unducked only if the map lists it. `GameCore`'s hush
  has no `named`, so a hushed effect is silent with no wait.
- **11c**: `public/u4music/LARGE.XMI` + README of credits; `tools/music/u4render.ts` is
  `await renderTunes(U4_TUNES, process.argv.slice(2))` (`renderTunes` from `./render.ts`; it writes
  `public/u4music/<arrangement>/` and `u4MusicManifest.json`), with `"u4music"` in `package.json` like `"music"`
  and a line in `tools/music/README.md`; fill `MUSIC_MAP`, `U4_PICKS`; the music state calls `g.sound.music(tune,
  occasion)`; add `/u4music/` to `vite.config.ts` runtime caching (`withoutUltima5Music` already drops `/music/`).
  Per-tune render treatments (Remastered moods, ominous/mellow/serene) are keyed by Ultima V's names: Ultima IV's
  nine take the defaults (calm) unless a later upstream seam adds them to the set.

## Review Focus

1. A second set in use, then Ultima V's again (`useTunes(null)`): the player's choice is Ultima V's again and a tune
   asked for afresh is fetched from `/music/` (Task 1 test).
2. A named effect when no `GameEffects` were given (Ultima V's `PcSound`): resolves at once, plays nothing, no throw
   (Task 2 test).
3. A named effect whose name the map lacks (a typo in a call): silent, no wait, no throw (Task 2 and Task 6 tests).
4. An XMI asked for a sequence it has not: throws `no sequence n`, never plays another tune's notes (Task 1 test).
5. A level of 0 or Upgrade (2001) with a name 1985 left silent: nothing sounds and nothing is waited (Task 2 test).

---

## Stage 1: upstream (ultima5 worktree `ultima5/.worktrees/u4-sound-seams`, branch `u4-sound-seams`)

### Task 1: A game's own tunes, and the nth sequence

**Files:**
- Create: `web/src/audio/tuneSet.ts`; Test: `web/tests/tuneSet.test.ts`
- Modify: `web/src/audio/soundtracks.ts` (`Picks`, picks parameters), `web/src/audio/xmi.ts`, `web/src/game/music.ts`
  (`ULTIMA5_TUNES`), `web/src/ui/sound.ts` (`music`, `decode`), `web/tools/node-ts.mjs` (JSON as Vite gives it),
  `web/tools/music/render.ts` (`renderJobs`, `renderTunes`, main guarded), `web/tools/music/styles/arrange.ts`,
  `web/tools/music/styles/orchestrate.ts` (`heardOnce`), `web/tools/music/README.md`
- Test: `web/tests/xmi.test.ts`, `web/tests/musicLoad.test.ts`

**Interfaces:** Produces `tuneSet.ts`, `Picks`, `readXmiEvents(file, sequence)`, `xmiSequenceCount`, `renderJobs`,
`renderTunes`, `ULTIMA5_TUNES` as in Interfaces. `RenderJob = { tune: string; arrangement: Arrangement; source:
TuneSource; rest: number }`.

- [ ] **Step 1: Write the failing tests**
  - `tuneSet.test.ts` "is Ultima V's unless a game sets its own": `tuneSet()` is `ULTIMA5_TUNES`; its `names` are
    `TUNE_FILES`, `heardOnce` `HEARD_ONCE`, `picks` `PICKS`, `manifest` `MUSIC`, `folder` `'music'`, `manifestFile`
    `'src/audio/musicManifest.json'`. "a second game's set, and back": `useTunes(OTHER)` (names `['ONE','TWO']`,
    sources `{ TWO: { file: 'BOTH.XMI', sequence: 1 } }`, heardOnce `['TWO']`, picks `{ ONE: { classical: { usual:
    ['piano'] }, electronic: { usual: ['grid'] } } }`); `heardOnce('TWO')` true, `heardOnce('ONE')` false;
    `tuneSource(OTHER,'ONE')` = `{ file: 'ONE', sequence: 0 }`; `arrangementsFor('classical','ONE',undefined,OTHER.picks)`
    = `['piano']`; `arrangementsOf('ONE', OTHER.picks)` = `['original','remastered','piano','grid']`; `useTunes(null)`
    → `ULTIMA5_TUNES`.
  - "the render makes Ultima V's as before": `renderJobs(ULTIMA5_TUNES, [])` equals every `TUNE_FILES` × its
    `arrangementsOf`, source `{ file: t, sequence: 0 }`, rest 5 for `HEARD_ONCE` else 0; `['original','BRITLAND.XMI']`
    → one job; `renderJobs(OTHER, [])` gives TWO's source `BOTH.XMI` sequence 1; an unknown word throws `Not an
    arrangement or a tune`.
  - `xmi.test.ts` "reads each sequence of a file of several": a built `FORM XDIR` + `CAT XMID` with two `FORM XMID`
    (notes 60, 64): count 2, sequence 0's note 60, sequence 1's 64, sequence 2 throws `no sequence 2`; each Ultima V
    file has one (`xmiSequenceCount` 1).
  - `musicLoad.test.ts` "a second game's tunes": with OTHER's manifest `{ ONE: { remastered: { file:
    'remastered/ONE.0000abcd.ogg', loopStart: 0.5, loopEnd: 9 } } }` and folder `'other'`, `music(1)` fetches
    `/other/remastered/ONE.0000abcd.ogg` and plays it once decoded; `music(2)` (no render) plays nothing; back on
    Ultima V's, Britannia fetches from `/music/`.
- [ ] **Step 2: Run them** - `npx vitest run tests/tuneSet.test.ts tests/xmi.test.ts tests/musicLoad.test.ts`:
  FAIL (no module `tuneSet.ts`, no second argument).
- [ ] **Step 3: Implement.** `tuneSet()` returns `current ?? ULTIMA5_TUNES` (read lazily: no import-order trap).
  `soundtracks.ts` stays a leaf (picks passed in). `xmi.ts`: collect each `FORM` of type `XMID` walking `FORM`/`CAT`,
  then `EVNT` inside the nth. `ui/sound.ts`: the tune's name, picks, manifest and folder from `tuneSet()`; the
  decoded key and the ask include the folder. `node-ts.mjs`: a `.json` outside node_modules loads as `export default
  <json>`. `render.ts`: `renderTunes` calls `useTunes(set)` (the styles' heard-once follows it), reads each job's
  source with its sequence, writes under `public/<folder>/<arrangement>/` and to `set.manifestFile`; the command runs
  only as the entry (`process.argv[1] === fileURLToPath(import.meta.url)`), with `ULTIMA5_TUNES`.
- [ ] **Step 4: Run them, then `npm test` (Ultima V's music, render, rewrites and sound tests unchanged): PASS.**
  Check `node --import ./tools/node-ts.mjs tools/music/render.ts nosuch` fails with "Not an arrangement or a tune"
  (the entry runs, the JSON loads).
- [ ] **Step 5: Commit.**

### Task 2: A named effect

**Files:** Modify `web/src/game/io.ts` (`Sound.named?`), `web/src/ui/sound.ts` (`GameEffects`, constructor,
`named`, the mixer's timed/unducked, `ducks(name, played, unducked = UNDUCKED)`); Test: `web/tests/namedEffects.test.ts`
(no game files: a fake AudioContext noting each buffer's samples, its start and any duck).

- [ ] **Step 1: Write the failing tests** (`EFFECTS`: `zap` speaker 4410 samples of 1, suite `null`; `ping` timed,
  speaker 8820 samples, suite `'silent'`; `hum` unducked, 44100 samples, suite `'nosuch'`; `mute` speaker null):
  "plays the speaker as it sounded in Upgrade (2001)" (buffer equals `zap`'s); "softens it in a suite with no such
  sound" (equals `soften(zap)`); "plays nothing for silent, and a key whose file has not come" (`'silent'`;
  `'blocked'` before the suite loads); "waits 1985's sound out only where timed" (`ping` ≥ 150 ms; `zap` < 90 ms;
  `mute` < 20 ms); "lowers the music under a long one but the game's unducked" (`hum` no duck; a 1 s non-unducked
  does); "nothing at level 0, and nothing for a name the game lacks"; "Ultima V's sound, with no game effects,
  plays nothing and does not throw".
- [ ] **Step 2: Run** `npx vitest run tests/namedEffects.test.ts`: FAIL (`named` is not a function).
- [ ] **Step 3: Implement** as the Interfaces say; Ultima V's `PcSound` (no `GameEffects`) keeps `TIMED`/`UNDUCKED`.
- [ ] **Step 4: Run it, `tests/sound.test.ts`, `tests/waterfall.test.ts`, `tests/sfxBank.test.ts`: PASS.**
- [ ] **Step 5: Commit.**

### Task 3: The Audio lines in a game's own words, and the PR

**Files:** Modify `web/src/game/settings.ts` (after `effectsOf`), `web/src/game/menu.ts` (`musicLine`, `soundLine`;
imports after `type SoundChoice`); Test: `web/tests/audioWords.test.ts`.

- [ ] **Step 1: Write the failing test**: `audioLines(g)` says Ultima V's notes by default (`"The Upgrade's music:
  Off, or 10% to 100%."`, `"Upgrade (2001): the Upgrade's MIDI and 1988's PC speaker."`); after
  `useAudioWords({ sound: { upgrade: 'Upgrade (2001): a tin whistle.' }, music: 'The fan music: Off, or 10% to 100%.' })`
  those lines say the game's (Classical's still Ultima V's); `useAudioWords(null)` puts them back.
- [ ] **Step 2: Run**: FAIL. **Step 3: Implement.** **Step 4: Run**: PASS.
- [ ] **Step 5: Checks** (from `web/`): `npm run -s lint`, `npm run -s build`, `npx prettier --check src tests tools`,
  `npm test`, `npm run -s test:nodata`. Commit; push (`git -c credential.helper= -c
  'credential.helper=!gh auth git-credential' push -u origin u4-sound-seams`, else plain); `gh pr create` on
  synthwave-pixel/ultima5, body generic, naming #41's overlap, ending with the Claude Code line. Not merged.

## Stage 2: Ultima IV (this worktree)

### Task 4: The seams merged, and their notes

- [ ] Merge `u4-sound-seams` (from the ultima5 worktree) into this branch; resolve any conflict with #41's hunks
  (already here). `npm test` and `npm run -s build` pass.
- [ ] Write `docs/upstream-u4-sound-seams-notes.md` as the other `docs/upstream-*-notes.md` (problem, design, log,
  checks, PR URL, merge commit). Commit.

### Task 5: Ultima IV's tunes and its map

**Files:** Create `web/src/u4/audio/tunes.ts`, `web/src/u4/audio/u4MusicManifest.json` (`{}`),
`web/src/u4/audio/soundMap.ts`, `web/src/u4/audio/speaker.ts` (stub), `web/src/u4/audio/effects.ts`; Test:
`web/tests/u4/sound.test.ts`.

**Interfaces:** as above (Ultima IV's block).

- [ ] **Step 1: Write the failing tests**: the nine named in the driver's order (`U4Tune.Towns` 1 ... `Fanfare` 9,
  `U4_TUNE_NAMES[U4Tune.Combat - 1]` = `'COMBAT'`), each sourced from `LARGE.XMI` sequence n-1, folder `'u4music'`, no
  name shared with Ultima V's `TUNE_FILES`; the player's `upgrade/LARGE.XMI` (GOG copy, where present) has nine
  sequences, each reading notes; `useU4Sound()` makes `tuneSet()` `U4_TUNES` and the Sound note for Upgrade (2001)
  say 1985's PC speaker; `u4Effects()` on an empty map: `speaker('x')` null, `suite('x')` `'silent'`, empty sets;
  `playEffect` passes name and arg to `g.sound.named`, and nothing when `g.soundOff`.
- [ ] **Step 2: Run** `npx vitest run tests/u4/sound.test.ts`: FAIL. **Step 3: Implement.** `u4Effects` reads each
  entry once (`speaker` → `speakerSound(entry.speaker, arg)`, `suite` a key or the function's answer, sets from the
  flags). The map's header says how to tweak and what plays where; the sections are marked for 11b and 11c.
- [ ] **Step 4: Run**: PASS. **Step 5: Commit.**

### Task 6: The entries, the build without Ultima V's music, the sound page

**Files:** Modify `web/src/u4/main.ts`, `web/src/dev/u4title.ts`, `web/vite.config.ts` (one import, one plugin
line); Create `web/tools/dev/u4build.ts` (`withoutUltima5Music(): Plugin`), `web/u4sounds.html`,
`web/src/dev/u4sounds.ts`; Test: `web/tests/u4/build.test.ts`.

- [ ] **Step 1: Failing test**: the plugin (apply `'build'`) removes `<outDir>/music` from a temp dir and leaves
  `<outDir>/sfx` and `<outDir>/u4music`.
- [ ] **Step 2: Run**: FAIL. **Step 3: Implement**; `main.ts` calls `useU4Sound()` with the other `use*` calls and
  makes `new PcSound(words, u4Effects())`; `u4title.ts` calls `useU4Sound()`. The page (dev server only, like the
  other u4 pages): the Sound choice and soundtrack chosen at the top; the nine tunes with a play button per soundtrack
  ("not rendered yet" where the manifest has none) and Stop; `MUSIC_MAP` rows (what, tune, play); `EFFECT_MAP` rows
  (what, one button per `args` or one, through `PcSound.named`). Empty sections say which plan fills them.
- [ ] **Step 4: Run** the test; `npm run -s build`; `du -sk dist` and `ls dist` (no `music/`), compared with the
  build before (75,276 KB, `dist/music` 65,240 KB). **Step 5: Commit.**

### Task 7: Checks and review

- [ ] `npm run -s lint`, `npm run -s build`, `npx prettier --check src tests tools`, `npm test`,
  `npm run -s test:nodata`, `node --import ./tools/node-ts.mjs tools/sim/u4fuzz.ts fights=2000` ("0 with faults").
- [ ] The whole branch reviewed by a fresh reviewer; Critical and Important findings fixed with tests.
