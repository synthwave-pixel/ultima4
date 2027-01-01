/**
 * dungeonPlay.ts
 *
 * DNG_main (U4_DNG.C): play below ground - the prompt, a key, the command; a turn passed, C_87E2 (dungeon.ts
 * dungeonTurn), then the creature met or the room (C_8743, C_7FFD's loop: out of a room into another, again); and the
 * cell's effect (C_9209) once a turn has passed (B3: 1985 ran it before every prompt, so a turn in place or a bad key
 * sprang a trap again). Till the party climbs out (z -1: C_2747) or is raised by Lord British.
 *
 * Controller first: the d-pad as 1985's arrows - up Advance, down Retreat, left and right turn (free: no turn passes) -
 * or, with the whole map up, by the compass (compassStep);
 * A opens what can be done here (Klimb or Descend on a ladder, Search first where something lies, Get chest, Ignite,
 * Use, Cast, Mix, Peer, Camp, the map, Ztats, Journal); B passes; Y casts; X, the attack, has none to
 * make here. With Controller input a keyboard is that controller (keyboardPad.ts, the owner's): W A S D, Z, X, Q / C,
 * E / V, any other letter nothing. With Classic input the keyboard's letters as DNG_main's: C, D, G, H, I, K, M, P, S, U,
 * Z and Space; A B E F J L O T X Y "Not Here!" (a turn); anything else "Bad command" (none).
 */

import { K, Pad, TURN_LEFT, TURN_RIGHT } from '../../game/io.ts';
import { autosave } from '../../game/storage.ts';
import { upper } from '../../game/input.ts';
import { promptKey } from './keyboardPad.ts';
import type { Item } from '../../game/menu.ts';
import { saveOptions } from '../../game/settings.ts';
import { campWanted, holeUp, restNote, type CampView } from './camp.ts';
import { chestUnder, deftest, openChest } from './chest.ts';
import { fightRoom, startFight, type CombatView } from './combat.ts';
import { igniteByHand, keepLit } from './autoTorches.ts';
import { quickFight } from './quickFights.ts';
import { partyDead, raised } from './death.ts';
import {
  advance,
  cell,
  cellEffect,
  creatureMark,
  descend,
  dungeonTurn,
  here,
  klimb,
  ladderDown,
  ladderUp,
  leaveDungeon,
  meets,
  retreat,
  stepFrom,
  turn,
  EAST,
  NORTH,
  SOUTH,
  WEST,
} from './dungeon.ts';
import { foesTurn } from './foes.ts';
import type { U4Game } from './game.ts';
import { musicAtPrompt } from './music.ts';
import { journalScreen, JOURNAL_KEY, type JournalView } from './journalScreen.ts';
import { MAP_KEY } from './britFog.ts';
import { castCommand, castDispel, castShortcut, dispelLine, shortcutCasts, watchMana } from './magic.ts';
import { mixCommand } from './mix.ts';
import { awake } from './move.ts';
import { peer, type VisionView } from './peer.ts';
import { orbCost, search, somethingHere, type SearchView } from './search.ts';
import type { MagicView } from './spellCard.ts';
import { held, useCommand, useStones, type UseView } from './use.ts';
import { onAbyssAltar } from './abyss.ts';
import { byCompass, MAP_NAMES } from './levelMap.ts';
import { dungeonMapSource } from '../../game/dungeonMap.ts';

import { corridorOf, slide } from './corridorView.ts';
import { enhanced, logCursor, printPrompt } from './enhanced.ts';
import { watchXp, ztatsCommand, type ZtatsView } from './ztats.ts';
import { plainName } from './plainName.ts';
import { opensPause } from './pause.ts';
import { newOrder, readyCommand } from './arms.ts';
import { playEffect } from '../audio/effects.ts';
import { BACK, bounced, chooseInPlay, counted, type Back } from './playList.ts';
import { pickMember } from './memberPick.ts';
import { syncEighths } from './karma/engine.ts';

