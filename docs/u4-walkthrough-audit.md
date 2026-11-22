# Ultima IV's walkthrough: an audit for step 12

2026-11-19. For the owner and the writer of step 12 ("The walkthrough. The pilot plays start to Codex; the fix list's
final sweep; `docs/fixing-1985.md`", `docs/superpowers/specs/2026-11-17-ultima4-port-design.md`, order of work step 12;
"Testing": "The pilot bot plays a GameFAQs Apple II walkthrough, start to Codex, using only the controller's keys, as
U5's pilot played its walkthrough"; "Fix passes, per system": "A final sweep checks every item on the list was
decided"). What Ultima V's pilot was, what Ultima IV already has for driving long stretches, where a walkthrough's text
can come from, what a run from the title to the Codex must do and what of it has ever been played in sequence, how to
build the pilot, the final sweep, the risks, a split, and the owner's decisions. Rows settled in `docs/fixing-1985.md`
or the earlier audits are cited, not re-opened.

**How places are cited.** The port: `web/src/...`, `web/tests/...`, `web/tools/...` with a line where it helps.
Ultima V's port: the same paths in `/Users/will/src/synthwave-pixel/ultima5` (its `web/tools/pilot/` is byte for byte
the same file in this repository, merged in). The fix list: u4remasteredA2's README "FIXES MADE" and `CHANGELOG.md`
(`reference/u4remasteredA2/`), and the C64 remaster's `Changelog.txt` (`reference/u4remastered/`).

## 0. In short

- Ultima V's pilot was a **browser console script** (`web/tools/pilot/bot.js`, 3811 lines, and `extra.js`, 338),
  played **by hand** in the dev server, its route typed into the console as it went. Nothing of it ran in CI and no
  walkthrough text was kept. It reads `window.u5` and Ultima V's modules, so it **cannot drive Ultima IV** as it is.
- Ultima IV already has a **headless dungeon pilot** (`web/tests/u4/dungeonWalk.ts`) that walks all seven dungeons and
  the Abyss by pad alone in CI, in well under a second each - but with a party that cannot die, set up by the test. The
  Codex is played by pad from a staged eighth altar. **Nothing is played in sequence**: no test carries one game from
  the title past its first step, and Britannia's travel, the talk that teaches the words, the karma climb, the
  companions, the items and the stones have only ever been tested one at a time from staged states.
- There is **no walkthrough in the repository, the game data or the references**. The recommendation is a route
  written as the port's own facts, its places and words read from the player's files at run time, no guide copied.
- The **final sweep**: of the remaster's ~60 fixes, about 20 have no line in `fixing-1985.md` (some are in an audit,
  some nowhere); `fixing-1985.md` also has a handful of lines left over from plans since finished. Section 6 lists them.
- Recommended build: a headless pilot in `npm run test:u4` (CI has the game files), chained by saves, a fixed seed, no
  cheats, auto combat for fights. Five building sub-plans and a sweep (section 8).

## 1. What Ultima V's pilot was

| | Ultima V's pilot |
|---|---|
| What | `web/tools/pilot/bot.js` (+ `extra.js`), evaluated in the dev server's page console: `(0, eval)(await (await fetch('/tools/pilot/bot.js')).text())` (`README.md:13-15`). |
| Keys | `keydown` events of W A S D, Z, X and Escape: a keyboard read as a controller, the same path a player's presses take (`bot.js:1`, `B.key`). |
| State | Reads the game through `window.u5` to plan (townsfolk, the menu's bar, the map); "never writes it" (`bot.js:2`). |
| Route | Not a file. The developer called `bot.tour2([[58, 43, 'Yew'], [81, 106, 'Britain']])`, `bot.reach(x, y)`, `bot.shrine(v)`, `bot.codex()`, `bot.dng.walk(goal)` and so on, place by place, reading the walkthrough as they went (`README.md:15`, `:41-55`). |
| Places | `bot.doPlace()` enters a place, talks to everyone on every floor (every word the Say menu offers, a question's named answers before yes and no) and leaves (`README.md:22-25`). |
| Travel | `B.route` over Britannia by the craft in hand (ship, skiff, carpet, foot); `bot.blinkTo` through the Underworld's sealed chambers. |
| Fights | Auto combat; `bot.fleeAtOnce`, `bot.fleeAfter` (90 s); `bot.glassMode` plays a fight by hand with Glass Swords (`extra.js`). |
| Dungeons | `bot.dng.follow` and `bot.dng.walk`: all eight levels planned from DUNGEON.CBT, rooms' live sides, triggers fired, what each room gave remembered (`README.md:37-52`). |
| Cheats | The player's Cheats, reached by Pause like a player, and only what grinding would give: gold, food, levels, reagents, mixtures, keys, torches, Glass Swords, a full restore; "never an item of the quest, a word, an unsealed dungeon or a journey" (`README.md:31-35`). `bot.addWord` for a word heard nowhere (Ultima V's jests). |
| Saves | `bot.save()` (Pause, Save game); a wipe went back to the save (`bot.js` `B.ready`). The playthrough's save was kept on disk in the git-ignored `screenshots/`. |
| Run | By hand, over days, in the dev server's browser pane; editing `bot.js` or `web/src` reloaded the page mid-run, so it was saved first. Not in CI; no test file. |
| Found | "what a controller could not do" (`docs/developer-notes.md` "The pilot"); `docs/fixing-1988.md:269` counts it among how the fixes were checked. |

Two pieces are engine-level and already serve Ultima IV's tests: `web/tests/pilot.ts` (`fly`, `press`, `pick`,
`command`, `until`: a script of steps answering the menu on screen with the pad's keys) and the convention that a
pilot reads the game and never writes it. `bot.js` itself is Ultima V's (`import('/src/game/actors.ts')`,
`window.u5`); it is an upstream file and is best left alone (section 9).

## 2. What Ultima IV has for long stretches

