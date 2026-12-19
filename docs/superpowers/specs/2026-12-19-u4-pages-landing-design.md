# The GitHub Pages landing page

Owner's decisions, 2026-12-19. The concept was approved as the "combined"
mockup (A's banner header, B's two-column layout in dark, C's What's new grid,
a card for Ultima III and V, plain copy).

## Why

The Pages site is where people who don't know GitHub will be sent. Today
`index.html` boots straight into the game. They should first see how to get
the game for their platform, that they need their own copy, and what is new.

## Goals

- A landing page on the Pages site only. Every other build (the desktop and
  Android apps, a self-hosted copy, dev) boots straight into the game as
  today.
- Shown on every visit to the site's address (owner: the click is simpler
  than more UX).
- The game starts from `?play`, from an installed app, or from the page's
  Play button. An installed copy (the PWA) never shows the landing.
- The visitor's platform first, the others one click away.

## Approach (chosen: 1)

1. **One `index.html`, the landing switched on by the site build** (chosen).
   A build flag set only by the release run's site job and "Redeploy the
   latest release" adds the landing. Nothing else changes.
2. A separate landing file, the game moved to `play.html` on the site.
   Rejected: breaks the service worker's fallback, installed-app addresses
   and the shared ultima5 setup that expect `index.html` to be the game.
3. A run-time check for github.io. Rejected: ships the landing in every app
   and turns on for forks and the sibling games.

## Design

- **Flag:** `VITE_LANDING=1` (the site build only). With it, the Vite build
  swaps `index.html`'s game script for a small boot module. Without it the
  build is unchanged.
- **Boot:** if the address has `play`, or the page runs as an installed app
  (`display-mode: standalone` or `fullscreen`, or iOS `navigator.standalone`),
  it imports the game as today. Otherwise it draws the landing page and loads
  nothing of the game.
- **Manifest:** with the flag, `start_url` is `./?play`.
- **Downloads:** the version comes from the build (`VITE_RELEASE_VERSION`:
  the release run's own version, or the redeployed release's tag). Links go to
  that release's files on GitHub: the Windows installer (portable too), the Mac
  .dmg (Apple Silicon), the Linux AppImage (unversioned name), the Flatpak ref
  on the site (`flatpak/ultima4.flatpakref`) for Steam Deck and SteamOS, the
  Android APK. iPhone and iPad, and Intel Macs, are sent to play in the
  browser. Without a version the links fall back to the releases page.
- **Platform:** from the user agent (iOS and iPadOS, Android, Windows, Mac,
  Linux). Linux visitors are pointed to the SteamOS build as well.
- **Layout:** the banner as the header; two columns, the story, What's new,
  the eight looks and a dungeon fight on the left, a sticky panel on the right
  (download, play in the browser, other platforms, "you'll need a copy" with
  GOG and Steam) and the Ultima III and V card under it. One column on phones,
  the panel first. Where the main button already plays in the browser, the
  separate Play button is hidden.
- **Look:** dark navy and the banner's gold; IM Fell English for headings and
  text, Atkinson Hyperlegible Mono for small text, Sixtyfour for What's new's
  labels; fonts from the game's own `fonts/`.
- **Copy:** as approved in the mockup: short, plain sentences.
- **Images:** new Ultima IV screenshots (Lord British's castle in all eight
  looks, a dungeon fight) and the banner, bundled with the landing so other
  builds don't carry them.
- **README:** its trademark notice reworded to match the plain copy.

## Checks

- Unit tests: the boot decision (`play`, installed, neither), the platform from
  sample user agents, the download links for a version and without one.
- A build with the flag puts the boot module in `dist/index.html` and
  `start_url` in the manifest; a build without it leaves `index.html` and the
  manifest as today.
- The page in the browser pane, as a Mac and a phone; `?play` starts the game.
