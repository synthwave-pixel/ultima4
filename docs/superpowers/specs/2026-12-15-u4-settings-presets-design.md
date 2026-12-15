# Ultima IV: game and machine settings, and the new game's presets

Owner's request, 2026-12-15. This is the first of two designs. The second, each look's own pictures (title, story,
cards, visions, Codex, ending), comes after this one is built.

## Why

Choosing a Look on the title screen and then loading a save switched the Look back, and the choice was lost. Settings
are kept in three places today and a player cannot tell which one they are changing:

- **The machine** (`ultima4.settings`, local storage): used only when no character exists.
- **Each character** (`ultima4.char.<id>.settings`): the record in use. At the title the latest character counts as chosen
  (`storage.ts currentCharacter`), so the title's Settings change _that character's_ settings.
- **Each save** (`settings` in the save, 16 keys, `savedSettings.ts`): laid over the character's record on load and
  written back into it (`takeSavedSettings` calls `saveOptions`).

The owner wants two kinds only: settings that follow the game in play, and settings that follow the machine. A new
player should meet few choices: three presets that fit the rules they pick.

## Goals

1. **Game settings live with the character** (the owner's pick, approach A below): one record per character, changed
   the moment the player changes it, in play or at the title. Loading any of that character's saves uses the
   character's record as it stands; the save's copy never overrides it.
2. **Machine settings live with the machine**: one record shared by every character.
3. **The title screen's Settings shows machine settings only** (Audio's levels and System). In play, the Pause menu reaches every setting, in the lists under "The menus".
4. **Initiate New Game asks Thine Adventure (Modern, Story, Classic) right after Lady/Sir**, and the answer sets the
   new character's game settings as a preset. Classic also asks for a Look.
5. **Snap targets follows Snap attacks**: one setting, Snap attacks.
6. **The Apple looks always have scanlines on.**
7. **The opening is drawn in the last-played character's Look** (and interface).

## Non-goals

- Each look's own story and opening pictures: the second design.
- Any change to what a setting does. Only where it is kept, where it is shown, and how a new game sets it.
- Syncing machine settings through Steam Cloud. They describe this device (its keyboard, its input, its battery).

## Where each setting lives

| Setting                                                                | Key                        | Kept with | Shown at the title |
| ---------------------------------------------------------------------- | -------------------------- | --------- | ------------------ |
| Interface (Enhanced, Retro)                                            | `tileSet`                  | character | no                 |
| Rules                                                                  | `rules`                    | character | no                 |
| Ranged                                                                 | `ranged`                   | character | no                 |
| Snap attacks (Snap targets follows it)                                 | `autoAim`                  | character | no                 |
| Quick fights                                                           | `quickFights`              | character | no                 |
| Auto combat                                                            | `autoCombat`               | character | no                 |
| Look                                                                   | `tiles`                    | character | no                 |
| Font                                                                   | `font`                     | character | no                 |
| Dialog                                                                 | `dialog`                   | character | no                 |
| Scanlines (Enhanced's and Retro's)                                     | `scanlines`, `pcScanlines` | character | no                 |
| Status letters                                                         | `statusLetters`            | character | no                 |
| Smooth motion                                                          | `smoothMotion`             | character | no                 |
| Dungeon map                                                            | `dungeonMap`               | character | no                 |
| Dungeon view (mini or full; toggled in a dungeon)                      | `dungeonView`              | character | no                 |
| Sound (the soundtrack: Classical, Electronic, Ambient, Upgrade (2001)) | `soundChoice`              | character | no                 |
| Input                                                                  | `input`                    | machine   | yes                |
| Keyboard                                                               | `keyboard`                 | machine   | yes                |
| Max input                                                              | `maxInput`                 | machine   | yes                |
| Auto Pause                                                             | `autoPause`                | machine   | yes                |
| Music level                                                            | `musicLevel`               | machine   | yes (Audio)        |
| Sound FX level                                                         | `effectsLevel`             | machine   | yes (Audio)        |
| Battery saver                                                          | `batterySaver`             | machine   | yes                |

`snapTargets` stops being a setting: wherever it is read, `autoAim` is read instead. A stored `snapTargets` is ignored.

## The menus (the owner's, 2026-12-15)

Interface moves to Appearance; the fighting lines join Rules in Gameplay; a new **System** list takes the machine's
lines; Settings becomes **Manage Saves**. Each list in its order:

| List                            | Lines                                                                                | Kept with                                   |
| ------------------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------- |
| Audio                           | Sound, Music level, Sound FX level                                                   | Sound the character; the levels the machine |
| Gameplay                        | Rules, Auto combat, Quick fights, Ranged, Snap attacks                               | character                                   |
| Appearance                      | Interface, Look, Status letters, Font, Dialog, Scanlines, Smooth motion, Dungeon map | character                                   |
| **System** (new)                | Input, Keyboard, Max input, Auto Pause, Battery saver                                | machine                                     |
| **Manage Saves** (was Settings) | Load a save, Export saved game, Import saved game, the edition and version lines     | -                                           |

