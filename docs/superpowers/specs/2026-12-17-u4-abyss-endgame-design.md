# The Abyss compared: the grind robot and the maxxed robot (design)

Owner's request, 2026-12-17, approved the same day ("Agreed including the run 7 save").

## Why

The test grid's three Modern runs never finished: the bot refused Modern's players' cheats (each costs Honesty 1 and
its Eighth), so it ran short of gold and food and never had the magic weapons the Abyss's blows need. Gold and food
are fine to hand out by cheat, as long as how much is recorded: the grind they stand for is easy to estimate. What's
left to learn is whether the Abyss is playable through, and how much of what stopped the bot is gear and how much is
its tactics.

## What

1. **Dev mode drops Modern's Honesty charge.** `applyCheat` (cheats.ts) charges the players' tier in Modern only while
   the development cheats are off. A player's Modern game is as before.
2. **End game** (development tier, cheats.ts): late-game gear at once. Every spell's mixture and every reagent to its
   cap; eight mystic weapons and armour and eight magic axes; each member readied with the best weapon and armour their
   class may ready (arms.ts `classMay`); everyone whole, their magic full; food, gold, gems, keys and torches to their
   caps. This Ultima IV has no ammunition or potions (a bow never runs out), so there are none to fill.
3. **The bot's cheat tally**: every cheat it takes counted by its line in `bot.log.cheats`, with the gold and food each
   gave, saved with the log and the run's result.
4. **The bot takes the players' cheats in Modern while dev mode is on** (gold, food, Full restore), as it does in Story
   and Classic.
5. **The maxxed robot's play** (bot, with End game on): in an Abyss room it casts freely - Resurrect for the dead,
   Heal at three quarters, Tremor where two or more foes stand, Sleep for a crowd, Undead as now - and takes Full
   restore when a member is down or badly hurt and the casters are drained (a few times a room at most).
6. **An Abyss run from a story moment's save** (bot): a run's `abyss-mouth` save taken up from the title (serve.mjs
   serves it back), under the run's own settings, then the end (`bot.end`), in one of two scenarios:
   - **grind**: the run's own gear, the players' cheats for gold, food and restores as the bot uses them now;
   - **maxxed**: End game taken at the mouth, then 5.

   Its result: finished or not, the deepest level, clock and play time, moves, fights, deaths, Slay every foe's uses,
   the cheat tally, the virtues as the save had them.
7. **The comparison**: grid runs 1, 3 and 6 (Modern) and 7 (Classic, the baseline), each in both scenarios - eight
   runs, three at a time in the pilot's pages.

## Approaches

- **Dev-tier copies of Gold and Food** (no charge) beside the players' own. Rejected by the owner for the simpler rule:
  dev mode on, no charge at all.
- **End game as several existing cheats in a row** (Mystic arms, Mix 10, Full restore, ...). Rejected: none of them
  readies the arms or fills to the cap, and the comparison wants one switch.
- **Starting the Abyss runs from the grid's beginning.** Rejected: the owner's "starting at a relatively late period";
  the mouth saves are the same point in every run.

## Calls of mine (the builder's)

- Aimed spells (Magic missile, Fireball, Iceball, Kill: the crosshair) left out of the maxxed policy: the bot has no
  aiming yet; Tremor and Sleep need none.
- A save whose virtues are not all elevated (run 6's Spirituality 98) is run as it is, its virtues recorded: the run's
  end then shows what that costs.
- The magic axe's eight are given beside the mystic arms, as the owner named it; members ready the mystic weapon
  where their class may, else the best they may.