/** What the play screen gives the dungeon: the log, the panel, the view, the map going on, and each command's view. */
export interface DungeonScreen {
  say(text: string): void;
  panel(): void;
  /** The view drawn again (the line view below: dungeonView.ts). */
  draw(): void;
  idle(): void;
  combat: CombatView;
  magic: MagicView;
  search: SearchView;
  camp: CampView;
  use: UseView;
  vision: VisionView;
  journal: JournalView;
  ztats: ZtatsView;
  /** The Pause menu (pause.ts), where the screen has one: 'partyOrder' where Party order was chosen there. */
  pause?(): Promise<'partyOrder' | void>;
}

/** A command's answer: true, a turn passes; false, no such command ("Bad command"); 'held', none passes (a turn, B). */
type Done = boolean | 'held';
/** A line of A's menu, and what it does. */
type Offer = Item & { run: () => Promise<Done | Back> };

/** The text window of the messages (frame.ts Win). */
const MESSAGES = 2;
/** How long "Zzzzz" is shown, as Britannia's. */
const ASLEEP_MS = 500;
/** The letters DNG_main answers "Not Here!" (w_NotHere: a turn spent). */
const NOT_HERE = new Set('ABEFJLOTXY'.split('').map((c) => c.charCodeAt(0)));

/** CMD_Get below (C_722F): "Get Chest!", the chest opened by the member picked ("Who opens?"), or "Not Here!". */
async function getChest(g: U4Game, screen: DungeonScreen): Promise<Done>;
async function getChest(g: U4Game, screen: DungeonScreen, fromMenu: boolean): Promise<Done | Back>;
async function getChest(g: U4Game, screen: DungeonScreen, fromMenu = false): Promise<Done | Back> {
  const s = g.s;
  const say = (t: string): void => screen.say(t);
  // From the A menu (which offers it only on a chest) nothing is asked: the most dexterous able opens it, named
  // (Ultima V's bump to act; the owner's, 2026-12-09); the keyboard's G asks, as 1985 did, where more than one could.
  say(g.data.exe.dungeon.lines.getChest);
  if (chestUnder(g) === null) {
    say(g.data.exe.items.common.notHere);
    return true;
  }
  const able = (i: number): boolean => s.members[i].status === 'G' || s.members[i].status === 'P';
  let who = 0;
  if (s.size > 1 && fromMenu) {
    who = deftest(g, able);
    if (able(who)) say(`${s.members[who].name} opens.`);
  } else if (s.size > 1) {
    who = await pickMember(g, () => screen.panel(), g.data.exe.dungeon.lines.whoOpens, { able, alone: able, start: deftest(g, able) }); // on the panel
    if (who < 0) return 'held';
  }
  if (!able(who)) say(g.data.exe.dungeon.lines.disabled);
  else openChest(g, who, say);
  screen.panel();
  return true;
}

/**
 * After Klimb or Descend (a turn either way): a level reached by a ladder saved on (the port's: Ultima V's saves are the
 * player's, and Ultima IV's PC saved below with Q; a level is where a dungeon's way is won).
 */
function ladder(g: U4Game, went: boolean): true {
  if (went && g.s.z >= 0) autosave(g);
  return true;
}

