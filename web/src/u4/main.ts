/**
 * main.ts (Ultima IV)
 *
 * The app's entry for Ultima IV (index.html): find the player's Ultima IV files (installed, or the installer, by
 * Ultima IV's spec), bring Steam's copy to v1.01 (loadU4Data), and start - the title on the engine's own menu, then
 * play. The start-up is every game's (appStart.ts, boot.ts, ui/pageHooks.ts); what is Ultima IV's is under u4/.
 *
 * The looks (ui/looks.ts, ui/periodLooks.ts): Remastered, Ultima V's art by plan 8c's map, in the Enhanced interface;
 * PC EGA, PC CGA and (where the Upgrade is installed) Upgrade VGA in either, Retro in 1985's frame and lettering. The
 * boot screen while it loads is Ultima IV's own (web/public/boot.jpg, step 13d), shown as Ultima V's start-up shows its
 * (appStart.ts bootScreen). The world map is Ultima V's (ui/worldMapView.ts), given Ultima IV's Britannia (ui/worldMap.ts).
 */

import { u4Lexicon } from './game/u4Lexicon.ts';
import {
  bootScreen,
  bootScreenShown,
  canvasNotice,
  capacitor,
  keepStorage,
  updateHook,
  useNoticeFont,
  watchForUpdates,
} from '../appStart.ts';
import { chooseStore, gameFiles, steamNote } from '../boot.ts';
import { currentCharacter } from '../game/storage.ts';
import { useLexicon } from '../game/lexicon.ts';
import { useSaves } from '../game/saveCodec.ts';
import { loadOptions, moveToSplit, useLooks, useLookShaders, useSettingsSplit } from '../game/settings.ts';
import { U4_SPLIT } from './game/savedSettings.ts';
import { TitleMenu } from '../game/titleMenu.ts';
import { useGameSpec } from '../install/gameFiles.ts';
import { installCrashHandler, reportCrash } from '../ui/crash.ts';
import { loadStandardFont } from '../ui/loadArt.ts';
import { installPageHooks } from '../ui/pageHooks.ts';
import { appQuit, appVersion } from '../ui/platform.ts';
import { Screen } from '../ui/screen.ts';
import { useSceneTones } from '../ui/standardPictures.ts';
import { PcSound } from '../ui/sound.ts';
import { u4Effects, useU4Sound } from './audio/effects.ts';
import { titleSettingsMenu } from './game/settingsLists.ts';
import { editionLines } from '../game/menu.ts';
import { useU4SettingWords } from './game/settingWords.ts';
import { loadU4Data } from './game/data.ts';
import { U4Game } from './game/game.ts';
import { u4ChromeTone } from './game/tone.ts';
import { U4Play } from './game/play.ts';
import { takeUp, TakenUp } from './game/death.ts';
import { U4_LOOK_SHADERS } from './game/lookShaders.ts';
import { ultima4Saves } from './game/saves.ts';
import { U4Title } from './game/title.ts';
import { ULTIMA4 } from './install/spec.ts';
import { u4Fonts, type BakedFonts } from './ui/fonts.ts';
import { loadLettering, U4Looks } from './ui/looks.ts';
import { U4_LOOKS, u4LookNotes, u4LooksOffered } from './ui/periodLooks.ts';
import { U4_SCENE_TONES } from './ui/storyPicture.ts';
import { u4Tiles } from './ui/tiles.ts';
import { showU4Map, worldMapKey } from './ui/worldMap.ts';
import { isEighth, meterOf } from './game/karma/engine.ts';

installCrashHandler();
watchForUpdates();

