# Ultima IV: Quest of the Avatar

![Lord British's castle by the sea, the Avatar at its gate, in the Remastered look](docs/banner.png)

_A new engine for the 1985 MS-DOS game, in TypeScript, for the browser,
the desktop, the Steam Deck and Android. Like OpenMW for Morrowind, it
ships none of the PC game: it plays your own copy._

**Play it:** <https://synthwave-pixel.github.io/ultima4/>

![The Remastered look: Britannia by Lord British's castle, a town by its river, a castle's hall and its guards, a fight in the open, a dungeon by torchlight and a dungeon's room](promo/features.jpg)

- [Installation](#installation) The web, iPhone and iPad, Windows,
  macOS, the Steam Deck, Linux and Android.
- [New to Ultima IV?](#new-to-ultima-iv) Get it running and find your feet.
- [Played it in 1985?](#played-it-in-1985) What is the same and what
  is new.
- [Design notes](#design-notes) The thinking behind the changes.
- [What is new, in full](docs/u4-features.md) The looks, the rules, the
  journal and the rest, for players who want the whole list.
- [Steam](docs/u4-steam.md) Steam's copy of the game, and adding the game
  to Steam.
- [Advanced](docs/advanced.md) Command-line options and how updates
  work, for players who want more control.
- [Credits](#credits) Whose work the port is built on.
- [Changes](#changes) What each release brought.

## Installation

Every version needs your own copy of the 1985 game, the MS-DOS one, from
GOG's [Ultima 4+5+6](https://www.gog.com/en/game/ultima_456) or
[Ultima IV on Steam](https://store.steampowered.com/app/3067510/). The
first time, it asks for the game's folder, its files or a `.zip`, and the
files stay on your device. On the desktop, Scan for game files... finds
them for you, and Steam's copy is found by itself.

### Web

[**Play now**](https://synthwave-pixel.github.io/ultima4/) in any modern browser. Nothing to install, and it
works offline after the first visit.

### iPhone and iPad

1. Open [the game](https://synthwave-pixel.github.io/ultima4/) in Safari.
2. Tap Share, then Add to Home Screen.
3. Play from the new icon. It keeps your save; a Safari tab loses it after
   seven days without a visit.

### Windows

1. Download the installer (`...-win-x64-setup.exe`) from
   [Releases](https://github.com/synthwave-pixel/ultima4/releases/latest).
2. Run it. SmartScreen asks once: choose More info, then Run anyway.
3. It updates itself. To update by hand instead, use the portable `.exe`.

### macOS

Apple Silicon, macOS 13 or later. On an Intel Mac, play on the web.

1. Download the `.dmg` from [Releases](https://github.com/synthwave-pixel/ultima4/releases/latest).
2. Drag Ultima IV to Applications.
3. Launch it. If run from Applications, updates install automatically. If
   run from another folder you will get update notifications but you will
   have to install updates manually.
4. If macOS asks to let Ultima IV use the microphone (it can when the sound
   plays through a headset or USB microphone), choose Don't Allow. The game
   never uses it, and the sound plays on.

### SteamOS (Steam Deck)

**If you own Ultima IV on Steam**, use the AppImage, which finds Steam's
copy of the game by itself:

1. Switch to Desktop Mode: Steam button → Power → Switch to Desktop.
2. Download [`ultima4-sp-x86_64.AppImage`](https://github.com/synthwave-pixel/ultima4/releases/latest/download/ultima4-sp-x86_64.AppImage) and move it to your
   home folder or `~/Applications`, where it's easy to find and won't be
   deleted by accident.
3. Right-click it → Properties → Permissions → Is executable.
4. Run it once: it takes the game's files from Steam's folder.
5. In Steam: Add a Game → Add a Non-Steam Game → Browse, and choose the
   AppImage.
6. Return to Game Mode. If the controls don't respond, pick a Gamepad
   template in the shortcut's controller settings. It updates itself.

Steam's own Play button can start the engine too, with your saves in Steam
Cloud: a beta, not yet tested for Ultima IV. See [Steam](docs/u4-steam.md).

**If your copy is from GOG or elsewhere**, use the Flatpak:

1. Switch to Desktop Mode.
2. If the Deck has no password yet, open Konsole and run `passwd`.
3. Open [install Ultima IV](https://synthwave-pixel.github.io/ultima4/flatpak/ultima4.flatpakref), open the downloaded file, and choose
   Install in Discover.
4. Start Ultima IV once and choose Update when Flatpak asks. That lets it
   update itself in Game Mode.
5. In Steam: Add a Game → Add a Non-Steam Game → Ultima IV.
6. Return to Game Mode. If the controls don't respond, pick a Gamepad
   template in the shortcut's controller settings.

### Linux

1. Download [`ultima4-sp-x86_64.AppImage`](https://github.com/synthwave-pixel/ultima4/releases/latest/download/ultima4-sp-x86_64.AppImage) and keep it in your
   home folder or `~/Applications`.
2. Make it executable (`chmod +x ultima4-sp-x86_64.AppImage`) and run it.
   It updates itself.
3. On Ubuntu 22.04 or newer (Mint, Pop!\_OS...), if it won't start:
   `sudo apt install libfuse2t64` (`libfuse2` before 24.04).

Prefer Flatpak? One line installs it, and it updates with your other
Flatpaks:

    flatpak install --user https://synthwave-pixel.github.io/ultima4/flatpak/ultima4.flatpakref

To remove it and its saved data:
`flatpak uninstall --user --delete-data com.synthwavepixel.ultima4`.

### Android

1. Download the `.apk` from [Releases](https://github.com/synthwave-pixel/ultima4/releases/latest) and open it on the device.
2. Allow installs from that source when Android asks.

Or let [Obtainium](https://github.com/ImranR98/Obtainium) install it and
keep it updated:
[add Ultima IV to Obtainium](https://apps.obtainium.imranr.dev/redirect?r=obtainium://app/%7B%22id%22%3A%22com.synthwavepixel.ultima4%22%2C%22url%22%3A%22https%3A%2F%2Fgithub.com%2Fsynthwave-pixel%2Fultima4%22%2C%22author%22%3A%22synthwave-pixel%22%2C%22name%22%3A%22Ultima%20IV%22%7D).

### Your saved game

The game keeps your saves in the browser's storage (the desktop and Android
apps each keep their own), and resumes on the next visit. Export saved
game and Import saved game (Manage Saves, on the title menu or the Pause
menu) carry a game between browsers, devices and the apps, as text on
the clipboard or in a file.

**Back up your saved game.** Browsers can clear a site's storage on their
own: Safari and every other iOS browser delete it after seven days without
a visit, and any browser may drop it when site data is cleared or at the
end of a private window. Export the game now and then. On iOS, add the
game to the Home Screen, which keeps its storage; in a browser tab the
game warns of this once a day.

### More

- [Steam](docs/u4-steam.md): Steam's copy of the game, playing from
  Steam (a beta), and adding the game to Steam.
- [Advanced](docs/advanced.md): command-line options, how each build
  updates, and hosting the web game yourself.
- Every release is on the
  [Releases page](https://github.com/synthwave-pixel/ultima4/releases).

## New to Ultima IV?

Ultima IV is a role-playing game from 1985, and an unusual one: there is
no villain to defeat. You are a stranger brought to Britannia, and the
quest is to become its Avatar - someone who lives by the eight virtues -
and to reach the wisdom kept at the bottom of the Abyss. How you treat the
people you meet matters as much as the monsters you fight. It is a big,
open game: towns and castles to talk your way through, a world to cross by
foot, horse, ship and balloon, eight dungeons, magic mixed from reagents,
and a story told mostly through what people say to you.

**What you need** is a copy of the MS-DOS game - GOG sells it in
[Ultima 4+5+6](https://www.gog.com/en/game/ultima_456), with Ultima V and
VI, and Steam sells [Ultima IV](https://store.steampowered.com/app/3067510/)
on its own. This engine reads everything (every word, map and
conversation) from those files, so none of the game is in it. Steam's copy
is the game's first release; the engine brings it to the later one GOG
sells as it reads it, without changing your files.

**To play**, open <https://synthwave-pixel.github.io/ultima4/> in a
browser. The first time, it asks for the game's folder, its files or a
`.zip` (the desktop app can find them itself: Scan for game files...);
they are checked and kept in your browser, and never leave your device.

**Controls.** A controller, the touch pad or the keyboard all work, and
the d-pad, A and B are enough to play with: A opens a menu of what you can
do where you stand, B backs out, and every question is a list to choose
from. A keyboard works as a controller, its keys laid out as an emulator
lays them (Z is A, X is B):

| Controller        | Keyboard                    | What it does                                                   |
| ----------------- | --------------------------- | -------------------------------------------------------------- |
| D-pad, left stick | Arrows, W A S D             | Walk; move through a menu                                      |
| A                 | Enter, Z                    | Open the menu of what you can do here; choose                  |
| B                 | Space, X (Escape in a menu) | Back out; at the prompt, pass a turn                           |
| X                 | Q, C, /                     | Attack: in a fight, the foe marked for it (Fire aboard a ship) |
| LB, RB            | [ and ]                     | In a fight, the next foe; at an aim, the next target           |
| Y                 | E, V, Y, . (full stop)      | Cast; in the Journal, a hint                                   |
| Start, Select     | Escape at the prompt        | Pause menu                                                     |

A name is typed. Classic input (System, with a keyboard) makes every
command a letter again, as in 1985.

**Starting out.** Start a new game from the title. You give your name and how
you are addressed, then Thine Adventure asks how you want to play. Modern,
the recommended one, and Story, the gentler, are the updated game in the
Remastered look; in them you choose how your Avatar looks, before a mirror.
Classic is 1985's game in its own lettering and log, and asks which of the
original machines' looks you want, the C64's first. Each sets the game's
settings to suit it, and any of them can be changed later from the Pause
menu. Then a gypsy's questions about virtue shape your character. The game begins in the open, beside the town of the virtue
she reads in you.

**When you are stuck**, look in the command menu (A, or Enter):

- **Journal**: the places you have been, the shrines and dungeons found,
  who you have met, and the clues townsfolk have given, with who said each
  and where. Y on a line gives a hint: where to go and whom to ask, never
  the answer itself. Its last line, Tips, is for a new player.
- **Virtues** (the Journal's Virtues page): how far you have come in each
  of the eight, in words, never a number.

or open the Pause menu (Escape, Start, or the pause button on the touch
pad), where **Cheats** help with the grind if you would rather skip it.

The game saves itself when you enter or leave a town, castle or dungeon;
you can also save from the Pause menu, in Britannia or below ground (not
in a town or a fight). It keeps your last eight saves made by hand and
its own last four autosaves apart, so neither pushes the other out, and
you can go back to any of them: when all is lost, at any time in play
(even in a fight) from Load a save under the Pause menu's Manage Saves,
or from the title's Manage Saves, Load save.

**More than one character.** A new game adds a character beside any you
have; it never replaces one. With two or more, going on with a game asks
whose journey it is, the one played last first, and that list can also
delete a character; so can Delete Character under Manage Saves on the
title menu. Up to eight characters are kept. Each has their own saves
and their own settings, so people sharing a device each play their own
game their own way: the rules, the look, the soundtrack and the rest of
Gameplay and Appearance are the character's, kept the moment you change
them. The volume, input and the rest of System are this device's, for
every character, and the title's Settings holds those alone. The title
opens in the look of the character played last.

## Played it in 1985?

Everything of the 1985 game is here, and the rules follow the decompiled
source of the DOS game, [u4-decompiled](https://github.com/ergonomy-joe/u4-decompiled),
checked line by line against the Apple II original. Everything new is
optional. [What is new, in full](docs/u4-features.md) has the whole list;
the highlights:

- **Two interfaces and eight looks.** The _Enhanced_ interface (the
  default) redraws the screen at four times the EGA's size, with the
  port's conveniences; _Retro_ is the 1985 screen, in its frame and
  lettering. _Remastered_ (Enhanced only) draws Britannia in the port's own
  tiles; _PC EGA_ and _PC CGA_ are 1985's, from your files; _Upgrade VGA_
  is the Ultima IV Upgrade's, where your copy has it (GOG's); _Apple
  Color_, _Apple //e_, _Apple //c_ and _C64_ are Ultima IV as the other
  computers drew it. Each starts with a screen shader to suit it, and you
  can choose another, or none.
- **Music.** The Ultima IV Upgrade's music plays where the Upgrade played
  it (the DOS game had none), in a soundtrack of your choice - Classical,
  Electronic or Ambient, or Upgrade (2001), its MIDI. The sound effects
  match the music (the 1985 PC speaker with Upgrade (2001)), or are a set
  of your choice whatever the music.
- **No more guessing at commands.** Menus offer what makes sense where you
  stand. Talk is by the words you have heard, chosen from a list; Classic
  input still lets you type.
- **A journal** that fills in as you play, kept with the save, with hints
  that say where and who, never the answer.
- **One setting for the rules**: Story, Modern or Classic. Classic is 1985's
  game as the Apple II plays it, its bugs fixed. Modern (the default)
  shares experience with the whole party, pays it for the quest's
  milestones too, lets poison and hunger wound rather than kill, keeps
  your last dagger, and eases harm at sea; Story eases it all further. [The rules side by side](docs/u4-features.md#the-rules);
  [Modern and Story: what they change, and why](docs/u4-modern.md);
  [Classic: Ultima IV as it was made](docs/u4-classic.md).
  Modern and Story follow a point Computer Gaming World made in its
  review in the game's own day: that Ultima IV's experience should have
  come from doing what the quest asks - its tasks and its dungeons -
  rather than almost entirely from fighting
  ([as recounted here](https://www.youtube.com/watch?v=hkfBiIyJd7E)). So
  their karma rewards what you do, Quick fights take the chore out of
  weak monsters, and auto combat fights as the Avatar would.
- **Your own Avatar** (Remastered): your choice of figure, skin, hair and
  clothes, changed again at any armourer (Change looks).
- **The 1985 game's bugs fixed**, in every mode: karma that could wrap
  round to nothing, totals that wrapped, a healer that could not be
  reached, a horse left in a town that took a townsman's place, and many
  more. [Fixing 1985](docs/fixing-1985.md)
  tells how each was found and what was decided, down to the Apple II's own
  code.

## Design notes

The port's aim is the 1985 game, played the way a modern player expects,
without giving up what made it itself. A few principles decide most
things:

- **Ship none of the PC game.** Like OpenMW, the engine reads everything
  from the player's own files. The Remastered look's tiles are Ultima V's,
  toned as the Ultima V port's Remastered look draws them, with new ones
  drawn for what Ultima V lacks. The other computers' looks are the exception: their versions'
  own tiles, which a player of the PC game would not otherwise have.
- **A controller is enough.** Every choice can be made with the d-pad, A
  and B. A prompt is always a menu, never a wait for a key you would have
  to know about; that one rule reshaped the commands, the shops, the
  spellbook and above all conversation.
- **Never make the player guess, and never spoil.** The word menus offer
  only words the player has heard; the journal's hints say where and who,
  never the mantra or the word.
- **Keep 1985 one setting away.** Changes to the rules are options, with
  the original as a choice (Classic input, the Classic rules, the Retro
  interface). Bugs that robbed the player are fixed; quirks that are just
  flavour are kept.
- **Where the PC and the Apple II differ, decide.** The PC version is the
  port's base; the Apple II original is its check. Where they part, a
  fault of either is fixed, and a difference of design is the owner's
  call, written down in [Fixing 1985](docs/fixing-1985.md).

## Credits

The engine's code is under the MIT licence: see [LICENSE](LICENSE). The
PC game itself is not included, and remains its owners'; the engine plays
the player's own copy.

- **The Ultima V port** (`synthwave-pixel/ultima5`), the engine this one
  is made from, and its Remastered tiles; and through it the **ultima3
  port** ([synthwave-pixel/ultima3](https://github.com/synthwave-pixel/ultima3)),
  the modernized version of LairWare's Ultima III (MIT, Copyright (c) 2025
  Leon McNeill), whose modern play, builds, art and chip sounds the two
  share.
- **u4-decompiled** ([ergonomy-joe/u4-decompiled](https://github.com/ergonomy-joe/u4-decompiled)),
  the decompiled source of the DOS game, whose routines the rules follow.
- **u4remasteredA2** ([sean-gugler/u4remasteredA2](https://github.com/sean-gugler/u4remasteredA2)),
  Sean Gugler's disassembly of the Apple II original, and its list of
  fixes (with those of MagerValp's
  [u4remastered](https://github.com/MagerValp/u4remastered) for the C64),
  against which every rule was checked.
- **The Ultima IV Upgrade's music**, by Aridindae Dragon (with music by
  SpiritWind and Minstrel), from
  [the Moongates Ultima IV Annex](http://www.moongates.com/u4): its
  arrangements of the Apple II and Commodore 64 score, composed for Origin
  Systems, rendered by the port; see
  [its notes](web/public/u4music/README.txt).
- **The Apple II and Commodore 64 tiles, title screens and story
  pictures** of the Apple Color, Apple //e, Apple //c and C64 looks:
  Ultima IV's own, drawn by Origin Systems for those versions (1985), read
  off their disks by the port's tools. They remain their owners'.
- **The Remastered look's tiles**: Ultima V's, drawn by Origin Systems
  (1988), toned as the Ultima V port draws them, and the port's own new
  ones; and Ultima V's runes and lettering (its RUNES.CH and IBM.CH), which
  the Enhanced looks letter with. They remain their owners'.
- **The screen shaders** in `web/src/shaders/`: Hyllian CRT (a port of
  Hyllian's crt-hyllian, MIT, with hunterk's mask weights, public domain),
  CRT, Aperture grille and Soft glow, by
  [Pat9496](https://github.com/Pat9496) for the ultima3 port (MIT); and
  Sameboy LCD, a port of Lior Halphon's SameBoy shader (MIT). Hyllian's and
  SameBoy's notices are in their files.
- **The fonts** in `web/public/fonts/`: IM Fell English (Igino Marini),
  Sixtyfour (the Sixtyfour Project Authors) and a version of it with its
  gaps closed (`SOURCE-sixtyfour-solid.txt`), UnifrakturMaguntia
  (j. 'mach' wust, after Peter Wiegel) and Atkinson Hyperlegible Mono
  (the Braille Institute of America), each under the SIL Open Font
  License 1.1, whose text is beside it; OpenDyslexic Mono (Abbie
  Gonzalez), under the Bitstream Vera licence and Creative Commons
  Attribution 3.0; and Britannian Runes II, the runes of the Ultima
  games' plaques, whose maker is not known, from
  [The Almighty Guru's Game Font Database](https://www.thealmightyguru.com/GameFonts/Series-Ultima.html).

Ultima is a trademark of Electronic Arts. This is an independent project
and isn't affiliated with or endorsed by Electronic Arts or Origin Systems.
It plays your own copy of the game.

## Changes

### v1.0.25

- **Load a save anywhere**: Load a save, under Manage Saves in the Pause
  menu, now works at any time, including in the middle of a fight.
- **Auto combat fights**: the party no longer walks away from a fight that
  rats, bats, spiders or other harmless creatures start. Fighting them
  costs no karma. Quick fights does the same. If you attack harmless
  creatures first, auto combat still spares them.
- **No more getting stuck in a dungeon room**: in a room on Deceit's second
  level, a wall could close the exit after some of the party had left by
  it, and the rest were not allowed out any other way. Now they can leave
  by another side.
- **Hidden switches you can hear and see** (Story and Modern): when a step
  changes a dungeon room, the game says "You hear a click...", plays a
  click, and blinks the squares that changed. Classic stays silent, as in
  1985.
- **Auto torches**: a new Gameplay setting, off by default, that lights a
  torch for you whenever a dungeon is dark. It takes no turn, uses no torch
  while a Light spell lasts, and never lights one on a wind trap.

### v1.0.24

- **Sound FX, apart from the music**: Audio now has a Music setting and a
  Sound FX setting, so you can have Upgrade (2001) music with the newer
  effects, or any other pair. Sound FX starts on Match music, which sounds
  as it did before. The others are Classical, Electronic, Ambient and PC
  speaker. The choice is kept with the character and its saves.
- **An atlas on the website**: maps of every town, shrine and dungeon, with
  guides to the virtues, quests, spells and reagents, at
  [synthwave-pixel.github.io/ultima4/atlas](https://synthwave-pixel.github.io/ultima4/atlas/).
  Secrets stay hidden until you turn on Show secrets.

### v1.0.23

- **Gems in dungeons**: in the Enhanced interface, a gem now shows as much
  of the level as the original's did, in smaller squares. Before, the map
  stopped five squares from you, and often left out a ladder. The View
  spell shows the same map.
- **Levels that loop**: most levels are drawn as a plain map, each passage
  once. Where the passages loop round the level, the map repeats as they
  do, but no longer shows passages the gem did not reach.
- **The small view beside the gem's map**: it now always shows what is in
  front of you. It could be black, or show the land outside the dungeon.
  Thanks to the player who reported it.

### v1.0.22

- **Missing treasure chests**: a fight outdoors now always leaves its
  chest. The map had 24 places shared by ships, horses and chests, so
  after you had beaten enough pirates their ships filled it and chests
  stopped appearing. Vehicles and chests now have 24 places each. Thanks
  to the player who reported it.
- **Too many ships**: with 24 vehicles already on the map, a new one takes
  the place of the ship farthest from you, or the farthest horse if there
  is no ship to spare. The balloon is never lost; before, any of them
  could be.
- **Saves**: your saves carry over, chests included. If you open a newer
  save in v1.0.21 or earlier, the chests on the map are missing, and
  saving there loses them.

### v1.0.21

- **The ankh beside your food and gold**: all eight virtues now show in
  it. Each fills in a row when you reach partial Avatarhood in it, but
  Valor's and Sacrifice's rows were never drawn, so even with all eight
  the ankh looked broken. If you have already won them, they show as soon
  as you update.

### v1.0.20

- **The website**: its text is rewritten in plainer words, with clearer
  install notes for each platform. The game itself is the same as v1.0.18.

### v1.0.19

- **The website**: new pictures of the eight looks, each through its own
  screen shader, and of a dungeon fight. The game itself is the same as
  v1.0.18.

### v1.0.18

- **Screen shaders**: Appearance's Scanlines is now Shader, with seven
  choices: Off, Scanlines, Hyllian CRT, CRT, Aperture grille, Soft glow
  and Sameboy LCD. Each look starts with one that suits it, and you can
  choose another at any time. The shaders come from the Ultima III port,
  and most are the work of Pat9496.
- **Your settings carry over**: a character from an earlier version looks
  the same as before until you change the shader or the look. New games
  start with their look's shader.
- **Sharper SixtyFour**: under Hyllian CRT and Sameboy LCD the SixtyFour
  font is drawn a little larger and without its own scanline gaps, so
  that it stays crisp.
- **Falling asleep** (Enhanced): the log now says who falls asleep, as in
  "Mariah falls asleep!", where a sleep field or a reaper's or balron's
  spell used to say nothing. In Remastered's towns, someone who falls
  asleep lies in their place in the line until your next step.
- **Fixes**: Retro's frame has its right edge back beside the party's
  names, and a shrine in Remastered no longer draws a second Avatar
  behind the moving one.

### v1.0.17

- **Moving on to Ultima V**: the saved game now keeps the gypsy's seven
  questions and your answers, so Ultima V's import can ask them again
  with your old answers already chosen. Games started before this version
  don't have them, and Ultima V uses your virtue picks instead.
- **The website**: a page to start from, with the download for your
  computer or phone first, links to the docs, and a place to report
  problems.

### v1.0.16

The apps for Windows, macOS, Linux and Android, and the web game: the
public release, tested as the v1.0.15 pre-release.

- **Karma, reworked for Story and Modern**: a new scale from 0, where
  talk, actions and deeds each fill their share of a virtue; the always
  and never questions and the Avatar's questions no longer cost, and
  companions' questions carry none; each dungeon taken to its bottom is
  a Valor deed, and Spirituality's shrines and moongates count double.
  The journal lists each wrong with its cost and remedy. Classic keeps
  1985's karma and sends you to Hawkwind.
- **Experience, reworked for Story and Modern**: Story now shares each
  kill across the party as Modern does; the quest's milestones pay a
  part of each member's own level, about three levels in all whenever
  they are done; Story's companions join by the whole party's
  experience. Experience stops at 6,400, the eighth level, in every
  mode.
- **The runes** (Enhanced): at an elevation the rune glows and its
  letter joins INFINITY under it; Remastered fades round it.
- **Ship help** (Story and Modern): a party on the coast with no ship
  near is sent a pirate to take one from.
- **Playtest fixes**: the pubs offer their house spirit and its rumour
  (Story and Modern); cannon fire is drawn on the map; Solo brings the
  party out of a beaten room and the ground's harm no longer ends it;
  rooms stay cleared for the whole trip below (Story and Modern); the
  fight menu leads with Attack and Ready opens on the weapon held; Cast
  (Winds) leads the menu aloft and Get chest wherever a chest is near;
  a held direction keeps a gallop going; the ankh shows partial
  Avatarhood; journal places count only the answers that tell a clue;
  camping on mandrake or nightshade can wait for the new moons; a
  room's remains are drawn as a body to keep off in Remastered.
- **Looks**: the CGA, C64, Apple and Upgrade looks use their own
  pictures for the title, the story, the visions and the ending; the
  retro looks letter and frame in their machines' colours.
- **Settings**: a game's settings are kept with its character, the
  machine's with the device; Thine Adventure offers a preset of every
  setting.

### v1.0.14

The apps for Windows, macOS, Linux and Android; the web game is not
updated with this release.

- **The Codex** (Enhanced): the ending is now a vision. The Key of
  Three Parts lights an arm for each syllable of the Word, then strobes
  as the door opens. Each right answer flashes the screen in its
  virtue's colour with a sound of its own, and its strokes glow as the
  screen burns away into a field of stars. The infinity follows, with
  the voice's pages beside it, then a story page for the return home.
  The empty chamber is quiet until passage is granted; every line waits
  for a key, and the console log stays out of the way while the voice
  speaks in its box.
- **The Codex, every look**: a failed ending at Home or Mondain says
  something was missed, through a moongate's sound. By controller in
  Story and Modern, the answers the party has learnt are marked (Story:
  all; Modern: the Word), and the last answer is chosen from six words.
- **The Abyss's altars**: the right stone sounds the orb, a wrong one is
  blocked, in the altars and the altar rooms alike. By controller in
  Story and Modern, each altar's virtue and stone are marked.
- **All is lost**: after the party dies, the view fades and a menu
  offers the last save, an earlier one, or Lord British's aid. Load a
  save is in the Pause menu too.
- **Gems** (Story and Modern): a gem keeps the mountains and walls it
  shows on the map.
- **Dungeon map** (Enhanced): the ladders sit over the cobbles.
- **Fights**: in Story and Modern, stepping into a sleeping party member
  wakes them (Awaken still reaches them from afar); Blocked! no longer
  spends the turn; Get chest reaches a chest beside the member and leads
  the menu. Aiming by hand no longer shows the snap target. In
  Enhanced, a swing no longer hides who it's aimed at, and a missile in
  flight is drawn over whoever it crosses.
- **Dungeon rooms**: once a room's foes and chests are gone, a Solo
  member walking out takes the whole party along. A room kept cleared
  (Story and Modern) comes back without its chests. Auto combat now
  fights a room's creatures that aren't evil, such as bats, instead of
  handing the fight back; killing them in a room costs no virtue.
- **Altar rooms**: leaving through a side that leads into another
  dungeon fades the view to black, and you feel disoriented.
- **Dungeons**: in Enhanced, a gem shows the level drawn in the map's
  own tiles. With a light, the dungeon map keeps all eight squares round
  the party, the corners included.
- **Balloon**: the first time it is boarded (Story and Modern), a tip
  says to Climb to take off. A Pass aloft is logged as Drift, so a long
  float reads "Drift (x100)".
- **Smooth motion**: the water no longer stripes along the edge of the
  view as it slides, most noticeable drifting in the balloon.
- **Whirlpool**: in Enhanced, the ship it takes spins in place while its
  sound plays.

### v1.0.11

The apps for Windows, macOS, Linux and Android; the web game is not
updated with this release.

- **Journal**: a dungeon someone has told you about now reads "Heard
  of." with who told you, and View opens the map on it; the Dungeons
  topic greys out once you have been inside.
- **Fights**: the crosshair (Ranged: Ultima V) stays on screen while it
  waits for you, instead of flickering out between key presses - most
  noticeable aiming Fireball and the other attack spells.

### v1.0.10

The apps for Windows, macOS, Linux and Android; the web game is not
updated with this release.

- **Remastered look**: hills meet the water as the woods do, the
  waterline running through them instead of along the squares' edges;
  lava's edges wander into the land around it, with a dark crust, instead
  of stopping at hard square edges.

### v1.0.9

The apps for Windows, macOS, Linux and Android; the web game is not
updated with this release.

- **Talking**: a topic is offered once its townsman has led to it, named
  as they say it; everyday words and a song's next verse wait their turn,
  and no topic is offered by a word that only looks like it (night for
  Nightshade, black for the Black stone, "of course" for Courage). Every
  topic can be reached with a controller.
- **Riddles** are guessed from a few choices: Publius's, Tymus's, Lord
  Terence's, Nigel's, Little Jon's, Jeremy's, Green Beard's and Lori's;
  Presto's and Swindrik's among the reagents.
- **Towns**: one of each named person, the rest stand-ins; a topic asked
  of one is asked of all who share it; Health only where it leads.
- **Locked doors the quest needs** are opened for you in Story and
  Modern, never picked: Jhelom's housekeeper, asked of the strange room,
  leaves its doors unbarred; Lady Beth, told you seek truth, opens the
  Lycaeum's library; Sir Simon, sending you to the mystic armour, has the
  Abbey's grove opened; Landri, told you will go on, opens the way to
  Hythloth's ladder in Lord British's castle; and the castle prison's
  corridor stands open, to Zorin and the reaper (the cells stay locked).
- **The journal**: more of the shrines' whereabouts are taken down; a
  stone named by its virtue is heard of; a rune's whereabouts, once told,
  are on its line, and its hint names who knows until then.
- **Quick fights**: a creature let go is shown without the hit, with the
  flee sound; pirates always fight on the field; sleepers wake as a fight
  ends (Story and Modern).

### v1.0.8

The apps for Windows, macOS, Linux and Android; the web game is not
updated with this release.

- **Camping (Story and Modern)**: Hole up asks what to wait for - until
  rested, a short wait, a long wait, and beside a moongate its next phase
  or, at a gate seen open before, until it opens - each with its turns, and
  what it comes to (the heal, the food, poison) beside the list. Modern
  asks first where the food would run out; B wakes the party early; a party
  camped on the gate goes through it. Classic keeps the one-turn camp.
- **Shrines**: the Avatar walks to the altar and back (Enhanced), the
  lists sit above the altar and open on the shrine's own virtue and
  mantra, and what would give nothing more is greyed. The visions are told
  in the dialog box.
- **Waiting for a key**: the turning cursor shows after the last word,
  in the shrines and the Codex too.
- **Fights**: the foes move through their frames and the party walks in
  place; the troll's torso no longer shows the ground through it.
- **Shores** where the forest meets the water.
- **Fewer questions**: "which member?" is asked only where the answer
  could change something.

### v1.0.7

The apps for Windows, macOS, Linux and Android, from the play-test of
2026-12-08; the web game is not updated with this release.

- **Towns named and drawn as they are**: Lord British's windows, tables,
  posts, fireplace and the fountain's white stone are called what they
  are in Look and drawn so in Enhanced; a dungeon room's campfire stays a
  campfire.
- **The moongates** rise and sink with their sound on their own clock; the
  game goes on meanwhile, and a key pressed is taken as the next command.
- **Shops** show what the party already holds while buying reagents, guild
  goods, arms and food.
- **The journal** names the relics, the key and the Word only once they are
  heard of; First steps points to the moongates.
- **Towns**: Steal works on a chest beside you, and Join is greyed once
  someone has refused.
- **Resurrection** raises the fallen at 1 hit point in every rule set.
- **Figures**: the druid's hood takes the hair's colour and its staff bobs;
  a dressed companion's ground is drawn as it is.
- **The opening**: the grass a step darker, the sky blue, and the chosen
  virtue's card in the middle once the path is chosen.

### v1.0.6

The apps for Windows, macOS, Linux and Android; the web game is not
updated with this release.

- **A save keeps its settings**: the rules, Ranged, the look and the rest
  of Gameplay's and Appearance's lines go with a save, and a game taken
  up switches back to them. Input, the keyboard, the sound and this
  device's other lines stay as you set them.
- **Townsfolk dressed** in Enhanced, each with a look of their own;
  companions with their own skin and hair, each beginning in their
  class's figure; the druid, tinker, paladin, ranger and robes drawn new.
- **Walking into someone in a town talks to them**; a bump says what is in
  the way or Locked!, and a ship's bump attacks. Talking to someone silent
  answers with what Look sees.
- **The gem's map** in the look's own tiles, framed and named, with who
  stands there in Modern and Story.
- **Shops**: sell several of a thing at once from three, never more than
  the gold can take; a choice is echoed in the log by its word.
- In Enhanced fights, the party's shots are drawn by weapon, and the evil
  mage's, the liche's and the daemon's magic is red. Signs are lettered
  as in 1985, in bone on the board.
- Story, Modern and Classic were each played to the end by the test bot
  before this build, with no fault of the game's found.

### v1.0.5

A pre-release for testers.

- **Experience for the quest** (Story and Modern): each of the quest's
  milestones - a rune, a place's clues all heard, a dungeon's deepest
  level, a virtue elevated, a part of the key, the Word of Passage and
  more - pays every member once; a kill's experience is shared rounded up;
  a companion joins at no less than the Avatar's level less two. About half
  of a game's experience now comes from the quest, and the party reaches
  the Abyss ready without going looking for fights.
- **Quick fights** in Gameplay (off unless you set it): a wandering
  creature's fight is played out at once where the party would win it
  whole; any other is yours as ever.
- **Auto combat plays as the Avatar would**: never a blow at the innocent,
  a fight a harmless creature began left in peace, an evil creature's
  group fought whole.
- **Karma** (Story and Modern): Justice rises by outlaws brought to
  justice; leaving the harmless in peace pays once, in a fight you play
  yourself; nothing for sparing a fleeing evil foe, which 1985 never paid.
- Faster lettering, map legends and smoother walking on slower machines;
  an AZERTY keyboard's keys read by their place, the world map's too.
- New pages in the docs: Modern and Story, what they change and why
  (`docs/u4-modern.md`), and Classic, Ultima IV as it was made
  (`docs/u4-classic.md`).

### v1.0.4

A pre-release for testers.

- **Ranged** in Gameplay: Ultima IV, fights as in 1985, or Ultima V, where
  the party and foes alike aim at any square in reach, past nothing that
  blocks, with melee on all eight sides and a missed shot landing beside.
  New Story and Modern games start in Ultima V, Classic in Ultima IV.
- Lord British's castle is entered like any town in Story and Modern, and
  its map no longer fails to open.
- The journal: a virtue's counts sit behind Y: Hint; a shrine you have
  heard of shows on its virtue's page and on the world map.
- Look on A's menu, Locate with a sextant, Use leaving out what cannot
  work in a fight, the pocket watch's time, and playtest fixes throughout.

### v1.0.1

The first release of Ultima IV on this engine, for the web, Windows, macOS,
Linux (AppImage and Flatpak), the Steam Deck and Android.

- The whole of the 1985 game, played from your own GOG or Steam copy;
  Steam's copy found by the desktop app by itself.
- Eight looks in two interfaces: Remastered, PC EGA, PC CGA, Upgrade VGA,
  Apple Color, Apple //e, Apple //c and C64.
- The Upgrade's music in four soundtracks; a journal with hints; talk by
  the words you have heard; Story, Modern and Classic rules; the 1985
  game's bugs fixed.
- Steam's Play button, Cloud saves and macOS Sync, as a beta not yet tested
  for Ultima IV, off until turned on.
