# Steam

What the desktop app does with Steam, for Ultima IV. Back to the
[README](../README.md).

- **You own [Ultima IV on Steam](https://store.steampowered.com/app/3067510/)**:
  the desktop app finds Steam's copy of the game by itself and plays it. You
  can add the app to Steam as a Non-Steam game. Steam's own Play button can
  start this engine instead of the DOS game too, with your saves in Steam
  Cloud: that is a **beta, not yet tested for Ultima IV**, off until you
  turn it on.
- **Your copy is from GOG or elsewhere**: add the app to Steam as a
  Non-Steam game, to play it from your library and in a Steam Deck's Game
  Mode.

The web game and the Android app have no Steam support.

## Steam's copy of the game

Every desktop build (Windows, macOS, the AppImage and the Flatpak) looks
for Ultima IV in Steam's libraries (`steamapps/common/Ultima IV`), and when
the app has no game files yet it takes them from there, once. The Flatpak
sees only the libraries in your home folder, not one on a Steam Deck's SD
card; the AppImage sees them all. Steam's copy is the game's first release
(1.00); the engine reads it as the later release GOG sells (1.01), mending
what that release mended (a few conversations and a guard), without
changing Steam's files.
It never reads or writes the DOS game's own saves beside them (`PARTY.SAV`
and the others).

Scan for game files... on the installer finds Steam's copy too, with GOG's
and any other copy in a folder named like the game.

## As a Non-Steam game

1. Install the app (see [Installation](../README.md#installation)).
2. In Steam: Add a Game → Add a Non-Steam Game, tick Ultima IV (or Browse
   to it; on Linux, the AppImage) and choose Add Selected Programs.
3. On a Steam Deck, if the controls don't respond, open the shortcut's
   controller settings and pick a Gamepad template.

The first time you play it from Steam, the game gives its library entry its
own artwork (cover, banner and logo), which Steam shows the next time it
starts. Artwork you set yourself is never replaced; when an update brings
new artwork, only the pictures the game put there are updated. Started by
Steam, the app always starts full screen, and switches to controller mode
at the first press. In Game Mode it also turns off GPU acceleration, which
has hung other Electron apps under gamescope.

## Play from Steam, Cloud saves and macOS Sync (beta, untested)

**These three are a beta, and not yet tested for Ultima IV.** They are
the Ultima V port's, which players use with Ultima V; for Ultima IV only
the names differ, and they have not yet been tried against Ultima IV on a
real Steam client on any system. They are off until you turn them on, and
while they are off the app writes nothing for Ultima IV in Steam's
folders. Each one edits your own Steam's settings or files, so leave them
off unless you mean to try them, and say what happened on
[the issues page](https://github.com/synthwave-pixel/ultima4/issues)
(the menu's Copy report gives what to paste).

They live in the title screen's **Steam (beta)** entry, on the desktop
builds only. Its lines are Back, **Play from Steam**, **Cloud Saves**,
**macOS Sync**, **Copy report**, **Report an issue** and **Paths**; the
note at the foot says what the line under the bar does and how it stands.

- **Play from Steam** makes Steam's Play start this engine in place of the
  DOS game, using Steam's copy of the files.
  - *Windows*: Launch line shows a line to copy into Steam's Ultima IV →
    ⚙ → Properties → Launch Options. It edits none of Steam's files.
  - *Linux and SteamOS*: Compat. tool installs a compatibility tool named
    **Ultima IV Enhanced Edition** (`ultima4_sp`), pointing at the
    AppImage; choose it in Ultima IV → ⚙ → Properties → Compatibility, and
    leave Launch Options empty. Use the AppImage for this: the Flatpak
    works less well with Steam, and its menu says so.
  - *macOS*: Steam has no Mac launch for Ultima IV (EA's copy is for
    Windows alone), so the app gives it one: it closes Steam (asking
    first), adds macOS to Steam's own settings for the game with a small
    launcher, `Ultima IV SP.app`, in the game's folder, and Steam then
    downloads the Windows files to a Mac. Turning it off puts Steam's
    settings back. If Play ever says the platform is invalid, Steam has
    refreshed the game's settings: open the app once with Steam closed and
    it puts them back.
- **Cloud Saves** keeps your saves in Steam's folder, where Steam Cloud
  syncs them: under `ultima4-sp/<your Steam account id>/` in the game's
  folder, each save a folder holding one `GAME.SAV`. EA's cloud rule for
  Ultima IV syncs every file ending `.SAV` in the game's folder, so these
  are synced, and the DOS game's own saves at the folder's root are left as
  they are. Turning it off copies the saves back into the app.
- **macOS Sync** checks that saves made on Windows or Linux reach a Mac:
  EA's cloud rule names Windows alone, so Steam sends nothing made there to
  a Mac until macOS is added to the rule. It warns while that is so, and
  Fix Cloud for Mac adds it (Steam closed, outside a game Steam started).

While a Play from Steam option is on, the title expects the game to be
started from Steam: run outside Steam, it shows Launch From Steam, greyed,
in place of the lines that start or go on with a game, so there is one
place to play from. Manage
Saves and Steam (beta) stay, so the option can be turned off there.

The app names itself **Ultima IV Enhanced Edition** in its window title,
in Steam's compatibility tool and in the Mac launch it adds. Its saves'
folder in Steam is `ultima4-sp`, and nothing of Ultima V's: a player of
both keeps the two games apart.
