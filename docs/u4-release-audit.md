# Ultima IV's release: an audit for step 13

> **Status (2026-12-19):** sections 0-9 describe the state on 2026-11-21 and are history now - Ultima IV builds as itself, the release workflow has run (v1.0.2 to v1.0.15 as pre-releases), and the player documentation exists. Section 10 tracks what is still open; the public release itself (the repository public, Pages on, the Flatpak signing key) is the owner's.

2026-11-21. For the owner and the writer of step 13 ("Release. Desktop, Android (new app id), Steam (app 3067510 and
its Mac launch, Cloud on `*.SAV`), Flatpak, Pages", `docs/superpowers/specs/2026-11-17-ultima4-port-design.md`, order
of work step 13; the goals' "The same platforms and release machinery as Ultima V: web/PWA, Windows, macOS, Linux
AppImage and Flatpak, Steam (app 3067510), Android"; "Testing"'s CI paragraph; step 2's "the rebrand (titles, ids,
`ultima4.` storage prefix, Steam 3067510, the desktop scan)"). What Ultima V's release machinery is as this repository
inherited it, what step 2 changed and what still says Ultima V, what only the owner or an outside account can do, what
Ultima IV needs that the machinery does not do, which changes are shared files that go to ultima5 first, the risks, a
split and the owner's decisions. Nothing here was built, pushed, tagged or published; GitHub was only read.

**How places are cited.** This repository at `a77be1c` (main): `desktop/...`, `mobile/...`, `.github/...`, `web/...`
with a line. GitHub's side from read-only `gh` queries on 2026-11-21. Steam's side from Steam's public app info
(api.steamcmd.net, app 3067510) and the Steam client's own cache on the developer's Mac, read with `desktop/appinfo.cjs`
(nothing written).

## 0. In short

- **Step 2 rebranded the web game only.** `web/src/brand.ts` (storage prefix `ultima4`, the save's tag, the database,
  `GAME_NAME`, the GOG link, `REPO = synthwave-pixel/ultima4`), `web/index.html`'s titles and link card, and the PWA's
  name are Ultima IV's. **The desktop app, the Android app, the workflows and every player-facing document are still
  Ultima V's, byte for byte as ultima5 has them** (`git diff ultima5/main...HEAD -- desktop mobile` is empty). The
  cut-over plan said so: "Not done: the desktop app ..., the Android app's id and name, Ultima IV's key art"
  (`docs/superpowers/plans/2026-11-18-u4-cutover.md:155`).
- **A build made today would pass for Ultima V and replace it.** Same app id (`com.synthwavepixel.ultima5`) on every
  platform, same product name, same AppImage file name, same Flatpak id and remote name, same Android id signed with
  the same committed key, same Electron data folder. And **its updater would update it into Ultima V**: electron-builder's
  `publish` (`desktop/package.json:53-59`) and `desktop/updates.cjs:31-34` both name `synthwave-pixel/ultima5`. No
  Ultima IV build may reach a player before the ids change.
- **The desktop app cannot find Ultima IV.** Its scan looks for folders named like `u5`/`Ultima V` holding `DATA.OVL`
  (`desktop/scan.cjs:10`, `:66`); its Steam code is app 3067520 (`desktop/steam.cjs:6`) with Ultima V's install folder,
  launcher, tool and saves folder names (`desktop/steamSetup.cjs:17-24`); its Steam saves are files named `SAVED.GAM`
  (`desktop/steamSaves.cjs:10`), which Ultima IV's cloud rule (`*.SAV`) would never sync.
- **Steam is the player's side only.** App 3067510 is EA's (publisher Electronic Arts): one Windows depot (3067511), a
  DOSBox launch, one cloud rule `*.SAV`, recursive, Windows alone. The owner has no Steamworks access to it and needs
  none: the "Mac launch" and "Cloud on `*.SAV`" of step 13 are the Play from Steam beta that edits the player's own Steam
  client, as Ultima V's does for 3067520. There is no depot to upload and no `steamcmd` step.
- **GitHub: CI is green, the release side is not set up.** `GAMEDATA_TOKEN` exists on synthwave-pixel/ultima4 and the
  latest Checks run on `a77be1c` passed with both games' files (431 test files, then 130 of Ultima IV's). But the
  repository is **private**, Pages is **not enabled** (404), `Desktop and Android builds` has **never run**, there is no
  `release` branch, no release and no tag on GitHub, and the Flatpak signing secrets are missing. A private repository
  cannot serve players: the updater, the release downloads, the Flatpak screenshot URL and Report an issue all need it
  public (decision 1).
- **Version.** The clone carries 74 of Ultima V's tags, `v1.1.7` to `v1.1.240` (none on ultima4's GitHub); the version
  is `<major.minor of desktop/package.json>.<run number>` (`desktop/version.cjs:6-12`), and ultima4's workflow counts
  from 1, so keeping `1.1` would make `v1.1.7` and the rest name two different commits. Recommended: a `1.0` series,
  first published as a pre-release (decision 2).
- **Players get no Ultima IV documentation.** `README.md`, `docs/steam.md`, `docs/advanced.md`, `docs/install.md`,
  `mobile/README.md`, `desktop/README.md`, `showcase/`, `promo/` and `art/` are Ultima V's; `docs/features.md` stays
  Ultima V's. Ultima IV needs its own README (install, new to Ultima IV, played it in 1985, credits, the changelog the
  release notes read) and its own Steam page.
- **Nearly every change is in a shared file.** `desktop/` alone took 57 upstream commits in the last month, so editing
  its names in place would conflict at every merge. Recommended: a desktop and Android brand seam offered to ultima5
  first (Ultima V's values unchanged), Ultima IV then changing only the values (decision 3). Seven sub-steps (section
  7); the owner's part is the repository's visibility, Pages, two secrets, the art, the real-machine Steam checks and
  the pushes.

## 1. Ultima V's release machinery, as inherited

### 1.1 The workflows

