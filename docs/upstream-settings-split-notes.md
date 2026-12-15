# Settings split, last played, always-scanlined looks, the title's menus — working notes

2026-12-15. Ultima IV's settings rework (`docs/superpowers/specs/2026-12-15-u4-settings-presets-design.md`, plan
`docs/superpowers/plans/2026-12-15-u4-settings-presets.md`). Seams in the shared engine that Ultima IV sets and Ultima
V does not; no behaviour change for Ultima V. No upstream PR made.

## The problem

Every setting was kept whole in one record: the chosen character's, else the machine's. A game's own settings (the
rules, the look) and the device's (the volume, input) could not be told apart, so a Look chosen at the title went
with whichever character was chosen, and a save's copy of the settings overrode the character's on load. The title's
Settings showed everything, and the Pause menu's lists were Ultima V's.

## The design

- `game/settings.ts`:
  - `SettingsSplit { game, machine, defaults }`, `useSettingsSplit(split | null)`, `settingsSplit()`. With one set,
    `loadOptions` reads the machine's keys from `SETTINGS_KEY` and the game's from the chosen character's record, over
    `defaults`; `saveOptions` writes each to its own, each in its own try (the machine's record marked `split: 1`; the character's only where a game key now differs from what it reads as, so a machine-only change leaves that Steam record alone and a key it lacks to the save's copy). A key in neither list
    is always the default's. None set: as before, the whole of the settings in one record.
  - `holdGameSettings(on)`: the game's keys not written while on (a new character being made).
  - `gameSettingsOf(o)`, `storedGameKeys()`, `moveToSplit()` (once: the machine's keys taken from the character in
    use; each kept character given the split's `moved` keys their record lacks, a default changed since kept as
    they read it).
  - `useAlwaysScanlines(looks)`, `scanlinesAlways(t)`, `scanlinesOn(o)`: looks drawn with scanlines whatever the
    setting says. `ui/pageHooks.ts` asks `scanlinesOn`; the Scanlines line says On and changes nothing under them.
- `game/storage.ts deleteCharacter`: under a split, the last character's settings are not copied to the machine's
  record. Under a split only, `currentCharacter` prefers `characters.ts lastPlayed()` (`LAST_PLAYED_KEY`, set by `markPlayed` where a
  game is taken up at the title or made) over the newest save's character; `keyStore.ts` leaves it local.
- `game/transfer.ts`: under a split, Export carries the game's keys alone; an added import starts from the split's
  defaults and the file's game keys (not the settings in play); a replace takes only the file's game keys. Either
  marks the character imported as played (`markPlayed`), so the title opens in them after the reload.
- `game/menu.ts`: the Gameplay and Settings lines as functions of their own (`interfaceLine`, `inputLines`,
  `autoPauseLine`, `rulesLine`, `snapAttacksLine(g, note?)`, `maxInputLine`, `quickFightsLine`, `batterySaverLine`,
  `soundLine`, `musicLine`, `effectsLevelLine`, `editionLines`, `tilesNote`) and `optionsMenu` exported;
  `gameplayLines` and `settingLines` built from them, their lines and words as before.
- `game/gameCore.ts GameHooks`: `titleSettings` (the title's Settings, in place of `settingsMenu(g, true)`) and
  `manageSavesLines` (lines at the foot of the title's Manage Saves).

## Log

- Each seam test-first under `web/tests/u4/` (`settingsSplit`, `lastPlayed`, `transferSplit`, `appleScanlines`,
  `settingsLists`), each mutation-checked; Ultima V's settings, menu, character, transfer, title-menu and save tests
  run after every task touching shared code, unchanged and passing.
