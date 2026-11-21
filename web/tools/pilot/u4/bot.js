/* global window, document, KeyboardEvent, localStorage, fetch, performance, setTimeout, setInterval, clearInterval, console */
// Ultima IV's controller-only player for the browser (plan 12a): every action a keydown and keyup of the keys a
// keyboard read as a controller has (Controller input, which it needs: there the keyboard is a controller everywhere) -
// the arrows for the d-pad, Z for A, X for B, Escape for Start. Reads the game through window.u4 to plan, and Ultima
// IV's own modules for their rules (what may be walked on); never writes either.
(() => {
  const U = window.u4;
  if (!U) throw new Error('No window.u4: open the game (index.html) on the dev server first.');
  const g = U.g;
  if (g.options.input !== 'controller')
    throw new Error('The bot needs Controller input (Settings, Gameplay): Classic reads Z and X as 1985.');
  const SC = U.screen;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const LOG_KEY = 'pilot.u4.log';

  const B = (window.bot = { gen: (window.bot?.gen ?? 0) + 1 });
  const gen = B.gen;
  /** False once the bot is evaluated again: a loop of the old one stops. */
  const alive = () => window.bot.gen === gen;

  // --- The run's log: kept in the page's storage, so it outlives a reload (Save and quit, an edit under the dev server).
  const freshLog = () => ({
    began: Date.now(),
    keys: 0,
    moves: 0,
    fights: 0,
    deaths: 0,
    karma: {},
    words: [],
    events: [],
    asked: {},
    revisit: {},
    places: {},
    seer: [],
  });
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
  let seen = { battle: null, words: new Set(g.words.all()), place: -1, raised: false, at: null, karma: [...g.s.karma] };
  const virtueNames = () => g.data.exe.names.slice(151, 159);
  /** Where the party stands, as the death watch compares it: place, floor, square. */
  const standing = () => `${g.s.location}.${g.town?.floor ?? 0}.${g.s.x}.${g.s.y}`;
  /**
   * Lord British's raising (death.ts C_0EB1): the party at his side on his second floor (0x13, 0x08), come there in one
   * leap from anywhere else - not walked (Story and Modern keep the arms now, so the purse and the arms tell nothing).
   */
  const RAISED_AT = '1.2.19.8';
  /** A fight met (g.battle new): counted. Watched on a timer too - auto combat may begin and end one between presses. */
  const watchFights = () => {
    if (g.battle && g.battle !== seen.battle) {
      B.log.fights++;
      B.note('fight', { foe: B.creatureName?.(g.battle.foe) ?? g.battle.foe });
    }
    seen.battle = g.battle;
    // Lord British's raising, caught as it stands (the next step leaves his side): a leap there from a fight or
    // Britannia, never a step from a square beside it on the same floor.
    const now = standing();
    const was = seen.at;
    if (now === RAISED_AT && was !== null && was !== now) {
      const [l, f, x, y] = was.split('.').map(Number);
      const walked = l === 1 && f === 2 && Math.abs(x - 0x13) + Math.abs(y - 0x08) === 1;
      if (!walked) {
        B.log.deaths++;
        B.note('death', { size: g.s.size, before: seen.last });
      }
    }
    seen.at = now;
    // What stood before, for a death's note: the square, the hit points and statuses, a fight's foe.
    if (now !== RAISED_AT)
      seen.last = {
        at: now,
        hp: g.s.members.slice(0, g.s.size).map((m) => `${m.hp}${m.status}`),
        foe: g.battle ? (B.creatureName?.(g.battle.foe) ?? g.battle.foe) : null,
        moves: g.s.moves,
      };
  };
  const watcher = setInterval(() => (alive() ? watchFights() : clearInterval(watcher)), 25);
  B.observe = () => {
    const s = g.s;
    B.log.moves = s.moves;
    virtueNames().forEach((v, i) => (B.log.karma[v] = s.karma[i]));
    // Every change of a virtue (plan 12c): [moves, virtue, from, to], for the moves each took to 99.
    s.karma.forEach((k, v) => {
      if (k !== seen.karma[v]) (B.log.karmaLog ??= []).push([s.moves, v, seen.karma[v], k]);
      seen.karma[v] = k;
    });
    for (const w of g.words.all())
      if (!seen.words.has(w)) {
        seen.words.add(w);
        if (!B.log.words.includes(w)) B.log.words.push(w);
        B.note('word', { word: w });
      }
    watchFights();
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
    A: ['z', 'KeyZ'],
    B: ['x', 'KeyX'],
    Start: ['Escape', 'Escape'],
    Enter: ['Enter', 'Enter'],
  };
  /**
   * One press: the keydown and its keyup. A keydown alone is a key held, which the game repeats while it waits
   * (ui/holds.ts) - a d-pad held walks on.
   */
  B.key = (name) => {
    const [key, code] = KEYS[name] ?? [name, name];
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
  /** The rules set to `rules` ('story', 'modern', 'classic') as a player sets them: Pause, Gameplay, the Rules line pressed till it says so. */
  B.setRules = async (rules) => {
    // A page left waiting (a vision's) turned first: Start would be taken by it.
    if (g.inPlay) await B.toPrompt(3000);
    await B.closeMenus();
    await B.ready();
    B.key('Start');
    await sleep(80);
    await B.pick(/^Gameplay$/);
    for (let i = 0; i < 4 && g.options.rules !== rules; i++) await B.pick(/^Rules:/);
    await B.closeMenus();
    B.note('rules', { rules: g.options.rules });
    return g.options.rules === rules;
  };
  /** Pause, Save game. Whether it saved (greyed in a town or a fight: the menu left as it was, then resumed). */
  B.save = async () => {
    const before = (await import('/src/game/storage.ts')).localSave.writes;
    // Twice at most: a page that waits for a key looks like the prompt (a vision's after a meditation) and takes the
    // first Start.
    for (let i = 0; i < 2 && (await import('/src/game/storage.ts')).localSave.writes === before; i++) {
      await B.pause(/^Save game$/);
      await B.closeMenus();
    }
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
    await B.post?.(`save-${name}`, text);
    return text;
  };
  /**
   * A cheat from the Cheats page, as a player reaches it: Pause, Cheats, its line, then each further menu's line
   * (`then`: Go to's place, Raise a virtue's virtue). The answer's box read off the screen and closed; Cheats and the
   * Pause menu left. The answer's rows.
   */
  B.cheat = async (label, ...then) => {
    // A page left waiting (a vision's, a message's) turned first: Start would be taken by it.
    if (g.inPlay) await B.toPrompt(3000);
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
  /** Journey Onward: the saved game taken up (the title's bar rests on it when there is one); `who` a character's name. */
  B.journeyOnward = async (who = null) => {
    await titleMenu();
    B.key('A');
    for (let t = 0; t < 400 && !(g.inPlay && B.waiting()); t++) {
      // More than one character: the latest's, or the one named `who` (Whose journey?).
      if (B.menu()) await B.pick(who && B.menu().title === 'Whose journey?' ? new RegExp(`^${who},`) : 0);
      await sleep(50);
    }
    // The game taken up is another's state: what the watch compares starts afresh (no karma change or raising counted).
    seen.karma = [...g.s.karma];
    seen.at = null;
    B.note('journey onward');
    B.observe();
    return g.inPlay;
  };
  /**
   * A save kept by serve.mjs (`bot.keep(name)`) put back from the title and taken up: the save system's own `put`, as
   * the title's Manage Saves imports a pasted save (Ruling 1 of plan 12c), then Journey Onward. Whether in play.
   */
  B.restore = async (name) => {
    const text = await B.fetchKept(`save-${name}`);
    if (!text) throw new Error(`No kept save ${name}`);
    if (g.inPlay) throw new Error('Restore from the title (Save and quit first).');
    const storage = await import('/src/game/storage.ts');
    if (!storage.localSave.put(text)) throw new Error(`The save ${name} would not be put back`);
    B.note('restored', { name });
    return B.journeyOnward();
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
    seen = { battle: null, words: new Set(g.words.all()), place: -1, raised: false, at: null, karma: [...g.s.karma] };
    B.note('new game', {
      name: g.s.members[0].name,
      rules: g.options.rules,
      virtue: virtueNames()[g.s.karma.indexOf(Math.max(...g.s.karma))],
      square: [g.s.x, g.s.y],
    });
    B.observe();
    return g.inPlay;
  };

  // --- Walking (plan 12b): a way by cost over Britannia or a place, doors opened on the way, the gate kept clear of.
  /** C_2A38: water a ship may sail onto. */
  const sailable = (t) => t < 0x02 || (t >= 0x8c && t < 0x90);
  const DIRS = [
    ['up', 0, -1],
    ['down', 0, 1],
    ['left', -1, 0],
    ['right', 1, 0],
  ];
  const DIR_WORD = { up: 'north', down: 'south', left: 'west', right: 'east' };
  /** Whether (x, y) is outside a place's 32 squares: in a place, a goal that is Britannia's, reached by leaving it. */
  const beyond = (x, y) => x < 0 || y < 0 || x > 31 || y > 31;
  const DOOR = 0x3b;
  const LOCKED = 0x3a;
  const CASTLE_MIDDLE = 0x0e;
  /** The fields a party may walk into and is hurt or slept by (poison, fire, sleep, lava): gone round where they can be. */
  const FIELDS = new Set([0x44, 0x46, 0x47, 0x4c]);
  /** What a step onto ground costs on average (C_29EF's slowing: swamp 1 in 8, scrub and forest 1 in 4, hills 1 in 2). */
  const groundCost = (t) => (t === 0x03 ? 4 : t === 0x05 || t === 0x06 ? 1.4 : t === 0x07 ? 2 : FIELDS.has(t) ? 60 : 1);
  B.ship = () => g.s.transport >= 0x10 && g.s.transport <= 0x13;
  B.onHorse = () => g.s.transport === 0x14 || g.s.transport === 0x15;
  /** The square of the moongate standing now (the play screen's), or null in a place or below. */
  B.gateAt = () => {
    const m = U.play?.moons;
    return !m || g.s.location !== 0 || !m.gateTile ? null : [m.gateX, m.gateY, m.gateTile];
  };
  /**
   * The way to (tx, ty) where the party is - Britannia (wrapping) or a castle, town or village (a goal outside its 0-31
   * left by the nearest step past its edge) - by the game's rule for its craft (a ship's water, else what may be walked
   * on), cheapest by the ground's slowing; creatures and townsfolk are walls (but at the goal); a door east or west of
   * the square before it is a step (opened first), north or south a wall; a locked one only with a key; the moongate's
   * square a wall but as the goal. A list of d-pad names, or null.
   */
  B.path = (tx, ty, { near = false, avoid = null, fields = false, ghosts = false } = {}) => {
    const s = g.s;
    if (g.inDungeon || !B.walkable) return null;
    const town = g.town;
    const leaving = !!town && beyond(tx, ty);
    const size = town ? 32 : 256;
    const ship = B.ship();
    const tile = (x, y) => (town ? town.map[y * 32 + x] : B.worldTile(g.world, x, y));
    const n = g.monsters;
    const bodies = new Set();
    /** A ship's square, which a party on foot steps onto to board. */
    const standOn = new Set();
    for (let i = 0; i < 32; i++) {
      const t = n.baseTile[i];
      if (!t) continue;
      if (!ship && !town && t >= 0x10 && t <= 0x13) {
        standOn.add(n.y[i] * size + n.x[i]);
        continue;
      }
      // A thing the party may stand on (a horse, the balloon, a chest) is no wall on land; a ship is no wall at sea.
      if (!ship && (B.walkable(n.tile[i]) || t === 0x18)) continue;
      if (ship && t >= 0x10 && t <= 0x13) continue;
      // `ghosts`: the townsfolk who walk about passed through (they move on), for a plan of the place's own walls.
      if (ghosts && town && n.movement[i] !== 0) continue;
      bodies.add(n.y[i] * size + n.x[i]);
    }
    const gate = !town && !ship ? B.gateAt() : null;
    if (gate) bodies.add(gate[1] * 256 + gate[0]);
    if (avoid) for (const [ax, ay] of avoid) bodies.add(ay * size + ax);
    const start = s.y * size + s.x;
    const OFF = -1;
    const goal = leaving ? OFF : (ty & (size - 1)) * size + (tx & (size - 1));
    const isGoal = (at) =>
      near
        ? at !== OFF && Math.abs((at % size) - (tx & (size - 1))) + Math.abs(Math.floor(at / size) - (ty & (size - 1))) === 1
        : at === goal;
    const keys = s.keys;
    /** The cost of stepping from (cx, cy) onto (x, y) by `dx`, or Infinity. */
    const cost = (x, y, dx, dy) => {
      const t = tile(x, y);
      if (standOn.has(y * size + x)) return 1;
      if (ship) return sailable(t) ? 1 : Infinity;
      if (town && t === DOOR) return dx ? 2 : Infinity;
      if (town && t === LOCKED) return dx && keys > 0 ? 25 : Infinity;
      if (!town && t === CASTLE_MIDDLE) return dy === -1 ? 1 : Infinity;
      // `fields`: a field to be dispelled is a step (bot.dispelTo).
      if (fields && t >= 0x44 && t <= 0x47) return 10;
      return B.walkable(t) ? groundCost(t) : Infinity;
    };
    // Dijkstra by buckets of a tenth.
    const dist = new Map([[start, 0]]);
    const prev = new Map([[start, null]]);
    const buckets = [[start]];
    let found = null;
    for (let b = 0; b < buckets.length && found === null; b++) {
      const list = buckets[b];
      if (!list) continue;
      for (let h = 0; h < list.length; h++) {
        const c = list[h];
        if (dist.get(c) !== b / 10) continue;
        if (c !== start && isGoal(c)) {
          found = c;
          break;
        }
        if (c === OFF) continue;
        const [cx, cy] = [c % size, Math.floor(c / size)];
        // Out of a castle's middle by its south side alone (move.ts step: north from it is Blocked!), a goal too.
        const castle = !town && tile(cx, cy) === CASTLE_MIDDLE;
        for (const [name, dx, dy] of DIRS) {
          if (castle && dy === -1) continue;
          let [x, y] = [cx + dx, cy + dy];
          // Into a castle's middle from the south alone (a step north), the goal too.
          if (!town && dy !== -1 && tile(x & 0xff, y & 0xff) === CASTLE_MIDDLE) continue;
          let at;
          let k;
          if (town && beyond(x, y)) {
            if (!leaving) continue;
            at = OFF;
            k = 1;
          } else {
            if (!town) [x, y] = [x & 0xff, y & 0xff];
            at = y * size + x;
            const last = at === goal || (near && isGoal(at));
            if (bodies.has(at) && !(last && !near)) continue;
            k = cost(x, y, dx, dy);
            if (k === Infinity) {
              if (!(at === goal && !near)) continue;
              k = 1;
            }
          }
          const d = Math.round((b / 10 + k) * 10) / 10;
          if (dist.has(at) && dist.get(at) <= d) continue;
          dist.set(at, d);
          prev.set(at, [c, name]);
          (buckets[Math.round(d * 10)] ??= []).push(at);
        }
      }
    }
    if (found === null) return null;
    const out = [];
    for (let c = found; prev.get(c); c = prev.get(c)[0]) out.unshift(prev.get(c)[1]);
    return out;
  };
  /** At the command prompt: the game waiting for a command, no menu, no fight, in play. */
  B.atPrompt = () => g.inPlay && B.waiting() && !B.menu() && !g.battle && g.talkingTo < 0;
  /** Until the command prompt, `ms` at most (pages of a message turned with A on the way). */
  B.toPrompt = async (ms = 8000) => {
    const t0 = performance.now();
    while (performance.now() - t0 < ms && alive()) {
      if (g.battle) await B.fight();
      if (B.atPrompt()) return true;
      if (B.waiting() && B.menu()) await B.closeMenus();
      else if (B.waiting() && !B.atPrompt() && g.talkingTo < 0 && !g.battle) {
        // A page or a box waiting for A (the speech box's, a cheat's answer).
        B.key('A');
        await sleep(60);
      }
      await sleep(20);
    }
    return B.atPrompt();
  };
  /** One step by the d-pad at the prompt; a door ahead east or west opened first. */
  B.step = async (dir) => {
    await B.toPrompt();
    const town = g.town;
    if (town) {
      const [, dx, dy] = DIRS.find((d) => d[0] === dir);
      const [x, y] = [g.s.x + dx, g.s.y + dy];
      const t = beyond(x, y) ? -1 : town.map[y * 32 + x];
      if (t === DOOR && dx) await B.cmd(`Open (${DIR_WORD[dir]})`);
      else if (t === LOCKED && dx) await B.cmd(new RegExp(`^(Jimmy|Pick lock) \\(${DIR_WORD[dir]}\\)$`));
      await B.toPrompt();
    }
    B.key(dir);
    await sleep(40);
    await B.ready(4000);
    B.observe();
  };
  /**
   * Walk (or sail) to (x, y), a step at a time, the way planned again each step; a fight met is fought (bot.fight), a
   * chest it leaves taken (bot.loot). In a place, (x, y) is its own square, or - outside its 0-31 - Britannia's, the
   * place left on the way. `near`: beside it is enough. Whether it got there within `budget` presses.
   */
  B.walk = async (x, y, { budget = 2000, near = false, loot = true } = {}) => {
    await mods;
    await B.autoCombat('all');
    let stuck = 0;
    let still = 0;
    const walls = new Set();
    let way = [];
    let at = null;
    const there = () => {
      if (g.town) return !beyond(x, y) && (near ? Math.abs(g.s.x - x) + Math.abs(g.s.y - y) === 1 : g.s.x === x && g.s.y === y);
      const [dx, dy] = [Math.abs(g.s.x - (x & 0xff)), Math.abs(g.s.y - (y & 0xff))];
      const [wx, wy] = [Math.min(dx, 256 - dx), Math.min(dy, 256 - dy)];
      return near ? wx + wy === 1 : wx + wy === 0;
    };
    for (let k = 0; k < budget && alive(); k++) {
      await B.toPrompt();
      if (g.inDungeon) return false;
      if (there()) return true;
      // The way planned again where the party is not where it was to be, every tenth step, or where it is used up.
      const here = `${g.s.location}.${g.town?.floor}.${g.s.x}.${g.s.y}`;
      if (!way.length || here !== at || k % 10 === 0)
        way = B.path(x, y, { near, avoid: [...walls].map((w) => w.split(',').map(Number)) }) ?? [];
      if (!way.length) {
        // Someone in the way, or nothing to be done: a turn passed for the townsfolk to move.
        if (++stuck > 12) return false;
        await B.pass(1);
        at = null;
        continue;
      }
      stuck = 0;
      const d = way[0];
      const [, dx, dy] = DIRS.find((e) => e[0] === d);
      const size = g.town ? 32 : 256;
      const [nx, ny] = [(g.s.x + dx + size) % size, (g.s.y + dy + size) % size];
      // A moongate opened on the way since it was planned: planned again round it (a step in is a ride elsewhere).
      const gate = g.town || B.ship() ? null : B.gateAt();
      if (gate && gate[0] === nx && gate[1] === ny && !(nx === (x & 0xff) && ny === (y & 0xff))) {
        way = [];
        continue;
      }
      way.shift();
      at = `${g.s.location}.${g.town?.floor}.${nx}.${ny}`;
      const was = [g.s.x, g.s.y, g.s.location];
      await B.step(d);
      // A step that never goes (Blocked! by what the plan cannot see): after four tries, that square a wall this walk.
      if (g.s.x === was[0] && g.s.y === was[1] && g.s.location === was[2] && !g.battle) {
        if (++still >= 4) {
          walls.add(`${nx},${ny}`);
          still = 0;
          way = [];
        }
      } else still = 0;
      if (!g.town && was[2] === 0 && g.s.location === 0 && Math.abs(g.s.x - was[0]) + Math.abs(g.s.y - was[1]) > 2 && !B.ship())
        B.note('carried', { from: was.slice(0, 2), to: [g.s.x, g.s.y] });
      if (loot && g.s.location === 0 && !g.battle) await B.loot();
      if (g.s.location === 0 && (await B.rest())) way = [];
    }
    return false;
  };
  /** Out of the place by the nearest edge (Britannia's square of it after). Whether out. */
  B.leave = async (budget = 400) => {
    // Lord British's second floor has no way out but its ladders: down first.
    if (g.town?.floor === 2) await B.toFloor(1);
    for (let k = 0; k < budget && g.town && alive(); k++) {
      await B.toPrompt();
      if (!g.town) break;
      const way = B.path(-1, -1);
      if (!way?.length) {
        await B.pass(1);
        continue;
      }
      await B.step(way[0]);
    }
    await B.toPrompt();
    return !g.town;
  };
  /** B at the prompt `n` times: a turn each (Pass). */
  B.pass = async (n = 1) => {
    for (let i = 0; i < n && alive(); i++) {
      await B.toPrompt();
      B.key('B');
      await sleep(30);
      await B.ready(4000);
      B.observe();
    }
  };
  /** Turns passed till `pred()` (fights fought on the way), `max` at most: whether it came. */
  B.waitUntil = async (pred, max = 1000) => {
    for (let i = 0; i < max && alive(); i++) {
      await B.toPrompt();
      if (pred()) return true;
      if (await B.rest()) continue;
      await B.pass(1);
    }
    return pred();
  };
  /**
   * A fight played out: Auto combat plays the members' turns; where it hands one back (no foe hurt for a while), the
   * member's Commands menu's first Attack (a foe beside), else Pass. A won field is left (B).
   */
  B.fight = async () => {
    const foe = g.battle?.foe;
    for (let n = 0; n < 5000 && g.battle && alive(); n++) {
      if (B.waiting() && g.battle.turn >= 0) {
        if (!B.menu()) {
          B.key('A');
          await sleep(80);
          await B.ready(2000);
        }
        // A plain Attack only: "Attack!" is the innocent's, in a fight the party began (combat.ts offers).
        if (!(await B.pick(/^Attack \(/)) && !(await B.pick(/^Pass$/))) B.key('B');
      } else if (B.waiting() && !B.menu()) {
        // Between turns a message waiting, or the won field: B leaves it.
        B.key('B');
        await sleep(60);
      }
      await sleep(80);
      B.observe();
    }
    B.observe();
    const s = g.s;
    B.note('fought', { foe: B.creatureName?.(foe) ?? foe, hp: s.members.slice(0, s.size).map((m) => m.hp), xp: s.members[0].xp });
    return foe;
  };
  /** The chests the creatures left about the party in Britannia (Get chest, never a town's): opened, `far` squares off at most. */
  B.loot = async (far = 6) => {
    for (let tries = 0; tries < 4 && alive(); tries++) {
      if (g.s.location !== 0 || B.ship() || g.s.transport === 0x18) return;
      const n = g.monsters;
      let best = null;
      for (let i = 0; i < 32; i++) {
        if (n.baseTile[i] !== 0x3c) continue;
        const d = Math.abs(n.x[i] - g.s.x) + Math.abs(n.y[i] - g.s.y);
        if (d <= far && (!best || d < best[2])) best = [n.x[i], n.y[i], d];
      }
      if (!best) return;
      if (best[2] > 0) {
        const way = B.path(best[0], best[1]);
        if (!way || way.length > far * 2) return;
        for (const d of way) await B.step(d);
      }
      if (g.s.x !== best[0] || g.s.y !== best[1]) continue;
      const gold = g.s.gold;
      const chestsAt = (x, y) => [...Array(32).keys()].filter((i) => n.baseTile[i] === 0x3c && n.x[i] === x && n.y[i] === y).length;
      const stack = chestsAt(best[0], best[1]);
      await B.toPrompt();
      if (!(await B.cmd(/^Get chest$/))) {
        await B.closeMenus();
        return;
      }
      // Who opens it: the first awake (the dead cannot: "Bad command!", and the chest stays).
      const s0 = g.s;
      const who = s0.members.slice(0, s0.size).findIndex((m) => m.status === 'G' || m.status === 'P');
      if (B.menu()) await B.pick(Math.max(0, who));
      await B.toPrompt();
      // Counted once opened (one chest fewer on its square): a member who cannot open it leaves it, and the bot too.
      if (chestsAt(best[0], best[1]) >= stack) return;
      B.log.chests = (B.log.chests ?? 0) + 1;
      B.note('chest', { gold: g.s.gold - gold });
    }
  };
  /** Hole up (on foot in Britannia) when the party is hurt and has not rested this hundred moves: healed. */
  B.rest = async (below = 0.5) => {
    const s = g.s;
    const hurt = s.members.slice(0, s.size).some((m) => m.status !== 'D' && m.hp < m.maxHp * below);
    if (!hurt || s.location !== 0 || Math.floor(s.moves / 100) === s.lastCamp) return false;
    if (s.transport !== 0x1f && !B.onHorse()) return false;
    // Off the horse to camp, and on it again after.
    const horse = B.onHorse();
    if (horse) await B.cmd(/^Dismount$/);
    await B.toPrompt();
    await B.cmd(/^Hole up$/);
    await B.toPrompt();
    if (horse) await B.mount(true);
    B.note('rest', { hp: s.members.slice(0, s.size).map((m) => m.hp) });
    return true;
  };

  // --- The world router (plan 12b): Britannia's land regions, the moongates by the moons, the horse, the ship.
  let regions = null;
  /** The land region of a square (Britannia's squares joined by what may be walked on, the castle's middle too), or -1. */
  B.region = (x, y) => {
    if (!regions) {
      const W = g.data.world;
      regions = new Int32Array(65536).fill(-1);
      const ok = (t) => B.walkable(t) || t === CASTLE_MIDDLE;
      let r = 0;
      for (let i = 0; i < 65536; i++) {
        if (regions[i] >= 0 || !ok(W[i])) continue;
        const q = [i];
        regions[i] = r;
        for (let h = 0; h < q.length; h++) {
          const [cx, cy] = [q[h] & 0xff, q[h] >> 8];
          for (const [, dx, dy] of DIRS) {
            const j = ((cy + dy) & 0xff) * 256 + ((cx + dx) & 0xff);
            if (regions[j] < 0 && ok(W[j])) {
              regions[j] = r;
              q.push(j);
            }
          }
        }
        r++;
      }
    }
    return regions[(y & 0xff) * 256 + (x & 0xff)];
  };
  /** The moongates (AVATAR.EXE's, by phase) with their regions. */
  B.gates = () => g.data.exe.moongates.map(([x, y], i) => ({ i, x, y, region: B.region(x, y) }));
  /**
   * The moons stepped `n` turns ahead from the play screen's (moons.ts C_3A80, one step a turn above ground): each turn's
   * Trammel and Felucca phases and the gate's tile.
   */
  B.moonsAhead = (n) => {
    const m = U.play.moons;
    let [q, t, f, gt] = [m.quarter, m.trammel, m.felucca, m.gateTile];
    const out = [{ tp: t >> 5, fp: f >> 5, gt }];
    for (let k = 1; k <= n; k++) {
      q = (q + 0x40) & 0xff;
      if (q === 0) {
        t = (t + 2) & 0xff;
        f = (f + 6) & 0xff;
      }
      if ((t & 0x1f) === 0) gt = (q >> 6) + 0x40;
      else if ((t & 0x1f) === 0x1e) gt = ((q >> 6) ^ 3) + 0x40;
      out.push({ tp: t >> 5, fp: f >> 5, gt });
    }
    return out;
  };
  const GATE_OPEN = 0x43;
  /**
   * Through a moongate to gate `to`: of the gates in the party's region, the one whose moons come first after the walk
   * there (Trammel's phase its own, the gate open, Felucca's phase `to`), walked beside, waited at, and stepped into.
   * Whether the party stands at gate `to` after.
   */
  B.gate = async (to) => {
    await mods;
    await B.toPrompt();
    if (g.s.location !== 0) return false;
    const gates = B.gates();
    const here = B.region(g.s.x, g.s.y);
    const ahead = B.moonsAhead(4096);
    let best = null;
    for (const gt of gates) {
      if (gt.region !== here || gt.i === to) continue;
      const way = B.path(gt.x, gt.y, { near: true });
      if (!way) continue;
      // Slow ground costs turns too: a margin of a half again.
      const walk = Math.ceil(way.length * 1.5) + 2;
      const t = ahead.findIndex((m, k) => k >= walk && m.tp === gt.i && m.gt === GATE_OPEN && m.fp === to);
      if (t >= 0 && (!best || t < best.t)) best = { ...gt, t };
    }
    if (!best) return false;
    B.note('gate', { from: best.i, to, wait: best.t });
    await B.waitIndoors(best.x, best.y, best.t);
    for (let tries = 0; tries < 6 && alive(); tries++) {
      if (!(await B.walk(best.x, best.y, { near: true }))) continue;
      const m = U.play.moons;
      await B.waitUntil(() => {
        const near = Math.abs(g.s.x - best.x) + Math.abs(g.s.y - best.y) === 1;
        return !near || (m.trammelPhase === best.i && m.gateTile === GATE_OPEN && m.feluccaPhase === to);
      }, 4096);
      if (Math.abs(g.s.x - best.x) + Math.abs(g.s.y - best.y) !== 1) continue;
      const d = DIRS.find(([, dx, dy]) => g.s.x + dx === best.x && g.s.y + dy === best.y)[0];
      B.key(d);
      await sleep(80);
      await B.toPrompt();
      const [tx, ty] = g.data.exe.moongates[to];
      if (g.s.x === tx && g.s.y === ty) {
        B.note('gated', { to });
        // Off the gate's square, that a waiting party is not carried on again.
        const off = DIRS.find(([, dx, dy]) => B.walkable(B.worldTile(g.world, tx + dx, ty + dy)));
        if (off) await B.step(off[0]);
        return true;
      }
    }
    return false;
  };
  /**
   * A long wait for the moons by a gate at (x, y), `turns` from now, spent in a place near it (a town has no wandering
   * creatures: 12b's lone Avatar died waiting by gates): the nearest of the sixteen on the same land within fourteen
   * squares entered, turns passed there till the walk back and a margin are left, and out again. Whether it waited so.
   */
  B.waitIndoors = async (x, y, turns) => {
    const here = B.region(x, y);
    const far = (px, py) => Math.min(Math.abs(px - x), 256 - Math.abs(px - x)) + Math.min(Math.abs(py - y), 256 - Math.abs(py - y));
    let best = null;
    for (let loc = 1; loc <= 16; loc++) {
      const [px, py] = B.square(loc);
      const d = far(px, py);
      if (B.region(px, py) === here && d <= 14 && (!best || d < best[1])) best = [loc, d];
    }
    if (!best) return false;
    const [loc, d] = best;
    const t0 = g.s.moves;
    // The walk there and back, slow ground and a fight allowed for: twice the distance and more, each way.
    const spare = turns - d * 6 - 40;
    if (spare < 40) return false;
    if (!(await B.into(loc))) return false;
    if (loc === 1) await B.toFloor(1);
    const left = spare - (g.s.moves - t0);
    for (let i = 0; i < left && alive() && g.town; i++) await B.pass(1);
    await B.leave();
    B.note('waited indoors', { loc, turns: g.s.moves - t0 });
    return true;
  };
  /**
   * Which gates lead where, by the moons as they go (moons.ts: Felucca's counter three times Trammel's, a constant
   * between, so each gate opens onto three gates only, the same each time round): gate -> the gates it opens onto.
   */
  B.gateLinks = () => {
    const links = Array.from({ length: 8 }, () => new Set());
    for (const m of B.moonsAhead(1100)) if (m.gt === GATE_OPEN && !(m.tp === 4 && m.fp === 4)) links[m.tp].add(m.fp);
    return links.map((l) => [...l]);
  };
  /** The gates to ride through in turn from region `from` to region `to` (breadth first), or null. */
  B.gateRoute = (from, to) => {
    const gates = B.gates();
    const links = B.gateLinks();
    const prev = new Map([[from, null]]);
    const q = [from];
    for (let h = 0; h < q.length; h++) {
      const r = q[h];
      for (const gt of gates.filter((t) => t.region === r))
        for (const j of links[gt.i]) {
          const nr = gates[j].region;
          if (prev.has(nr)) continue;
          prev.set(nr, [r, j]);
          q.push(nr);
        }
    }
    if (!prev.has(to) || from === to) return null;
    const out = [];
    for (let r = to; prev.get(r); r = prev.get(r)[0]) out.unshift(prev.get(r)[1]);
    return out;
  };
  /** Mounted on a horse underfoot (Mount horse), and its gallop set (Yell): whether on horseback. */
  B.mount = async (gallop = true) => {
    await B.toPrompt();
    if (!B.onHorse()) await B.cmd(/^Mount horse$/);
    await B.toPrompt();
    if (B.onHorse() && g.gallop !== gallop) await B.cmd(gallop ? /^Yell: Giddyup$/ : /^Yell: Whoa$/);
    await B.toPrompt();
    return B.onHorse();
  };
  /** The ships in Britannia's table (things 0x10-0x13), nearest first: [x, y]. */
  B.ships = () => {
    const n = g.s.location === 0 ? g.monsters : g.outMonsters;
    const out = [];
    for (let i = 0; i < 32; i++) if (n.baseTile[i] >= 0x10 && n.baseTile[i] <= 0x13) out.push([n.x[i], n.y[i]]);
    const far = ([x, y]) =>
      Math.min(Math.abs(x - g.s.x), 256 - Math.abs(x - g.s.x)) + Math.min(Math.abs(y - g.s.y), 256 - Math.abs(y - g.s.y));
    return out.sort((a, b) => far(a) - far(b));
  };
  /** Aboard the nearest ship: walked beside it, stepped onto it, Board. Whether aboard. */
  B.toShip = async () => {
    await B.toPrompt();
    if (B.ship()) return true;
    // The nearest the party can walk beside (one left at sea after a fight there cannot be).
    const sh = B.ships().find(([x, y]) => (g.s.x === x && g.s.y === y) || B.path(x, y, { near: true }));
    if (!sh) return false;
    if (g.s.x !== sh[0] || g.s.y !== sh[1]) {
      if (!(await B.walk(sh[0], sh[1], { near: true }))) return false;
      const d = DIRS.find(([, dx, dy]) => ((g.s.x + dx) & 0xff) === sh[0] && ((g.s.y + dy) & 0xff) === sh[1]);
      if (!d) return false;
      // A ship is boarded on foot: the horse left on the shore.
      if (B.onHorse()) await B.cmd(/^Dismount$/);
      await B.toPrompt();
      await B.step(d[0]);
    }
    if (g.s.x !== sh[0] || g.s.y !== sh[1]) return false;
    await B.cmd(/^Board$/);
    await B.toPrompt();
    return B.ship();
  };
  /**
   * Aboard, to the water beside the region of (x, y) that makes the voyage and the walk shortest, X-it there, and walk
   * on. Whether the party got to (x, y).
   */
  B.landAt = async (x, y) => {
    if (!B.ship() && !(await B.toShip())) return false;
    const want = B.region(x, y);
    const W = g.world;
    // The sea's distances from the ship, by C_2A38's water.
    const dist = new Int32Array(65536).fill(-1);
    const start = g.s.y * 256 + g.s.x;
    dist[start] = 0;
    const q = [start];
    let best = null;
    for (let h = 0; h < q.length; h++) {
      const c = q[h];
      const [cx, cy] = [c & 0xff, c >> 8];
      for (const [, dx, dy] of DIRS) {
        const [nx, ny] = [(cx + dx) & 0xff, (cy + dy) & 0xff];
        const j = ny * 256 + nx;
        if (B.region(nx, ny) === want) {
          const walk = Math.abs(nx - x) + Math.abs(ny - y);
          const total = dist[c] + walk * 2;
          if (!best || total < best.total) best = { x: cx, y: cy, total };
        }
        if (dist[j] >= 0 || !sailable(W[j])) continue;
        dist[j] = dist[c] + 1;
        q.push(j);
      }
    }
    if (!best) return false;
    B.note('voyage', { to: [x, y], landing: [best.x, best.y] });
    if (!(await B.walk(best.x, best.y, { budget: 4000 }))) return false;
    await B.cmd(/^(X-it|Disembark)$/);
    await B.toPrompt();
    return B.walk(x, y);
  };
  /**
   * The way to (x, y) in Britannia, from a place too (left first): on foot (or horseback) where the land joins; else
   * through the moongates, from a gate of the party's region to one of the goal's; else by ship. Whether it got there.
   */
  B.travel = async (x, y, { hunt = true } = {}) => {
    await mods;
    await B.toPrompt();
    if (g.town) await B.leave();
    if (g.s.location !== 0) return false;
    const want = B.region(x, y);
    for (let legs = 0; legs < 4 && alive(); legs++) {
      if (g.s.x === x && g.s.y === y) return true;
      if (B.ship()) return B.landAt(x, y);
      const here = B.region(g.s.x, g.s.y);
      if (here === want) return B.walk(x, y, { budget: 4000 });
      const hops = B.gateRoute(here, want);
      if (hops?.length) {
        if (!(await B.gate(hops[0]))) return false;
        continue;
      }
      // A ship the party can walk to, else one taken from the pirates (bot.huntShip), and sailed.
      const reach = B.ships().some(([sx, sy]) => B.path(sx, sy, { near: true }));
      if (reach || (hunt && (await B.huntShip()))) return B.landAt(x, y);
      return false;
    }
    return false;
  };
  /**
   * A ship taken from the pirates: at a shore with the most water about (within `far` squares of the party), turns
   * passed and what comes fought - a pirate's ship beside attacked - till a ship is left in Britannia's table; boarded.
   * `max` turns at most. Whether aboard.
   */
  B.huntShip = async ({ max = 3000 } = {}) => {
    await B.toPrompt();
    if (g.town) await B.leave();
    const W = g.world;
    const here = B.region(g.s.x, g.s.y);
    // The shore of the party's land whose window (the 32 squares about it where creatures come, six off each way at
    // least: wanderers.ts spawn) is most deep water and least land - pirates and sea creatures, few orcs - not too far.
    let best = null;
    for (let y = 0; y < 256; y++)
      for (let x = 0; x < 256; x++) {
        if (!B.walkable(W[y * 256 + x]) || B.region(x, y) !== here) continue;
        if (!DIRS.some(([, ex, ey]) => W[((y + ey) & 0xff) * 256 + ((x + ex) & 0xff)] < 0x02)) continue;
        let score = 0;
        for (let dy = -16; dy < 16; dy++)
          for (let dx = -16; dx < 16; dx++) {
            if (Math.abs(dx) < 6 || Math.abs(dy) < 6) continue;
            const t = W[((y + dy) & 0xff) * 256 + ((x + dx) & 0xff)];
            score += t < 0x02 ? 1 : t >= 0x04 && t < 0x08 ? -1 : 0;
          }
        const far = Math.min(Math.abs(x - g.s.x), 256 - Math.abs(x - g.s.x)) + Math.min(Math.abs(y - g.s.y), 256 - Math.abs(y - g.s.y));
        score -= far / 4;
        if (!best || score > best.score) best = { x, y, score };
      }
    if (!best) return false;
    B.note('hunt', { at: [best.x, best.y] });
    await B.walk(best.x, best.y, { budget: 4000 });
    const deaths = B.log.deaths;
    const before = B.ships().length;
    for (let t = 0; t < max && alive(); t++) {
      if (B.ships().length > before) return B.toShip();
      await B.toPrompt();
      // Raised in Lord British's castle: the hunt given up.
      if (B.log.deaths !== deaths || g.s.location !== 0) return false;
      await B.rest(0.4);
      // A pirate's ship beside: attacked (pirates are no innocents: a plain Attack). Only a pirate: a fight the party
      // begins with Nixies brings Seahorses (their partners), whose deaths cost compassion in Modern (plan 12c's find).
      const n = g.monsters;
      const beside = DIRS.find(([, dx, dy]) => {
        for (let i = 0; i < 32; i++)
          if (n.baseTile[i] === 0x80 && n.x[i] === ((g.s.x + dx) & 0xff) && n.y[i] === ((g.s.y + dy) & 0xff)) return true;
        return false;
      });
      if (beside && (await B.cmd(new RegExp(`^Attack \\(${DIR_WORD[beside[0]]}\\)$`)))) {
        await B.toPrompt(20000);
        continue;
      }
      await B.closeMenus();
      // A pirate's ship lying off a shore of this land within a dozen squares: walked beside, to be attacked.
      const off = [];
      for (let i = 0; i < 32; i++)
        if (n.baseTile[i] === 0x80)
          for (const [, dx, dy] of DIRS) {
            const [sx, sy] = [(n.x[i] + dx) & 0xff, (n.y[i] + dy) & 0xff];
            const d = Math.abs(sx - g.s.x) + Math.abs(sy - g.s.y);
            if (d <= 12 && B.region(sx, sy) === here) off.push([sx, sy, d]);
          }
      off.sort((a, b) => a[2] - b[2]);
      if (off.length && (await B.walk(off[0][0], off[0][1], { budget: 40 }))) continue;
      if (g.s.x !== best.x || g.s.y !== best.y) await B.walk(best.x, best.y, { budget: 40 });
      else await B.pass(1);
    }
    return false;
  };

  // --- The places (plan 12b): everyone talked to, every word the menu offers, the shops by the dial.
  /** The dial (menu.ts amount) turned to `n`: right and left by ten, up and down by one; then A. */
  B.dial = async (n) => {
    for (let k = 0; k < 200 && alive(); k++) {
      await B.ready();
      const m = B.menu();
      if (!m) return false;
      const v = Number(m.labels[0]);
      if (!Number.isFinite(v) || v === n) break;
      const d = n - v;
      B.key(d >= 10 ? 'right' : d <= -10 ? 'left' : d > 0 ? 'up' : 'down');
      await sleep(25);
      // Against the dial's end: as near as it goes.
      if (Number(B.menu()?.labels[0]) === v) break;
    }
    B.key('A');
    await sleep(60);
    await B.ready(3000);
    return true;
  };
  /**
   * A conversation or a shop driven to its end: each menu answered by `policy(menu, state)` - a line (label, regular
   * expression or index), `{ dial: n }`, or null for B - and every page between turned with A. 'done' at the prompt
   * again, 'fight' where it turned to one.
   */
  B.drive = async (policy, { max = 800 } = {}) => {
    const st = {};
    for (let k = 0; k < max && alive(); k++) {
      if (g.battle) {
        await B.fight();
        return 'fight';
      }
      await B.ready(3000);
      const m = B.menu();
      if (!m) {
        if (g.talkingTo < 0 && B.atPrompt()) return 'done';
        if (B.waiting()) B.key('A');
        await sleep(40);
        continue;
      }
      const want = policy(m, st);
      if (want && typeof want === 'object' && 'dial' in want) await B.dial(want.dial);
      else if (want === null || want === undefined || !(await B.pick(want))) {
        B.key('B');
        await sleep(60);
      }
    }
    return 'budget';
  };

  let wordsMod = null;
  const wordsReady = import('/src/game/words.ts').then((m) => (wordsMod = m));
  const flow = (t) => t.replace(/\s*\n\s*/g, ' ').trim();
  /** The townsman's own words (talk.ts interest's `own`): what their record says. */
  const ownWords = (r) =>
    new Set(
      flow([r.name, r.look, r.job, r.health, r.answer1, r.answer2, r.question, r.yes, r.no].join(' '))
        .toLowerCase()
        .split(/[^a-z']+/),
    );
  /** The keywords of record `r` the menu cannot offer yet (nothing heard fits them): their stubs. */
  B.unoffered = (r) => {
    // Asked of a copy: forStub settles a keyword's label as it answers, which the game keeps (words.ts labels).
    const words = wordsMod.Vocabulary.decode(g.words.encode());
    return [r.keyword1, r.keyword2]
      .map((k) => k.replace(/ +$/, ''))
      .filter((k) => wordsMod.key(k) && words.forStub(k, false, { own: ownWords(r) }) === null);
  };

  /** What the bot remembers of the townsfolk: each question's answers given, by place and record ('5.3'). */
  B.log.asked ??= {};
  /** The townsfolk to see again once a word that fits their keyword is heard: place -> records. */
  B.log.revisit ??= {};
  /** The places played, by name: { visits, talked, missed }. */
  B.log.places ??= {};
  /** Hawkwind's readings: [moves, virtue, karma, band]. */
  B.log.seer ??= [];

  /** The townsfolk with a conversation on this floor: [slot, x, y, record number]. */
  B.people = () => {
    const n = g.monsters;
    const out = [];
    if (!g.town) return out;
    for (let i = 0; i < 32; i++) if (n.baseTile[i] && n.talk[i] && g.town.talk[n.talk[i] - 1]) out.push([i, n.x[i], n.y[i], n.talk[i]]);
    return out;
  };
  const beggar = (slot) => g.monsters.baseTile[slot] === 0x58;
  const hurt = () => g.s.members.slice(0, g.s.size).some((m) => m.status !== 'G' || m.hp < m.maxHp);

  /**
   * The talk's answers: every line of Your Interest not dimmed but Join (Ruling 2); a question's Yes then, asked again,
   * its No - but a humility question's No always (Ruling 3); a beggar given a gold piece once a visit where the party
   * has two or more; Take leave. Lord British: every topic, Help, Health (No where hurt); Take leave.
   */
  const talkPolicy = (slot, record) => {
    const r = g.town.talk[record - 1];
    const who = `${g.s.location}.${record}`;
    return (m, st) => {
      const L = m.labels;
      const open = (i) => !m.dim?.[i] && m.enabled?.[i] !== false;
      if (m.title === 'Your Interest') {
        st.labels = L;
        if (st.again) {
          const a = st.again;
          st.again = null;
          if (L.includes(a)) return (st.topic = a);
        }
        const i = L.findIndex((l, k) => open(k) && !['Join', 'Give', 'Take leave'].includes(l));
        if (i >= 0) return (st.topic = L[i]);
        if (beggar(slot) && !st.gave && g.s.gold >= 2) {
          st.gave = true;
          return 'Give';
        }
        st.done = true;
        return 'Take leave';
      }
      if (m.title === 'You say' && g.monsters.baseTile[slot] === 0x5e) return hurt() && !st.healed ? ((st.healed = true), 'No') : 'Yes';
      if (m.title === 'You say') {
        const a = (B.log.asked[who] ??= {});
        if (r.humility) return 'No';
        if (!a.yes) {
          a.yes = true;
          st.again = st.topic;
          return 'Yes';
        }
        a.no = true;
        return 'No';
      }
      if (m.title === 'How much?') return { dial: 1 };
      if (m.title === 'Thou asketh') {
        st.labels = L;
        const i = L.findIndex((l, k) => open(k) && !['Help', 'Health', 'Take leave'].includes(l));
        if (i >= 0) return i;
        if (!st.help) return ((st.help = true), 'Help');
        if (!st.health) return ((st.health = true), 'Health');
        st.done = true;
        return 'Take leave';
      }
      return null;
    };
  };

  /**
   * Beside townsman `slot` (walked to, doors opened), Talk, and the talk driven - by `policy(slot, record)`'s answers
   * (the walker's own, talkPolicy, by default). What came of it.
   */
  B.talkTo = async (slot, { policy: makePolicy = talkPolicy } = {}) => {
    const n = g.monsters;
    const record = n.talk[slot];
    for (let k = 0; k < 120 && alive(); k++) {
      await B.toPrompt();
      if (!n.baseTile[slot] || n.talk[slot] !== record) return 'gone';
      const d = DIRS.find(([, dx, dy]) => g.s.x + dx === n.x[slot] && g.s.y + dy === n.y[slot]);
      if (d) {
        if (!(await B.cmd(`Talk (${DIR_WORD[d[0]]})`))) {
          await B.closeMenus();
          continue;
        }
        const st = {};
        const policy = makePolicy(slot, record);
        const end = await B.drive((m) => policy(m, st));
        const r = g.town?.talk[record - 1];
        if (r && g.monsters.baseTile[slot] !== 0x5e) {
          const missing = B.unoffered(r);
          const at = String(g.s.location);
          const list = (B.log.revisit[at] ??= []);
          if (missing.length && !list.includes(record)) list.push(record);
          (B.log.unoffered ??= {})[`${at}.${record}`] = missing.length;
          if (!missing.length && list.includes(record)) list.splice(list.indexOf(record), 1);
        }
        keepLog();
        return end === 'fight' ? 'fight' : st.done ? 'talked' : 'turned away';
      }
      const way = B.path(n.x[slot], n.y[slot], { near: true });
      if (!way?.length) {
        if (k > 30) return 'unreached';
        await B.pass(1);
        continue;
      }
      await B.step(way[0]);
    }
    return 'unreached';
  };

  /** The ladders of Lord British's castle on this floor: up (0x1B), and down (0x1C) but Hythloth's on its second row. */
  const ladders = (up) => {
    const out = [];
    for (let y = 0; y < 32; y++)
      for (let x = 0; x < 32; x++) if (g.town.map[y * 32 + x] === (up ? 0x1b : 0x1c) && (up || y !== 2)) out.push([x, y]);
    return out;
  };
  /** To floor `f` of Lord British's castle by its ladders (Klimb, Descend). */
  B.toFloor = async (f) => {
    for (let tries = 0; tries < 3 && g.town && g.town.floor !== f && alive(); tries++) {
      const up = f > g.town.floor;
      const ls = ladders(up);
      for (const [x, y] of ls) if (await B.walk(x, y, { budget: 300 })) break;
      await B.cmd(up ? /^(Klimb|Climb)$/ : /^Descend$/);
      await B.toPrompt();
    }
    return g.town?.floor === f;
  };

  /**
   * Everyone on this floor talked to - the nearest first, a record once a visit (guards share one), one who turned
   * away tried again once - the given `records` alone if any. { talked, missed }.
   */
  B.talkFloor = async (records = null) => {
    const done = new Set();
    const tries = {};
    const talked = [];
    const missed = [];
    for (let k = 0; k < 80 && alive(); k++) {
      await B.toPrompt();
      if (!g.town) break;
      const left = B.people().filter(([, , , rec]) => !done.has(rec) && (!records || records.includes(rec)));
      if (!left.length) break;
      left.sort((a, b) => Math.abs(a[1] - g.s.x) + Math.abs(a[2] - g.s.y) - (Math.abs(b[1] - g.s.x) + Math.abs(b[2] - g.s.y)));
      const [slot, , , rec] = left[0];
      const what = await B.talkTo(slot);
      tries[rec] = (tries[rec] ?? 0) + 1;
      if (what === 'talked' || tries[rec] >= 2 || what === 'fight') {
        done.add(rec);
        (what === 'talked' ? talked : missed).push(`${rec}:${what}`);
      }
      if (!g.town) break;
    }
    return { talked, missed };
  };

  /**
   * A place played through: entered from its square, every floor (Lord British's two by their ladders), everyone talked
   * to (or the `records` given alone), the shops of `shops` done (bot.shop), then out by the nearest edge.
   */
  B.doPlace = async ({ shops = [], records = null, stay = false } = {}) => {
    await mods;
    await wordsReady;
    await B.toPrompt();
    if (!g.town) {
      if (!(await B.cmd(/^Enter$/))) return { place: 'none' };
      await B.toPrompt();
    }
    if (!g.town) return { place: 'not entered' };
    const loc = g.s.location;
    // Lord British's castle by his name (its own in the files is Britannia's).
    const name = loc === 1 ? `${g.data.exe.names[92]}'s castle` : g.placeName();
    const t0 = performance.now();
    const before = g.words.all().length;
    const out = { place: name, talked: [], missed: [] };
    B.note('place played', { name });
    const floors = loc === 1 ? [1, 2] : [1];
    for (const f of floors) {
      if (!(await B.toFloor(f))) continue;
      const got = await B.talkFloor(Array.isArray(records) || !records ? records : records[f]);
      out.talked.push(...got.talked);
      out.missed.push(...got.missed);
    }
    // The shops on the first floor (Hawkwind's is Lord British's first).
    if (loc === 1 && g.town?.floor !== 1) await B.toFloor(1);
    for (const [kind, want] of shops) out[kind] = await B.shop(kind, want);
    if (!stay) await B.leave();
    out.words = g.words.all().length - before;
    out.seconds = Math.round((performance.now() - t0) / 1000);
    const p = (B.log.places[name] ??= { visits: 0, talked: 0, missed: [] });
    p.visits++;
    p.talked += out.talked.length;
    p.missed = out.missed;
    p.seconds = (p.seconds ?? 0) + out.seconds;
    B.note('place done', { name, words: out.words, seconds: out.seconds });
    return out;
  };

  // --- Shops, across their counters.
  let shopsMod = null;
  const shopsReady = import('/src/u4/game/shops.ts').then((m) => (shopsMod = m));
  const KINDS = ['weapons', 'armour', 'food', 'pub', 'reagents', 'healer', 'inn', 'guild', 'horses', 'hawkwind'];
  /**
   * Where the merchant of `kind` is talked to on this floor: the squares before its counter (the rows AVATAR.EXE names
   * for the shop, shops.ts shopAt) the party can walk to, the nearest first - [party x, party y, direction, counter x,
   * counter y]. The merchant walks about behind it; the party waits for them across it (bot.shop).
   */
  B.counters = (kind) => {
    const k = KINDS.indexOf(kind);
    const out = [];
    for (let cy = 0; cy < 32; cy++) {
      if (shopsMod.shopAt(g, cy) !== k) continue;
      for (let cx = 0; cx < 32; cx++) {
        const c = g.town.map[cy * 32 + cx];
        if (c < 0x60 || c > 0x7e) continue;
        for (const [d, dx, dy] of DIRS) {
          const [px, py] = [cx - dx, cy - dy];
          const [mx, my] = [cx + dx, cy + dy];
          if (beyond(px, py) || beyond(mx, my) || !B.walkable(g.town.map[py * 32 + px]) || !B.walkable(g.town.map[my * 32 + mx])) continue;
          // The booth's side has no way to the party (its own room behind the counter).
          const way = B.path(px, py);
          if (!way && (g.s.x !== px || g.s.y !== py)) continue;
          if (B.path(mx, my)) continue;
          out.push([px, py, d, cx, cy, way?.length ?? 0]);
        }
      }
    }
    return out.sort((a, b) => a[5] - b[5]);
  };
  /**
   * Each shop's answers: `want` says what to buy. food { packs }; reagents { each: [[index, n], ...] } paid the price
   * asked; weapons and armour { buy: label pattern, n, ready: member index or -1 }; horses {}; healer { cure, heal,
   * blood }; inn {}; guild { goods: [pattern...] }; hawkwind {} (every virtue asked, the bands logged).
   */
  const shopPolicy = (kind, want) => (m, st) => {
    const L = m.labels;
    const t = m.title;
    if (kind === 'food') {
      if (t === 'You say') return st.bought ? 'No' : 'Yes';
      if (t === 'Packs') return ((st.bought = true), { dial: want.packs ?? 1 });
    }
    if (kind === 'reagents') {
      // `cheapest`: one of the cheapest reagent the party can still carry (plan 12c's honesty, a visit at a time).
      if (want.cheapest && !st.queue) {
        if (t === 'You say') return 'Yes';
        if (t === 'Your Interest') {
          const price = (i) => Number(/(\d+)gp$/.exec(L[i] ?? '')?.[1] ?? Infinity);
          const open = L.map((_, i) => i).filter((i) => m.enabled?.[i] !== false && price(i) <= g.s.gold);
          open.sort((a, b) => price(a) - price(b));
          st.queue = open.length ? [[open[0], 1]] : [];
        }
      }
      st.queue ??= [...(want.each ?? [])];
      if (t === 'You say') return st.queue.length ? 'Yes' : 'No';
      if (t === 'Your Interest') {
        const next = st.queue[0];
        // The reagent's price, from its line ("<name> <price>gp").
        if (next) st.price = Number(/(\d+)gp$/.exec(L[next[0]] ?? '')?.[1] ?? 0);
        return next ? next[0] : null;
      }
      if (t === 'How many?') {
        // No more than the purse pays for in full (the reagents' dial is not held to the gold, as the arms' are).
        const n = Math.min(st.queue.shift()?.[1] ?? 0, st.price ? Math.floor(g.s.gold / st.price) : 0);
        st.total = n * st.price;
        return { dial: n };
      }
      // The price offered first, paid in full - and never less: short of it, nothing paid (B), no short payment.
      if (t === 'You pay') return Number(L[0]) >= st.total ? { dial: Number(L[0]) } : null;
    }
    if (kind === 'weapons' || kind === 'armour') {
      if (t === 'Buy or Sell') return want.buy && !st.bought ? 'Buy' : null;
      if (t === 'Wares') {
        if (st.bought) return null;
        const i = L.findIndex((l) => want.buy.test(l));
        return i >= 0 ? i : null;
      }
      if (t === 'How many?') return ((st.bought = true), { dial: want.n ?? 1 });
      if (t === 'Ready it?') return (want.ready ?? 0) + 1;
      if (t === 'You say') return 'No';
    }
    if (kind === 'horses' && t === 'You say') return 'Yes';
    if (kind === 'hawkwind' && t === 'Seek enlightenment') {
      st.v = (st.v ?? -1) + 1;
      if (st.v >= 8) return 'Take leave';
      const k = g.s.karma[st.v];
      B.log.seer.push([g.s.moves, L[st.v], k, k === 0 ? 'elevated' : k < 20 ? 0 : k < 40 ? 1 : k < 60 ? 2 : k < 99 ? 3 : 4]);
      return st.v;
    }
    if (kind === 'guild') {
      st.goods ??= [...(want.goods ?? [])];
      if (t === 'You say') return st.pending ? ((st.pending = false), 'Yes') : st.goods.length ? 'Yes' : 'No';
      if (t === "Wat'l it be") {
        const p = st.goods.shift();
        const i = p ? L.findIndex((l) => p.test(l)) : -1;
        if (i >= 0) st.pending = true;
        return i >= 0 ? i : null;
      }
    }
    if (kind === 'healer') {
      // care.ts healer: the need asked (Yes where one is poisoned, hurt or dead and the purse can pay), the service and
      // who, the price paid, no more; then the blood asked of an Avatar of 400 or more: given (sacrifice).
      const s = g.s;
      const need = () => {
        for (let i = 0; i < s.size; i++) {
          const m = s.members[i];
          if (m.status === 'D' && s.gold >= 300) return [2, i];
          if (m.status === 'P') return [0, i];
          if (m.status !== 'D' && m.hp < m.maxHp && s.gold >= 200 && want.heal !== false) return [1, i];
        }
        return null;
      };
      st.stage ??= 'start';
      if (t === 'Your need') {
        st.job = need();
        return st.job ? st.job[0] : null;
      }
      if (t === 'Who is in need?') return ((st.stage = 'pay'), st.job?.[1] ?? 0);
      if (t === 'You say') {
        if (st.stage === 'start') return ((st.stage = need() ? 'service' : 'blood'), need() ? 'Yes' : 'No');
        if (st.stage === 'pay') return ((st.stage = 'more'), 'Yes');
        // Another need (the poisoned cured, then healed): round again.
        if (st.stage === 'more') return need() ? ((st.stage = 'service'), 'Yes') : ((st.stage = 'blood'), 'No');
        return want.blood === false ? L[1] : 'Yes';
      }
    }
    if (kind === 'inn') {
      if (t === 'You say') return want.stay ? 'Yes' : 'No';
      if (t === 'Beds') return 0;
    }
    if (t === 'You say') return 'No';
    return null;
  };
  /** The shop of `kind` on this floor visited across its counter, `want` bought. What came of it. */
  B.shop = async (kind, want = {}) => {
    await shopsReady;
    await B.toPrompt();
    const spots = B.counters(kind);
    if (!spots.length) return 'no such shop here';
    const gold = g.s.gold;
    const n = g.monsters;
    // Across the counter from the merchant (0x52) - waited for a while at each square before it.
    for (const [px, py, d, cx, cy] of spots) {
      if (!(await B.walk(px, py, { budget: 300 }))) continue;
      const [, dx, dy] = DIRS.find((e) => e[0] === d);
      const there = () => {
        for (let i = 0; i < 32; i++) if (n.baseTile[i] === 0x52 && n.x[i] === cx + dx && n.y[i] === cy + dy) return true;
        return false;
      };
      if (!(await B.waitUntil(() => there() || g.s.x !== px || g.s.y !== py, 24)) || !there()) continue;
      if (!(await B.cmd(`Talk (${DIR_WORD[d]})`))) {
        await B.closeMenus();
        continue;
      }
      const st = {};
      const policy = shopPolicy(kind, want);
      await B.drive((m) => policy(m, st));
      B.note('shop', { kind, spent: gold - g.s.gold });
      return { spent: gold - g.s.gold };
    }
    return 'no merchant met';
  };

  /** The words the end needs, from the game's own lists: the eight mantras heard (Humility's turned too) and the Word's syllables. */
  B.wordsNeeded = () => {
    const mantras = g.data.exe.shrine.mantras;
    const turned = [...mantras[7]].reverse().join('');
    const virtues = virtueNames();
    const have = mantras.map((m, v) => g.words.forStub(m, true) !== null || (v === 7 && g.words.forStub(turned, true) !== null));
    const principles = g.data.exe.codex.principles;
    const syl = principles.map((_, i) => g.journal.syllables.includes(i));
    return {
      mantras: have.filter(Boolean).length,
      syllables: syl.filter(Boolean).length,
      missing: [
        ...virtues.filter((_, v) => !have[v]).map((v) => `mantra of ${v}`),
        ...principles.filter((_, i) => !syl[i]).map((p) => `syllable of ${p}`),
      ],
    };
  };

  /** The run's log and a saved game posted to serve.mjs (screenshots/u4-pilot/<name>.json), beside the page's storage. */
  B.post = async (name, text) => {
    try {
      await fetch(`http://localhost:5199/keep?name=${encodeURIComponent(name)}`, { method: 'POST', body: text });
      return true;
    } catch {
      return false;
    }
  };
  B.keepLog = (name = 'log') => B.post(name, JSON.stringify(B.log, null, 1));
  /** A saved game kept by serve.mjs read back, to be put back by the title's Manage Saves (its text). */
  B.fetchKept = async (name) => (await fetch(`http://localhost:5199/keep?name=${encodeURIComponent(name)}`)).text();

  // --- Tours (plan 12b): places in turn, the revisits, Lord British.
  /** The square in Britannia of location `loc` (1-32), AVATAR.EXE's. */
  B.square = (loc) => g.data.exe.places[loc - 1];
  /** Lord British's castle, his second floor, and an audience with him (levels, healing, his topics). */
  B.lordBritish = async () => {
    await B.toPrompt();
    if (g.s.location !== 1) {
      if (!(await B.travel(...B.square(1)))) return 'not reached';
      await B.cmd(/^Enter$/);
      await B.toPrompt();
    }
    if (!(await B.toFloor(2))) return 'no second floor';
    const n = g.monsters;
    const lb = [...Array(32).keys()].find((i) => n.baseTile[i] === 0x5e);
    if (lb === undefined) return 'not here';
    const what = await B.talkTo(lb);
    B.note('lord british', { answer: what, level: g.s.members.slice(0, g.s.size).map((m) => m.maxHp / 100) });
    return what;
  };
  /** Healed where the party is hurt: by the place's healer if it has one and the purse can pay, else by Lord British. */
  B.healUp = async () => {
    const s = g.s;
    const hurt = s.members.slice(0, s.size).some((m) => m.status !== 'G' || m.hp < m.maxHp * 0.7);
    if (!hurt) return 'well';
    // The healer for the poisoned or dead, or where the purse is full; a hurt left to a rest outside or Lord British.
    const needs = s.members.slice(0, s.size).some((m) => m.status === 'P' || m.status === 'D');
    if (g.town && s.location !== 1 && (needs ? s.gold >= 100 : s.gold >= 800)) {
      const r = await B.shop('healer', {});
      if (typeof r === 'object') return 'healer';
    }
    // No healer to pay: Lord British where the party is badly hurt; else a rest outside will do (bot.rest).
    if (!s.members.slice(0, s.size).some((m) => m.status === 'D' || m.hp < m.maxHp * 0.4)) return 'rest outside';
    const r = await B.lordBritish();
    if (g.town) await B.toFloor(1);
    return r;
  };
  /**
   * Each place of `places` (locations 1-16) in turn: travelled to, played through (bot.doPlace, its `shops` by location),
   * healed after where hurt; a save kept after each (bot.keep, `keep` its prefix). The places' results.
   */
  B.tour = async (places, { shops = {}, keep = 'tour' } = {}) => {
    const out = [];
    for (const loc of places) {
      if (!alive()) break;
      const t0 = performance.now();
      if (g.s.location !== loc) {
        if (g.town) await B.leave();
        if (!(await B.travel(...B.square(loc)))) {
          out.push({ loc, place: 'not reached', at: [g.s.x, g.s.y] });
          continue;
        }
      }
      const r = await B.doPlace({ shops: shops[loc] ?? [], stay: true });
      if (g.town) await B.healUp();
      if (g.town) await B.leave();
      r.travel = Math.round((performance.now() - t0) / 1000) - (r.seconds ?? 0);
      out.push(r);
      await B.save();
      await B.keep(`${keep}-${loc}`);
      await B.keepLog();
    }
    return out;
  };
  /**
   * The townsfolk to see again whose keyword a word since heard fits (Ruling 4): the places with any, their records.
   */
  B.revisits = () => {
    const out = {};
    for (const [loc, recs] of Object.entries(B.log.revisit)) {
      const talk = readTalkOf(Number(loc));
      const now = recs.filter((rec) => talk[rec - 1] && B.unoffered(talk[rec - 1]).length < (B.log.unoffered?.[`${loc}.${rec}`] ?? 2));
      if (now.length) out[loc] = now;
    }
    return out;
  };
  let talkMod = null;
  let townMod = null;
  const talkReady = Promise.all([import('/src/u4/data/talk.ts'), import('/src/u4/game/town.ts')]).then(
    ([a, b]) => ([talkMod, townMod] = [a, b]),
  );
  const readTalkOf = (loc) => talkMod.readTalk(g.data.files.get(`${townMod.PLACE_FILES[loc - 1]}.TLK`));
  /** The revisits played: each place with townsfolk to see again, those alone talked to. */
  B.revisitAll = async ({ keep = 'revisit' } = {}) => {
    await talkReady;
    const out = [];
    for (const [loc, recs] of Object.entries(B.revisits())) {
      const l = Number(loc);
      if (g.s.location !== l) {
        if (g.town) await B.leave();
        if (!(await B.travel(...B.square(l)))) {
          out.push({ loc: l, place: 'not reached' });
          continue;
        }
      }
      out.push(await B.doPlace({ records: recs }));
      await B.save();
      await B.keep(`${keep}-${l}`);
    }
    await B.keepLog();
    return out;
  };

  // --- Virtue (plan 12c): the runes, the shrines, the companions, the karma's recipes.
  const VIRTUE_COUNT = 8;
  /** The hundred moves now (virtue.ts hundred: the shrines', Hawkwind's, blood's and alms' tier). */
  const hundredNow = () => Math.floor(g.s.moves / 100) & 0xffff;
  /** Search at the prompt: what was said. */
  B.search = async () => {
    await B.toPrompt();
    await B.cmd(/^Search$/);
    await B.toPrompt();
    B.observe();
  };
  /** Use, and the thing whose line matches `want` (the horn: /horn/i). Whether it was used. */
  B.use = async (want) => {
    await B.toPrompt();
    if (!(await B.cmd(/^Use$/))) return false;
    const ok = await B.pick(want);
    if (!ok) await B.closeMenus();
    await B.toPrompt();
    return ok;
  };
  /** The runes from Search's table (D_2920's rows, D_2904's bits): where each lies, its virtue, and whether held. */
  B.runeRows = () => {
    const S = g.data.exe.items.search;
    return S.runes.map((r, v) => {
      const at = S.finds.find((f) => f.what === 'rune' && f.place === r.place);
      return { place: r.place, x: at.x, y: at.y, bit: r.bit, virtue: v, held: (g.s.runes & r.bit) !== 0 };
    });
  };
  /** Into place `loc` from wherever the party is (travelled to, entered): whether in it. */
  B.into = async (loc) => {
    await mods;
    await B.toPrompt();
    if (g.s.location === loc && g.town) return true;
    if (g.town) await B.leave();
    if (!(await B.travel(...B.square(loc)))) return false;
    await B.cmd(/^Enter$/);
    await B.toPrompt();
    return g.s.location === loc && !!g.town;
  };
  // Magic (plan 12c: a rune's room behind an energy field, Jhelom's): mixed by the dial, cast by the menus.
  /** A spell's number by its name (AVATAR.EXE's, matched on its first four letters: "Dispell"). */
  B.spellIndex = (name) => g.data.exe.spellNames.findIndex((n) => n.toLowerCase().startsWith(name.toLowerCase().slice(0, 4)));
  /** The reagents spell `sp` takes (D_277E's mask), by number. */
  const recipeOf = (sp) => [...Array(8).keys()].filter((r) => g.data.exe.magic.recipes[sp] & (0x80 >> r));
  /** Mix `n` of spell `name` (Mix, its line, the dial): whether the mixtures grew. */
  B.mix = async (name, n = 1) => {
    const sp = B.spellIndex(name);
    const before = g.s.mixtures[sp];
    await B.toPrompt();
    if (!(await B.cmd(/^Mix$/))) return false;
    await B.drive(
      (m, st) => {
        if (m.title === 'Spells') return st.mixed ? null : m.labels[sp];
        if (m.title === 'How many?') return ((st.mixed = true), { dial: n });
        return null;
      },
      { max: 60 },
    );
    await B.toPrompt();
    B.note('mixed', { spell: name, n: g.s.mixtures[sp] - before });
    return g.s.mixtures[sp] > before;
  };
  /** Who casts `sp`: the member awake with the most magic who has its cost, or -1. */
  const casterFor = (sp) => {
    const s = g.s;
    let best = -1;
    for (let i = 0; i < s.size; i++) {
      const m = s.members[i];
      if ((m.status === 'G' || m.status === 'P') && m.mp >= g.data.exe.spellMp[sp] && (best < 0 || m.mp > s.members[best].mp)) best = i;
    }
    return best;
  };
  /** Cast spell `name` (Cast, the caster, the spell, the way `dir` - 'up', 'down', 'left', 'right' - where it asks one). */
  B.cast = async (name, { dir = null } = {}) => {
    const sp = B.spellIndex(name);
    const who = casterFor(sp);
    if (who < 0 || g.s.mixtures[sp] < 1) return false;
    const ways = g.data.exe.magic.ways; // North, South, East, West
    const way = { up: ways[0], down: ways[1], right: ways[2], left: ways[3] }[dir];
    const before = g.s.mixtures[sp];
    await B.toPrompt();
    if (!(await B.cmd(/^Cast$/))) return false;
    await B.drive(
      (m) => {
        if (m.title === 'Spells') return m.labels[sp];
        if (m.labels.includes(way)) return way;
        if (m.labels.length === g.s.size && m.labels[who] === g.s.members[who].name) return who;
        return null;
      },
      { max: 60 },
    );
    await B.toPrompt();
    B.note('cast', { spell: name, dir });
    return g.s.mixtures[sp] < before;
  };
  /**
   * `n` of spell `name` made ready: the reagents its recipe lacks bought at the nearest reagent shop (paid in full),
   * and mixed. Whether a mixture is held after.
   */
  B.readySpell = async (name, n = 2) => {
    const sp = B.spellIndex(name);
    if (g.s.mixtures[sp] >= n) return true;
    const need = recipeOf(sp).filter((r) => g.s.reagents[r] < n);
    if (need.length) {
      const shops = g.data.exe.shops.reagents.byPlace.map((h, i) => (h ? i + 1 : 0)).filter((l) => l && l !== 14);
      shops.sort((a, b) => worldFar(...B.square(a)) - worldFar(...B.square(b)));
      if (!(await B.into(shops[0]))) return false;
      await B.shop('reagents', { each: need.map((r) => [r, n - g.s.reagents[r]]) });
    }
    if (recipeOf(sp).some((r) => g.s.reagents[r] < 1)) return false;
    await B.mix(name, Math.min(n, ...recipeOf(sp).map((r) => g.s.reagents[r])));
    return g.s.mixtures[sp] > 0;
  };
  /** The energy fields and their fellows (poison, fire, sleep) that Dispel lays: a rune's way past them. */
  const FIELD_TILES = new Set([0x44, 0x45, 0x46, 0x47]);
  /**
   * To (x, y) in this place where a field stands in the way (Jhelom's rune): the way planned as if fields were floor,
   * walked to the square before the first field, Dispel cast at it, and on. Whether there.
   */
  B.dispelTo = async (x, y) => {
    for (let tries = 0; tries < 12 && alive(); tries++) {
      if (g.s.x === x && g.s.y === y) return true;
      const way = B.path(x, y, { fields: true, ghosts: true });
      if (!way) return false;
      let [cx, cy] = [g.s.x, g.s.y];
      let stop = null;
      for (const d of way) {
        const [, dx, dy] = DIRS.find((e) => e[0] === d);
        const [nx, ny] = [cx + dx, cy + dy];
        if (!beyond(nx, ny) && FIELD_TILES.has(g.town.map[ny * 32 + nx])) {
          stop = [cx, cy, d];
          break;
        }
        [cx, cy] = [nx, ny];
      }
      if (!stop) return B.walk(x, y, { budget: 300 });
      if (!(await B.walk(stop[0], stop[1], { budget: 300 }))) return false;
      // The magic for it waited for (a point a turn), a caster's.
      const sp = B.spellIndex('Dispel');
      await B.waitUntil(() => casterFor(sp) >= 0, 120);
      if (!(await B.cast('Dispel', { dir: stop[2] }))) return false;
    }
    return g.s.x === x && g.s.y === y;
  };
  /** The rune of place `loc` found: in, to its square (the castle's first floor), Search. Whether held after. */
  B.findRune = async (loc) => {
    const row = B.runeRows().find((r) => r.place === loc);
    if (!row) return false;
    if (row.held) return true;
    if (!(await B.into(loc))) return false;
    if (loc === 1) await B.toFloor(1);
    // A field in the way (Jhelom's rune room): Dispel made ready first, and cast at each field met.
    if (!B.path(row.x, row.y, { ghosts: true }) && B.path(row.x, row.y, { fields: true, ghosts: true })) {
      if (!(await B.readySpell('Dispel', 4))) return false;
      if (!(await B.into(loc))) return false;
      if (!(await B.dispelTo(row.x, row.y))) return false;
    } else if (!(await B.walk(row.x, row.y, { budget: 600 }))) return false;
    await B.search();
    const held = (g.s.runes & row.bit) !== 0;
    B.note(held ? 'rune' : 'no rune', { virtue: virtueNames()[row.virtue] });
    return held;
  };
  /** Every rune not held, the nearest place first each time: what came of each. */
  B.runes = async ({ keep = 'runes' } = {}) => {
    const out = [];
    const tries = {};
    const open = () => B.runeRows().filter((r) => !r.held && (tries[r.place] ?? 0) < 3);
    for (let left = open(); left.length && alive(); left = open()) {
      left.sort((a, b) => worldFar(...B.square(a.place)) - worldFar(...B.square(b.place)));
      const r = left[0];
      await B.mend();
      tries[r.place] = (tries[r.place] ?? 0) + 1;
      const ok = await B.findRune(r.place);
      out.push([r.place, ok]);
      // The town's companion taken in on the way, where the level gate lets one more join.
      if (B.companions().some((c) => c.loc === r.place && c.now)) out.push([r.place, 'joined', await B.join(r.place)]);
      if (g.town) await B.leave();
      await B.save();
      await B.keep(`${keep}-${r.place}`);
    }
    await B.keepLog();
    return out;
  };
  /**
   * The squares between the party and (x, y) in Britannia, wrapping: a rough measure for nearest-first - with a ride's
   * or a voyage's wait (two hundred) where (x, y) is on other land.
   */
  const worldFar = (x, y) => {
    const [px, py] = g.town ? B.square(g.s.location) : [g.s.x, g.s.y];
    const far = Math.min(Math.abs(x - px), 256 - Math.abs(x - px)) + Math.min(Math.abs(y - py), 256 - Math.abs(y - py));
    const there = B.region(x, y);
    return far + (there >= 0 && there !== B.region(px, py) ? 200 : 0);
  };

  /**
   * C_E72C's meditation answered, the party seated before virtue `v`'s altar: the virtue's line, the cycles' line, and
   * each cycle the shrine's own mantra (Humility's own word, never the one heard turned about: that is a wrong mantra);
   * every page turned with A. 'elevated', 'meditated', 'weary' (the hundred moves not turned), or 'out'.
   */
  B.meditate = async (v, cycles = 3) => {
    const name = virtueNames()[v];
    const mantra = g.data.exe.shrine.mantras[v].toLowerCase();
    const before = { k: g.s.karma[v], spirit: g.s.karma[6], last: g.s.lastMeditation };
    const t0 = g.s.moves;
    const end = await B.drive((m) => {
      if (m.title === 'Virtue') return m.labels.indexOf(name) >= 0 ? name : null;
      if (/^For how many/i.test(m.title) || /cycles/i.test(m.title)) return String(cycles);
      if (/^Mantra/i.test(m.title)) {
        const i = m.labels.findIndex((l) => l.toLowerCase() === mantra);
        return i >= 0 ? i : null;
      }
      return null;
    });
    const s = g.s;
    const what =
      before.k !== 0 && s.karma[v] === 0
        ? 'elevated'
        : s.karma[6] > before.spirit || (v === 6 && s.karma[6] !== before.spirit)
          ? 'meditated'
          : before.last === hundredNow() && s.lastMeditation === before.last
            ? 'weary'
            : 'out';
    B.observe();
    B.note('meditation', { virtue: name, cycles, what, spirituality: s.karma[6], end, spent: s.moves - t0 });
    (B.log.shrines ??= []).push([s.moves, name, what]);
    return what;
  };
  /** The square of a shrine (locations 25-32, AVATAR.EXE's), or null for Spirituality's (the full moons' gate). */
  const shrineSquare = (v) => (v === 6 ? null : B.square(25 + v));
  /**
   * Through the moongate whose moons are both full (phase 4: Trammel's gate 4, onto the Shrine of Spirituality, move.ts):
   * walked beside it, waited for the moons, stepped in. Whether the shrine was reached (a menu of its own is up).
   */
  B.fullMoons = async () => {
    await mods;
    await B.toPrompt();
    if (g.town) await B.leave();
    const gt = B.gates()[4];
    if (B.region(g.s.x, g.s.y) !== gt.region) {
      // To the gate's land first (a ride or a voyage), a square beside it.
      const side = DIRS.map(([, dx, dy]) => [gt.x + dx, gt.y + dy]).find(([x, y]) => B.walkable(B.worldTile(g.world, x, y)));
      if (!side || !(await B.travel(...side))) return false;
    }
    const full = (m) => m.trammelPhase === 4 && m.feluccaPhase === 4 && m.gateTile === GATE_OPEN;
    for (let tries = 0; tries < 6 && alive(); tries++) {
      const soon = B.moonsAhead(8192).findIndex((m) => m.tp === 4 && m.fp === 4 && m.gt === GATE_OPEN);
      if (soon > 150) await B.waitIndoors(gt.x, gt.y, soon);
      if (!(await B.walk(gt.x, gt.y, { near: true, budget: 4000 }))) continue;
      const ahead = B.moonsAhead(8192).findIndex((m) => m.tp === 4 && m.fp === 4 && m.gt === GATE_OPEN);
      B.note('full moons', { wait: ahead });
      if (ahead < 0) return false;
      const m = U.play.moons;
      await B.waitUntil(() => Math.abs(g.s.x - gt.x) + Math.abs(g.s.y - gt.y) !== 1 || full(m), ahead + 64);
      if (Math.abs(g.s.x - gt.x) + Math.abs(g.s.y - gt.y) !== 1 || !full(m)) continue;
      const d = DIRS.find(([, dx, dy]) => g.s.x + dx === gt.x && g.s.y + dy === gt.y)[0];
      await B.ready();
      B.key(d);
      await sleep(200);
      await B.ready();
      return true;
    }
    return false;
  };
  /** The Isle of Deeds' daemon rows (move.ts C_2C8A: a step south within them calls them, but while the horn sounds). */
  const DAEMONS = { x0: 0xe5, x1: 0xe9, y0: 0xd4, y1: 0xd8 };
  /**
   * To the Shrine of Humility: to the isle's last square north of the daemons' rows, the horn sounded (ten turns), and
   * down to the shrine. Whether at its square.
   */
  B.humility = async () => {
    await mods;
    const [sx, sy] = shrineSquare(7);
    const region = B.region(sx, sy);
    // The isle's square nearest the shrine's column, north of the daemons' rows.
    let best = null;
    for (let y = DAEMONS.y0 - 6; y < DAEMONS.y0; y++)
      for (let x = DAEMONS.x0 - 2; x <= DAEMONS.x1 + 2; x++)
        if (B.region(x, y) === region) {
          const d = Math.abs(x - sx) + (DAEMONS.y0 - y) * 2;
          if (!best || d < best[2]) best = [x, y, d];
        }
    if (!best) return false;
    if (!(await B.travel(best[0], best[1]))) return false;
    if (!(g.s.items & (1 << 8))) return false;
    await B.use(/horn/i);
    B.note('horn sounded');
    return B.walk(sx, sy, { budget: 30 });
  };
  /**
   * A shrine played: travelled to (Spirituality's through the full moons' gate, Humility's past the daemons with the
   * horn), entered, and meditated `cycles` (bot.meditate). What came of it.
   */
  B.shrine = async (v, { cycles = 3 } = {}) => {
    await mods;
    await B.toPrompt();
    if (g.town) await B.leave();
    if (!(g.s.runes & (1 << v))) return 'no rune';
    await B.mend();
    if (v === 6) {
      if (!(await B.fullMoons())) return 'no full moons';
      const what = await B.meditate(v, cycles);
      // Off the gate's square, that it does not carry the party when it opens again.
      await B.toPrompt();
      const off = DIRS.find(([, dx, dy]) => B.walkable(B.worldTile(g.world, g.s.x + dx, g.s.y + dy)));
      if (off) await B.step(off[0]);
      return what;
    }
    const [x, y] = shrineSquare(v);
    if (g.s.x !== x || g.s.y !== y) {
      const there = v === 7 ? await B.humility() : await B.travel(x, y);
      if (!there) return 'not reached';
    }
    await B.toPrompt();
    if (B.ship()) await B.cmd(/^(X-it|Disembark)$/);
    if (B.onHorse()) await B.cmd(/^Dismount$/);
    await B.toPrompt();
    // The shrine's hundred moves spent already (another shrine this hundred): the next one waited for.
    if (g.s.lastMeditation === hundredNow()) await B.toNextHundred();
    if (!(await B.cmd(/^Enter$/))) return 'no shrine';
    return B.meditate(v, cycles);
  };
  /**
   * Every virtue at 99 made an Eighth at its shrine, the nearest first (another land weighed as a ride or a voyage):
   * the horn fetched first where Humility's is wanted. A save kept after each. What came of each.
   */
  B.shrineTour = async ({ keep = 'shrine' } = {}) => {
    const out = [];
    const tries = {};
    const ready = () => [...Array(VIRTUE_COUNT).keys()].filter((v) => g.s.karma[v] === 99 && g.s.runes & (1 << v) && (tries[v] ?? 0) < 2);
    for (let left = ready(); left.length && alive(); left = ready()) {
      if (left.includes(7) && !(g.s.items & (1 << 8))) {
        out.push(['horn', await B.fetchHorn()]);
        if (!(g.s.items & (1 << 8))) tries[7] = 2;
        continue;
      }
      // The nearest by its square (Spirituality's by its gate, gate 4).
      const at = (v) => (v === 6 ? [B.gates()[4].x, B.gates()[4].y] : shrineSquare(v));
      left.sort((a, b) => worldFar(...at(a)) - worldFar(...at(b)));
      const v = left[0];
      tries[v] = (tries[v] ?? 0) + 1;
      out.push([virtueNames()[v], await B.shrine(v)]);
      await B.toPrompt();
      if (g.town) await B.leave();
      await B.save();
      await B.keep(`${keep}-${v}`);
      await B.keepLog();
    }
    return out;
  };
  /** The silver horn found: to its islet by ship (Search's table), Search. Whether held. */
  B.fetchHorn = async () => {
    const at = g.data.exe.items.search.finds.find((f) => f.what === 'horn' && f.place === 0);
    const has = () => (g.s.items & (1 << 8)) !== 0;
    if (has()) return true;
    await B.mend();
    if (!(await B.travel(at.x, at.y))) return false;
    await B.search();
    B.note(has() ? 'horn' : 'no horn');
    return has();
  };

  /**
   * The party mended where it is badly hurt (a member under `below` of their hit points), poisoned or dead: Lord
   * British's Health (free) for the hurt, a healer (healed, cured, raised as the purse allows) for the poisoned and the
   * dead - the nearest that the party can reach by foot or gate. What was done.
   */
  B.mend = async ({ below = 0.5 } = {}) => {
    await mods;
    const s = g.s;
    const mem = () => s.members.slice(0, s.size);
    const needs = () => mem().some((m) => m.status === 'D' || m.status === 'P');
    const low = () => mem().some((m) => m.status !== 'D' && m.hp < m.maxHp * below);
    if (!needs() && !low()) return 'well';
    const from = g.town ? B.square(s.location) : [s.x, s.y];
    const here = B.region(...from);
    const reach = (loc) => {
      const r = B.region(...B.square(loc));
      return r === here || r < 0 || B.gateRoute(here, r) !== null;
    };
    const healers = g.data.exe.shops.healer.byPlace.map((h, i) => (h ? i + 1 : 0)).filter((loc) => loc && reach(loc));
    const options = needs() ? healers : [...new Set([1, ...healers])];
    options.sort((a, b) => worldFar(...B.square(a)) - worldFar(...B.square(b)) + (a === 1 ? -30 : 0) - (b === 1 ? -30 : 0));
    const loc = options[0];
    if (!loc || !(await B.into(loc))) return 'not reached';
    const done = [];
    // At the castle the healer only cures and raises: Lord British heals the hurt for nothing.
    if (needs() || loc !== 1) done.push(`healer ${JSON.stringify(await B.shop('healer', { heal: loc !== 1 }))}`);
    if (loc === 1 && low()) {
      done.push(`lord british ${await B.lordBritish()}`);
      await B.toFloor(1);
    }
    B.note('mended', { loc, done, hp: mem().map((m) => `${m.hp}${m.status}`) });
    return done;
  };

  /** The companion of place `loc` (5-12): virtue loc - 5, the town's record 1, slot 31 of its ULT. */
  const COMPANION_SLOT = 31;
  /** Whether the level gate lets one more join now (TLK_join: 100 * size + 100 no more than the Avatar's hit points). */
  B.roomForOne = () => 100 * g.s.size + 100 <= g.s.members[0].maxHp;
  /** The companions not yet in the party, with whether each may join now: [{ loc, virtue, karma, now }]. */
  B.companions = () => {
    const s = g.s;
    const own = s.members[0].cls;
    const inParty = new Set(s.members.slice(0, s.size).map((m) => m.cls));
    const out = [];
    for (let v = 0; v < VIRTUE_COUNT; v++) {
      if (v === own || inParty.has(v)) continue;
      const k = s.karma[v];
      out.push({ loc: 5 + v, virtue: v, karma: k, now: (k >= 40 || k === 0) && B.roomForOne() });
    }
    return out;
  };
  /** The talk's answers for a companion: Join, then Take leave. */
  const joinPolicy = () => (m, st) => {
    if (m.title === 'Your Interest') {
      if (!st.asked) return ((st.asked = true), 'Join');
      st.done = true;
      return 'Take leave';
    }
    if (m.title === 'You say') return 'No';
    return null;
  };
  /** The companion of place `loc` asked to join: travelled to, entered, slot 31 talked to, Join. Whether they joined. */
  B.join = async (loc) => {
    await wordsReady;
    const size = g.s.size;
    if (!(await B.into(loc))) return false;
    const n = g.monsters;
    if (!n.baseTile[COMPANION_SLOT] || n.talk[COMPANION_SLOT] !== 1) return false;
    const what = await B.talkTo(COMPANION_SLOT, { policy: () => joinPolicy() });
    const joined = g.s.size > size;
    B.note(joined ? 'joined' : 'not joined', { loc, answer: what, size: g.s.size, level: g.s.members[0].maxHp / 100 });
    (B.log.joined ??= []).push([g.s.moves, loc, joined]);
    return joined;
  };
  /** Each companion the gate lets in now, the nearest first: the places joined from. */
  B.joinAll = async ({ keep = 'join' } = {}) => {
    const out = [];
    for (;;) {
      if (!alive()) break;
      const now = B.companions().filter((c) => c.now && !out.includes(c.loc));
      if (!now.length) break;
      now.sort((a, b) => worldFar(...B.square(a.loc)) - worldFar(...B.square(b.loc)));
      const c = now[0];
      out.push(c.loc);
      await B.mend();
      await B.join(c.loc);
      if (g.town) await B.leave();
      await B.save();
      await B.keep(`${keep}-${c.loc}`);
    }
    await B.keepLog();
    return out;
  };

  // The karma's recipes (DEEDS, by the rules' throttles).
  /** The talk's answers for a beggar's alms: Give, a gold piece, then Take leave (no topic asked). */
  const almsPolicy = () => (m, st) => {
    if (m.title === 'Your Interest') {
      if (!st.gave && g.s.gold >= 2) return ((st.gave = true), 'Give');
      st.done = true;
      return 'Take leave';
    }
    if (m.title === 'How much?') return { dial: 1 };
    if (m.title === 'You say') return 'No';
    return null;
  };
  /** Every beggar on this floor given a gold piece (compassion: each once in a hundred moves under Story and Modern). */
  B.almsAll = async () => {
    const out = [];
    for (const [slot] of B.people().filter(([sl]) => beggar(sl))) {
      const k = g.s.karma[1];
      await B.talkTo(slot, { policy: () => almsPolicy() });
      out.push(g.s.karma[1] - k);
    }
    B.note('alms', { paid: out });
    return out;
  };
  /**
   * A reagent shop's counter talked to one visit at a time - one of the cheapest reagent each, paid in full - till
   * `until()` holds, `max` visits, or the purse is too thin. The visits made.
   */
  B.reagentVisits = async ({ until = () => false, max = 40 } = {}) => {
    let n = 0;
    for (; n < max && alive() && !until() && g.s.gold >= 10; n++) {
      const r = await B.shop('reagents', { cheapest: true });
      if (typeof r !== 'object') break;
      // Off the counter's square and back: one visit ended before the next.
      await B.pass(1);
    }
    B.note('reagent visits', { n, honesty: g.s.karma[0], justice: g.s.karma[3], honor: g.s.karma[5] });
    return n;
  };
  /** The healer's blood alone (no service asked): given (sacrifice) where asked. What came of it. */
  B.bloodAt = async () => {
    if (g.s.members[0].hp < 400) return 'too weak';
    const k = g.s.karma[4];
    const r = await B.shop('healer', { heal: false });
    return typeof r === 'object' ? (g.s.karma[4] > k ? 'given' : 'not asked') : r;
  };
  /** Whether a virtue still wants raising (below 99 and no Eighth). */
  const wants = (v) => g.s.karma[v] !== 0 && g.s.karma[v] < 99;
  /**
   * One round of the hub (Ruling 3), at most once a hundred moves each: at Lord British's castle the healer's blood
   * (the Avatar whole first), Hawkwind's farewell, Lord British; Britain's beggars; Compassion's shrine for spirituality.
   * Then turns passed in the castle till the next hundred. What was done.
   */
  B.round = async ({ shrine = true } = {}) => {
    const done = [];
    const h = hundredNow();
    await B.mend();
    if (!(await B.into(1))) return ['castle not reached'];
    // Lord British first: the Avatar made whole for the blood (his Health, free).
    if (g.s.members[0].hp < 400 || hurt()) {
      await B.lordBritish();
      done.push('lord british');
    }
    // The healer and Hawkwind are on the first floor (a raising wakes the party on the second).
    await B.toFloor(1);
    if (wants(4) && g.virtue.blood !== h) done.push(`blood ${await B.bloodAt()}`);
    if (wants(6) && g.virtue.hawkwind !== h && g.options.rules !== 'classic')
      done.push(`hawkwind ${typeof (await B.shop('hawkwind')) === 'object'}`);
    if (wants(6) && g.options.rules === 'classic' && g.s.lastMeditation !== h)
      done.push(`hawkwind ${typeof (await B.shop('hawkwind')) === 'object'}`);
    if (wants(1)) {
      await B.into(6);
      done.push(`alms ${(await B.almsAll()).join(',')}`);
    }
    if (shrine && wants(6) && g.s.lastMeditation !== hundredNow() && g.s.karma[1] !== 99) {
      done.push(`shrine ${await B.shrine(1)}`);
    }
    B.note('round', { done });
    return done;
  };
  /** Turns passed (in a place, or where the party stands) till the hundred moves turn. */
  B.toNextHundred = async () => {
    const h = hundredNow();
    return B.waitUntil(() => hundredNow() !== h, 140);
  };
  /**
   * Rounds of the hub till each virtue of `want` (indices) is 99 or an Eighth: honesty and justice first by the
   * reagents (Paws, the nearest shop on the mainland: Ruling 2), then the rounds. `rounds` at most. The karma after.
   */
  B.raise = async ({ want = [0, 1, 3, 4, 5, 6], rounds = 30, keep = 'raise' } = {}) => {
    if ([0, 3, 5].some((v) => want.includes(v) && wants(v))) {
      // The nearest reagent shop (Moonglow, Skara Brae, Paws; Buccaneer's Den only by ship).
      const shops = [5, 11, 13].sort((a, b) => worldFar(...B.square(a)) - worldFar(...B.square(b)));
      if (await B.into(shops[0])) await B.reagentVisits({ until: () => ![0, 3, 5].some((v) => want.includes(v) && wants(v)) });
      if (g.town) await B.leave();
      await B.save();
      await B.keep(`${keep}-reagents`);
    }
    for (let r = 0; r < rounds && alive() && want.some(wants); r++) {
      await B.round();
      if (g.town && g.s.location !== 1) await B.into(1);
      if (want.some(wants)) await B.toNextHundred();
      if (r % 3 === 2) {
        if (g.town) await B.leave();
        await B.save();
        await B.keep(`${keep}-${r}`);
        await B.keepLog();
      }
    }
    return [...g.s.karma];
  };
  /**
   * Each virtue's climb from the run's karma log: its first change, the move it reached 99, the move it became an
   * Eighth, and the moves between the first two - the virtue audit's open line.
   */
  B.virtueMoves = (since = 0) => {
    const out = {};
    virtueNames().forEach((name, v) => {
      const rows = (B.log.karmaLog ?? []).filter(([mv, vv]) => vv === v && mv >= since);
      const first = rows[0]?.[0] ?? null;
      const at99 = rows.find(([, , , to]) => to === 99)?.[0] ?? null;
      const eighth = rows.find(([, , , to]) => to === 0)?.[0] ?? null;
      out[name] = { from: rows[0]?.[2] ?? g.s.karma[v], first, at99, eighth, moves: first !== null && at99 !== null ? at99 - first : null };
    });
    return out;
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
