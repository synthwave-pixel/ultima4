# Ultima IV's karma pilot: Story and Modern under the new karma, Classic's regression

> **Before the rework:** this pilot ran on the first Story/Modern karma (2026-11-30); the karma was reworked on 2026-12-18 (`docs/superpowers/specs/2026-12-18-u4-karma-rework-design.md`) and experience on 2026-12-19.

Task 13 of the modern-karma plan (`docs/superpowers/specs/2026-11-29-u4-modern-karma-design.md`), 2026-11-30. The
pilot (`web/tools/pilot/u4/bot.js`) played a full run from the title in each of the three modes at once, each in its
own headless page (Playwright, a fresh context each: no shared save or log), against the worktree's dev server. The
runs' saves and logs are under `screenshots/u4-pilot/` (`st-`, `mo-`, `cl-` prefixes; out of git). The bot's grind
cheats were on as the owner set them (`bot.grindCheats`: food, gold, mixtures, the stones, Classic's levels and
virtues by the Cheats page), with two changes for the new karma: Story's and Modern's virtues are never cheated (the
karma quest below plays them), and Modern takes none of the players' tier of cheats (each costs Honesty there).

## Outcome

| Mode | All eight Eighths | The end | Moves | Fights | Deaths (Lord British's raisings) |
|---|---|---|---|---|---|
| Story | move 36,745 | **reached** (move 47,253; the chamber 31 s) | 47,253 | 561 | 6 |
| Modern | move 44,883 | **reached** (move 62,326; the chamber 31 s) | 62,326 | 921 (with two abandoned branches, below) | 6 |
| Classic | move 38,135 | not reached: at the Abyss's mouth with no candle (move 44,765) | 44,765 (47,282 with the retries) | 325 (628) | 8 (12) |

No Eighth was lost after it was won in either Story or Modern (the karma log has no virtue leaving 0), and no
"Lose an Eighth?" was asked in Story. The karma report flags nothing on any of the 227 saves the three runs kept (`Flags: none.`).

## How the bot plays the new karma

Under Story and Modern the old ways the bot raised a virtue (repeated meditation, Hawkwind's farewell, blood every
goodbye, a reagent visit at a time, alms on a timer, the same humble answer each tier) pay once or not at all, so
`bot.raise` hands Story and Modern to a new `bot.karmaQuest`, which reads what is still open from the game's own
model and plays it:

- **Truthful talk from the start.** The first answer to a question is the one that counts now, so talk answers the
  true one first (`karma/answers.ts` `verdict`: a pledge's Yes, a boast's and an intent asker's No, a secret's truth
  as the Eighths stand), the other only when asked again. The tour of the places, the runes and the words fill most
  of the word pools on the way: at the karma quest's start Story's meters stood at 82-99 (Honor 99), Modern's at
  81-99.
- **What is open.** `bot.reading(v)` is `karma/model.ts`'s reading of a virtue, `bot.hints(v)` the journal's hint
  button (`karma/hints.ts` `openHints`), `bot.karmaOpen(v)` the sources still open in a pool not full (the hints' own
  test), `bot.karmaTasks()` those sources as tasks, weighed by the points they pay the virtues still short for the
  moves they cost. The bot imports the game's modules through the dev server, as it already did for the dungeon
  walker; no hook was needed and no part of the model is worked out in the bot.
- **The tasks.** A townsman talked to (questions, leads, beggars, prisoners), a reagent vendor paid in full, an honest
  trade in a place, Hawkwind (every virtue asked), the first blood, the last gold to a beggar (only where the purse
  holds 99 or less: a gift is 99 at most), a shrine meditated for its first entry, first cycle and a vision not yet
  seen (one cycle, then two), or to atone a debt, a town, a companion, a dungeon's mouth entered and left
  (`bot.dungeonPeek`), the book and the bell, the moongates, a reagent first mixed and a spell first cast
  (`bot.firstSpells`: Winds, Protection, Quickness, Heal and the like at the prompt), a gem peered into, the first
  camp, and fights for the action virtues. A virtue at 99 is elevated at once (three cycles), and a save is kept
  there (`<keep>-eighth-<v>`). A task twice doing nothing new is let be.
- **Order in the run.** `bot.fullRun` plays the quest as its raise and shrines steps in Story and Modern, and again
  after the below leg (`karma2`) for any virtue still short. Story's grind takes the levels alone (no valor by the
  cheat).

