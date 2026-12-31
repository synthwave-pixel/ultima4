/**
 * page.ts
 *
 * The GitHub Pages landing page itself (the owner's approved concept, 2026-12-19: docs/superpowers/specs/
 * 2026-12-19-u4-pages-landing-design.md): the banner, the story, what's new, the eight looks and a dungeon fight on the
 * left; on the right the visitor's download, play in the browser, the other platforms, the note that a copy of the game
 * is needed, and the sibling games. Drawn in place of the game's canvas; nothing of the game is loaded.
 */

import './landing.css';
import { REPO, STORE } from '../brand.ts';
import { downloads, platformOf, type Platform } from './landing.ts';
import { registerSW } from 'virtual:pwa-register';

import banner from './img/banner.jpg';
import remastered from './img/remastered.jpg';
import pcEga from './img/pc-ega.jpg';
import upgradeVga from './img/upgrade-vga.jpg';
import c64 from './img/c64.jpg';
import pcCga from './img/pc-cga.jpg';
import appleColor from './img/apple-color.jpg';
import appleIIe from './img/apple-iie.jpg';
import appleIIc from './img/apple-iic.jpg';
import fight from './img/fight.jpg';

/** Each platform's name, its note, and its main button's words (the second choice's where it has one). */
const PLATFORMS: Record<Platform, { name: string; note: string; button: string; also?: string }> = {
  windows: {
    name: 'Windows',
    note: 'Windows 10 or 11. If SmartScreen stops it, choose More info, then Run anyway.',
    button: 'Download for Windows',
    also: 'Portable version',
  },
  mac: { name: 'macOS', note: 'Apple Silicon, macOS 13 or later.', button: 'Download for Mac' },
  linux: { name: 'Linux', note: '64-bit AppImage. Make it executable, then run it.', button: 'Download the AppImage' },
  steamos: { name: 'Steam Deck / SteamOS', note: 'Install it in Desktop Mode, then add it to Steam.', button: 'Install on SteamOS' },
  android: {
    name: 'Android',
    note: 'Android 8 or later. Open the APK and allow the install when Android asks.',
    button: 'Download for Android',
  },
  ios: {
    name: 'iPhone & iPad',
    note: 'Safari deletes your saves if you stay away for a week. To keep them, tap Share, then Add to Home Screen, and play from there.',
    button: 'Play on iPhone or iPad',
  },
  chromeos: {
    name: 'Chromebook',
    note: 'Runs in Chrome. The install button in the address bar makes it an app.',
    button: 'Play on your Chromebook',
  },
};

/** The order the other platforms are listed in. */
const ORDER: Platform[] = ['windows', 'mac', 'linux', 'steamos', 'android', 'ios'];

const LOOKS: [string, string][] = [
  [remastered, 'Remastered'],
  [pcEga, 'PC EGA'],
  [upgradeVga, 'Upgrade VGA'],
  [c64, 'Commodore 64'],
  [pcCga, 'PC CGA'],
  [appleColor, 'Apple II'],
  [appleIIe, 'Apple //e'],
  [appleIIc, 'Apple //c'],
];

const WHATS_NEW: [string, string][] = [
  ['Three sets of rules', 'Modern is the default and cuts most of the grinding. Story is easier still. Classic keeps the 1985 rules.'],
  ['Menus for commands', 'Press A or Enter to see what you can do where you are. If you miss the letter keys, turn on Classic input.'],
  ['A journal', "It keeps track of who told you what, and where. If you're stuck, it can tell you who to talk to next."],
  ['Virtue progress', "The journal shows how far you've come in each of the eight virtues."],
  ["1985's bugs fixed", 'Every rule was checked against the original PC and Apple II versions.'],
  ['Portable saves', 'Export a save to a text file (JSON) and import it to another platform to keep playing.'],
];

const GITHUB = `https://github.com/${REPO}`;
const DOC = (file: string): string => `${GITHUB}/blob/main/${file}`;

/** Find out more: the repository's pages a player would want, the issues, the atlas, and the videos. `base` is the site's path. */
const more = (base: string): [string, string, string][] => [
  ['Report an issue', `${GITHUB}/issues`, 'Bugs and suggestions, on GitHub.'],
  ['More information', DOC('README.md'), 'Install steps for each platform, controls and credits.'],
  ['The full list of changes', DOC('docs/u4-features.md'), "Every look, setting and rule change. It's long."],
  ['Modern and Story', DOC('docs/u4-modern.md'), 'What they change from 1985, and why.'],
  ['Classic', DOC('docs/u4-classic.md'), 'What it keeps from 1985, and which bugs it fixes.'],
  [
    'Atlas & Guide',
    `${base}atlas/`,
    'Maps of every town, shrine and dungeon in Britannia, with guides to the virtues, spells and reagents.',
  ],
  ['History & Retrospective', 'https://youtu.be/hkfBiIyJd7E', "Majuular's video about Ultima IV."],
  ['ChangeNode on YouTube', 'https://www.youtube.com/@ChangeNode', 'Video essays on software and game development.'],
];

/** The game's own fonts (public/fonts), under the site's base. */
function loadFonts(base: string): void {
  for (const [family, file] of [
    ['U4 Fell', 'IMFeENrm28P.ttf'],
    ['U4 Atkinson', 'AtkinsonHyperlegibleMono.ttf'],
    ['U4 Pixel', 'Sixtyfour.ttf'],
  ]) {
    const face = new FontFace(family, `url(${base}fonts/${file})`);
    document.fonts.add(face);
    void face.load().catch(() => {});
  }
}

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

