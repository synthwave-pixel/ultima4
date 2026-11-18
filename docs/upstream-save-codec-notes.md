# Upstream PR C: the saves' machinery apart from Ultima V's payload — working notes

Started 2026-11-18. For ultima5, stacked on PR #27 (`game-core`): worktree `ultima5/.worktrees/save-codec`,
branch `save-codec` from `origin/game-core`. A refactor: no behaviour change for Ultima V, every save byte the same.
These notes are kept as the work goes, for the owner and the U5 session reviewing it.

## The problem

`web/src/game/storage.ts` (731 lines) holds two things woven together:

1. **The machinery** every game on the engine wants: characters (each a list of saves), the last save and 7 earlier
   ones per character in rotation with the oldest let go when storage is full, every write read back before it is
   trusted, deflate packing (`z1:`), the index of earlier saves, `localSave` (read, all, write, put), `savedWhen`, the
   list of saves to go back to (`chooseSave`), autosave's printing, deleting a character, the move from the
   pre-character keys (`migrate`).
2. **Ultima V's payload**: `SaveData` (SAVED.GAM b64, BRIT.OOL, UNDER.OOL, notes, regalia, fog, words, tips,
   appearance, companions, oldManDay, ammo, path), `serialize`, `parseSave` (checks U5 byte sizes), `restore` (into
   `g.s`, `g.ool`, the regalia's old slot, the ammo, the path), `sameGame`, `avatarName`, `savedAvatar`,
   `savedDressing`, `savedWhere` (DATA.OVL locations and shrines), `takeUp` (U5's fight clean-up, the U5 frame,
   `Relocate`), `saveCommand` (DATA.OVL's "Quit: Save game?"), autosave's rule (outdoors, someone alive).

The machinery calls the payload's functions directly, so nothing that saves can take a game other than Ultima V's.
Ultima IV's saves are its own, never read by Ultima V or the other way about (`brand.ts` keeps their keys apart).

## The design

- **`game/saveCodec.ts`** (new): what the machinery needs of a game's saves.
  - `StoredSave`: the fields the machinery itself reads — `game: string`, `version: number`, `written: number`,
    `save: string` (cloudCopy's `same()` compares it).
  - `SaveCodec`: `serialize(g: GameCore): StoredSave`; `parse(text: string): StoredSave` (throws with the reason);
    `same(a, b): boolean` (a save of the very game last saved, not kept twice); `avatarName(d): string` (the
    character list); `where(g: GameCore, d): string` (the list of saves' second line); `canAutosave(g: GameCore):
    boolean`.
  - `useSaves(c)` and `saves()`: the codec in use, set by the game (Ultima V's `Game` constructor sets Ultima V's).
  - `toBase64`/`fromBase64` move here (both games' payloads use them).
- **`game/ultima5Saves.ts`** (new): Ultima V's codec and what is Ultima V's alone, moved from storage.ts unchanged:
  `SaveData`, `SAVE_VERSION`, `serialize`, `parseSave`, `restore`, `sameGame`, `avatarName`, `savedWhere`,
  `savedAvatar`, `savedDressing`, `takeUp`, `saveCommand`; autosave's rule as `canAutosave`.
- **`storage.ts`** keeps the machinery, now calling `saves().parse/serialize/same/avatarName/where/canAutosave`, and
  takes `GameCore` where it needs a game. Its importers of moved names import from `ultima5Saves.ts` instead (no
  re-exports, so that ultima4 can delete ultima5Saves.ts without touching storage.ts).

## Log

- 2026-11-18: mapped storage.ts. Imports from U5 rules today: playScreen (drawFrame, gameWindows: takeUp), relocate
  (takeUp), modernKarma (path), fog, words, game, save (Save, SAVE_SIZE), companions (preset: savedDressing), frame
  (Win: autosave), appearance (LADY, validAppearance, addressedAsLady), journal (placeTitle: savedWhere). 27 files
  import storage.ts; the most used names: restore (8), serialize (7), SaveData (4), saveKeys, localSave.
- 2026-11-18: built. `saveCodec.ts` (63 lines), `ultima5Saves.ts` (260), `storage.ts` 731 -> 494. storage.ts now
  imports no Ultima V rules but `frame.ts`'s `Win` (the message window's number; frame.ts is re-hosted by Ultima IV,
  not deleted). Moved unchanged into ultima5Saves.ts: SaveData, SAVE_VERSION, serialize, parseSave, restore,
  sameGame, avatarName, savedWhere, savedAvatar, savedDressing, takeUp, saveCommand; autosave's rule as canAutosave.
- Calls the machinery makes through the codec now: `parsed` (parse), `localSave.write` (serialize), `localSave.put`
  (same, parse), `characters` (avatarName), `chooseSave` (where), `autosave` (canAutosave).
- Types: `Kept`, `Character`, `parsed`, `localSave.read`, `localSave.all` and `characters` take a type parameter
  (default `StoredSave`); Ultima V's callers name theirs (`localSave.read<SaveData>()`). TypeScript does not infer it
  through a nullable argument, so a few call sites and tests name it. `restore` takes `SaveData | StoredSave` and
  `cardOf`/`savedWhere`/`takeUp`/`avatarName` take a `StoredSave`, each reading it as `SaveData` inside.
- Found while testing: with the codec set only by Game's constructor, code that reads saves before a Game exists
  would find none. In the app nothing does (cloud copy runs from menus, after the Game), but main.ts now sets Ultima
  V's codec first thing, before `chooseStore()`, so that no future start-up code can meet that. `cloudCopy.test.ts`
  makes no Game, so it sets the codec itself as main.ts does: the one test change of substance.
- cloudCopy.ts is machinery: its types are StoredSave now (it only reads `written` and `save`).
- Verified: 290 files, 2335 passed, 5 skipped (as on game-core); nodata 521; tsc, lint, format, build clean.
- Browser check (dev server, fresh origin): new game at Castle Britannia, autosave "(saved)" (canAutosave); a step
  east; Pause, Save game, "Saving... Done." (serialize, put, same); reload: Journey Onward lit (read, parse);
  Journey Onward restored one square east (restore); Pause, Load a save: three saves, each "Nov 17, 6:33 PM" over
  "Lord British's Castle" / "Britannia" (chooseSave, where). No console errors.
- Not checked by hand: Manage Saves' export/import, the character picker with two characters, Steam Cloud copy.
  Covered by characters.test, transfer.test, cloudCopy.test, steamMenu.test (all pass).
