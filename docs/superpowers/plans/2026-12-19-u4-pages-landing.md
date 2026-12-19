# The Pages landing page - Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** A landing page on the GitHub Pages build only, the game booting as today everywhere else.

**Spec:** `docs/superpowers/specs/2026-12-19-u4-pages-landing-design.md`

**Architecture:** `web/src/landing/` holds the boot module (`boot.ts`), the pure logic (`landing.ts`: the boot decision, the platform, the links), the page (`page.ts` + `landing.css`) and its images. A Vite plugin in `web/vite.config.ts`, active only with `VITE_LANDING=1`, swaps `index.html`'s game script for `boot.ts` and sets the manifest's `start_url`.

## Global Constraints

- Builds without `VITE_LANDING` emit `index.html` and the manifest exactly as today.
- No game module loads while the landing shows.
- Plain copy from the approved mockup; no Ultima IV text.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; no push.

## Review Focus

1. An installed app on iOS (navigator.standalone) never shows the landing.
2. `?play=` with any value, or `?play` alone, starts the game.
3. The base path (`/ultima4/`) in every link, font and image.
4. A redeploy of an older release tag still builds (no version → releases page).
5. The service worker's navigation fallback serves the landing page offline.

### Task 1: The logic, tested

`web/src/landing/landing.ts`: `shouldLand(search: string, standalone: boolean): boolean`, `platformOf(ua: string, touchPoints: number): Platform`, `downloads(version: string | undefined, base: string): Record<Platform, Download>`. Tests in `web/tests/landing.test.ts` (test:nodata).

### Task 2: The page and the boot

`boot.ts`: `shouldLand(location.search, standalone())` → `page.ts` renders, else `import('../u4/main.ts')`. `page.ts` builds the approved layout from data; `landing.css`; images under `web/src/landing/img/`.

### Task 3: The flag

Vite plugin (`transformIndexHtml`) and `start_url`; `desktop.yml` site job and `pages.yml` set `VITE_LANDING=1` and `VITE_RELEASE_VERSION`. README trademark wording.

### Task 4: Checks

Both builds compared; the page in the browser pane as Mac and phone; `?play` boots; full suites, lint, format.
