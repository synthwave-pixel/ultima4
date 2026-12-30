# Ultima IV → Ultima V: the character transfer contract

For the Ultima V port's session: what Ultima V's own "transfer a character from
Ultima IV" read, and where each of those values sits in this port's exported
game, so Ultima V can import from it. The fields below are a contract: this
port keeps them where and as they are (the code says so where they are
written; see "In the code").

Written 2026-12-19 from the decompiled DOS Ultima V
(`ultima5/reference/u5d/src/intro.c`, v1.16: `INTRO_1016_ConvertU4Savegame`
and `INTRO_132a_TransferFromU4`; structs in `structs.h` `S_bc88_U4Party`,
`S_bb1c`). No game text is quoted here.

## What Ultima V imported: the Avatar, and nothing else

- **One character**: the Avatar, member 0 of Ultima IV's `PARTY.SAV`. No
  companions.
- **From that record**: name, sex, class, strength, dexterity, intelligence,
  experience. Hit points, max hit points and magic are read but replaced by
  the conversion. The weapon and armour fields are explicitly not read, nor
  the status byte.
- **From the rest of the party file**: the eight karma values, used only to
  test whether all eight are 0 - an Avatar of every virtue.
- **Not imported**: gold, food, equipment and the inventory of arms and
  armour, reagents, mixtures, torches, gems, keys, sextants, the runes, the
  stones, the three-part key and other items, the moons, the location, the
  Word, mantras, companions. Ultima V starts from its own new game
  (`INIT.GAM`) and writes `SAVED.GAM` with the converted Avatar in slot 0.

## How Ultima V read and converted it (DOS)

Reads `party.sav` from the Ultima IV player disk: 0x28 bytes at offset 0x08
(the Avatar), then 0xB6 bytes at offset 0x140.

**Refused as bad data** (the transfer stops) when any of: strength, dexterity
or intelligence above 70 (0x46); experience, hit points or max hit points
above 9999; class above 7; a name byte that is neither 0 nor at least 0x20.

**Converted:**

| Ultima V field      | From Ultima IV           | Rule                                                                                                                              |
| ------------------- | ------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| Name                | name, 16 bytes           | first 8 characters, up to the first 0; the player may keep it or type a new one (8 at most)                                       |
| Sex                 | sex byte                 | 0x0B male, anything else female (0x0C); the player may keep or swap it                                                            |
| Class               | class byte 0-7           | mage, bard, fighter, druid, tinker, paladin, ranger, shepherd in that order; **Avatar** instead when all eight karma values are 0 |
| Status              | -                        | Good, always                                                                                                                      |
| Experience          | experience               | divided by 10 (integer)                                                                                                           |
| Level               | the converted experience | 1, plus 1 for each halving of `experience / 100` till 0 (so 100-199 → 2, 200-399 → 3, 400-799 → 4, 800+ → 5)                      |
| Hit points, max     | the new level            | level × 30, both                                                                                                                  |
| Strength            | strength `s`             | `s < 10`: `s`; `10 ≤ s < 30`: `(s - 9) / 2 + 10`; `s ≥ 30`: `(s - 30) / 4 + 20` (integers); then at least 20                      |
| Dexterity           | dexterity                | the same formula, no floor                                                                                                        |
| Intelligence, magic | intelligence             | the same formula; magic set equal to it                                                                                           |

At Ultima IV's 50 a stat converts to 25; its 70 limit would make 30.

Experience to Ultima V level, by Ultima IV experience: under 1,000 → 1;
1,000-1,999 → 2; 2,000-3,999 → 3; 4,000-7,999 → 4; 8,000 and up → 5.

## The Apple II version

