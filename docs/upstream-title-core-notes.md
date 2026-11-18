# Upstream PR D: the title and its screens take any game — working notes

Started 2026-11-17. For ultima5, on `origin/main` after #28: worktree `ultima5/.worktrees/title-core`, branch
`title-core`, one commit `fe92448`. A refactor: no behaviour change for Ultima V. These notes are kept as the work
goes, for the owner and the U5 session reviewing it.

## The problem

Ultima IV's title wants Ultima V's menu as it is: Journey Onward (a character picker for two or more), Create New
Character (eight at most), Manage Saves (export, import, Delete Character, Remove game files), Settings, Steam (beta)
and the cloud offer. #26 put what each game shows at its title behind `TitleContent`; #27 made `GameCore`; #28 put a
`SaveCodec` between the saves' machinery and Ultima V's payload. What was left took Ultima V's `Game`:

1. The menu's lines: `TitleContent.gameLine` handed back a DATA.OVL address, printed with `g.say`.
2. Journey Onward called Ultima V's `restore` directly.
3. A character's card (`cardOf`) read the level from an Ultima V save; transfer.ts called `parseSave`, `serialize` and
   `avatarName`; cloudSwitch.ts `avatarName`.
4. The screens took `Game` (type only, but every one of them).
5. Settings called two things of Ultima V's play screen directly: `redrawSideMap` after each change (dungeonMap.ts)
   and `relayout` after a new interface from the Pause menu's Gameplay (layout.ts).

## The design

- `gameLine` hands back text; Ultima V's content looks its lines up itself (`g.t(address)`). `g.say(a)` was
  `print(t(a))`, so the same characters are printed.
- `SaveCodec` gains `restore(g, d, fresh)` and `level(d)`. Ultima V's: today's `restore`, and
  `new Save(fromBase64(d.save)).members[0].level` (the line cardOf had).
- Cards, transfer and the cloud switch call `saveCodec()` for parse, serialize, avatarName, where and level.
- `PlayHooks` gains `settingChanged` and `relayout`; `ultima5Play` fills them with `redrawSideMap(g)` and the dynamic
  import of `layout.ts`'s `relayout`, as menu.ts had them.
- Retype to `GameCore` everything the compiler then allows.

## Log

- Mapped with the compiler: TitleMenu retyped, `tsc` named the six call sites (cloudByDefault, pickCharacter,
  deleteCharacterMenu, manageSavesMenu, settingsMenu, steamMenu). Retyping those named transferLines and the settings'
  lines; those named only `redrawSideMap` and `relayout` (menu.ts 1368, 1420).
- Kept as `Game`: menu.ts's `pauseMenu` and `cheatsMenu` (in play only, Ultima V's), and `menu.ts`'s value import of
  `game.ts` for them. So titleMenu.ts still reaches game.ts *through* menu.ts (and effects.ts, which imports `Game` for
  types without `import type`). The fence checks direct imports only. For Ultima IV this means menu.ts's play-only
  menus are the next thing to split, when Ultima IV has a Pause menu (its own, or this one on GameCore).
- Fence proven: a `import type { Game } from './game.ts'` put into transfer.ts fails it.
- No test covered the card's text exactly (characters.test.ts line 310 matches `/^Dupre, level \d+$/`). Added
  cards.test.ts: "Shalom, level 5", "Iolo's Hut", the time; run against main's src (stash) and the branch: passes on
  both.
- Suites: main 290 files, 2335 passed, 5 skipped; branch 291 files, 2342 passed, 5 skipped (+5 fence, +2 cards).
  nodata 526 (main 521, +5 fence). tsc, lint, format:check, build clean.
- Browser (dev server, the origin used for #28's check, one character "Avatar"):
  1. Title: all seven lines as before (J, C, U, A, R from `gameLine` as text; Settings, Manage Saves).
  2. Manage Saves, Delete Character: the card "Avatar, level 2 / Lord British's Castle / Nov 17, 6:33 PM"
     (`level`, `where`, `avatarName`); backed out, nothing deleted.
  3. Journey Onward: the party outside Castle Britannia, stats, "(saved)" (`restore` through the codec).
  4. Pause, Gameplay, Interface Retro, out: the screen laid out again as 1988's (`relayout` hook); back to Enhanced the
     same way.
  5. Title, Settings, Gameplay, Interface, out: back at the title, drawn whole (`settingChanged` at the title).
  6. No console errors.
- Found, not caused by this PR (same on main's code, checked by stashing): after Journey Onward and a switch to
  Retro, the message area shows pieces of the title menu's words ("ard", "racter", "duction", "ents", "View") and the
  bottom border "d British". The text grid keeps the title's characters and `relayout` copies the log's rows from it.
  Reported in the PR for the U5 session.
- Not checked by hand: the picker with two characters, export/import, Steam (beta), the cloud switch, a setting
  changed in a dungeon (the side map). characters.test (picker, deletion, import), transfer.test, cloudCopy.test,
  steamMenu.test, dungeonmap.test cover them, and pass.
