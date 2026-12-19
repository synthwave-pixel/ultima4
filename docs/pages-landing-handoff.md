# The GitHub Pages landing page: how Ultima IV's is built, for Ultima III and Ultima V

Ultima IV's site (https://synthwave-pixel.github.io/ultima4/) opens on a landing page instead of the game. This note is
for the Ultima III and Ultima V sessions adding their own. It says what the page does, how it is switched on, which
files make it, and what to change for another game. Read the code alongside it, in this checkout
(`/Users/will/src/synthwave-pixel/ultima4`). The design and plan behind it are
`docs/superpowers/specs/2026-12-19-u4-pages-landing-design.md` and `docs/superpowers/plans/2026-12-19-u4-pages-landing.md`.

## What the owner asked for

- The landing shows **on the Pages site only**, and **on every visit**. No other build shows it: not the desktop apps,
  not Android, not a dev server, not anyone else's deployment.
- The game starts from **Play in your browser** (`?play`), and an **installed copy** (a PWA saved from the site) goes
  straight to the game and never sees the landing.
- **The visitor's own platform comes first**: one big download button for what they are on, Play in your browser
  under it, then the other platforms as a list.
- The game copy note (GOG, Steam, "or another store"), a short story paragraph, What's new, the looks, a dungeon
  picture, Find out more (links), and a card pointing to the other two games.
- **Plain copy.** The owner rejected the first draft for "LLM-isms": colons, semicolons, run-on sentences, stacked
  clauses. Short sentences, plain words. Never quote the game's own text.
- Dark navy, the banner's gold, the game's fonts. Use the game's look without imitating its old interface.

## How it is switched on

One `index.html` serves both. The switch is a **build-time flag**, so every other build is byte-for-byte what it was.

