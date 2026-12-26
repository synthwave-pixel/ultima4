/**
 * play.ts
 *
 * Ultima IV's play in Britannia (U4_MAIN.C main): the game's clock (t_callback: the wind, the moons, the view), a
 * command, the turn's end, round and round. The screen is the original's: START.EGA's frame, the 11x11 view, the
 * party in the top right, food and gold under it, the messages below, the moons in the top border and the wind in
 * the bottom one.
 *
 * Controller first: the d-pad moves; A opens what can be done here (Board, X-it, Yell, Pass); B passes; X attacks
 * (Fire aboard a ship) and Y casts, as Ultima V's. With Controller input a keyboard is that controller (keyboardPad.ts,
 * the owner's): W A S D, Z, X (and Space), Q / C, E / V, any other letter nothing. With Classic input the keyboard's
 * letters are 1985's commands, and Space passes.
 */

import { autosave } from '../../game/storage.ts';
import { K, Pad, type Figure } from '../../game/io.ts';
import { upper } from '../../game/input.ts';
import { noteScene, padKey, promptKey } from './keyboardPad.ts';
import { UNSEEN } from './view.ts';
import type { Item } from '../../game/menu.ts';
import { readPicture } from '../data/pictures.ts';
import { U4_OWN } from '../ui/fonts.ts';
import { asResource } from '../ui/titlePicture.ts';
import { recolouredIn, retroFrame } from '../ui/retroFrame.ts';
import { avatarLady, type U4Game } from './game.ts';
import { playEffect } from '../audio/effects.ts';
import type { EffectName } from '../audio/soundMap.ts';
import { flash, gateFrame, moveSounds, TICK_MS } from './sounding.ts';
import { musicAtPrompt } from './music.ts';
import { Moons } from './moons.ts';
import { gateSeen } from './journal.ts';
import {
  awake,
  BALLOON,
  board,
  drift,
  endTurn,
  HORSE_E,
  HORSE_W,
  isShip,
  move,
  SHIP_W,
  throughGate,
  ON_FOOT,
  WIND_NAMES,
  windTurn,
  walkable,
  xit,
  yell,
  type Dir,
  type Moved,
  type MoveWorld,
} from './move.ts';
import { closeDoor, descend, enter, jimmy, klimb, leave, open, placeAt } from './town.ts';
import { moveTownsfolk, passAside } from './townsfolk.ts';
import { allIsLost, partyDead, raised } from './death.ts';
import { attackable, attackAt, attackRisk, costsKarma, slotAt, takeFromMap, trollAt } from './attack.ts';
import { shipBoarded, startFight, type CombatView, type Ending } from './combat.ts';
import { logMark, tintSince } from './karma/tint.ts';
import { fightMarks, type FightShow } from './fightShow.ts';
import { missileOver } from './shots.ts';
import { autoShown } from './autocombat.ts';
import { mayFightQuickly, quickFight, type QuickView } from './quickFights.ts';
import { Ctl } from '../../ui/text.ts';
import { GLIDE_MS } from '../../ui/glide.ts';
import { foesTurn } from './foes.ts';
import { chestBeside, chestRisk, chestUnder, deftest, openChest, type Square } from './chest.ts';
import {
  afterStep,
  cannonCosts,
  creaturesTurn,
  fire,
  fireRisk,
  follow,
  hazards,
  inWindow,
  shotsShown,
  spawn,
  whirlSpin,
  type ShotFrame,
  windowAt,
  type Whirled,
  type Window,
} from './wanderers.ts';
import { talkTo } from './talk.ts';
import { shopAt, type Mark, type ShopView } from './shops.ts';
import { townsfolkFigures } from './townLooks.ts';
import { redrawBox, useSpeaker } from '../../game/speech.ts';
import { easedKarma, keepsEighth, marksCost } from './virtue.ts';
import { movedSince, movesMark, pay, syncEighths } from './karma/engine.ts';
import { JOURNAL_KEY, journalScreen, type JournalView } from './journalScreen.ts';
import { FIRST_SHRINE, shrine, type ShrineView } from './shrine.ts';
import { ANKH_SIGN, auraIs, auraSign, auraTurn, maskAnkh } from './aura.ts';
import { mixCommand } from './mix.ts';
import { castCommand, castDispel, castShortcut, dispelLine, shortcutCasts, watchMana } from './magic.ts';
import { peer, vision, type VisionView } from './peer.ts';
import { search, somethingHere, type SearchView } from './search.ts';
import { opensPause, pauseMenu } from './pause.ts';
import { newOrder, readyCommand } from './arms.ts';
import { held, useCommand, useNamed, type UseView } from './use.ts';
import { groundEffect } from './ground.ts';
import { abyssOpen, atMouth, toUseAtMouth } from './abyss.ts';
import { isCraft } from './slots.ts';
import { campWanted, holeUp, restNote, type CampView } from './camp.ts';
import type { MagicView } from './spellCard.ts';
import { creatureName } from '../data/avatarExe.ts';
import { worldTile } from '../data/maps.ts';
import { memberTile, type Battle } from './battle.ts';
import { animateCreatures, animateFoes, around, layThings, raycast, townWindow, worldWindow, type Around } from './view.ts';
import { MAP_KEY, seeTown, seeWindow } from './britFog.ts';
import {
  drawSquares,
  campFigures,
  shrineFigures,
  shrineGround,
  fighterFigure,
  followTrail,
  lineMembers,
  partyFigures,
  partyOnFoot,
  PartyWalk,
  type TrailAt,
  type ViewScene,
} from './viewArt.ts';
import { logCursor, logInSight, printPrompt, remastered } from './enhanced.ts';
import { playDungeon, type DungeonScreen } from './dungeonPlay.ts';
import { drawChamber, inChamber, sentOutOfChamber } from './codex.ts';
import { drawDungeon } from './dungeonView.ts';
import { drawDungeonMap, liftDungeonMap, useDungeonMap } from '../../game/dungeonMap.ts';
import { u4DungeonMap } from './levelMap.ts';
import { boxTitle, clearBoxTitle, drawEnhancedFrame, enhanced, enhancedBorders, enhancedPanel, LOG_RIGHT } from './enhanced.ts';
import { figureWords, lookAt, townWords } from './look.ts';
import { watchXp, ztatsCommand, type ZtatsView } from './ztats.ts';
import { plainName } from './plainName.ts';
import { BACK, bounced, chooseInPlay, counted, type Back } from './playList.ts';
import { pickMember } from './memberPick.ts';

/** A line of A's menu: what it does - at once (`act`), or as a command of its own (the rest). */
type Offer = Item & {
  act: () => void;
  talk?: Dir;
  attack?: Dir;
  chest?: boolean;
  /** A chest beside the party, not underfoot: its square (chest.ts chestBeside). */
  chestAt?: Square;
  magic?: 'cast' | 'mix';
  /** A command that answers as `command` does: true, the turn passes; 'held', backed out of; BACK, this menu again. */
  run?: () => Promise<boolean | 'held' | Back>;
};

/** The text windows (frame.ts Win): the screen, the party's panel, the messages. */
const STATS = 1;
const MESSAGES = 2;
/** The log's first row in 1985's layout (START.EGA's); the Enhanced screen's starts a row higher (ENHANCED_LOG_ROW). */
const LOG_TOP = 0x0c;
/** The view's tiles go on (the water flowing, the creatures' frames) every this many of the key wait's idles. */
const ANIMATE_IDLES = 2;
/** The open moongate (C_39BA's tile): the far gate's pixels over the party as it comes out (gateOver). */
const FAR_GATE = 0x43;
/** A swing's tile, hit or miss (C_61D1, C_9BE5): fightShow's blow. */
const BLOW_TILE = 0x4d;
/** Winds (magic.ts shortcutCasts): aloft, its line leads A's menu. */
const WINDS_SPELL = 22;
/** C_9209's troll. */
const TROLL = 0xa4;
/** TIL_1E: a shrine's square (CMD_Enter); Spirituality's shrine, behind the full moons' gate (C_2A91). */
const SHRINE_SQUARE = 0x1e;
const SPIRITUALITY_SHRINE = 0x1f;
/** How long the gate's flash (Gra_09) stays. */
const FLASH_MS = 250;
/** TIL_04: where a balloon may land (CMD_Descend). */
const GRASS = 0x04;
/** Two craft of one kind (a ship any facing, a horse either way): one line for them. */
/**
 * Whether a figure is a person (artMap.ts's names): the Avatar's figure, the eight classes', a guard, a townsman or a
 * merchant, a bard, a jester, a beggar, a child, Lord British - not a horse, a bull or a creature.
 */
const person = (t: number): boolean => t === 0x1f || (t >= 0x20 && t < 0x30) || (t >= 0x50 && t < 0x5c) || t === 0x5e || t === 0x5f;

const sameCraft = (a: number, b: number): boolean => (a & ~3) === (b & ~3) && (a === BALLOON) === (b === BALLOON);

/** A still view of `tiles` (a camp, a shrine; the start of the others): nothing under its squares, no map round them. */
const still = (tiles: Uint8Array): ViewScene => ({
  shown: tiles,
  ground: null,
  terrain: null,
  map: 2,
  origin: null,
  wrap: 0,
  scene: 'still',
  movers: new Map(),
  party: null,
});
const clamp = (n: number, hi: number): number => Math.max(0, Math.min(hi, n));
/** A step or sail a slow held (U4Play.again): its way, and the party and the square ahead as they were then. */
interface Again {
  d: Dir;
  x: number;
  y: number;
  location: number;
  transport: number;
  /** The square `d` of the party, as the view had it (view.ts around). */
  ahead: number;
  /** The log's line count after the slow was said (karma/tint.ts logMark): anything said since stops the step. */
  mark: number;
  /** The party's hit points, together: any lost stop it. */
  hp: number;
}

/** The key of each way (the arrows, as a pad's are read: keyboardPad.ts padKey). */
const DIR_KEY: Record<Dir, number> = { N: K.Up, S: K.Down, W: K.Left, E: K.Right };

/** The fights fought on this page, by their number: each its own scene for the screen's glide. */
const fights = new WeakMap<Battle, number>();
let fightCount = 0;

export class U4Play implements MoveWorld {
  readonly moons: Moons;
  /** The 32x32 squares of Britannia the game holds about the party (C_26B6), where its creatures live. */
  private win: Window;
  wind = 1;
  /** A horse at a gallop (move.ts MoveWorld): the game's (U4Game.gallop). */
  get gallop(): boolean {
    return this.g.gallop;
  }
  set gallop(on: boolean) {
    this.g.gallop = on;
  }
  /** Where the ship was left (move.ts MoveWorld): the game's (U4Game.shipX, shipY). */
  get shipX(): number {
    return this.g.shipX;
  }
  set shipX(x: number) {
    this.g.shipX = x;
  }
  get shipY(): number {
    return this.g.shipY;
  }
  set shipY(y: number) {
    this.g.shipY = y;
  }
  /** 1985's frame (START.EGA) as Retro draws it, as it is and recoloured for a look's own two colours (retroFrame.ts). */
  private readonly frames: { own: Uint8Array; recoloured: Uint8Array };
  private view: Uint8Array = new Uint8Array(121);
  /** The party's walk, and the squares its leader came through in a town, for its line (viewArt.ts). */
  private readonly walk = new PartyWalk();
  private trail: { x: number; y: number }[] = [];
  private trailAt: TrailAt | null = null;
  /** The view as last made: its squares, the map's under them, where it is (viewArt.ts). */
  private scene: ViewScene = still(new Uint8Array(121));
  private near: Around = { here: 0, north: 0, south: 0, east: 0, west: 0 };
  private idles = 0;
  /** What the view shows in place of the map while it is set (the camp: camp.ts). */
  private still: Uint8Array | null = null;
  /** The field under the still view's sleepers (the camp's), or none. */
  private stillGround: Uint8Array | null = null;
  /**
   * What the fight's screen draws of a blow, a shot or a spell (fightShow.ts): the view as it was last drawn - the fight
   * as it stood before the blow - with a tile laid on a square (C_36C7's hit_tile), or bare; the view afresh; a member's
   * row on the panel inverted (Gra_11).
   */
  private readonly fightShow: FightShow = {
    tile: (x, y, tile, shot) => {
      const i = y * 11 + x;
      const v = this.scene;
      // Enhanced: a missile laid over who stands there, never in their place (shots.ts missileOver); Retro's, 1985's.
      const over = enhanced(this.g) && this.g.draw.icon ? missileOver(this.g, tile, shot) : null;
      if (over)
        return drawSquares(this.g, v, () => {
          fightMarks(this.g);
          this.g.draw.icon?.(over.tile, 8 + x * 16, 8 + y * 16, 16, false, over.tint);
        });
      const shown = v.shown.slice();
      shown[i] = tile;
      // The square the tile's own: no figure drawn over it, no one gliding there - but in Remastered (the owner's,
      // 2026-12-07) a shot laid on it as a figure of the art's: evil's sphere red, the party's by weapon (shots.ts).
      const figures = new Map(v.figures ?? []);
      figures.delete(i);
      const r = shot ? remastered(this.g) : null;
      const cell =
        !r || !shot ? undefined : shot.kind === 'evil' ? (tile === 0x4e ? r.redSphere : undefined) : r.shots[shot.kind]?.[shot.frame];
      if (cell !== undefined) figures.set(i, { tile: cell, tint: 0 });
      const movers = new Map(v.movers);
      movers.delete(i);
      drawSquares(this.g, { ...v, shown, figures, movers }, () => fightMarks(this.g));
    },
    // Enhanced: who stands there kept, the attack's crosshair flashed over them (a hit's burst follows, fightShow.ts);
    // Retro's, 1985's, in their place.
    blow: (x, y) => {
      const g = this.g;
      if (!enhanced(g)) return this.fightShow.tile(x, y, BLOW_TILE);
      drawSquares(g, this.scene, () => {
        fightMarks(g);
        g.draw.aim?.(x, y, 'attack');
      });
    },
    view: () => drawSquares(this.g, this.scene, () => fightMarks(this.g)),
    clear: () => this.refresh(),
    // The panel's line, its fifteen columns inside the frame's right border (Ultima V's invertMember).
    row: (i) => this.g.draw.invert(0xc0, i * 8 + 8, 0x137, i * 8 + 0xf),
  };
  /** The fight's screen (combat.ts): the view, the log, the map going on, the panel, and what a blow shows. */
  private readonly combatView: CombatView = {
    draw: () => this.refresh(),
    say: (t) => this.say(t),
    idle: () => this.idle(),
    panel: (weigh) => this.panel(weigh),
    pause: () => this.pause(),
    show: this.fightShow,
    write: (t) => {
      const text = this.g.text;
      const was = text.current;
      text.select(MESSAGES);
      this.g.print(t);
      text.select(was);
    },
  };

