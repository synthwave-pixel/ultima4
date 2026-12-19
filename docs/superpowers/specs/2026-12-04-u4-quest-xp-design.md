# Experience for the quest (Story and Modern)

The owner's, 2026-12-04. Approved in conversation; the numbers below are the owner's last revision.

> **Superseded in part (2026-12-19):** the milestones stay, but their flat amounts gave way to fractions of a level, Story's kills became shared, and experience stops at 6,400: `docs/superpowers/specs/2026-12-19-u4-quest-xp-levels-design.md`.

## Why

Computer Gaming World's review of Ultima IV, in the game's own day, made the point that its experience should have come
from doing what the quest asks - its tasks and its dungeons - rather than almost entirely from fighting (recounted in
<https://www.youtube.com/watch?v=hkfBiIyJd7E>). The port's Modern and Story rules follow that thinking (README). In
1985 the quest's finds already pay experience, but to the Avatar alone - a rune 100, a stone 200, the bell, book,
candle, horn, wheel, skull and each of the mystic arms 400: 5600 in all - and a companion levels by kills alone. With
Modern's split (a kill's experience shared among the living, rounded down, the rest the killer's) a party of eight
gives each member about one point a kill: a late companion barely levels at all (the pilot's whole game: Katrina at
the Abyss with 338).

## Goals

- About half of a balanced game's experience from the quest, half from fighting (the owner's: "more like a 50/50").
- A player who would rather talk and quest than fight can reach the endgame at much the level of a balanced one.
- Fighting stays a full road to the levels; no change to how much a kill is worth.
- A companion who joins late is not left levels behind.

Non-goals: experience for conversation as such, or for single acts the karma already rewards (one beggar's alms, a
prisoner heard, a spell cast). Anti-goal: a quest that levels the party so fast that fighting no longer matters.

## The rules (Story and Modern; Classic is 1985's)

1. **A kill's experience, rounded up.** Modern: each living member has the kill's experience divided among the living,
   rounded up (no remainder to the killer). Story: the Avatar the whole of it, as now; each living companion the kill
   divided among the living companions, rounded up. (A kill of 5 with eight living: 1 each, where it was 0 each and
   5 to the killer.)
2. **One-time experience for the quest**, to each living member, once each, said in the log ("+100 XP each"):

   | Done                                                  | XP      | How many |
   | ----------------------------------------------------- | ------- | -------- |
   | A rune found (on top of 1985's 100 to the Avatar)     | 10      | 8        |
   | A place's clues all heard (the journal's Places tick) | 25      | 16       |
   | Mandrake, nightshade first found                      | 50 each | 2        |
   | Every moongate travelled                              | 50      | 1        |
   | Alms to all 12 beggars                                | 25      | 1        |
   | Every companion joined                                | 100     | 1        |
   | A dungeon's deepest level first reached               | 100     | 7        |
   | A virtue elevated                                     | 100     | 8        |
   | A part of the three-part key                          | 100     | 3        |
   | The Word of Passage whole                             | 100     | 1        |
   | An altar of the Abyss passed                          | 40      | 8        |

   About 2975 to a member who is there for all of it. 1985's find experience stays the Avatar's.

3. **A companion joins at the Avatar's level less two, at the least**: their experience raised to that level's and
   raised to it as Lord British raises a member (hit points to the level's, Good, strength, dexterity and intelligence up
   1-8 each), where they come lower.

Existing saves: nothing is paid back for what was done before; each milestone pays when it is next done or, for a set,
when it is completed.

## How the numbers were chosen

A model (the session's scratch: xpmodel.py, xpmodel2.py) replays the pilot's whole Modern game (r2: ~63,000 moves,
title to the Abyss; every member's experience at each milestone save) with the dungeons it skipped added from the data
(their rooms hold 6307 kill experience), kills one at a time over Ultima IV's creatures, and who kills as the run had
it. Against it:

| Play                                   | Rules          | From the quest | Mean level at the Abyss |
| -------------------------------------- | -------------- | -------------- | ----------------------- |
| Balanced (the run)                     | Classic        | 20%            | 6.0                     |
|                                        | Modern before  | 20%            | 6.4 (weakest 4-5)       |
|                                        | **Modern now** | **49%**        | **7.1** (all 7 or 8)    |
|                                        | Story now      | 36%            | 7.9                     |
| Talker (fights only what it must)      | Classic        | 45%            | 4.6                     |
|                                        | **Modern now** | 75%            | **7.0**                 |
| Fighter (twice the fighting, no quest) | Classic        | 0%             | 6.8 (cannot finish)     |
|                                        | **Modern now** | 2%             | **8.0** (cannot finish) |

Catch-up was weighed three ways: none; half the one-time experience the party had earned; the Avatar's level less two
or three. Most of the table comes late (elevations, the key, the Abyss), so companions joining by mid-game have nearly
all of it; the late joiner is the one it matters for, and "Avatar less two" lifts them a level where half the earnings
does nothing. Recruiting all at once against one at a time changes the end by a tenth of a level: no exploit.

The early and middle game are still fighting's (levels 3-5 by mid-game in every style): the big one-time rewards are
the quest's late milestones, by design.

## Left to the builder

The log's words, the tests, where each milestone is detected (the karma's own sources where there is one: a rune, a
find, a depth, an altar, the alms, a gate; else where it is done).
