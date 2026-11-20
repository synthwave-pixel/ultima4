# Upstream PR #42: a game's own tunes, the nth sequence of an XMI, effects by name, the Audio lines in a game's words — working notes

2026-11-19. For ultima5, off `origin/main` (`3023424`, #39 merged; #41 still open): worktree
`scratchpad/u4-sound-seams` (the session refused `ultima5/.worktrees/`), branch `u4-sound-seams`, commits `0ec3f6e`,
`b02070f`, `6f3cd23`, PR #42 (base `main`, https://github.com/synthwave-pixel/ultima5/pull/42). Plan 11a, tasks 1-3
(`docs/superpowers/plans/2026-11-19-u4-sound-seams.md`). No behaviour change for Ultima V.

## The problem

Plan 11 (`docs/u4-sound-audit.md` §4, §7 item 1) plays Ultima IV's sound on Ultima V's system, which knew one game:
its tune list (`game/music.ts TUNE_FILES`), heard-once list, picks (`soundtracks.ts PICKS`), manifest and folder
(`public/music`) were read directly by the player and the render; the XMI reader read a file's first sequence only
(the Upgrade's `LARGE.XMI` holds all nine of Ultima IV's tunes); effects were known only by Ultima V's routine
numbers (`effects.ts identify`), with Ultima V's timed and unducked names; and the Audio lines said Ultima V's words
("1988's PC speaker").

## The design

- `audio/tuneSet.ts`: `TuneSet { names, sources?, heardOnce, picks, manifest, folder, manifestFile }`; `useTunes(set |
  null)` (null: Ultima V's), `tuneSet()` (read lazily, so module order cannot matter), `tuneSource(set, name)` (absent:
  the file of that name, sequence 0), `heardOnce(name)`. `game/music.ts ULTIMA5_TUNES` is Ultima V's.
- `soundtracks.ts`: `Picks`; `arrangementsFor(..., picks = PICKS)`, `arrangementsOf(name, picks = PICKS)` - a leaf
  still (no import of the set: that would be a cycle through `game/music.ts`).
- `ui/sound.ts music`/`decode`: the name, picks, manifest and folder from `tuneSet()`; the ask and the decoded key
  carry the folder.
- `tools/music/render.ts`: `renderJobs(set, args)` (pure, tested), `renderTunes(set, args)` (sets the set in use so the
  styles' `heardOnce` follows it; reads each job's source and sequence; writes under `public/<folder>/` and to
  `manifestFile`); the command runs only as the entry, with Ultima V's set. `styles/arrange.ts`, `orchestrate.ts`
  ask `heardOnce(tune)`.
- `tools/node-ts.mjs`: a JSON file outside node_modules loads as its contents (the sets import their manifests, and
  the render imports the sets in node).
- `audio/xmi.ts`: `readXmiEvents(file, sequence = 0)` over every `FORM XMID` in order; `xmiSequenceCount(file)`.
- `game/io.ts Sound.named?(name, arg)`; `ui/sound.ts GameEffects { speaker, suite, timed, unducked }`, `new PcSound(
  words, effects?)`, `named`: Upgrade (2001) plays the speaker render; a suite its named key (pitch-varied when the key
  is in `REPEATED`) or the speaker softened (no key, or a key it lacks); `'silent'` nothing; the wait the speaker
  render's (whole where timed, `PACE` else, none without one); a game's timed/unducked replace Ultima V's.
  `ducks(name, played, unducked = UNDUCKED)`.
- `game/settings.ts AudioWords`, `useAudioWords`, `soundNote`, `musicNote`; `game/menu.ts` says them first.

## Log

- Tests first: `tuneSet.test.ts`, `namedEffects.test.ts`, `audioWords.test.ts` new; `xmi.test.ts` (a built
  two-sequence file), `musicLoad.test.ts` (a second set fetched from its folder) extended. Every name and word in them
  invented.
- Lint flagged `string | null | 'silent'` (redundant): the suite key is `string | null`, `'silent'` one of the
  strings. The JSON manifest needs no cast to `MusicManifest`.
- The render run end to end (`remastered REUNION.XMI`) with MuseScore General linked in: written to `public/music`
  and the manifest as before (reverted). Two runs give two hashes (the render is not byte-identical run to run), so
  Ultima V's render is checked by its job list (`renderJobs` = the old loops exactly), not by its bytes.
- Suites: lint, build, `prettier --check src tests tools` clean; `npm test` 301 files, 2413 passed, 5 skipped;
  `test:nodata` 69 files, 571 passed.
- Pushed with the default credential (the session refused the `-c credential.helper` form); PR #42 opened, not merged.
  #41 overlaps in `menu.ts` and `settings.ts` (different hunks): said in the PR.
- Merged into ultima4's plan 11a branch (`1d04d83`) with no conflict beside #41's changes already
  there; tsc clean, `npm test` 417 files, 3572 passed, 5 skipped.