- `VITE_LANDING=1` is set only by the two workflows that build the site: the `site` job in `.github/workflows/desktop.yml`
  and `.github/workflows/pages.yml` ("Redeploy the latest release"). Each also sets `VITE_RELEASE_VERSION` (desktop.yml:
  `$(node ../desktop/version.cjs)`; pages.yml: the latest release's tag without its `v`). The page's download links
  are built from that version.
- `web/tools/dev/landing.ts` is a small Vite plugin, added in `web/vite.config.ts`:
  - `pagesLanding()` rewrites index.html's game script tag to `/src/landing/boot.ts` when the flag is on. It **throws**
    if the tag is not found, so a renamed entry fails the build instead of shipping a site with no landing.
  - `landingManifest()` sets the PWA manifest's `start_url` to `./?play`, so an installed copy opens the game.
- Without the flag, no landing code or images get into the build. The check: `grep -c landing dist/index.html` gives 0
  on a plain build.

## What runs in the browser

1. `web/src/landing/boot.ts`. If `shouldLand(location.search, installed())` says so, it imports `page.ts` and draws
   the landing. Otherwise it imports the game's entry (`../u4/main.ts` in Ultima IV). Both are dynamic imports, so
   viewing the landing downloads none of the game.
2. `web/src/landing/landing.ts` is pure logic, unit-tested in `web/tests/u4/landing.test.ts`:
   - `shouldLand(search, standalone)`: false when installed, false with `?play`, otherwise true.
   - `platformOf(userAgent, maxTouchPoints)`: in this order, iPhone/iPad (including iPadOS calling itself a Mac with
     touch), Android, Chromebook (`CrOS`, before Linux), Windows, Mac, Linux. Anything unknown counts as Windows.
   - `downloads(version, base)`: each platform's link. With a version, the release's file
     (`https://github.com/<REPO>/releases/download/v<version>/<file>`). Without one, the latest release's page. SteamOS
     gets the site's own `flatpak/<GAME_ID>.flatpakref`. iPhone/iPad and Chromebook get `?play`.
3. `web/src/landing/page.ts`, `showLanding()`, draws the page into `body`:
   - Removes the game's `#screen`, adds `body.landing`, and sets a viewport that allows zoom.
   - Loads the three fonts from `public/fonts` through the FontFace API, under `BASE_URL`: IM Fell English (`U4 Fell`,
     headings and reading text), Atkinson Hyperlegible Mono (`U4 Atkinson`, the panel's small print and the footer)
     and Sixtyfour (`U4 Pixel`).
   - Builds the HTML from data arrays at the top of the file: `PLATFORMS` (each platform's name, note and button text),
     `ORDER` (the Other platforms list), `LOOKS`, `WHATS_NEW` and `MORE` (Find out more). Everything is escaped with
     `esc()`.
   - Handles a few platform cases. A Mac gets a note pointing Intel Macs to the browser, since only an Apple Silicon
     build exists. Linux gets a "Steam Deck?" link to the SteamOS version, and an "On an Android tablet?" link to the APK
     when the device has touch (an Android tablet asking for the desktop site looks like Linux). Platforms whose main
     link is `?play` don't get the second Play button.
   - `freshen()`: a returning player has the game's service worker, which would keep serving the old release's landing
     (the game asks before updating; the landing has nothing to interrupt). So when a worker already controls the page,
     the landing registers it and takes a waiting update at once, and the page reloads as the new release. A first
     visit registers nothing.
4. `web/src/landing/landing.css`: everything is scoped under `.landing-page`, with the palette as custom properties on
   it. Below 820px the page becomes one column with the download panel first.

## The page, top to bottom

- **Banner** (`.hero`): the key art as a background, `aspect-ratio: 1920/620`, cropped at `center 40%` so the title
  stays in view on wide screens.
- **Two columns** (`.wrap`, `1fr 360px`):
  - **Main**: a visually hidden `h1` (the game's full name); the first screenshot (`.plate`, empty `alt`, as the hidden
    h1 carries the name); "The classic, rebuilt to play today" and the story paragraph; **What's new** (six items);
    **Eight looks, one game** (a grid of thumbnails); **Below Britannia** (a dungeon fight); **Find out more**: Report
    an issue (the repo's issues), More information (the README), the game's own player docs, Majuular's Ultima IV
    retrospective (game-specific, so find or drop the equivalent), and ChangeNode on YouTube. What's new and Find out
    more share the `.cards` style: a gold serif `h3` over body text, a thin rule above each, two columns (one on phones).
  - **Rail** (sticky): the **Begin thy quest** panel (the platform note, the main button, Play in your browser, Other
    platforms, the game copy note) and the **Also try** card linking the other two games' sites.
- **Footer** *after* the columns, not inside them: the version, the source link, the trademark line. A sticky element
  is held inside its parent, so a footer inside `.wrap` gets covered by the panel at the bottom of the page. Keep it
  outside.
- Images live in `web/src/landing/img/` and are imported, so Vite hashes them: the banner, the first plate, the dungeon
  fight and seven look thumbnails, about 740 KB in total, thumbnails at 560px wide. Ultima IV's are its own
  screenshots. `promo/` and `docs/screens` in Ultima IV are Ultima V's, from the shared template.

## Doing it for Ultima III or Ultima V

Copy `web/src/landing/`, `web/tools/dev/landing.ts` and `web/tests/u4/landing.test.ts` (into your tests folder). Add
the two plugin lines to `vite.config.ts`, and the env lines to both workflows. Then change:

| What | Ultima IV | Ultima III | Ultima V |
|---|---|---|---|
| The game script tag `pagesLanding()` swaps (`GAME_SCRIPT` in tools/dev/landing.ts), and boot.ts's import | `/src/u4/main.ts` | `/src/main.ts` | `/src/main.ts` |
| AppImage file name in `downloads()` | `ultima4-sp-x86_64.AppImage` | `Ultima-III-x86_64.AppImage` | `ultima5-sp-x86_64.AppImage` |
| Other release files | `Ultima-IV-<v>-win-x64-setup.exe`, `-mac-arm64.dmg`, `-android.apk` | `Ultima-III-<v>-...` (same pattern) | `Ultima-V-<v>-...` (same pattern) |
| Also try card | III and V | IV and V | III and IV |
| Banner, story, What's new, looks, docs links | IV's | the game's own | the game's own |

Check against your repo, not this table:
- The file names your release actually publishes (`gh release view -R synthwave-pixel/<repo> --json assets`). Ultima
  IV builds the names from `GAME_ID` in `brand.ts`. Ultima III's AppImage does not follow that pattern.
- The site job's `VITE_BASE` (Ultima V's uses the repository name) and where it computes the version.
- Your `brand.ts`: `REPO`, `GAME_ID`, and `STORE` (the GOG link). The Steam link is written in `page.ts`.
- Your looks: how many and their names. "Eight looks" is Ultima IV's count; Ultima IV has no Sharp X68k look.
- Your player docs for Find out more. Link only pages written for your game, not ones kept from the shared template.

## Checking it

- `npx vitest run tests/<game>/landing.test.ts`, plus lint, format and the type check.
- The site build: `VITE_LANDING=1 VITE_RELEASE_VERSION=<the live version> VITE_BASE=/<repo>/ npm run build`. Serve
  `dist` under `/<repo>/` (copy it into `<dir>/<repo>/` and run a static server on `<dir>`). Check that the landing
  shows, the fonts and every image load, the buttons point at real release files, `?play` starts the game, and the
  phone layout (375px wide) has no sideways scroll.
- The service-worker update: open `?play` once so the worker installs, deploy a build with a higher version over it,
  load `/` again, and the page should reload by itself showing the new version.
- A plain `npm run build` still contains no landing.

## Not built yet

- A YouTube video embed is planned for Find out more once the owner records it. Nothing is in place for it yet.
- Players who have played before keep the landing's images in their offline cache. That's harmless.