/** A's menu below: what can be done here. */
export function dungeonOffers(g: U4Game, screen: DungeonScreen): Offer[] {
  const s = g.s;
  const say = (t: string): void => screen.say(t);
  const c = here(g);
  const out: Offer[] = [];
  if (ladderUp(c)) out.push({ label: plainName(g, 'Klimb'), run: async () => ladder(g, klimb(g, say)) });
  if (ladderDown(c)) out.push({ label: 'Descend', run: async () => ladder(g, descend(g, say)) });
  // Named by what it does there (Ultima V's Drink, the owner's, 2026-11-27): an orb touched, a fountain drunk from.
  const kind = c & 0xf0;
  const act = kind === 0x70 ? 'Touch (orb)' : kind === 0x90 ? 'Drink (fountain)' : kind === 0xb0 ? 'Search (altar)' : 'Search';
  const searchLine: Offer = { label: act, run: async () => (await search(g, screen.search)) || 'held' };
  // Story and Modern: an orb's touch, said on its line (decision 3).
  if ((c & 0xf0) === 0x70 && g.options.rules !== 'classic') searchLine.note = orbCost(g);
  const hint = somethingHere(g);
  if (hint) out.push(searchLine);
  // A camp that would heal (camp.ts campWanted, Ultima V's): after what the cell offers, at the head of the rest.
  const camp: Offer = { label: 'Camp', run: async () => (await holeUp(g, screen.camp)) || 'held' };
  const leadCamp = campWanted(g);
  if (leadCamp) out.push(camp);
  out.push({ label: counted('Ignite torch', s.torches), enabled: s.torches > 0, run: async () => (igniteByHand(g, say), true) });
  if (held(g).length) out.push({ label: 'Use', run: async () => (await useCommand(g, screen.use, true)) || 'held' });
  // On an altar of the Abyss with a stone held: the stones Used at once, first (abyss.ts).
  if (onAbyssAltar(g) && s.stones) out.unshift({ label: 'Use stones', run: async () => (await useStones(g, screen.use), true) });
  // The spells the moment calls for - a heal, a cure, a light in the dark - cast without asking who (magic.ts
  // shortcutCasts, Ultima V's).
  for (const sc of shortcutCasts(g)) out.push({ label: sc.label, run: async () => (await castShortcut(g, screen.magic, sc)) || 'held' });
  // A field ahead (magic.ts dispelLine; the owner's, 2026-12-14): Cast (Dispel) first, or grey just above Cast.
  const dl = dispelLine(g);
  if (dl) {
    const line: Offer = {
      label: dl.label,
      enabled: dl.enabled,
      ...(dl.note ? { note: dl.note } : {}),
      run: async () => (await castDispel(g, screen.magic, dl)) === 'cast' || 'held',
    };
    if (dl.enabled) out.unshift(line);
    else out.push(line);
  }
  out.push({ label: 'Cast', run: async () => (await castCommand(g, screen.magic, true)) || 'held' });
  out.push({ label: 'Mix', run: async () => (await mixCommand(g, screen.magic), true) });
  out.push({ label: counted('Peer at a gem', s.gems), enabled: s.gems > 0, run: async () => (await peer(g, screen.vision, say), true) });
  const note = restNote(g);
  if (!leadCamp) out.push(note ? { ...camp, note } : camp);
  // Ready and Wear (U4_DNG.C's R and W: arms.ts), as above ground; New Order the Pause menu's Party order, and N.
  out.push({ label: 'Ready weapon', run: () => readyCommand(g, screen.use, 'weapon', true) });
  out.push({ label: 'Wear armour', run: () => readyCommand(g, screen.use, 'armour', true) });
  if (!hint) out.push(searchLine);
  // The Enhanced screen's Change view (Ultima V's offers.ts switchDungeonView): the line view large and the small map
  // beside it, or the whole level's map large and the view small beside it - kept, no turn.
  if (enhanced(g))
    out.push({
      label: 'Change view',
      note: "The view large and the level's map small, or the other way round.",
      run: async () => {
        g.options.dungeonView = g.options.dungeonView === 'full' ? 'mini' : 'full';
        saveOptions(g.options);
        return 'held';
      },
    });
  // Retro's: the dungeon map (decision 7) in the corner, over the whole view, or off - Settings' "Dungeon map", no turn.
  const map = g.options.dungeonMap;
  if (!enhanced(g))
    out.push({
      label: `Map: ${MAP_NAMES[map]}`,
      note: "The level's map over the view: in a corner, over all of it, or none.",
      run: async () => {
        g.options.dungeonMap = map === 'off' ? 'small' : map === 'small' ? 'full' : 'off';
        saveOptions(g.options);
        return 'held';
      },
    });
  out.push({ label: plainName(g, 'Ztats'), run: () => ztatsCommand(g, screen.ztats, true) });
  // Looks that spend no turn, named in the log as Britannia's are (play.ts look), so the next prompt has a line of its own.
  out.push({ label: 'Journal', run: async () => (say('Journal'), await journalScreen(g, screen.journal), 'held') });
  // The maps (worldMap.ts, Ultima V's), this level's the first page (placeMaps.ts, #84): a look, no turn.
  if (g.hooks.showMap) out.push({ label: 'Map', run: async () => (say('Map'), await g.hooks.showMap?.(false), 'held') });
  // No Pass: B passes (command), folding with a count (the owner's, 2026-12-01).
  // In the dark with a torch to light, the torch first (Ultima V's offers.ts, the owner's, 2026-11-27): A twice is not
  // Klimb and out of the dungeon just entered on its ladder.
  if (s.flying === 0 && s.torches > 0) {
    const torch = out.findIndex((o) => o.label.startsWith('Ignite torch'));
    out.unshift(...out.splice(torch, 1));
  }
  // A chest on the cell, first of all (playtest F31; the owner's, 2026-12-18).
  if (chestUnder(g) !== null) out.unshift({ label: 'Get chest', run: () => getChest(g, screen, true) });
  return out;
}