| What | Where | What it does | Limits |
|---|---|---|---|
| The dungeon pilot | `web/tests/u4/dungeonWalk.ts` `pilot()` | Goals (a cell to Search, a room to enter, an Abyss altar to answer) walked by the d-pad and A's menus alone: Klimb, Descend, Cast Dispel at a field, Search, Use stones (the virtue and colour from their menus); in a fight it steps each member off by the side the plan wants, fires triggers, dispels fields, strikes a foe in the way or casts Tremor. Replans every key by breadth-first search over the level as it stands and the rooms' files. | "a party of one" (`:58`, `:92`): its room sides are the Avatar's |
| Dungeons walked | `web/tests/u4/dungeonPlay.test.ts:272` | Each of the seven dungeons from its entrance to its stone (Searched) and every altar room on level 8, in PC EGA and in Remastered's corridor: 14 tests, 60-305 ms each (measured today). | A party of one at 800 hit points, str/dex/int 50, the best arms, 50 torches, 40 Dispels; seeded (`:299`); 20000 keys at most |
| The Abyss walked | `dungeonPlay.test.ts:327` | From the mouth (the three used) down all eight altars, each answered with the virtue and stone read from AVATAR.EXE, to the Codex's door: 0.4 s Retro, 1.1 s Remastered. | The party is put back whole every key: "The walk is the test, not the fights" (`:368`); all stones and the key's parts given |
| The reach check | `web/tests/u4/reach.test.ts` | Every dungeon walked on the data: stones, altar rooms, every level; Hythloth from below (B1); no room strands a party of two to eight; the Abyss level by level (O4, O5). | Data only: no game played |
| The Codex walked | `web/tests/u4/codex.test.ts:251` | From the eighth altar to the title by pad, in Retro and Enhanced: the chamber, the eleven, infinity, the ending. | From the dev start's staged state |
| One-prompt tests | 134 files in `web/tests/u4/` | Every prompt by pad: creation (`newGame`, `story`, `gypsyCards`), talk and words, joining, shops, Lord British, Hawkwind, Search's 23 squares, Use, the shrines, the moongates, ship, horse, balloon, pirates, rooms, the Abyss's altars, the Codex. | Each from a state the test builds |
| Fight simulator | `web/tools/sim/u4party.ts`, `u4fights.ts`, `u4fuzz.ts` | Headless fights by auto combat with four stages of party; the fuzzer's careless keys; seeded. | Fights only; run by hand |
| Dev starts | `web/src/dev/u4title.ts` (`u4title.html?play`) | `&virtue=`, `&at=x,y`, `&start=abyss[&level=n]`, `&start=codex`. | Storage in memory only, gone with the page |
| The page hook | `web/src/u4/main.ts:100` | `window.u4 = { g, screen }` in the app, as Ultima V's `window.u5`. | |
| Saves | `web/src/u4/game/saves.ts` | `serializeU4`, `parseU4`, `restoreU4` (used by `dungeonPlay.test.ts` "saves below"). | |
| Cheats | `web/src/u4/game/cheats.ts` | Add word alone (plan 9d). | No grind cheats, no dev cheats |

**The "reach pilot"** of `docs/fixing-1985.md:819` is `dungeonWalk.ts`'s pilot: on its way down the Abyss it met a foe
in a room's secret door on level 7 that no blow could reach, which held a party in a pocket; fixed in every mode
(`a954944`, "Fixed: one standing in a room's secret door is struck").

**What this means for step 12.** The dungeon half of a run is mostly built and fast. The pilot's machinery - a goal
list, a planner that replans each key, menu lines asked for by label, a seeded random - is the shape the whole run
wants. What is missing is everything above ground, and every leg played with a party that earned what it holds.

## 3. The walkthrough's text

