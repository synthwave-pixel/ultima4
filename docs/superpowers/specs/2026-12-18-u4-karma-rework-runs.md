# Karma rework: the grid runs (2026-12-18)

Task 9's runs of the plan `docs/superpowers/plans/2026-12-18-u4-karma-rework.md`, on the branch's build with the bot
(`web/tools/pilot/u4/bot.js`) reading the live track (`window.u4.karma`).

## How they were run

- **Server.** The worktree's dev server, and the bot's server on its own port (5299). Its keeping went to a scratch
  folder, so the main checkout's `screenshots/u4-pilot` saves were read and never written.
- **Browser.** Playwright, one isolated context per run, game audio muted.
- **Starting saves.** Runs 1 and 3 from the grid's `runes` saves, which have the tour, the words and the runes done.
  The saves are karma record version 1, migrated on load.
- **Steps played.** Only `fullRun`'s `join`, `raise` (Story's and Modern's karma quest, which elevates each virtue as it
  reaches 99), `join2` and `karma2`.
  - The item hunt, the dungeons' ends and the Abyss aren't karma, so they weren't played.
  - "The Codex opens" is read as its karma condition: all eight virtues Eighths.
- **Rules.** Run 1 played Modern, as saved. Run 3's save is Modern too; it was switched to Story on load, so each rule
  set got a run.

## Run 1: Modern, Yvaine (Honor's calling)

- **Start:** 20,330 moves, five in the party.
  - Meters on load: 78, 99, 85, 95, 93, 99, 57, 94.
  - No Eighths. The 1985 bytes are untouched on Classic's track.
- **End:** all eight Eighths by move 32,268, about 12,000 moves later.
  - 22 fights, one death.
  - **The party filled to eight:** `join` took the companions in Jhelom and Skara Brae, and `join2` took Magincia's.

| Virtue | Meter on load | Reached 99 | Eighth | Moves from first rise to 99 |
| --- | --- | --- | --- | --- |
| Honesty | 78 | 24,878 | 24,900 | 2,414 |
| Compassion | 99 | (on load) | 22,242 | - |
| Valor | 85 | 31,757 | 32,268 | 10,656 |
| Justice | 95 | 22,934 | 23,000 | 0 (one meditation) |
| Sacrifice | 93 | 23,864 | 23,900 | 0 |
| Honor | 99 | (on load) | 21,951 | - |
| Spirituality | 57 | 29,747 | 31,338 | 8,782 |
| Humility | 94 | 29,479 | 29,500 | 6,882 |

## Run 3: Story, Cedric (Honesty's calling)

- **Start:** 16,642 moves, five in the party.
  - Meters on load under Story: 76, 91, 84, 93, 88, 99, 59, 97.
- **End:** every meter at 99 by move 26,315, and seven Eighths.
  - 39 fights, three deaths.
- **Compassion at 99, no Eighth.** This save never heard Compassion's mantra, so a controller has none to chant. The
  shrine is entered and left, with nothing spent: shrine.ts, "unable to focus". This is the save's gap and the bot's;
  the karma track isn't the cause.
- **The party stayed at five.** Valor's, Spirituality's and Humility's companions are all willing: each meter is 99, and
  Story's companions join at 0 or above. Story's other gate held them: the Avatar's hit points (500, room for five).
  The `grind` step that raises those hit points wasn't among the steps played.

| Virtue | Meter on load | Reached 99 | Eighth | Moves from first rise to 99 |
| --- | --- | --- | --- | --- |
| Honesty | 76 | 19,490 | 19,500 | 2,132 |
| Compassion | 91 | 21,770 | - (mantra unheard) | 4,377 |
| Valor | 84 | 25,314 | 26,008 | 6,037 |
| Justice | 93 | 18,617 | 18,700 | 0 |
| Sacrifice | 88 | 18,278 | 18,300 | 41 |
| Honor | 99 | (on load) | 17,211 | - |
| Spirituality | 59 | 24,042 | 24,908 | 6,831 |
| Humility | 97 | 23,739 | 23,800 | 0 |

## What they show

- **Every virtue reaches 99 on its once-only sources.**
  - The bot's karma quest takes no incidental source now: trades, depths and finds are left out of its task list, as
    the model leaves them out of the offer.
  - Its fights are kept to the incidental half of a part.
  - Neither run ground: run 1's 22 fights are the quest's own.
- **The slow virtues are the ones whose deeds lie furthest out.**
  - Valor waited on Destard, its stone and its shrine's visions. Its talk and actions were full well before.
  - Spirituality waited on its spells, moongates and visions.
  - That matches the scale's split: deeds are 40 and come as the quest is played.
- **Recruitment.**
  - No companion was refused for karma in either run, and run 1 recruited all eight.
  - Story's level gate is the one that held run 3. The karma rework doesn't touch it.

## What the runs turned up in the bot

- **A pirate's broadsides while waiting at a shrine (run 1, moves 22,934-23,000).**
  - The bot waited out the hundred moves before Justice's three cycles on the shore, in a pirate ship's line within
    three squares.
  - Under 1985's rule (wanderers.ts, C_568F) the ship fires every turn it lies so, and the screen shakes with each
    broadside.
  - By move 23,002 Iolo was at 16 hit points.
  - Fixed after the runs: the bot steps out of a pirate's line before passing a turn, and walks back onto the shrine's
    square before entering.
- **Yew (run 1, about moves 23,250-23,450).** The bot stepped aside from a townsman every five moves for some 200 moves
  before going on.
- **Run 3's unheard Compassion mantra.** The karma quest has no task to go and hear a mantra it lacks. The source for
  hearing it was already done in the migrated record.