/**
 * Whether the cell at (x, y) holds something the party would act on, or be acted on by, stepping into it - as the map
 * shows it (a trap not found being the passage it looks): a creature the view shows there, anything but bare passage
 * and a door; and rock, which only "Blocked!" would answer.
 */
function worthALook(g: U4Game, x: number, y: number): boolean {
  // A creature there the party can see (by its light): the cell's own mark, whatever the look draws (the corridor
  // shows more of the passage than the line view, and the rules are not the view's).
  if (g.s.flying !== 0 && creatureMark(cell(g, g.s.z, x, y))) return true;
  const kind = dungeonMapSource(g)?.level()?.kind(x, y) ?? 'floor';
  return kind !== 'floor' && kind !== 'door';
}

/**
 * A step by the compass (the port's, as Ultima V's dungeon.ts compassStep): with the whole map up the d-pad is north,
 * east, south and west. The way faced, Advance (a turn). Another way, the party turns to it - each quarter "Turn Left"
 * or "Turn Right", free as 1985's turning - and Advances; but where the step would meet something (worthALook) it only
 * turns, no turn passing, and the next press acts.
 */
function compassStep(g: U4Game, raw: number, say: (text: string) => void): Done {
  const s = g.s;
  const heading = raw === K.Up ? NORTH : raw === K.Right ? EAST : raw === K.Down ? SOUTH : WEST;
  if (heading !== s.facing) {
    const quarter = (heading - s.facing) & 3;
    if (quarter === 3) turn(g, -1, say);
    else for (let i = 0; i < quarter; i++) turn(g, 1, say);
    if (worthALook(g, ...stepFrom(s.x, s.y, heading))) return 'held';
  }
  return advance(g, say) || true;
}