**None is in hand.** Searched: this repository, `gamedata/` (GOG's, Steam's, the Upgrade, `other/`),
`reference/` (u4-decompiled, both remasters, xu4, jtauber, u4talk, UltimaTileEditor), the Dropbox folder, and
`ultima5`. No GameFAQs file, nor any other walkthrough, is in any of them. What is there is Origin's own: GOG's
`HINTS.TXT` (and the Upgrade's copy), and Steam's `Extras/Ultima_IV_Cluebook.pdf`, manual and map - the player's
files, Ultima IV's text, never to be shipped or copied into the repository.

**What Ultima V did.** Its README says it played "along the GameFAQs walkthrough" (`docs/developer-notes.md` "The
pilot"), but kept none of it: neither the guide nor a paraphrase is in either repository. The route lived in the
console calls the developer typed - coordinates and place names, the port's facts - and the bot holds only the
mechanisms (go to a place, talk to everyone, do a shrine, walk a dungeon to a goal).

**Recommended (decision 4):** the same for Ultima IV, made durable: a route committed as the port's own facts - the
milestones, their order, and the conditions that say each is done - with every place, square and word read at run time
from the player's own files, as the tests already read them (`data.exe.places`, `data.exe.moongates`, Search's
D_2920 squares, the shrines' places, the virtues' names `data.exe.names.slice(151, 159)`, the stones' colours
`data.exe.items.stoneColours`, the Codex's lines `data.exe.end.codex`). The route then holds no Ultima IV text - no
mantra, syllable or answer written into the repository - and none of a guide's: a GameFAQs walkthrough is someone else's
copyrighted text, to be read by hand to check the order, never copied or paraphrased into the repository. The spec's
"plays a GameFAQs Apple II walkthrough" would read as "plays the game start to Codex in a walkthrough's order".

**Where an Apple II walkthrough would mislead a pilot on the PC's data** (the port plays the PC's files; Classic is
the Apple's design):
- **Talk.** The Apple's TLK records differ from the PC's in places: the remaster renames Calabrini's HEAL to HEALING
  and the C64 remaster repairs Thevel, Water, Estro, a Yew beggar, Alkerion, Shamino and Charm. A guide's "ask X about
  Y" can be wrong for the PC. The pilot should learn words by hearing them, not from a list.
- **The shrines' visions.** On the original Apple II every meditation showed the first vision (`fixing-1985.md:453`),
  so Apple guides give the bell, book and candle's order and two stones' places from elsewhere; the port shows the
  vision of the cycles meditated.
- **Anger.** Classic takes the PC's 0x40 margin (`fixing-1985.md:22-30`): on the Apple Vorpal never attacks; in Classic
  he does one question in eight, Brigant one in four. A guide's "talk to everyone" costs fights the Apple never had.
- **The last gold to a beggar** paid honor on the Apple; the port pays sacrifice (`:441`). **Light** outside a dungeon
  lit on the Apple; the port says "Dungeon Only!" (`:283`). **Lord British's early help** came back every 10,000 moves
  on the Apple (`:60`). Small, but a guide's tips built on them do not hold.
- **Coordinates** are the same map in both (WORLD.MAP is one world); places and squares come from the files anyway.

## 4. What the pilot must do, start to Codex (question 1)

In order, as the quest falls. "Covered" is what the port's tests do today; the last column is whether it has ever
been played in sequence after what comes before it.

| # | Milestone | What the port asks | Covered today | In sequence? |
|---|---|---|---|---|
| 1 | **Creation** | Name (letter picker), Lady or Sir, the mirror (Remastered), Thine Adventure; the story; the gypsy's seven questions (Classic) or a choice (Story, Modern); the farewell; Britannia beside the virtue's town | `newGame`, `story`, `gypsyCards`, `title` (pad) | No: tests end at "sets out alone" |
| 2 | **Means** | Gold (fights, chests), arms and armour (readied as bought), food, a horse, reagents, torches, gems, keys; Lord British's levels | `shops`, `arms`, `provisions`, `lordBritish` | No |
| 3 | **Words** | Talk on every floor of the sixteen places: the mantras, the runes' and stones' places, the three syllables, the bell-book-candle order, the principles (the eighth altar), Humility's mantra heard turned about | `talk`, `words`, `journalPages`, `u4Lexicon` | Never shown that one game hears every word the end needs |
| 4 | **Eight runes** | Search in the eight towns | `search` "finds the runes" | No |
| 5 | **Karma to 99**, eight times | Each virtue's deeds under the mode's throttles: reagents paid in full, alms, humble answers, victories, blood, finds, Hawkwind; no Eighth lost by a slip | `virtue`, `talk`, `healer`, `hawkwind`; the simulator's karma column for valor | Never measured over a game (`docs/u4-virtue-audit.md:303`: "the simulator can check how many fights or visits each virtue takes") |
| 6 | **Eight shrines** | The rune, the virtue, three cycles, a mantra each, the hundred moves; Spirituality's by the full moons' gate; Humility's past the daemons (the horn) | `shrine` | No |
| 7 | **Seven companions** | Their virtue at 40 or an Eighth, the Avatar's level above the party's size (TLK_join) | `join` | No |
| 8 | **The things** | Bell, book, candle, horn, wheel, skull (new moons), each at its square; a ship taken from pirates; the balloon at Hythloth's mouth | `search`, `use`, `world`, `wanderers`, `balloon`, `play` (ship) | No |
| 9 | **Eight stones** | Six dungeons' altars (Hythloth has none), the white (from the balloon), the black (the new moons) | `dungeonPlay` (the six, by a party that cannot die), `search` (black) | Walked, not earned |
| 10 | **The key's three parts** | Each altar room on level 8 with the stones (D_010E's four), once each | `rooms`, `use`, dungeon unit tests | Rooms entered by the walk; parts not taken in it |
| 11 | **Partial, then full Avatarhood** | All eight virtues at 0 | `shrine` "elevates at 99" | No |
| 12 | **The mystic arms** | Search their squares with all eight | `search` | No |
| 13 | **The Abyss** | Sail to the isle; bell, book, candle at the mouth in order; eight levels, magic weapons only, real rooms; each altar's virtue and stone | `abyss`, `use`, `dungeonPlay` Abyss walk | Walked with the party kept whole every key |
| 14 | **The Codex** | The key, the Word from three lists of heard syllables, eight (the dead counted), Avatarhood; eleven from one list; "infinity" from the runes' letters; one try in Classic | `codex`, `cheats` | Walked from a staged eighth altar |
| 15 | **The ending** | Pages and pictures, the congratulations, back to the title | `codex` | Yes, from the staged start |

**Never played in sequence:** everything from 1 to 14. In particular, no test has ever: travelled Britannia over a
distance (foot, horse, ship, balloon, moongates by the moons tied to turns); heard every word the end needs in one
game; raised eight virtues to 99 under a mode's throttles; fought the dungeons or the Abyss with a party that earned
its levels, arms and spells; or saved and restored one game across all of it.

## 5. How to build it on Ultima V's (question 2)

| | Carries over from Ultima V | Ultima IV's own |
|---|---|---|
| **The rule** | Pad keys only, through the real menus; read the game to plan, never write it. | The same, with `g.options.input = 'controller'` and no letter key ever (the tests' `steps` already refuse what a menu does not offer). The one write: the seed (`g.random`), as every long test does. |
| **Driving** | `tests/pilot.ts` (`pick` a menu line by label, `command`, `until`); `dungeonWalk.ts`'s queue of labels. | A route of milestones, each a `done(g)` test and a step-maker, played by one `p.next` as `dungeonPlay.test.ts` plays its walk. |
| **Where it runs** | U5: a browser console, by hand. | Headless, `U4Play(g).run()` on `FakePlatform`, as `dungeonPlay.test.ts` (decision 1). A browser runner on `window.u4` can follow for watching. |
| **Travel** | U5's `B.route` by craft; `reach` by ship and carpet; `backToShip`. | Foot, horse (a gallop), ship (into the wind slows), balloon (drifts with the wind: cannot be steered), moongates by the two moons' phases; waiting for the moons by Pass or Hole up. |
| **Places** | U5's `doPlace`: every floor, every word offered. | Ultima IV's towns are one floor but Lord British's castle; talk menus from `u4Lexicon`; shops' dials; Lord British, Hawkwind, the healer's blood. |
| **Karma** | U5 had one karma and no shrine cycle. | Eight recipes, one per virtue, by the mode's throttles (`virtue.ts DEEDS`); never an act that loses an Eighth (an attack on the innocent, a town's chest, a boast, a short payment, a costly flee, the skull aloft). |
| **Saves and checkpoints** | `bot.save()` before risky steps; a wipe back to the save. | `serializeU4` after each milestone, kept in memory; each checkpoint restored once (`parseU4`, `restoreU4`) and played on from the restored game, so saves are tested across the whole game; the last one written to a git-ignored folder on a failure, to replay. |
| **Randomness** | U5 played with the page's random. | One fixed seed in CI (the 32-bit sequence of `dungeonPlay.test.ts:299`); a sweep of seeds by hand to find where the route is fragile; the seed in every failure's message. |
| **Cheats** | Grind cheats only; Add word for jests. | Ultima IV's Cheats has Add word alone. Recommended: none at all (decision 2). |
| **Fights** | Auto combat; flee rules; Glass Swords by hand. | Auto combat All, set from the Pause menu's line by pad; where it hands back (thirty turns, or twelve rounds, with no foe hurt) or a room needs a side, `dungeonWalk.ts`'s `fightKey`; flee only where it costs nothing (Story's and Modern's marks say when it does). |
| **Dungeons** | `dng.walk` with rooms remembered. | `dungeonWalk.ts`'s pilot as is, given the earned party: its room sides for eight, not one (section 7). |
| **Death** | A wipe back to the save. | As 1985: Lord British raises the party and the pilot carries on, the deaths counted in the report (My calls). |
| **Time** | Days by hand. | Estimate, to be measured in 12a: the dungeon walks run 60-305 ms for up to 20000 keys and the Abyss's 0.4-1.1 s for up to 30000; a whole game is perhaps tens of thousands of moves (Classic's valor alone is about a hundred victories, `u4-virtue-audit.md:243`), so a run of a few minutes is likely, against the CI job's 30. |
| **CI** | None. | `npm run test:u4` already runs where `gamedata/ultima4/AVATAR.EXE` is (`.github/workflows/ci.yml`), fetched from the private `synthwave-pixel/ultima4-gamedata`; a fork's pull request has no data and skips it. Steam's copy is fetched too. |