- **The Pause menu**: Resume, Party order, Audio, Gameplay, Appearance, System, Manage Saves, Cheats, Save game, Save
  and quit. Load a save leaves the top level for Manage Saves, keeping its grey "mid-command" state over a command's
  menu, as Export and Import keep theirs. Auto combat leaves the top level for Gameplay; the fight's own menu keeps its
  Auto combat line, since it is set mid-fight.
- **The title's Settings** (machine settings only): Audio (Music level and Sound FX level; no Sound line) and System.
- **The title's Manage Saves**, as now (Load save, Export, Import, Delete Character, Remove game files), _(my call)_
  gains the edition and version lines, so they are in Manage Saves wherever it opens.
- **Interface in Appearance.** Interface comes first, above Look, as it decides which looks are offered: choosing Retro
  with Remastered as the Look still asks first and changes it to PC EGA, as Gameplay's line does today. The screen is
  laid out again when the list closes, as Appearance already does for a look or a font (`U4Play.relayout`), so
  Gameplay's own relayout (`menu.ts gameplayLine`, `inPlay`) goes with the line.
- **Ranged** comes from Ultima IV's hook (`main.ts` `gameplayLines` → `rangedLine`), which today adds it after Snap
  targets; the hook's line is placed between Quick fights and Snap attacks.