/** DNG_main's switch: the key's command. */
async function command(g: U4Game, screen: DungeonScreen, raw: number): Promise<Done> {
  const say = (t: string): void => screen.say(t);
  const way = raw === K.Up || raw === K.Down || raw === K.Left || raw === K.Right;
  // A move - an advance, a retreat, a turn, a step by the compass: said again, it folds with a count (ui/text.ts), as
  // Ultima V's dungeon.ts move.
  if (way) g.text.moving = true;
  // The whole map up: the d-pad by the compass (compassStep).
  if (way && byCompass(g)) return compassStep(g, raw, say);
  if (raw === K.Up) return advance(g, say) || true; // blocked, a turn all the same
  if (raw === K.Down) return retreat(g, say) || true;
  if (raw === K.Left || raw === K.Right) {
    turn(g, raw === K.Left ? -1 : 1, say);
    return 'held';
  }
  // The right stick turns in place, whatever the d-pad does (Ultima V's TURN_LEFT, TURN_RIGHT): with the whole map up,
  // the one way to turn without a step.
  if (raw === TURN_LEFT || raw === TURN_RIGHT) {
    g.text.moving = true;
    turn(g, raw === TURN_LEFT ? -1 : 1, say);
    return 'held';
  }
  const k = upper(raw);
  if (k === Pad.A || k === K.Enter) {
    // B one level back (playList.ts BACK): a command's first question backed out of opens the menu again, its bar
    // where it was.
    for (let at = 0; ; ) {
      const items = dungeonOffers(g, screen);
      // The bar on Ztats: the members' experience on the panel (ztats.ts watchXp, Enhanced).
      const unwatch = watchXp(g, screen.ztats, (bar) => items[bar]?.label === plainName(g, 'Ztats'));
      // And on Cast or Mix, the party's magic (magic.ts watchMana).
      const unmana = watchMana(
        g,
        (w) => screen.magic.panel(w),
        (bar) => items[bar]?.label === 'Cast' || items[bar]?.label === 'Mix',
      );
      let i: number;
      try {
        i = await chooseInPlay(g, 'Commands', items, at, () => screen.panel()); // a box low in the view (playList.ts)
      } finally {
        unmana();
        unwatch();
      }
      screen.draw();
      if (i < 0) return 'held';
      const done = await items[i].run();
      if (done !== BACK) return done;
      at = i;
    }
  }
  // B (Space, X on a keyboard read as a controller) passes - but for the B that just backed out of a menu, come twice
  // (playList.ts bounced): nothing. Ultima V's Y casts. (X, its attack, has none to make here: a fight below begins as
  // the party meets its foes - nothing done, nothing said.)
  if (bounced(g, k)) return 'held';
  if (k === K.Space || k === Pad.B) {
    g.text.moving = true; // passed again, it folds with a count as a move does (Ultima V's commands.ts)
    say(g.data.exe.dungeon.lines.pass);
    return true;
  }
  if (k === Pad.X) return 'held';
  if (k === 0x43 || k === Pad.Y) return (await castCommand(g, screen.magic)) || 'held';
  if (k === 0x52) return readyCommand(g, screen.use, 'weapon');
  if (k === 0x57) return readyCommand(g, screen.use, 'armour');
  if (k === 0x4e) return newOrder(g, screen.use);
  if (k === 0x44) return ladder(g, descend(g, say));
  if (k === 0x47) return getChest(g, screen);
  if (k === 0x48) return (await holeUp(g, screen.camp)) || 'held';
  if (k === 0x49) return (igniteByHand(g, say), true);
  if (k === 0x4b) return ladder(g, klimb(g, say));
  if (k === 0x4d) return (await mixCommand(g, screen.magic), true);
  if (k === 0x50) return (await peer(g, screen.vision, say), true);
  if (k === 0x53) return (await search(g, screen.search)) || 'held';
  if (k === 0x55) return (await useCommand(g, screen.use)) || 'held';
  if (k === 0x5a) return ztatsCommand(g, screen.ztats);
  if (k === JOURNAL_KEY) return (say('Journal'), await journalScreen(g, screen.journal), 'held');
  if (k === MAP_KEY && g.hooks.showMap) return (say('Map'), await g.hooks.showMap(false), 'held');
  if (NOT_HERE.has(k)) {
    say(g.data.exe.items.common.notHere);
    void playEffect(g, 'badCommand'); // U4_DNG.C:69: w_NotHere, sound(2)
    return true;
  }
  return false;
}

/** Whether the party is still below and playing: not out (z -1) nor raised elsewhere. */
const below = (g: U4Game): boolean => g.inDungeon && g.s.z >= 0;

/** C_10FD: the party dead - raised by Lord British (C_0EB1), out of the dungeon. True if it was. */
function died(g: U4Game, screen: DungeonScreen): boolean {
  if (!partyDead(g.s)) return false;
  raised(g, (t) => screen.say(t));
  return true;
}

/**
 * C_87E2 after a command that spent a turn: the turn (dungeon.ts), then a creature met in the party's cell - a fight on
 * its cell's field (C_8743, C_7D50) - or, while the party stands in a room, the room (C_7FFD: out of one into another,
 * again).
 */
async function afterTurn(g: U4Game, screen: DungeonScreen): Promise<void> {
  const s = g.s;
  dungeonTurn(g, (t) => screen.say(t));
  screen.panel();
  if (died(g, screen)) return;
  const foe = meets(g);
  if (foe !== null) {
    const from = { slot: -1, x: s.x, y: s.y, ground: here(g) };
    // A wandering creature met in the corridor: a quick fight where it may be (quickFights.ts), else the field.
    if (await quickFight(g, foe, from, { say: (t) => screen.say(t) })) {
      screen.draw();
      screen.panel();
      return;
    }
    await startFight(g, screen.combat, foe, from, foesTurn);
    return;
  }
  while (below(g) && (here(g) & 0xf0) === 0xd0) {
    if ((await fightRoom(g, screen.combat, foesTurn)) === 'lost') return;
    screen.draw();
    screen.panel();
  }
}