/** The landing page, drawn in place of the game: `version` the release's (VITE_RELEASE_VERSION), `base` the site's path. */
/**
 * A returning player's page: the game's service worker, installed when they played, would keep serving the landing of
 * the version they played (the game asks before it updates, appStart.ts). Here nothing is running to interrupt, so a
 * waiting update is taken at once and the page reloads as the new release. A first visit registers nothing: viewing
 * the page downloads none of the game.
 */
function freshen(): void {
  if (!location.protocol.startsWith('http') || import.meta.env.DEV || !navigator.serviceWorker?.controller) return;
  const update = registerSW({
    onNeedRefresh() {
      void update(true);
    },
  });
}

export function showLanding(
  version: string | undefined = import.meta.env.VITE_RELEASE_VERSION as string | undefined,
  base: string = import.meta.env.BASE_URL,
): void {
  freshen();
  loadFonts(base);
  const here = platformOf(navigator.userAgent, navigator.maxTouchPoints ?? 0);
  const links = downloads(version || undefined, base);
  const p = PLATFORMS[here];
  const plays = links[here].href === '?play';
  // The game's page is fixed and unzoomable for play; the landing reads like any page.
  document.querySelector('meta[name="viewport"]')?.setAttribute('content', 'width=device-width, initial-scale=1, viewport-fit=cover');
  document.getElementById('screen')?.remove();
  document.body.classList.add('landing');
  document.title = 'Ultima IV: Quest of the Avatar';

  const others = ORDER.filter((k) => k !== here)
    .map((k) => `<a href="${esc(links[k].href)}"><b>${PLATFORMS[k].name}</b><span aria-hidden="true">›</span></a>`)
    .join('');
  const intel = here === 'mac' ? ` <a href="?play">On an Intel Mac, play in your browser.</a>` : '';
  const deck = here === 'linux' ? ` <a href="${esc(links.steamos.href)}">For a Steam Deck, get the SteamOS version.</a>` : '';
  // An Android tablet asking for the desktop site looks like Linux, but with touch.
  const tablet =
    here === 'linux' && (navigator.maxTouchPoints ?? 0) > 1
      ? ` <a href="${esc(links.android.href)}">For an Android tablet, get the Android version.</a>`
      : '';
  const also = links[here].also && p.also ? `<a class="btn secondary" href="${esc(links[here].also.href)}">${p.also}</a>` : '';

  const page = document.createElement('div');
  page.className = 'landing-page';
  page.innerHTML = `
<div class="hero" role="img" aria-label="Ultima IV: Quest of the Avatar, 1985 to 2026. Lord British's castle by the sea, in the Remastered look." style="background-image:url(${banner})"></div>
<div class="wrap">
  <main>
    <h1 class="visually-hidden">Ultima IV: Quest of the Avatar</h1>
    <img class="plate" src="${remastered}" width="960" height="600" alt="">
    <h2>Ultima IV on a new engine</h2>
    <p>This is a new engine for the 1985 DOS version of Ultima IV. You supply the game files, and it runs them on Windows, Mac, Linux, Steam Deck and Android, or in your browser.</p>
    <p>The maps, the dialogue and the quest come from your files. The engine adds the menus, a journal and the Remastered look. You can play with a controller, a keyboard or a touch screen.</p>
    <h2>What's new</h2>
    <div class="cards">${WHATS_NEW.map(([t, d]) => `<div><h3>${t}</h3><p>${d}</p></div>`).join('')}</div>
    <h2>Eight looks</h2>
    <p>You can switch between them in the middle of a game. Upgrade VGA needs the files that come with GOG's copy.</p>
    <div class="looks">${LOOKS.map(([src, name]) => `<figure><img src="${src}" loading="lazy" alt="Lord British's castle in the ${name} look">${name}</figure>`).join('')}</div>
    <h2>Dungeons</h2>
    <img class="plate" src="${fight}" loading="lazy" alt="A party of eight fighting in a dungeon, a skeleton struck by a spell">
    <h2>Find out more</h2>
    <div class="cards more-links">${more(base)
      .map(([t, href, d]) => `<div><h3><a href="${esc(href)}">${esc(t)}</a></h3><p>${d}</p></div>`)
      .join('')}</div>
  </main>
  <div class="rail">
    <aside class="side">
      <h2 class="panel-title">Begin thy quest</h2>
      <div class="note">${p.note}${intel}${deck}${tablet}</div>
      <a class="btn primary" href="${esc(links[here].href)}">${p.button}</a>
      ${also}
      ${plays ? '' : '<a class="btn secondary" href="?play">Play in your browser</a>'}
      <div class="list"><div>Other platforms</div>${others}</div>
      <div class="need"><b>You need your own copy of the DOS version.</b> <a href="${STORE.url}">GOG</a> and <a href="https://store.steampowered.com/app/3067510/">Steam</a> both sell it. The game asks for the files the first time you play.</div>
    </aside>
    <div class="more">
      <h2 class="panel-title small">Also try Ultima III and Ultima V</h2>
      <a href="https://synthwave-pixel.github.io/ultima3/">Ultima III: Exodus <span aria-hidden="true">›</span></a>
      <a href="https://synthwave-pixel.github.io/ultima5/">Ultima V: Warriors of Destiny <span aria-hidden="true">›</span></a>
    </div>
  </div>
</div>
<footer>${version ? `v${esc(version)} · ` : ''}<a href="https://github.com/${REPO}">Source and documentation</a> · Ultima is a trademark of Electronic Arts. This is an independent project and isn't affiliated with or endorsed by Electronic Arts or Origin Systems.</footer>`;
  document.body.prepend(page);
}
