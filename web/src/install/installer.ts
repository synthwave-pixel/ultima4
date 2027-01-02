/**
 * installer.ts
 *
 * The first-run page: the player gives the engine their copy of MS-DOS
 * Ultima V by scanning for it (Scan for game files...: the disk in the
 * desktop app, the site's gamedata/ on the web; sources.ts), dropping its
 * folder, its files or a .zip on the page, or picking them. What is found is checked (gameFiles.ts), stored
 * (store.ts), and handed back. A file unlike every known copy - edited by a
 * modder, or damaged - is named, and installed only if the player says so. Plain HTML over the black page; the game's
 * own screen takes over once the files are in. Its buttons are one column, a menu to a controller and the keys as the
 * game's are (pageMenu.ts): a Steam Deck in Game Mode or an Android handheld has no mouse to get past it with. Everything
 * there is to do is a button in it, GOG's page and the apps' Quit included, so all of it is in the highlight's reach.
 */

import { GAME_NAME, GAME_TITLE, STORE } from '../brand.ts';
import { GameFiles } from '../data/files.ts';
import { complete, gameSpec, identify, listed, type Candidate, type Identified } from './gameFiles.ts';
import { scanOutcome } from './scan.ts';
import { androidFolder, autoscanAsked, desktopScan, noteFilesFrom, webCopy, webHasCopy } from './sources.ts';
import { saveInstalled } from './store.ts';
import { readZip } from './zip.ts';
import { driveMenu, usable } from '../ui/pageMenu.ts';
import { appQuit, type CapacitorLike } from '../ui/platform.ts';

/** Where the game is sold (README's link too): Ultima V with IV and VI. */
export const GOG = STORE.url;

/**
 * The page's lettering: IM Fell English, the story pages' own (ui/screen.ts BODY_FACE), the port's own file and so had
 * before any of the game's. Its letters stand high in their line, the room for descenders under them, so a line
 * centred by its box looks high. A button's padding puts it right, a capital's top as far from the edge over it as its
 * foot is from the edge under it; and the title and the last line stand in the box's edges by what is empty of theirs.
 */
const FACE = `@font-face { font-family: 'Installer Letters'; font-display: swap;
  src: url(${import.meta.env.BASE_URL}fonts/IMFeENrm28P.ttf); }`;

const STYLE = `
${FACE}
.u5-install { position: fixed; inset: 0; display: flex; overflow: auto;
  background: #000; color: #aaa; font: 21px/1.3 'Installer Letters', Georgia, serif; padding: 16px; box-sizing: border-box; z-index: 10; }
.u5-install .box { margin: auto; max-width: 640px; width: 100%; border: 2px solid #55f; padding: 24px; box-sizing: border-box; }
.u5-install h1 { color: #fff; font-size: 30px; line-height: 1.15; margin: -0.16em 0 10px; }
.u5-install p { margin: 0 0 12px; }
.u5-install [hidden] { display: none !important; }
.u5-install .box.over { border-color: #ff5; }
.u5-install .status { color: #ff5; white-space: pre-wrap; overflow-wrap: anywhere; }
.u5-install .menu { display: flex; flex-direction: column; gap: 10px; }
.u5-install button { font: inherit; background: #0000aa; color: #fff; border: 2px solid #55f; border-radius: 0; padding: calc(8px + 0.083em) 14px calc(8px - 0.083em); margin: 0;
  display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 16px; text-align: left; cursor: pointer; }
.u5-install button span { color: #c4c4ff; }
.u5-install button:focus { outline: none; }
.u5-install button.at { position: relative; outline: 2px solid #ff5; outline-offset: 2px; }
/* The highlight's left side thickened, outward from its outline, as tall as it. */
.u5-install button.at::before { content: ''; position: absolute; left: -12px; top: -6px; bottom: -6px; width: 8px; background: #ff5; }
.u5-install .drop { margin: 12px 0 -0.25em; }
@media (max-width: 560px) {
  .u5-install { font-size: 19px; }
  .u5-install h1 { font-size: 25px; }
  .u5-install .box { padding: 18px; }
}
`;