| File | What it does | What it names |
|---|---|---|
| `.github/workflows/ci.yml` | "Checks": format, lint (web, `desktop/*.cjs`, `mobile/*.cjs`), the tests, the web build; on every push to main, every pull request, and called first by `desktop.yml`. Game files from both private gamedata repositories when `GAMEDATA_TOKEN` is set (`:37-63`); Ultima V's tests where `DATA.OVL` is (`:74`), Ultima IV's where `AVATAR.EXE` is (`:76`); the files deleted before the build (`:78`). | `synthwave-pixel/ultima5-gamedata`, `synthwave-pixel/ultima4-gamedata`, `GAMEDATA_TOKEN`. Already diverged from ultima5 (the second checkout). |
| `.github/workflows/desktop.yml` | "Desktop and Android builds": a push to `release` is a release (`:50-51`); by hand, `dev-builds` (artifacts), `prerelease`, `release`, or `android_only` (`:37-48`). Checks, then Linux (AppImage and Flatpak), Windows (NSIS and portable), macOS (dmg and zip, signed and notarized when published, `:121-144`), each launched once by `smoke-built.cjs` (`:146-153`); Android (`:167-209`); the site with its Flatpak repository (`:214-268`); then `gh release create v$VERSION` with the README's notes (`:273-302`) and the Pages deploy (`:305-319`). | Artifacts `ultima5-<target>` and `ultima5-android` (`:156`, `:207`, `:251`, `:287`); `VITE_BASE: /ultima5/` (`:235`); `SITE: https://synthwave-pixel.github.io/ultima5` (`:264`). Secrets `MACOS_CERTIFICATE_BASE64`, `MACOS_CERTIFICATE_PASSWORD`, `MACOS_SIGNING_IDENTITY`, `APPLE_ID`, `APPLE_APP_PASSWORD`, `APPLE_TEAM_ID`, `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`, `FLATPAK_GPG_KEY`, `FLATPAK_GPG_KEY_ID`. |
| `.github/workflows/pages.yml` | "Redeploy the latest release", by hand only: builds the newest full release's tag and its Flatpak repository and deploys Pages. | `VITE_BASE: /ultima5/` (`:47`), `SITE: .../ultima5` (`:70`), the comment's address (`:5`). |
| `.github/actions/apt-install/action.yml` | Cached apt installs for the Flatpak tools. | Nothing of the game's. |

### 1.2 The desktop app (`desktop/`, Electron and electron-builder)