/**
 * DNG_main: below ground till the party is out (C_2747) or raised. `prompted`, a prompt left standing above (a cheat's
 * Go to over it): not drawn again. Whether its own prompt still stands as the party comes out (Exit dungeon).
 */
export async function playDungeon(g: U4Game, screen: DungeonScreen, prompted = false): Promise<boolean> {
  const say = (t: string): void => screen.say(t);
  let passed = false;
  /** Where the party stood before the turn: a step onto a pit is a fall, a turn stood on it not. */
  let from = '';
  /** Where the log's cursor stood after the prompt, while it stands (play.ts's U4Play.prompted). */
  let prompt = prompted ? logCursor(g) : '';
  while (below(g)) {
    syncEighths(g); // the Eighths kept shared (play.ts's, each turn)
    // C_9209, once a turn has passed (B3) - a pit stepped onto, the party seen to fall into it in the corridor (the
    // slide); its "Pit!" and harm 1985's, every turn stood on it.
    if (passed) {
      const pit = (here(g) & 0xf0) === 0x80 && here(g) >= 0x88 && from !== `${g.s.z},${g.s.x},${g.s.y}`;
      cellEffect(g, say);
      screen.panel();
      if (died(g, screen)) return false;
      if (pit && corridorOf(g)) {
        screen.draw();
        await slide(g);
      }
    }
    // A torch lit for the player (Auto torches), before the view is drawn by it; a prompt still standing is answered by it.
    if (awake(g.s) && keepLit(g, say)) prompted = false;
    screen.draw();
    screen.panel();
    let done: Done;
    from = `${g.s.z},${g.s.x},${g.s.y}`;
    musicAtPrompt(g); // the music for where the party is, a set piece's let go (music.ts)
    if (awake(g.s)) {
      const t = g.text;
      t.select(MESSAGES);
      // A turn begins at its prompt, as at Ultima V's (frame.ts commandPrompt; play.ts run): but for one still standing.
      if (!prompted) t.endTurn();
      t.font = 0;
      if (!prompted) printPrompt(g); // the prompt (still standing after a menu backed out of): enhanced.ts
      prompt = logCursor(g);
      g.promptAt = prompt; // (the screen laid out again meanwhile draws it again: play.ts relayout)
      // A command waited for: a lost focus opens the Pause menu (Auto Pause, ui/pageHooks.ts).
      g.awaitingCommand = true;
      const k = await promptKey(g, () => screen.idle()).finally(() => (g.awaitingCommand = false));
      try {
        if (screen.pause && opensPause(g, k, false))
          done = (await screen.pause()) === 'partyOrder' ? await newOrder(g, screen.use) : 'held';
        else done = await command(g, screen, k);
      } finally {
        g.promptAt = null;
      }
      if (done === false) say(g.data.exe.dungeon.lines.badCommand);
      if (done === false) void playEffect(g, 'badCommand');
      // Nothing said and no turn (a menu backed out of, the Pause menu): the prompt stands where it was.
      prompted = done === 'held' && logCursor(g) === prompt;
    } else {
      prompted = false;
      g.text.endTurn(); // a turn of its own (play.ts run)
      say(g.data.exe.dungeon.lines.zzzzz);
      await g.p.sleep(ASLEEP_MS);
      done = true;
    }
    passed = done === true && below(g);
    if (passed) await afterTurn(g, screen);
    // Out of it at once: raised by Lord British (who says so), or a cheat over the prompt (Exit dungeon, Go to), whose
    // prompt still stands.
    if (!g.inDungeon) return prompted && logCursor(g) === prompt;
  }
  if (g.inDungeon) leaveDungeon(g, say);
  return prompted && logCursor(g) === prompt;
}
