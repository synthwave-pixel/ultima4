/**
 * main.ts (Ultima IV)
 *
 * The app's entry for Ultima IV (index.html): find the player's Ultima IV files (installed, or the installer, by
 * Ultima IV's spec), bring Steam's copy to v1.01 (loadU4Data), and start - the title on the engine's own menu, then
 * play. The start-up is every game's (appStart.ts, boot.ts, ui/pageHooks.ts); what is Ultima IV's is under u4/.
 *
 * Until the art's plans: either interface in the PC EGA look alone (Remastered's art is keyed to Ultima V's tiles: plan
 * 8d bakes it; enhanced.ts U4_LOOKS), no boot screen (boot.jpg is Ultima V's box), no sound but the engine's own (Ultima IV's music and effects
 * have their plan), and no map (the cloth map's plan).
 */

import { u4Lexicon } from './game/u4Lexicon.ts';
import { bootScreenShown, canvasNotice, capacitor, keepStorage, updateHook, useNoticeFont, watchForUpdates } from '../appStart.ts';
import { chooseStore, gameFiles, steamNote } from '../boot.ts';
import { currentCharacter } from '../game/storage.ts';
import { useLexicon } from '../game/lexicon.ts';
import { useSaves } from '../game/saveCodec.ts';
import { loadOptions, useLooks } from '../game/settings.ts';
import { TitleMenu } from '../game/titleMenu.ts';
import { useGameSpec } from '../install/gameFiles.ts';
import { installCrashHandler, reportCrash } from '../ui/crash.ts';
import { egaTileArt } from '../ui/egaTiles.ts';
import { loadStandardArt, loadStandardFont } from '../ui/loadArt.ts';
import { installPageHooks } from '../ui/pageHooks.ts';
import { appQuit, appVersion } from '../ui/platform.ts';
import { Screen } from '../ui/screen.ts';
import { PcSound } from '../ui/sound.ts';
import { loadU4Data } from './game/data.ts';
import { U4_LOOKS } from './game/enhanced.ts';
import { U4Game } from './game/game.ts';
import { U4Play } from './game/play.ts';
import { ultima4Saves } from './game/saves.ts';
import { U4Title } from './game/title.ts';
import { ULTIMA4 } from './install/spec.ts';
import { U4TileEffects } from './ui/animate.ts';
import { u4Fonts, type BakedFonts } from './ui/fonts.ts';
import { u4Tiles } from './ui/tiles.ts';

installCrashHandler();
watchForUpdates();

async function start(): Promise<void> {
  const canvas = document.getElementById('screen') as HTMLCanvasElement;
  canvasNotice(canvas, 'Loading...');
  const font = loadStandardFont();
  const lettering = font.then((f) => {
    useNoticeFont(f);
    if (f && !bootScreenShown() && !(window as unknown as { u4?: unknown }).u4) canvasNotice(canvas, 'Loading...');
  });
  // The Standard art, for the Enhanced screen's lettering (its runes, caps and letters) over the PC EGA tiles.
  const standardArt = loadStandardArt(font);
  // Ultima IV's files, saves and looks, before anything looks for any of them.
  useGameSpec(ULTIMA4);
  useSaves(ultima4Saves);
  useLooks(U4_LOOKS);
  chooseStore();
  const data = loadU4Data(await gameFiles());
  await lettering;
  const baked = (await (await fetch(`${import.meta.env.BASE_URL}graphics/u4-fonts.json`)).json()) as BakedFonts;
  const tiles = u4Tiles(data.files);
  const screen = new Screen(canvas, tiles, u4Fonts(data.files, baked), (t) => new U4TileEffects(t));
  // PC EGA in the Enhanced screen: Ultima IV's own tiles whole on black (ui/egaTiles.ts), lettered by the Standard art;
  // in Retro the EGA tiles themselves (no set to make). The interface is the settings' (pageHooks.ts applies them).
  screen.makeTiles = async (kind) => (kind === 'pc-ega' ? egaTileArt(tiles, await standardArt) : null);
  // Ultima IV's words (u4Lexicon.ts), before the game's Vocabulary is made with its starting words.
  useLexicon(u4Lexicon(data));
  const g = new U4Game(data, screen);
  currentCharacter();
  g.options = loadOptions();
  // The engine's own sounds; Ultima IV's speaker effects and music have their plan (no words to read them from yet).
  const sound = new PcSound({ words: (_address, count) => new Array<number>(count).fill(0) });
  screen.sound = sound;
  screen.onKey = () => sound.unlock();
  window.addEventListener('pointerdown', () => sound.unlock());
  await keepStorage();
  installPageHooks(g, screen, canvas, sound);
  g.hooks.update = updateHook(capacitor);
  const version = await appVersion(capacitor);
  g.hooks.version = () => version;
  g.hooks.note = steamNote;
  g.hooks.quit = appQuit(location.protocol, () => window.close(), capacitor);
  (window as unknown as { u4: unknown }).u4 = { g, screen };
  canvas.focus();
  await new TitleMenu(g, new U4Title(g).content()).run();
  await new U4Play(g).run();
}

// A game that cannot start, or that breaks in its running, gets the crash box.
start().catch((error: unknown) => {
  console.error(error);
  reportCrash({ error });
});
