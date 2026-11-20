/* global window, document, KeyboardEvent, localStorage, fetch, performance, setTimeout, console */
// Ultima IV's controller-only player for the browser (plan 12a): every action a keydown and keyup of the keys a
// keyboard read as a controller has - the arrows for the d-pad; A and B as each wait reads a keyboard's: before play
// (the title's questions, the story, the gypsy, the engine's menus) Z and X; in play Enter and Space, since Ultima IV's
// own prompts keep 1985's letters even in Controller input (Z there is Ztats, X X-it); Escape for Start. Reads the game
// through window.u4 to plan, and Ultima IV's own modules for their rules (what may be walked on); never writes either.
(() => {
  const U = window.u4;
  if (!U) throw new Error('No window.u4: open the game (index.html) on the dev server first.');
  const g = U.g;
  const SC = U.screen;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const LOG_KEY = 'pilot.u4.log';

  const B = (window.bot = { gen: (window.bot?.gen ?? 0) + 1 });
  const gen = B.gen;
  /** False once the bot is evaluated again: a loop of the old one stops. */
  const alive = () => window.bot.gen === gen;

  // --- The run's log: kept in the page's storage, so it outlives a reload (Save and quit, an edit under the dev server).
  const freshLog = () => ({ began: Date.now(), keys: 0, moves: 0, fights: 0, deaths: 0, karma: {}, words: [], events: [] });
  try {
    B.log = JSON.parse(localStorage.getItem(LOG_KEY) || 'null') || freshLog();
  } catch {
    B.log = freshLog();
  }
  const keepLog = () => {
    try {
      localStorage.setItem(LOG_KEY, JSON.stringify(B.log));
    } catch {
      /* storage full or off: the log stays in the page */
    }
  };
  /** A line in the log's events (the newest 500 kept). */
  B.note = (what, more = {}) => {
    B.log.events.push({ at: B.log.keys, moves: g.s.moves, place: g.placeName?.() ?? '', what, ...more });
    if (B.log.events.length > 500) B.log.events.splice(0, B.log.events.length - 500);
    keepLog();
  };
  /** A fresh log, for a new run. */
  B.newLog = () => {
    B.log = freshLog();
    keepLog();
  };

  // The game's own rules and names, read from its modules (served by the dev server).
  const mods = Promise.all([import('/src/u4/game/move.ts'), import('/src/u4/data/maps.ts'), import('/src/u4/data/avatarExe.ts')]).then(
    ([move, maps, exe]) => {
      B.walkable = move.walkable;
      B.worldTile = maps.worldTile;
      B.creatureName = (tile) => exe.creatureName(g.data.exe, tile);
    },
  );

  // --- Watching: after every key, what changed - moves, karma, words heard, fights, deaths, places.
  let seen = { battle: null, words: new Set(g.words.all()), place: -1, raised: false };
  const virtueNames = () => g.data.exe.names.slice(151, 159);
  const raisedHere = () => {
    const s = g.s;
    // Lord British's raising (death.ts C_0EB1): his second floor by him, 200 gold, 200.99 rations, no arms.
    return (
      s.location === 1 &&
      g.town?.floor === 2 &&
      s.x === 0x13 &&
      s.y === 0x08 &&
      s.gold === 200 &&
      s.food === 20099 &&
      s.weapons.every((n) => n === 0)
    );
  };
  B.observe = () => {
    const s = g.s;
    B.log.moves = s.moves;
    virtueNames().forEach((v, i) => (B.log.karma[v] = s.karma[i]));
    for (const w of g.words.all())
      if (!seen.words.has(w)) {
        seen.words.add(w);
        if (!B.log.words.includes(w)) B.log.words.push(w);
        B.note('word', { word: w });
      }
    if (g.battle && g.battle !== seen.battle) {
      B.log.fights++;
      B.note('fight', { foe: B.creatureName?.(g.battle.foe) ?? g.battle.foe });
    }
    seen.battle = g.battle;
    const raised = raisedHere();
    if (raised && !seen.raised) {
      B.log.deaths++;
      B.note('death');
    }
    seen.raised = raised;
    if (s.location !== seen.place) {
      seen.place = s.location;
      B.note('place');
    }
    keepLog();
  };

  // --- Keys and waits.
  const KEYS = {
    up: ['ArrowUp', 'ArrowUp'],
    down: ['ArrowDown', 'ArrowDown'],
    left: ['ArrowLeft', 'ArrowLeft'],
    right: ['ArrowRight', 'ArrowRight'],
    Start: ['Escape', 'Escape'],
    Enter: ['Enter', 'Enter'],
  };
  /**
   * A and B as the wait in hand reads a keyboard: in play, Enter and Space (A and B at Ultima IV's prompts, its pages
   * and the engine's menus alike); before it, Z and X (the gypsy's printed dilemma takes Z, not Enter).
   */
  const button = (name) =>
    name === 'A' ? (g.inPlay ? ['Enter', 'Enter'] : ['z', 'KeyZ']) : name === 'B' ? (g.inPlay ? [' ', 'Space'] : ['x', 'KeyX']) : null;
  /**
   * One press: the keydown and its keyup. A keydown alone is a key held, which the game repeats while it waits
   * (ui/holds.ts) - a d-pad held walks on.
   */
  B.key = (name) => {
    const [key, code] = button(name) ?? KEYS[name] ?? [name, name];
    window.dispatchEvent(new KeyboardEvent('keydown', { key, code, bubbles: true }));
    window.dispatchEvent(new KeyboardEvent('keyup', { key, code, bubbles: true }));
    B.log.keys++;
  };
  /** Whether the game waits for a key now (a prompt, a menu, a page). The title and the Enhanced cards poll instead. */
  B.waiting = () => SC.waiter !== null;
  /** Until the game waits for a key, `ms` at most: whether it does. */
  B.ready = async (ms = 8000) => {
    const t0 = performance.now();
    while (performance.now() - t0 < ms) {
      if (B.waiting()) return true;
      await sleep(15);
    }
    return false;
  };
  /** Keys pressed in turn, each when the game waits for it. */
  B.press = async (...names) => {
    for (const n of names) {
      await B.ready();
      B.key(n);
      await sleep(30);
    }
    await B.ready(3000);
    B.observe();
  };
  B.menu = () => g.menuShown;
  /** The menu's line `want` (a regular expression, a label, or a number) chosen: the bar moved there by the d-pad, then A. */
  B.pick = async (want) => {
    for (let n = 0; n < 120 && alive(); n++) {
      await B.ready();
      const m = B.menu();
      if (!m) return false;
      const i = typeof want === 'number' ? want : m.labels.findIndex((l) => (typeof want === 'string' ? l === want : want.test(l)));
      if (i < 0) return false;
      if (m.at === i) {
        B.key('A');
        await sleep(40);
        await B.ready(3000);
        B.observe();
        return true;
      }
      // Across first where it is in the other column of a two-column list; else up or down.
      B.key(m.columns === 2 && (m.at ^ i) & 1 ? (m.at < i ? 'right' : 'left') : m.at < i ? 'down' : 'up');
      await sleep(20);
    }
    return false;
  };
  /** Every menu up closed with B. */
  B.closeMenus = async () => {
    for (let i = 0; i < 8 && B.menu(); i++) {
      B.key('B');
      await sleep(60);
      await B.ready(2000);
    }
  };
  /** What the screen's text reads now, row by row (the answer of a box that is no menu: a cheat's, a page's). */
  B.screenText = () =>
    (g.text.cells ?? []).map((row) =>
      row
        .map((c) => c.ch)
        .join('')
        .trimEnd(),
    );

  // --- At the command prompt.
  /** A command from A's menu (Commands), by its line. */
  B.cmd = async (label) => {
    await B.ready();
    if (!B.menu()) {
      B.key('A');
      await sleep(60);
      await B.ready();
    }
    return B.pick(label);
  };
  /** A line of the Pause menu (Start); the menu resumed after unless `resume` is false. */
  B.pause = async (label, resume = true) => {
    await B.closeMenus();
    await B.ready();
    B.key('Start');
    await sleep(80);
    await B.ready();
    const ok = await B.pick(label);
    if (resume && B.menu()?.title === 'Paused') await B.pick('Resume');
    return ok;
  };
  /** Auto combat set to `mode` ('off', 'allies', 'all') by its Pause line, pressed till it says so. */
  B.autoCombat = async (mode = 'all') => {
    for (let i = 0; i < 3 && g.options.autoCombat !== mode; i++) await B.pause(/^Auto combat/);
    return g.options.autoCombat === mode;
  };
  /** Pause, Save game. Whether it saved (greyed in a town or a fight: the menu left as it was, then resumed). */
  B.save = async () => {
    const before = (await import('/src/game/storage.ts')).localSave.writes;
    await B.pause(/^Save game$/);
    await B.closeMenus();
    const saved = (await import('/src/game/storage.ts')).localSave.writes > before;
    B.note(saved ? 'saved' : 'not saved');
    return saved;
  };
  /** Pause, Save and quit, Yes: the page reloads (evaluate the bot again, then bot.journeyOnward()). */
  B.quit = async () => {
    B.note('quit');
    await B.pause(/^Save and quit$/, false);
    return B.pick(/^Yes/);
  };
  /** The saved game as the save system keeps it, kept in the log's storage under `name`, and returned. */
  B.keep = async (name) => {
    const save = (await import('/src/game/storage.ts')).localSave.read();
    const text = JSON.stringify(save);
    try {
      localStorage.setItem(`pilot.u4.kept.${name}`, text);
    } catch {
      /* too large: returned only */
    }
    B.note('kept', { name });
    return text;
  };
  /**
   * A cheat from the Cheats page, as a player reaches it: Pause, Cheats, its line, then each further menu's line
   * (`then`: Go to's place, Raise a virtue's virtue). The answer's box read off the screen and closed; Cheats and the
   * Pause menu left. The answer's rows.
   */
  B.cheat = async (label, ...then) => {
    await B.closeMenus();
    await B.ready();
    B.key('Start');
    await sleep(80);
    if (!(await B.pick(/^Cheats$/))) return null;
    if (!(await B.pick(label))) {
      await B.closeMenus();
      return null;
    }
    for (const t of then) await B.pick(t);
    await B.ready();
    const said = B.screenText().filter((r) => r.trim());
    B.note('cheat', { label: String(label) });
    // The answer's box (no menu of its own) closed with A, then Cheats and the Pause menu with B.
    if (!B.menu()) B.key('A');
    await sleep(60);
    await B.closeMenus();
    return said;
  };

  // --- From the title.
  /** The title's menu brought up: B cuts the opening and ends the view; at the menu it does nothing. */
  const titleMenu = async () => {
    for (let i = 0; i < 2; i++) {
      B.key('B');
      await sleep(1200);
    }
  };
  const hasSave = async () => (await import('/src/game/storage.ts')).localSave.read() !== null;
  /** Journey Onward: the saved game taken up (the title's bar rests on it when there is one). */
  B.journeyOnward = async () => {
    await titleMenu();
    B.key('A');
    for (let t = 0; t < 400 && !(g.inPlay && B.waiting()); t++) {
      // More than one character: the latest's.
      if (B.menu()) await B.pick(0);
      await sleep(50);
    }
    B.note('journey onward');
    B.observe();
    return g.inPlay;
  };
  /**
   * A new game from the title to the first prompt in Britannia, by pad: the name suggested, Lady or Sir, the mirror's
   * Done (Remastered), Thine Adventure's `rules` line, the story read through, The Reading (`reading`: 'cards' to
   * consult the gypsy, else a virtue's name to choose), each card answered by `cards` ('left' or 'right'), the farewell,
   * Journey Onward. In Retro the gypsy's dilemma is printed and A answers it: the left card.
   */
  B.newGame = async ({ lady = false, rules = /^Modern/, reading = 'cards', cards = 'left' } = {}) => {
    await mods;
    const before = g.s;
    for (let tries = 0; tries < 3 && !B.waiting(); tries++) {
      await titleMenu();
      if (await hasSave()) {
        B.key('down');
        await sleep(200);
      }
      B.key('A');
      await B.ready(5000);
    }
    if (!B.waiting()) throw new Error('The title never asked the name.');
    // The name: a suggested one, the bar from "Suggest a name" to "Continue" (Enter: its letters type here).
    B.key('down');
    await sleep(100);
    B.key('Enter');
    await sleep(300);
    await B.ready();
    // How art thou addressed?
    B.key(lady ? 'left' : 'right');
    await sleep(100);
    B.key('A');
    await sleep(300);
    let answered = 0;
    let idle = 0;
    for (let n = 0; n < 2000 && alive(); n++) {
      if (g.inPlay && B.waiting() && !B.menu()) break;
      const m = B.menu();
      if (m) {
        idle = 0;
        if (m.title === 'Appearance') await B.pick('Done');
        else if (m.title === 'Thine Adventure') await B.pick(rules);
        else if (m.title === 'The Reading') await B.pick(reading === 'cards' ? /^Consult/ : /^Choose/);
        else if (m.title === 'Thy Virtue') await B.pick(reading);
        else await B.pick(0);
        continue;
      }
      if (B.waiting()) {
        idle = 0;
        B.key('A');
        await sleep(120);
        continue;
      }
      // Nothing waits for a key: the Enhanced cards (seven), then the title's menu, which poll.
      await sleep(100);
      if (++idle < 12) continue;
      idle = 0;
      if (g.s === before && answered < 7) {
        B.key(cards === 'right' ? 'right' : 'left');
        await sleep(80);
        B.key('A');
        answered++;
      } else if (g.s !== before) B.key('A'); // Journey Onward, lit now, the bar on it
    }
    seen = { battle: null, words: new Set(g.words.all()), place: -1, raised: false };
    B.note('new game', {
      name: g.s.members[0].name,
      rules: g.options.rules,
      virtue: virtueNames()[g.s.karma.indexOf(Math.max(...g.s.karma))],
      square: [g.s.x, g.s.y],
    });
    B.observe();
    return g.inPlay;
  };

  // --- Walking.
  /** C_2A38: water a ship may sail onto. */
  const sailable = (t) => t < 0x02 || (t >= 0x8c && t < 0x90);
  const DIRS = [
    ['up', 0, -1],
    ['down', 0, 1],
    ['left', -1, 0],
    ['right', 1, 0],
  ];
  /** Whether (x, y) is outside a place's 32 squares: in a place, a goal that is Britannia's, reached by leaving it. */
  const beyond = (x, y) => x < 0 || y < 0 || x > 31 || y > 31;
  /**
   * The way to (tx, ty) where the party is - Britannia (wrapping, 256 squares each way) or a castle, town or village
   * (32; a goal outside its 0-31 left by the nearest step past its edge) - by the game's rule for its craft: a ship's
   * water, else what may be walked on; creatures and townsfolk are walls (but at the goal). A list of d-pad names, or
   * null; below ground none.
   */
  B.path = (tx, ty) => {
    const s = g.s;
    if (g.inDungeon || !B.walkable) return null;
    const town = g.town;
    const leaving = !!town && beyond(tx, ty);
    const size = town ? 32 : 256;
    const ship = s.transport >= 0x10 && s.transport <= 0x13;
    const tile = (x, y) => (town ? town.map[y * 32 + x] : B.worldTile(g.world, x, y));
    const ok = (t) => (ship ? sailable(t) : B.walkable(t));
    const n = g.monsters;
    const bodies = new Set();
    for (let i = 0; i < 32; i++) if (n.baseTile[i]) bodies.add(n.y[i] * size + n.x[i]);
    const start = s.y * size + s.x;
    /** The square past the edge, when leaving: the step off it. */
    const OFF = -1;
    const goal = leaving ? OFF : (ty & (size - 1)) * size + (tx & (size - 1));
    const prev = new Map([[start, null]]);
    const q = [start];
    for (let h = 0; h < q.length && !prev.has(goal); h++) {
      const c = q[h];
      if (c === goal) break;
      const [cx, cy] = [c % size, Math.floor(c / size)];
      for (const [name, dx, dy] of DIRS) {
        let [x, y] = [cx + dx, cy + dy];
        if (town && beyond(x, y)) {
          if (leaving && !prev.has(OFF)) prev.set(OFF, [c, name]);
          continue;
        }
        if (!town) [x, y] = [x & 0xff, y & 0xff];
        const at = y * size + x;
        if (prev.has(at)) continue;
        if (at !== goal && (bodies.has(at) || !ok(tile(x, y)))) continue;
        prev.set(at, [c, name]);
        q.push(at);
      }
    }
    if (!prev.has(goal)) return null;
    const out = [];
    for (let c = goal; prev.get(c); c = prev.get(c)[0]) out.unshift(prev.get(c)[1]);
    return out;
  };
  /**
   * Walk (or sail) to (x, y), a step at a time, the way planned again each step; a fight met is fought (bot.fight). In
   * a place, (x, y) is its own square, or - outside its 0-31 - Britannia's, the place left on the way. Whether it got
   * there within `budget` presses.
   */
  B.walk = async (x, y, { budget = 600 } = {}) => {
    await mods;
    await B.autoCombat('all');
    for (let k = 0; k < budget && alive(); k++) {
      await B.ready();
      if (g.battle) {
        await B.fight();
        continue;
      }
      if (B.menu()) await B.closeMenus();
      const there = g.town ? !beyond(x, y) && g.s.x === x && g.s.y === y : g.s.x === (x & 0xff) && g.s.y === (y & 0xff);
      if (there) return true;
      const way = B.path(x, y);
      if (!way || !way.length) return false;
      B.key(way[0]);
      await sleep(40);
      await B.ready(4000);
      B.observe();
    }
    return false;
  };
  /**
   * A fight played out: Auto combat plays the members' turns; where it hands one back (no foe hurt for a while), the
   * member's Commands menu's first Attack (a foe beside), else Pass.
   */
  B.fight = async () => {
    while (g.battle && alive()) {
      if (B.waiting() && g.battle.turn >= 0) {
        if (!B.menu()) {
          B.key('A');
          await sleep(80);
          await B.ready(2000);
        }
        if (!(await B.pick(/^Attack/))) await B.pick(/^Pass$/);
      }
      await sleep(100);
      B.observe();
    }
    B.observe();
  };

  // --- Pictures and the report.
  /** A PNG of the canvas, posted to web/tools/pilot/shots.mjs: screenshots/<name>.png at the repository's root. */
  B.shot = async (name) => {
    const c = document.getElementById('screen');
    const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
    await fetch('http://localhost:5198/?name=' + encodeURIComponent(name), { method: 'POST', body: blob });
    return name;
  };
  /** The run so far, for the console. */
  B.report = () => {
    const L = B.log;
    const lines = [
      `keys ${L.keys}, moves ${L.moves}, fights ${L.fights}, deaths ${L.deaths}`,
      `karma: ${Object.entries(L.karma)
        .map(([v, k]) => `${v} ${k}`)
        .join(', ')}`,
      `words heard (${L.words.length}): ${L.words.join(', ')}`,
      ...L.events
        .slice(-12)
        .map(
          (e) => `  [${e.at}] ${e.what} ${e.place}${e.name ? ' ' + e.name : ''}${e.label ? ' ' + e.label : ''}${e.foe ? ' ' + e.foe : ''}`,
        ),
    ];
    console.log(lines.join('\n'));
    return lines.join('\n');
  };

  B.observe();
  return 'bot ready';
})();
