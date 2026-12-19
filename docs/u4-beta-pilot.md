# Ultima IV's pre-beta pilot: the three modes to the end, 2026-12-07

> **Before the reworks:** run before the karma rework (2026-12-18, `docs/superpowers/specs/2026-12-18-u4-karma-rework-design.md`) and the experience rework (2026-12-19, `docs/superpowers/specs/2026-12-19-u4-quest-xp-levels-design.md`).

The last full runs before beta, against main at 7a505c1 (184 commits since the karma pilot's, `docs/u4-karma-pilot.md`:
the shared figures and dressed townsfolk, Ultima V's ranged fights, quick fights, auto combat as the Avatar, bump to
talk, the gem's map, selling several at once, the quest's experience, and the rest). The pilot
(`web/tools/pilot/u4/bot.js`) played each mode in its own headless page (Playwright, a fresh context each) against a
worktree's dev server, its saves and logs under `screenshots/u4-pilot/` (out of git). The grind cheats were on as
before (food, gold, mixtures, the stones; Classic's levels and virtues by the Cheats page). New this time, the owner's
(2026-12-07): the bot may heal and cure by cheat (Full restore), its frequency reported below. Modern still takes none
of the players' tier of cheats (each costs Honesty there).

Each run was stopped where the bot itself went wrong, the bot fixed, and the run resumed from its last save before the
fault (the fixes are listed at the end). No run was resumed past a fault of the game's.

## Outcome

| Mode    | The end                              | Moves  | Fights | Deaths (Lord British's raisings) | Restores by cheat        | 2026-11-30                                     |
| ------- | ------------------------------------ | ------ | ------ | -------------------------------- | ------------------------ | ---------------------------------------------- |
| Story   | **reached** (the Codex, move 66,622) | 66,622 | 458    | 4                                | 6                        | reached, move 47,253, 6 deaths                 |
| Modern  | **reached** (the Codex, move 39,696) | 39,696 | 470    | 4                                | none (Modern takes none) | reached, move 62,326, 6 deaths                 |
| Classic | **reached** (the Codex, move 58,429) | 58,429 | 577    | 12                               | 19                       | not reached (no candle), move 44,765, 8 deaths |

All three reached the ending, Classic for the first time in a pilot. **No fault of the game's was found.** No page error in any run; the only console errors are the end's screenshots
posted to a shot server that was deliberately not running (port 5198 is the owner's). Every stall and failure below
was the bot's, and each was checked by replaying it or by doing the step by hand from a save.

Story's moves are higher than on 11-30 for two reasons of the bot's, not the game's: its first raise spent 19,430
moves and left Spirituality at 99 (the Eighth came later in the run), and the balloon waited about 11,000 moves on the
wind on its way to Cove. Modern's are lower. The moves are the game's own count along the path kept; the fights count
every attempt, the abandoned ones too (the log is carried over on a resume).

## Restores by cheat (Full restore)

Taken where a living member is poisoned or under a quarter of their hit points, between steps on foot, and on a balloon
flight before camping (`bot.patched`). Counted only from when the owner allowed it (Story's and Classic's later legs),
attempts later abandoned included.

| Mode    | Leg                                   | Restores  | Moves  | Per 1,000 moves |
| ------- | ------------------------------------- | --------- | ------ | --------------- |
| Classic | words (towns again, on foot)          | 4         | 1,644  | 2.4             |
| Classic | below (things, stones, Cove, the key) | 4 + 0     | 6,566  | 0.6             |
| Classic | shipPlaces                            | 2         | 2,133  | 0.9             |
| Classic | end (means, the mouth, the Abyss)     | 3 + 5 + 1 | 8,993  | 1.0             |
| Story   | below                                 | 5         | 14,115 | 0.35            |
| Story   | end                                   | 1         | 1,695  | 0.6             |

Classic patches about two to three times as often as Story, as its harder fights would have it, and most often while
walking between towns (the words leg). Within each run the rate stayed level from leg to leg: no meaningful change over
the run. There is no earlier figure to compare with (the cheat was not taken before 2026-12-07).

Slay every foe (the grind cheats) ended rooms as before: a room walked back into three times with its foes standing, at
least 9 in Story, 9 in Modern and 13 in Classic in the logs' kept windows (the log keeps its last 500 events), mostly in
Hythloth and the Abyss. The new long-stall rule (below) never had to fire.

## The bot's faults, and their fixes

1. **Fights spun with no Pass.** Since 2026-12-01 a fight's menu has no Pass (B passes a member's turn), and the bot
   looked for it for ever. `bot.passTurn`: the menu's Pass where there is one, else B, once the 250 ms bounce after
   backing out is past.
2. **Cove's candle never fetched** (Modern and Classic, as on 11-30 in Classic). Both runs lost the trip to a death:
   Modern in Hythloth's crossing to the balloon, Classic camping hurt on the flight (ambushed asleep, seven of eight
   dead). A step of the below leg the party died in is now tried again (three tries in all); on a flight the party is
   patched by Full restore rather than camping where the cheat may be taken; and the full run's end fetches the candle
   first where below came out without it. All three runs then had the candle at the mouth.
3. **Classic came to the Codex without the syllable of love.** Its tour of Empath Abbey talked to nine of its sixteen
   people and left with the lord untalked to, and nothing was recorded as missed. Done by hand from the same save, the
   lord gives the syllable at once: the game is right. The tour now records everyone not talked to on a floor, and the
   full run has a `keepers` step before the end: the keeper of any syllable still unheard is talked to
   (`SYLLABLE_KEEPERS`). Classic's resumed run took it (`[3, 1, talked, true]`) and went on to the end.
4. **A stall in Covetous's altar room of Love** (Insects and a Dragon, room 15 on its eighth level): Story's first run
   stood there forty minutes with nothing changing. The room is open on all four sides (dumped from the file); the
   replay walked out of it at once, and the resumed run met it again and was let out by the back-and-forth rule (the
   third visit, Slay every foe). It is the bot's routing between the linked altar rooms, not a softlock. In case it
   comes back, a room still unchanged long after the party set out to leave it is now ended by Slay every foe once, and
   noted with the room's squares, foes and field (`room: stalled leaving, slain`).

## Seen, not faults

- Modern without cheats runs short: food and gold at 0 at times, hungry in Hythloth, the party mended by the healers
  it could pay. It still reached the end with four deaths.
- Modern's first tour missed Serpent's Hold (the syllable of courage); a later revisit there got it, once there was a
  ship. The `keepers` step now makes sure of it in any mode.
- The balloon's flights wait on the wind, sometimes thousands of moves (Story: about 11,000 to Cove).
- Resurrect raises a member with the hit points death left them, 0 (`magic.ts`, as both 1985 versions): Classic's
  Avatar stood at 0 and Good on the Abyss's last level. Right, but a beta tester may ask. Changed since (the owner's,
  2026-12-08): the spell and the healer raise at 1 hit point at least, in every rule set.
- Classic's party all died once on the Abyss's last level, with no one left to raise them; the bot restored it by the
  cheat and went on (its 12 deaths count it).

## For the beta: a question, since settled

**Rules were a setting, not part of a save.** A save made under Classic and loaded while the setting was Modern played
on under Modern's rules (the pilot saw it: a restore in a fresh page came up Modern, and the resumes had to set the
rules again). Settled the same day (the owner's, 2026-12-07): a save now keeps the game's own settings, Gameplay's and
Appearance's (the rules, Ranged, the interface, the look and the rest), and a game taken up switches to them silently;
the device's own (Input, the keyboard, Max input, Auto Pause, the sound, the battery saver) stay as the player set them
(`web/src/u4/game/savedSettings.ts`). Checked in a page: a game begun under Classic, saved, the setting turned to Modern
and the page reloaded, came back from Journey Onward under Classic, its karma Classic's.