async function start(): Promise<void> {
  const canvas = document.getElementById('screen') as HTMLCanvasElement;
  canvasNotice(canvas, 'Loading...');
  // The boot screen over the notice, as soon as it comes (Ultima V's start-up's, web/src/main.ts).
  const boot = bootScreen(canvas);
  const font = loadStandardFont();
  const notice = font.then((f) => {
    useNoticeFont(f);
    if (f && !bootScreenShown() && !(window as unknown as { u4?: unknown }).u4) canvasNotice(canvas, 'Loading...');
  });
  // The port's lettering (its letters, the runes' English, the border's caps), for the Enhanced screen's looks.
  const lettering = loadLettering(font);
  // Ultima IV's files, saves and looks, before anything looks for any of them.
  useGameSpec(ULTIMA4);
  useSaves(ultima4Saves);
  useLooks(U4_LOOKS, u4LookNotes());
  // Its music (the Upgrade's nine) and its Audio lines' words (audio/effects.ts); its Gameplay and Appearance notes.
  useU4Sound();
  useU4SettingWords();
  // Its scenes' grass and sky in Remastered (storyPicture.ts), before any is drawn.
  useSceneTones(U4_SCENE_TONES);
  chooseStore();
  const data = loadU4Data(await gameFiles());
  // The looks this copy has (the Upgrade's VGA where it is installed), before the settings are read.
  useLooks(u4LooksOffered(data.files), u4LookNotes());
  await notice;
  const baked = (await (await fetch(`${import.meta.env.BASE_URL}graphics/u4-fonts.json`)).json()) as BakedFonts;
  // The screen's tiles: Ultima IV's, grown for Remastered's own cells (ui/tiles.ts).
  const tiles = u4Tiles(data.files, 1024);
  // The Enhanced screen's looks, made when first chosen (ui/looks.ts): PC EGA, and Remastered - the game told when it
  // is made, its drawing points then mapping their tiles by it. In Retro the EGA tiles themselves (no set to make).
  // The interface and the look are the settings' (pageHooks.ts applies them).
  let g: U4Game | null = null;
  const looks = new U4Looks(tiles, data.files, lettering, (r) => {
    if (g) g.remastered = r;
  });
  // The boot screen stays as it is, and is not drawn again, until the game draws over it.
  await (
    await boot
  )();
  const screen = new Screen(canvas, tiles, u4Fonts(data.files, baked), looks.effects);
  screen.makeTiles = (kind) => looks.make(kind);
  // Each period look's colours (its line view's ink, its frame's two), made when it is first chosen.
  screen.makeSkin = looks.makeSkin;
  // Ultima IV's words (u4Lexicon.ts), before the game's Vocabulary is made with its starting words.
  useLexicon(u4Lexicon(data));
  g = new U4Game(data, screen);
  const game = g;
  // The frame's tone by Ultima IV's places (tone.ts), in the Enhanced interface.
  screen.toneOf = () => u4ChromeTone(game);
  // The game's settings kept with the character and the machine's with the machine (the owner's, 2026-12-15): set
  // before the first character's are read, and the machine's moved out of the character's record once.
  useSettingsSplit(U4_SPLIT);
  // Each look's own shader (lookShaders.ts): before the settings are read, which are carried over from Scanlines.
  useLookShaders(U4_LOOK_SHADERS);
  currentCharacter();
  moveToSplit();
  g.options = loadOptions();
  // The chosen look's tiles made, and the lettering's faces had, before the title is drawn (as Ultima V's start-up has
  // its Modern art first): not drawn in the EGA's a moment, then popped in (the owner's, 2026-12-13). Its sheets are in
  // the app's precache (vite.config.ts), so the wait is the making; a few seconds at most - a first visit's slow fetch,
  // or a sheet not had, and the look is drawn when it comes, the EGA's till then (Screen.setTileArt).
  const o = g.options;
  const ega = o.tileSet === 'original' && (o.tiles === 'pc-ega' || o.tiles === 'modern-pc');
  const soon = <T>(p: Promise<T>, ms: number): Promise<T | null> =>
    Promise.race([p.catch(() => null), new Promise<null>((r) => setTimeout(() => r(null), ms))]);
  const [made] = await Promise.all([ega ? null : soon(looks.make(o.tiles), 8000), soon(screen.lettersLoaded, 4000)]);
  if (made) screen.addTiles(o.tiles, made);
  // The sound: Ultima IV's effects by name, from its map (audio/soundMap.ts), its tunes set above; the words to read
  // Ultima V's effects' notes from are none (only the engine's menu sounds call by routine).
  const sound = new PcSound({ words: (_address, count) => new Array<number>(count).fill(0) }, u4Effects());
  screen.sound = sound;
  screen.onKey = () => sound.unlock();
  window.addEventListener('pointerdown', () => sound.unlock());
  await keepStorage();
  // The page's controller features (Ultima V's #40) ask the game: U4Game's pairsWays, passRepeats and sailsInTwos.
  // The world map (A's Map, `#`) over the screen, the controller and touch pad driving it while it is up.
  installPageHooks(g, screen, canvas, sound, { show: (_underworld, focus) => showU4Map(game, screen, tiles, focus), key: worldMapKey });
  g.hooks.update = updateHook(capacitor);
  const version = await appVersion(capacitor);
  g.hooks.version = () => version;
  // Ranged (ranged.ts): Ultima IV's own Gameplay line, after Snap targets.
  // Ultima IV's menus (settingsLists.ts, the owner's 2026-12-15): Ranged in its Gameplay; the title's Settings the
  // machine's alone; the edition at the foot of the title's Manage Saves.
  g.hooks.titleSettings = () => titleSettingsMenu(g);
  g.hooks.manageSavesLines = () => editionLines(g);
  g.hooks.note = steamNote;
  g.hooks.quit = appQuit(location.protocol, () => window.close(), capacitor);
  // The development hook (the pilot's, web/tools/pilot/u4): the game, the screen, and the play screen once the title is
  // left - where the moons' gate and the wind are kept - to be read, never written.
  let play: U4Play | null = null;
  // Its karma as the rules read it (karma/engine.ts): Classic's bytes under Classic, the record's meters under Story and
  // Modern - g.s.karma is Classic's alone in every mode.
  const karma = { meter: (v: number): number => meterOf(g, v), eighth: (v: number): boolean => isEighth(g, v) };
  (window as unknown as { u4: unknown }).u4 = { g, screen, karma, get play() { return play; } }; // prettier-ignore
  canvas.focus();
  await new TitleMenu(g, new U4Title(g).content()).run();
  // A save taken up - after a death (death.ts allIsLost) or from Manage Saves - begins the play screen afresh from it.
  for (;;) {
    play = new U4Play(g);
    try {
      await play.run();
    } catch (error) {
      if (!(error instanceof TakenUp)) throw error;
      takeUp(g, error);
    }
  }
}

// A game that cannot start, or that breaks in its running, gets the crash box.
start().catch((error: unknown) => {
  console.error(error);
  reportCrash({ error });
});