/** Files from a drop: folders are walked (webkitGetAsEntry), archives opened. */
async function fromDataTransfer(dt: DataTransfer): Promise<Candidate[]> {
  const entries = [...dt.items].map((i) => i.webkitGetAsEntry?.()).filter((e): e is FileSystemEntry => !!e);
  if (entries.length === 0) return fromFiles([...dt.files]);
  const files: { path: string; file: File }[] = [];
  const walk = async (entry: FileSystemEntry, prefix: string): Promise<void> => {
    if (entry.isFile) {
      const file = await new Promise<File>((res, rej) => (entry as FileSystemFileEntry).file(res, rej));
      files.push({ path: prefix + entry.name, file });
    } else if (entry.isDirectory) {
      const reader = (entry as FileSystemDirectoryEntry).createReader();
      for (;;) {
        const batch = await new Promise<FileSystemEntry[]>((res, rej) => reader.readEntries(res, rej));
        if (batch.length === 0) break;
        for (const e of batch) await walk(e, `${prefix}${entry.name}/`);
      }
    }
  };
  for (const e of entries) await walk(e, '');
  return expand(files);
}

async function fromFiles(list: File[]): Promise<Candidate[]> {
  return expand(list.map((file) => ({ path: file.webkitRelativePath || file.name, file })));
}

/** Read each file; open zips and take their contents instead. */
async function expand(files: { path: string; file: File }[]): Promise<Candidate[]> {
  const out: Candidate[] = [];
  for (const { path, file } of files) {
    const data = new Uint8Array(await file.arrayBuffer());
    if (/\.zip$/i.test(path)) {
      for (const e of await readZip(data)) out.push({ path: `${path}/${e.path}`, data: e.data });
    } else {
      out.push({ path, data });
    }
  }
  return out;
}

/** What a file of a version the engine cannot read is said to be: by the version it reads, where the game names one. */
export function wrongVersion(version?: string): string {
  return version ? `Not the ${version} version` : 'Not the version this engine reads';
}

/** What is to be said of files that are not as any known copy has them; none if all are. */
export function warnings(found: Identified): string[] {
  const lines: string[] = [];
  if (found.damaged.length) lines.push(`Damaged in the .zip (its own check fails): ${listed(found.damaged)}.`);
  if (found.changed.length) lines.push(`Not as in any known copy - edited, or damaged: ${listed(found.changed)}.`);
  if (lines.length) lines.push('The game may not play as it should. A modded copy is fine to install.');
  return lines;
}

/**
 * Show the installer until a complete copy is given; resolves with the files, already stored. `notice`, if given, is
 * said first: why the copy installed before will not do.
 */