- Each line keeps its words and note; Snap attacks' note says it now also picks the target (Snap targets gone).
- **Loading in play** (Manage Saves' Load a save) takes up the save with the character's settings as they stand
  (approach A), as a load at the title does.

## Approaches considered

- **A. Game settings with the character (chosen).** One record per character, written on every change. Saves carry
  a copy, used only when the character has no record of its own (an imported or older game). A change in play sticks
  even if the player quits before saving; settings never jump back on a load; the opening needs no extra record. The
  cost: loading an older save keeps today's settings, the Rules included.
- **B. Game settings with each save** (today's). Each save brings back the settings it was made with. A change in play
  is lost if the player quits before saving, and the opening needs its own record of the last Look.

## Storage

- **Machine record**: `ultima4.settings`, local storage, never a Steam key (`keyStore.ts isSteamKey` already leaves it
  local). Holds the machine keys only.
- **Character record**: `ultima4.char.<id>.settings`, as now. Holds the game keys only. It is already a Steam key, so a
  Steam launch writes it as a `GAME.SAV` file in its own folder beside the saves (`desktop/steamSaves.cjs`) and Steam
  Cloud syncs it with them. Nothing new is needed for the owner's "same extension as the saves" request; a test pins
  that the character record is a Steam key and the machine record is not.
- **In memory**: `g.options` stays one `Options` object, as every caller reads it. Loading it reads the machine record
  and the chosen character's record and lays one over the other; saving it writes each key to its own record.
- **Saves**: keep writing the game keys (as `SAVED_SETTINGS` does, `snapTargets` dropped, `soundChoice` added). On
  load, the save's copy is taken only if the character has no record yet; it never writes machine keys.
- **Export and import** (`transfer.ts`): the exported file carries the character's game settings, as now; machine keys
  are left out on export and ignored on import. _(My call.)_ An import added as a new character starts from
  `U4_DEFAULTS` plus the file's game keys (the export's `settings`, else the save's own `settings`), never from the
  character in use, as today's `{...loadOptions(), ...g.options, ...file}` does. An import that replaces its namesake
  takes the file's game keys: the player chose to replace that game with this one.
- **No character yet** (first run, or every character deleted): game keys come from `U4_DEFAULTS`, Modern's preset;
  the title draws with them. _(My call.)_ Deleting the last character no longer copies their settings anywhere: the
  machine record holds machine keys only, and the opening goes back to the defaults.
- **`U4_DEFAULTS`**: the shared `DEFAULTS` plus Ultima IV's `ranged: 'u5'` (the shared `DEFAULTS` has no `ranged`, and
  a missing one reads as Ultima IV). Every "defaults" in this document means `U4_DEFAULTS`.

### Moving existing players over (once, on first run of this build)

- The machine record takes its machine keys from the character record in use (the latest character's), since that is
  what the player has been setting.
- Each character record keeps its game keys as they are. A character record without some game key takes it from the
  character's latest save's `settings`, else `U4_DEFAULTS`.
- `snapTargets` is dropped everywhere.

## The new game

Order today: name, Lady/Sir, the Remastered mirror (only where the Look is Remastered: `enhanced.ts mirrorOffered`),
Thine Adventure. The new order:

1. Name.
2. Lady/Sir.
3. **Thine Adventure**: Modern (recommended), Classic, Story, with their notes as now. **B goes back to Lady/Sir.**
4. **Classic only: the Look**, a list of the looks Retro offers (`looksOffered('original')`: PC EGA, PC CGA, Upgrade
   VGA where installed, Apple Color, Apple //e, Apple //c, C64), C64 highlighted first. Each line with its note, as
   Appearance's Look line. B goes back to Thine Adventure.
5. The mirror, where offered: only Modern and Story reach it, as Classic is Retro with a period look.
6. The story, as now.

The preset is applied to `g.options` when Thine Adventure is answered, so the mirror and the story are drawn in the
new game's look. A new character starts from the preset and `U4_DEFAULTS`, never from the previous character's
settings.

_(My call.)_ The character itself is still made where it is today, once the reading is done (`title.ts`,
`chooseCharacter(newCharacter())`), so a new game abandoned part way leaves no character behind. Until then the
preset is held in memory only: no settings write reaches the previous character's record while a new game is being
made (today `ui/pageHooks.ts` saves on a gamepad press, so writes are held back for the new game's span), and backing
all the way out of the new game puts the previous character's settings back. Quitting during the story leaves the
previous character as the last played, and the opening in their look.

### The presets

|                                                            | Modern                     | Story         | Classic          |
| ---------------------------------------------------------- | -------------------------- | ------------- | ---------------- |
| Interface                                                  | Enhanced                   | Enhanced      | Retro            |
| Rules                                                      | Modern                     | Story         | Classic          |
| Ranged                                                     | Ultima V                   | Ultima V      | Ultima IV        |
| Snap attacks                                               | on                         | on            | off              |
| Look                                                       | Remastered                 | Remastered    | asked, C64 first |
| Dialog                                                     | Play                       | Play          | Log              |
| Scanlines                                                  | off (Enhanced), on (Retro) | the same      | on               |
| Smooth motion                                              | on                         | on            | off              |
| Status letters                                             | off                        | off           | on               |
| Sound                                                      | Classical                  | Ambient       | Upgrade (2001)   |
| Quick fights, Auto combat, Font, Dungeon map, Dungeon view | `U4_DEFAULTS`              | `U4_DEFAULTS` | `U4_DEFAULTS`    |

Modern's and Story's columns are `U4_DEFAULTS` but for Rules and Sound. Every setting can be changed in play afterwards.

## The Apple looks' scanlines

Where the Look is Apple Color, Apple //e or Apple //c, scanlines are drawn whatever `scanlines`/`pcScanlines` hold,
in both interfaces. The Scanlines line shows "On" with a note that the Apple looks always have them, and does nothing
when chosen. The stored value is left alone, so choosing another look brings back the player's own.

## The opening's look

The title draws in the last-played character's game settings (interface and Look). Today `currentCharacter()` picks
the character with the newest save, which under approach A may not be the one last played (a change in play is kept
without a save). _(My call.)_ The machine keeps a "last played" mark (local, not a Steam key: it says what this
machine last played), set whenever a character is chosen to play or made; at startup it is the chosen character if it
still exists, else the newest save's, as now. With no character, `U4_DEFAULTS` (Enhanced, Remastered).

## Left to the builder

- The note on the line that opens System (one line, as Audio's and Gameplay's), and Gameplay's and Appearance's notes
  reworded for their new lines.
- How the Scanlines line reads under an Apple look, within the Look line's note limits.
- The once-only move: where it runs (`settings.ts loadOptions` or `storage.ts migrate`) and how it marks itself done.
- Splitting `Options` into two key lists (`GAME_SETTINGS`, `MACHINE_SETTINGS`): one list the save, the store and the
  title read from.

## Tests that pin the owner's intent

- Changing the Look in play and then loading any of that character's saves keeps the chosen Look.
- A change in play survives quitting without a save.
- Machine settings are the same for every character; game settings differ per character.
- The title's Settings lists exactly Audio (the two levels) and System; Gameplay, Appearance, System and Manage Saves
  hold exactly their lines, in the order above; the Pause menu has no Auto combat or Load a save line of its own.
- Choosing Retro in Appearance with Remastered as the Look asks first and changes the Look to PC EGA.
- Each preset sets exactly its column; Classic's Look question offers Retro's looks with C64 first; B at Thine
  Adventure returns to Lady/Sir.
- Snap targets follows Snap attacks; `snapTargets` in an old record or save changes nothing.
- An Apple look draws scanlines with both scanline settings off.
- The character record is a Steam key; the machine record is not.
- The once-only move keeps every existing player's machine settings and each character's game settings.
- The opening is drawn in the last-played character's Look, even when another character has the newer save.
- An import added as a new character takes the file's game keys over `U4_DEFAULTS`, not the current character's.
- Abandoning a new game part way leaves the previous character's record unchanged and no new character.