  /** A quick fight's (quickFights.ts): the log, and the creature's square on the view shown as the fight's show draws one. */
  private readonly quickView: QuickView = {
    say: (t) => this.say(t),
    square: (x, y, tile) => (tile === null ? this.refresh() : this.fightShow.tile(x, y, tile)),
  };

  /** Magic's part of the screen (spellCard.ts): the log, the panel, the view, Britannia's window and wind. */
  private readonly magicView: MagicView = {
    say: (t) => this.say(t),
    panel: (weigh) => this.panel(weigh),
    draw: () => this.refresh(),
    idle: () => this.idle(),
    window: () => this.win,
    setWind: (w) => (this.wind = w),
    leapt: () => {
      this.win = windowAt(this.p.x, this.p.y);
      this.g.restoreWorld(); // C_26B6: the window read whole
    },
    vision: () => vision(this.g, this.visionView, 'spell'),
  };

  /** The gem's map's part of the screen (peer.ts): the view given back, Britannia's window. */
  private readonly visionView: VisionView = {
    draw: () => this.refresh(),
    window: () => this.win,
  };

  /** The camp's (camp.ts): the log, the panel, the camp shown on the view, the ambush's fight. */
  private readonly campView: CampView = {
    say: (t) => this.say(t),
    panel: () => this.panel(),
    show: (tiles, ground) => {
      this.still = tiles;
      this.stillGround = ground ?? null;
      this.refresh();
    },
    combat: this.combatView,
    moons: () => (this.g.inDungeon ? null : this.moons),
    // A wait's turn (camp.ts campTurn): the clock's above (tick: the wind, the moons); below, the light down one.
    clock: () => {
      const g = this.g;
      if (g.inDungeon) {
        const s = this.p;
        if (s.flying === 0) return;
        s.flying--;
        if (s.flying === 0) this.say(g.data.exe.dungeon.lines.dark);
        return;
      }
      this.wind = windTurn(this.wind, (m) => this.rand(m));
      this.moons.step(this.p, this.gates);
    },
    // The gate the party camped on, open: through it, as a step into it (C_2A91), the full moons' to the shrine.
    throughGate: async () => {
      const moved = throughGate(this);
      if (moved === 'shrine') await this.toSpiritualityShrine();
    },
  };

  /** A shrine's (shrine.ts): the log, the panel, SHRINE.CON on the view, the view again; the frame in its gold meanwhile. */
  private readonly shrineView: ShrineView = {
    say: (t) => this.say(t),
    panel: () => this.panel(),
    show: (tiles) => {
      this.g.chromePlace = tiles !== null ? 'shrine' : null;
      this.still = tiles;
      this.refresh();
    },
    draw: () => this.refresh(),
    idle: () => this.idle(),
  };

  /** The journal's (journalScreen.ts): the log, the view and the panel again after it. */
  private readonly journalView: JournalView = {
    say: (t) => this.say(t),
    draw: () => this.refresh(),
    panel: () => this.panel(),
  };

  /** Use's (use.ts): the log, the panel, the view. */
  private readonly useView: UseView = {
    say: (t) => this.say(t),
    panel: () => this.panel(),
    draw: () => this.refresh(),
    pause: () => this.pause(),
  };

  /** Search's (search.ts): the log, the panel, and the telescope's map. */
  private readonly searchView: SearchView = {
    ...this.visionView,
    say: (t) => this.say(t),
    panel: () => this.panel(),
  };

  /** Ztats' (ztats.ts): the log, the panel again after, the view under the member's menu, the map going on. */
  private readonly ztatsView: ZtatsView = {
    say: (t) => this.say(t),
    panel: (weigh) => this.panel(weigh),
    draw: () => this.refresh(),
    idle: () => this.idle(),
  };

  /** A shop's part of the screen (shops.ts): the panel, a ware weighed on it, and the inn's fight. */
  private readonly shopView: ShopView = {
    panel: (weigh) => this.panel(weigh),
    combat: this.combatView,
  };

  /** The dungeon's (dungeonPlay.ts): the log, the panel, the line view, and each command's own view. */
  private readonly dungeonScreen: DungeonScreen = {
    say: (t) => this.say(t),
    panel: () => this.panel(),
    draw: () => this.refresh(),
    idle: () => this.idle(),
    combat: this.combatView,
    magic: this.magicView,
    search: this.searchView,
    camp: this.campView,
    use: this.useView,
    vision: this.visionView,
    journal: this.journalView,
    ztats: this.ztatsView,
    pause: () => this.pause(),
  };
  /** The clock held for the next prompt (a look that spent no time: Ztats). */
  private clockStill = false;
  /** A way being asked (askDir): its arrows drawn round the party with each view. */
  private directing = false;
  /** The prompt stands on the screen still (A's menu backed out of): not printed again. */
  private prompted = false;
  /** The command just done was a Pass (B, Space, or A's Pass): in a place, two in a row move someone aside (passAside). */
  private passed = false;
  /** A creature's frame in the view below (C_AD6A's D_8CFA), rolled again as the view goes on. */
  private frame4 = 0;
  /** A step or sail a slow held (move.ts 'slowed'): made again by itself once its turn is done, if nothing changed. */
  private again: Again | null = null;
  /** A key pressed while a slowed step waited, other than its own way: the command the prompt makes next. */
  private typed: number | null = null;
  /**
   * A plain move made (afterMove: a step, a slow, a bump), where the party was and how many fights had been fought: if
   * the turn after it moved the party nowhere else and fought nothing, the next tick draws the panel again only where it
   * changed (enhanced.ts enhancedPanel's `again`). Anything else may have drawn over the panel: it is drawn whole.
   */
  private walked: { location: number; fights: number } | null = null;

  constructor(private readonly g: U4Game) {
    this.moons = new Moons(g.s, g.data.exe.moongates);
    this.win = windowAt(g.s.x, g.s.y);
    // The speech box's speaker (game/speech.ts): the townsman talked to, the view drawn again, the map going on.
    useSpeaker(g, {
      at: () => (g.talkingTo < 0 ? { dx: 0, dy: 0 } : { dx: g.monsters.x[g.talkingTo] - g.s.x, dy: g.monsters.y[g.talkingTo] - g.s.y }),
      redraw: () => {
        this.refresh();
        this.panel();
      },
      animate: () => () => this.idle(),
    });
    // The dungeon map's (game/dungeonMap.ts): the level below as the map reads it (levelMap.ts).
    useDungeonMap(g, u4DungeonMap(g));
    // And the menus' (game/menu.ts choose): the map going on round a talk's menu. The screen laid out again for a new
    // interface or look (the Pause menu's: pause.ts), and drawn again when a look's art is made after it was chosen
    // (ui/screen.ts onTilesReady) - not under the Pause menu or another menu, which draw it again as they close.
    g.play = {
      ...g.play,
      // Start or Select in a menu while in play (game/input.ts menuKey): the Pause menu over it (Ultima V's seam).
      pause: () => this.pauseOverMenu(),
      // A menu closed (game/menu.ts restoreView, as Ultima V's playHooks.ts restore): the view put back as it was - its
      // letters off the view's text cells first, the screen's record of them too, so that the next menu, a smaller
      // box, is not drawn beside what is left of this one (the talk's Yes and No after its topics) - a townsman's
      // words over it again, and the panel.
      restore: async () => {
        const t = g.text;
        const was = t.current;
        t.select(0);
        t.clearArea(1, 1, 22, 22);
        t.select(was);
        this.refresh();
        redrawBox(g);
        this.panel();
      },
      animating: () => () => this.idle(),
      relayout: () => this.relayout(),
      settingChanged: () => {
        if (g.paused || g.menuShown || !g.inPlay) return;
        this.refresh();
        this.panel();
      },
    };
    const start = readPicture(g.data.files, 'START', 'ega');
    this.frames = { own: asResource([start]), recoloured: asResource([retroFrame(start, true)]) };
  }

