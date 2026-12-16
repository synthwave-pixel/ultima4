# Ultima IV's controller-only player for the browser

`bot.js` plays Ultima IV in the development build with nothing but the keys a
keyboard read as a controller has, sent as `keydown` and `keyup` pairs - the
path a player's presses take. It reads the game through the development hook
(`window.u4`, set by `src/u4/main.ts`) and Ultima IV's own modules (what may
be walked on, the saved game) to plan, and never writes either. It is Ultima
V's pilot (`../bot.js`, `../README.md`) made again for Ultima IV, whose game,
places and prompts are its own; the upstream files are left as they are.

It is for playing the game through to find what a controller cannot do: a
spot run from a cheat-run save to reach a stretch quickly, or a full run from
the title with no cheats (`docs/u4-walkthrough-audit.md` section 11). Its
route is the port's own facts - places, squares, words read from the
player's files at run time - and nothing of any walkthrough.

## Running it

With the dev server running (`npm run dev`, or `npx vite --port 5191` beside
another), open the game at `/?autoscan=true` (the game files installed by the
scan the first time; a fresh origin, such as `127.0.0.1` for `localhost`,
starts with no save), and in the console - or through Playwright's evaluate,
as the sessions that play it do:

    (0, eval)(await (await fetch('/tools/pilot/u4/bot.js')).text())
    await bot.newGame({ rules: /^Modern/, reading: 'cards' })