**The route stays mode-agnostic**: the same milestones in Classic, Story and Modern, only the karma recipes' pace
differing, so a run in each mode is the same file with another `rules` (decision 3).

## 6. The final sweep (question 3)

The spec's sweep "checks every item on the list was decided" - the list being the remaster's `fixed` branch's, which
each rules plan audited for its own system. Two jobs: the cross-check below, and tidying `fixing-1985.md`.

### 6.1 The fix list against the record

Cross-checked by name against `fixing-1985.md` and the audits (`u4-virtue-audit`, `u4-dungeon-audit`,
`u4-endgame-audit`, `u4-remastered-audit`). The sweep confirms each and gives every one a line in `fixing-1985.md`
(a row, or one line naming it "the Apple's own" or "not taken").

**In `fixing-1985.md` (decided):** the inn's status 'A'; the blood crash; dungeon rooms' places (B2); Hythloth's level
6 (B1); no Enter from the balloon; Lord British's help every 10,000 moves; the shrines' 2- and 3-cycle visions;
chests attacked and talked to; Serpent's Hold's healer; townsfolk's strength; the gold to a beggar; the balloon's
height on reload; trolls at the balloon; the skull cast in (its +10); the skull below (B4) and in a fight; the two
cooldowns (Hawkwind, reagents); Wrong's ladders, Covetous's room, View of Wrong's fifth level, Z-down's and a room's
second exit's stacks (O1); the stack overflows of a fight (`:133`, "the Apple's own"); Moonglow's island; Pendragon;
the buy-back; saving below; the text fixes (B3 only, `:762-766`).

**In an audit only (a line to add):** Katrina's "HUMBLEEXPERIENCED" (`u4-virtue-audit.md:143`: the port prints the
PC's); the Codex's stack overflow when thrown out (`u4-endgame-audit.md:210`, O15); the neutral gender (O16, not
taken); the skull in a dungeon room (`u4-dungeon-audit.md:140`); the humility questions' flags (`u4-virtue-audit.md:31`
counts the same 21 askers in the PC's, the Apple's and the remaster's data - to be checked against the `fixed`
branch, whose list says some were unflagged).

**Not found anywhere (to decide or record):**
- Talk data: Thevel "a regular Joe" (the PC's TLK has his trigger set: likely the Apple's alone); Serpent's Hold's gate
  guards as Baron Sentri; **Calabrini's keywords aliasing** (the PC's are INN and HEAL; the port hears a long topic by
  its first four letters, `words.test.ts` "Lord British's health by heal", so his HEAL may be masked by HEALTH as the
  remaster found - to check); "LOOK"'s redundant word; and the C64 remaster's Water, Estro, a Yew beggar, Alkerion,
  Shamino and Charm.
- Play: dismounting a horse in certain towns makes a townsman vanish; a ladder up spawning a frigate; the Ztats key
  shown cut short with the bell or book but not the candle; the ankh not redrawn after attacking townsfolk; a combat
  animation erratic for some foes; the skull disallowed in the Abyss's rooms; the C64's wind after loading in a dungeon.
- The Apple's own (one line each, "not the port's"): the stack overflows at a moongate and at Ztats in a fight, the
  packed picture's page boundary, the Mockingboard and music items, the remaster's own regressions (1.2.6-1.2.7).
- Enhancements: selecting a member in a fight (the port's Solo), the trainers (the port's Cheats: Add word alone),
  steering the balloon, the library shelf's lettering, names for "phantom" townsfolk, the campfire that spits fire.

### 6.2 `fixing-1985.md` lines left over from finished plans

- `:290` View "says 'Not yet!'" until plan 5c - done (`:381-382`).
- `:301` Energy in a dungeon "for plan 7" - done (`:602`).
- `:408-412` "Stubs for the plans to come" - each done by 7a, 9c or 9d.
- `:531-534` "Not this plan's" - each done.
- `:631-635` "For plan 7b (hooks...)" and "Plan 9: the Abyss..." - done.
- No section for plans whose choices change play but may sit only in their audits or plans: the world (plan 2's
  moons tied to turns, the ship's turning), the journal (6b), the Remastered look (8), the Apple II look (10b), sound
  (11). The sweep checks each for a row that changes the game as played.

### 6.3 What the pilot confirms

- Every word the end needs is heard by talk in one game, Add word never used: the mantras (Humility's heard turned
  about, `:506-513`), the three syllables, the principles (the eighth altar), the runes' letters for "infinity".
- Each virtue reaches 99 under each mode's throttles, and how many moves it took (the virtue audit's open line).
- The fixes on the way, in a game as played: Hythloth crossed (B1), Serpent's Hold's healer reached, the reagents'
  cooldown, the mystic arms once, the secret-door strike (`:816-820`) with a real party, O4-O6 in the Abyss,
  Britannia as it was after a failed Codex (B1) and Humility's square on land (B2) if a try fails.
- The talk items of 6.1 as the PC's data has them: the pilot's talk log shows whether each answers.
- Saves restored at every milestone; no prompt the pad cannot answer; B never strands the party.

**What the runs confirmed (12f, from the run records of plans 12b-12e).**
- *Every word heard, Add word never:* confirmed. 12b's full run (Modern, no cheats) heard the eight mantras, Humility's
  turned about, and the Word's three syllables (`bot.wordsNeeded` against the shrine's and the Codex's own lists); 12e's
  last descent was taught the principles at the altars and spelt "infinity" from the runes' letters in the chamber; the
  full run from the title heard every word again in all fifteen places.