| Part | What it does | What it names (Ultima V's values) |
|---|---|---|
| `package.json` | Package and electron-builder config. | `name` `ultima5-desktop`, `productName` and `build.productName` `Ultima V`, description (`:2-5`); `appId` `com.synthwavepixel.ultima5` (`:25`); artifacts `Ultima-V-${version}-...` (`:27`, `:114`, `:117`); `publish` github `synthwave-pixel/ultima5` (`:53-59`); the Mac usage strings naming Ultima V (`:89-92`); the Linux desktop entry (`:130-135`); AppImage `ultima5-sp-${arch}` (`:138`); the Flatpak metainfo path (`:141-145`); `repository` (`:161-163`). `version` `1.1.0` (`:4`). |
| `version.cjs` | Every build's version: `BUILD_VERSION`, else in Actions `<major.minor>.<GITHUB_RUN_NUMBER>`, else a dated pre-release; Android's version code the run number (`:6-28`). | The series from `package.json:4`. |
| `main.cjs` | The window, the `app://` scheme, Steam finding and launching, the single-instance lock, updates, the smoke hook. | `HOST = 'ultima5'` (`:72`), the window title `Ultima V Enhanced Edition` (`:550`), `steam-appinfo-3067520.bin` (`:411`), dialogs and messages naming Ultima V (`:343-347`, `:640`), the smoke test's `window.u5` (`:906`). The data folder is Electron's, named by `productName`. |
| `updates.cjs` | electron-updater and the release notice. | `OWNER`/`REPO` `synthwave-pixel`/`ultima5` (`:31-34`). |
| `scan.cjs` | The installer's Scan on the desktop: roots (beside the app, home, GOG's and the Linux launchers' folders, Steam's libraries), folders named like the game, searched for the marker file; reads the names the page asks for and `*.XMI`, one folder down. | Folder pattern `u5`/`ultima 5`/`ultima v` (`:10`); marker `DATA.OVL` (`:66-72`); `*.XMI` only (`:104`). |
| `steam.cjs`, `steamSetup.cjs`, `steamSaves.cjs`, `steamOptions.cjs`, `steamReport.cjs`, `launchCheck.cjs`, `appinfo.cjs`, `instanceMode.cjs` | Play from Steam (Windows launch line, Linux compatibility tool, macOS launch added to Steam's app cache), Cloud saves, macOS Sync, the report. | `APP_ID = '3067520'` (`steam.cjs:6`); saves under `ultima5-sp/<account>` (`steam.cjs:137`), one `SAVED.GAM` per key (`steamSaves.cjs:10`); `FLATPAK_ID`, `TOOL ultima5_sp`, `Ultima V Enhanced Edition`, `Ultima V SP.app`, `INSTALLDIR 'Ultima V'` (`steamSetup.cjs:17-24`); the launcher's bundle id `com.synthwavepixel.ultima5.steam` (`steamSetup.cjs:213`); the Mac launch entry's description (`appinfo.cjs:249`); about thirty messages naming Ultima V. |
| `steamArt.cjs`, `build/steam/*.png` | A Non-Steam shortcut's library art, set once and replaced only where the game put it (by hash, `steamArt.cjs:43-47`). | Ultima V's key art: Denis Loubet's 1988 box painting (`art/README.md`), EA's. |
| `metainfo.cjs`, `flatpak-repo.sh`, `flatpakUpdates.cjs` | The Flatpak's AppStream metainfo; the signed OSTree repository the site serves under `/flatpak/`; updates through Flatpak's portal. | `ID`, `SITE`, `REPO` (`metainfo.cjs:8-10`), name, summary, description, screenshot `.../ultima5/main/promo/features.jpg` (`:19-34`); repository title `Ultima V` (`flatpak-repo.sh:30`), `ultima5.flatpakrepo` and `ultima5.flatpakref`, `SuggestRemoteName=ultima5` (`:39-54`), default repository `synthwave-pixel/ultima5` (`:15`). |
| `macSigning.cjs` | Developer ID signing and the hardened runtime where the certificate is given, else ad hoc; marks a signed build `selfUpdate`. | Nothing of the game's: the identity is a secret. |
| `release-notes.cjs` | The release's notes: the root README's `### v<version>` section, if any. | The README. |
| `smoke.cjs`, `smoke-built.cjs` | Launch the development or the packaged app with `ULTIMA5_SMOKE`, screenshot once the game or the installer is up. | `ultima5-desktop` as the Linux executable (`smoke-built.cjs:17`); the hook looks for `window.u5` (`main.cjs:906`). |
| `portable.cjs` | The portable `.exe`'s data beside it. | `Ultima V Data` (`:13`). |
| `README.md` | The desktop app for developers. | Ultima V throughout. |

### 1.3 The Android app (`mobile/`, Capacitor 7)

| Part | What it names |
|---|---|
| `capacitor.config.json:2-3` | `appId` `com.synthwavepixel.ultima5`, `appName` `Ultima V`. |
| `android/app/build.gradle:4,7` | `namespace` and `applicationId` `com.synthwavepixel.ultima5`; version code and name from the workflow (`:10-12`). |
| `android/app/build.gradle:20-29` | Signing: the keystore in `ANDROID_KEYSTORE_FILE` (from the secrets), else the committed `mobile/sideload.keystore` with its password in the file (`mobile/README.md` "Signing"). |
| `android/app/src/main/res/values/strings.xml:3-6` | `app_name`, `title_activity_main` `Ultima V`; `package_name`, `custom_url_scheme`. |
| `android/app/src/main/java/com/synthwavepixel/ultima5/` | `MainActivity.java`, `GameFolderPlugin.java` (the folder picker reads the names asked for and `*.XMI`, four folders down, `:114`). |
| `apk.cjs:23` | `dist/Ultima-V-<version>-android.apk`. |
| `README.md` | Ultima V throughout; Obtainium's source `synthwave-pixel/ultima5` (`:54`). |

### 1.4 What a release publishes

- **A GitHub Release** `v<version>` on this repository (`desktop.yml:298`): the dmg and zip, the NSIS installer and
  portable `.exe`, the AppImage and `.flatpak`, the APK, `latest*.yml` and blockmaps. Notes from the README's changelog
  section, else a warning and GitHub's compare link (`desktop.yml:23-28`).
- **The site** on GitHub Pages at `https://<owner>.github.io/<repo>/` (`pages.yml:5`), deployed only by a release
  (`desktop.yml:214`) or the redeploy, with the Flatpak repository under `/flatpak/` when the signing key is set.
- **What players read**: `README.md` (banner `docs/banner.png`, installation per platform with links to
  `github.io/ultima5`, `releases/latest`, the AppImage's permanent link, the `.flatpakref`, the Obtainium link carrying the
  app id; "New to Ultima V?", "Played it in 1988?", design notes, credits); `docs/steam.md`, `docs/advanced.md`,
  `docs/install.md`, `docs/features.md`; `promo/` (the README's and the metainfo's pictures); `showcase/` (thirteen
  Ultima V saves, made by `web/tools/saves/showcase.ts`); `art/` (the key art); the in-game links (Report an issue,
  `web/src/game/steamMenu.ts:23`, and the update notice, `web/src/ui/updates.ts:68`, both from `brand.ts` `REPO`).
- **Docs that describe releasing**: `docs/developer-notes.md` "Builds and releases" (`:272-284`), `desktop/README.md`
  (`:44-128`), `mobile/README.md` ("Signing", "Versions").

## 2. What step 2 changed, and what still says Ultima V

### 2.1 Done in step 2 (the web game)

- `web/src/brand.ts:14-31`: `GAME_ID 'ultima4'` (every storage key, the save's tag, the database: a player of both on
  one origin keeps two games apart), `GAME_NAME 'Ultima IV'`, `GAME_TITLE`, GOG's 4+5+6 link, `REPO
  'synthwave-pixel/ultima4'`. This seam is ultima5's own (it came down from upstream), so the update notice, Report an
  issue and the shared screens already say Ultima IV and point at ultima4.
- `web/index.html:6-19`: `Ultima IV Enhanced Edition`, the description and Open Graph tags, `og:url
  https://synthwave-pixel.github.io/ultima4/`; no picture (`share.jpg` is Ultima V's box).
- `web/vite.config.ts:143-145`: the PWA's name and description; Ultima V's music left out of the build
  (`withoutUltima5Music`, `:133`); Ultima IV's music cached as `u4music` (`:201-209`).
- The web side of Steam already names the game by `GAME_NAME` (`web/src/game/steamMenu.ts:198`, `:278`: "Ultima IV
  Enhanced Edition" as the compatibility tool) - while the desktop side writes the tool as "Ultima V Enhanced Edition"
  (`desktop/steamSetup.cjs:21`), so today the menu would tell a player to choose a tool that is not there.

### 2.2 Still Ultima V's

Every identifier in sections 1.1-1.3, and:

| What | Where | Ultima IV wants |
|---|---|---|
| App id (desktop, Mac bundle, Windows installer's key, Flatpak, Android) | `desktop/package.json:25`, `metainfo.cjs:8`, `steamSetup.cjs:17`, `capacitor.config.json:2`, `build.gradle:7`, `strings.xml:5-6` | `com.synthwavepixel.ultima4` (the spec's "new app id") |
| Product name, window title, edition | `desktop/package.json:3,26,132`, `main.cjs:550`, `appinfo.cjs:249`, `steamSetup.cjs:21`, `strings.xml:3-4`, `capacitor.config.json:3` | `Ultima IV`, `Ultima IV Enhanced Edition <version>` (as `index.html:6`) |
| Artifacts | `package.json:27,114,117,138`, `apk.cjs:23`, `desktop.yml:156,207,251,287` | `Ultima-IV-...`, `ultima4-sp-x86_64.AppImage`, `ultima4-*` |
| Updates and the release's home | `package.json:53-59,161-163`, `updates.cjs:32` | `synthwave-pixel/ultima4` |
| The site | `desktop.yml:235,264`, `pages.yml:47,70`, `metainfo.cjs:9` | `/ultima4/`, `https://synthwave-pixel.github.io/ultima4` |
| Flatpak repository | `flatpak-repo.sh:15,30,39-54` | title, `ultima4.flatpakrepo`/`.flatpakref`, remote `ultima4` |
| Steam | `steam.cjs:6,137`, `steamSetup.cjs:18-24,213`, `steamSaves.cjs:10`, `main.cjs:411` | app 3067510, install folder `Ultima IV`, `ultima4_sp`, `Ultima IV SP.app`, `ultima4-sp/`, a `.SAV` file name (section 4.2) |
| The scan | `scan.cjs:10,66` | folders named like `u4`/`Ultima 4`/`Ultima IV`, marker `AVATAR.EXE` (section 4.1) |
| Icons | `web/tools/icons.mjs:1-11` (the ankh "in the chrome of the box's 'Ultima V' lettering"), its outputs in `web/public/`, `desktop/build/icons/`, the Android `mipmap-*` | Ultima IV's own tile (decision 4); today both apps would look the same on a launcher |
| Key art, library art, boot screen, link card | `art/`, `desktop/build/steam/`, `web/public/boot.jpg`, `share.jpg`, `docs/banner.png` | Ultima IV's (decision 4); Ultima IV's own box art may not be used (the spec's anti-goals) |
| Store and player text | `metainfo.cjs:19-34`, `flatpak-repo.sh:41-45`, `package.json:5,89-92`, the desktop's messages | Ultima IV's words |
| Player docs | `README.md`, `docs/steam.md`, `docs/advanced.md`, `docs/install.md`, `desktop/README.md`, `mobile/README.md`, `showcase/`, `promo/` | section 2.5 |
| Internal only (no player sees them) | `u5native` (the page's bridge), `ULTIMA5_SMOKE`, `HOST 'ultima5'` once the data folder is Ultima IV's, the Java package | may stay, to keep merges quiet |

### 2.3 The version and the tags

The clone holds 74 tags, `v1.1.7` to `v1.1.240`, all Ultima V's releases, fetched with the `ultima5` remote
(`v1.1.240` is an ancestor of `a77be1c`); ultima5's GitHub has 75 (to `v1.1.241`), ultima4's GitHub none. The version
is the series in `desktop/package.json:4` (`1.1.0`) with `desktop.yml`'s run number as the patch, and that workflow
has never run on ultima4, so its first build would be `1.1.1`, and its seventh `v1.1.7`, a tag this clone already
has on Ultima V's commit; every later `git fetch ultima5` brings more. Android's version code is the run number too:
with a new app id it starts fresh, as it should. Decision 2.

### 2.4 The site and its address

`https://synthwave-pixel.github.io/ultima4/`, as `index.html:19` already says; the workflows still build for
`/ultima5/`. It shares its origin with Ultima V's site, which is what `brand.ts`'s `GAME_ID` is for (storage keys and
the database apart); the service workers' scopes differ by path. Two small things: the U4 build still declares a
runtime cache named `music` (`web/vite.config.ts:195`) for Ultima V's tunes it no longer carries, a name Ultima V's site
uses on the same origin (harmless while U4 never fetches `/music/`, tidier gone); and the production build still takes
Ultima V's test pages as inputs (`vite.config.ts:224-236`) and Ultima V's period sheets from `public/graphics/`, weight
only.

### 2.5 What Ultima IV's players read

Nothing of their own yet. `docs/features.md` is Ultima V's and stays Ultima V's (the brief). What a U4 player needs,
in the order the README gives it: what this is (a new engine for the player's own MS-DOS Ultima IV, GOG v1.01 or
Steam's, the six v1.01 fixes applied to Steam's copy); installation per platform (the same checklists, U4's links and
names, "Own it on Steam?" for 3067510); "New to Ultima IV?"; "Played it in 1985?" (the looks, the Upgrade's VGA and
music, the fixes in `docs/fixing-1985.md`, the rules modes); credits (u4-decompiled, u4remasteredA2, jtauber, the
Upgrade's music, the Apple II and C64 sheets under the owner's exception); and a changelog with a `### v<version>`
section per release for `release-notes.cjs`. Then a Steam page for Ultima IV (EA's rule is `*.SAV`, the saves folder,
the same three systems), and either Ultima IV copies of `docs/advanced.md` and `docs/install.md` or those two made
game-neutral upstream. A feature list for Ultima IV can be a README section first; a `docs/u4-features.md` later.
`showcase/` is optional (Ultima IV saves at its sights, a new tool beside `web/tools/saves/`). Decision 5.

## 3. What depends on the owner or an outside account

### 3.1 GitHub (read 2026-11-21)

| Item | State | Needed |
|---|---|---|
| Visibility | synthwave-pixel/ultima4 is **private**; ultima5 public; ultima4-gamedata private | Public for players (decision 1). |
| `GAMEDATA_TOKEN` | **Set** (2026-11-18) on ultima4, and on ultima5 | Nothing more. |
| CI on main | Checks run 44977548243 on `a77be1c`: **success**, both gamedata checkouts, `npm test` 431 files, `npm run test:u4` 130 files, the build. The last 15 runs: 13 passed, 2 cancelled by newer pushes. | Nothing. |
| Pages | **Not enabled** (`GET /repos/.../pages` 404); ultima5's is enabled, built by workflow | Settings > Pages > Source: GitHub Actions (on a private repository Pages needs a paid plan, and the site is public anyway). |
| Release workflow | `Desktop and Android builds` active, **never run**; no `release` branch; no releases; no tags on GitHub | The owner's runs and pushes (13f, 13g). |
| Mac signing secrets | **Set** on ultima4 (2026-11-18): `MACOS_CERTIFICATE_BASE64`, `MACOS_CERTIFICATE_PASSWORD`, `MACOS_SIGNING_IDENTITY`, `APPLE_ID`, `APPLE_APP_PASSWORD`, `APPLE_TEAM_ID` | Nothing; one Developer ID certificate signs any bundle id. Confirmed only by the first published build's `spctl` check (`desktop.yml:138-144`). |
| Flatpak signing | **Missing** on ultima4 (`FLATPAK_GPG_KEY`, `FLATPAK_GPG_KEY_ID` are on ultima5 only) | Without them the site goes without its Flatpak repository (`desktop.yml:240-247`), and the README's Flatpak install links would be dead. Decision 6. |
| Android release key | Not set on either repository (Ultima V signs with the committed sideload key) | Optional (decision 7). |
| Windows signing | None on either (Ultima V ships unsigned, `desktop.yml:28-29`, `docs/advanced.md`) | Optional (decision 7). |

### 3.2 Steam: what is EA's, what is the repository's, what is the owner's

| | App 3067510 (Ultima IV) | App 3067520 (Ultima V), for comparison |
|---|---|---|
| Publisher | Electronic Arts | Electronic Arts |
| Depots | 3067511 (Windows), public build 25400345 | 3067521 |
| Platforms (public) | `windows` | `windows` |
| Launch | `DOSBOX\Ultima IV.exe`, no OS config | `DOSBOX\Ultima V.exe` |
| Cloud rules (public) | `*.SAV`, root `gameinstall`, path empty, recursive, Windows | `SAVED.GAM` and `PARTY.SAV`, recursive, Windows |
| On the developer's Mac's cache | `oslist windows,macos` (edited during step 1's check that the appmanifest trick fetches the depot on a Mac, `docs/u4-port-analysis.md:16`), no macOS launch, the rule still Windows alone: `isMacPatched` false | Patched: the `Ultima V SP` launch, MacOS on both rules |
| Installed | `steamapps/common/Ultima IV/`, the game files at its root beside the DOS game's own `PARTY.SAV`, `MONSTERS.SAV`, `OUTMONST.SAV`, `DNGMAP.SAV` | `steamapps/common/Ultima V/` with `Ultima V SP.app` and `ultima5-sp/` |

- **Set in Steamworks** (by EA, read-only to everyone else): the depot, the launch, the platforms, the cloud rule.
  The owner has no partner access to either app and the spec needs none ("Using Valve's Steamworks library ... would use
  EA's app id" is a non-goal, `docs/superpowers/specs/2026-11-05-steam-release-design.md:49`).
- **Set by the repository, on the player's machine, when the player turns it on**: Windows, a launch line pasted into
  Launch Options; Linux, the compatibility tool in `compatibilitytools.d`; macOS, an `appmanifest_3067510.acf` written
  with Steam closed so Steam fetches the Windows depot, and Steam's app cache edited to add `macos`, the launcher as the
  macOS launch and MacOS on the cloud rule (`desktop/appinfo.cjs:213-266`, `steamSetup.cjs`); Cloud saves under
  `<game folder>/ultima4-sp/<account>/`. That is what step 13's "its Mac launch, Cloud on `*.SAV`" means.
- **`steamcmd`**: nothing to upload. A Steam product of the owner's own would be a new app (Steam Direct, its own
  review and fee), outside the spec.
- **What only the owner can test**: Play from Steam on Windows and on a Steam Deck (Ultima V's are tested; Ultima IV's
  names and save file differ). The Mac route can be checked on this Mac, where Ultima IV is installed in Steam.

### 3.3 Flatpak

Ultima V's Flatpak is self-hosted: a signed OSTree repository on its Pages site, made by `desktop/flatpak-repo.sh` each
release, installed from a `.flatpakref` and updated through the portal (`docs/flatpak-updates.md`). It is not on Flathub.
For Ultima IV the same needs only the two secrets on ultima4 and the names in section 2.2 - above all
`SuggestRemoteName=ultima4` (`flatpak-repo.sh:54`): under `ultima5` a player's Ultima IV `.flatpakref` would re-point
the remote their Ultima V comes from. Flathub would mean a public manifest repository, Flathub's review, and its rules
for an engine that needs the player's game files (decision 6).

### 3.4 Android distribution

Ultima V: the APK on each GitHub Release, sideloaded or kept up by Obtainium, signed with the committed sideload key
(`mobile/README.md`). No Google Play. For Ultima IV the same needs nothing from the owner but the new id. Google Play
would need a developer account, a release key under Play App Signing, a listing, and Play's target-API rule, which
rises each year and may already require API 36, which `mobile/README.md` ("What the app does", last paragraph) says
would cost the Back mapping and the landscape lock on tablets (decision 7).

## 4. What Ultima IV needs that Ultima V's machinery does not do

### 4.1 Finding the player's copy

- **The marker and the folder names.** `desktop/scan.cjs` finds a copy only in folders named like Ultima V
  (`:10`) holding `DATA.OVL` (`:66`). Ultima IV's: `AVATAR.EXE` (the spec's one file that must be the known one,
  `web/src/u4/install/spec.ts:166-167`), in folders named like `u4`, `ultima4`, `Ultima 4`, `Ultima IV` (with a
  trademark sign or more after, as Ultima V's pattern allows; and not matching `Ultima V`'s or `Ultima VI`'s). Steam's
  folder is `Ultima IV` (the manifest's `installdir`); GOG's zip unpacks to `ultima4/`. GOG's Windows and Mac install
  folder names, and how deep a GOG Mac app keeps the DOS files, should be checked against a real GOG install before
  13b's tests pin them (the scan searches four levels below a named folder).
- **The Upgrade's files.** Ultima IV keeps the Upgrade's `.EGA`, `.VGA`, `.PAL` and `.XMI` from a folder named
  `upgrade` (`spec.ts:160-170`), and the dev server's scan was widened for them (`web/vite.config.ts:47-49`). The
  desktop scan reads only the names asked for and `*.XMI` (`scan.cjs:104`), and Android's picker the same
  (`GameFolderPlugin.java:114`): a desktop or Android install would lose the Upgrade's VGA look and keep only the files
  that share a required name. The page should say what else to read (a pattern beside the names), in both bridges.
- **Steam's copy.** The desktop takes the game's files from Steam's folder once, when it has none
  (`docs/superpowers/specs/2026-11-05-steam-release-design.md` "Goals"); with app 3067510 and the `Ultima IV` folder
  that is Steam's v1.00 data, which `loadU4Data` already brings to v1.01 (`web/src/u4/main.ts:5`). The spec's file list
  leaves out the `.SAV` files (`spec.ts:7`), so the DOS game's saves in the root are never read.

### 4.2 Steam's saves as `*.SAV`

Ultima V's Cloud saves are one file per storage key, `<key>/SAVED.GAM`, named so because EA's rule syncs `SAVED.GAM`
(`steamSaves.cjs:1-3`). Ultima IV's rule is `*.SAV`, recursive from the game's folder: the file name must end `.SAV`,
must not be one of the DOS game's own (`PARTY.SAV`, `MONSTERS.SAV`, `OUTMONST.SAV`, `DNGMAP.SAV`), and must stay inside
`ultima4-sp/`, never the root, where the DOS game's saves are and are synced too (Ultima V's anti-goal: never damage
EA's saves, `steam-release-design.md:59`). macOS Sync's fix adds MacOS to every rule (`appinfo.cjs:262-281`); for
Ultima IV that one rule also covers the DOS game's saves, which is harmless (they reach a Mac's Steam, as on Windows).

### 4.3 The Mac launch for a Windows-only app

The same as Ultima V's case (EA's 3067520 is Windows-only too, and its patch is proven on this Mac): `macPatch` adds
`macos`, gives the bare DOSBox launch a Windows config and adds the launcher. Only the names differ - the launcher
(`Ultima IV SP.app`, or a name without the "SP" history: Ultima IV has no earlier setup to find again,
`steamSetup.cjs:19-20`), its bundle id, the description, the kept original (`main.cjs:411` hard-codes
`steam-appinfo-3067520.bin` rather than using `APP_ID`).

### 4.4 The player supplies the game: what the packages must not carry

The packages carry no game file today: the build jobs check out without gamedata (`desktop.yml:86`, `:225`), and CI
deletes its copy before building (`ci.yml:78`); `gamedata/` is ignored and its history has only its README. What the
Ultima IV build does carry, all within the spec: Ultima V-derived art baked into sheets, the Upgrade's music rendered
(`public/u4music`, 29 MB), the Apple II and C64 sheets under the owner's exception of 2026-11-19, and Ultima V's font
symbols (`public/graphics/u4-fonts.json`, from Ultima V's `IBM.CH` and `RUNES.CH`, `web/tools/art/u4fonts.ts`). A
release check worth adding (13b): the built `web/dist` and the desktop `app/` compared byte for byte against every file
in `gamedata/ultima4` and `gamedata/steam-ultima4`, as Ultima V's public export was checked; no match allowed.

### 4.5 Smaller

- The smoke test passes when `window.u5` or the installer is up (`main.cjs:906`); Ultima IV sets `window.u4`
  (`web/src/u4/main.ts:103`), so with a copy installed the built app would be reported "NOT running" after 30 s. In CI
  there is no copy and the installer passes it.
- The Linux executable is looked for as `ultima5-desktop` (`smoke-built.cjs:17`), from `package.json`'s `name`.
- Report an issue and the update notice point at ultima4 already (`brand.ts`); both need the repository public.

## 5. Shared files: what goes to ultima5 first

The merge discipline: everything outside `web/src/u4`, `web/tests/u4`, `docs`, `web/tools/sim`, `web/tools/pilot/u4`
and new Ultima IV files is ultima5's, and changes upstream first. Step 13 touches almost nothing but shared files.
Upstream churn, last 30 days of ultima5/main: `desktop/` 57 commits (`desktop/package.json` 9), `README.md` 18,
`.github/workflows/` 9, `docs/steam.md` 4, `mobile/` 0. ultima5/main is 5 commits ahead of this repository's last merge.

| Change | Files | Where it goes |
|---|---|---|
| **A desktop brand**: one module (`desktop/brand.cjs`) holding the game's id, names, edition, app id, Flatpak id, repository, site, Steam app id and install folder, launcher and tool names, saves folder and save file name, the scan's folder pattern and marker; every desktop module reads it; `dist.cjs` fills `package.json`'s `build` fields from it (appId, productName, artifact names, publish, the Flatpak metainfo path, the Linux entry, the Mac usage strings); messages say its name | `desktop/*.cjs`, `desktop/package.json`, `flatpak-repo.sh` | **ultima5 PR**, Ultima V's values unchanged and pinned by its tests |
| The desktop tests read the brand's values instead of literals (13 files pin `3067520`, `Ultima V`, `ultima5-sp` or the app id: `web/tests/appinfo`, `desktopPortable`, `desktopUpdates`, `desktopScan`, `flatpakUpdates`, `launchCheck`, `steamReport`, `steamMenu`, `steamSetup`, `steamFind`, `steamOptions`, `steamSaves`, `brand.ultima5`) | `web/tests/*.test.ts` | **ultima5 PR** (same) |
| The scan's extra files: the page passes a pattern beside the names (Ultima V: `*.XMI`; Ultima IV: the Upgrade's folder) | `web/src/install/sources.ts`, `desktop/scan.cjs`, `desktop/preload.cjs`, `GameFolderPlugin.java` | **ultima5 PR** |
| The workflows' names from the repository (`VITE_BASE: /${{ github.event.repository.name }}/`, `SITE`, the artifact prefix) | `desktop.yml`, `pages.yml` | **ultima5 PR** (no change for Ultima V) |
| The smoke hook game-neutral (a running game says so on the page, whichever game) | `desktop/main.cjs`, `web/src/main.ts`, `web/src/u4/main.ts` | **ultima5 PR** for the shared side; the U4 line here |
| Android's id and name from one place (Gradle reading `capacitor.config.json`, or a property) | `mobile/android/app/build.gradle`, `strings.xml` | ultima5 PR, or a U4-only edit of four lines (mobile has not changed upstream in a month): decision 3 |
| **Ultima IV's values**: the brand's values, `capacitor.config.json`, the series in `desktop/package.json:4` | shared files, edited here | U4 edits (a line or two each; a conflict only where upstream edits the same line) |
| Ultima IV's icon colours, Steam art, boot and link card, banner, promo pictures | `web/tools/icons.mjs` (and its outputs), `web/tools/key-art.mjs`, `art/`, `desktop/build/`, `web/public/*.png|jpg`, `docs/banner.png`, `promo/`, Android `res/` | U4 replacements of shared files (binary conflicts resolved as ours when upstream redraws) |
| Ultima IV's README | `README.md` | U4 replacement; merged as ours (decision 5) |
| Ultima IV's Steam page, features, art brief, desktop tests of Ultima IV's values | `docs/u4-steam.md`, `docs/u4-features.md`, `docs/u4-key-art-brief.md`, `web/tests/u4/desktop*.test.ts` | **U4-only** new files |
| `docs/advanced.md`, `docs/install.md`, `docs/developer-notes.md` "Builds and releases", `desktop/README.md`, `mobile/README.md` | shared docs | game-neutral upstream where they only name the game; else U4 copies |
| `.github/workflows/ci.yml` | already diverged (both gamedata repositories) | U4 as it is |
| Dropping the `music` cache and Ultima V's test pages and sheets from the U4 build | `web/vite.config.ts`, `web/tools/dev/u4build.ts` | U4 (`vite.config.ts` already diverged); optional |

## 6. Risks

1. **A build out before the ids change.** Installed beside Ultima V it would share or replace it: the Windows
   installer's uninstall key (from the app id), the Mac bundle id and its preferences, the Flatpak ref and remote, the
   AppImage's file (and the compatibility tool pointing at it), the Android app (same id, same committed key: it
   installs over Ultima V whenever its version code is higher), the Electron data folder (one single-instance lock, one
   window state, one set of Steam options). Then the updater would fetch Ultima V. Mitigation: 13b's tests pin every
   id to Ultima IV's; the first build is a dev build the owner installs beside Ultima V before anything is published.
2. **A private repository.** electron-updater's GitHub provider, release downloads, the Flatpak metainfo's screenshot
   (a `raw.githubusercontent.com` URL), Obtainium and Report an issue all fail for players while ultima4 is private.
3. **Publishing the history.** Making ultima4 public publishes every commit: `docs/superpowers/` (50 plans and specs,
   which Ultima V's first public export left out), home-folder paths in two Ultima IV audits (and in files inherited
   from ultima5, already public there), the owner's personal account name in two inherited files, and Ultima IV's
   words quoted in tests and audits (short ones - a principle, a keyword - but the anti-goal is "Shipping Ultima IV's
   text"). The game's files were never committed (only `gamedata/README.md` in the history) and the guides live in the
   private gamedata repository. 13a checks this before the owner decides.
4. **Upstream churn.** Edits to `desktop/` without a seam would conflict at nearly every merge (57 upstream commits in
   a month); with the seam, a merge touches only lines Ultima IV never edits.
5. **Steam, EA's app.** EA refreshing 3067510 undoes the Mac patch (Ultima V handles it: "Invalid platform", put back
   at the next start with Steam closed); a save file name that does not end `.SAV` would never sync; one that is a DOS
   name, or written in the root, would damage EA's saves. Windows and the Deck are tested only on the owner's machines.
6. **Version and tags.** Section 2.3; a wrong series is fixed only by a new series, as releases cannot go back.
7. **Art and pictures.** Ultima V's key art is the 1988 box painting, EA's; Ultima IV's box art may not be used. A
   screenshot of a period look shows Ultima IV's own tiles and lettering; a Remastered screenshot shows art the spec
   allows but may still show Ultima IV's words in the message panel. Decision 4.
8. **The Upgrade's VGA look** missing from desktop and Android installs (section 4.1) until the scan seam lands.
9. **The shared origin.** Ultima IV's first deploy beside Ultima V's at `synthwave-pixel.github.io`: separate by key
   prefix and service-worker scope, but checked in a browser that has played Ultima V before it is called safe.
10. **Google Play's target API**, if Play is chosen (section 3.4).

## 7. Proposed split

Each ends testable. Sizes: S a few tasks, M a plan of 5-8 tasks, L a large plan. "Here" is what a session in this
repository can do; "owner" is what only the owner can.

1. **13a, ready to be public (S).** Merge ultima5/main. A publication check over the tree and the history: no game
   file byte-identical to `gamedata/ultima4`, `steam-ultima4` or the gamedata zips; no home-folder path or personal name
   in Ultima IV's own files; a list of Ultima IV text quoted in tests and docs, for the owner's ruling; the walkthroughs
   absent. *Here*: the check and its report (a script in `web/tools/`, U4-only). *Owner*: decision 1 on its findings.
   Test: the script runs clean or its findings are ruled on.
2. **13b-up, the seams in ultima5 (L).** Section 5's ultima5 rows as one PR (or two: desktop and tests; workflows,
   scan pattern and smoke hook): `desktop/brand.cjs`, `dist.cjs` filling `package.json`, every message by the brand's
   name, the tests reading the brand, the scan's pattern, the workflows' names, the smoke hook. Ultima V byte-identical
   in behaviour and artifacts. *Here*: written in an ultima5 worktree, its checks green. *Owner*: review and merge
   upstream. Test: ultima5's checks, and a dev build of Ultima V with the same file names and ids as `v1.1.241`.
3. **13b, Ultima IV's identity (M).** Merge the seams; Ultima IV's values (section 2.2's right column, decision 2's
   series); Android's id and name (decision 3); the scan's marker, folder names and the Upgrade's pattern; the Steam
   constants and the `.SAV` file name; the packages-carry-no-game-file check; `web/tests/u4/desktop*.test.ts` pinning
   every Ultima IV id, name and path, and that none is Ultima V's. *Here*: all of it, and on this Mac `npm run
   dist:mac`, `smoke-built`, and Scan finding the GOG copy and Steam's. Test: the full checks; an unsigned local
   `Ultima IV.app` with `com.synthwavepixel.ultima4` that installs Steam's copy and plays.
4. **13c, Steam for Ultima IV (M).** Play from Steam and Cloud saves against 3067510 on this Mac (the appmanifest,
   the cache patch with the Ultima IV launcher, Play starting the engine, a save landing as `ultima4-sp/<account>/.../
   *.SAV`, macOS Sync's rule); `docs/u4-steam.md`. *Here*: the Mac, with the owner's leave to quit and edit this Mac's
   Steam. *Owner*: Windows's launch line and a Deck's compatibility tool, from a 13f dev build. Test: the Steam tests
   headless; the Mac by hand; the owner's two reports from Copy report.
5. **13d, the look of it and the words (M).** The icon (decision 4), the Steam library art, the boot screen and link
   card, the banner, promo pictures, the metainfo's and Flatpak repository's text; the README (decision 5) with its
   `### v<version>` section; the shared docs game-neutral upstream or U4 copies. *Here*: the tools' runs and the
   writing. *Owner*: the art's direction and approval. Test: format check, every link in the README resolving to an
   Ultima IV page or file, `appstreamcli validate` on the metainfo.
6. **13e, the accounts (S, owner).** Decision 1 carried out; Pages' source set to GitHub Actions; `FLATPAK_GPG_KEY`
   and `FLATPAK_GPG_KEY_ID` on ultima4 (decision 6); an Android release key and Windows signing only if decision 7 says
   so; the clone's Ultima V tags (decision 2). Test: `gh` shows Pages enabled and the secrets' names.
7. **13f, dev builds and a pre-release (S).** *Owner*: Desktop and Android builds, kind `dev-builds`, then
   `prerelease`. *Here*: reading the artifacts (names, ids, version), installing the Mac build beside Ultima V's.
   *Owner*: Windows, Linux AppImage and Flatpak, Android, beside Ultima V's, and the Steam checks of 13c. Test: every
   build starts, sits beside Ultima V without touching it, and offers no Ultima V update.
8. **13g, the release (S).** *Owner*: `git push origin main:release`. Then *here*: the site at `/ultima4/` plays (a
   browser that has Ultima V's site keeps both games), the `.flatpakref` installs, the AppImage's permanent link
   resolves, Obtainium's link names `com.synthwavepixel.ultima4`; the next release updates the first (desktop
   auto-update, Flatpak, the notice on Android). Test: the release's files and the site, by hand; a second release
   updating the first.

13a and 13b-up can run together; 13c and 13d after 13b; 13e any time before 13f.

## 8. Decisions for the owner

1. **Where Ultima IV is public.** (a) Make synthwave-pixel/ultima4 public with its history, after 13a's check: one
   repository for the code, the releases, the issues and Pages, and `git merge ultima5/main` goes on as now; (b) a clean
   export to a new public repository, as Ultima V's first release was (fresh history, `docs/superpowers/` left out),
   this one staying the private working copy: each release exported again, and the public copy cannot merge from
   ultima5 itself; (c) this repository stays private and a release-only public repository carries the releases and the
   site (the workflows publish across with a token; the updater, Pages and the issues point there). (a) is the simplest
   and keeps the fork's merges cheap, at the cost of publishing everything committed; (b) publishes the least but makes
   every release a hand export; (c) keeps the source private but splits the project in two. *Recommended: (a)*, after
   13a, rewriting nothing: what 13a finds is fixed in new commits or ruled acceptable.
2. **The version.** (a) A `1.0` series (`desktop/package.json` `1.0.0`): releases `v1.0.<run>`, a name no Ultima V tag
   has; (b) a `0.9` series until the owner calls it finished, then `1.0`; (c) keep `1.1`, colliding with Ultima V's tag
   names in this clone (section 2.3). With (a) or (b), the clone's 74 Ultima V tags deleted locally and the `ultima5`
   remote set to fetch no tags, so they never meet Ultima IV's. *Recommended: (a)*, the first published build a
   pre-release, the first full release when 13f's checks pass on every platform.
3. **How the desktop and Android ids change.** (a) Seams upstream first (section 5's ultima5 rows; Ultima V
   unchanged), Ultima IV then edits values only; (b) edit the shared files here directly: quickest now, a conflict at
   most merges after (`desktop/` changes almost daily upstream); (c) rewrite the ids at build time in Ultima IV's
   workflow (a script over `package.json`, Gradle and the sources): no shared edits, but what is tested is not what is
   built. For Android alone, (b) is cheap (four lines, a folder that has not changed upstream in a month).
   *Recommended: (a) for the desktop, the tests, the scan and the workflows; (b) for Android's four lines*, keeping its
   Java package as it is.
4. **The icon and the key art.** (a) Original art for Ultima IV now: a brief like `docs/key-art-brief.md` (the ankh is
   Ultima IV's own emblem; the title in a lettering of the port's), drawn by the art tool, before the first release; (b)
   for the first release, the ankh icon in Ultima IV's own colours, and the library art, boot screen, banner and promo
   pictures made from the port's Remastered screens (art the spec allows), with no Ultima IV words in frame; original
   key art later; (c) Ultima V's art meanwhile. Ultima IV's box art is out under every option. (c) makes the two apps
   indistinguishable on a launcher and in Steam; (a) holds the release for the art. *Recommended: (b)*, and a key-art
   brief for Ultima IV as its own piece after.
5. **The player's documents.** (a) Ultima IV's own `README.md` in place of Ultima V's, kept on merges as ours (a
   `.gitattributes` merge driver), and new `docs/u4-*.md` pages (Steam, features); the shared `advanced.md` and
   `install.md` made game-neutral upstream; (b) the README a short Ultima IV page linking `docs/u4-*.md`, everything
   else as (a); (c) Ultima V's documents left and Ultima IV's added beside them. (c) greets a visitor with Ultima V.
   *Recommended: (a)*; `docs/features.md`, `fixing-1988.md` and the other Ultima V pages stay as they are, unlinked from
   Ultima IV's README.
6. **The Flatpak.** (a) Self-hosted on ultima4's Pages as Ultima V's, signed with the key Ultima V uses (the owner adds
   the same two secrets to ultima4); (b) self-hosted, with a new key for Ultima IV; (c) Flathub. (a) is one key to keep;
   (b) keeps a leaked key to one game; (c) is a store listing and a review for an engine that needs the player's files.
   *Recommended: (a)*; each game is its own remote, so one key serves both.
7. **Android and Windows signing.** (a) As Ultima V: the APK sideloaded and kept up by Obtainium, signed with the
   committed sideload key; Windows unsigned, its warning documented; (b) a release key for Android in the secrets
   (still sideloaded); (c) Google Play, and a Windows signing certificate. *Recommended: (a)*: the same as Ultima V, and
   nothing for the owner to buy or keep.
8. **Steam in the first release.** (a) As Ultima V's: finding Steam's copy always, and Play from Steam, Cloud saves and
   macOS Sync as beta options, off until turned on, on all three systems; (b) finding Steam's copy and the Non-Steam
   shortcut only, the Play options when the owner has tried Windows and a Deck. *Recommended: (a)*, if 13c's Mac check
   passes; the code is Ultima V's, already in players' hands, and only its names differ.

## 9. My calls

- Names: product `Ultima IV`, window `Ultima IV Enhanced Edition <version>` (as `index.html`), ids
  `com.synthwavepixel.ultima4` everywhere (Flatpak, Mac, Windows, Android), the Mac launcher's bundle id
  `com.synthwavepixel.ultima4.steam`, AppImage `ultima4-sp-x86_64.AppImage` (no version, as Ultima V's, for the
  compatibility tool), Steam tool `ultima4_sp` named `Ultima IV Enhanced Edition`, saves folder `ultima4-sp`, the save
  file `GAME.SAV` (ends `.SAV`, no DOS game's name), Flatpak remote `ultima4`.
- The internal names no player sees (`u5native`, `ULTIMA5_SMOKE`, the Java package, `app://` host once the data folder
  is Ultima IV's) stay, to keep merges quiet.
- No Ultima IV file, text or picture in any package or document; the packages compared against the game's files in
  13b, every release.
- Nothing published, pushed, tagged or triggered by a session: the owner's runs and pushes only, as in this audit.

## 10. The owner's answers (2026-11-22)

- **Section 8's eight recommendations taken**, with one change to decision 1: the repository stays private until the
  owner has tested the builds; 13a's check is done (`docs/u4-publish-check.md`) and its rulings wait for that.
- **13b done** (`com.synthwavepixel.ultima4`, the 1.0 series, Steam's 3067510 and `GAME.SAV`, the scan by
  `AVATAR.EXE` with the Upgrade's files): an unsigned Mac build found and installed Steam's copy and played, Ultima V's
  data folder and Steam's files untouched.
- **Later: Steam on a real client (13c, the owner's).** Not tested yet, and to examine later: Play from Steam against
  3067510 (the appmanifest and cache patch, the Ultima IV launcher, Play starting the engine), Cloud saves (a save
  landing as `ultima4-sp/<account>/.../GAME.SAV` and syncing under EA's `*.SAV` rule), macOS Sync, Windows's launch
  line and a Steam Deck's compatibility tool; then `docs/u4-steam.md`. Each edits the player's Steam, so it waits for
  the owner's leave. Until then decision 8's Play options stay off by default, as Ultima V's are.
- **13d's art approved (2026-11-22)** as built: the ankh icon in Ultima IV's colours, and the Steam library art, link
  card, banner and promo from the port's Remastered screens with the title in the port's own lettering.