`node web/tools/pilot/shots.mjs` beside it takes `bot.shot(name)`'s pictures
(`screenshots/<name>.png` at the repository's root, out of git).

`node web/tools/pilot/u4/serve.mjs` (port 5199) serves the bot as it is on
disk and keeps the run: evaluate it from there,

    (0, eval)(await (await fetch('http://localhost:5199/bot.js')).text())

(`PORT=5296 node web/tools/pilot/u4/serve.mjs` serves it on another port: set
`window.botServer = 'http://localhost:5296'` before evaluating the bot, so its
keeping goes there too), and an edit to `bot.js` mid-run does not reload the game (a script fetched
through the dev server joins its module graph, and an edit to it reloads the
page). `bot.keep(name)` and `bot.keepLog()` post the saved game and the
log to `screenshots/u4-pilot/<name>.json` (out of git), the run's save chain;
`bot.fetchKept(name)` reads one back. An edit under `src/` still reloads the
page: save first (`bot.save()`), then `bot.journeyOnward()`.

## A run, start to end

1. **Serve.** In `web/`, `npm run dev` (or `npx vite --port 5191` beside
   another dev server), and from anywhere `node web/tools/pilot/u4/serve.mjs`.
   Open the game at `/?autoscan=true` in a browser the session drives
   (Playwright's own; a fresh isolated context for a run that should start
   with no save), then evaluate the bot from serve.mjs (above).
2. **A leg.** Each leg starts from a save kept by the one before it:
   `await bot.restore(name)` from the title (Save and quit first if in play),
   then the leg's call -
   - 12a, the title to Britannia: `bot.newGame({ rules: /^Modern/ })`;
   - 12b, Britannia and the places: `bot.tour([1, 2, ...])` (locations 1-16),
     `bot.revisitAll()`, `bot.wordsNeeded()`;
   - 12c, virtue: `bot.runes()`, `bot.joinAll()`, `bot.raise()`,
     `bot.shrineTour()`;
   - 12d, things and below: `bot.below()`;
   - 12e, the end: `bot.end()`.

   Each takes `{ keep }`, the prefix of the saves it keeps after each step
   (`bot.below({ keep: 'b' })` keeps `b-candle`, `b-eight-stones`...).

3. **The full run.** `await bot.fullRun()` from the title: a new game in
   Modern with no cheats and every leg in turn, each step skipped once its end
   is had - so after a reload, or from a kept save (`bot.restore('f-join2')`),
   `bot.fullRun()` again goes on from where the run stands. `bot.log.run`
   has its numbers, `bot.status()` where it is.
4. **What is kept.** serve.mjs writes to `screenshots/u4-pilot/` at the
   repository's root (out of git): `save-<name>.json` for each kept save
   (`bot.keep(name)`; a leg's are `<keep>-<step>`, the full run's `f-...`),
   `<name>-log.json` for a log (`bot.keepLog(name)`; each leg keeps its own,
   `f-log.json` the full run's), and `status.json` every half minute - the
   step running (`bot.task`), the moves, keys, fights and the party - for a
   watcher outside the page (`bot.statusName` names another, for a second
   run in another tab). The log holds the newest 500 events only; the saves
   are the run's record before them.
5. **Resuming.** A reload (an edit under `src/`, a crash) loses only the
   page: `bot.save()` first where it can be, then evaluate the bot again and
   `bot.journeyOnward()`, or from the title `bot.restore(name)` for any kept
   save. A save kept in a town or a fight is the last one made outside it.

The legs' run records - what each played, how long, what it found - are in
their plans (`docs/superpowers/plans/2026-11-20-u4-pilot-*.md`,
`2026-11-21-u4-pilot-*.md`); the bugs found are rows of
`docs/fixing-1985.md`, the design questions the owner's
(`docs/u4-walkthrough-audit.md`, sections 12 on).

## The test grid, its story moments and the human pace

The owner's (2026-12-16): eight full runs, one for each of Ultima IV's looks,
from the updated game whole (run 1: Enhanced, Remastered, Modern) to the most
retro (run 8: Retro, Apple //e's green, Classic). Every value of every
setting is played in one of them, with Quick fights on in all, the effects
heard and no music. Each run's gypsy reading aims at a virtue of its own, so
all eight openings, classes and starting towns are among them. The grid is
`bot.GRID`; a run is one call, from the title or on after a reload:

    await bot.gridRun(8)

Its saves are kept as `g<n>-...`, its status as `status-g<n>`. Its story
moments go to `showcase4/full/<n>-<look>/<name>.json` at the repository's
root (ignored by git). Each is the game's own export, imported as a showcase
save is (Manage Saves, Import saved game, From a file), with the run's
settings. `bot.moment(name)` keeps one: a save just before each of these.

- A shrine's meditation: `shrine-<virtue>-<cycles>`, or `-elevation`.
- An audience with Lord British, outside his castle: `lord-british-<n>`,
  `n` the partial Avatarhoods had. Hawkwind is inside the castle too.
- A quest's find, at its square: `find-<what>`. The white stone, Cove's
  candle, the black stone, the key's parts, the skull cast: `quest-...`.
- The Abyss's mouth, each of its altars (`abyss-altar-<n>`), the Codex.

The stones come by cheat in a run with the grind cheats, so the dungeons'
altars are not among its moments.

`bot.pace` is `'fast'` (every key as soon as the game waits for it) or
`'human'`: a beat before each key, longer on a menu, and time to read what
the screen has newly put up. Set `window.botPace = 'human'` before the bot is
evaluated, to record a moment again at a player's pace. A grid run's opening,
at the human pace, is about four minutes from the title to Britannia.

## The keys

The bot needs Controller input (Settings, Gameplay; the default): there a
keyboard is read as a controller everywhere, Ultima IV's own prompts too, as
Ultima V reads it. With Classic input the letters are 1985's commands (Z at
the prompt shows the Stats, X is X-it) and the bot's presses go astray.

The arrows are the d-pad, Z is A and X is B everywhere, and Escape is Start
(the Pause menu). The name question takes a keyboard's letters as typed, so
its A is Enter. Every press is a
keydown and its keyup: a keydown alone is a key held, which the game repeats
while it waits (`src/ui/holds.ts`), and a held d-pad walks on.

## What it does

- `bot.key(name)` one press: `up`, `down`, `left`, `right`, `A`, `B`,
  `Start`, `Enter`. `bot.press(...names)` presses each when the game waits
  for it (`bot.ready(ms)`: the screen has a waiter; the title and the
  Enhanced cards poll instead, and are waited out by time).
- `bot.menu()` the menu on screen (`g.menuShown`: its title, lines and
  bar); `bot.pick(want)` moves the bar there by the d-pad (across first in a
  two-column list) and presses A - `want` a label, a regular expression or a
  number; `bot.closeMenus()` backs out of every menu with B.
- `bot.newGame({ lady, rules, reading, cards })` from the title to the first
  prompt in Britannia: a suggested name, Lady or Sir, the mirror's Done
  (Remastered), Thine Adventure's `rules` line, the story read through, The
  Reading (`'cards'` consults the gypsy; a virtue's name chooses it), each
  card by `cards` (`'left'` or `'right'`; in Retro the dilemma is printed and
  A takes the left card), the farewell, Journey Onward.
- `bot.journeyOnward()` the saved game taken up from the title (the latest
  character's, where there are more). `bot.save()` is Pause, Save game (grey
  in a town or a fight: false); `bot.quit()` is Pause, Save and quit, Yes -
  the page reloads, so evaluate the bot again and journey onward.
  `bot.keep(name)` returns the saved game as the save system holds it and
  keeps a copy in the page's storage (`pilot.u4.kept.<name>`): a failing
  stretch kept, to be put back by the title's Manage Saves.
- `bot.cmd(label)` a line of A's Commands menu at the prompt;
  `bot.pause(label)` a line of the Pause menu (resumed after);
  `bot.autoCombat(mode)` its Auto combat line pressed till it says so.
- `bot.cheat(label, ...then)` a cheat as a player reaches it: Pause, Cheats,
  its line, then each further menu's line (`bot.cheat('Go to...',
'Britain')`, `bot.cheat('Raise a virtue...', 'Valor')`); its answer read
  off the screen and returned, the page and the Pause menu left. The
  development tier's lines are there only in development (the dev server
  always). A full run takes none.
- `bot.path(x, y)` the way to a square in Britannia (wrapping) or in a
  castle, town or village (a step past the edge leaving it), by the game's
  rule for the craft (a ship's water, else what may be walked on), creatures
  and townsfolk as walls; `bot.walk(x, y, { budget })` walks it a step at a
  time, planning again each step, with Auto combat on All; a fight met is
  `bot.fight()`: Auto combat plays the turns, and where it hands one back,
  the member's first Attack, else the turn passed (`bot.passTurn`: the
  menu's Pass where there is one, else B, as a fight's menu has no Pass since
  2026-12-01). Below ground `bot.path` and
  `bot.walk` do nothing: `bot.dungeon` (plan 12d) walks there.
- `bot.shot(name)` a PNG of the canvas, posted to `../shots.mjs`.

## Britannia and the places (plan 12b)

- **The way.** `bot.path(x, y, { near })` is cheapest by the ground's
  slowing (swamp, scrub, forest, hills; the fields gone round), steps
  through a door east or west (Open first; a locked one only with a key,
  Jimmy), never north or south through one, and keeps off the moongate's
  square; a ship's square is a step for a party on foot (to board). `near`:
  beside the square is enough. `bot.walk` follows it, planning again where
  the party is not where it was to be (a moongate opened on the way too),
  takes the chests the creatures leave (`bot.loot`, Get chest - never a
  town's), and rests where hurt (`bot.rest`: Hole up once in a hundred moves,
  off the horse and on again). `bot.leave()` goes out by the nearest edge
  (Lord British's second floor by its ladder first). `bot.pass(n)` and
  `bot.waitUntil(pred, max)` pass turns.
- **Regions and gates.** `bot.region(x, y)` is the land a square is joined
  to on foot; `bot.gates()` the moongates with theirs. The moons are read
  from the play screen (`window.u4.play.moons`) and stepped ahead
  (`bot.moonsAhead(n)`, a step a turn as moons.ts); each gate opens onto the
  same three gates every time round (`bot.gateLinks()`), so
  `bot.gateRoute(from, to)` finds the rides from one region to another.
  `bot.gate(to)` walks beside the gate whose moons come first, waits, and
  steps in when it is open onto gate `to`.
- **Craft.** `bot.mount(gallop)` (Mount horse, Yell); `bot.ships()`,
  `bot.toShip()` (the nearest the party can walk beside, boarded on foot),
  `bot.landAt(x, y)` (the voyage to the water beside the goal's land that
  makes the voyage and the walk shortest, X-it, walk), and
  `bot.huntShip({ max })`: at the shore of the party's land whose window is
  most deep water and least land, turns passed and what comes fought (a
  pirate beside attacked) till a pirate's ship is left; boarded. Given up if
  the party is raised.
- **`bot.travel(x, y)`** puts these together from anywhere above ground:
  out of a place, on foot where the land joins, else the gates' rides, else
  a ship (hunted where none can be walked to).
- **Places.** `bot.doPlace({ shops, records, stay })` enters, plays every
  floor (`bot.toFloor`: Lord British's two by their ladders, never
  Hythloth's on the second row), talks to everyone (`bot.talkFloor`, the
  nearest first, a conversation's record once a visit, one who turned away
  tried again), does `shops` (on the castle's first floor) and leaves.
  `bot.talkTo(slot)` walks beside them and drives the talk
  (`bot.drive(policy)`, every page turned with A): every line of Your
  Interest not dimmed but Join; a beggar given a gold piece once a visit
  (two or more held); a question's Yes and then, asked again, its No - but a
  humility question's No always; Lord British's topics, Help and Health
  (No where hurt). A townsman whose own keyword the menu cannot offer yet is
  noted (`bot.log.revisit`); `bot.revisits()` lists those a word since heard
  now fits, and `bot.revisitAll()` plays them.
- **Shops.** `bot.shop(kind, want)` waits across the counter (shops.ts's
  rows) for the merchant: `food` `{ packs }`, `reagents` `{ each: [[index,
n]] }` paid the price asked, `weapons`/`armour` `{ buy: /pattern/, n,
ready }`, `horses`, `guild` `{ goods: [/pattern/] }`, `healer` (the
  poisoned cured, the hurt healed, the dead raised, as the purse allows; the
  blood given), `inn` `{ stay }`, `hawkwind` (every virtue asked, each band
  logged). `bot.healUp()`, `bot.lordBritish()`.
- **The leg.** `bot.tour(places, { shops, keep })` travels to each place
  (locations 1-16), plays it, heals, saves and keeps the save and the log;
  `bot.wordsNeeded()` checks the words the end needs against the game's own
  lists (the eight mantras as the shrine offers them, the Word's syllables as
  the Codex's lists have them). `bot.setRules(rules)` (Pause, Gameplay,
  Rules) and `bot.journeyOnward(name)` serve the spot checks.

## Virtue (plan 12c)

- **Restore.** `bot.restore(name)` from the title puts a save kept by
  `bot.keep(name)` back (the save system's own `put`, as Manage Saves
  imports a pasted save) and journeys onward.
- **Runes.** `bot.runeRows()` reads where Search's table puts each rune;
  `bot.findRune(loc)` goes in, walks to its square (Lord British's first
  floor) and searches; `bot.runes()` takes every one not held, the nearest
  first (another land weighed as a ride), the town's companion joined on
  the way where the level gate allows. A field in the way (Jhelom's tower)
  is dispelled: `bot.readySpell(name, n)` buys what the recipe lacks at the
  nearest reagent shop and mixes (`bot.mix`), `bot.dispelTo(x, y)` walks to
  each field and casts (`bot.cast(name, { dir })`); a locked door needs
  keys (the guild's).
- **Shrines.** `bot.shrine(v)` travels to the shrine, enters and
  `bot.meditate(v, cycles)` answers the virtue, the cycles and the shrine's
  own mantra each cycle (Humility's own word, never the one heard turned
  about): 'elevated', 'meditated', 'weary' or 'out'. Spirituality's is
  `bot.fullMoons()` (gate 4's moons both full, waited for), Humility's
  `bot.humility()` (to the isle north of the daemons' rows, the horn
  sounded with `bot.use(/horn/i)`, down to the shrine). `bot.fetchHorn()`
  searches the horn's islet.
- **Companions.** `bot.companions()` the ones not in the party and whether
  each may join now (their virtue 40 or an Eighth, `bot.roomForOne()`: the
  Avatar's hit points against the party's size); `bot.join(loc)` talks to
  the town's record 1 (slot 31) and says Join; `bot.joinAll()` takes each
  the gate lets in, nearest first.
- **Karma.** `bot.reagentVisits({ until })` one of the cheapest reagent a
  talk across the counter, paid in full (Story's and Modern's honesty is
  once a visit); `bot.almsAll()` a gold piece to every beggar on the
  floor; `bot.bloodAt()` the healer's blood alone; `bot.round()` one round
  of the hub - Lord British's healing, the castle healer's blood,
  Hawkwind's farewell, Britain's beggars, Compassion's shrine for
  spirituality - and `bot.raise({ want })` the nearest reagent shop's
  visits, then rounds a hundred moves apart till the virtues of `want` are 99. `bot.virtueMoves(since)` reads each virtue's climb from the log.
- **Keeping the party.** `bot.mend()` takes the badly hurt to Lord British
  (free) and the poisoned and dead to the nearest healer the party can
  reach (a gate's moons are waited for beside it: they stand still in a
  town); a step that never goes
  (Blocked!) is a wall for the rest of that walk; a castle's middle is
  left and entered from the south alone.

## Things and below (plan 12d)

- **Means.** `bot.provision({ food, torches, keys, cures })` buys food by
  the pack at the nearest grocer's that the party can reach (the next where
  the merchant is not met), torches and keys at a guild, and mixes Cure
  ahead; `bot.mend()` buys food first where it runs short and cures the
  poisoned by Cure before a healer's gold. `bot.readyAll(kind, index)`
  readies a weapon or armour for every member by the menus.
  `bot.roomForOne()` reads Modern's join gate too: the level the party's
  experience in all gives.
- **The ship kept.** At sea the way keeps two squares off whirlpools and
  twisters and a square off sea creatures; `bot.sailTo(x, y)` (to a square
  of water: the ship's own, ridden to by the gates where it lies by another
  land, else hunted), `bot.heaveTo()` (the hull mended where it is low and
  no creature is near), `bot.mountWheel()`. A ship by a land the gates reach
  is gone back to rather than hunted again; aboard, a healer by any shore is
  in reach. Where a fight's foe is out of reach (a serpent off the rail) the
  stock's ranged weapons are readied, and the mystic swords again after.
- **The hunt.** `bot.pirateScore(x, y)` is a Monte Carlo of 1985's chase
  (straight at the party: land between leaves a pirate turning where it
  is); `bot.huntSpots()` ranks the party's land's shores by it, and
  `bot.huntShip()` stands at the best, goes on to another forty squares off
  where the four slots stand full of creatures that never come, and takes
  the chests the fights leave (when all 24 things' slots are full, a new
  one takes a random one's - the balloon or a ship).
- **Search's things.** `bot.thingRows()` reads Search's table with what is
  had; `bot.newMoons()` passes turns in Britannia till both moons are new;
  `bot.searchAt(what)` goes to the thing's square - by ship on the water,
  into its place (a locked door jimmied) - waits for the moons where they
  matter and searches (the telescope's knob turned to A). `bot.castSkull()`
  uses the skull on the Abyss's mouth's square alone, where it is cast in;
  held aloft anywhere else it would cost every virtue five.
- **The balloon.** `bot.balloon()` crosses Hythloth from the castle's ladder
  to its own mouth, in a valley no ship reaches, where the balloon waits;
  `bot.fly(x, y, { arrive, land })` flies by the wind - aloft while it
  brings the balloon nearer on an axis still to go, landed on grass when
  not (camping where hurt, taking the chests about); `bot.whiteStone()`,
  `bot.cove()` (Cove's candle, and back to grass of the castle's land),
  `bot.blackStone()` (gate 0's square at the new moons).
- **Below.** `bot.dungeon(goals)` plays a dungeon in the first person, goal
  after goal - `{ stone: i }`, `{ key: altar }`, `{ out: true, loc }`, a
  cell - planned afresh each press as `web/tests/u4/dungeonWalk.ts` plans
  (imported through the dev server: the level as it stands, a room's sides
  for the party's size from the files); the d-pad to turn and advance (by
  the compass with the whole map up), A's menu to Klimb, Descend, Search,
  Get chest, Ignite a torch, Cast Dispel at an energy field (only with a
  mixture and a caster). A room is `bot.roomFight()`: auto combat while
  foes stand and the party has a third of its hit points, then each
  member's turn stepped to the plan's side (foes in the way struck, energy
  fields dispelled, triggers stepped on), the key's stones Used from the
  middle square (`bot.useKeyStones(part)`). `bot.stoneAt(loc)`,
  `bot.keyParts()` (Hythloth from the castle, its eighth level's altar
  rooms).
- **Keys and rooms.** Cove's candle and the key's parts go by Hythloth's
  ladder in Lord British's castle, behind a locked door: keys are bought first
  at each guild in turn (a bump never jimmies; Jimmy from the menu spends one).
  A room walked back into three times with its foes standing (Hythloth's
  level 6) is ended by Slay every foe with the grind cheats, and so is a room
  still unchanged long after the party set out to leave it (noted `room:
stalled leaving, slain` with the room's squares, foes and field).
- **The leg.** `bot.below({ keep })` plays the steps in turn, each skipped
  once had, a save kept after each, the seconds, moves, deaths and tries in
  `bot.log.leg`. A step the party died in is tried again, three tries in all.
  `bot.status()` says where the run stands. The full run's `end` fetches
  Cove's candle first where `below` came out without it.

## The end (plan 12e)

- **The mouth.** `bot.openAbyss()` goes to the Abyss's mouth on foot and
  Uses the bell, the book and the candle there in that order (each only where
  it is still to be used: the bits outlive a death). `bot.endMeans()` mends
  (Lord British for anyone under four fifths), buys food, torches, and mixes
  Cure, Dispel (30), Heal (120) and Undead (30) - from the mouth's isle by the
  ship, or a pirate's taken from its shore where a broadside has cleared the
  one left there.
- **The inlet's fleet.** The isle is reached by sea through a channel a
  square wide, and a step east onto its square brings 1985's pirate fleet
  into the lagoon beyond. `bot.runFleet()` waits west of it for a wind that
  does not hold the ship back, mounts the wheel, and runs across the lagoon
  to the one landing square, each press planned round what stands on the
  water (pirates, the ships beaten ones left); where a ship lies on the
  landing, the party X-its beside it and crosses the ships on foot.
- **The Abyss.** `bot.abyss()` enters and plays `bot.dungeon` with a goal
  `{ abyss: z }` a level: met once an altar of level z is answered (a cell the
  file has as an altar is a ladder down as the level stands) and the party is
  below it - never by a level reached by another ladder first. On the altar,
  `bot.answerAltar(z)`: Use stones, the level's virtue and stone from their
  menus (the virtues' names and the stones' colours, read now). Between
  fights it Cures the poisoned and Heals anyone under 0.7 (`bot.healAll`),
  Heals to 0.85 before a step into a room (turns passed for the casters'
  magic), and camps (Hole up) where it is under half; a save is kept on each
  new level (`dungeon(goals, { levels })`).
- **The Abyss's rooms.** Played turn by turn, not by auto combat (which
  casts nothing): Heal on anyone on the field under half, Undead where two
  of the undead stand, else the first Attack, else a step beside the nearest
  foe a blow can strike (round the members; never the innocent, never one in
  rock). Where no foe can be come at, the party walks out by the plan's
  side, the one member who can Dispel going first and the rest standing off
  its path; a room where nothing changes for six rounds is left by any side.
  A trigger that only lays fields is never stepped on. The plan's rooms are
  `roomExits(..., size, canDispel)`: an energy field is a way only while a
  Dispel can be cast.
- **The chamber.** `bot.codex()` answers every menu by its title: the Word's
  lists by the passage's syllables in order, each of the eleven by its place
  in the list of answers, the last spelt from the infinity word's letters and
  Done; pages turned with A, never at a menu. The ending's pages are counted
  (ten, then the congratulations: the screen's rows mix the log with the
  panel, so its text is not read); the log and a picture are kept before the
  last press, which reloads the page to the title.
- **The leg.** `bot.end({ keep })`: the means, the mouth, the Abyss and the
  chamber, again after a raising (three descents at most); a save after each
  step, `bot.log.leg` and `bot.log.end` (the chamber's seconds and keys).
- **The run whole.** `bot.fullRun({ keep })` chains the legs from the title:
  a new game (Modern, The Reading's Choose of Honor), 12b's places, words and
  Lord British, 12c's runes, companions, virtues and shrines, 12d's
  `bot.below`, 12e's `bot.end` - each step skipped once its end is had, so it
  resumes after a reload; a save after each, `bot.log.run` its numbers. The
  places only a ship reaches are toured again after `bot.below` where 12b's
  tour gave up on them (`shipPlaces`). The run stops where the rules change
  under it (a save taken up under other settings: `bot.log.runRules`).
- **Classic.** `bot.fullRun({ rules: /^Classic/ })`: Classic has no Choose at
  The Reading, so `newGame`'s `cards` may be a virtue's name - its card taken
  wherever the gypsy lays it (the run's Honor). Valor is a coin a victory and
  experience the killer's alone, so a `grind` step after the runes -
  `bot.grind({ until })` - waits by Lord British's castle for the creatures,
  walks to and attacks an evil one that never comes, moves between two spots
  so Britannia's slots clear, and sees Lord British for each level, till valor
  is 99 and the Avatar has 800 hit points (`bot.grindTarget`: the eighth
  companion's join). `bot.round` gives blood at every goodbye, alms and a
  humble answer once each sixteen-move tier, and Hawkwind where no shrine is
  played (his farewell spends the shrine's hundred). The first full Classic run
  took 10,939 moves and 179 fights to grind (an hour), the raise 3,849 more.
- **Story.** `bot.fullRun({ rules: /^Story/ })`: the join gate is 1985's (the
  Avatar's own hit points; Modern alone takes the party's level), so the
  `grind` step runs in Story too, to the same `bot.grindTarget` - Story's kills
  give the Avatar their whole experience and valor one a victory. Story asks
  "Lose an Eighth?" before an act that would cost one: `bot.eighthAsked`
  answers No wherever menus are met and notes `lose an eighth asked`.
- **Watching.** The bot posts `bot.status()` with `bot.task` to serve.mjs every
  half minute (`screenshots/u4-pilot/status.json`), for a watcher outside the
  page.

- **Story's and Modern's karma.** Their karma is the record's word, action
  and deed pools (`docs/superpowers/specs/2026-11-29-u4-modern-karma-design.md`):
  most sources pay once, so the rounds above raise nothing there. Talk answers
  each question truly first (`karma/answers.ts` verdict: a pledge's Yes, a
  boast's and an intent asker's No, a secret's truth as the Eighths stand), the
  other only when asked again. `bot.reading(v)` is the game's own reading of a
  virtue (`karma/model.ts`), `bot.hints(v)` the journal's hint button
  (`karma/hints.ts`), `bot.karmaOpen(v)` the sources still open in a pool not
  full, `bot.karmaState()` all eight. `bot.karmaQuest({ keep })` plays them:
  each pass a virtue at 99 is elevated at its shrine (a save
  `<keep>-eighth-<v>`), else `bot.karmaTasks()`'s best for the moves - a
  townsman talked to (questions, leads, beggars, prisoners; `bot.talkAt`), a
  vendor paid in full, an honest trade (`bot.tradeAt`), Hawkwind, the blood,
  the last gold to a beggar, a shrine meditated for its first cycle and a
  vision not yet seen (one cycle, then two) or to atone a debt, a town, a
  companion, a dungeon's mouth (`bot.dungeonPeek`), the book, the moongates,
  first mixes and casts (`bot.firstSpells`), a gem (`bot.peer`), a camp
  (`bot.camp`), and fights for the action virtues. A task that twice does
  nothing new is let be. `bot.fullRun` plays it as the raise and the shrines
  in Story and Modern, and again after `bot.below` (`karma2`); Story's grind
  takes the levels alone (no valor by the cheat). Modern charges the players'
  tier of cheats to Honesty (and an Eighth with it), so there the bot takes
  none (Food, Gold, Full restore: `bot.playerCheats()`), buying and fighting
  instead. Elsewhere the party is patched up by Full restore where a living
  member is poisoned or under a quarter of their most, between steps on foot
  and before camping on a balloon flight (a camp in the wilds is ambushed
  asleep): `bot.patched()`, counted in `bot.log.patched` and each step's
  `patched` in `bot.log.run`, for the run's report.

## The run's log

`bot.log` is kept in the page's storage (`pilot.u4.log`), so it outlives a
reload: the keys pressed, the moves (`PARTY.SAV`'s), the fights met (with
the foe's name), the deaths (Lord British's raising), the karma by virtue,
every word heard (the party's vocabulary as it grows), and the events in
order (places entered, cheats taken, saves). It is updated after every
press; fights and Lord British's raisings are watched on a timer too (auto
combat may begin and end a fight between presses). Plan 12b adds the places
played (`places`: visits, talked, seconds, missed), the questions answered
(`asked`), the townsfolk to see again (`revisit`), Hawkwind's readings
(`seer`: moves, virtue, karma, band), chests opened, rests, gate rides,
voyages and hunts. Plan 12c adds every change of a virtue (`karmaLog`:
moves, virtue, from, to), the meditations (`shrines`), the joins
(`joined`), and a death's note of what stood before it (the square, the
hit points and statuses, the foe). The newest 500 events are kept. `bot.report()` prints it;
`bot.newLog()` begins a fresh one.

Evaluating `bot.js` again stops any loop of the copy before it (each copy
has its generation, `bot.gen`).

## Later: a fight log for play balance

Not built yet (the owner's, 2026-12-16: noted for a later run). A setting
that writes one line per fight to `g<n>-fights` beside the run's log: where
(Britannia, the sea, a dungeon's corridor or room, its depth), the rules,
the foes (each kind, how many), quick or on the combat screen (and where
quick was turned down, why: quickFights.ts lastQuickWhy), each member's
level and hit points before and after, the damage taken and the fallen,
the end (won, fled, handed back), the rounds, the experience and gold had,
and the seconds. A report after: wins, damage by foe and party level,
deaths per hundred fights, the foes that most often keep a fight off the
quick path.

Read its numbers as a plain player's: the bot fights by auto combat on All
(weapons only, no spells, no tactics), and most grid runs take the player
cheats between fights (Full restore, Gold, Food), which hide the wear of
one fight on the next. Modern's runs (1, 3 and 6) take none: those are the
ones to judge the difficulty by.