export function runInstaller(notice?: string): Promise<GameFiles> {
  const style = document.createElement('style');
  style.textContent = STYLE;
  document.head.appendChild(style);
  const root = document.createElement('div');
  root.id = 'installer';
  root.className = 'u5-install';
  root.innerHTML = `
    <div class="box" role="dialog" aria-labelledby="u5-title">
      <h1 id="u5-title">${GAME_TITLE}</h1>
      <p data-intro>To play, add your own copy of the <span style="white-space: nowrap">MS-DOS</span> game.</p>
      <p class="status" aria-live="polite"></p>
      <div class="menu">
        <button type="button" data-scan>Scan for game files…</button>
        <button type="button" data-pick="folder">Choose folder…</button>
        <button type="button" data-pick="files">Choose .zip…</button>
        <button type="button" data-gog>Get it from GOG… <span>${STORE.title}</span></button>
        <button type="button" data-warn="install" hidden>Install anyway</button>
        <button type="button" data-warn="again" hidden>Choose again</button>
        <button type="button" data-quit>Quit</button>
      </div>
      <p class="drop">Or drop your copy on this window.</p>
    </div>`;
  document.body.appendChild(root);
  const el = (selector: string): HTMLElement => root.querySelector(selector) as HTMLElement;
  const box = el('.box');
  const intro = el('[data-intro]');
  const status = el('.status');
  const scanButton = el('[data-scan]');
  const dropLine = el('.drop');
  const desktop = desktopScan();
  const android = androidFolder();
  if (desktop) scanButton.insertAdjacentHTML('beforeend', ' <span>GOG, Steam, launchers</span>');
  /** Say `text` in the introduction's place; nothing, and the introduction is back. */
  const say = (text: string): void => {
    status.textContent = text;
    intro.hidden = text !== '';
  };
  /** Whether there is anywhere to scan: never on Android, whose player picks the folder; on the web, once the site is known to serve a copy. */
  let scans = desktop !== null && !android;
  /** Whether Install anyway's question is up, its two answers in place of the ways to give a copy. */
  let asking = false;
  const lay = (): void => {
    scanButton.hidden = asking || !scans;
    for (const b of root.querySelectorAll<HTMLElement>('[data-pick], [data-gog]')) b.hidden = asking;
    for (const b of root.querySelectorAll<HTMLElement>('[data-warn]')) b.hidden = !asking;
    dropLine.hidden = asking || android !== null; // nothing is dropped on an Android app
  };
  lay();
  say(notice ?? '');
  // Quit, as the title menu's (main.ts): in the apps alone, a browser closing its own tabs.
  const quit = appQuit(location.protocol, () => window.close(), (globalThis as { Capacitor?: CapacitorLike }).Capacitor);
  el('[data-quit]').hidden = !quit;
  if (quit) el('[data-quit]').addEventListener('click', quit);
  /** The copy found, waiting on the player's word where it is unlike the known ones. */
  let waiting: Identified | null = null;

  // The buttons as a menu: the highlight on the first shown, Scan for game files... where it is offered (the likeliest
  // way in); B backs out of Install anyway's question, as Choose again does.
  const buttons = (): HTMLButtonElement[] => [...root.querySelectorAll('button')].filter(usable);
  const firstButton = (): HTMLButtonElement | null => buttons()[0] ?? null;
  const stopAsking = (): void => {
    waiting = null;
    asking = false;
    lay();
  };
  const chooseAgain = (): void => {
    stopAsking();
    say('');
    firstButton()?.focus();
  };
  let stopMenu = (): void => undefined;

  return new Promise((resolve) => {
    const install = async (found: Identified): Promise<void> => {
      say('Installing…');
      await saveInstalled(found.files);
      noteFilesFrom('installer');
      stopMenu();
      root.remove();
      style.remove();
      resolve(found.files);
    };
    const tryInstall = async (get: () => Promise<Candidate[]>): Promise<void> => {
      say('Reading…');
      stopAsking();
      try {
        const found = identify(await get());
        if (!complete(found)) {
          const lines: string[] = [];
          if (found.wrong.length) lines.push(`${wrongVersion(gameSpec().version)}: ${found.wrong.join(', ')}.`);
          if (found.missing.length) lines.push(`Missing ${listed(found.missing)}.`);
          lines.push('Choose another copy.');
          say(lines.join('\n'));
          return;
        }
        const said = warnings(found);
        if (said.length) {
          waiting = found;
          say(said.join('\n'));
          asking = true;
          lay();
          el('[data-warn="install"]').focus();
          return;
        }
        await install(found);
      } catch (e) {
        say(`Could not read that: ${e instanceof Error ? e.message : String(e)}`);
      }
    };

    // Scan for game files... (sources.ts): the disk in the desktop app, the site's gamedata/ on the web. A verified copy
    // is installed and the game goes on; anything else is said.
    const nothing = desktop
      ? 'No game files found beside the app, at home, or where GOG and the game launchers install games.'
      : 'This site serves no game files.';
    const scan = async (): Promise<void> => {
      say(desktop ? `Looking for ${GAME_NAME}…` : 'Looking for game files on this site…');
      stopAsking();
      try {
        const copies = desktop ? await desktop() : await webCopy(fetch, import.meta.env.BASE_URL);
        const got = scanOutcome(copies, nothing);
        if (got.kind === 'report') {
          say(got.text);
          return;
        }
        say(`Found ${GAME_NAME} in ${got.where}. Installing…`);
        await install(got.found);
      } catch (e) {
        say(`Could not scan: ${e instanceof Error ? e.message : String(e)}`);
      }
    };
    root.querySelector('[data-scan]')!.addEventListener('click', () => void scan());
    // GOG's page in the system's browser: a browser's own new tab, the desktop app's (desktop/main.cjs
    // setWindowOpenHandler), and the Android app's through its plugin, as ui/updates.ts opens a release.
    el('[data-gog]').addEventListener('click', () => {
      const plugin = (globalThis as { Capacitor?: { Plugins?: { GameFolder?: { openUrl?: (o: { url: string }) => Promise<unknown> } } } })
        .Capacitor?.Plugins?.GameFolder;
      const open = (): void => void window.open(GOG, '_blank', 'noopener');
      if (plugin?.openUrl) void plugin.openUrl({ url: GOG }).catch(open);
      else open();
    });
    stopMenu = driveMenu(root, {
      buttons,
      first: firstButton,
      back: () => {
        if (asking) chooseAgain();
      },
    });
    // ?autoscan=true does nothing on Android.
    if (autoscanAsked(location.search) && !android) void scan();
    // The web's Scan is offered only where the site serves a copy. It comes first in the menu, and takes the highlight
    // where the player has not moved it.
    if (!desktop && !android)
      void webHasCopy(fetch, import.meta.env.BASE_URL).then((has) => {
        if (!has) return;
        const unmoved = document.activeElement === firstButton();
        scans = true;
        lay();
        if (unmoved && !asking) scanButton.focus();
      });

    const pick = (folder: boolean): void => {
      // Android's web view cannot choose a folder: its own picker, through the app (sources.ts androidFolder). The
      // player chose this folder, so the whole flow runs, a modified copy getting Install anyway.
      if (folder && android) {
        // A cancelled pick says nothing; a folder without the game's files gets tryInstall's report of what is missing.
        void (async () => {
          let got: Awaited<ReturnType<typeof android>>;
          try {
            got = await android();
          } catch (e) {
            say(`Could not read that: ${e instanceof Error ? e.message : String(e)}`);
            return;
          }
          if (!got) {
            say('');
            return;
          }
          await tryInstall(async () => got.files);
        })();
        return;
      }
      const input = document.createElement('input');
      // Choose .zip... takes the game's loose files too, several at once: the way in for a browser that cannot choose a
      // folder (a phone's). Its label says .zip alone, which is what it is for.
      input.type = 'file';
      input.multiple = true;
      if (folder) input.webkitdirectory = true;
      // In the page, out of sight: iOS (Safari, and every browser there, all being WebKit) delivers no change event to
      // a file input that was never put in the document - the pick went nowhere, and nothing was said.
      input.style.cssText = 'position:fixed;left:-1000px;top:0;width:1px;height:1px;opacity:0';
      root.appendChild(input);
      input.addEventListener('change', () => {
        const files = [...(input.files ?? [])];
        input.remove();
        if (files.length) void tryInstall(() => fromFiles(files));
      });
      input.addEventListener('cancel', () => input.remove());
      input.click();
    };
    root.querySelector('[data-warn="install"]')!.addEventListener('click', () => {
      if (waiting) void install(waiting).catch((e: unknown) => say(`Could not install: ${e instanceof Error ? e.message : String(e)}`));
    });
    root.querySelector('[data-warn="again"]')!.addEventListener('click', chooseAgain);
    root.querySelector('[data-pick="folder"]')!.addEventListener('click', () => pick(true));
    root.querySelector('[data-pick="files"]')!.addEventListener('click', () => pick(false));
    root.addEventListener('dragover', (e) => {
      e.preventDefault();
      box.classList.add('over');
    });
    root.addEventListener('dragleave', () => box.classList.remove('over'));
    root.addEventListener('drop', (e) => {
      e.preventDefault();
      box.classList.remove('over');
      if (e.dataTransfer) {
        const dt = e.dataTransfer;
        // The entries must be taken before the event returns.
        const pending = fromDataTransfer(dt);
        void tryInstall(() => pending);
      }
    });
  });
}
