/**
 * music.ts (Ultima IV)
 *
 * Which of the Upgrade's nine plays now (docs/u4-sound-audit.md §2.3-2.4, the owner's answers 1(a) and 2(b)): a
 * fight's tune while one lasts; else the set piece holding the music (Lord British's audience, a shop, a shrine, Peer,
 * a camp, death, the title, the story, the Codex's chamber and the end); else the place's - Britannia, a castle, a
 * town or village, a dungeon. What each is, its tune and how long it holds are the map's (audio/soundMap.ts
 * MUSIC_MAP); this keeps the state, as Ultima V's game/music.ts keeps its (its set pieces held until followMap, the
 * map's tune at the next wait for a command).
 *
 * The game calls it in one line where the moment is: musicAtPrompt at each command prompt (a set piece held till the
 * prompt let go), musicForPlace as a fight begins and ends, playSetPiece as a set piece begins, musicForStoryPage as
 * the story turns its pages. Each asks the sound for the tune (Sound.music: the same tune asked again plays on).
 */

import type { MusicManifest } from '../../audio/tuneSet.ts';
import { MUSIC_MAP, type MusicEntry, type MusicName } from '../audio/soundMap.ts';
import { U4_TUNES, U4Tune } from '../audio/tunes.ts';
import type { U4Game } from './game.ts';

const MUSIC: Readonly<Record<MusicName, MusicEntry>> = MUSIC_MAP;

/** The story's page from which the Apple II played the towne tune (NEWGAME.s: STR(0x2B), the fair). */
export const FAIR_PAGE = 0x2b;

/** What follows an 'end' set piece once it has played through: the end's voice after the infinity's Fanfare. */
const THEN: Partial<Record<MusicName, MusicName>> = { infinity: 'voice' };

/**
 * The render's rest after a tune heard once (tools/music/render.ts REST), and how far into it the next tune comes: the
 * wait starts as the tune is asked for, before its file is fetched and decoded (never ahead: /u4music/ is cached as
 * it is first played), so three seconds of the five, for a slow first fetch.
 */
const REST_S = 5;
const INTO_REST_S = 3;
/** The Fanfare's length as the Upgrade plays it (the audit's 2.2), where no render says. */
const FANFARE_S = 43;

/** A game's music: the set piece holding it, if any; and a count that a set piece's follow-on checks it still holds. */
interface MusicState {
  piece: MusicName | null;
  turn: number;
}
const states = new WeakMap<U4Game, MusicState>();

function stateOf(g: U4Game): MusicState {
  let st = states.get(g);
  if (!st) states.set(g, (st = { piece: null, turn: 0 }));
  return st;
}

/** The place's music: a fight; else by the location - Britannia (a shrine's square too), a castle, a town, a dungeon. */
export function placeMusic(g: U4Game): MusicName {
  if (g.battle) return 'combat';
  const at = g.s.location;
  if (at >= 0x01 && at <= 0x04) return 'castles';
  if (at >= 0x05 && at <= 0x10) return 'towns';
  if (at >= 0x11 && at <= 0x18) return 'dungeons';
  return 'britannia';
}

/** The set pieces the Upgrade (2001) left silent where the other soundtracks play (the map's), kept silent with it. */
const UPGRADE_SILENT: ReadonlySet<MusicName> = new Set(['chamber']);

/** Ask for `name`'s tune, on its occasion. */
function ask(g: U4Game, name: MusicName): void {
  if (UPGRADE_SILENT.has(name) && g.options.soundChoice === 'upgrade') return g.sound.music(U4Tune.None, undefined);
  const { tune, occasion } = MUSIC[name];
  g.sound.music(tune, occasion);
}

/** What should sound now: a fight's tune, else the set piece's, else the place's. */
export function musicForPlace(g: U4Game): void {
  ask(g, g.battle ? 'combat' : (stateOf(g).piece ?? placeMusic(g)));
}

/** A command prompt: a set piece held till it let go, then what should sound. */
export function musicAtPrompt(g: U4Game): void {
  const st = stateOf(g);
  if (st.piece && MUSIC[st.piece].holds === 'prompt') st.piece = null;
  musicForPlace(g);
}

/**
 * Set piece `name` has the music (a fight still sounds over it). One that holds till its end and has a follow-on
 * (THEN) gives way to it once played through - unless something else has taken the music meanwhile.
 */
export function playSetPiece(g: U4Game, name: MusicName): void {
  const st = stateOf(g);
  st.piece = name;
  const turn = ++st.turn;
  musicForPlace(g);
  const then = THEN[name];
  if (!then) return;
  void g.p.sleep(playedThrough(MUSIC[name].tune)).then(() => {
    if (stateOf(g).turn === turn) playSetPiece(g, then);
  });
}

/** The story's page `page` (STR(page)) shown: silent before the fair's; Towns from it on, kept once begun. */
export function musicForStoryPage(g: U4Game, page: number): void {
  playSetPiece(g, page >= FAIR_PAGE || stateOf(g).piece === 'fair' ? 'fair' : 'story');
}

/**
 * How long tune `tune` (heard once) takes to play through, in ms: its render's loop less the rest the render put after
 * it (the longest of its arrangements, in `manifest`), and three seconds into that rest; the Upgrade's Fanfare's 43 s where
 * nothing is rendered.
 */
export function playedThrough(tune: number, manifest: MusicManifest = U4_TUNES.manifest): number {
  const files = Object.values(manifest[U4_TUNES.names[tune - 1]] ?? {});
  const loop = Math.max(0, ...files.map((f) => f.loopEnd - f.loopStart));
  return Math.round(((loop > REST_S ? loop - REST_S : FANFARE_S) + INTO_REST_S) * 1000);
}