- *Each virtue to 99, and the moves:* Modern's measured (12c: Honesty 59 and Justice 57 to 99 in 1246 moves by 21 visits
  across a counter, Sacrifice 5280 by blood, Spirituality 4951, Compassion 7105, Honor 3483 of the runes' tour; Valor
  and Humility by 12b's fights and answers). Since then the reagents' honesty is once a visit to the town (After 12c),
  and under it the full run's recipe stopped at Honesty 54 and Justice 74 (the bot's: below, After 12f): today's climb
  for those two is unmeasured. Story and Classic: spot checks of each throttle (12b, 12c), not a climb.
- *The fixes on the way:* Hythloth crossed (12d: the white stone by the balloon, 1197 s), the mystic arms found once
  (12d: eight of each, readied by all), the Abyss come back whole on each entry (O6: twenty altars answered over 12e's
  four descents, each afresh) and its level 7 crossed by a party of eight (12e's fourth descent) - confirmed. Not met in
  a run, so pinned by the headless tests alone: Serpent's Hold's healer (shops.test), the reagents' cooldown after a
  find (search.test), the secret-door strike (no run recorded a foe in one), Britannia after a failed Codex (B1) and
  Humility's square (B2) - the Codex was answered at the first try.
- *The talk items of 6.1:* checked against the files rather than the talk log (12f, `fixing-1985.md` Talk): the PC's
  v1.01 already has the C64 remaster's repairs; Calabrini's HEAL, which 12b's run heard and the controller's menu
  offered, was masked only when typed; Estro's REAS was reached only by a stranger's "reason", never his own "research"
  (now RESE).
- *Saves, the pad, B:* every leg began from the last leg's kept save restored (12c from 12b's, 12d from `v-join-12`,
  12e from `b-skull-cast`, the chamber's replay from `e-level-8`) and journeyed onward after each reload; every prompt
  of the whole game was answered by pad, the one that could not be (Britain's child's HO E, 12b) fixed; B backed out of
  every menu the bot met without stranding it.

### 6.4 Not the sweep's: kept for the owner's later review

From `docs/u4-looks-audit.md` section 8: each look's own pictures; each look's own Retro frame and lettering; the
Upgrade's shaded letters and coloured moons; the C64's dungeon checked against 1985's code should its sides be found
(also `fixing-1985.md:885-891`). From `docs/u4-sound-audit.md` section 8: the Apple II's and the C64's own scores as
Sound choices; the Apple's title demo of every tune; the whole of plan 11's sounds and music by ear. Step 12 leaves
these alone.

## 7. Risks (question 4)

Most likely to stop a full run first:

1. **The ship.** Ultima IV sells none: a ship is taken from pirates, who come at random (`wanderers.test.ts` "brings
   the pirate fleet... where the 1985 game does"). The route must go where they come and wait; fragile under seeds.
2. **The balloon and the wind.** It cannot be steered; the white stone needs it carried there by the wind, which
   changes at random. The route waits for the wind; a seed may make it long.
3. **The moons.** The skull, the black stone, mandrake and nightshade want the new moons, Spirituality's gate the full
   moons, every moongate its phase. Tied to turns, so certain, but long waits cost food and turns.
4. **Karma's timing.** Classic: the 16-move tier for alms and humble answers, the shrine's hundred moves, Hawkwind's;
   about a hundred victories for valor. Story and Modern: each humility asker's No once a game (21 askers), each beggar
   once in a hundred moves, reagents' honesty once a shop visit (honesty's only repeatable source,
   `u4-virtue-audit.md:237`). Any slip loses an Eighth (an attack on the innocent, a boast, a short payment, a costly
   flee); talking to everyone angers townsmen in Classic (Brigant one in four).
5. **Dungeons with an earned party.** `dungeonWalk.ts` plans a room's sides from the Avatar's place alone (`:58`); with
   eight, "All must use same exit!" (the reach check proves a shared side exists, not that the walker picks it). Real
   rooms kill; auto combat hands a stalled fight back; torches and food run out; an orb's touch can kill in Classic.
6. **The Abyss for real.** Magic weapons only; today's walk keeps the party whole every key (`dungeonPlay.test.ts:368`).
   Dispel and Tremor need reagents, some found only at the new moons; the level-7 pocket is fixed (`a954944`), but no
   party of eight has fought down it.
7. **The Codex in Classic** gives one try; a failure sends the party out and the Abyss comes back whole (O6). The route
   must have every answer from data before it goes down.
8. **Words not heard.** If any needed word is said nowhere reachable on the PC's data (or on Steam's v1.00 TLKs, patched
   to v1.01 by `loadU4Data`), the run stops there. That is a finding, not a pilot bug.
9. **Long-run state.** One game's state over tens of thousands of moves: the throttles kept beside PARTY.SAV, the
   dungeon map's record, the journal; a save restored mid-run that drops any of it.