  get p() {
    return this.g.s;
  }
  /** The silver horn sounding (use.ts): the daemons kept away (move.ts). */
  get hornSounding(): boolean {
    return auraIs(this.g, 'H');
  }
  get npcs() {
    return this.g.monsters;
  }
  get gates(): readonly [number, number][] {
    return this.g.data.exe.moongates;
  }
  /** Enhanced's move words, which fold whole with a count (move.ts MoveWorld.foldWords); Retro's 1985's. */
  get foldWords(): boolean {
    return enhanced(this.g);
  }
  rand(mask: number): number {
    return this.g.random(0, 255) & mask;
  }
  /** The view's own dice, for a fight's frames (idle): never the game's. */
  private frameSeed = 0x1d87;
  private frameRand(mask: number): number {
    this.frameSeed = (Math.imul(this.frameSeed, 1103515245) + 12345) >>> 0;
    return (this.frameSeed >>> 16) & mask;
  }
  around(): Around {
    return this.near;
  }
  /** The figure `d` of the party a step was blocked by, named in Enhanced (move.ts MoveWorld.figure). */
  figure(d: Dir): string | undefined {
    const g = this.g;
    const [dx, dy] = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] }[d];
    const wrap = g.town ? (v: number) => v : (v: number) => v & 0xff;
    const [x, y] = [wrap(this.p.x + dx), wrap(this.p.y + dy)];
    const slot = slotAt(g, x, y);
    // No one there: what 1985 builds of a borrowed tile - a window, a table, a fireplace (look.ts townWords) - named so.
    if (slot < 0) return g.town && x >= 0 && y >= 0 && x < 32 && y < 32 ? townWords(g.town.map, x, y) : undefined;
    return figureWords(g, g.monsters.baseTile[slot] || g.monsters.tile[slot]);
  }
  flushKeys(): void {
    this.g.p.flushKeys();
  }
  /** A craft left in a place: the place keeps it, to wait outside by the gate (town.ts outsideWith). */
  leftCraft(slot: number): void {
    const t = this.g.town;
    if (t) t.left = { slot, tile: this.npcs.baseTile[slot] };
  }
  tookCraft(slot: number): void {
    const t = this.g.town;
    if (t?.left?.slot === slot) t.left = null;
  }
  /**
   * A moongate travelled (move.ts MoveWorld.gated): the gate's first, in the new model (karma/engine.ts), its step's line
   * - the last the log holds, one of its own (gateAhead) - tinted.
   */
  gated(phase: number): void {
    const g = this.g;
    gateSeen(g, phase); // the gate come out of: its site known
    const before = movesMark(g);
    pay(g, `a:gate:${phase}`, (t) => this.say(t));
    tintSince(g, logMark(g) - 1, movedSince(g, before));
  }
  /** A step into an open gate about to be said: its line folds with no other, nor another with it (ui/text.ts fold). */
  gateAhead(): void {
    this.g.text.moving = false;
  }
  /**
   * A press's slow about to be said (move.ts MoveWorld.slowing): its way's line a turn of its own, so the slows said as
   * the step goes on by itself fold below it - "North", "Slowed! (x2)" - and not "North" again over each.
   */
  slowing(): void {
    const t = this.g.text;
    const was = t.current;
    t.select(MESSAGES);
    t.endTurn();
    t.moving = true;
    t.select(was);
  }
  /** The effects a move asked for (move.ts MoveWorld.effect), played once it is made (sounded). */
  private readonly asked: EffectName[] = [];
  effect(name: EffectName): void {
    this.asked.push(name);
  }
  /** The effects a move or a command asked for, in order (sounding.ts moveSounds): a gate's about the view drawn anew. */
  private sounded(): Promise<void> {
    return moveSounds(
      this.g,
      this.asked.splice(0),
      () => this.refresh(),
      () => this.onGate(),
    );
  }

  /** The far gate playing (sounding.ts gateFrame): its square on Britannia, and when the party came out of it. */
  private gateFx: { x: number; y: number; at: number } | null = null;
  /** The ship spinning in a whirlpool (hazardsShown): where it was taken, and its figure of the moment - else null. */
  private spin: { x: number; y: number; transport: number } | null = null;
  /** A shot across Britannia's map as shown (wanderers.ts shotsShown): laid on the view alone, never the squares read. */
  private shot: ShotFrame | null = null;
  /** The far gate as the view last drew it: its square in the view, and the gate's pixels over it from `over` on. */
  private gateShown: { x: number; y: number; over: number } | null = null;

  /**
   * A moongate stepped into, in Enhanced: the party is already at the far gate (move.ts C_2A91), and the gate plays
   * there by its own clock (gateFrame: the owner's, 2026-12-08), whatever the player does meanwhile - the view drawn
   * with each frame as it stands whenever it is drawn, and while a command is waited for at the idle's pace. The jump
   * is the new scene here (keyboardPad.ts noteScene): the keys held let go once, as the party comes out.
   */
  private onGate(): void {
    const now = this.g.p.now?.();
    noteScene(this.g);
    this.gateFx = now === undefined ? null : { x: this.p.x, y: this.p.y, at: now };
    this.refresh();
  }

  /** The far gate's frame now, and its square in the view whose top left is (ox, oy); null where it is done or off. */
  private gateNow(ox: number, oy: number): { x: number; y: number; frame: { over: number | null; tile: number } } | null {
    const fx = this.gateFx;
    const now = this.g.p.now?.();
    if (!fx || now === undefined || this.g.town || this.g.inDungeon || this.g.inCombat) return null;
    const frame = gateFrame((now - fx.at) / TICK_MS);
    if (!frame) {
      this.gateFx = null;
      return null;
    }
    const [x, y] = [(fx.x - ox) & 0xff, (fx.y - oy) & 0xff];
    return x < 11 && y < 11 ? { x, y, frame } : null;
  }

  /** The far gate's pixels over its square, as the view was drawn (drawView's marks: over a glide). */
  private gateOver(): void {
    const at = this.gateShown;
    if (!at) return;
    const r = remastered(this.g);
    const art = r ? r.tileOf[FAR_GATE] : FAR_GATE;
    for (let step = at.over; step < 0x100; step++) this.g.draw.revealStep(art, at.x, at.y, step);
  }
  say(text: string): void {
    const t = this.g.text;
    const was = t.current;
    t.select(MESSAGES);
    this.g.print(`${text}\n`);
    t.select(was);
  }

  /**
   * The screen laid out: the frame and the text windows - 1985's (START.EGA, in the look's two colours: retroFrame.ts),
   * or the Enhanced screen's (enhanced.ts).
   */
  private layout(): void {
    const g = this.g;
    const t = g.text;
    if (enhanced(g)) return drawEnhancedFrame(g);
    // The game's own screen up, as Ultima V's drawFrame says in either interface: Retro draws no copper (Screen.theme),
    // but a look's frame is shown flat in its two colours only while it is (skins.ts frameFor).
    g.draw.chrome?.(true);
    g.p.fx.page(0);
    // In the look's two colours where it has its own (retroFrame.ts; the screen's flat frame shows them), else 1985's.
    g.p.fx.image(recolouredIn(g.options.tiles, g.data.files) ? this.frames.recoloured : this.frames.own, 0, 0, 0);
    t.setWindow(0, 0, 0, 0x27, 0x18);
    t.setWindow(STATS, 0x18, 1, 0x27, 8);
    t.setWindow(MESSAGES, 0x18, LOG_TOP, LOG_RIGHT, 0x17); // inside START's right border (LOG_RIGHT)
    t.select(MESSAGES);
  }

  /** Lord British's castle's gate an ordinary square but in Classic (move.ts). */
  get ordinaryCastle(): boolean {
    return this.g.options.rules !== 'classic';
  }

  /** In a castle, town or village (town.ts). */
  get inTown(): boolean {
    return this.g.town !== null;
  }

  /**
   * The view as it is now: Britannia's squares (or the place's, C_3B83), the creatures and the gate on them (the gate
   * Britannia's alone), what the party can see.
   */
  /**
   * The squares the town's line is drawn on as the party now stands (viewArt.ts figuresOf): the trail's first, one for
   * each who walks behind the leader; none where no line is drawn.
   */
  private lineSquares(): { x: number; y: number }[] {
    const g = this.g;
    const s = this.p;
    const town = g.town;
    if (!town || partyOnFoot(g) !== 'line') return [];
    const behind = lineMembers(s.members.slice(0, s.size).map((m) => m.status)).length - 1;
    const at = { key: `town:${s.location}:${town.floor}`, x: s.x, y: s.y };
    return followTrail(this.trail, this.trailAt, at).slice(0, Math.max(0, behind));
  }

  private refresh(): void {
    // The party fallen, All is lost not yet answered (death.ts allIsLost): the view dark, not his castle.
    if (this.g.fallen) {
      this.g.draw.pen = 0;
      this.g.draw.fill(8, 8, 8 + 11 * 16 - 1, 8 + 11 * 16 - 1);
      return;
    }
    // The Codex's chamber (codex.ts): its pictures in the view, the level's map off the log.
    if (inChamber(this.g)) {
      liftDungeonMap(this.g);
      drawChamber(this.g);
      return;
    }
    // The Enhanced screen's small map over the log, taken off it while a camp, a shrine or a fight has the view, and
    // outside a dungeon: the log whole again (game/dungeonMap.ts).
    if (this.still || this.g.battle || !this.g.inDungeon) liftDungeonMap(this.g);
    if (this.still) {
      this.view = this.still;
      const ground = this.stillGround;
      this.scene = ground
        ? { ...still(this.still), ground, figures: campFigures(this.g, this.still, ground) }
        : { ...still(this.still), ground: shrineGround(this.still), figures: shrineFigures(this.g, this.still, this.walk) };
      this.drawView();
      return;
    }
    const battle = this.g.battle;
    if (battle) {
      this.view = this.battleView(battle);
      this.scene = {
        ...still(this.view),
        ground: battle.field,
        terrain: (x, y) => battle.field[clamp(y, 10) * 11 + clamp(x, 10)],
        figures: this.fighters(battle),
        movers: this.fightMovers(battle),
        scene: `fight:${this.fightScene(battle)}`,
      };
      this.drawView();
      return;
    }
    // Below ground, the line view (dungeonView.ts) and the map over it (decision 7: levelMap.ts) - never over a menu's
    // box or the speech box (g.covers).
    if (this.g.inDungeon) {
      if (this.g.covers.size === 0) {
        drawDungeon(this.g, this.frame4, (m) => this.rand(m));
        // The Enhanced screen's whole-level map shows the view small beside it, from the page off the screen.
        if (enhanced(this.g) && this.g.options.dungeonView === 'full') this.g.p.fx.transfer(0, 1, 8, 8, 0xb7, 0xb7);
        drawDungeonMap(this.g);
        logInSight(this.g); // the next line said under the map, not beneath it
      }
      return;
    }
    // A whirlpool's spin (hazardsShown): the view where it took the ship, the ship in the facing of the moment.
    const s = this.spin ? { ...this.p, ...this.spin } : this.p;
    const town = this.g.town;
    const map = town ? townWindow(town.map, s.x, s.y) : worldWindow(this.g.world, s.x, s.y);
    // The map's own squares, before anything is laid on them: the ground a figure stands on (viewArt.ts).
    const ground = map.slice();
    const m = this.moons;
    layThings(map, this.npcs, s.x, s.y, town ? null : { x: m.gateX, y: m.gateY, tile: m.gateTile });
    this.near = around(map);
    map[60] = s.transport;
    this.view = s.flying ? map : raycast(map);
    // What the view shows of Britannia, seen for the world map (worldMap.ts); of a town, for its map (placeMaps.ts).
    if (!town) seeWindow(this.g.fog, this.view, s.x, s.y);
    else seeTown(this.g.fog, this.view, s.location, town.floor, s.x, s.y);
    // The moongate in view, open or opening: its site seen open, for the camp's Gate Opens (camp.ts).
    if (!town && m.gateTile !== 0) {
      const [gx, gy] = [(m.gateX - (s.x - 5)) & 0xff, (m.gateY - (s.y - 5)) & 0xff];
      if (gx < 11 && gy < 11 && this.view[gy * 11 + gx] === m.gateTile) {
        const site = this.gates.findIndex(([x, y]) => x === m.gateX && y === m.gateY);
        if (site >= 0) gateSeen(this.g, site);
      }
    }
    const [ox, oy] = [s.x - 5, s.y - 5];
    // The far gate as it stands now (gateNow): its square's ground, and shown where nothing stands on it - in the view
    // alone, never in the squares the rules read (`near`, taken above) - and over whoever does at first (gateOver).
    const gate = this.gateNow(ox, oy);
    this.gateShown = null;
    if (gate && this.view[gate.y * 11 + gate.x] !== UNSEEN) {
      const i = gate.y * 11 + gate.x;
      if (this.view[i] === ground[i]) this.view[i] = gate.frame.tile;
      ground[i] = gate.frame.tile;
      if (gate.frame.over !== null) this.gateShown = { x: gate.x, y: gate.y, over: gate.frame.over };
    }
    // A shot flying (shotsShown): its tile on its square, and the figure it will strike still where it stood - where seen.
    if (!town && this.shot) {
      const lay = (x: number, y: number, tile: number): void => {
        const [vx, vy] = [(x - ox) & 0xff, (y - oy) & 0xff];
        if (vx < 11 && vy < 11 && this.view[vy * 11 + vx] !== UNSEEN) this.view[vy * 11 + vx] = tile;
      };
      if (this.shot.struck) lay(this.shot.struck.x, this.shot.struck.y, this.shot.struck.tile);
      if (!this.shotOver(this.shot)) lay(this.shot.x, this.shot.y, this.shot.tile);
    }
    // The squares the leader came through in a town, for the line behind (Ultima V's g.trail): kept a step at a time.
    const at = { key: town ? `town:${s.location}:${town.floor}` : 'world', x: s.x, y: s.y };
    this.trail = town ? followTrail(this.trail, this.trailAt, at) : [];
    this.trailAt = at;
    const style = partyOnFoot(this.g);
    const figures = style ? partyFigures(this.g, this.walk, style === 'line') : [];
    const movers = this.movers(ox, oy, !town);
    // In Remastered, the townsfolk each in a look of their own (townLooks.ts).
    const r = town ? remastered(this.g) : null;
    this.scene = {
      ...still(this.view),
      ground,
      terrain: town
        ? (x, y) => {
            const [mx, my] = [ox + x, oy + y];
            return mx < 0 || my < 0 || mx > 31 || my > 31 ? 0x04 : town.map[my * 32 + mx];
          }
        : (x, y) => worldTile(this.g.world, ox + x, oy + y),
      map: town ? 0x100 + s.location * 4 + town.floor : 0,
      origin: { x: town ? ox : ox & 0xff, y: town ? oy : oy & 0xff },
      wrap: town ? 0 : 0x100,
      scene: at.key,
      movers,
      figures: r ? townsfolkFigures(this.g, r, movers) : undefined,
      party: style && figures.length ? { style, figures, trail: this.trail } : null,
    };
    this.drawView();
  }

  /** A fight's view (COM_main's C_3C54): the field, the foes on it, the members at their places. */
  private battleView(b: Battle): Uint8Array {
    const view = b.field.slice();
    for (const f of b.foes) if (f) view[f.y * 11 + f.x] = f.tile;
    b.party.forEach((at, i) => {
      if (at) view[at.y * 11 + at.x] = this.fighterTile(i);
    });
    return view;
  }

  /** Member `i`'s tile in a fight (memberTile), in the frame their walk is at: a class's two frames, as out of a fight. */
  private fighterTile(i: number): number {
    const t = memberTile(this.g, i);
    return t >= 0x20 && t <= 0x2f ? (t & ~1) | this.walk.frame(i) : t;
  }

  /** Who walks in the view (Ultima V's moversInView): each creature's slot where its own tile is what is shown. */
  private movers(ox: number, oy: number, wraps: boolean): Map<number, string> {
    const out = new Map<number, string>();
    const n = this.npcs;
    for (let i = 0; i < 32; i++) {
      if (!n.tile[i]) continue;
      const [x, y] = wraps ? [(n.x[i] - ox) & 0xff, (n.y[i] - oy) & 0xff] : [n.x[i] - ox, n.y[i] - oy];
      if (x < 0 || y < 0 || x > 10 || y > 10 || this.view[y * 11 + x] !== n.tile[i] || out.has(y * 11 + x)) continue;
      out.set(y * 11 + x, `a${i}`);
    }
    return out;
  }

  /** A fight's foes and members, by their squares, as they walk the field. */
  private fightMovers(b: Battle): Map<number, string> {
    const out = new Map<number, string>();
    b.foes.forEach((f, i) => f && out.set(f.y * 11 + f.x, `foe${i}`));
    b.party.forEach((at, i) => at && out.set(at.y * 11 + at.x, `m${i}`));
    return out;
  }

  /** Fight `b`'s number, its own scene for the glide (a new fight starts still). */
  private fightScene(b: Battle): number {
    let n = fights.get(b);
    if (n === undefined) fights.set(b, (n = ++fightCount));
    return n;
  }

  /** A fight's members in Remastered, each their figure (memberTile) dressed by class (dressing.ts), by their square. */
  private fighters(b: Battle): Map<number, Figure> | undefined {
    if (!remastered(this.g)) return undefined;
    const out = new Map<number, Figure>();
    b.party.forEach((at, i) => {
      if (at) out.set(at.y * 11 + at.x, fighterFigure(this.g, i, this.fighterTile(i), this.walk.frame(i)));
    });
    return out;
  }

  /**
   * The view's squares drawn, but those under what lies over the view (g.covers: a talk's menu, the townsman's box -
   * game/menu.ts talkBox, game/speech.ts), as Ultima V's view leaves them (world.ts drawView, covered) - in the look's
   * art (viewArt.ts).
   */
  private drawView(): void {
    // A fight's marks with every view of it (Ultima V's drawCombatMarks): never wiped by the idle's; and while a way is
    // asked (askDir), its arrows round the party, at the view's middle.
    drawSquares(this.g, this.scene, () => {
      this.gateOver();
      this.shotDrawn();
      fightMarks(this.g);
      if (this.directing) this.g.draw.aim?.(5, 5, 'direction');
    });
  }

  /**
   * The party's panel (dspl_Stats): each member's number, name (eight letters) and hit points, and the status letter;
   * then the food, the spell's sign, and the gold - or, aboard ship, the hull. The moons (C_3A80) and the wind (C_353D)
   * in the borders. `again`: drawn again after a step, the Enhanced panel's lines only where they changed (tick).
   */
  private panel(weigh?: (member: number) => Mark | null, again = false): void {
    const g = this.g;
    const t = g.text;
    // The Enhanced screen's (enhanced.ts): the panel for eight, the moons and the wind - or below, the level and facing.
    if (enhanced(g)) {
      enhancedPanel(g, weigh, again);
      const m = this.moons;
      // "Auto" in the moons' place while auto combat plays (autocombat.ts autoShown).
      enhancedBorders(g, g.inDungeon ? null : { trammel: m.trammelPhase, felucca: m.feluccaPhase, wind: this.wind }, autoShown(g));
      return;
    }
    const was = t.current;
    t.select(0);
    const s = this.p;
    t.clearArea(0x18, 1, 0x26, 8); // column 39 is the frame's right edge, START's
    for (let i = 0; i < s.size; i++) {
      const m = s.members[i];
      // In a fight the member whose turn it is, their row inverted (COM_main's Gra_11(activeChara)).
      // (Or the member a pick rests on, memberPick.ts, the turn's row left as it is meanwhile.)
      const turn = g.picked >= 0 ? g.picked === i : g.battle?.turn === i;
      if (turn) g.print(Ctl.inverse);
      t.moveTo(0x18, 1 + i);
      g.print(`${i + 1}-${m.name.slice(0, 8)}`.padEnd(turn ? 11 : 0));
      t.moveTo(35, 1 + i);
      // A ware weighed (shops.ts): the member's mark, in its colour, where the hit points are.
      const mark = weigh?.(i);
      if (mark) {
        const fg = t.win.fg;
        t.win.fg = mark.colour;
        g.print(mark.text.padStart(4).slice(0, 4));
        t.win.fg = fg;
      } else g.print(`${String(m.hp).padStart(3)}${m.status}`);
      if (turn) g.print(Ctl.inverse);
    }
    const four = (n: number): string => String(n).padStart(4, '0');
    t.moveTo(0x18, 10);
    g.print(`F:${four(Math.floor(s.food / 100))} `);
    t.font = U4_OWN;
    const sign = auraSign(g);
    g.printChar(sign); // the spell at work (aura.ts), else the ankh: a row for each virtue raised
    if (sign === ANKH_SIGN) maskAnkh(g, (0x18 + 7) * 8, 10 * 8);
    t.font = 0;
    g.print(s.transport < HORSE_W ? ` SHP:${String(s.hull).padStart(2, '0')}  ` : ` G:${four(s.gold)}`);
    if (g.inDungeon) {
      // C_353D below: the level in the top border where the moons are, "DIR:" and the facing where the wind is.
      const d = g.data.exe.dungeon;
      t.moveTo(11, 0);
      g.print(`L${s.z + 1}`);
      t.moveTo(7, 0x17);
      g.print(`${d.dirLabel}${d.dirNames[s.facing & 3]}`);
      t.select(was);
      return;
    }
    const [a, b] = this.moons.glyphs();
    t.moveTo(11, 0);
    t.font = U4_OWN;
    g.printChar(a);
    g.printChar(b);
    t.font = 0;
    t.moveTo(7, 0x17);
    g.print(`Wind ${WIND_NAMES[this.wind].padStart(5)}`);
    t.select(was);
  }

  /**
   * t_callback: the wind, the balloon's drift, the moons (in Britannia: C_3B83 leaves them be in a place), the view.
   * `again`: after a plain move (walked), the panel drawn again only where it changed.
   */
  tick(again = false): void {
    // Below ground the clock moves nothing (no wind, the moons still: only Britannia's view steps them).
    if (this.g.inDungeon) {
      this.refresh();
      this.panel();
      return;
    }
    if (this.p.transport === BALLOON && this.p.flying && !this.inTown) drift(this);
    this.wind = windTurn(this.wind, (m) => this.rand(m));
    if (!this.inTown) this.moons.step(this.p, this.gates);
    animateCreatures(this.npcs, (m) => this.rand(m));
    this.refresh();
    this.panel(undefined, again);
  }

  /** While a key is waited for: the water flowing and the creatures' frames, the view drawn again. */
  /**
   * C_7918 (wanderers.ts hazards) and its sounds waited out - in Enhanced, the ship a whirlpool takes spun where it was
   * while the whirlpool's sound plays (whirlSpin), before the view goes to Lock Lake (the owner's, 2026-12-10).
   */
  private async hazardsShown(say: (text: string) => void): Promise<void> {
    const g = this.g;
    g.whirled = null;
    hazards(g, say);
    const from = g.whirled as Whirled | null; // set by hazards
    g.whirled = null;
    if (from && enhanced(g) && g.s.location === 0 && !partyDead(this.p)) {
      try {
        await whirlSpin(g, from, (transport) => {
          this.spin = { x: from.x, y: from.y, transport };
          this.refresh();
        });
      } finally {
        this.spin = null;
      }
      this.refresh();
    }
    await g.sounding;
  }

  private idle(): void {
    if (++this.idles < ANIMATE_IDLES) {
      // The far gate playing: drawn at every idle, at its own pace (sounding.ts gateFrame).
      if (this.gateFx) this.refresh();
      return;
    }
    this.idles = 0;
    this.g.p.animateTiles();
    this.walk.step();
    // A fight's foes turn through their frames, as the party walks, on dice of the view's own: the fight's are the
    // game's, which a frame must never move (the play-test of 2026-12-09: the figures stood still in a fight).
    if (this.g.battle) animateFoes(this.g.battle.foes, (m) => this.frameRand(m));
    // Below ground the creatures' table is the level's (their marks in the cells): a frame for the view's instead.
    else if (this.g.inDungeon) this.frame4 = this.rand(3);
    else animateCreatures(this.npcs, (m) => this.rand(m));
    // The open Abyss mouth's whirlpool turned as a whirlpool's frames are (view.ts animateCreatures), on the view's dice.
    if (this.g.mouthOpen && this.frameRand(1) !== 0 && 192 > this.frameRand(0xff)) this.g.mouthFrame ^= 1;
    this.refresh();
  }

  /**
   * CMD_Enter: into the place whose square this is - saved outside it first, as Ultima V saves before going in; a
   * shrine's square (TIL_1E), its shrine (shrine.ts C_E72C), the party staying on the square.
   */
  private async enter(): Promise<void> {
    const g = this.g;
    const s = this.p;
    const loc = s.location === 0 && s.transport !== BALLOON ? placeAt(g.data.exe, s.x, s.y) : 0;
    if (loc >= FIRST_SHRINE && worldTile(g.world, s.x, s.y) === SHRINE_SQUARE) {
      this.say(`Enter ${g.data.exe.shrine.lines.shrineOf}\n${g.data.exe.names[151 + loc - FIRST_SHRINE]}\n`);
      await shrine(g, this.shrineView, loc);
      return;
    }
    g.restoreWorld(); // the place's map in the window's place
    // Saved once the place is named (town.ts enter's `before`), the party still outside: "(saved)" under the command.
    enter(
      g,
      (t) => this.say(t),
      () => void autosave(g),
    );
  }

  /** Which way (the arrows, the d-pad): the way said in the log after `prompt`; B or Escape is none (null). */
  private async askDir(prompt: string): Promise<Dir | null> {
    const g = this.g;
    const t = g.text;
    const ways: Partial<Record<number, Dir>> = { [K.Up]: 'N', [K.Down]: 'S', [K.Left]: 'W', [K.Right]: 'E' };
    const names: Record<Dir, string> = { N: 'North', S: 'South', W: 'West', E: 'East' };
    // Ultima V's way asked (input.ts selectDirection, directing): in Enhanced, white arrows pointing out from the party
    // and "Which way?" on the party box's border, for a player who was not told the d-pad answers it (the owner's,
    // 2026-12-01) - kept through the view's redraws (drawView), taken away after.
    const shown = enhanced(g) && !g.battle;
    if (shown) {
      this.directing = true;
      this.drawView();
      if (g.options.input === 'controller') boxTitle(g, 'Which way?');
    }
    t.select(2);
    g.print(prompt);
    try {
      for (;;) {
        const k = await promptKey(g, () => this.idle());
        const d = ways[k];
        if (d) {
          g.print(`${names[d]}\n`);
          return d;
        }
        if (k === Pad.B || k === K.Escape || k === K.Space) {
          g.print('\n');
          return null;
        }
      }
    } finally {
      if (shown) {
        this.directing = false;
        this.drawView();
        if (g.options.input === 'controller') clearBoxTitle(g);
        this.panel();
      }
    }
  }

  /** What A offers here. */
  private offers(): Offer[] {
    const s = this.p;
    const out: Offer[] = [];
    const onShip = isShip(s.transport);
    const onHorse = s.transport === HORSE_W || s.transport === HORSE_E;
    // The craft on the party's square - each of them, whichever is drawn over the other (a horse left on a ship's or
    // the balloon's square: the owner's, 2026-11-27, none lost to the party): on foot, each its own line.
    const under: number[] = [];
    if (!s.flying)
      for (let i = 0; i < 32; i++) {
        const t = this.npcs.baseTile[i];
        if (this.npcs.x[i] === s.x && this.npcs.y[i] === s.y && isCraft(t) && !under.some((u) => sameCraft(u, t))) under.push(t);
      }
    if (s.transport === ON_FOOT)
      for (const t of under) out.push({ label: t === HORSE_W || t === HORSE_E ? 'Mount horse' : 'Board', act: () => this.boardCraft(t) });
    // On horseback on a ship's or the balloon's square (Ultima V's; the owner's, 2026-11-27): Board dismounts and
    // boards in one in Story and Modern - a turn saved, a rule; Classic boards only on foot, as 1985, its line greyed.
    const craftTile = under.find((t) => t !== HORSE_W && t !== HORSE_E);
    if (onHorse && craftTile !== undefined)
      out.push(
        easedKarma(this.g.options.rules)
          ? { label: 'Board', act: () => (xit(this), this.boardCraft(craftTile)) }
          : { label: 'Board', enabled: false, note: 'Dismount first!', act: () => {} },
      );
    // Off a ship at open sea (the owner's, 2026-11-29): greyed where nothing beside it can be stood on - 1985 left the
    // party on foot in the water, Board its only way on; lit beside land, or another craft to step across to (a fresh
    // ship). The keyboard's X does as 1985 still.
    const a = this.near;
    const stranded = onShip && ![a.north, a.south, a.east, a.west].some(walkable);
    if (onShip || onHorse || (s.transport === BALLOON && !s.flying))
      out.push({
        label: onHorse ? 'Dismount' : plainName(this.g, 'X-it'),
        ...(stranded ? { enabled: false, note: 'Nowhere to stand!' } : {}),
        act: () => void xit(this),
      });
    if (onHorse) out.push({ label: this.gallop ? 'Yell: Whoa' : 'Yell: Giddyup', act: () => yell(this) });
    // The Abyss's mouth: Enter grey till C_3FB9's six bits are had, "Can't!" its note (abyss.ts).
    const shut = atMouth(this.g) && !abyssOpen(this.g);
    // Never from the balloon (CMD_Enter's "Enter What?"); a dungeon, the Abyss too, on foot only - grey on horse or ship,
    // "Only on foot!" its note, as C_3F03 says (the keyboard's E says it still).
    const loc = placeAt(this.g.data.exe, s.x, s.y);
    const below = loc > 16 && loc < FIRST_SHRINE;
    const items = this.g.data.exe.items.common;
    if (!this.inTown && loc && s.transport !== BALLOON)
      out.unshift({
        label: 'Enter',
        ...(shut
          ? { enabled: false, note: items.cant }
          : below && s.transport !== ON_FOOT
            ? { enabled: false, note: items.onlyOnFoot }
            : {}),
        act: () => {},
        run: async () => (await this.enter(), true),
      });
    const say = (t: string): void => this.say(t);
    // A door beside the party, east or west (CMD_Open, CMD_Jimmy): opened, or a locked one jimmied with a key.
    const town = this.g.town;
    for (const [d, dx] of [
      ['W', -1],
      ['E', 1],
    ] as const) {
      const x = s.x + dx;
      const t = town && x >= 0 && x <= 0x1f ? town.map[s.y * 32 + x] : -1;
      // Named as their keys name them (askDir: "Open: East", "Jimmy lock! Dir: West"), the answer on a line of its own.
      const way = d === 'W' ? 'West' : 'East';
      if (t === 0x3b)
        out.unshift({ label: `Open (${d === 'W' ? 'west' : 'east'})`, act: () => (say(`Open: ${way}`), open(this.g, d, say)) });
      if (t === 0x3a)
        out.unshift({
          label: counted(`${plainName(this.g, 'Jimmy')} (${d === 'W' ? 'west' : 'east'})`, s.keys), // the keys held
          enabled: s.keys > 0,
          act: () => (say(`Jimmy lock! Dir: ${way}`), jimmy(this.g, d, say)),
        });
    }
    // A ladder underfoot in Lord British's castle; the balloon's height in Britannia.
    const ground = town ? town.map[s.y * 32 + s.x] : -1;
    // On foot only (CMD_Klimb's and CMD_Descend's "Only on foot!"): grey on horseback, that its note (the exploratory
    // pass, 2026-11-27: offered, then refused).
    const ladderFoot = s.transport === ON_FOOT ? {} : { enabled: false, note: items.onlyOnFoot };
    if (s.location === 1 && ground === 0x1b)
      out.unshift({ label: plainName(this.g, 'Klimb'), ...ladderFoot, act: () => klimb(this.g, say) });
    if (s.location === 1 && ground === 0x1c) out.unshift({ label: 'Descend', ...ladderFoot, act: () => descend(this.g, say) });
    // Someone beside the party (CMD_Talk, talkable), or a merchant across a counter.
    for (const d of ['N', 'E', 'S', 'W'] as const)
      if (this.talkable(d)) out.unshift({ label: `Talk (${{ N: 'north', E: 'east', S: 'south', W: 'west' }[d]})`, act: () => {}, talk: d });
    if (s.transport === BALLOON && !town)
      out.unshift({
        label: s.flying ? 'Land balloon' : plainName(this.g, 'Klimb'),
        // CMD_Descend lands on grass alone: grey elsewhere (the keyboard's D still says "Not Here!").
        enabled: !s.flying || worldTile(this.g.world, s.x, s.y) === GRASS,
        act: () => (s.flying ? descend : klimb)(this.g, say),
      });
    // The cannon aboard ship: broadsides only, across the way she faces (CMD_Fire).
    if (onShip)
      for (const d of (s.transport & 1 ? ['W', 'E'] : ['N', 'S']) as Dir[])
        out.push({
          // What costs karma says so (Ultima V's port): Fire! where the broadside would hit a creature not evil.
          label: `Fire${marksCost(this.g) && cannonCosts(this.g, d) ? '!' : ''} (${{ N: 'north', E: 'east', S: 'south', W: 'west' }[d]})`,
          act: () => {},
          run: () => this.fire(d),
        });
    // Whoever stands beside the party, to fight (CMD_Attack): offered last, by the way to them. The party's own horse,
    // in Story and Modern, lower still - below the commands of the turn, just above Look (the owner's, 2026-12-18:
    // playtest F16, an Attack! at the head of the menu beside it, chosen by mistake).
    const horseAttacks: Offer[] = [];
    if (!s.flying)
      for (const d of ['N', 'E', 'S', 'W'] as const) {
        const slot = attackable(this.g, d);
        if (slot < 0) continue;
        // What costs karma says so (Ultima V's port): Attack! for the innocent, never a plain Attack.
        const word = costsKarma(this.g, slot) ? 'Attack!' : 'Attack';
        const line = { label: `${word} (${{ N: 'north', E: 'east', S: 'south', W: 'west' }[d]})`, act: () => {}, attack: d };
        const tile = this.g.monsters.baseTile[slot];
        if (this.g.options.rules !== 'classic' && (tile === HORSE_W || tile === HORSE_E)) horseAttacks.push(line);
        else out.push(line);
      }
    // Search (CMD_Search): Britannia and the places, aloft as on the ground (the Apple II's).
    // First where something lies on the square (the owner's, as Ultima V's port), else last but Pass (below).
    const searchLine = { label: 'Search', act: () => {}, run: async () => (await search(this.g, this.searchView)) || 'held' };
    const hint = somethingHere(this.g);
    if (hint) out.unshift(searchLine);
    // Use (CMD_Use): the list of what is held, where anything is.
    if (held(this.g).length)
      out.push({ label: 'Use', act: () => {}, run: async () => (await useCommand(this.g, this.useView, true)) || 'held' });
    // At the Abyss's mouth, the bell, book and candle still to use there, each a line of its own, first, in their order
    // (abyss.ts toUseAtMouth; the owner's, 2026-12-14).
    const rites = toUseAtMouth(this.g);
    const word = (t: string): string => held(this.g).find((h) => h.what === t)!.label;
    out.unshift(
      ...rites.map((t) => ({
        label: `Use ${word(t)}`,
        act: () => {},
        run: async (): Promise<true> => (await useNamed(this.g, this.useView, t), true),
      })),
    );
    // A camp that would heal (camp.ts campWanted, Ultima V's): after what the place itself offers, at the head of the
    // rest. Else Camp in its own place, below.
    const camp: Offer = {
      label: 'Camp',
      enabled: s.transport === ON_FOOT,
      ...(s.transport === ON_FOOT ? {} : { note: this.g.data.exe.items.common.onlyOnFoot }),
      act: () => {},
      run: () => this.holeUp(),
    };
    const leadCamp = !town && campWanted(this.g);
    if (leadCamp) out.push(camp);
    // The spells the moment calls for, each its own line, cast without asking who (magic.ts shortcutCasts, Ultima V's):
    // after what the place itself offers, since that is why the party came here, and the wound will keep.
    // Winds aloft first of all, the balloon's only steering (playtest F30; the owner's, 2026-12-18).
    for (const sc of shortcutCasts(this.g))
      out[sc.spell === WINDS_SPELL ? 'unshift' : 'push']({
        label: sc.label,
        act: () => {},
        run: async () => {
          const cast = await castShortcut(this.g, this.magicView, sc);
          this.refresh();
          this.panel();
          return cast || 'held';
        },
      });
    // A field beside (magic.ts dispelLine; the owner's, 2026-12-14): Cast (Dispel) first, or grey just above Cast.
    const dl = dispelLine(this.g);
    if (dl) {
      const line: Offer = {
        label: dl.label,
        enabled: dl.enabled,
        ...(dl.note ? { note: dl.note } : {}),
        act: () => {},
        run: async () => {
          const cast = await castDispel(this.g, this.magicView, dl);
          this.refresh();
          this.panel();
          return cast === 'cast' || 'held';
        },
      };
      if (dl.enabled) out.unshift(line);
      else out.push(line);
    }
    // Magic (CMD_Cast, CMD_Mix): anywhere out of a fight.
    out.push({ label: 'Cast', act: () => {}, magic: 'cast' });
    out.push({ label: 'Mix', act: () => {}, magic: 'mix' });
    // A gem's map (CMD_Peer): grey with none.
    out.push({ label: counted('Peer at a gem', s.gems), enabled: s.gems > 0, act: () => {}, run: () => this.peer() });
    // A camp (CMD_HoleUp): in Britannia, on foot.
    // At the head of the menu where a camp now would heal (camp.ts campWanted, Ultima V's); else in its place, its note
    // saying where it would heal no one.
    const note = camp.enabled ? restNote(this.g) : undefined;
    if (!town && !leadCamp) out.push(note ? { ...camp, note } : camp);
    if (!hint) out.push(searchLine);
    out.push(...horseAttacks);
    // Look (look.ts, the port's: the owner's, 2026-12-01): a way asked, what is there said in the log, no turn.
    out.push({ label: 'Look', act: () => {}, run: () => this.lookCommand() });
    // Locate (CMD_Locate): in Britannia, with a sextant.
    if (!town && s.sextants > 0) out.push({ label: 'Locate', act: () => {}, run: async () => (this.locate(), true) });
    // Ready and Wear (CMD_Ready, CMD_Wear: arms.ts): who, then what from the stock. (New Order is the Pause menu's
    // Party order, and N.)
    out.push({ label: 'Ready weapon', act: () => {}, run: () => readyCommand(this.g, this.useView, 'weapon', true) });
    out.push({ label: 'Wear armour', act: () => {}, run: () => readyCommand(this.g, this.useView, 'armour', true) });
    // Ztats (CMD_Ztats, ztats.ts): the party's pages - no turn, the clock still (the owner's).
    out.push({ label: plainName(this.g, 'Ztats'), act: () => {}, run: () => this.ztats(true) });
    // The eight virtues' bands are the journal's Virtues page (journalPages.ts): no line of their own (the owner's,
    // 2026-12-01).
    // The journal (journalScreen.ts, the port's): a look, no turn.
    out.push({ label: 'Journal', act: () => {}, run: () => this.look('Journal', () => journalScreen(this.g, this.journalView)) });
    // The world map (worldMap.ts, Ultima V's): a look, no turn - wherever the page has one (none below ground).
    if (this.g.hooks.showMap) out.push({ label: 'Map', act: () => {}, run: () => this.look('Map', () => this.worldMap()) });
    // A chest underfoot (CMD_Get), else one beside the party, taken from where it lies (chest.ts chestBeside; the owner's,
    // 2026-12-08): first of all, wherever it is (playtest F31; the owner's, 2026-12-18). A town's own chest costs karma:
    // Steal chest (Ultima V's port), the same Get underneath.
    const chestHere = s.flying ? null : chestUnder(this.g);
    const beside = s.flying || chestHere !== null ? null : chestBeside(this.g);
    const chest = chestHere ?? (beside ? chestUnder(this.g, beside) : null);
    if (chest !== null)
      out.unshift({
        label: chest === 'map' ? 'Steal chest' : 'Get chest',
        act: () => {},
        chest: true,
        ...(beside ? { chestAt: beside } : {}),
      });
    // No Pass: B passes (the owner's, 2026-12-01).
    return out;
  }

  /** A key: whether it was a command (the turn passes) or not. */
  /** A command: true, the turn passes; false, no such command ("Bad command!"); 'held', backed out of, nothing said. */
  /** The square `d` of the party as the view has it now, its creatures and the gate on it (view.ts around). */
  private ahead(d: Dir): number {
    const a = this.near;
    return d === 'N' ? a.north : d === 'S' ? a.south : d === 'E' ? a.east : a.west;
  }

  /** What follows a move made (`ahead`: the square `d` of the party before it): a slow kept to be made again. */
  private async afterMove(d: Dir, moved: Moved, ahead: number): Promise<void> {
    const g = this.g;
    const s = this.p;
    // (a step slowed spent its turn as a step does, C_2B19's; a sail held never stepped)
    if (moved === 'moved' || (moved === 'slowed' && !isShip(s.transport))) afterStep(g, d);
    this.walked = moved === 'moved' || moved === 'slowed' || moved === 'stayed' ? { location: s.location, fights: fightCount } : null;
    if (moved === 'slowed') {
      const hp = s.members.slice(0, s.size).reduce((n, m) => n + m.hp, 0);
      this.again = { d, x: s.x, y: s.y, location: s.location, transport: s.transport, ahead, mark: logMark(g), hp };
    }
    if (moved === 'shrine') await this.toSpiritualityShrine();
    if (moved === 'left') {
      leave(g, (t) => this.say(t));
      autosave(g); // as Ultima V saves each time the party comes out of a place (run.ts)
    }
  }

  /** C_2A91: both moons full, the gate is the Shrine of Spirituality's door (the screen flashed, Gra_09). */
  private async toSpiritualityShrine(): Promise<void> {
    const g = this.g;
    // (sounding.ts flash: in Enhanced a moment's pulse, the sound going on, as Ultima V's)
    await flash(g, async () => {
      await playEffect(g, 'moongate');
      await g.p.sleep(FLASH_MS);
    });
    await shrine(g, this.shrineView, SPIRITUALITY_SHRINE);
  }

  /**
   * Whether the step a slow held goes on by itself, its turn done (the owner's, 2026-11-30, every mode): the party
   * where it stood, as it was, nothing said or suffered meanwhile, the square still as it was, and no other command
   * pressed. A press of its own way meanwhile is the one it goes on for (dropped); another key is kept for the prompt
   * (typed). At once, no beat waited (the owner's, 2026-12-03): a beat stood the party still on every slow, a stutter
   * across rough ground, where at once the step lands on the held key's own beat - the key repeats a pace after the
   * press that was slowed (ui/holds.ts), so the walk keeps its even step and its glide.
   */
  private goesOn(a: Again): boolean {
    const g = this.g;
    const s = this.p;
    if (g.inDungeon || !awake(s) || s.location !== a.location || s.x !== a.x || s.y !== a.y || s.transport !== a.transport) return false;
    const hp = s.members.slice(0, s.size).reduce((n, m) => n + m.hp, 0);
    if (logMark(g) !== a.mark || hp < a.hp || this.ahead(a.d) !== a.ahead) return false;
    const raw = g.p.pollKey();
    if (raw === 0) return true;
    const k = padKey(g, raw);
    if (k === 0 || k === DIR_KEY[a.d]) return true;
    this.typed = k;
    return false;
  }

  /** The step or sail a slow held, made again (move.ts move's `again`): a move of its own, folding as one. */
  private async stepAgain(a: Again): Promise<void> {
    const g = this.g;
    g.text.moving = true;
    const moved = move(this, a.d, true);
    await this.sounded();
    await this.afterMove(a.d, moved, a.ahead);
  }

  private async command(raw: number): Promise<boolean | 'held' | Back> {
    const g = this.g;
    // Start, Select, Escape, a lost focus: the Pause menu (pause.ts) - no turn, the clock held, the prompt standing.
    if (opensPause(g, raw, false)) {
      // Party order chosen there: New Order asked as the command it is (the turn spent once done).
      if ((await this.pause()) === 'partyOrder') return newOrder(g, this.useView);
      this.clockStill = true;
      return 'held';
    }
    const dirs: Partial<Record<number, Dir>> = { [K.Up]: 'N', [K.Down]: 'S', [K.Left]: 'W', [K.Right]: 'E' };
    const d = dirs[raw];
    // Walking into someone in a town talks to them, as A's menu's Talk would (Ultima V's town.ts bump, the owner's,
    // 2026-11-27): a person - one with nothing to say answers Talk's "Funny, no response!" (the owner's, 2026-12-06: the
    // castle's children were Blocked) - and a merchant across a counter. A beast with nothing to say, and a wall, are
    // Blocked, named in Enhanced (talkable).
    if (d && this.talkable(d)) {
      await this.talk(d);
      return true;
    }
    // And into a door east or west, opens it - a locked one says "Locked!": the key is spent by the Jimmy command
    // alone (Pick lock), never by a bump (Ultima V's town.ts bump, the owner's, 2026-11-27, 2026-12-06). The PC opens
    // sideways only (town.ts STEP).
    if ((d === 'E' || d === 'W') && this.g.town) {
      const x = this.p.x + (d === 'E' ? 1 : -1);
      const t = x >= 0 && x <= 0x1f ? this.g.town.map[this.p.y * 32 + x] : -1;
      const way = d === 'E' ? 'East' : 'West';
      const say = (text: string): void => this.say(text);
      // A locked one says so, the "Blocked!" tone and the keys typed ahead let go (the owner's, 2026-12-06): Pick lock,
      // A's menu's line beside it, spends a key.
      if (t === 0x3a) {
        say('Locked!');
        this.effect('blocked');
        g.p.flushKeys();
        await this.sounded();
        return true;
      }
      if (t === 0x3b) {
        say(`Open: ${way}`);
        open(g, d, say);
        await this.sounded();
        return true;
      }
    }
    // In Britannia, on foot or horseback, walking into an evil creature attacks it (Ultima V's outdoors.ts; the owner's,
    // 2026-11-27, evil alone): the Attack A's line makes; and sailing into one the ship faces (Ultima V's ship, the
    // owner's, 2026-12-06) - facing another way, the press turns the ship, as ever. One not evil, whose attack costs
    // karma, is Blocked, named in Enhanced (MoveWorld.figure); in a town walking into anyone never attacks.
    const t = this.p.transport;
    const facing = isShip(t) && t === SHIP_W + { W: 0, N: 1, E: 2, S: 3 }[d ?? 'W'];
    if (d && !g.town && !this.p.flying && (t === ON_FOOT || t === HORSE_W || t === HORSE_E || facing)) {
      const foe = attackable(g, d);
      if (foe >= 0 && !costsKarma(g, foe)) {
        this.say(`Attack: ${{ N: 'North', E: 'East', S: 'South', W: 'West' }[d]}`);
        return this.attack(d, true);
      }
    }
    // A step off a town's edge asks first in Enhanced (Ultima V's town.ts, the owner's, 2026-11-27): Stay, or B, keeps
    // the party where it stood, no turn. The keys held let go, so a direction held does not ask again and again.
    if (d && this.offEdge(d) && enhanced(g)) {
      g.p.breakHolds?.();
      const loc = this.p.location;
      const place = loc === 1 ? 'the castle' : g.data.exe.placeNames[loc - 1];
      // The question in the log, as Ultima V asks it, its answers in a box low in the view (playList.ts), the answer
      // said after it.
      this.say(`Leave ${place}?`);
      const i = await chooseInPlay(g, `Leave ${place}?`, [{ label: 'Leave' }, { label: 'Stay' }], 0, () => this.panel());
      this.say(i === 0 ? 'Leave' : 'Stay');
      this.refresh();
      if (i !== 0) {
        this.clockStill = true;
        return 'held';
      }
    }
    if (d) {
      // A move - a step, a ship's turn or sail, the balloon's "Drift Only!": said again, it folds with a count (ui/text.ts),
      // as Ultima V's outdoors.ts and town.ts move.
      g.text.moving = true;
      const ahead = this.ahead(d);
      const moved = move(this, d);
      await this.sounded();
      await this.afterMove(d, moved, ahead);
      return true;
    }
    const k = upper(raw);
    if (k === Pad.A || k === K.Enter) {
      // B one level back (playList.ts BACK): a command's first question backed out of opens the menu again, its bar
      // where it was.
      for (let at = 0; ; ) {
        const items = this.offers();
        // The bar on Ztats: the members' experience on the panel (ztats.ts watchXp, Enhanced).
        const unwatch = watchXp(g, this.ztatsView, (bar) => items[bar]?.label === plainName(g, 'Ztats'));
        // And on Cast or Mix, the party's magic (magic.ts watchMana).
        const unmana = watchMana(
          g,
          (w) => this.panel(w),
          (bar) => items[bar]?.magic !== undefined,
        );
        let i: number;
        try {
          // A box low in the view, the map going on round it (playList.ts, Ultima V's playRows).
          i = await chooseInPlay(g, 'Commands', items, at, () => this.panel());
        } finally {
          unmana();
          unwatch();
        }
        this.refresh();
        // B out of the menu: no command, as Ultima V's (input.ts commandKey: none chosen, the prompt waits on) -
        // nothing said, no turn, the clock held, the prompt standing.
        if (i < 0) {
          this.clockStill = true;
          return 'held';
        }
        const done = await this.offered(items[i]);
        if (done !== BACK) return done;
        this.clockStill = false; // (a look backed out of held it: the command chosen next decides)
        at = i;
      }
    }
    // B (Space, X on a keyboard read as a controller) passes - but for the B that just backed out of a menu, come
    // twice (playList.ts bounced, Ultima V's): nothing. Ultima V's X attacks - Fire aboard a ship, its guns the attack
    // there - and its Y casts.
    if (bounced(g, k)) {
      this.clockStill = true;
      return 'held';
    }
    if (k === K.Space || k === Pad.B) {
      this.pass();
      return true;
    }
    return this.lettered(k);
  }

  /**
   * Whether Talk that way finds someone (talk.ts talkTo), in a town: anyone beside the party with a word to say, or a
   * person with none (Talk's "Funny, no response!"; a beast or a creature with none is Blocked, named - a bull, a
   * horse, the Den's balron and serpents: the owner's, 2026-12-06), or a merchant (0x52) across a counter (0x60-0x7E)
   * whose shop the counter's row names (shops.ts shopAt).
   */
  private talkable(d: Dir): boolean {
    const town = this.g.town;
    if (!town) return false;
    const s = this.p;
    const n = this.npcs;
    const [dx, dy] = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] }[d];
    const at = (x: number, y: number): number => {
      for (let i = 0; i < 32; i++) if (n.baseTile[i] && n.x[i] === x && n.y[i] === y) return i;
      return -1;
    };
    const [cx, cy] = [s.x + dx, s.y + dy];
    const beside = at(cx, cy);
    if (beside >= 0 && (n.talk[beside] || person(n.baseTile[beside]))) return true;
    const counter = cx >= 0 && cy >= 0 && cx <= 31 && cy <= 31 ? town.map[cy * 32 + cx] : -1;
    const across = at(cx + dx, cy + dy);
    return counter >= 0x60 && counter <= 0x7e && across >= 0 && n.baseTile[across] === 0x52 && shopAt(this.g, cy) >= 0;
  }

  /** Whether a step `d` on foot or horse would take the party past a town's edge (move.ts: 'left'). */
  private offEdge(d: Dir): boolean {
    if (!this.g.town) return false;
    const [dx, dy] = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] }[d];
    const [x, y] = [this.p.x + dx, this.p.y + dy];
    return x < 0 || y < 0 || x > 0x1f || y > 0x1f;
  }

  /** Talk that way, named as T names it (askDir: "Talk-East", Ultima V's shape), the topics asked on lines of their own. */
  private async talk(d: Dir): Promise<void> {
    this.say(`Talk-${{ N: 'North', E: 'East', S: 'South', W: 'West' }[d]}`);
    await talkTo(this.g, d, this.shopView);
  }

  /** A line of A's menu done, as `command` answers - or BACK, B at its first question: the menu again. */
  private async offered(item: Offer): Promise<boolean | 'held' | Back> {
    const g = this.g;
    const { talk, attack, chest, magic, run } = item;
    if (run) return run();
    if (magic === 'cast') return this.cast(true);
    if (magic === 'mix') return (await mixCommand(g, this.magicView), true); // a command: the turn passes, as 1985's
    if (talk) await this.talk(talk);
    else if (attack) {
      // Named as the key's Attack names it (askDir: "Attack: East").
      this.say(`Attack: ${{ N: 'North', E: 'East', S: 'South', W: 'West' }[attack]}`);
      return this.attack(attack);
    } else if (chest) return this.getChest(true, item.chestAt);
    else item.act();
    return true;
  }

  /** The other keys at the prompt: X, Y, and Classic input's letters (1985's commands). */
  private async lettered(k: number): Promise<boolean | 'held'> {
    const g = this.g;
    if (k === Pad.X) {
      const ship = isShip(this.p.transport);
      const d = await this.askDir(ship ? 'Fire Dir: ' : 'Attack: ');
      if (!d) {
        // Backed out of (B): nothing done, as Ultima V's - no turn, the clock held.
        this.clockStill = true;
        return 'held';
      }
      return ship ? this.fire(d) : this.attack(d);
    }
    if (k === Pad.Y) return this.cast();
    if (k === 0x47) return this.getChest();
    if (k === 0x43) return this.cast();
    if (k === 0x4d) return (await mixCommand(g, this.magicView), true);
    if (k === 0x50) return this.peer();
    if (k === 0x53) return (await search(g, this.searchView)) || 'held';
    if (k === 0x55) return (await useCommand(g, this.useView)) || 'held';
    if (k === 0x48) return this.holeUp();
    if (k === 0x4c) return (this.locate(), true);
    if (k === 0x5a) return this.ztats();
    // R, W and N (CMD_Ready, CMD_Wear, CMD_NewOrder: arms.ts).
    if (k === 0x52) return readyCommand(g, this.useView, 'weapon');
    if (k === 0x57) return readyCommand(g, this.useView, 'armour');
    if (k === 0x4e) return newOrder(g, this.useView);
    // `?`: the journal, a key 1985 never read (every letter is one of its commands).
    if (k === JOURNAL_KEY) return this.look('Journal', () => journalScreen(g, this.journalView));
    // `#`: the world map, another key 1985 never read.
    if (k === MAP_KEY && g.hooks.showMap) return this.look('Map', () => this.worldMap());
    if (k === 0x46) {
      const d = await this.askDir('Fire Dir: ');
      return d ? this.fire(d) : false;
    }
    if (k === 0x41) {
      const d = await this.askDir('Attack: ');
      return d ? this.attack(d) : false;
    }
    if (k === 0x45) {
      await this.enter();
      return true;
    }
    // O and J ask which way (the d-pad's arrows); K and D need none.
    if (k === 0x4f || k === 0x4a) {
      const d = await this.askDir(k === 0x4f ? 'Open: ' : 'Jimmy lock! Dir: ');
      if (d) (k === 0x4f ? open : jimmy)(g, d, (t) => this.say(t));
      return d !== null;
    }
    if (k === 0x4b) {
      klimb(g, (t) => this.say(t));
      return true;
    }
    if (k === 0x54) {
      const d = await this.askDir('Talk-');
      if (d) await talkTo(g, d, this.shopView);
      return d !== null;
    }
    if (k === 0x44) {
      descend(g, (t) => this.say(t));
      return true;
    }
    if (k === 0x42) {
      this.boardCraft();
      return true;
    }
    if (k === 0x58) {
      xit(this);
      return true;
    }
    if (k === 0x59) {
      yell(this);
      return true;
    }
    return false;
  }

  /**
   * CMD_Ztats (ztats.ts): a look that costs no turn (the owner's) - nor the clock's tick before the next prompt: the
   * wind, the moons and the creatures' frames as they were.
   */
  private async ztats(): Promise<'held'>;
  private async ztats(fromMenu: boolean): Promise<'held' | Back>;
  private async ztats(fromMenu = false): Promise<'held' | Back> {
    this.clockStill = true;
    return ztatsCommand(this.g, this.ztatsView, fromMenu);
  }

  /** CMD_Cast (magic.ts), and the view as the spell left it: backed out of or refused before it was paid, 'held'. */
  private async cast(): Promise<boolean | 'held'>;
  private async cast(fromMenu: boolean): Promise<boolean | 'held' | Back>;
  private async cast(fromMenu = false): Promise<boolean | 'held' | Back> {
    const cast = await castCommand(this.g, this.magicView, fromMenu);
    this.refresh();
    this.panel();
    return cast || 'held';
  }

  /** CMD_HoleUp (camp.ts): the camp, and the map again after it; no turn where its question was backed out of. */
  private async holeUp(): Promise<boolean | 'held'> {
    const made = await holeUp(this.g, this.campView);
    this.still = null;
    this.win = follow(this.win, this.p.x, this.p.y); // (through a gate: the window where the party now is)
    this.refresh();
    this.panel();
    return made || 'held';
  }

  /**
   * A look that spends no turn (Virtues, the journal, the mirror): its name said in the log, as Ztats, Search and Peer
   * say theirs, so the next prompt stands on a line of its own; the clock held for it, as Ztats holds it.
   */
  private async look(name: string, show: () => Promise<unknown>): Promise<'held'> {
    this.say(name);
    this.clockStill = true;
    await show();
    return 'held';
  }

  /** Look (look.ts): a way asked, what is there said in the log; no turn - B backs out, nothing said but the way. */
  private async lookCommand(): Promise<'held' | Back> {
    this.clockStill = true;
    const d = await this.askDir('Look: ');
    if (!d) return BACK;
    this.say(lookAt(this.g, d));
    return 'held';
  }

  /**
   * CMD_Locate: "Locate position with sextant", the party's latitude and longitude, each two letters A-P (the square's
   * sixteens, then its ones: y, then x) - in Britannia with a sextant; without one "What?", elsewhere "Not Here!".
   */
  private locate(): void {
    const g = this.g;
    const s = this.p;
    const l = g.data.exe.items.locate;
    const letter = (n: number): string => String.fromCharCode(0x41 + (n & 0x0f));
    const pair = (v: number): string => `${letter(v >> 4)}'${letter(v)}`;
    if (s.location !== 0 || g.inDungeon) return this.say(g.data.exe.items.common.notHere);
    if (s.sextants <= 0) return this.say(`${l.with}${g.data.exe.items.common.what}`);
    this.say(`${l.with}${l.sextant}${pair(s.y)}${l.longitude}${pair(s.x)}"`);
  }

  /** The world map over the screen (the page's: worldMap.ts), till it is closed. */
  private async worldMap(): Promise<void> {
    await this.g.hooks.showMap?.(false);
  }

  /** CMD_Peer (peer.ts): a gem's map, the view and panel again after it. */
  private async peer(): Promise<boolean> {
    await peer(this.g, this.visionView, (t) => this.say(t));
    this.refresh();
    this.panel();
    return true;
  }

  /**
   * CMD_Get: the chest underfoot, opened by the member picked ("Who opens?"), one able to - from the A menu
   * (`fromMenu`), by the most dexterous able, unasked. False if none is picked; 'held' where Story's question was
   * answered No.
   */
  private async getChest(): Promise<boolean | 'held'>;
  private async getChest(fromMenu: boolean, at?: Square): Promise<boolean | 'held' | Back>;
  private async getChest(fromMenu = false, at?: Square): Promise<boolean | 'held' | Back> {
    const g = this.g;
    const s = this.p;
    const say = (t: string): void => this.say(t);
    if (s.flying) {
      say('Drift Only!');
      return true;
    }
    // The command named first, as 1985 echoes it; then a town's own chest's Story question, where it would lose an
    // Eighth (virtue.ts keepsEighth), after the opener, so B at "Who opens?" never asks it again - No leaves it named,
    // no turn. From the A menu nothing is asked: the most dexterous able opens it, named (Ultima V's bump to act; the
    // owner's, 2026-12-09); the keyboard's G asks, as 1985 did, where more than one could.
    say('Get Chest!');
    const able = (i: number): boolean => s.members[i].status === 'G' || s.members[i].status === 'P';
    let who = 0;
    if (s.size > 1 && fromMenu) {
      who = deftest(g, able);
      if (able(who)) say(`${s.members[who].name} opens.`);
    } else if (s.size > 1) {
      who = await pickMember(g, () => this.panel(), g.data.exe.dungeon.lines.whoOpens, { able, alone: able, start: deftest(g, able) }); // on the panel
      if (who < 0) return false;
    }
    if (chestUnder(g, at) === 'map' && !(await keepsEighth(g, chestRisk(g)))) {
      this.refresh();
      return 'held';
    }
    if (!able(who)) {
      say('Disabled!');
      return true;
    }
    openChest(g, who, say, at);
    this.panel();
    return true;
  }

  /**
   * CMD_Attack `d`, and the fight with whoever is there - Story's question first where attacking the innocent would
   * lose an Eighth (virtue.ts keepsEighth): 'held' on No, no turn.
   */
  private async attack(d: Dir, bump = false): Promise<true | 'held'> {
    const g = this.g;
    const at = this.p.flying ? -1 : attackable(g, d);
    if (at >= 0 && costsKarma(g, at) && !(await keepsEighth(g, attackRisk(g)))) {
      this.refresh();
      return 'held';
    }
    const slot = attackAt(g, d, (t) => this.say(t));
    // A walk into an evil creature may be a quick fight (quickFights.ts); the player's Attack never is.
    if (slot !== null) await this.fightWith(slot, true, bump);
    return true;
  }

  /**
   * CMD_Fire `d`, Story's question first where its broadside on a creature not evil would lose an Eighth (virtue.ts
   * keepsEighth): 'held' on No, nothing fired, no turn.
   */
  private async fire(d: Dir): Promise<true | 'held'> {
    if (!(await keepsEighth(this.g, fireRisk(this.g, d)))) {
      this.refresh();
      return 'held';
    }
    fire(this.g, d, (t) => this.say(t));
    await this.shotsShown();
    return true;
  }

  /** What Enhanced draws over the sea for shot frame `f` in flight (shots.ts missileOver); null: its tile laid as 1985's. */
  private shotOver(f: ShotFrame): { tile: number; tint?: number } | null {
    return !f.hit && enhanced(this.g) && this.g.draw.icon ? missileOver(this.g, f.tile) : null;
  }

  /**
   * Enhanced: the ball in flight a whole round shot over the sea, as a fight's missiles fly (shots.ts missileOver) -
   * drawn with every view of it, the sea's own moving under it.
   */
  private shotDrawn(): void {
    const f = this.shot;
    const over = f && !this.g.town && this.shotOver(f);
    if (!f || !over) return;
    const [vx, vy] = [(f.x - this.g.s.x + 5) & 0xff, (f.y - this.g.s.y + 5) & 0xff];
    if (vx > 10 || vy > 10 || this.view[vy * 11 + vx] === UNSEEN) return;
    this.g.draw.icon?.(over.tile, 8 + vx * 16, 8 + vy * 16, 16, false, over.tint);
  }

  /** The turn's shots on Britannia's map shown (wanderers.ts shotsShown), in Britannia still; then gone either way. */
  private async shotsShown(): Promise<void> {
    if (this.g.s.location !== 0 || partyDead(this.p)) {
      this.g.shots = [];
      return;
    }
    try {
      await shotsShown(this.g, (frame) => {
        this.shot = frame;
        this.refresh();
      });
    } finally {
      this.shot = null;
    }
  }

  /** CMD_Board (move.ts board): a ship boarded, the karma's firsts of it (combat.ts shipBoarded). */
  private boardCraft(want?: number): void {
    const since = logMark(this.g);
    const slot = board(this, want);
    if (slot !== null) shipBoarded(this.g, slot, (t) => this.say(t), since);
    // The balloon boarded the first time, in Story and Modern: how it goes up, for a direction only says "Drift Only!"
    // (the owner's, 2026-12-11); kept among the tips given, so once a game.
    const g = this.g;
    if (this.p.transport === BALLOON && g.options.rules !== 'classic' && !g.tipsShown.has('balloon')) {
      g.tipsShown.add('balloon');
      this.say('Tip: Climb to take off!');
    }
  }

  /**
   * C_7DFE: a fight with the one in `slot` (taken off the map), then the map again; `provoked`, the party began it.
   * `wandering`: a creature come at the party or walked into, out in Britannia - played out at once as a quick fight
   * where it may be (quickFights.ts), else on the field as ever.
   */
  private async fightWith(slot: number, provoked = false, wandering = false): Promise<Ending> {
    const mayBeQuick = wandering && !this.g.town;
    if (mayBeQuick && mayFightQuickly(this.g)) await this.viewAsItStands();
    const { tile, from } = takeFromMap(this.g, slot);
    const quick = mayBeQuick ? await quickFight(this.g, tile, from, this.quickView, provoked) : null;
    const how = quick ?? (await startFight(this.g, this.combatView, tile, from, foesTurn, undefined, provoked));
    this.refresh();
    this.panel();
    return how;
  }

  /**
   * Before a quick fight's flash (the owner's, 2026-12-16): the view drawn as the turn left it where the party stepped
   * since it was last drawn - a creature that came at the party as it stepped is flashed where it now stands, not over
   * the view of before the step, where it stood a square off and was shown twice. In Smooth motion the step's glide is
   * let run first. Where the party has not stepped (a walk into a creature), the view is as it stands already.
   */
  private async viewAsItStands(): Promise<void> {
    const g = this.g;
    const at = this.scene.origin;
    if (at && at.x === ((g.s.x - 5) & 0xff) && at.y === ((g.s.y - 5) & 0xff)) return;
    this.refresh();
    if (enhanced(g) && g.options.smoothMotion) await g.p.sleep(GLIDE_MS);
  }

  /**
   * A Pass (1985's w_Pass), noted for the place's people (passAside); aloft in the balloon "Drift", the turn's wind
   * carrying it, so a long float folds as "Drift (x100)" (the owner's, 2026-12-11, every mode).
   */
  private pass(): void {
    this.g.text.moving = true; // passed again, it folds with a count as a move does: "Pass (x3)" (Ultima V's commands.ts)
    const aloft = this.p.transport === BALLOON && this.p.flying !== 0 && !this.inTown;
    this.say(aloft ? 'Drift' : 'Pass');
    this.passed = true;
  }

  /** The Pause menu (pause.ts) over the screen as it stands, the screen drawn again after. */
  private async pause(): Promise<'partyOrder' | void> {
    return pauseMenu(this.g, {
      redraw: () => {
        this.refresh();
        this.panel();
      },
      relayout: () => this.relayout(),
    });
  }

  /**
   * The Pause menu over a menu in play (g.play.pause: Start or Select there), the menu as it was after - drawn again by
   * the menu itself (game/menu.ts PAUSED) over the screen put back here, a townsman's words too (in a talk). A command
   * is part done: its saving, Party order and Cheats grey (pause.ts overMenu). The menu's own watchers (a spell's card,
   * Ztats' experience, a page's keys) put aside while the Pause menu is up, given back after.
   */
  private async pauseOverMenu(): Promise<void> {
    const g = this.g;
    const { choiceWatch, choiceKey, choiceSeen } = g;
    g.choiceWatch = g.choiceKey = g.choiceSeen = null;
    try {
      await pauseMenu(
        g,
        {
          redraw: () => {
            // The view whole: the Pause menu's panel lay over all of it, the boxes' squares too (g.covers, which a
            // talk's menu and the speech box set again as they are drawn over it: game/menu.ts restoreView's way).
            g.covers.delete('menu');
            g.covers.delete('speech');
            this.refresh();
            this.panel();
            redrawBox(g);
          },
          relayout: () => this.relayout(),
        },
        { overMenu: true },
      );
    } finally {
      Object.assign(g, { choiceWatch, choiceKey, choiceSeen });
    }
  }

  /**
   * The screen laid out again for a new interface, look or font (the Pause menu's settings; Ultima V's layout.ts
   * relayout): the dungeon's small map lifted (its place is the interface's), the log's rows that both interfaces' logs
   * hold kept and put back, its cursor on the same screen row, everything else of the text let go - the frame, the
   * panel and the borders drawn afresh - and the view, the panel, the moons and the wind (or the level) drawn again.
   */
  private async relayout(): Promise<void> {
    const g = this.g;
    const t = g.text;
    liftDungeonMap(g);
    const log = t.windows[MESSAGES];
    const row = log.top + log.y;
    // The prompt standing (its command, the Pause menu, under way): drawn again in the new interface's style.
    const standing = g.promptAt !== null && g.promptAt === logCursor(g);
    const putBack = t.keep(0x18, LOG_TOP, LOG_RIGHT, 0x17);
    t.clearArea(0, 0, 0x27, 0x18);
    this.layout();
    putBack();
    const now = t.windows[MESSAGES];
    now.y = Math.max(0, Math.min(now.bottom - now.top, row - now.top));
    t.select(MESSAGES);
    if (standing) {
      const x = now.x;
      t.moveTo(0, now.y);
      printPrompt(g);
      t.moveTo(x, now.y);
      g.promptAt = logCursor(g);
    }
    this.refresh();
    this.panel();
  }

  /** Round and round, as U4_MAIN.C's main: never returns while the game goes on. */
  async run(): Promise<never> {
    const g = this.g;
    g.inPlay = true;
    // The Avatar in the game's look (a save taken up, a new game made), as Ultima V's restore draws it.
    g.draw.avatar?.(g.appearance, avatarLady(g));
    this.layout();
    // The log grows up from its foot, as Ultima V's (playScreen.ts journeyOnward): its first line on its last row.
    const log = g.text.windows[MESSAGES];
    g.text.select(MESSAGES);
    g.text.moveTo(0, log.bottom - log.top);
    this.tick();
    autosave(g);
    for (;;) {
      // The party fallen (death.ts raised): All is lost put to the player first - a save taken up, or Lord British's aid.
      await allIsLost(g, { say: (t) => this.say(t), redraw: () => (this.refresh(), this.panel()) });
      // The karma the game reads kept to the rules (karma/engine.ts): swapped where they were changed (the Pause menu's
      // Gameplay); nothing otherwise.
      syncEighths(g);
      // Below ground (DNG_main, dungeonPlay.ts) till out - saved on the dungeon's square, as from a place - or raised.
      if (g.inDungeon) {
        // A prompt standing goes below with the party, and comes back up with it (a cheat's Go to, Exit dungeon), so
        // neither side draws a second one beside it.
        const standing = await playDungeon(g, this.dungeonScreen, this.prompted);
        const at = logCursor(g);
        if (g.s.location === 0) {
          this.win = windowAt(this.p.x, this.p.y);
          g.restoreWorld();
          // A prompt standing gives its row to the save's note, which is no command of the prompt's.
          if (standing) {
            const t = g.text;
            t.select(MESSAGES);
            t.moveTo(0, t.win.y);
          }
          // Not where the Codex's voice sent the party out: the last save kept the Abyss's last level's.
          if (!sentOutOfChamber(g)) autosave(g);
        }
        this.prompted = standing && logCursor(g) === at;
        continue;
      }
      // A plain move's turn, the party where it went and no fight fought since: the panel drawn again where it changed.
      const w = this.walked;
      this.walked = null;
      const walked = !!w && w.location === this.p.location && w.fights === fightCount && !g.battle;
      if (this.clockStill) {
        this.clockStill = false;
        this.refresh();
        this.panel();
      } else this.tick(walked);
      let turn: boolean;
      musicAtPrompt(g); // the music for where the party is, a set piece's let go (music.ts)
      if (awake(this.p)) {
        const t = this.g.text;
        t.select(MESSAGES);
        // A turn begins at its prompt, as at Ultima V's (frame.ts commandPrompt): the last one's lines are those this
        // one may fold into (ui/text.ts endTurn) - but for a prompt still standing, whose turn goes on.
        if (!this.prompted) t.endTurn();
        // A step a slow held, made again by itself - no prompt, no key - its turn a turn as any.
        const again = this.again;
        this.again = null;
        if (again && this.goesOn(again)) {
          this.passed = false;
          this.prompted = false;
          await this.stepAgain(again);
          turn = !g.inDungeon;
        } else {
          t.font = 0;
          if (!this.prompted) printPrompt(g); // the prompt (still standing after a menu backed out of): enhanced.ts
          const prompt = logCursor(g);
          g.promptAt = prompt; // (the screen laid out again meanwhile draws it again: relayout)
          // A command waited for: a lost focus opens the Pause menu (Auto Pause, ui/pageHooks.ts).
          g.awaitingCommand = true;
          const typed = this.typed;
          this.typed = null;
          const k = typed ?? (await promptKey(g, () => this.idle()).finally(() => (g.awaitingCommand = false)));
          g.awaitingCommand = false;
          this.passed = false;
          const got = await this.command(k).finally(() => (g.promptAt = null));
          const done = got === BACK ? 'held' : got; // (no command asked from the prompt backs to a menu)
          await this.sounded();
          if (done === false) this.say('Bad command!');
          if (done === false) void playEffect(g, 'badCommand');
          // Nothing said and no turn (a menu backed out of, the Pause menu): the prompt stands where it was.
          this.prompted = done === 'held' && logCursor(g) === prompt;
          // Into a dungeon (Enter, Lord British's ladder): no turn of Britannia's or the town's (C_3EE4 goes to DNG_main).
          turn = done === true && !g.inDungeon;
        }
      } else {
        this.passed = false;
        this.prompted = false;
        this.g.text.endTurn(); // a turn of its own, as Ultima V's "Zzzzzz" after its prompt (town.ts)
        this.say('Zzzzz');
        await g.p.sleep(500);
        turn = true;
      }
      if (turn) {
        const { starved, hurt } = endTurn(this.p, (m) => this.rand(m), g.options.rules);
        if (starved) this.say('Starving!!!');
        if (hurt.length && !starved) void playEffect(g, 'poisoned');
        if (starved) void playEffect(g, 'starving');
        auraTurn(g); // the Apple II's end_turn (aura.ts)
        // C_9209: the square underfoot - swamp, the fields, lava (ground.ts).
        groundEffect(g, (t) => this.say(t));
        // C_10FD: no one left alive - Lord British raises the party (C_0EB1).
        if (partyDead(this.p)) {
          raised(g, (t) => this.say(t));
          continue;
        }
        // C_9209: the trolls under a bridge.
        if (trollAt(g)) {
          this.say('\nBridge Trolls!');
          const s = this.p;
          await startFight(g, this.combatView, TROLL, { slot: -1, x: s.x, y: s.y, ground: 0x17 }, foesTurn);
          this.refresh();
          this.panel();
          continue;
        }
        const town = this.g.town;
        if (town) {
          // Story and Modern: at the second Pass in a row, someone beside the party both times steps aside, their move
          // for the turn (Ultima V's 5f1dd61: townsfolk.ts passAside); Classic as 1985, the count never begun.
          const passed = this.passed && easedKarma(g.options.rules);
          const aside = passAside(town, this.npcs, this.p, passed, (count) => g.random(0, count - 1));
          // C_1C53: the place's people move after the party (C_5293), the doors shut (C_431D). Story and Modern: a
          // follower who has a conversation finds his way, off the line's squares where the ways tie (townsfolk.ts).
          const ways = easedKarma(g.options.rules) ? { line: this.lineSquares() } : null;
          const { attacker } = moveTownsfolk(town.map, this.npcs, this.p, (m) => this.rand(m), aside, ways);
          // The door swinging shut heard where it is in view (the view's eleven squares: Ultima V's town.ts).
          const d = town.door;
          if (d?.turns === 1 && Math.abs(d.x - this.p.x) <= 5 && Math.abs(d.y - this.p.y) <= 5) void playEffect(g, 'doorClose');
          closeDoor(town);
          if (attacker !== null) {
            // C_5293's aggressive townsman beside the party: "Attacked by", and the fight (C_7DFE).
            this.say(`Attacked by ${creatureName(this.g.data.exe, this.npcs.baseTile[attacker])}`);
            await this.fightWith(attacker, town.turnedOn === true);
          }
        } else {
          // The window follows the party, the balloon's drift too (1985's D_959C scrolls aloft as afoot).
          const was = this.win;
          this.win = follow(this.win, this.p.x, this.p.y);
          // The window scrolled or read afresh: what a spell changed outside it is the map's again (Dispel).
          if (this.win.x !== was.x || this.win.y !== was.y) g.restoreWorld((x, y) => inWindow(this.win, x, y));
        }
        if (!town && !this.p.flying) {
          // C_1C53 in Britannia: the whirlpools and twisters (C_7918), the creatures' turns (C_5712), new ones (C_5851).
          const say = (t: string): void => this.say(t);
          // Sunk and raised (C_0EB1 does not return), or killed where it stands: no more of Britannia's turn.
          const gone = (): boolean => {
            if (g.s.location !== 0) return true;
            if (partyDead(this.p)) raised(g, say);
            return g.s.location !== 0;
          };
          await this.hazardsShown(say); // the whirlpool's or twister's sounds waited out (sounding.ts soundAfter)
          if (gone()) continue;
          await creaturesTurn(
            g,
            this.win,
            say,
            this.wind,
            (slot) => this.fightWith(slot, false, true),
            () => this.shotsShown(),
          );
          if (gone()) continue;
          spawn(g, this.win);
          await this.hazardsShown(say);
          gone();
        }
      }
    }
  }
}
