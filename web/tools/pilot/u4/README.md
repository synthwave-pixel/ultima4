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

## The keys

The bot needs Controller input (Settings, Gameplay; the default): there a
keyboard is read as a controller everywhere, Ultima IV's own prompts too, as
Ultima V reads it. With Classic input the letters are 1985's commands (Z at
the prompt is Ztats, X is X-it) and the bot's presses go astray.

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
  the member's first Attack, else Pass. Below ground it does nothing yet
  (plan 12d plays the dungeons in the first person).
- `bot.shot(name)` a PNG of the canvas, posted to `../shots.mjs`.

## The run's log

`bot.log` is kept in the page's storage (`pilot.u4.log`), so it outlives a
reload: the keys pressed, the moves (`PARTY.SAV`'s), the fights met (with
the foe's name), the deaths (Lord British's raising), the karma by virtue,
every word heard (the party's vocabulary as it grows), and the events in
order (places entered, cheats taken, saves). It is updated after every
press. `bot.report()` prints it; `bot.newLog()` begins a fresh one.

Evaluating `bot.js` again stops any loop of the copy before it (each copy
has its generation, `bot.gen`).
