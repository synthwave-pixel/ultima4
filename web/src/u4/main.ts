/**
 * main.ts (Ultima IV)
 *
 * The app's entry for Ultima IV (index.html): find the player's Ultima IV files (installed, or the installer, by
 * Ultima IV's spec), bring Steam's copy to v1.01 (loadU4Data), and start - the title on the engine's own menu, then
 * play. The start-up is every game's (appStart.ts, boot.ts, ui/pageHooks.ts); what is Ultima IV's is under u4/.
 *
 * Until the art's plans: the Retro interface in the PC EGA look alone (the Enhanced looks' art is keyed to Ultima V's
 * tiles), no boot screen (boot.jpg is Ultima V's box), no sound but the engine's own (Ultima IV's music and effects
 * have their plan), and no map (the cloth map's plan).
 */

import { u4Lexicon } from './game/u4Lexicon.ts';
import { bootScreenShown, canvasNotice, capacitor, keepStorage, updateHook, useNoticeFont, watchForUpdates } from '../appStart.ts';
import { chooseStore, gameFiles, steamNote } from '../boot.ts';
import { currentCharacter } from '../game/storage.ts';
import { useLexicon } from '../game/lexicon.ts';
import { useSaves } from '../game/saveCodec.ts';
import { loadOptions, type Options } from '../game/settings.ts';
import { TitleMenu } from '../game/titleMenu.ts';
import { useGameSpec } from '../install/gameFiles.ts';
import { installCrashHandler, reportCrash } from '../ui/crash.ts';
import { loadStandardFont } from '../ui/loadArt.ts';
import { installPageHooks } from '../ui/pageHooks.ts';
import { appQuit, appVersion } from '../ui/platform.ts';
import { Screen } from '../ui/screen.ts';
import { PcSound } from '../ui/sound.ts';
import { loadU4Data } from './game/data.ts';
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

/** The look, until the art's plans: Retro, PC EGA, whatever the settings held. */
function retro(o: Options): Options {
  o.tileSet = 'original';
  o.tiles = 'pc-ega';
  return o;
}

async function start(): Promise<void> {
  const canvas = document.getElementById('screen') as HTMLCanvasElement;
  canvasNotice(canvas, 'Loading...');
  const lettering = loadStandardFont().then((f) => {
    useNoticeFont(f);
    if (f && !bootScreenShown() && !(window as unknown as { u4?: unknown }).u4) canvasNotice(canvas, 'Loading...');
  });
  // Ultima IV's files and saves, before anything looks for either.
  useGameSpec(ULTIMA4);
  useSaves(ultima4Saves);
  chooseStore();
  const data = loadU4Data(await gameFiles());
  await lettering;
  const baked = (await (await fetch(`${import.meta.env.BASE_URL}graphics/u4-fonts.json`)).json()) as BakedFonts;
  const tiles = u4Tiles(data.files);
  const screen = new Screen(canvas, tiles, u4Fonts(data.files, baked), (t) => new U4TileEffects(t));
  screen.setTileArt('original', 'pc-ega');
  // Ultima IV's words (u4Lexicon.ts), before the game's Vocabulary is made with its starting words.
  useLexicon(u4Lexicon(data));
  const g = new U4Game(data, screen);
  currentCharacter();
  g.options = retro(loadOptions());
  // The engine's own sounds; Ultima IV's speaker effects and music have their plan (no words to read them from yet).
  const sound = new PcSound({ words: (_address, count) => new Array<number>(count).fill(0) });
  screen.sound = sound;
  screen.onKey = () => sound.unlock();
  window.addEventListener('pointerdown', () => sound.unlock());
  await keepStorage();
  installPageHooks(g, screen, canvas, sound);
  // A look chosen in Settings is kept, but Retro PC EGA is what is drawn until the art's plans.
  const apply = g.hooks.applyOptions;
  g.hooks.applyOptions = (o) => apply?.(retro({ ...o }));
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