What the quest played, in order (Story; `bot.log.karmaSteps`, the move it ended, the sources it did):

    26278 eighth Honor; 26462 spells +7; 26664 Hawkwind +9; 26758 shrine 1 +3; 27358 spells +6; 27432 shrine 3 +3;
    27803 shrine 4 +3; 28882 shrine 0 +4; 29117 book +2; 29400 vendor Moonglow +2; 30004 shrine 2 +3;
    30269 vendor Skara Brae +1; 30536 eighth Honesty; 32453 shrine 6 +3; 33090 shrine 1 +4; 33201 Despise +2;
    33316 eighth Compassion; 33505 Wrong +1; 33895 eighth Justice; 34243 Destard +1; 35526 eighth Valor;
    35887 shrine 7 +4; 35900 eighth Humility; 36176 Covetous +1; 36382 bell +2; 36640 eighth Spirituality;
    36745 eighth Sacrifice

Modern's was the same shape, with honest trades (Lycaeum, Minoc), the first blood, Katrina's joining, and a long
wait for gold before Valor's elevation (below, "Stalls").

## Each virtue's climb (`bot.virtueMoves`, from the karma log)

The move each virtue first moved, reached 90, reached 99 and was elevated.

Story (the Avatar a paladin, Honor's; started 45-60):

| Virtue | start | first move | 90 at | 99 at | Eighth at |
|---|---|---|---|---|---|
| Honesty | 45 | 692 | 28882 | 30245 | 30536 |
| Compassion | 45 | 1449 | 13069 | 33200 | 33316 |
| Valor | 50 | 322 | 9681 | 34243 | 35526 |
| Justice | 45 | 322 | 6503 | 33504 | 33895 |
| Sacrifice | 50 | 1609 | 14676 | 36382 | 36745 |
| Honor | 60 | 3 | 11764 | 22376 | 26278 |
| Spirituality | 55 | 2179 | 26278 | 36382 | 36640 |
| Humility | 45 | 771 | 9129 | 35887 | 35900 |

Modern:

| Virtue | start | first move | 90 at | 99 at | Eighth at |
|---|---|---|---|---|---|
| Honesty | 45 | 633 | 28595 | 33015 | 34766 |
| Compassion | 45 | 1442 | 11619 | 32796 | 33620 |
| Valor | 45 | 319 | 6985 | 35487 | 43057 |
| Justice | 45 | 319 | 3621 | 43283 | 43555 |
| Sacrifice | 50 | 1565 | 14415 | 44095 | 44883 |
| Honor | 60 | 3 | 10073 | 22338 | 25821 |
| Spirituality | 55 | 2253 | 24800 | 35487 | 36203 |
| Humility | 50 | 933 | 8293 | 35246 | 35300 |

Classic (1985's karma, raised by the cheat at move 27,909 as the full run's grind cheats do; Valor and Humility by
play before it):

| Virtue | start | first move | 90 at | 99 at | Eighth at |
|---|---|---|---|---|---|
| Honesty | 60 | 27909 | 27909 | 27909 | 35599 |
| Compassion | 55 | 1658 | 27909 | 27909 | 31771 |
| Valor | 50 | 351 | 11429 | 13356 | 35277 |
| Justice | 50 | 27732 | 27909 | 27909 | 33536 |
| Sacrifice | 55 | 7877 | 27909 | 27909 | 32724 |
| Honor | 65 | 10448 | 11597 | 25945 | 33893 |
| Spirituality | 50 | 27909 | 27909 | 27909 | 32280 |
| Humility | 50 | 976 | 1823 | 1980 | 38135 |

What it shows of the model: the action virtues (Compassion, Valor, Justice, Honor) reach full actions from the
fights and alms of ordinary play long before their deeds are full; every virtue's last points are deeds - its shrine
and visions, and the one thing more the spec expects (a dungeon's mouth, the book, the bell). The quest virtues'
actions fill from first acts as designed: Spirituality's from 39-41 of them (Hawkwind's eight, the shrines'
first cycles, mixes, casts, gates), Sacrifice's from the beggars and the blood, Humility's from the beggars heard
and Hawkwind's counsel, Honesty's from the vendors and the places traded in.

## Each virtue's pools at its elevation (the karma report)

`cd web && node --import ./tools/node-ts.mjs tools/u4/karma-report.ts <save>` on the save kept at each elevation
(`save-st-raise-eighth-<v>.json`, `save-mo-raise-eighth-<v>.json`), virtue v's own block; Humility's from the save
after the raise step (its elevation save was an older one: the save after the shrine had failed, since fixed - the bot
now retries the save after an elevation). Raw over the bar (two thirds of the offer, or less by the guard), and the
deeds by kind. No debt stood at any elevation; no mark.

Story:

| Virtue | words | actions | deeds |
|---|---|---|---|
| Honesty | 42 / 28 (13 sources) | A 36.63, fill 0.98 (12 first acts) | 13 / 12.67: town, mantra, rune, shrine, a vision, companion, the book |
| Compassion | 25 / 19.33 (8) | A 37 (23 first acts) | 14 / 12.67: town, mantra, rune, shrine, two visions, companion, Despise |
| Valor | 33 / 31.33 (9) | A 37 (10) | 13 / 12.67: town, mantra, rune, shrine, a vision, companion, Destard |
| Justice | 41 / 32.67 (15) | A 37 (4) | 15 / 14: town, mantra, rune, shrine, a vision, companion, Wrong, the book |
| Sacrifice | 30 / 21.33 (9) | A 37, fill 1.28 (18) | 15 / 14: town, mantra, rune, shrine, a vision, companion, Covetous, the bell |
| Honor | 44 / 30.67 (12) | A 37 (10) | 14 / 12.67: town, mantra, rune and eight finds (the runes; a bonus) |
| Spirituality | 35 / 26 (11) | A 37, fill 1.11 (39) | 15 / 14: town, mantra, rune, shrine, a vision, companion, the book, the bell |
| Humility | 48 / 36 (20) | A 37, fill 1.23 (17) | 11 / 11.33: town, mantra, rune, shrine, a vision, companion |

Modern:

| Virtue | words | actions | deeds |
|---|---|---|---|
| Honesty | 42 / 28 (13) | A 36.63, fill 0.98 (12) | 13 / 12.67: town, mantra, rune, shrine, a vision, companion, the book |
| Compassion | 25 / 19.33 (8) | A 37 (21) | 13 / 12.67: town, mantra, rune, shrine, a vision, companion, Despise |
| Valor | 33 / 31.33 (9) | A 37 (12) | 13 / 12.67: town, mantra, rune, shrine, a vision, companion, the bell |
| Justice | 43 / 32.67 (15) | A 37 (4) | 15 / 14: town, mantra, rune, shrine, a vision, companion, Wrong, the book |
| Sacrifice | 30 / 21.33 (9) | A 37, fill 1.22 (17) | 14 / 14: town, mantra, rune, shrine, two visions, companion, the bell |
| Honor | 44 / 30.67 (12) | A 37 (9) | 14 / 12.67: town, mantra, rune and eight finds |
| Spirituality | 35 / 26 (11) | A 37, fill 1.17 (41) | 15 / 14: town, mantra, rune, shrine, a vision, companion, the book, the bell |
| Humility | 48 / 36 (20) | A 37, fill 1.23 (17) | 11 / 11.33: town, mantra, rune, shrine, a vision, companion |

Honesty's and Humility's 99 come within the spec's half point (actions 36.63; deeds 11 of 11.33). The meditations
counted one vision more often than two: a shrine's two visions are seen at one and two cycles, and the bot's first
meditation at a shrine was often the elevation's three (no vision then).

## Stalls and their fixes

None was a soft lock: every virtue the hints listed as short had an open way the bot could take, and every one
reached 99. No game change was needed and no test was added. The stalls were the bot's:

| Mode | Stall | Fix (bot) |
|---|---|---|
| Story, Modern | The cheat's mixtures held already, so the first spells task mixed nothing and was let be | A spell is mixed again where a reagent of it is still to be mixed a first time |
| Story | Three companions dead, the purse spent: the quest's mend went to the healer for nothing, again and again | The quest fills the purse for a raising first (Story: the Gold cheat; Modern: fights), and Story's mend does the same |
| Modern | Two dead and 42 gold, no Gold cheat: the grind for gold went to Lord British and back for ever, fighting nothing (Valor sat at 99 from move 35,487 to 43,057) | The grind takes the dead to a healer only with a raising's gold, and fights on to earn it; the quest asks one raising's gold at a time |
| Story | The save kept at Humility's elevation was an older one (the save there had failed) | The save after an elevation is retried till it takes |
| Story, Modern | Cove and the key's parts: Hythloth's ladder in Lord British's castle is behind a locked door (a bump never jimmies now; Jimmy from the menu spends a key), and the means had bought no keys | Keys bought first, at each guild in turn |
| Modern | Hythloth's level 6, rooms 7, 8 and 9: walked out of (the party weak) and back into for ever, foes standing | A room come back to three times with its foes standing is ended by Slay every foe (development tier, no karma), as the Abyss's stalled rooms are |
| Story, Modern | The key's parts: "not below" (the way into Despise, a step from its door) - the below leg, so the run, stopped | `bot.keyParts` tries the dungeon's door three times; Story's were played again from inside Despise by hand |

Modern's below leg was taken up twice from its save after the stones (`save-mo-b-stones.json`), its log carried over:
once when the bot's page was left stuck in Hythloth's rooms 7, 8 and 9 (before the room fix above), once when a
dragon on level 3 was fled from and met again every move with the Avatar at 7 hit points and no Full restore to take
(Modern charges it). The third crossing, with the room fix, fetched the candle (6,602 moves) and the run went on to the
end. The fights counted include those of the two abandoned branches; the moves are the game's.

## Classic's regression

Classic's karma is unchanged by this work and the run shows it: Valor and Humility rose by play as before, the
raise's cheat put the rest at 99 at move 27,909, and the shrines elevated all eight by move 38,135, with nothing of
the new model's moving `g.s.karma` (the record is kept beside it and the report reads it).

Its places, runes, shrines and below leg played as before (the stones by the cheat, the key's three parts from
Hythloth). The end was not reached: Cove's candle was never fetched. With the stones by the cheat the balloon was never
had, so Cove means crossing Hythloth from the castle's ladder to the balloon; the first try (inside the below leg)
had no keys for the castle's locked door to the ladder, and the full run went on to the Abyss's isle and stopped at
the mouth (`open`: the candle not used) - the same stop as an earlier full run of 2026-11-21 in the main checkout's
`screenshots/u4-pilot/f-log.json` ("candle not used"), before this work. Retried by hand from the save before the end (`cl-shipPlaces`), with keys bought, the crossing
killed the party in Hythloth's level 6 rooms three times (room 9: a zorn, a troll, an orc, a cyclops, an ettin), once
after the levels were raised by the development cheat; and a restore lost the Word's syllable of truth, which the
run had heard once. These are the below leg's dungeon walking, not karma: Story's party crossed the same way at the
first try. Classic's run stopped at move 47,282.

The one intended difference, no jimmying on a bump, touched the run only where the bot already Jimmied from the menu
(`bot.step` on a locked door with a key): with no keys held the castle's locked door to Hythloth's ladder stopped the
balloon's fetch the same way it would have before.

## The bot's changes

`web/tools/pilot/u4/bot.js` and its README:

- Talk answers each question truly first in Story and Modern (`karma/answers.ts`).
- `bot.karmaQuest`, `bot.karmaTasks`, `bot.karmaOpen`, `bot.reading`, `bot.hints`, `bot.karmaState`, `bot.talkAt`,
  `bot.tradeAt`, `bot.dungeonPeek`, `bot.peer`, `bot.camp`, `bot.firstSpells`; `bot.raise` and the full run's shrines
  and `karma2` steps hand Story and Modern to the quest.
- Modern takes none of the players' tier of cheats (`bot.playerCheats()`; a barred one is noted), buying food and
  fighting for gold instead; Story's grind takes the levels alone.
- `bot.meditate` reads a meditation under the new model by the hundred spent (Spirituality moves only on a first
  cycle).
- The stall fixes above; `window.botServer` points the bot's keeping at a serve.mjs on another port.