10. **Time-based waits.** Headless has no clock (`FakePlatform.now` unset): anything that waits on time rather than a
    key (the gypsy's cards, the congratulations' moment, the corridor's fall) must not hang the run - the Codex test
    already passes the ending's.
11. **Apple-shaped advice.** Section 3's list: a route taken from an Apple guide would fail on the PC's data.

## 8. Proposed split (question 5)

Each ends testable; each leg runs from the last leg's checkpoint and the whole chain from the title. Sizes: S a few
tasks, M about a plan of 5-8 tasks, L a large plan.

1. **12a, the frame (M).** The headless runner (`U4Play` on `FakePlatform`, controller input, the seed), the route's
   shape (milestones: `done(g)`, a step-maker, a key budget), checkpoints (save, restore, play on), the report (moves,
   keys, fights, deaths, karma by virtue, words heard), `npm run pilot`; the first leg: the title to Britannia by pad,
   in Classic. Measures the run's speed.
2. **12b, Britannia and the places (L).** The world router (foot, horse, ship, balloon, moongates by the moons; waits);
   the town walker; talk to everyone (every word offered, a question's answers), shops by dial, Lord British, Hawkwind;
   the leg: means, levels, a horse, and every word the end needs heard (checked against the words the route will say,
   read from the files).
3. **12c, Virtue (L).** The runes; eight karma recipes per mode; the shrines (Spirituality's gate, Humility's with the
   horn); the seven companions in an order the level gate allows. The leg: Avatarhood of all eight, a party of eight.
4. **12d, Things and below (L).** The things from Search's table (moon waits); a ship taken; the balloon and the white
   stone; the black stone; the six dungeons' stones by `dungeonWalk.ts` with the earned party (its sides for eight); the
   key's three parts; the mystic arms.
5. **12e, The end (M).** To the isle; bell, book and candle; the Abyss with real fights; the Codex's answers from data;
   the ending. The chain whole in CI; Steam's copy once; Story and Modern (decision 3).
6. **12f, the sweep and the record (S-M).** Section 6.1's table into `fixing-1985.md` (a line each), 6.2's tidying, rows
   for whatever the pilot finds (a test and a fix in every mode each), `docs/developer-notes.md`'s "The pilot" for
   Ultima IV, the spec's testing line if decision 4 changes its words. 6.1 can run beside 12a-12e; the rows after 12e.

## 9. Decisions for the owner

1. **Where the pilot runs.** (a) Headless in `npm run test:u4`, in CI on every push, the legs chained by saves; (b)
   Ultima V's way: a browser console bot on `window.u4`, played by hand, nothing in CI; (c) both: (a), and a thin
   browser runner over the same route to watch it play. (a) runs every change against the whole game for minutes of
   CI; (b) finds what a person watching sees but catches nothing later; (c) costs a little more for the watching.
   *Recommended: (a)*; (c)'s runner can follow if wanted.
2. **Cheats in the run.** (a) None: every word heard, every coin and level earned, Add word never; (b) Ultima V's grind
   cheats brought to Ultima IV's Cheats page (gold, food, reagents, torches, a full restore; never a quest item, word
   or journey) for players, and the pilot using them as Ultima V's did; (c) the test giving the party its means between
   legs. (a) proves the game's own economy and word chain hold, and headless grinding is cheap; (b) is a new
   player-facing feature; (c) breaks "only the controller's keys". *Recommended: (a)*, (b) only if (a) proves
   unworkable.
3. **Which rules.** (a) Classic only; (b) Classic, Story and Modern, each on every push; (c) Classic on every push,
   Story and Modern by hand before a release. Story's and Modern's throttles change how each virtue reaches 99, and bugs
   are fixed in every mode. *Recommended: (b)* if 12a measures the three under ten minutes together; else (c).
4. **The walkthrough's text.** (a) The port's own route of facts, places and words read from the player's files at
   run time; a guide read by hand to check the order, nothing of it in the repository; the spec's line read as "in a
   walkthrough's order"; (b) a guide kept locally (git-ignored, as `reference/`) and the route citing its steps by
   number. (a) ships nothing of Ultima IV's or anyone's text and survives the guide going away; (b) ties the tests to a
   file CI does not have. *Recommended: (a).*

## 10. My calls

- The pilot presses pad keys only, in controller input, never a letter; it reads the game and never writes it but for
  the seed.
- A new pilot under `web/tests/u4/` beside `dungeonWalk.ts` (which it reuses and widens to a party of eight); Ultima V's
  `web/tools/pilot/` left alone, an upstream file.
- One fixed seed in CI, a seed sweep by hand; a failure says the seed, the leg and the last keys, and writes its last
  checkpoint to a git-ignored folder.
- The chain in Retro PC EGA; the dungeon and Codex legs also in Enhanced Remastered, as today's tests do.
- Death as 1985: Lord British raises the party and the pilot plays on; deaths counted.
- Auto combat All for fights, the pilot's own steps where it hands back; no act that loses an Eighth.
- Every word learnt by hearing; the words the end needs checked as known before the Abyss.
- GOG's copy on every run; Steam's (patched to v1.01) once in 12e.
- A bug the pilot finds is fixed in every mode with a test and a `fixing-1985.md` row; a difference of design comes to
  the owner first.
- The later-review items of the looks and sound audits are left alone.

## 11. The owner's answers (2026-11-20)

1. **Where the pilot runs: on this Mac, as Ultima V's did; CI keeps the automatic tests.** Ultima V's pilot has no
   test runner (no Playwright in either repository): `web/tools/pilot/bot.js` is evaluated in the console of the dev
   server's page and presses the controller's keys, reading `window.u5`; a session drove that page through a browser.
   Ultima IV's pilot is the same: a browser bot on `window.u4` (already set in `src/u4/main.ts`), played on this Mac.
   The headless tests, `dungeonWalk.ts` among them, stay in CI, and every bug the pilot finds becomes a headless test
   there.
2. **Both kinds of run.** A spot run with cheats, to reach a stretch quickly, and a full run from the title with none.
   Ultima IV's Cheats page has only Add word, so it takes Ultima V's two tiers and their UX whole (`game/cheats.ts`,
   `devMode.ts`). The players' tier, always offered, helps the grind: Full restore, Return to castle, Summon a ship (after 12d), Gold +500, Food
   +100, gems, keys and torches, reagents, Add word. The development tier, shown in red and offered only with `?dev`,
   the desktop's `--dev`, the dev server or the Konami code, may break a game: Raise every level, Exit dungeon, Auto
   kill, Slay every foe, Mix 10 of every spell, the quest's items, Go to..., and Ultima IV's own (a virtue raised, the
   things a stretch needs). Ultima V's Renew virtue goes to the development tier in Ultima IV, whose quest is virtue;
   Glass swords and the Underworld's have no Ultima IV kind. The full run uses neither tier; a spot run uses either.
3. **Modern first.** The full run plays Modern. Story and Classic get spot checks on where their rules differ from
   Modern (the karma throttles, the eased poison and hunger, and the rest of the spec's rules table), each from a
   cheat-run save.
4. **The guides stay private.** Five guides (GameFAQs's Simpson, Clownboss and Schultz; the Ultima Codex wiki;
   RPGGamers's) sit in the private `ultima4-gamedata` repository's `walkthroughs/`, linked as `gamedata/walkthroughs`,
   as reading aids for the route and the journal's hints; each claim is checked against the code and the files. The bot's route is the port's own facts (places, coordinates, words, items); nothing of
   the guide goes in the repository.

### The split, revised

1. **12a, the frame (M).** `web/tools/pilot/u4/` (a new folder of Ultima IV's in the shared one): the bot's keys,
   its reading of `window.u4`, menus by the dial, walking, `shot` and save and load; the Cheats page's two tiers (a
   headless test each); the run's log (moves, fights, deaths, karma by virtue, words heard); the first leg,
   the title to Britannia in Modern.
2. **12b, Britannia and the places (L).** As section 8, by the bot.
3. **12c, Virtue (L).** As section 8, Modern's karma recipe; Story's and Classic's recipes as spot checks.
4. **12d, Things and below (L).** As section 8; underground the bot plays the dungeons in the first person.
5. **12e, The end (M).** As section 8; the full run whole from the title; Steam's copy once; the Story and Classic
   spot checks.
6. **12f, the sweep and the record (S-M).** As section 8, with the pilot's README in place of `npm run pilot`.

The pilot is driven through Playwright (the session's browser tools) on this Mac.

Section 10's calls stand except: the pilot lives in `web/tools/pilot/u4/`, not `web/tests/u4/`; one seed is replaced by
playing as it comes, with a failing stretch kept as a save; the chain plays in Modern.

## 12. After 12b: the owner's rulings and ideas kept for later (2026-11-20)

- **A boast is no clue.** A place's clues never count a humility question's Yes, which costs karma: a humble player can
  hear them all (`journalPages.ts` placeCount). The Yes is still taken down when said. Lord British's prisoner ("Are
  you a pirate?") was the case the pilot found.
- **Story's and Modern's raising softened, for now.** Gold and food only ever topped up to 200, the arms and armour
  carried kept (`fixing-1985.md`, Lord British's raising). Story matches Modern, so the gentlest rules never cost more
  at a death; Classic is 1985's.
- **Later: deaths.** Look again at how often a lone Avatar dies in Modern (six in the pilot's Britannia leg: gate waits on
  small islands under fire from sea creatures, long walks while hurt, sea fights), and whether the cure is the raising,
  the fights, companions joining earlier, or the journal's advice. Then settle Story's raising on its own: it matches
  Modern's for now, and may want to be gentler still.
- **Later: the Dark Avatar.** An idea of the owner's to explore: track the choices that cost karma (a boast, a theft, a
  foe fled, an innocent struck) as a path of their own, as the journal tracks the clues; what it would show, and
  whether anything in play answers to it.

### After 12c (2026-11-20)

- **Auto combat spares the innocent.** In a fight the party began, auto combat never strikes a townsman or a creature
  not evil, in every mode, and hands the fight back when only they are left (`autocombat.ts`). The pilot lost
  Compassion's Eighth to Seahorses that came with Nixies.
- **The reagents' honesty once a visit to the town** in Story and Modern, kept in the save (`provisions.ts`,
  `virtue.ts` VirtueState.reagents); a talk at the counter after another had cost two moves a time.
- **Locked doors and fields in the hints.** Valor's rune (a locked door and energy fields), Jhelom's fighter (a locked
  door), and the places' line (some wait behind locked doors), pinned by a test that walks the places' maps
  (`journalHints.ts`). The Lycaeum's book and Empath Abbey's mystic armour lie behind locked doors too; their hints are
  12d's.
- **The join rule and experience by mode (the owner's).** Classic: 1985's (the killer's experience; the Avatar's hit
  points for a join). Modern: experience shared; a join reads the party's experience in all. Story: the Avatar has
  every fight's experience whole and the companions share it too; a join reads the Avatar's hit points
  (`fixing-1985.md`). The shared Thine Adventure and Rules notes (Ultima V's) still say "XP shared" for Modern only;
  their words for Ultima IV wait with the Settings text's.


### After 12d (2026-11-21)

- **A thing left never erases the party's craft (a bug, every mode).** With Britannia's things' slots all taken, a
  fight's chest or pirate's ship (C_8228), X-it's craft (C_4164) and the balloon by Hythloth's mouth went into a slot
  1985 rolled or fixed, over a ship, horse or balloon the party had left. The same roll now goes round to a slot holding
  none (`slots.ts`; `fixing-1985.md`, Combat).
- **A whirlpool or twister passes over the party's craft (the owner's; Story and Modern).** C_7821 swallowed whatever
  shared its square; now not a ship, horse or balloon. Creatures and chests still go, Classic is 1985's, and the party
  is still carried to Lock Lake in every mode (`wanderers.ts` swallow).
- **No Eighth lost to foes beyond reach (the owner's; Story and Modern).** Where every foe left stands on ground no
  blow, missile or spell enters (a zorn on a mountain), fleeing costs no valor or sacrifice, Story asks nothing, and the
  end says "The foe stands beyond reach!" in place of "Battle is lost!" - judged at each member's flight. A serpent in
  water is struck by missiles and spells, so is not covered (`combat.ts` beyondReach).
- **Stocks to 999, one storage, Classic's 99 a soft cap (the owner's).** The reagents, mixtures, torches, gems, keys,
  daggers and flasks of oil to 999 in Story and Modern; other arms, armour and sextants 99 in every mode; Classic adds
  no further than 99 but never lowers a count a switch of rules brought over it. Each found reagent keeps its own
  sixteen-move tier in Story and Modern, beside the save. Ztats fits three figures in both looks (`stock.ts`;
  `fixing-1985.md`, Shops, Items, Ztats).
- **How four dungeons are reached, in the journal (the owner's).** Pinned by a walk of WORLD.MAP from each mouth:
  Deceit's on a small isle, Covetous's a lone patch of shore walled in by mountains, Shame's in a hollow of the
  mountains an inlet of the sea reaches - each "bring a ship"; Hythloth's in a valley no ship reaches, entered from
  below Lord British's castle; the Abyss's isle reached by an inlet of the sea, with no grass for a balloon to land on
  (`journalHints.ts` DUNGEON_WAYS). The map corrected the first wording: of the three, only Deceit's is an isle.
- **The whirlpool kept as 1985 (the owner's).** A whirlpool on the party carries it, aboard a ship, to Lock Lake by Cove
  (C_7918, every mode). The lake is water of its own, 200 squares no sea reaches; its shore is the great land of Britain
  and Lord British's castle, so the party walks home, but the ship stays on the lake, and a ship is had otherwise only
  from a pirate beaten. Cove's hint in the journal says so: a lake no sea reaches, a whirlpool carries a ship there and
  the ship stays, or come by balloon (`journalHints.ts` placeHint, pinned by the map's walk in journalPages.test).
- **Summon a ship (the owner's; the players' Cheats tier, every mode).** Offered where the party has no ship to sail
  the sea with - none aboard, none left, but on Lock Lake - and not in a fight: a ship left on the open sea's water
  nearest the gate of Lord British's castle (just south of it, as WORLD.MAP has it; the next nearest where something
  stands there), among Britannia's things wherever the party is (`cheats.ts`). Its hull is the boarding's (50, as any
  other ship's).
- **Later: ships and the lake.** Review how ships and Lock Lake work as a whole: the whirlpool's carrying, the ships
  left on the lake, more than one ship, the pirates as the only source, the hull, and whether Summon a ship is the
  right answer or a stopgap.

### After 12e (2026-11-21)

- **The Abyss's way in, in the journal (the owner's).** Its hint now tells of the inlet's fleet (C_280A: eight pirate
  ships set about the inlet as a ship enters, pinned by journalPages.test against `exe.pirateFleet` and WORLD.MAP),
  best run past across the lagoon to the landing rather than waited out in the channel, and of the spells the levels
  below ask for: many Dispel, Heal and Undead (`journalHints.ts` wayIn).
- **Ships at sea: the hull the party's armour (the owner's; Story and Modern).** Every blow on the party aboard - a
  broadside, a sea creature's fire, the whirlpool, the twister's four - is scaled by (100 - hull) / 100 from the hull
  before it, and takes 10 of the hull, never below 1: the ship never sinks. The hull keeps its 50 on boarding another
  ship, its mending and the wheel's 99. Modern's broadsides and fire may still kill; Story's blows at sea never do. A
  party dead aboard (Modern's blows, or a fight lost at sea) hears "The ship goes down with all hands!" before the
  raising, the ship gone (`wanderers.ts` harmFor, `death.ts` SHIP_LOST; `fixing-1985.md`, Combat).
- **No parked craft shot away (the owner's; Story and Modern).** A creature's missile (C_5569) and the party's cannon
  stop at a parked ship or horse; in Modern a shot at the ship the party last left takes 10 off the hull, never below
  1. Nothing else clears a parked craft: the fleet, the daemons, the skull and the window touch slots 0-7 only
  (`wanderers.ts` shootAt, fire; `fixing-1985.md`, Combat).
- **A beaten pirate's ship blocking a landing.** 1985 already answers it: X-it at sea, step onto the other ship, Board
  (a new hull, 50), or walk over the ships to the shore. Kept.
- **The gremlin (the owner's; Story and Modern).** It steals only when its blow lands - past Protection and the
  armour - 15 rations in Modern, 5 in Story; Classic's 25 each turn beside a member as 1985 (`foes.ts` gremlinTakes;
  `fixing-1985.md`, Combat).
- **Rooms with no blow to strike: the journal tells (the owner's).** 1985's answers kept, and told: a Tips line on the
  journal's first page, from the start - Tremor reaches foes in rock, Undead puts the undead to flight, Dispel opens
  fields, Negate stills the Reaper's and the Balron's sleep, a poisoned member is not slept by a foe (a sleep field
  still takes one), leaving a room costs no virtue, the gremlin by the rules in play, the Abyss's fleet - each pinned by
  a test of the code it tells of (`journalHints.ts` tips). Each dungeon's hint names the spells it calls for, read from
  its files at run time: Dispel where an energy field bars the way to a goal, Negate for its Reapers and Balrons, Tremor
  for its ghosts and zorns, Undead for its undead - the Abyss's with Heal, Tremor among them (`dungeonSpells.ts`).

### After 12f (2026-11-21)

- **The sweep.** Every item of 6.1's three lists has a line in `docs/fixing-1985.md`, in its system's section: the
  decided ones already there; the audit-only and the unfound ones checked against the code, the PC's files and the
  Apple's remaster's `fixed` branch (its talk data and sources read from its git pack). 6.2's stale lines are rewritten
  as done, and new sections hold what had no row: Britannia (the moons and the wind by turns, Lock Lake), the journal,
  input, Cheats' two tiers, the looks and the sound (none changes a rule).
- **Bugs found and fixed, every mode, each with a test.** A horse left in a town took a townsman's slot where slots 8-31
  are full (both versions; the Apple's remaster's "dismounting horse"; `move.ts`). Calabrini's and Michelle's HEAL,
  health's four letters, never answered typed (both versions; `talk.ts`). Estro listened for REAS, not the research he
  names (the PC's slip; `data/patches.ts` TALK_FIXES). Mixing by the keyboard at a full mixture spent the reagents (both
  versions; `spellCard.ts`). And of the minors left from the legs: the ship's figures one range (`move.ts` isShip), the
  balloon's move out of Hythloth pinned, Enhanced Ztats' four figures pinned inside the box, the put-back's comments.
- **Already right on the PC's data, or the Apple's own.** Thevel, Water, Alkerion, Shamino, Charm, the Yew prisoner and
  Serpent's Hold's gate guards (v1.01's); LOOK and Katrina's excuse; the frigate up a ladder, the ankh, Ztats' key line,
  the stacks, the pictures and the sound cards, the remaster's own regressions, the C64's wind below.
- **The full run's stops: the bot's, all three** (from `f-log.json`, the saves and `bot.js`; not run again). Valor's
  rune: its only way in is Jhelom's locked door and three fields, and the run carried no key (`provision` asked none).
  Honesty and Justice: the recipe's forty counter visits were one visit to the town, which pays once (After 12c). The
  Abyss's isle: the skull's trip went before the stones and left the ship on the landing beside the fleet - shot away by
  1985's broadside, as the rule stood then (the after-12e ruling, built since, keeps it: checked headless from the
  run's save) - and the hunt for a pirate's ship found no spot on the isle's swampy shore.
- **For the owner (design, not built).** Four questions the Apple's remaster makes humility tests (Browning, Aristotle,
  Santayana, Slysam): four more boasts, and four more farms in Classic. The skull barred anywhere in the Abyss (the
  remaster's; the PC's works there). The remasters' enhancements: a neutral gender, names for the "phantoms" fought, a
  campfire that stands and spits fire, the library's lettering, the trainers (balloon steering among them).
- **Still open from before.** Deaths in Modern and Story's raising (After 12b); the Dark Avatar (After 12b); ships and
  Lock Lake as a whole (After 12d); the Settings text, the Thine Adventure and Rules notes' "XP shared" (After 12c);
  Load on the Pause menu; where the ship was left not saved (`fixing-1985.md`, Combat); 6.4's later reviews of the looks
  and the sound.
- **The record.** `docs/developer-notes.md` "The pilot" for Ultima IV, `web/tools/pilot/u4/README.md` made whole
  (serving, each leg, the full run, the saves and status files, resuming), the spec's testing line read by decision 4.
