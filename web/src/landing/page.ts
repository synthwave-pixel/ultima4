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
  windows: { name: 'Windows', note: 'For Windows 10 and 11.', button: 'Download for Windows', also: 'Portable version' },
  mac: { name: 'macOS', note: 'For Macs with Apple Silicon and macOS 13 or later.', button: 'Download for Mac' },
  linux: { name: 'Linux', note: 'For 64-bit Linux desktops.', button: 'Download the AppImage' },
  steamos: { name: 'Steam Deck / SteamOS', note: 'Install it in Desktop Mode, then add it to Steam.', button: 'Install on SteamOS' },
  android: {
    name: 'Android',
    note: 'For Android 8 and later. You install it from the downloaded file.',
    button: 'Download for Android',
  },
  ios: {
    name: 'iPhone & iPad',
    note: 'Play in Safari. To keep it, tap Share and then Add to Home Screen.',
    button: 'Play on iPhone or iPad',
  },
  chromeos: {
    name: 'Chromebook',
    note: 'Play in Chrome. To keep it, install it from the address bar.',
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
  ['Play your way', 'Choose Modern, the easier Story mode, or Classic, which plays just like the 1985 original.'],
  ['No keys to memorise', 'A menu shows what you can do wherever you are.'],
  ['A journal', 'It remembers places, clues and who told you what. Hints point the way without spoiling anything.'],
  ['Virtue you can follow', "See how far you've come in each virtue, and how to make up for your mistakes."],
  ["1985's bugs fixed", 'Every rule was checked against the original PC and Apple II versions.'],
  ['Saves that travel', 'Move a game between your computer, your phone and your Steam Deck.'],
];

const GITHUB = `https://github.com/${REPO}`;
const DOC = (file: string): string => `${GITHUB}/blob/main/${file}`;

/** Find out more: the repository's pages a player would want, the issues, and the maker's channel. */
const MORE: [string, string, string][] = [
  ['Report an issue', `${GITHUB}/issues`, "Found a bug, or something that doesn't feel right? Let us know on GitHub."],
  ['More information', DOC('README.md'), 'How to install and play, the settings, and the credits.'],
  ["Everything that's new", DOC('docs/u4-features.md'), 'Every change the new engine makes, in full.'],
  ['Modern and Story', DOC('docs/u4-modern.md'), 'What the easier rules change, and why.'],
  ['Classic', DOC('docs/u4-classic.md'), 'The game as it played in 1985.'],
  ['History & Retrospective', 'https://youtu.be/hkfBiIyJd7E', 'How Ultima IV reimagined the RPG. A video retrospective by Majuular.'],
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
  const intel = here === 'mac' ? ` <a href="?play">Intel Mac? Play in your browser instead.</a>` : '';
  const deck = here === 'linux' ? ` <a href="${esc(links.steamos.href)}">Steam Deck? Use the SteamOS version.</a>` : '';
  // An Android tablet asking for the desktop site looks like Linux, but with touch.
  const tablet =
    here === 'linux' && (navigator.maxTouchPoints ?? 0) > 1
      ? ` <a href="${esc(links.android.href)}">On an Android tablet? Get the Android version.</a>`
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
    <h2>The classic, rebuilt to play today</h2>
    <p>Britannia is just as you remember it, and so is the quest to become the Avatar. What's new is how it plays. You choose what to do from a menu instead of memorising commands. A journal keeps track of what people tell you. You can play with a keyboard, a gamepad or a touch screen. It all runs on your own copy of the game.</p>
    <h2>What's new</h2>
    <div class="cards">${WHATS_NEW.map(([t, d]) => `<div><h3>${t}</h3><p>${d}</p></div>`).join('')}</div>
    <h2>Eight looks, one game</h2>
    <div class="looks">${LOOKS.map(([src, name]) => `<figure><img src="${src}" loading="lazy" alt="Lord British's castle in the ${name} look">${name}</figure>`).join('')}</div>
    <h2>Below Britannia</h2>
    <img class="plate" src="${fight}" loading="lazy" alt="A party of eight fighting in a dungeon, a skeleton struck by a spell">
    <h2>Find out more</h2>
    <div class="cards more-links">${MORE.map(([t, href, d]) => `<div><h3><a href="${esc(href)}">${esc(t)}</a></h3><p>${d}</p></div>`).join('')}</div>
  </main>
  <div class="rail">
    <aside class="side">
      <h2 class="panel-title">Begin thy quest</h2>
      <div class="note">${p.note}${intel}${deck}${tablet}</div>
      <a class="btn primary" href="${esc(links[here].href)}">${p.button}</a>
      ${also}
      ${plays ? '' : '<a class="btn secondary" href="?play">Play in your browser</a>'}
      <div class="list"><div>Other platforms</div>${others}</div>
      <div class="need"><b>You'll need a copy of Ultima IV.</b> Get it from <a href="${STORE.url}">GOG</a>, <a href="https://store.steampowered.com/app/3067510/">Steam</a> or another store. Show the game where your copy is once, and it remembers.</div>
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
