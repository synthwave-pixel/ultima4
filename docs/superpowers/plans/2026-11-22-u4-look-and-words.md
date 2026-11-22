# Ultima IV's look and words (step 13d) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every picture and page a player of Ultima IV's builds sees is Ultima IV's: the icon, Steam's library art, the boot
screen, the link card, the banner, the promo sheet, the metainfo's and Flatpak repository's words, the README and its
pages - with none of Ultima IV's own text or art.

**Architecture:** Two U4-only tools beside Ultima V's (which stay as they are, for merges): `web/tools/u4-icons.mjs`
draws the port's ankh (ankh.mjs's drawing) in Ultima IV's EGA colours to every size `icons.mjs` writes;
`web/tools/u4-key-art.mjs` puts the pieces together from Remastered screens captured from the running game
(`art/screens/`, committed, no words in frame) with the title in the port's own lettering. The README and
`docs/u4-*.md` are new writing; `advanced.md` and `install.md` go game-neutral in ultima5 and the same edit lands here.
A `.gitattributes` merge driver keeps Ultima IV's README and pictures on merges from ultima5.

**Tech Stack:** Node ESM tools (resvg-js, `web/tools/png.ts`), vitest, Playwright MCP for the captures.

**Spec:** `docs/u4-release-audit.md` section 7 item 5, section 8 decisions 4 and 5 (approved as recommended), section 10.

## Global Constraints

- Never ship Ultima IV's text or art: no box art, no original title lettering, no talk text, no sign lettering, no
  message panel in any picture; the period looks (Ultima IV's own tiles) are not pictured.
- The walkthrough guides stay private; no owner's personal details in files or commits.
- `docs/features.md`, `fixing-1988.md` and Ultima V's other pages are not edited and not linked from the README.
- Avoid `web/src/u4` and `docs/fixing-1985.md` (another builder's).
- Version series `1.0`: a release is `v1.0.<run>`; `desktop/release-notes.cjs` reads `### v<version>` (or
  `### v<version>, <date>`) up to the next heading.
- Play from Steam, Cloud saves and macOS Sync: beta and untested for Ultima IV (section 10).

## Review Focus

- A README link to a page that is still Ultima V's (developer-notes, steam.md, the controller picture): the link test
  refuses any linked page naming Ultima V.
- The release notes finding nothing: the test runs `releaseNotes` on the README's own `### v1.0.<n>` section.
- A picture at the wrong size for where it is used (Steam's 600x900, 920x430, 3840x1240, 1280x720; the PWA's 192/512;
  Android's densities): the art test reads every PNG's header.
- The metainfo invalid where `appstreamcli` is absent: a test checks its shape (ids, one `<p>` a paragraph, no markup in
  the words, a screenshot URL, a release).
- A merge from ultima5 bringing Ultima V's README back: `.gitattributes` names it `merge=keep-u4`, and the developer notes
  say the one-time `git config merge.keep-u4.driver ...` (a driver that keeps ours only in a merge of ultima5).

---

### Task 1: The icon

**Files:** Create `web/tools/u4-icons.mjs`; regenerate `web/public/icon.svg`, `pwa-192.png`, `pwa-512.png`,
`pwa-maskable-512.png`, `apple-touch-icon.png`, `desktop/build/icon.png`, `desktop/build/icons/*`, Android `mipmap-*`,
`drawable*/splash.png`; modify `mobile/android/app/src/main/res/values/ic_launcher_background.xml`. Test
`web/tests/u4/releaseArt.test.ts`.

- [ ] Test: every icon file at its size (PNG header), the ground colour in `ic_launcher_background.xml` is the U4
  ground, `icon.svg` carries the U4 gold and none of Ultima V's chrome stops (`#E4F5F7`, `#67CBEC`).
- [ ] Run, fail; write the tool (ankh.mjs's ankh, its colours swapped for EGA gold on EGA blue: `recolour(svg)`), run
  it; pass.

### Task 2: The captures and the key art

**Files:** Create `art/screens/*.png` (Remastered, Enhanced; the view only), `web/tools/u4-key-art.mjs`; regenerate
`desktop/build/steam/{capsule,wide,hero,logo}.png`, `web/public/boot.jpg`, `web/public/share.jpg`, `docs/banner.png`,
`promo/features.jpg`, `art/*.png`; rewrite `art/README.md`; modify `web/index.html` (og:image, large card). Test
`releaseArt.test.ts`.

- [ ] Captures with the Playwright MCP from `u4title.html?play&ux=standard&tiles=modern-pc`: Britannia round Lord
  British's castle as a mosaic of views (the party hidden, sight unblocked), the Avatar at the castle's gate, a town, a
  castle, a fight, a dungeon by torchlight and its map; a check in the page that no sign tile (0x60-0x79) is in frame.
- [ ] Test: Steam's four at 600x900, 920x430, 3840x1240, 1280x720; boot 1600x1000; share 1200x630; banner 1920x620;
  index.html's `og:image` is the share card at the U4 site.
- [ ] Tool: pixel mosaics at whole multiples (nearest), the title "Ultima IV", "Quest of the Avatar" and "1985 〜 2026"
  in ankh.mjs's chrome lettering recoloured gold; the hero with no words, the Avatar in Steam's safe zone.

### Task 3: The words

**Files:** Rewrite `README.md`; create `docs/u4-features.md`, `docs/u4-steam.md`; modify `desktop/brand.cjs` `about`;
`.gitattributes`; `docs/developer-notes.md` (the merge driver); `LICENSE` (names Ultima IV); `docs/advanced.md`,
`docs/install.md` (as the ultima5 PR); `web/vite.config.ts` (the nodata list takes `tests/u4/release*`). Test
`web/tests/u4/releaseDocs.test.ts`.

- [ ] Test: every README link resolves (a file that exists, a heading of the README, a page of Ultima IV's: no linked
  page names Ultima V; GitHub, Pages, Steam and Obtainium links name ultima4, 3067510 and `com.synthwavepixel.ultima4`);
  `releaseNotes('1.0.1', readme)` is not empty; the metainfo's shape; `.gitattributes` keeps the README ours.
- [ ] Run, fail; write; pass.

### Task 4: Upstream

- [ ] ultima5 worktree `neutral-docs` from origin/main: `advanced.md` and `install.md` with no game's names; push;
  one PR; not merged.

### Task 5: Checks and review

- [ ] lint, build, prettier, `npm test`, `test:nodata`, u4fuzz, the package check; a fresh review; fixes; commit.