The Apple II Ultima V has the same transfer: its Program disk carries the
same screens (Avatar or not, experience converted, level converted, each
stat's change), and it asks for the Ultima IV Britannia disk, where the Apple
Ultima IV keeps its party. Its 6502 code has not been disassembled, so its
exact formulas are unverified; the screens suggest they match DOS. The Apple
read the Apple Ultima IV's own disk format, not `PARTY.SAV` - irrelevant to
this port, which exports `PARTY.SAV` in the PC layout whatever look or rule
set is played.

## Where it is in this port's export

An exported game (Manage Saves → Export, to a file or the clipboard;
`web/src/game/transfer.ts` `exportText`) is JSON written in 7-bit ASCII
(`asciiJson`: other letters as `\uXXXX`; read it back with `readImport`, which
also mends what mail and chat do to it). Its top level is the save
(`web/src/u4/game/saves.ts` `serializeU4`, type `U4SaveData`) plus
`settings`:

- `game`: `"ultima4"` - check it.
- `version`: the save format's version (`U4_SAVE_VERSION`).
- `save`: **base64 of `PARTY.SAV`, exactly 0x1F6 bytes, the PC layout**
  (`web/src/u4/state/party.ts` `writeParty`). All of Ultima V's fields are
  in it:

| Field                   | Offset in `PARTY.SAV` | Encoding                                                                                                                |
| ----------------------- | --------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Avatar's hit points     | 0x08                  | u16 little-endian                                                                                                       |
| Avatar's max hit points | 0x0A                  | u16 LE (100 a level)                                                                                                    |
| Avatar's experience     | 0x0C                  | u16 LE                                                                                                                  |
| Avatar's strength       | 0x0E                  | u16 LE                                                                                                                  |
| Avatar's dexterity      | 0x10                  | u16 LE                                                                                                                  |
| Avatar's intelligence   | 0x12                  | u16 LE                                                                                                                  |
| Avatar's magic          | 0x14                  | u16 LE                                                                                                                  |
| (spare, weapon, armour) | 0x16, 0x18, 0x1A      | not read by Ultima V                                                                                                    |
| Avatar's name           | 0x1C                  | 16 bytes, ASCII, 0-terminated; this port writes 15 at most                                                              |
| Avatar's sex            | 0x2C                  | 0x0B male, 0x0C female                                                                                                  |
| Avatar's class          | 0x2D                  | 0-7: mage, bard, fighter, druid, tinker, paladin, ranger, shepherd                                                      |
| Avatar's status         | 0x2E                  | ASCII `G`, `P`, `S`, `D` (not read by Ultima V)                                                                         |
| Karma, eight virtues    | 0x146                 | 8 × u16 LE: honesty, compassion, valor, justice, sacrifice, honor, spirituality, humility; **0 = elevated (an Eighth)** |

Each member record is 0x27 bytes from 0x08 (`party.ts`, struct tChara); the
Avatar is always member 0.

### This port's differences that matter to the import

1. **Experience stops at 6,400 here** (every rule set, since 2026-12-19;
   `web/src/u4/game/experience.ts` `XP_CAP`), where 1985 stopped at 9,999. By
   1988's formula a maxed Avatar from this port would arrive at level 4, not 5.
   **Closed: it doesn't arise.** The owner decided the Ultima V port's import
   brings no stats, experience, level, gold or items. Every imported Avatar
   starts with Ultima V's own new-game stats, with only the gypsy's picks
   applied (see "What the Ultima V port imports" below).
2. **Elevation is in `PARTY.SAV` in every rule set.** An elevation zeroes the
   virtue's karma byte under Classic, Story and Modern alike
   (`karma/engine.ts` `elevate`; `karma/eighths.ts` `syncEighths` keeps
   `karma.elevated` equal to `byte == 0`). So Ultima V's all-eight-zero test
   works on any export. The export's `karma.elevated` (8 booleans) says the
   same; Story and Modern's meters (the rest of `karma`) are this port's own
   and have no Ultima V meaning.
3. **Stats stop at 50** here (`search.ts` `STAT_MOST`), inside Ultima V's 70.
4. **The rule set** the game was played under is `settings.rules`
   (`classic`, `story`, `modern`), should the Ultima V port want to carry it
   over.
5. **The port's own extra fields** (the looks, the mantras learnt, the
   gypsy's questions, the settings) are listed below, with what the Ultima V
   port takes of them.

## Beyond 1985: what this port's export adds

1985's Ultima V could only read what Ultima IV kept. This port keeps a good
deal more beside `PARTY.SAV`, and the owner wants the Ultima V port able to
import the parts that make sense (owner, 2026-12-19) - the Avatar's and the
companions' looks, and what the player has learnt, such as the mantras.
These fields are part of the contract too: their names and shapes stay as
below, or change with a note here.

| Export key                                                | Shape                                                                                                                               | What it holds                                                                                                                                                                                                                | For the Ultima V port                                                                                                                        |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `appearance`                                              | `{ figure, skin, hair, main, trim }`, numbers (`web/src/game/appearance.ts` `Appearance`)                                           | The Avatar's chosen look in Remastered: indexes into `FIGURES`, `SKIN`, `HAIR`, and `HUES` for the clothes and trim                                                                                                          | The same type and tables as the Ultima V port's own (shared `game/appearance.ts`): import as is, through `validAppearance`                   |
| `companions`                                              | `{ [name]: Appearance & { v } }` (`companionLookToSave`; read with `companionLookFromSave`)                                         | Each companion's look as the mirror left it, **keyed by name**: Mariah, Iolo, Geoffrey, Jaana, Julia, Dupre, Shamino, Katrina. `v` is the look format's version (2); `figure` -1 (`TRADE_FIGURE`) means their trade's figure | Ultima V keeps companions' looks by name the same way (`GameCore.companionLooks`), and all eight are Ultima V companions too: import by name |
| `words.known`                                             | `string[]` (`web/src/game/words.ts` `WordData`)                                                                                     | Every word the player has learnt, as first heard. **A mantra is known once its word is here whole** (`journalPages.ts` `mantraHeard`: the eight mantras are Ultima IV's shrine mantras from its data)                        | Ultima V's shrines use the same eight mantras: mark those known                                                                              |
| `words.heard`, `words.labels`                             | `string[]`, `[stub, word][]`                                                                                                        | Which townsfolk keywords have been answered, by Ultima IV map and record                                                                                                                                                     | Ultima IV's own; no Ultima V meaning                                                                                                         |
| `karma.elevated`                                          | `boolean[8]` (`karma/record.ts`)                                                                                                    | Each virtue elevated, in the virtue order of `PARTY.SAV`; equal to its karma byte being 0                                                                                                                                    | The same fact as the Avatar test, per virtue                                                                                                 |
| `karma.starts`                                            | `number[8]`                                                                                                                         | The gypsy's picks: 2.5 a pick of each virtue (Story/Modern's starting karma)                                                                                                                                                 | Which virtues the player's character was drawn to. Ultima V's fallback for the gypsy's answers when `gypsy` is missing                       |
| `gypsy.asked`                                             | `{ a, b, won }[]`, seven, in the order asked (`web/src/u4/game/newGame.ts` `Question`)                                              | The gypsy's seven questions as asked and answered: `a` < `b`, `a` the left card's virtue (the A answer), `won` = `a` or `b`; virtues in `PARTY.SAV`'s order, honesty .. humility. Written for both Consult the gypsy and Choose thy virtue. **Left out** for a game begun before it was kept (2026-12-19): none invented | Ultima V asks the same questions in the same order, the old answer already chosen on each, so the player can confirm seven times or change any |
| `journal.syllables`, `journal.shrines`, `journal.visions` | `number[]` (`journal.ts` `JournalState`)                                                                                            | The Word of Passage's syllables heard (0-2), the shrines come to, the visions seen                                                                                                                                           | Ultima IV's quest; at most a flavour of what was done                                                                                        |
| `notes`                                                   | `{ who, where, text, date }[]` (`web/src/game/gameCore.ts` `Note`)                                                                  | Conversation passages saved automatically when they hold a clue (`web/src/game/journal.ts`): the journal's **Clues heard**. Not notes the player writes                                                                     | **Not imported.** Ultima V's journal, its harpsichord and a camp shortcut all check its own list; Ultima IV clues mixed in could wrongly mark Ultima V clues as heard |
| `settings`                                                | `SavedSettings` (`web/src/u4/game/savedSettings.ts`, the game's own settings: rules, look, input, font, dialog, sound and the like) | How the player plays                                                                                                                                                                                                         | Shared option names with the Ultima V port's: could seed its settings (the rule set above all)                                               |

The gypsy's questions carry straight over: the Ultima V port compared all 28
dilemma pairs in Ultima IV's `TITLE.EXE` with Ultima V's `QUESTION.DAT`. They
are the same dilemmas, with A as the lower virtue in both. Ultima V applies
its own stat bonuses (+2 a pick), not Ultima IV's +3.

### What the Ultima V port imports (its session, 2026-12-19)

Imported:

- From `PARTY.SAV`: the name (cut to 8 letters, editable) and the sex (as
  Lady or Sir, changeable).
- `appearance`, and `companions` (matched by name).
- `words.known`: the eight mantras only.
- `journal.shrines`: each shrine reached is marked found, except
  Spirituality, which Ultima V counts as found only once the player kneels
  there.
- `settings`: the game settings, not the device ones. From 2026-12-25 a save
  has `shader` (Off, Scanlines or a screen shader's name) in place of
  `scanlines` and `pcScanlines`, which only older saves have. `ranged` is dropped,
  and a look Ultima V doesn't have falls back to its default.
- `gypsy.asked`, or `karma.starts` when it's missing (and the class's virtue
  for the oldest saves): the answers chosen in advance on the gypsy's
  questions.

Not imported: everything else, including the karma meters,
`karma.elevated`, the rest of `journal`, `notes`, and the stats and
experience. Every imported Avatar starts with Ultima V's own new-game stats,
with only the gypsy's picks applied.

Everything else in the export (`monsters`, `outmonst`, `chests`, `mapped`,
`fog`, `quests`, the dungeon state, the rest of `karma` and `journal`, `virtue`,
`tipsShown`) is this port's own play state and not offered.

## In the code

The contract is marked where its fields are written, so a change to them is
seen as a change to Ultima V's import:

- `web/src/u4/state/party.ts` - the member record's layout and the karma
  list.
- `web/src/u4/game/saves.ts` - `serializeU4`'s `save` field.
- `web/src/u4/game/experience.ts` - the cap's effect on Ultima V's level.
- `web/src/u4/game/karma/engine.ts` - `elevate` zeroing the byte.
- `web/src/u4/game/saves.ts` `serializeU4` - the extra fields above,
  `gypsy` among them (written only when the game has it; read back by
  `validGypsy`).
- `web/src/u4/game/newGame.ts` - a new game keeps the reading's questions
  (`g.gypsy`), for both ways of a reading.
