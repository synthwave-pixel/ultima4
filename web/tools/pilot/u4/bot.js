/* global window, document, KeyboardEvent, localStorage, fetch, performance, setTimeout, setInterval, clearInterval, console */
// Ultima IV's controller-only player for the browser (plan 12a): every action a keydown and keyup of the keys a
// keyboard read as a controller has (Controller input, which it needs: there the keyboard is a controller everywhere) -
// the arrows for the d-pad, Z for A, X for B, Escape for Start. Reads the game through window.u4 to plan, and Ultima
// IV's own modules for their rules (what may be walked on); never writes either.
(() => {
  const U = window.u4;
  if (!U) throw new Error('No window.u4: open the game (index.html) on the dev server first.');
  // Karma as the rules read it (window.u4.karma, karma/engine.ts meterOf and isEighth): Classic's bytes under Classic,
  // where 0 is an Eighth; Story's and Modern's own track else, -99 to 99, an Eighth reading its number.
  const meter = (v) => U.karma.meter(v);
  const eighth = (v) => U.karma.eighth(v);
  const meters = () => [0, 1, 2, 3, 4, 5, 6, 7].map(meter);
  const g = U.g;
  // The game's state and creatures read live: a quick fight puts them in new objects (quickFights.ts), so one held
  // across a fight went stale (grid run 3, 2026-12-16: the balloon's flight read itself landed while aloft, and asked
  // to climb for ever).
  const live = (get) =>
    new Proxy(
      {},
      {
        get: (_, k) => get()[k],
        set: (_, k, v) => ((get()[k] = v), true),
        has: (_, k) => k in get(),
        ownKeys: () => Reflect.ownKeys(get()),
        getOwnPropertyDescriptor: (_, k) => {
          const d = Reflect.getOwnPropertyDescriptor(get(), k);
          if (d) d.configurable = true;
          return d;
        },
      },
    );
  const liveS = live(() => g.s);
  const liveMonsters = live(() => g.monsters);
  if (g.options.input !== 'controller')
    throw new Error('The bot needs Controller input (Settings, Gameplay): Classic reads Z and X as 1985.');
  const SC = U.screen;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const LOG_KEY = 'pilot.u4.log';
  /** serve.mjs's address: `window.botServer` where it runs on another port (PORT=5296), else 5199. */
  const SERVER = window.botServer ?? 'http://localhost:5199';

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
  /** blows.ts notEvil: a foe the innocent's (auto combat spares them in a fight the party began). */
  let notEvilFoe = () => true;
  const mods = Promise.all([
    import('/src/u4/game/move.ts'),
    import('/src/u4/data/maps.ts'),
    import('/src/u4/data/avatarExe.ts'),
    import('/src/u4/game/blows.ts'),
  ]).then(([move, maps, exe, blows]) => {
    notEvilFoe = blows.notEvil;
    B.walkable = move.walkable;
    B.manaCap = move.manaCap;
    B.worldTile = maps.worldTile;
    B.creatureName = (tile) => exe.creatureName(g.data.exe, tile);
  });

  // --- Watching: after every key, what changed - moves, karma, words heard, fights, deaths, places.
  let seen = {
    battle: null,
    words: new Set(g.words.all()),
    place: -1,
    raised: false,
    at: null,
    karma: meters(),
    eighths: [0, 1, 2, 3, 4, 5, 6, 7].map(eighth),
  };
  const virtueNames = () => g.data.exe.names.slice(151, 159);
  /** Where the party stands, as the death watch compares it: place, floor, square. */
  const standing = () => `${g.s.location}.${g.town?.floor ?? 0}.${g.s.x}.${g.s.y}`;
  /**
   * Lord British's raising (death.ts C_0EB1): the party at his side on his second floor (0x13, 0x08), come there in one
   * leap from anywhere else - not walked (Story and Modern keep the arms now, so the purse and the arms tell nothing).
   */
  const RAISED_AT = '1.2.19.8';
  /**
   * A fight's foe by name: a dungeon room's the names of the foes it began with, and its number (its Battle.foe is 0,
   * which named every Abyss room "Phantom"); any other fight's the creature met.
   */
  const fightFoe = (b) => {
    const named = (t) => B.creatureName?.(t) ?? t;
    if (b.room) return `room ${b.room.number}: ${[...new Set(b.room.began.map(named))].join(', ') || 'none'}`;
    return named(b.foe);
  };
  /** A fight met (g.battle new): counted. Watched on a timer too - auto combat may begin and end one between presses. */
  const watchFights = () => {
    if (g.battle && g.battle !== seen.battle) {
      B.log.fights++;
      B.note('fight', { foe: fightFoe(g.battle) });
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
        foe: g.battle ? fightFoe(g.battle) : null,
        moves: g.s.moves,
      };
  };
  const watcher = setInterval(() => (alive() ? watchFights() : clearInterval(watcher)), 25);
  // --- The karma change log (the owner's, 2026-12-18): every change to the karma record, by its cause - a source had
  // (its label), a repeatable counted, a wrong landed, grown, eased or cleared, a forfeit, the skull's mark, an Eighth had
  // or lost, Classic's bytes moved, the rules switched - with the move, the place and all eight meters after. Its own
  // list, uncapped (the events keep the newest 500); a restore or a new game starts it again from a baseline, never
  // logging the load as changes. B.karmaReport reads it back.
  let sourceLabel = (id) => id;
  import('/src/u4/game/karma/sources.ts').then((m) => {
    const src = m.buildSources(g.data);
    sourceLabel = (id) => src.byId.get(id)?.label ?? id;
  });
  const karmaSnap = () => ({
    done: new Set(g.karma.done),
    forfeit: new Set(g.karma.forfeit),
    counts: { ...g.karma.counts },
    debt: g.karma.debt.map((d) => ({ ...d })),
    mark: g.karma.mark,
    elevated: [...g.karma.elevated],
    bytes: [...g.s.karma],
    rules: g.options.rules,
  });
  let karmaSeen = karmaSnap();
  // Held while a save is put back or a new game made (B.restore, B.newGame): the record replaced is no change. Not by
  // the record's identity - a quick fight plays on a copy and puts it back (quickFights.ts), and its changes count.
  let karmaHeld = false;
  const karmaRow = (what) => ({ moves: g.s.moves, place: g.placeName?.() ?? '', rules: g.options.rules, ...what, meters: meters() });
  /** The log begun again from what the record holds now (a restore, a new game): nothing in it logged as a change. */
  B.karmaBaseline = (why) => {
    karmaHeld = false;
    karmaSeen = karmaSnap();
    (B.log.karmaChanges ??= []).push(karmaRow({ baseline: why }));
  };
  const watchKarma = () => {
    if (karmaHeld) return;
    const now = karmaSnap();
    const was = karmaSeen;
    const causes = [];
    for (const id of now.done)
      if (!was.done.has(id)) causes.push(id.startsWith('x:') ? ['wrong once', id] : ['source', id, sourceLabel(id)]);
    for (const id of was.done) if (!now.done.has(id)) causes.push(['source undone', id]);
    for (const id of now.forfeit) if (!was.forfeit.has(id)) causes.push(['forfeit', id, sourceLabel(id)]);
    for (const k of new Set([...Object.keys(now.counts), ...Object.keys(was.counts)])) {
      const d = (now.counts[k] ?? 0) - (was.counts[k] ?? 0);
      if (d) causes.push(['count', k, d]);
    }
    now.debt.forEach((debt, v) => {
      const old = was.debt[v] ?? {};
      for (const k of new Set([...Object.keys(debt), ...Object.keys(old)])) {
        const [a, b] = [old[k] ?? 0, debt[k] ?? 0];
        if (Math.abs(a - b) < 1e-6) continue;
        const kind = !a ? 'wrong' : !b ? 'cleared' : b > a ? 'wrong grown' : 'eased';
        causes.push([kind, virtueNames()[v], k, Math.round((b - a) * 100) / 100]);
      }
    });
    if (now.mark !== was.mark) causes.push(['mark', now.mark - was.mark, now.mark]);
    now.elevated.forEach((e, v) => e !== was.elevated[v] && causes.push([e ? 'eighth' : 'eighth lost', virtueNames()[v]]));
    if (now.bytes.some((b, v) => b !== was.bytes[v])) causes.push(['bytes', now.bytes.map((b, v) => b - was.bytes[v])]);
    if (now.rules !== was.rules) causes.push(['rules', was.rules, now.rules]);
    karmaSeen = now;
    if (causes.length) (B.log.karmaChanges ??= []).push(karmaRow({ causes }));
  };
  /**
   * The change log read back: each change with what it moved in each virtue (the meters against the row before), and
   * each virtue's gains and losses summed by the kind of cause - words, actions, deeds (by the source's id), repeatables,
   * wrongs and their mending, the mark, Classic's bytes. `v` keeps the rows that moved that virtue.
   */
  B.karmaReport = (v = null) => {
    const rows = B.log.karmaChanges ?? [];
    const KIND = { w: 'words', a: 'actions', d: 'deeds' };
    const kindOf = (c) => (c[0] === 'source' ? (KIND[c[1][0]] ?? 'source') : c[0] === 'count' ? 'repeats' : c[0]);
    const by = virtueNames().map(() => ({}));
    const moved = [];
    rows.forEach((r, i) => {
      const prev = rows[i - 1];
      if (!r.causes || !prev) return;
      const delta = r.meters.map((m, x) => m - prev.meters[x]);
      // Classic's bytes move under Story and Modern too (a meditation's), but name a cause only where they are the meter.
      const named = r.causes.filter((c) => c[0] !== 'bytes' || r.rules === 'classic');
      const kinds = [...new Set(named.map(kindOf))].sort().join('+') || 'none';
      delta.forEach((d, x) => d && (by[x][kinds] = (by[x][kinds] ?? 0) + d));
      if (v === null ? delta.some((d) => d) : delta[v])
        moved.push({ moves: r.moves, place: r.place, causes: r.causes, delta: v === null ? delta : delta[v] });
    });
    return { moved, byCause: Object.fromEntries(virtueNames().map((n, x) => [n, by[x]])) };
  };
  B.observe = () => {
    const s = liveS;
    B.log.moves = s.moves;
    virtueNames().forEach((v, i) => (B.log.karma[v] = meter(i)));
    watchKarma();
    // Every change of a virtue (plan 12c): [moves, virtue, from, to], for the moves each took to 99.
    meters().forEach((k, v) => {
      if (k !== seen.karma[v]) (B.log.karmaLog ??= []).push([s.moves, v, seen.karma[v], k]);
      seen.karma[v] = k;
      // Each Eighth had, on its own log: Story's and Modern's meter reads its number, and their 0 is a start, no Eighth.
      if (eighth(v) && !seen.eighths[v]) (B.log.eighthLog ??= []).push([s.moves, v]);
      seen.eighths[v] = eighth(v);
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
    spun(name);
  };
  /**
   * Keys pressed with nothing happening (the owner's, 2026-11-28, after 12e's full run pressed A and B for twenty
   * minutes on a menu whose line it could not find): every SPIN_KEYS presses, the game's states between them - the
   * party, the fight, the place, the menu up and its bar - counted; so few that the presses only go round them, and
   * the bot is noted 'spinning' (bot.spinning, in bot.status, for the watcher outside the page). A conversation, a
   * shop, a walk each change something press by press; a loop of A and B shows two states.
   */
  const SPIN_KEYS = 300;
  const SPIN_STATES = 4;
  let spin = { keys: 0, states: new Set(), pressed: new Set() };
  B.spinning = null;
  const stateOf = () => {
    const s = liveS;
    const b = g.battle;
    const m = g.menuShown;
    return JSON.stringify([
      s.moves,
      s.location,
      s.z,
      s.x,
      s.y,
      s.members.slice(0, s.size).map((p) => [p.hp, p.mp, p.status]),
      s.gold,
      s.food,
      b && [b.turn, b.party, b.foes.map((f) => f && [f.x, f.y, f.hp])],
      m && [m.title, m.labels, m.at],
    ]);
  };
  function spun(name) {
    spin.states.add(stateOf());
    spin.pressed.add(name);
    if (++spin.keys < SPIN_KEYS) return;
    if (spin.states.size <= SPIN_STATES) {
      const m = g.menuShown;
      B.spinning = {
        moves: g.s.moves,
        task: B.task ?? null,
        states: spin.states.size,
        keys: [...spin.pressed],
        menu: m?.title ?? null,
        labels: m?.labels ?? null,
      };
      B.note('spinning', B.spinning);
    }
    spin = { keys: 0, states: new Set(), pressed: new Set() };
  }
  /** Whether the game waits for a key now (a prompt, a menu, a page). The title and the Enhanced cards poll instead. */
  B.waiting = () => SC.waiter !== null;
  /** Until the game waits for a key, `ms` at most: whether it does. */
  B.ready = async (ms = 8000) => {
    const t0 = performance.now();
    while (performance.now() - t0 < ms) {
      if (B.waiting()) {
        if (B.pace === 'human') await humanBeat();
        return true;
      }
      await sleep(15);
    }
    return false;
  };
  /**
   * The bot's pace (the owner's, 2026-12-16): 'fast', every key as soon as the game waits for it (the runs); 'human', a
   * player's - a beat before each key, longer on a menu, and time to read what the screen has newly put up (the
   * recordings of the story's moments). `window.botPace` before the bot is evaluated, or `bot.pace = 'human'` after.
   */
  B.pace = window.botPace ?? 'fast';
  /** The pause of the human pace: its milliseconds, by what the screen shows newly since the last key. */
  const HUMAN = { beat: 280, menu: 450, perChar: 45, most: 7000 };
  let humanSeen = [];
  const humanBeat = async () => {
    const rows = B.screenText();
    const fresh = rows.reduce((n, r, i) => (r === humanSeen[i] ? n : n + r.replace(/\s/g, '').length), 0);
    humanSeen = rows;
    await sleep(HUMAN.beat + (g.menuShown ? HUMAN.menu : 0) + Math.min(HUMAN.most, fresh * HUMAN.perChar));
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
      // Two answers side by side, neither lit at first (menu.ts chooseAcross): left or right to it.
      if (m.across) B.key(i === 0 ? 'left' : 'right');
      // Across first where it is in the other column of a two-column list; else up or down.
      else B.key(m.columns === 2 && (m.at ^ i) & 1 ? (m.at < i ? 'right' : 'left') : m.at < i ? 'down' : 'up');
      await sleep(20);
    }
    return false;
  };
  /**
   * Story's "Lose an Eighth?" (virtue.ts keepsEighth: before an act that would cost an Eighth) answered No, and noted:
   * the pilot never means to lose one. B is No too, so the menus closed with B came to the same; this says it was asked.
   * Whether it was up.
   */
  B.eighthAsked = async () => {
    const m = B.menu();
    if (m?.title !== 'Lose an Eighth?') return false;
    B.note('lose an eighth asked', { at: [g.s.location, g.s.x, g.s.y], battle: !!g.battle, task: B.task ?? null });
    if (!(await B.pick('No'))) B.key('B');
    return true;
  };
  /** Every menu up closed with B - but All is lost (death.ts allIsLost), which B does not answer: Lord British's aid. */
  B.closeMenus = async () => {
    for (let i = 0; i < 8 && B.menu(); i++) {
      if (B.menu()?.title === 'All is lost' && (await B.pick("Lord British's aid"))) continue;
      B.key('B');
      await sleep(60);
      await B.ready(2000);
    }
  };
  /**
   * A member's turn in a fight passed: the menu's Pass where it offers one; else - a fight's menu has none since
   * 2026-12-01, B passing the turn (combat.ts) - the menus closed and B pressed once the bounce that swallows a B
   * come just after one backed out (playList.ts bounced, 250 ms) is past.
   */
  B.passTurn = async () => {
    if (B.menu() && (await B.pick(/^Pass$/))) return;
    await B.closeMenus();
    await sleep(300);
    await B.ready(2000);
    if (!B.menu()) B.key('B');
    await sleep(60);
  };
  /**
   * A plain Attack from a fight's open menu, never the innocent's "Attack!" (combat.ts offers): Ranged Ultima IV's
   * "Attack (north)" a way at a time, else Ranged Ultima V's one Attack, whose crosshair opens on the snap target and
   * A strikes it (ranged.ts; a new game's default in Story and Modern since 2026-12-02). Whether one was struck.
   */
  B.pickAttack = async () => {
    if (await B.pick(/^Attack \(/)) return true;
    // With no foe in reach the menu keeps a greyed Attack (combat.ts offers): never taken.
    const m = B.menu();
    const at = m ? m.labels.findIndex((l, j) => l === 'Attack' && m.enabled?.[j] !== false) : -1;
    if (at < 0 || !(await B.pick(at))) return false;
    await sleep(60);
    B.key('A');
    await sleep(60);
    return true;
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
  /**
   * Auto combat set to `mode` ('off', 'allies', 'all') as a player sets it: Pause, Gameplay, its line pressed till it
   * says so (settingsLists.ts, since 2026-12-15 under Gameplay - the Pause menu's own line, gone, left every dungeon of
   * grid runs 1 and 4 stood still: Start and Resume over and over).
   */
  B.autoCombat = async (mode = 'all') => {
    if (g.options.autoCombat === mode) return true;
    await B.closeMenus();
    await B.ready();
    B.key('Start');
    await sleep(80);
    await B.ready();
    if (await B.pick(/^Gameplay$/)) for (let i = 0; i < 4 && g.options.autoCombat !== mode; i++) await B.pick(/^Auto combat/);
    await B.closeMenus();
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
   * The run whose story moments are kept (the owner's, 2026-12-16), or null: each kept by bot.moment as the game's own
   * export (Manage Saves, Import, From a file), to showcase4/full/<run>/<name>.json by serve.mjs - a save just before a
   * shrine's meditation, a quest's find, an audience, an altar of the Abyss, the Codex, for recording it again at the
   * human pace (bot.pace). `window.botMoments` before the bot is evaluated, or set by bot.gridRun.
   */
  B.momentRun = window.botMoments ?? null;
  /** The game as it stands kept as story moment `name` of bot.momentRun's run (nothing without one). Whether kept. */
  B.moment = async (name) => {
    if (!B.momentRun || !g.inPlay) return false;
    const text = (await import('/src/game/transfer.ts')).exportText(g);
    if (!text) return false;
    try {
      const run = encodeURIComponent(B.momentRun);
      await fetch(`${SERVER}/moment?run=${run}&name=${encodeURIComponent(name)}`, { method: 'POST', body: text });
    } catch {
      return false;
    }
    (B.log.moments ??= []).push([g.s.moves, name]);
    B.note('moment', { name });
    return true;
  };
  /** The partial Avatarhoods had (a virtue at 0, elevated): Lord British's audiences told apart by them. */
  const elevated = () => [0, 1, 2, 3, 4, 5, 6, 7].filter(eighth).length;
  /**
   * A cheat from the Cheats page, as a player reaches it: Pause, Cheats, its line, then each further menu's line
   * (`then`: Go to's place, Raise a virtue's virtue). The answer's box read off the screen and closed; Cheats and the
   * Pause menu left. The answer's rows.
   */
  /**
   * The players' tier of cheats (cheats.ts CHEATS: Full restore ... Add word) costs Modern's Honesty a point each
   * (applyCheat), and an Eighth with it: never taken in Modern (noted), the play's way instead (bot.playerCheats).
   */
  const PLAYER_CHEATS = /^\^?(Full restore|Return to castle|Summon a ship|Gold|Food|Gems|Reagents|Add word)/;
  /** Whether the development cheats are on: Modern then charges no cheat (cheats.ts applyCheat, the owner's, 2026-12-17). */
  let devOn = () => false;
  void import('/src/devMode.ts').then((m) => (devOn = m.devMode));
  const cheatBarred = (label) => {
    if (g.options.rules !== 'modern' || devOn() || !PLAYER_CHEATS.test(String(label).replace(/^\//, ''))) return false;
    B.note('cheat barred', { label: String(label) });
    return true;
  };
  /**
   * Whether the grind cheats of the players' tier (food, gold, Full restore) are taken: in Modern only while the
   * development cheats are on, which charge it nothing (the owner's, 2026-12-17), each counted (bot.log.cheats).
   */
  B.playerCheats = () => B.grindCheats && (g.options.rules !== 'modern' || devOn());
  /**
   * Cheat `label` counted in bot.log.cheats by its line (the owner's, 2026-12-17: the grind the cheats stand for is
   * estimated from how much each gave): times taken, and the gold and food (rations) they brought.
   */
  const tally = (label, before) => {
    const name = String(label)
      .replace(/^\/\^?|\$?\/[a-z]*$/g, '')
      .replace(/\\/g, '');
    const row = ((B.log.cheats ??= {})[name] ??= { n: 0, gold: 0, food: 0 });
    row.n++;
    row.gold += Math.max(0, g.s.gold - before.gold);
    row.food += Math.max(0, Math.floor((g.s.food - before.food) / 100));
  };
  /**
   * The party patched up between fights by the Full restore cheat, where a living member is poisoned or under a quarter
   * of their most (`under` 4; the owner's, 2026-12-07: the bot may heal and cure by cheat; how often is the run's
   * report, bot.log.patched, each noted 'patched'). Never in Modern (bot.playerCheats). Whether it was taken.
   */
  B.patched = async ({ under = 4 } = {}) => {
    if (!B.playerCheats() || g.battle || g.inDungeon) return false;
    const s = liveS;
    const hurt = s.members.slice(0, s.size).filter((m) => m.status !== 'D' && (m.status === 'P' || m.hp * under < m.maxHp));
    if (!hurt.length) return false;
    const before = s.members.slice(0, s.size).map((m) => `${m.hp}${m.status}`);
    if ((await B.cheat(/^Full restore$/)) === null) return false;
    B.log.patched = (B.log.patched ?? 0) + 1;
    B.note('patched', { n: B.log.patched, poisoned: hurt.filter((m) => m.status === 'P').length, before });
    return true;
  };
  /**
   * A cheat from where the game waits now - a fight's turn too - by Pause, Cheats, its line (bot.cheat waits for the
   * prompt first, which in a fight plays the fight: never from inside one). The answer's box closed, the menus left.
   */
  B.cheatHere = async (label) => {
    if (cheatBarred(label)) return false;
    await B.closeMenus();
    await B.ready();
    B.key('Start');
    await sleep(120);
    await B.ready();
    if (!(await B.pick(/^Cheats$/))) return B.closeMenus();
    const before = { gold: g.s.gold, food: g.s.food };
    const ok = await B.pick(label);
    await sleep(120);
    await B.ready();
    if (ok) tally(label, before);
    if (!B.menu()) B.key('A');
    await sleep(80);
    await B.closeMenus();
    B.note('cheat', { label: String(label), ok });
    return ok;
  };
  B.cheat = async (label, ...then) => {
    if (cheatBarred(label)) return null;
    // A page left waiting (a vision's, a message's) turned first: Start would be taken by it.
    if (g.inPlay) await B.toPrompt(3000);
    await B.closeMenus();
    await B.ready();
    B.key('Start');
    await sleep(80);
    if (!(await B.pick(/^Cheats$/))) return null;
    const before = { gold: g.s.gold, food: g.s.food };
    if (!(await B.pick(label))) {
      await B.closeMenus();
      return null;
    }
    for (const t of then) await B.pick(t);
    await B.ready();
    tally(label, before);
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
    seen.karma = meters();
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
    karmaHeld = true;
    try {
      return await B.journeyOnward();
    } finally {
      B.karmaBaseline(`restored ${name}`); // the hold lifted however it ended
    }
  };
  /**
   * A new game from the title to the first prompt in Britannia, by pad: the name suggested, Lady or Sir, the mirror's
   * Done (Remastered), Thine Adventure's `rules` line, the story read through, The Reading (`reading`: 'cards' to
   * consult the gypsy, else a virtue's name to choose), each card answered by `cards` ('left' or 'right', or a virtue's
   * name: its card taken wherever it lies on the table, the left card else - Classic has no Choose, so this is how a run
   * there plays the virtue it wants), the farewell, Journey Onward. In Retro the gypsy's dilemma is printed and A
   * answers it: the left card.
   */
  B.newGame = async ({ lady = false, rules = /^Modern/, reading = 'cards', cards = 'left', look = null } = {}) => {
    karmaHeld = true;
    await mods;
    const before = g.s;
    // A virtue's card wanted: the table's two cards read from the page that names them (the look's prose, else the
    // text rows), the virtues' names in the order the page names them.
    const target = cards !== 'left' && cards !== 'right' ? String(cards).toLowerCase() : null;
    const fx = g.p.fx;
    const prose = fx.prose;
    let table = null;
    // The pages put up (fx.prose sees every one, in either interface), and the one that named the table's two cards.
    let pages = 0;
    let tableAt = -1;
    const readTable = (text) => {
      const low = text.toLowerCase();
      const at = virtueNames()
        .map((v) => [v.toLowerCase(), low.indexOf(v.toLowerCase())])
        .filter(([, i]) => i >= 0)
        .sort((a, b) => a[1] - b[1]);
      if (at.length !== 2) return;
      table = [at[0][0], at[1][0]];
      tableAt = pages;
    };
    if (target && prose)
      fx.prose = function (texts, ...rest) {
        pages++;
        // The table read from the page that lays the cards, not the dilemma after it (some name both virtues too).
        if (!table) readTable((texts ?? []).join(' '));
        return prose.call(this, texts, ...rest);
      };
    const cardSide = () => {
      if (!target) return cards === 'right' ? 'right' : 'left';
      if (!prose) readTable(B.screenText().join(' '));
      const side = table && table[1] === target ? 'right' : 'left';
      B.note('card', { table, side });
      table = null;
      return side;
    };
    for (let tries = 0; tries < 3 && !B.waiting(); tries++) {
      await titleMenu();
      if (await hasSave()) {
        B.key('down');
        await sleep(200);
      }
      B.key('A');
      await B.ready(5000);
    }
    if (!B.waiting()) {
      karmaHeld = false;
      throw new Error('The title never asked the name.');
    }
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
        // Classic's look: `look`'s line (a label or a regular expression), else the one the bar starts on, as a player's A.
        else if (m.title === 'Look') await B.pick(look ?? m.at);
        else await B.pick(0);
        continue;
      }
      if (B.waiting()) {
        idle = 0;
        // Retro's dilemma (gypsyCards.ts typeAnswer), the page after the one naming the cards: the wanted card lit by
        // the d-pad and taken with A (a d-pad press on a page of the story only goes on a step).
        if (target && table && pages > tableAt && g.s === before) {
          const side = table[1] === target ? 'right' : 'left';
          B.note('card', { table, side, retro: true });
          table = null;
          // Keys in the page's first moments are let go (gypsyCards.ts CARD_SETTLE_MS, 400): pressed after them.
          await sleep(500);
          if (side === 'right') {
            B.key('right');
            await sleep(80);
          }
        }
        B.key('A');
        await sleep(120);
        continue;
      }
      // Nothing waits for a key: the Enhanced cards (seven), then the title's menu, which poll.
      await sleep(100);
      if (++idle < 12) continue;
      idle = 0;
      if (g.s === before && answered < 7) {
        B.key(cardSide());
        await sleep(80);
        B.key('A');
        answered++;
      } else if (g.s !== before) B.key('A'); // Journey Onward, lit now, the bar on it
    }
    if (target && prose) fx.prose = prose;
    seen = {
      battle: null,
      words: new Set(g.words.all()),
      place: -1,
      raised: false,
      at: null,
      karma: meters(),
      eighths: [0, 1, 2, 3, 4, 5, 6, 7].map(eighth),
    };
    B.note('new game', {
      name: g.s.members[0].name,
      rules: g.options.rules,
      virtue: virtueNames()[meters().indexOf(Math.max(...meters()))],
      square: [g.s.x, g.s.y],
    });
    B.karmaBaseline('new game');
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
  B.path = (tx, ty, { near = false, avoid = null, fields = false, ghosts = false, brave = false } = {}) => {
    const s = liveS;
    if (g.inDungeon || !B.walkable) return null;
    const town = g.town;
    const leaving = !!town && beyond(tx, ty);
    const size = town ? 32 : 256;
    const ship = B.ship();
    const tile = (x, y) => (town ? town.map[y * 32 + x] : B.worldTile(g.world, x, y));
    const n = liveMonsters;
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
    // A whirlpool or a twister (plan 12d: the ship kept): its square and the squares two about it walls, but the goal;
    // aboard, a sea creature's square and the squares beside it too (sailed round, not into a fight off the rail).
    if (!town)
      for (let i = 0; i < 8; i++) {
        if (ship && !brave && n.baseTile[i] >= 0x80 && n.baseTile[i] < 0x8c)
          for (const [, dx, dy] of [['', 0, 0], ...DIRS]) bodies.add(((n.y[i] + dy) & 0xff) * 256 + ((n.x[i] + dx) & 0xff));
        if (n.baseTile[i] === 0x8c || n.baseTile[i] === 0x8e)
          for (let dy = -2; dy <= 2; dy++)
            for (let dx = -2; dx <= 2; dx++)
              if (Math.abs(dx) + Math.abs(dy) <= 2) bodies.add(((n.y[i] + dy) & 0xff) * 256 + ((n.x[i] + dx) & 0xff));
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
      if (B.waiting() && B.menu()) {
        if (!(await B.eighthAsked())) await B.closeMenus();
      } else if (B.waiting() && !B.atPrompt() && g.talkingTo < 0 && !g.battle) {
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
      // (Its way in brackets, or bare where the keys' count fitted the line to the box: playList.ts fitLine.)
      else if (t === LOCKED && dx) await B.cmd(new RegExp(`^(Jimmy|Pick lock) \\(?${DIR_WORD[dir]}\\)?( \\(?x\\d+\\)?)?$`));
      await B.toPrompt();
    }
    B.key(dir);
    await sleep(40);
    await B.ready(4000);
    // A step off a town's edge asks first in Enhanced (play.ts, 2026-11-27): "Leave <place>?", Leave.
    if (/^Leave .*\?$/.test(B.menu()?.title ?? '')) await B.pick(/^Leave$/);
    await B.eighthAsked();
    B.observe();
  };
  /**
   * Aboard and boxed in (grid run 8, 2026-12-16: a ship in an inlet whose two ways out were parked ships, a pirate
   * stuck beside them, and the walk passed its turns for nothing): a parked ship or a sea creature beside the party
   * fired on, the ship turned across it first - wanderers.ts fire: broadsides only, and Story and Modern never shoot a
   * parked ship away (Classic alone tried on one). Whether anything beside was fired on.
   */
  B.clearBerth = async () => {
    const n = liveMonsters;
    for (const [d, dx, dy] of DIRS) {
      const [x, y] = [(g.s.x + dx) & 0xff, (g.s.y + dy) & 0xff];
      let t = -1;
      for (let i = 0; i < n.baseTile.length; i++) if (n.baseTile[i] && n.x[i] === x && n.y[i] === y) t = n.baseTile[i];
      const craft = t >= 0x10 && t <= 0x13 && g.options.rules === 'classic';
      if (!craft && !(t >= 0x80 && t < 0x8c)) continue;
      // Broadsides east and west want her facing north or south (transport's low bit set), and the other way about:
      // a key for a way she does not face turns her where she lies.
      const ew = dx !== 0;
      if (((g.s.transport & 1) === 1) !== ew) {
        const turn = DIRS.find(([, ex]) => (ex === 0) === ew);
        await B.step(turn[0]);
        await B.toPrompt();
      }
      if (await B.cmd(new RegExp(`^Fire \\(${DIR_WORD[d]}\\)$`))) {
        await B.toPrompt();
        return true;
      }
    }
    // A parked ship the cannons may not sink (Modern, Story) in the way: off this one and aboard that one (grid run
    // 1, 2026-12-16: walled in an inlet by the Abyss's isle, a voyage failed over and over while the party starved).
    if (g.options.rules !== 'classic')
      for (const [d, dx, dy] of DIRS) {
        const [x, y] = [(g.s.x + dx) & 0xff, (g.s.y + dy) & 0xff];
        let t = -1;
        for (let i = 0; i < n.baseTile.length; i++) if (n.baseTile[i] && n.x[i] === x && n.y[i] === y) t = n.baseTile[i];
        if (t < 0x10 || t > 0x13) continue;
        if (!(await B.cmd(/^(X-it|Disembark)$/))) return false;
        await B.toPrompt();
        await B.step(d);
        await B.toPrompt();
        if (g.s.x === x && g.s.y === y) {
          await B.cmd(/^Board$/);
          await B.toPrompt();
        }
        B.note('ship swapped', { at: [g.s.x, g.s.y], aboard: B.ship() });
        return B.ship();
      }
    return false;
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
    // Aboard with no way out but past a sea creature's ring: sailed by it for a while (bot.path's brave).
    let braveTill = -1;
    let still = 0;
    let held = 0;
    const walls = new Set();
    let way = [];
    let at = null;
    /** Someone standing on square (x, y) of a place (a thing the party may stand on is no one). */
    const someoneAt = (x, y) => {
      const n = liveMonsters;
      for (let i = 0; i < n.baseTile.length; i++) if (n.baseTile[i] && n.x[i] === x && n.y[i] === y && !B.walkable(n.tile[i])) return true;
      return false;
    };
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
      // Food on the way (a voyage, a long walk): the cheat where the run takes it; else, out in Britannia with the purse
      // for it, the grocer (grid run 1, 2026-12-16: starving for 130,000 moves with 306 gold, never sent to buy).
      if (k % 25 === 0 && g.s.food < 2000)
        await B.fed({ low: 2000, buy: !B.playerCheats() && !feeding && !g.town && !g.inDungeon && !B.ship() });
      // Poisoned or low between fights: patched up by the cheat where the run takes them (bot.patched).
      await B.patched();
      // A member fallen: to a healer before another step (the full run of 2026-12-12 walked on with six of eight dead).
      // Not again for a while where the last could not raise them (grid run 1: a purse too thin for the healer, and each
      // step's mend a grind for gold of its own - 137,000 moves of it).
      if (
        !mending &&
        !g.town &&
        !g.battle &&
        B.mend &&
        g.s.moves - deadMendAt > 3000 &&
        g.s.members.slice(0, g.s.size).some((m) => m.status === 'D')
      ) {
        await B.mend();
        if (g.s.members.slice(0, g.s.size).some((m) => m.status === 'D')) deadMendAt = g.s.moves;
        way = [];
        at = null;
        if (there()) return true;
      }
      // The way planned again where the party is not where it was to be, every tenth step, or where it is used up.
      const here = `${g.s.location}.${g.town?.floor}.${g.s.x}.${g.s.y}`;
      if (!way.length || here !== at || k % 10 === 0)
        way = B.path(x, y, { near, avoid: [...walls].map((w) => w.split(',').map(Number)), brave: k < braveTill }) ?? [];
      if (!way.length) {
        // Someone in the way, or nothing to be done: a turn passed for the townsfolk to move.
        // Longer in Britannia: a creature in a pass a square wide (a dungeon's mouth in the hills) comes on in its time.
        if (++stuck > (g.town ? 12 : 30)) return false;
        // Boxed in at sea (bot.clearBerth): what lies beside fired on, then a way past a sea creature's ring tried.
        if (B.ship() && !g.town && stuck % 4 === 0) {
          if (await B.clearBerth()) B.note('berth cleared', { at: [g.s.x, g.s.y] });
          braveTill = k + 12;
          at = null;
          way = [];
          continue;
        }
        // Pinned by a townsman beside the party: a step aside lets them by.
        if (g.town && stuck % 3 === 0 && (await B.stepAside())) {
          at = null;
          continue;
        }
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
      // Someone on the square (the plan lets the goal be stood on, the townsfolk walls elsewhere): a step into them is
      // a word with them, not a step. A turn passed for them to move; after four the walk given up - a posted
      // townsman never moves (Yew's beggar on its healer's counter square: an hour of bumps in plan 12e's full run).
      if (g.town && someoneAt(nx, ny)) {
        if (++held > 4) return false;
        if (held === 2 && (await B.stepAside())) {
          way = [];
          continue;
        }
        await B.pass(1);
        way = [];
        continue;
      }
      held = 0;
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
  /**
   * In a place, a step to a free square beside the party where a townsman stands next to it: one posted in a doorway
   * the party has walked up to has nowhere to go but the party's own square (Lord British's castle, the archer at a
   * bedroom's door: 51,000 turns passed in the full run of 2026-12-12). Whether it stepped.
   */
  B.stepAside = async () => {
    if (!g.town || g.battle) return false;
    const n = liveMonsters;
    const at = (x, y) => {
      for (let i = 0; i < n.baseTile.length; i++) if (n.baseTile[i] && n.x[i] === x && n.y[i] === y) return true;
      return false;
    };
    const [px, py] = [g.s.x, g.s.y];
    if (!DIRS.some(([, dx, dy]) => at(px + dx, py + dy))) return false;
    const free = DIRS.filter(([, dx, dy]) => {
      const [x, y] = [px + dx, py + dy];
      if (beyond(x, y) || at(x, y)) return false;
      const t = g.town.map[y * 32 + x];
      return t !== DOOR && t !== LOCKED && B.walkable(t);
    });
    if (!free.length) return false;
    const [d] = free[Math.floor(Math.random() * free.length)];
    await B.step(d);
    B.note('stepped aside', { from: [px, py], to: [g.s.x, g.s.y] });
    await B.pass(2);
    return g.s.x !== px || g.s.y !== py;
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
        if (k % 3 === 2) await B.stepAside();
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
  /**
   * In Britannia off a ship, a step out of a pirate ship's broadside: one within three squares on the party's row or
   * column fires every turn it lies so (wanderers.ts, C_568F - across its bows, either way taken here), and a party
   * passing turns there is shot to pieces (run 1 of the karma rework, 2026-12-18: a shrine's next hundred waited out on
   * its shore, Iolo at 16). A free square beside, out of every pirate's line, the farthest from them. Whether it stepped.
   */
  B.outOfFire = async () => {
    if (g.s.location !== 0 || g.battle || B.ship() || g.s.transport === 0x18) return false;
    const n = liveMonsters;
    const pirates = [];
    for (let i = 0; i < 32; i++) if (n.baseTile[i] === 0x80) pirates.push([n.x[i], n.y[i]]);
    const shot = (x, y) => pirates.some(([px, py]) => wrapFar(px, py, x, y) < 4 && (px === x || py === y));
    const [x0, y0] = [g.s.x, g.s.y];
    if (!shot(x0, y0)) return false;
    // A chest a fight left is walked onto (B.loot's); anything else in the way is not.
    const taken = (x, y) => {
      for (let i = 0; i < n.baseTile.length; i++) if (n.baseTile[i] && n.baseTile[i] !== 0x3c && n.x[i] === x && n.y[i] === y) return true;
      return false;
    };
    const near = (x, y) => Math.min(...pirates.map(([px, py]) => wrapFar(px, py, x, y)));
    const wet = ([, x, y]) => (B.worldTile(g.world, x, y) === 3 ? 1 : 0);
    const free = DIRS.map(([d, dx, dy]) => [d, (x0 + dx) & 0xff, (y0 + dy) & 0xff])
      .filter(([, x, y]) => !shot(x, y) && !taken(x, y) && B.walkable(B.worldTile(g.world, x, y)))
      // Dry ground before swamp (tile 3, its poison a few points a turn - still far less than a broadside), then the
      // farthest from the pirates.
      .sort((a, b) => wet(a) - wet(b) || near(b[1], b[2]) - near(a[1], a[2]));
    if (!free.length) return false;
    await B.step(free[0][0]);
    B.note('out of fire', { from: [x0, y0], to: [g.s.x, g.s.y] });
    return g.s.x !== x0 || g.s.y !== y0;
  };
  /** Turns passed till `pred()` (fights fought, a pirate's fire stepped out of), `max` at most: whether it came. */
  B.waitUntil = async (pred, max = 1000) => {
    for (let i = 0; i < max && alive(); i++) {
      await B.toPrompt();
      if (pred()) return true;
      if (await B.outOfFire()) continue;
      if (await B.rest()) continue;
      await B.pass(1);
    }
    return pred();
  };
  /**
   * A fight played out: Auto combat plays the members' turns; where it hands one back (no foe hurt for a while), the
   * member's Commands menu's first Attack (a foe beside), else Pass. A won field is left (B).
   */
  B.fight = async ({ asRoom = true } = {}) => {
    // A dungeon's room (plan 12d): fought, then walked out of by the plan's side.
    if (asRoom && g.inDungeon && g.battle?.room && B.roomFight) return B.roomFight();
    const foe = g.battle?.foe;
    let swapped = false;
    /** The members a ranged weapon was tried for this fight (once each: a class may not ready it). */
    const tried = new Set();
    let blockedAt = null;
    for (let n = 0; n < 5000 && g.battle && alive(); n++) {
      // A room fought out by roomFight (its foes all down): the walk out is roomFight's again.
      if (!asRoom && g.battle.room && !g.battle.foes.some(Boolean)) break;
      // ...or every foe left stands where no blow reaches (ghosts in the walls: Destard in the full run of 2026-12-12):
      // walked out of instead, as a player leaves them.
      if (!asRoom && g.battle.room && g.battle.foes.filter(Boolean).every((f) => !B.walkable(g.battle.field[f.y * 11 + f.x]))) {
        B.note('room: foes out of reach, out');
        break;
      }
      if (B.waiting() && g.battle.turn >= 0) {
        if (!B.menu()) {
          B.key('A');
          await sleep(80);
          await B.ready(2000);
        }
        // No foe in reach (a serpent off the ship's rail, plan 12d): a ranged weapon of the party's stock readied in
        // the fight, the best first (never oil, thrown and spent), its Attack the next turn.
        const m = B.menu();
        const ranged = rangedInStock(g.s.members[g.battle.turn]);
        if (
          m &&
          !tried.has(g.battle.turn) &&
          !m.labels.some((l, j) => /^Attack( \(|$)/.test(l) && m.enabled?.[j] !== false) &&
          ranged >= 0 &&
          (await B.pick(/^Ready weapon$/))
        ) {
          tried.add(g.battle.turn);
          const name = g.data.exe.weaponNames[ranged];
          if (await B.pick(new RegExp(`^${name}`))) swapped = true;
          await sleep(60);
          if (B.menu()?.labels.some((l) => l.startsWith(name))) await B.closeMenus();
          continue;
        }
        // A plain Attack only: "Attack!" is the innocent's, in a fight the party began (combat.ts offers).
        if (await B.pickAttack()) continue;
        // None in reach: a step toward the nearest foe not innocent (handed back, the fight would stand still), else Pass.
        const b = g.battle;
        const at = b?.party[b.turn];
        let toward = null;
        // A foe on ground no blow reaches (combat.ts nextStep, 1985's COM_CheckHitable: a zorn on a mountain) is drawn
        // off it: a member beside it steps away, that it follows onto open ground.
        const unhittable = (f) => {
          const t = b.field[f.y * 11 + f.x];
          return t === 0x49 || (t <= 0x80 && t > 0x02 && t !== 0x48 && (t < 0x31 || t > 0x34) && !B.walkable(t));
        };
        // Only such foes left: every member draws back from them (the nearest's distance grown), and they follow.
        const foesLeft = b.foes.filter(Boolean);
        const lurers = at && foesLeft.length && foesLeft.every(unhittable) ? foesLeft : [];
        if (lurers.length) {
          const far = (x, y) => Math.min(...lurers.map((f) => Math.abs(f.x - x) + Math.abs(f.y - y)));
          const away = DIRS.map(([name, dx, dy]) => [name, at.x + dx, at.y + dy]).find(
            ([, x, y]) =>
              x >= 0 &&
              y >= 0 &&
              x <= 10 &&
              y <= 10 &&
              B.walkable(b.field[y * 11 + x]) &&
              !b.party.some((p) => p && p.x === x && p.y === y) &&
              !b.foes.some((f) => f && f.x === x && f.y === y) &&
              far(x, y) > far(at.x, at.y) &&
              far(x, y) < 5,
          );
          if (away) {
            await B.closeMenus();
            await B.ready(2000);
            B.key(away[0]);
            await sleep(60);
            continue;
          }
        }
        if (at && fieldStep)
          for (const f of b.foes
            .filter((x) => x && !unhittable(x) && !(b.provoked && notEvilFoe(x.base)))
            .sort((p, q) => Math.abs(p.x - at.x) + Math.abs(p.y - at.y) - (Math.abs(q.x - at.x) + Math.abs(q.y - at.y)))) {
            toward = fieldStep(at, -1, f.x, f.y);
            if (toward !== null) break;
          }
        // A step already Blocked! from this very square on this turn (a member in the way: a blocked step takes no
        // turn, and the full run of 2026-12-12 bumped one 915 times): the turn passed instead.
        const here = at ? `${b.turn},${at.x},${at.y}` : null;
        if (toward !== null && here !== blockedAt) {
          await B.closeMenus();
          await B.ready(2000);
          B.key(['left', 'up', 'right', 'down'][toward]);
          await sleep(60);
          await B.ready(2000);
          const now = g.battle?.party[g.battle.turn];
          if (g.battle && g.battle.turn === b.turn && now && now.x === at.x && now.y === at.y) blockedAt = here;
          continue;
        }
        await B.passTurn();
      } else if (B.waiting() && !B.menu()) {
        // Between turns a message waiting, or the won field: B leaves it.
        B.key('B');
        await sleep(60);
      }
      await sleep(80);
      B.observe();
    }
    B.observe();
    const s = liveS;
    B.note('fought', { foe: B.creatureName?.(foe) ?? foe, hp: s.members.slice(0, s.size).map((m) => m.hp), xp: s.members[0].xp });
    // The mystic swords back in hand after a fight that took up the stock's ranged weapons.
    if (swapped && !g.battle && s.weapons[MYSTIC_SWORD] > 0 && B.readyAll) await B.readyAll('weapon', MYSTIC_SWORD);
    return foe;
  };
  const MYSTIC_SWORD = 15;
  /** The best ranged weapon in the party's stock member `m` may ready (not oil), or -1 where they hold one already. */
  const rangedInStock = (m) => {
    const R = g.data.exe.weaponRanged;
    if (R[m.weapon] && m.weapon !== 9) return -1;
    const may = (w) => ((0x80 >> m.cls) & g.data.exe.weaponClasses[w]) !== 0;
    for (const w of [13, 14, 8, 7, 11, 3]) if (R[w] && g.s.weapons[w] > 0 && may(w)) return w;
    return -1;
  };
  /** The chests the creatures left about the party in Britannia (Get chest, never a town's): opened, `far` squares off at most. */
  B.loot = async (far = 6) => {
    for (let tries = 0; tries < 4 && alive(); tries++) {
      if (g.s.location !== 0 || B.ship() || g.s.transport === 0x18) return;
      const n = liveMonsters;
      let best = null;
      for (let i = 0; i < n.baseTile.length; i++) {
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
      const chestsAt = (x, y) => [...n.baseTile.keys()].filter((i) => n.baseTile[i] === 0x3c && n.x[i] === x && n.y[i] === y).length;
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
  /**
   * The timed camp's list (Story and Modern: camp.ts waitAsked), where Hole up asks it: `line` chosen (Until Rested by
   * default), and camped all the same where the food would run out (Modern's question). Classic asks nothing.
   */
  B.campWait = async (line = /^Until Rested/) => {
    await B.ready();
    if (B.menu()?.title !== 'Camp') return false;
    await B.pick(line);
    await B.ready();
    if (B.menu()?.title === 'Food runs out') await B.pick('Camp anyway');
    return true;
  };
  /** Hole up (on foot in Britannia) when the party is hurt and has not rested this hundred moves: healed. */
  B.rest = async (below = 0.5) => {
    const s = liveS;
    const hurt = s.members.slice(0, s.size).some((m) => m.status !== 'D' && m.hp < m.maxHp * below);
    if (!hurt || s.location !== 0 || Math.floor(s.moves / 100) === s.lastCamp) return false;
    if (s.transport !== 0x1f && !B.onHorse()) return false;
    // Off the horse to camp, and on it again after.
    const horse = B.onHorse();
    if (horse) await B.cmd(/^Dismount$/);
    await B.toPrompt();
    await B.cmd(/^(Camp|Hole up)$/);
    await B.campWait();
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
  /** Whether the party stands on or beside (x, y) of Britannia, or can walk beside it (a ship to board). */
  const walkableTo = (x, y) => wrapFar(x, y, g.s.x, g.s.y) <= 1 || B.path(x, y, { near: true }) !== null;
  let seas = null;
  const seaSquares = [];
  /** The body of water a square lies in (C_2A38's water joined): its number, or -1 for land (plan 12d: Lock Lake's own). */
  B.sea = (x, y) => {
    if (!seas) {
      const W = g.data.world;
      seas = new Int32Array(65536).fill(-1);
      let r = 0;
      for (let i = 0; i < 65536; i++) {
        if (seas[i] >= 0 || !sailable(W[i])) continue;
        const q = [i];
        seas[i] = r;
        for (let h = 0; h < q.length; h++) {
          const [cx, cy] = [q[h] & 0xff, q[h] >> 8];
          for (const [, dx, dy] of DIRS) {
            const j = ((cy + dy) & 0xff) * 256 + ((cx + dx) & 0xff);
            if (seas[j] < 0 && sailable(W[j])) {
              seas[j] = r;
              q.push(j);
            }
          }
        }
        seaSquares.push(q);
        r++;
      }
    }
    return seas[(y & 0xff) * 256 + (x & 0xff)];
  };
  const touches = new Map();
  /** Whether water `sea` lies beside land `region` anywhere (a ship on it can land there). */
  const seaTouches = (sea, region) => {
    const k = `${sea}.${region}`;
    if (!touches.has(k)) {
      B.sea(0, 0);
      touches.set(
        k,
        (seaSquares[sea] ?? []).some((c) => DIRS.some(([, dx, dy]) => B.region((c & 0xff) + dx, (c >> 8) + dy) === region)),
      );
    }
    return touches.get(k);
  };
  /** Whether a ship at (sx, sy) can reach (x, y): its water, or the water beside the land of (x, y). */
  const shipServes = (sx, sy, x, y) => {
    const sea = B.sea(sx, sy);
    if (sea < 0) return false;
    const there = B.sea(x, y);
    return there >= 0 ? there === sea : seaTouches(sea, B.region(x, y));
  };
  /** The ships that can take the party to (x, y), nearest first. */
  B.shipsFor = (x, y) => B.ships().filter(([sx, sy]) => shipServes(sx, sy, x, y));
  /**
   * Ashore from a ship whose water does not reach the goal (a whirlpool's on Lock Lake): to the nearest water beside
   * land of any other region than none, X-it, and a step onto the land. Whether on foot.
   */
  B.ashore = async () => {
    if (!B.ship()) return true;
    const W = g.world;
    const dist = new Map([[g.s.y * 256 + g.s.x, 0]]);
    const q = [g.s.y * 256 + g.s.x];
    let best = null;
    for (let h = 0; h < q.length && !best; h++) {
      const c = q[h];
      const [cx, cy] = [c & 0xff, c >> 8];
      for (const [d, dx, dy] of DIRS) {
        const [nx, ny] = [(cx + dx) & 0xff, (cy + dy) & 0xff];
        if (B.region(nx, ny) >= 0 && B.walkable(W[ny * 256 + nx])) {
          best = { x: cx, y: cy, d };
          break;
        }
        const j = ny * 256 + nx;
        if (!dist.has(j) && sailable(W[j])) {
          dist.set(j, dist.get(c) + 1);
          q.push(j);
        }
      }
    }
    if (!best || !(await B.walk(best.x, best.y, { budget: 1500 }))) return false;
    await B.cmd(/^(X-it|Disembark)$/);
    await B.toPrompt();
    await B.step(best.d);
    B.note('ashore', { at: [g.s.x, g.s.y], ship: [best.x, best.y] });
    return !B.ship();
  };
  /**
   * Off a land no ship of the goal's water reaches, by a ship the party can walk to on other water (Lock Lake's, from
   * Cove): sailed to a land of that water from which the goal is walked to, ridden to or a serving ship reached, and
   * ashore there. Whether it was done.
   */
  B.ferry = async (x, y) => {
    const here = B.region(g.s.x, g.s.y);
    const want = B.region(x, y);
    B.sea(0, 0);
    for (const [sx, sy] of B.ships()) {
      if (!walkableTo(sx, sy)) continue;
      const sea = B.sea(sx, sy);
      // The lands this water lies beside, and a square of each beside it.
      const lands = new Map();
      for (const c of seaSquares[sea] ?? [])
        for (const [, dx, dy] of DIRS) {
          const [lx, ly] = [((c & 0xff) + dx) & 0xff, ((c >> 8) + dy) & 0xff];
          const r = B.region(lx, ly);
          if (r >= 0 && r !== here && !lands.has(r) && B.walkable(g.data.world[ly * 256 + lx])) lands.set(r, [lx, ly]);
        }
      for (const [r, [lx, ly]] of lands) {
        const on =
          r === want ||
          B.gateRoute(r, want) !== null ||
          shipShore(r, x, y) !== null ||
          B.shipsFor(x, y).some(([qx, qy]) => DIRS.some(([, dx, dy]) => B.region(qx + dx, qy + dy) === r));
        if (!on) continue;
        B.note('ferry', { from: here, to: r, at: [lx, ly] });
        if (!(await B.toShip(lx, ly))) continue;
        if (await B.landAt(lx, ly)) return true;
      }
    }
    return false;
  };
  /** Aboard the nearest ship (that can take the party to (tx, ty), where given): walked beside it, stepped onto it, Board. Whether aboard. */
  B.toShip = async (tx = null, ty = null) => {
    await B.toPrompt();
    if (B.ship()) return true;
    // The nearest the party can walk beside (one left at sea after a fight there cannot be).
    const sh = (tx === null ? B.ships() : B.shipsFor(tx, ty)).find(([x, y]) => walkableTo(x, y));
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
    // A chest on the ship's square is what Board would find first: taken first (plan 12d).
    await B.loot(0);
    await B.cmd(/^Board$/);
    await B.toPrompt();
    return B.ship();
  };
  /**
   * Aboard, to the water beside the region of (x, y) that makes the voyage and the walk shortest, X-it there, and walk
   * on. Whether the party got to (x, y).
   */
  B.landAt = async (x, y) => {
    if (B.ship() && !shipServes(g.s.x, g.s.y, x, y)) return false;
    if (!B.ship() && !(await B.toShip(x, y))) return false;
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
    // Aboard the balloon (plan 12d): down on the castle's land and off it first.
    if (g.s.transport === 0x18 && B.alight && !(await B.alight())) return false;
    if (g.town) await B.leave();
    if (g.s.location !== 0) return false;
    const want = B.region(x, y);
    for (let legs = 0; legs < 4 && alive(); legs++) {
      if (g.s.x === x && g.s.y === y) return true;
      if (B.ship()) {
        if (shipServes(g.s.x, g.s.y, x, y)) return B.landAt(x, y);
        // This ship's water never reaches the goal (Lock Lake's, a whirlpool's): ashore, and on without it.
        if (!(await B.ashore())) return false;
        continue;
      }
      const here = B.region(g.s.x, g.s.y);
      if (here === want) return B.walk(x, y, { budget: 4000 });
      const hops = B.gateRoute(here, want);
      if (hops?.length) {
        if (!(await B.gate(hops[0]))) return false;
        continue;
      }
      // No gate and no ship from here, and the balloon on this land (Hythloth's mouth, the valley the mountains close -
      // grid run 5, 2026-12-16: every leg after the key failed there at once): flown off it to the castle's land.
      const bal = B.balloonAt();
      if (
        legs < 3 &&
        bal &&
        B.region(bal[0], bal[1]) === here &&
        !B.shipsFor(x, y).some(([sx, sy]) => walkableTo(sx, sy)) &&
        (await B.toBalloon())
      ) {
        B.note('off by balloon', { from: [g.s.x, g.s.y] });
        if (!(await B.alight())) return false;
        continue;
      }
      // A ship the party can walk to; else one lying by a land the gates reach, ridden to first (plan 12d: the ship
      // kept, not hunted again); else one taken from the pirates (bot.huntShip), and sailed.
      const reach = B.shipsFor(x, y).some(([sx, sy]) => walkableTo(sx, sy));
      if (!reach && legs < 3) {
        const side = shipShore(here, x, y);
        if (side) {
          B.note('to the ship', { at: side });
          if (await B.travel(...side, { hunt: false })) continue;
        }
      }
      if (reach) {
        await mendFirst();
        if (g.town) await B.leave();
        if (B.region(g.s.x, g.s.y) !== here && !B.ship()) continue;
        return B.landAt(x, y);
      }
      // No ship of the goal's water within reach: ferried off this land by another's first (Cove, by Lock Lake's).
      if (legs < 3 && (await B.ferry(x, y))) continue;
      if (hunt && (await B.huntShip())) return B.landAt(x, y);
      return false;
    }
    return false;
  };
  const signed8 = (v) => ((v & 0xff) << 24) >> 24;
  /**
   * How often a pirate spawned about shore square (px, py) comes beside the party's land within eight squares of it -
   * a Monte Carlo of 1985's chase (wanderers.ts C_5443, C_5500: straight at the party, land between leaving it turning;
   * lined up within four, it lies off and fires) - times the window's share of deep water against land (land creatures
   * fill the slots pirates would take). Plan 12d's finding: 12c's hunts stood behind land.
   */
  B.pirateScore = (px, py, tries = 30) => {
    const W = g.data.world;
    const T = (x, y) => W[(y & 0xff) * 256 + (x & 0xff)];
    const here = B.region(px, py);
    const wx0 = ((px & 15) < 8 ? ((px >> 4) - 1) & 15 : px >> 4) * 16;
    const wy0 = ((py & 15) < 8 ? ((py >> 4) - 1) & 15 : py >> 4) * 16;
    const [ox, oy] = [(px - wx0) & 0xff, (py - wy0) & 0xff];
    const rnd = () => (Math.random() * 256) | 0;
    let came = 0;
    let tried = 0;
    for (let n = 0; n < tries * 8 && tried < tries; n++) {
      const [wx, wy] = [rnd() & 31, rnd() & 31];
      if (Math.abs(wx - ox) < 6 || Math.abs(wy - oy) < 6) continue;
      let [x, y] = [(wx + wx0) & 0xff, (wy + wy0) & 0xff];
      if (T(x, y) > 1) continue;
      tried++;
      let f = rnd() & 3;
      for (let t = 0; t < 160; t++) {
        const [dx, dy] = [signed8(px - x), signed8(py - y)];
        const [sx, sy] = [Math.sign(dx), Math.sign(dy)];
        const dist = Math.abs(dx) + Math.abs(dy);
        const beside = DIRS.some(
          ([, ex, ey]) => B.region(x + ex, y + ey) === here && Math.abs(signed8(x + ex - px)) + Math.abs(signed8(y + ey - py)) <= 8,
        );
        if (beside) {
          came++;
          break;
        }
        if (dist < 4 && ((f & 1) === 0 ? sx === 0 : sy === 0)) continue;
        const sail = (nx, ny) => {
          if (T(nx, ny) <= 1) {
            if (rnd() & 3) [x, y] = [nx & 0xff, ny & 0xff];
          } else f = (f + Math.sign(signed8(rnd()))) & 3;
        };
        if ((f === 0 && sx < 0) || (f === 2 && sx > 0)) sail(x + sx, y);
        else if ((f === 1 && sy < 0) || (f === 3 && sy > 0)) sail(x, y + sy);
        else if (dist > 5 || (rnd() & 3) === 0) f = Math.abs(dx) < Math.abs(dy) ? (dy >= 0 ? 3 : 1) : dx >= 0 ? 2 : 0;
        else sail(x + [-1, 0, 1, 0][f], y + [0, -1, 0, 1][f]);
      }
    }
    let [water, land] = [0, 0];
    for (let dy = -16; dy < 16; dy++)
      for (let dx = -16; dx < 16; dx++) {
        const t = T(px + dx, py + dy);
        if (t <= 1) water++;
        else if (t >= 4 && t < 8) land++;
      }
    return tried ? (came / tried) * (water / (water + land + 1)) : 0;
  };
  /** The shore squares of the party's land (beside deep or medium water), best for pirates first (pirateScore, nearer a little). */
  B.huntSpots = () => {
    const W = g.data.world;
    const [hx, hy] = g.town ? B.square(g.s.location) : [g.s.x, g.s.y];
    const here = B.region(hx, hy);
    const out = [];
    for (let y = 0; y < 256; y++)
      for (let x = 0; x < 256; x++) {
        // Never a swamp's square: a fight there is on the marsh's field, which poisons whoever steps on it (plan 12e: a
        // hunt in a swamp kept the whole crew poisoned).
        if (!B.walkable(W[y * 256 + x]) || W[y * 256 + x] === 0x03 || B.region(x, y) !== here) continue;
        if (!DIRS.some(([, ex, ey]) => W[((y + ey) & 0xff) * 256 + ((x + ex) & 0xff)] < 0x02)) continue;
        out.push({ x, y, score: B.pirateScore(x, y) - wrapFar(x, y, hx, hy) / 600 });
      }
    return out.sort((a, b) => b.score - a.score);
  };
  /** The squares between two of Britannia's, wrapping. */
  const wrapFar = (x, y, x2, y2) => Math.min(Math.abs(x - x2), 256 - Math.abs(x - x2)) + Math.min(Math.abs(y - y2), 256 - Math.abs(y - y2));
  /**
   * The square beside a ship on a land of another region that the gates reach from `here` (the party's own region's
   * ships are walked to): [x, y], or null.
   */
  const shipShore = (here, tx, ty) => {
    for (const [sx, sy] of B.shipsFor(tx, ty))
      for (const [, dx, dy] of DIRS) {
        const [x, y] = [(sx + dx) & 0xff, (sy + dy) & 0xff];
        const r = B.region(x, y);
        if (r >= 0 && r !== here && B.gateRoute(here, r)) return [x, y];
      }
    return null;
  };
  /**
   * A ship taken from the pirates: at the shore where pirates come (huntSpots), turns passed and what comes fought - a
   * pirate lying off within a dozen squares walked beside and attacked - till a ship is left in Britannia's table;
   * boarded. Where the four slots stand full of creatures that never come (sea creatures parked offshore) a hundred
   * turns, on to the next spot forty squares off or more, which lets them go (Ruling 2). `max` turns at most. Whether
   * aboard.
   */
  B.huntShip = async ({ max = 3000 } = {}) => {
    await B.toPrompt();
    if (g.town) await B.leave();
    const here = B.region(g.s.x, g.s.y);
    const spots = B.huntSpots();
    // A land too small for a hunt (Cove's five squares): none - but where pirates lie off it already (the Abyss's isle,
    // plan 12e), the hunt is there.
    const n0 = g.monsters;
    const piratesNear = [...Array(8).keys()].some((i) => n0.baseTile[i] === 0x80 && wrapFar(n0.x[i], n0.y[i], g.s.x, g.s.y) <= 12);
    if (spots.length < (piratesNear ? 1 : 6)) return false;
    // Two spots apart, to go between.
    const other = spots.find((p) => wrapFar(p.x, p.y, spots[0].x, spots[0].y) >= 40);
    const stands = [spots[0], other ?? spots[0]];
    let at = 0;
    let best = stands[0];
    B.note('hunt', { at: [best.x, best.y], score: Math.round(best.score * 100) / 100 });
    await B.walk(best.x, best.y, { budget: 4000 });
    const deaths = B.log.deaths;
    const before = B.ships().length;
    let parked = 0;
    let slots = '';
    for (let t = 0; t < max && alive(); t++) {
      if (B.ships().length > before) return B.toShip();
      await B.toPrompt();
      // Raised in Lord British's castle: the hunt given up.
      if (B.log.deaths !== deaths || g.s.location !== 0) return false;
      // The poisoned cured by Cure between fights (plan 12e: a hunt's pirates and rogues poison the crew, and nothing
      // mends while it lasts), then a rest where hurt.
      if (g.s.members.slice(0, g.s.size).some((m) => m.status === 'P')) await B.cureAll();
      await B.rest(0.4);
      // The chests the fights leave taken (all 24 things' slots full, a pirate's ship would take a random one's).
      await B.loot(4);
      // A pirate's ship beside: attacked (pirates are no innocents: a plain Attack). Only a pirate: a fight the party
      // begins with Nixies brings Seahorses (their partners), whose deaths cost compassion in Modern (plan 12c's find).
      const n = liveMonsters;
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
            const d = wrapFar(sx, sy, g.s.x, g.s.y);
            if (d <= 12 && B.region(sx, sy) === here) off.push([sx, sy, d]);
          }
      off.sort((a, b) => a[2] - b[2]);
      if (off.length && (await B.walk(off[0][0], off[0][1], { budget: 40 }))) continue;
      // The four slots full and unchanged a hundred turns, none a pirate: on to the other spot (Ruling 2).
      const now = [0, 1, 2, 3].map((i) => n.baseTile[i]).join(',');
      const full = [0, 1, 2, 3].every((i) => n.baseTile[i] && n.baseTile[i] !== 0x80);
      parked = full && now === slots ? parked + 1 : 0;
      slots = now;
      if (parked >= 100 && stands[1] !== stands[0]) {
        at ^= 1;
        best = stands[at];
        parked = 0;
        B.note('hunt moved', { at: [best.x, best.y] });
        await B.walk(best.x, best.y, { budget: 4000 });
        continue;
      }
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
      if (await B.eighthAsked()) continue;
      // The party fallen mid-talk (a poison's last point): All is lost answered B never does - Lord British's aid.
      if (m.title === 'All is lost') {
        await B.closeMenus();
        return 'fallen';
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
  /** karma/answers.ts: which answer is true (Story's and Modern's talk). */
  let answersMod = null;
  void import('/src/u4/game/karma/answers.ts').then((m) => (answersMod = m));
  let talkGame = null;
  void import('/src/u4/game/talk.ts').then((m) => (talkGame = m));
  /** Everyone here with a conversation: [slot, x, y, record] - not a stand-in (talk.ts standIn), who has none of their own. */
  B.people = () => {
    const n = liveMonsters;
    const out = [];
    if (!g.town) return out;
    for (let i = 0; i < 32; i++)
      if (n.baseTile[i] && n.talk[i] && g.town.talk[n.talk[i] - 1] && !talkGame?.standIn(g, i)) out.push([i, n.x[i], n.y[i], n.talk[i]]);
    return out;
  };
  const beggar = (slot) => g.monsters.baseTile[slot] === 0x58;
  const hurt = () => g.s.members.slice(0, g.s.size).some((m) => m.status !== 'G' || m.hp < m.maxHp);

  /**
   * The talk's answers: every line of Your Interest not dimmed but Join (Ruling 2); a question's Yes then, asked again,
   * its No - but a humility question's No always (Ruling 3); a beggar given a gold piece once a visit where the party
   * has two or more; Take leave. Lord British: every topic, Help, Health (No where hurt); Take leave.
   */
  /** Every riddle's right answer (topicRules.ts RIDDLES). */
  const RIDDLE_ANSWERS = ['Nightshade', 'Mandrake', 'Nothing', 'Four', 'Truth', 'Recall', 'Garam', 'Earth', 'Hythloth', 'Nowhere'];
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
        // Story's and Modern's karma (karma/answers.ts): the first answer is the one that counts - the true one (a
        // pledge's Yes, an intent asker's No, a secret's truth as the Eighths stand), the other only when asked again.
        if (g.options.rules !== 'classic' && answersMod) {
          const yes = answersMod.verdict(g, who, true);
          const no = answersMod.verdict(g, who, false);
          const first = yes === 'true' ? 'Yes' : no === 'true' ? 'No' : yes === 'false' ? 'No' : 'Yes';
          if (!a.first) {
            a.first = first;
            st.again = st.topic;
            return first;
          }
          return first === 'Yes' ? 'No' : 'Yes';
        }
        if (!a.yes) {
          a.yes = true;
          st.again = st.topic;
          return 'Yes';
        }
        a.no = true;
        return 'No';
      }
      if (m.title === 'How much?') return { dial: 1 };
      // A riddle's guess (topicRules.ts RIDDLES): its right answer, whichever menu asks it.
      const right = L.find((l) => RIDDLE_ANSWERS.includes(l));
      if (
        right &&
        ['Thy guess', 'Thy answer', 'How many?', 'Which book?', 'The spell', 'Who?', 'Thy world', 'Which?', 'Where?'].includes(m.title)
      )
        return right;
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
    const n = liveMonsters;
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
    for (let tries = 0; tries < 8 && g.town && g.town.floor !== f && alive(); tries++) {
      const up = f > g.town.floor;
      const ls = ladders(up);
      for (const [x, y] of ls) if (await B.walk(x, y, { budget: 300 })) break;
      // Not on a ladder (a townsman on its square, the way shut a while): turns passed for them to move, and again.
      if (!ls.some(([x, y]) => g.s.x === x && g.s.y === y)) {
        await B.stepAside();
        await B.pass(3);
        continue;
      }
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
    // Everyone here as the floor was come to: those not talked to when the loop ends (the party out of the place, the
    // tries spent) are missed too - Classic's run left Empath Abbey with its lord untalked to and nothing missed.
    const here = new Set(
      B.people()
        .map(([, , , rec]) => rec)
        .filter((rec) => !records || records.includes(rec)),
    );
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
    for (const rec of here) if (!done.has(rec)) missed.push(`${rec}:not talked`);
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
      const k = meter(st.v);
      B.log.seer.push([g.s.moves, L[st.v], k, eighth(st.v) ? 'elevated' : k < 20 ? 0 : k < 40 ? 1 : k < 60 ? 2 : k < 99 ? 3 : 4]);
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
      const s = liveS;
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
        // The price next, whether or not "Who is in need?" is asked (one alone in need is taken unasked, care.ts).
        if (st.job) st.stage = 'pay';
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
    const n = liveMonsters;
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
      await fetch(`${SERVER}/keep?name=${encodeURIComponent(name)}`, { method: 'POST', body: text });
      return true;
    } catch {
      return false;
    }
  };
  B.keepLog = (name = 'log') => B.post(name, JSON.stringify(B.log, null, 1));
  /** A saved game kept by serve.mjs read back, to be put back by the title's Manage Saves (its text). */
  B.fetchKept = async (name) => (await fetch(`${SERVER}/keep?name=${encodeURIComponent(name)}`)).text();

  // --- Tours (plan 12b): places in turn, the revisits, Lord British.
  /** The square in Britannia of location `loc` (1-32), AVATAR.EXE's. */
  B.square = (loc) => g.data.exe.places[loc - 1];
  /** Lord British's castle, his second floor, and an audience with him (levels, healing, his topics). */
  B.lordBritish = async () => {
    await B.toPrompt();
    if (g.s.location !== 1) {
      if (!(await B.travel(...B.square(1)))) return 'not reached';
      // Outside his castle (Hawkwind's readings are inside it too), by the Avatarhoods had.
      await B.moment(`lord-british-${elevated()}`);
      await B.cmd(/^Enter$/);
      await B.toPrompt();
    }
    if (!(await B.toFloor(2))) return 'no second floor';
    const n = liveMonsters;
    const lb = [...Array(32).keys()].find((i) => n.baseTile[i] === 0x5e);
    if (lb === undefined) return 'not here';
    const what = await B.talkTo(lb);
    B.note('lord british', { answer: what, level: g.s.members.slice(0, g.s.size).map((m) => m.maxHp / 100) });
    return what;
  };
  /** Healed where the party is hurt: by the place's healer if it has one and the purse can pay, else by Lord British. */
  B.healUp = async () => {
    const s = liveS;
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
    // A mantra still unheard: the townsfolk whose records say it whole (the TLKs, read now) - one who turned away twice
    // on the tour is never a revisit (their keywords are offered), so seen again here, up to three visits each.
    const mantras = g.data.exe.shrine.mantras;
    for (let v = 0; v < mantras.length && alive(); v++) {
      if (B.wordsNeeded().missing.every((m) => m !== `mantra of ${virtueNames()[v]}`)) continue;
      const said = new RegExp(`(^|[^a-z])${mantras[v]}([^a-z]|$)`, 'i');
      for (let loc = 1; loc <= 16 && alive(); loc++) {
        const talk = readTalkOf(loc);
        const recs = talk
          .map((r, i) => (r && Object.values(r).some((f) => typeof f === 'string' && said.test(f)) ? i + 1 : 0))
          .filter(Boolean);
        for (let k = 0; k < 3 && recs.length && g.words.forStub(mantras[v], true) === null && alive(); k++) {
          if (g.s.location !== loc) {
            if (g.town) await B.leave();
            if (!(await B.travel(...B.square(loc)))) continue;
          }
          out.push({ mantra: v, loc, ...(await B.doPlace({ records: recs })) });
        }
      }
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
    const s = liveS;
    let best = -1;
    for (let i = 0; i < s.size; i++) {
      const m = s.members[i];
      if ((m.status === 'G' || m.status === 'P') && m.mp >= g.data.exe.spellMp[sp] && (best < 0 || m.mp > s.members[best].mp)) best = i;
    }
    return best;
  };
  /** Cast spell `name` (Cast, the caster, the spell, the way `dir` - 'up', 'down', 'left', 'right' - where it asks one). */
  B.cast = async (name, { dir = null, target = null } = {}) => {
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
        // The one the spell is for (AskChara, "Who": Cure's, Heal's), where given.
        if (m.title === 'Who' && target !== null) return target;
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
    // With the grind cheats, mixed by the cheat (the owner's, 2026-11-28: reagents are a sink of gold like food - the
    // 12e run went into the Abyss with no Heal, its purse too thin for the reagents).
    if (B.grindCheats) {
      for (let i = 0; i < 10 && g.s.mixtures[sp] < Math.min(n, 99) && !g.battle; i++) await B.cheat(/^Mix 10 of every spell$/);
      return g.s.mixtures[sp] > 0;
    }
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
    // Story's and Modern's Jhelom: its housekeeper (record 13), asked of the strange room, leaves its locked doors
    // unbarred (keptDoors.ts) - asked before any key is bought.
    if (loc === 7 && g.options.rules !== 'classic' && !B.path(row.x, row.y, { fields: true, ghosts: true })) {
      await B.talkFloor([13]);
      B.note('housekeeper asked', { open: !!B.path(row.x, row.y, { fields: true, ghosts: true }) });
    }
    // No way at all, fields or none (Jhelom's locked door: its rune's only way in is a locked door and three fields;
    // B.path opens one only with a key held): keys bought at the guild first, then in again. Twice: a walk to the guild
    // given up on the way (a fight's) leaves the purse as it was.
    if (!B.path(row.x, row.y, { fields: true, ghosts: true }) && g.s.keys < 2) {
      for (let k = 0; k < 2 && g.s.keys < 2 && alive(); k++) await B.provision({ food: 0, torches: 0, keys: 3, reserve: 20 });
      B.note('keys for a rune', { keys: g.s.keys });
      if (!(await B.into(loc))) return false;
      if (loc === 1) await B.toFloor(1);
    }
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
    const before = { eighth: eighth(v), spirit: meter(6), last: g.s.lastMeditation };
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
    const s = liveS;
    const what =
      !before.eighth && eighth(v)
        ? 'elevated'
        : meter(6) > before.spirit ||
            (v === 6 && meter(6) !== before.spirit) ||
            (g.options.rules !== 'classic' && s.lastMeditation === hundredNow() && before.last !== s.lastMeditation)
          ? 'meditated'
          : before.last === hundredNow() && s.lastMeditation === before.last
            ? 'weary'
            : 'out';
    B.observe();
    B.note('meditation', { virtue: name, cycles, what, spirituality: meter(6), end, spent: s.moves - t0 });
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
    // Down to the shrine a step at a time, the horn sounded again whenever its ten turns are nearly spent (a fight on
    // the way, slow ground: plan 12d's daemons came at its end).
    for (let k = 0; k < 60 && alive(); k++) {
      await B.toPrompt();
      if (g.s.x === sx && g.s.y === sy) return true;
      if (!(g.aura?.kind === 'H' && g.aura.turns > 2)) {
        await B.use(/horn/i);
        B.note('horn sounded');
        continue;
      }
      const way = B.path(sx, sy);
      if (!way?.length) {
        await B.pass(1);
        continue;
      }
      await B.step(way[0]);
    }
    return g.s.x === sx && g.s.y === sy;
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
    // The shrine's story moment (bot.moment): its virtue and the cycles meditated, or its elevation.
    const moment = () =>
      B.moment(`shrine-${virtueNames()[v].toLowerCase()}-${!eighth(v) && meter(v) === 99 && cycles === 3 ? 'elevation' : cycles}`);
    if (v === 6) {
      await moment();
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
    // The shrine's hundred moves spent already (another shrine this hundred): the next one waited for - out of a pirate's
    // fire if need be (B.outOfFire), back on the shrine's square after.
    if (g.s.lastMeditation === hundredNow()) await B.toNextHundred();
    if ((g.s.x !== x || g.s.y !== y) && !(v === 7 ? await B.humility() : await B.travel(x, y))) return 'not reached';
    await B.toPrompt();
    await moment();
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
    const ready = () =>
      [...Array(VIRTUE_COUNT).keys()].filter((v) => !eighth(v) && meter(v) === 99 && g.s.runes & (1 << v) && (tries[v] ?? 0) < 2);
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
  let mending = false;
  /**
   * Food kept up (the owner's, 2026-11-28: "just have the pilot use the food cheat" - the grocer is a sink of gold,
   * nothing to test): under `low` (hundredths), Food +100 from the Cheats page (bot.grindCheats); with the cheats off,
   * the grocer's where the purse pays (bot.provision: `buy`). Never in a fight. The food after.
   */
  let funding = false;
  let feeding = false;
  let deadMendAt = -Infinity;
  B.fed = async ({ low = 5000, buy = true } = {}) => {
    const s = liveS;
    if (s.food >= low || g.battle || !alive()) return s.food;
    // No cheats (Modern) and a purse that cannot pay the grocer: out of any dungeon and the purse earned first (grid run
    // 1, 2026-12-16: starving on Wrong's seventh level with 19 gold, every step after given up).
    if (!B.playerCheats() && buy && s.gold <= 60 && !funding) {
      funding = true;
      try {
        // X-it where it is mixed (grid run 1's party could not find Wrong's way up), else the way up walked.
        if (g.inDungeon && g.s.mixtures[B.spellIndex('X-it')] > 0) await B.cast('X-it');
        if (g.inDungeon) await B.dungeon([{ out: true }]);
        await B.funds({ low: 61, want: 400, keep: 'food-funds' });
      } finally {
        funding = false;
      }
    }
    if (!B.playerCheats() && buy && s.gold > 60 && B.provision && !feeding) {
      feeding = true;
      try {
        await B.provision({ food: 400, torches: 0, keys: 0, reserve: 30 });
      } finally {
        feeding = false;
      }
    }
    for (let i = 0; i < 4 && s.food < low && B.playerCheats() && !g.battle; i++) await B.cheat(/^Food \+100$/);
    if (s.food < low) B.note('hungry', { food: Math.floor(s.food / 100), gold: s.gold });
    return s.food;
  };
  /** The party mended before a voyage (a sea fight met badly hurt kills: plan 12d) - never from within a mend's own. */
  const mendFirst = async () => {
    if (!mending) await B.mend();
  };
  B.mend = async (opts = {}) => {
    if (mending) return 'mending';
    mending = true;
    try {
      return await mendNow(opts);
    } finally {
      mending = false;
    }
  };
  const mendNow = async ({ below = 0.5 } = {}) => {
    await mods;
    const s = liveS;
    // Short of food (Modern's hunger takes half the hit points): the grocer's first (plan 12d).
    await B.fed();
    // The poisoned cured by Cure where it is mixed, before a healer's gold.
    if (B.cureAll && s.members.slice(0, s.size).some((m) => m.status === 'P')) await B.cureAll();
    const mem = () => s.members.slice(0, s.size);
    // The dead raised by a healer, the purse filled first by the Gold cheat where it is short, where the rules take the
    // cheats (grid run 4, 2026-12-16: Classic's dead companion taken to Serpent's Hold's healer with 91 gold every step,
    // 14,000 moves of it). Modern's purse comes of its fights (bot.karmaQuest's): a grind for it here took every walk
    // (grid run 1: the grocer never reached, the party starving with 306 gold for 160,000 moves).
    const dead = mem().filter((m) => m.status === 'D').length;
    if (dead && B.playerCheats() && s.gold < 300 * dead && !funding)
      await B.funds({ low: 300 * dead, want: 300 * dead + 100, keep: 'mend-funds' });
    const needs = () => mem().some((m) => m.status === 'D' || m.status === 'P');
    const low = () => mem().some((m) => m.status !== 'D' && m.hp < m.maxHp * below);
    if (!needs() && !low()) return 'well';
    const from = g.town ? B.square(s.location) : [s.x, s.y];
    const here = B.region(...from);
    // Aboard ship, any healer by a shore is in reach too (the ship kept: plan 12d).
    const aboard = B.ship();
    const reach = (loc) => {
      const r = B.region(...B.square(loc));
      return aboard || r === here || r < 0 || B.gateRoute(here, r) !== null;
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
  /**
   * Story's and Modern's gate too (talk.ts, the owner's since 12c; Story's since 2026-12-19): the level the party's
   * experience in all gives (levelFor: 100, 200, 400 ... a level each doubling) is enough.
   */
  B.roomForOne = () => {
    const s = liveS;
    const need = 100 * s.size + 100;
    if (need <= s.members[0].maxHp) return true;
    if (g.options.rules === 'classic') return false;
    const xp = s.members.slice(0, s.size).reduce((n, m) => n + m.xp, 0);
    let level = 1;
    for (let at = 100; at <= xp && level < 8; at <<= 1) level++;
    return 100 * level >= need;
  };
  /** The companions not yet in the party, with whether each may join now: [{ loc, virtue, karma, now }]. */
  B.companions = () => {
    const s = liveS;
    const own = s.members[0].cls;
    const inParty = new Set(s.members.slice(0, s.size).map((m) => m.cls));
    const out = [];
    for (let v = 0; v < VIRTUE_COUNT; v++) {
      if (v === own || inParty.has(v)) continue;
      // Talk.ts's join: Classic's 40 (an Eighth aside), Story's and Modern's 0 on their own meter.
      const k = meter(v);
      const worthy = g.options.rules === 'classic' ? k >= 40 || eighth(v) : k >= 0;
      out.push({ loc: 5 + v, virtue: v, karma: k, now: worthy && B.roomForOne() });
    }
    return out;
  };
  /** The talk's answers for a companion: Job first where Join is not yet on the menu (talk.ts, 2026-11-28), Join, then Take leave. */
  const joinPolicy = () => (m, st) => {
    if (m.title === 'Your Interest') {
      if (!st.asked && !m.labels.includes('Join') && !st.job) return ((st.job = true), 'Job');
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
    const n = liveMonsters;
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
      const k = meter(1);
      await B.talkTo(slot, { policy: () => almsPolicy() });
      out.push(meter(1) - k);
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
    const loc = g.s.location;
    for (; n < max && alive() && !until() && g.s.gold >= 10; n++) {
      // Story's and Modern's karma is once a visit to the town (town.ts enter's g.virtue.reagents): out and in again
      // before each purchase after the first, or forty purchases pay as one.
      if (n > 0 && g.virtue.reagents && g.options.rules !== 'classic') {
        if (g.town) await B.leave();
        if (!(await B.into(loc))) break;
      }
      const r = await B.shop('reagents', { cheapest: true });
      if (typeof r !== 'object') break;
      // Off the counter's square and back: one visit ended before the next.
      await B.pass(1);
    }
    B.note('reagent visits', { n, honesty: meter(0), justice: meter(3), honor: meter(5) });
    return n;
  };
  /** The healer's blood alone (no service asked): given (sacrifice) where asked. What came of it. */
  B.bloodAt = async () => {
    if (g.s.members[0].hp < 400) return 'too weak';
    const k = meter(4);
    const r = await B.shop('healer', { heal: false });
    return typeof r === 'object' ? (meter(4) > k ? 'given' : 'not asked') : r;
  };
  /** Whether a virtue still wants raising (below 99 and no Eighth). */
  const wants = (v) => !eighth(v) && meter(v) < 99;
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
    const classic = g.options.rules === 'classic';
    if (wants(4) && g.virtue.blood !== h) done.push(`blood ${await B.bloodAt()}`);
    // Classic asks blood at every goodbye (care.ts asksBlood): again while the Avatar has 400, Lord British's healing
    // (free) between.
    for (let i = 0; classic && i < 12 && wants(4) && alive(); i++) {
      if (g.s.members[0].hp < 400) {
        if (g.s.members[0].maxHp < 400) break;
        await B.lordBritish();
        await B.toFloor(1);
      }
      const r = await B.bloodAt();
      done.push(`blood ${r}`);
      if (r !== 'given') break;
    }
    if (wants(6) && g.virtue.hawkwind !== h && !classic) done.push(`hawkwind ${typeof (await B.shop('hawkwind')) === 'object'}`);
    // Classic's Hawkwind spends the shrine's hundred (f_1ea) for 3; three cycles at the shrine are 9 - his only where no
    // shrine is played this round.
    // (Compassion's shrine is played below only while compassion is short of 99.)
    const shrineNow = shrine && (eighth(1) || meter(1) !== 99);
    if (wants(6) && classic && !shrineNow && g.s.lastMeditation !== h)
      done.push(`hawkwind ${typeof (await B.shop('hawkwind')) === 'object'}`);
    if (wants(1)) {
      await B.into(6);
      done.push(`alms ${(await B.almsAll()).join(',')}`);
      // Classic's alms pay once in the sixteen-move tier (talk.ts almsPays): given again each tier while in Britain.
      for (let i = 0; classic && i < 30 && wants(1) && alive() && g.s.gold >= 2; i++) {
        const tier = g.s.moves >> 4;
        await B.waitUntil(() => g.s.moves >> 4 !== tier, 40);
        if (!g.town || g.s.location !== 6) await B.into(6);
        await B.almsAll();
      }
    }
    // Classic's humble answer: +10 once in the same sixteen-move tier as the alms (talk.ts humblePays) - Britain's
    // askers of a humility question talked to, a tier each.
    for (let i = 0; classic && i < 8 && wants(7) && alive(); i++) {
      if (!g.town || g.s.location !== 6) await B.into(6);
      const askers = B.people().filter(([, , , rec]) => g.town.talk[rec - 1]?.humility);
      if (!askers.length) {
        done.push('no humble asker');
        break;
      }
      const tier = g.s.moves >> 4;
      await B.waitUntil(() => g.s.moves >> 4 !== tier, 40);
      const k = meter(7);
      await B.talkTo(askers[i % askers.length][0]);
      done.push(`humble ${meter(7) - k}`);
    }
    if (shrine && wants(6) && g.s.lastMeditation !== hundredNow() && (eighth(1) || meter(1) !== 99)) {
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
    // Story's and Modern's karma is played, never cheated: the karma quest (bot.karmaQuest) reads what is open.
    if (g.options.rules !== 'classic') {
      if (!B.karmaQuest) throw new Error('no karma quest in this bot');
      return B.karmaQuest({ keep });
    }
    if (B.grindCheats) return B.cheatVirtues(want, keep);
    const reagentsWanted = () => [0, 3, 5].some((v) => want.includes(v) && wants(v));
    // Tried again where the way there or a visit was given up (a fight on the road, a raising), or the purse ran
    // dry (B.funds fills it): the rounds below never raise honesty or justice. Twelve tries where each buys again.
    let [tries, broke] = [0, 0];
    for (let t = 0; t < 12 && alive() && reagentsWanted() && broke < 2; t++) {
      // The nearest reagent shop (Moonglow, Skara Brae, Paws; Buccaneer's Den only by ship).
      const shops = [5, 11, 13].sort((a, b) => worldFar(...B.square(a)) - worldFar(...B.square(b)));
      await B.funds({ keep: `${keep}-funds` });
      // A purse the grind never filled, twice: the rounds instead (no stall at the shop's door).
      broke = g.s.gold < 10 ? broke + 1 : 0;
      tries++;
      await B.mend();
      if (await B.into(shops[t % 2 === 0 ? 0 : 1])) await B.reagentVisits({ until: () => !reagentsWanted() });
      if (g.town) await B.leave();
      await B.save();
      await B.keep(`${keep}-reagents`);
    }
    // The hub's rounds raise compassion, sacrifice and spirituality alone: not played for honesty, justice or honor.
    const roundWanted = () => [1, 4, 6].some((v) => want.includes(v) && wants(v));
    for (let r = 0; r < rounds && alive() && roundWanted(); r++) {
      // The alms are gold too (Britain's beggars: compassion).
      if (want.includes(1) && wants(1)) await B.funds({ keep: `${keep}-funds` });
      await B.round();
      if (g.town && g.s.location !== 1) await B.into(1);
      if (roundWanted()) await B.toNextHundred();
      if (r % 3 === 2) {
        if (g.town) await B.leave();
        await B.save();
        await B.keep(`${keep}-${r}`);
        await B.keepLog();
      }
    }
    B.note('raise done', { tries, karma: meters(), gold: g.s.gold });
    return meters();
  };
  // --- Story's and Modern's karma (task 13 of the karma plan): what is still open to each virtue read from the game's own
  // model (karma/model.ts readVirtue, karma/sources.ts, the journal's hint button karma/hints.ts openHints), and played -
  // never cheated. Nothing of the model is worked out here: the bot asks the game's modules.
  let K = null;
  const kReady = Promise.all([
    import('/src/u4/game/karma/model.ts'),
    import('/src/u4/game/karma/sources.ts'),
    import('/src/u4/game/karma/hints.ts'),
    import('/src/u4/game/karma/engine.ts'),
    import('/src/u4/game/journalPages.ts'),
  ]).then(([model, sources, hints, engine, journal]) => (K = { model, sources, hints, engine, journal }));
  const kSources = () => K.sources.buildSources(g.data);
  /** Virtue v's reading (karma/model.ts): its pools, debt and meter. */
  B.reading = (v) => K.model.readVirtue(g.karma, kSources(), v, g.s.members[0].cls);
  /** The journal's hint button for virtue v (karma/hints.ts openHints): what is still open, in the port's words. */
  B.hints = (v) => K.hints.openHints(g, v);
  /**
   * The journal's Dungeons page read as a player reads it (journalPages.ts dungeonLine): dungeon d's (0-7) party for the
   * push to level 8, "Recommend at least N characters at level L to clear" - { size, level }, or null where it says none.
   */
  B.dungeonAdvice = (d) => {
    const page = K.journal.journalTop(g).find((l) => l.label.startsWith('Dungeons'))?.open?.lines ?? [];
    const m = /Recommend at least (\d) characters? at level (\d)/.exec(page[d]?.note ?? '');
    return m ? { size: Number(m[1]), level: Number(m[2]) } : null;
  };
  /** Whether the party is what the journal recommends for dungeon d's push: as many alive, each at its level or above. */
  B.readyFor = (d) => {
    const a = B.dungeonAdvice(d);
    if (!a) return false;
    const fit = g.s.members.slice(0, g.s.size).filter((m) => m.status !== 'D' && Math.floor(m.maxHp / 100) >= a.level);
    return fit.length >= a.size;
  };
  /** Every virtue's meter, elevation and the hints' lines, for the log. */
  B.karmaState = () =>
    virtueNames().map((name, v) => {
      const r = B.reading(v);
      return {
        name,
        meter: meter(v),
        elevated: g.karma.elevated[v],
        word: +r.word.fill.toFixed(2),
        action: +r.action.fill.toFixed(2),
        deed: +r.deed.fill.toFixed(2),
        debt: +r.debt.toFixed(1),
        mark: r.mark,
        hints: B.hints(v),
      };
    });
  /** Whether virtue v's pool still wants filling (the model's: a part under full; karma/model.ts). */
  const poolWants = (r, pool) => r[pool].fill < 1;
  /** Whether fights still help a virtue's actions: the part under full and its incidental half not yet had. */
  const fightsHelp = (r) => r.action.fill < 1 && r.action.incidental < 0.5 * r.action.bar;
  /**
   * The sources still open to virtue v in a pool that wants them (hints.ts open(): in the virtue's offer - neither late
   * nor bonus, not the Avatar's own calling's companion, no misfortune - and neither done nor forfeit).
   */
  B.karmaOpen = (v) => {
    const rec = g.karma;
    const r = B.reading(v);
    if (rec.elevated[v]) return [];
    return kSources().all.filter(
      (s) =>
        !s.late &&
        !s.bonus &&
        !s.incidental &&
        s.pays.some(([pv]) => pv === v) &&
        s.id !== `d:companion:${g.s.members[0].cls}` &&
        !K.engine.MISFORTUNES.has(s.id) &&
        !rec.done.includes(s.id) &&
        !rec.forfeit.includes(s.id) &&
        poolWants(r, s.pool),
    );
  };
  /** The visions of virtue v seen (journal.ts: v * 3 + cycles - 1), as the cycles that gave them. */
  const visionsOf = (v) => (g.journal?.visions ?? []).filter((n) => Math.floor(n / 3) === v).map((n) => (n % 3) + 1);
  /** Townsman record `rec` of place `loc` talked to (Lord British's castle's two floors both looked on). What came of it. */
  B.talkAt = async (loc, rec, { policy } = {}) => {
    if (!(await B.into(loc))) return 'not reached';
    for (const floor of loc === 1 ? [1, 2] : [null]) {
      if (floor && !(await B.toFloor(floor))) continue;
      const hit = B.people().find(([, , , r]) => r === rec);
      if (hit) return B.talkTo(hit[0], policy ? { policy } : {});
    }
    return 'not here';
  };
  /** The talk's answers for the last gold given (Sacrifice's once): the plea's Yes, then Give and the whole purse. */
  const lastGoldPolicy = () => (m, st) => {
    if (m.title === 'Your Interest') {
      if (!st.gave && g.s.gold >= 1) return ((st.gave = true), 'Give');
      st.done = true;
      return 'Take leave';
    }
    if (m.title === 'How much?') return { dial: g.s.gold };
    if (m.title === 'You say') return 'Yes';
    return null;
  };
  /** Into place `where` and a first honest trade there: the cheapest of what its shops sell, paid in full. */
  B.tradeAt = async (where) => {
    if (!(await B.into(where))) return 'not reached';
    const shops = g.data.exe.shops;
    const kinds = ['food', 'reagents', 'guild', 'inn', 'healer'].filter((k) => shops[k]?.byPlace?.[where - 1] > 0);
    for (const floor of where === 1 ? [1, 2] : [null]) {
      if (floor && !(await B.toFloor(floor))) continue;
      for (const kind of kinds) {
        if (g.karma.done.includes(`a:trade:${where}`)) return 'traded';
        if (!B.counters(kind).length) continue;
        const goods = g.data.exe.shops.guild.goods;
        const want =
          kind === 'food'
            ? { packs: 1 }
            : kind === 'reagents'
              ? { cheapest: true }
              : kind === 'guild'
                ? { goods: [new RegExp(`^${goods[0]}`, 'i')] }
                : kind === 'inn'
                  ? { stay: true }
                  : {};
        const r = await B.shop(kind, want);
        B.note('trade', { where, kind, r: typeof r === 'object' ? 'shopped' : r, traded: g.karma.done.includes(`a:trade:${where}`) });
      }
    }
    return g.karma.done.includes(`a:trade:${where}`) ? 'traded' : 'no trade';
  };
  /** A dungeon's mouth entered and left by its own ladder (its deed, `d:dungeon`). Whether entered. */
  B.dungeonPeek = async (loc) => {
    await B.mend();
    if (!(await B.enterDungeon(loc))) return 'not entered';
    await B.dungeon([{ out: true, locs: [loc] }]);
    await B.toPrompt();
    return g.inDungeon ? 'still below' : 'entered';
  };
  /** A gem peered into (bought at the nearest guild where none is held). */
  B.peer = async () => {
    if (!g.s.gems) {
      const goods = g.data.exe.shops.guild.goods;
      for (const loc of shopsOf('guild').slice(0, 2)) {
        if (!(await B.into(loc))) continue;
        await B.shop('guild', { goods: [new RegExp(`^${goods[1]}`, 'i')] });
        if (g.s.gems) break;
      }
      if (g.town) await B.leave();
    }
    if (!g.s.gems) return 'no gem';
    await B.toPrompt();
    if (!(await B.cmd(/^Peer at a gem/))) return 'no peer';
    await B.drive(() => null, { max: 20 });
    await B.toPrompt();
    return 'peered';
  };
  /** The first camp: out in Britannia, off the horse, Hole up. */
  B.camp = async () => {
    await B.toPrompt();
    if (g.town) await B.leave();
    if (g.s.location !== 0 || B.ship()) return 'not here';
    if (B.onHorse()) await B.cmd(/^Dismount$/);
    await B.toPrompt();
    if (Math.floor(g.s.moves / 100) === g.s.lastCamp) await B.toNextHundred();
    await B.cmd(/^(Camp|Hole up)$/);
    await B.campWait();
    await B.toPrompt();
    return 'camped';
  };
  /**
   * Spells a first time (Spirituality's): each reagent first mixed (a spell with it, of the reagents held or sold), each
   * spell first cast that works at the prompt in Britannia (an aura, the winds; Heal where one is hurt). `mixes` and
   * `casts` the source ids open. What was done.
   */
  const CAST_HERE = ['Winds', 'Protection', 'Quickness', 'Jinx', 'Heal', 'View', 'Negate'];
  B.firstSpells = async ({ mixes = [], casts = [] } = {}) => {
    const out = [];
    const sold = [0, 1, 2, 3, 4, 5];
    const can = (sp) => recipeOf(sp).every((r) => sold.includes(r) || g.s.reagents[r] > 0);
    const plan = [];
    // A spell for each reagent not yet mixed, the fewest reagents first.
    for (const id of mixes) {
      const r = Number(id.slice(id.lastIndexOf(':') + 1));
      const sps = [...Array(26).keys()]
        .filter((sp) => recipeOf(sp).includes(r) && can(sp))
        .sort((a, b) => recipeOf(a).length - recipeOf(b).length);
      if (sps.length && !plan.some((sp) => recipeOf(sp).includes(r))) plan.push(sps[0]);
    }
    // The spells to cast that work here (Negate last: it bars the rest).
    const toCast = CAST_HERE.map((n) => B.spellIndex(n)).filter((sp) => sp >= 0 && casts.includes(`a:spell:${sp}`) && can(sp));
    for (const sp of toCast) if (!plan.includes(sp)) plan.push(sp);
    const need = {};
    for (const sp of plan) for (const r of recipeOf(sp)) if (sold.includes(r)) need[r] = (need[r] ?? 0) + 1;
    const lack = Object.entries(need)
      .map(([r, n]) => [Number(r), n - g.s.reagents[r]])
      .filter(([, n]) => n > 0);
    if (lack.length) {
      for (const loc of shopsOf('reagents')
        .filter((l) => l !== 14)
        .slice(0, 2)) {
        if (!(await B.into(loc))) continue;
        await B.shop('reagents', { each: lack });
        break;
      }
      if (g.town) await B.leave();
    }
    for (const sp of plan) {
      const name = g.data.exe.spellNames[sp];
      if (recipeOf(sp).some((r) => g.s.reagents[r] < 1)) continue;
      // Mixed again where a reagent of it is still to be mixed a first time (a mixture held already: the cheat's).
      const firstMix = recipeOf(sp).some((r) => mixes.includes(`a:mix:${r}`));
      if (g.s.mixtures[sp] < 1 || firstMix) await B.mix(name, 1);
      out.push(`mixed ${name}`);
    }
    if (g.town) await B.leave();
    for (const sp of toCast) {
      const name = g.data.exe.spellNames[sp];
      if (g.s.mixtures[sp] < 1) continue;
      if (/^Heal/i.test(name) && !g.s.members.slice(0, g.s.size).some((m) => m.status !== 'D' && m.hp < m.maxHp)) continue;
      // The magic waited for where the casters have too little (a turn a point).
      if (casterFor(sp) < 0) await B.pass(Math.min(60, g.data.exe.spellMp[sp] * 2));
      const target = /^Heal/i.test(name) ? g.s.members.findIndex((m, i) => i < g.s.size && m.status !== 'D' && m.hp < m.maxHp) : null;
      const ok = await B.cast(name, { dir: 'up', target });
      out.push(`cast ${name} ${ok}`);
    }
    return out;
  };
  /**
   * The task that would do source `s` (a source id of sources.ts): its key (one task may do several sources), what it
   * costs (rough moves) and how it is played - or null where the bot has no way to it (yet).
   */
  const taskFor = (s) => {
    const id = s.id;
    const far = (loc) => (loc ? worldFar(...B.square(loc)) : 0);
    const talk = (where, who) => ({
      key: `talk ${where}.${who}`,
      cost: 30 + far(where),
      run: () => B.talkAt(where, who),
    });
    // Words: a question's asker, or a lead's teller (the first of them).
    if (id.startsWith('w:')) return s.where && s.who ? talk(s.where, s.who) : null;
    const [kind, what] = [id.split(':')[1], id.slice(id.indexOf(':', 2) + 1)];
    if (id.startsWith('a:')) {
      // A dungeon taken to its deepest level (Valor's): only once the journal's Dungeons page says the party is ready -
      // as a player would wait, never a push the page warns off.
      if (kind === 'deepest') {
        const d = Number(what);
        return B.readyFor(d) ? { key: `deepest ${0x11 + d}`, cost: 2500 + far(0x11 + d), run: () => B.deepestAt(0x11 + d) } : null;
      }
      if (['alms', 'almsPromised', 'beggarHeard', 'prisoner'].includes(kind)) {
        const [where, who] = what.split('.').map(Number);
        return talk(where, who);
      }
      if (kind === 'vendor')
        return {
          key: `vendor ${s.where}`,
          cost: 60 + far(s.where),
          run: async () => (await B.into(s.where)) && B.shop('reagents', { cheapest: true }),
        };
      if (kind === 'trade') return { key: `trade ${s.where}`, cost: 60 + far(s.where), run: () => B.tradeAt(s.where) };
      if (kind === 'shrine') return shrineTask(Number(what));
      if (kind === 'hawkwind')
        return { key: 'hawkwind', cost: 40 + far(1), run: async () => (await B.into(1)) && (await B.toFloor(1)) && B.shop('hawkwind') };
      if (kind === 'lbHelp') return { key: 'lord british', cost: 40 + far(1), run: () => B.lordBritish() };
      if (kind === 'gate') {
        const to = Number(what);
        return { key: `gate ${to}`, cost: 300, run: async () => (g.town && (await B.leave()), B.gate(to)) };
      }
      if (kind === 'mix' || kind === 'spell') {
        const r = kind === 'mix' ? Number(what) : null;
        if (r !== null && r > 5 && !g.s.reagents[r]) return null; // nightshade and mandrake: found, never sold
        return { key: 'spells', cost: 150, run: () => B.firstSpells({ mixes: openIds('a:mix:'), casts: openIds('a:spell:') }) };
      }
      if (kind === 'peer') return { key: 'peer', cost: 120, run: () => B.peer() };
      if (kind === 'camp') return { key: 'camp', cost: 40, run: () => B.camp() };
      if (kind === 'bloodFirst')
        return {
          key: 'blood',
          cost: 60 + far(1),
          run: async () => {
            if (g.s.members[0].hp < 400) await B.lordBritish();
            return (await B.into(1)) && (await B.toFloor(1)) && B.bloodAt();
          },
        };
      // The last gold: a gift is 99 at most (talk.ts give), so only where the purse holds no more.
      if (kind === 'lastGold' && (g.s.gold < 1 || g.s.gold > 99)) return null;
      if (kind === 'lastGold')
        return {
          key: 'last gold',
          cost: 80 + far(6),
          run: async () => {
            if (!(await B.into(6))) return 'not reached';
            const b = B.people().find(([sl]) => beggar(sl));
            return b ? B.talkTo(b[0], { policy: lastGoldPolicy }) : 'no beggar';
          },
        };
      if (kind === 'healer') {
        // A companion healed by a healer, paid (the first): where one is hurt and the purse holds 200.
        const hurtOne = g.s.members.slice(1, g.s.size).some((m) => m.status !== 'D' && m.hp < m.maxHp);
        if (what !== 'heal' || !hurtOne || g.s.gold < 250) return null;
        return {
          key: 'healer',
          cost: 80 + far(6),
          run: async () => {
            for (const loc of shopsOf('healer').slice(0, 2))
              if ((await B.into(loc)) && typeof (await B.shop('healer')) === 'object') return 'healed';
            return 'no healer';
          },
        };
      }
      return null;
    }
    if (id.startsWith('d:')) {
      const v = Number(what);
      if (kind === 'town') return { key: `town ${s.where}`, cost: 30 + far(s.where), run: () => B.into(s.where) };
      if (kind === 'shrine' || kind === 'vision1' || kind === 'vision2') return shrineTask(v);
      if (kind === 'companion')
        return B.companions().some((c) => c.virtue === v && c.now)
          ? { key: `join ${5 + v}`, cost: 60 + far(5 + v), run: () => B.join(5 + v) }
          : null;
      if (kind === 'dungeon') {
        const loc = v === 7 ? 0x17 : 0x11 + v;
        return { key: `dungeon ${loc}`, cost: 250 + far(loc), run: () => B.dungeonPeek(loc) };
      }
      if (kind === 'thing') {
        if (what === 'book')
          return { key: 'book', cost: 200 + far(B.thingRows().find((r) => r.what === 'book')?.place ?? 0), run: () => B.searchAt('book') };
        if (what === 'bell') return { key: 'bell', cost: 1500, run: () => B.searchAt('bell') };
        return null;
      }
      if (kind === 'rune') {
        const row = B.runeRows()[v];
        return row && !row.held ? { key: `rune ${row.place}`, cost: 200 + far(row.place), run: () => B.findRune(row.place) } : null;
      }
      if (kind === 'stone' && v < 6) return { key: `stone ${0x11 + v}`, cost: 3000, run: () => B.stoneAt(0x11 + v) };
      return null;
    }
    return null;
  };
  const openIds = (prefix) =>
    kSources()
      .all.filter((s) => s.id.startsWith(prefix) && !g.karma.done.includes(s.id))
      .map((s) => s.id);
  /**
   * A meditation at virtue v's shrine for what it pays before the elevation: its first entry and cycle, and a vision not
   * yet seen (one cycle, then two). Its weariness (one meditation a hundred moves) weighed in the cost.
   */
  const shrineTask = (v) => {
    if (!(g.s.runes & (1 << v))) return null;
    if (v === 7 && !(g.s.items & (1 << 8)) && (B.log.hornTries ?? 0) >= 2) return null;
    const seen = visionsOf(v);
    const cycles = [1, 2, 3].find((c) => !seen.includes(c)) ?? 1;
    const at = v === 6 ? [B.gates()[4].x, B.gates()[4].y] : shrineSquare(v);
    const weary = g.s.lastMeditation === hundredNow() ? 100 : 0;
    return {
      key: `shrine ${v}`,
      cost: 120 + worldFar(...at) + weary + (v === 7 ? 400 : v === 6 ? 300 : 0),
      run: () => shrineVisit(v, cycles),
    };
  };
  /** Virtue v's shrine meditated `cycles` (Humility's horn fetched first). What came of it. */
  const shrineVisit = async (v, cycles) => {
    if (v === 7 && !(g.s.items & (1 << 8))) {
      B.log.hornTries = (B.log.hornTries ?? 0) + 1;
      if (!(await B.fetchHorn())) return 'no horn';
    }
    const r = await B.shrine(v, { cycles });
    await B.toPrompt();
    if (g.town) await B.leave();
    return r;
  };
  /** The action virtues' fights (Valor, Justice, Honor: victories, outlaws brought to justice, none fled) - the grind's. */
  const fightTask = (vs) => ({
    key: 'fights',
    cost: 400,
    run: () =>
      B.grind({
        until: () => vs.every((v) => g.karma.elevated[v] || !fightsHelp(B.reading(v))),
        max: 1500,
        keep: 'karma-fights',
      }),
  });
  /**
   * The tasks for every open source of the virtues `left` (indices), each weighed by the points it pays those virtues,
   * the best (points for the moves) first: { key, cost, value, ids, run }.
   */
  B.karmaTasks = (left = [...Array(VIRTUE_COUNT).keys()].filter((v) => !g.karma.elevated[v])) => {
    const tries = (B.log.karmaTries ??= {});
    const tasks = new Map();
    for (const v of left) {
      const r = B.reading(v);
      // A debt to atone at the virtue's own shrine (a wrong to put right is its asker's or vendor's: talk below).
      if (r.debt > 0.01 && Object.keys(g.karma.debt[v] ?? {}).some((k) => !g.karma.open.includes(k))) {
        const t = shrineTask(v);
        if (t) {
          const had = tasks.get(t.key) ?? { ...t, run: () => shrineVisit(v, 3), value: 0, ids: [] };
          had.value += 6;
          had.ids.push(`atone ${v}`);
          tasks.set(t.key, had);
        }
      }
      for (const s of B.karmaOpen(v)) {
        const t = taskFor(s);
        if (!t || (tries[t.key] ?? 0) >= 2) continue;
        const pts = s.pays.find(([pv]) => pv === v)[1] * (s.weight ?? 1);
        const had = tasks.get(t.key) ?? { ...t, value: 0, ids: [] };
        had.value += pts;
        if (!had.ids.includes(s.id)) had.ids.push(s.id);
        tasks.set(t.key, had);
      }
      // An action virtue's actions short of full: its fights.
      if (!K.sources.QUEST_VIRTUES.has(v) && fightsHelp(r) && (tries.fights ?? 0) < 6) {
        const t = fightTask(left.filter((x) => !K.sources.QUEST_VIRTUES.has(x)));
        const had = tasks.get(t.key) ?? { ...t, value: 0, ids: [] };
        had.value += Math.min(4, 40 * (1 - r.action.fill));
        had.ids.push(`actions ${v}`);
        tasks.set(t.key, had);
      }
    }
    return [...tasks.values()].sort((a, b) => b.value / b.cost - a.value / a.cost);
  };
  /**
   * Story's and Modern's virtues raised and elevated by what is still open to them (the hint button's list, read
   * through the game's model): each pass, a virtue at 99 is elevated at its shrine; else the task that does the most
   * open sources for the virtues still short, for the least travel, is played - talk (questions, leads, beggars,
   * prisoners), the shops (vendors, honest trades, Hawkwind, the blood), the shrines (first cycles, the visions,
   * atonement), the deeds (a town, a companion, a dungeon's mouth, the book), the firsts (gates, spells, a gem, a camp)
   * and fights for the action virtues. A task tried twice with nothing new is let be. A save kept at each elevation
   * (`<keep>-eighth-<v>`, for the karma report) and every few tasks. What stands at the end, by virtue.
   */
  B.karmaQuest = async ({ keep = 'karma', max = 160 } = {}) => {
    await kReady;
    await mods;
    const tries = (B.log.karmaTries ??= {});
    const steps = (B.log.karmaSteps ??= []);
    const short = () => [...Array(VIRTUE_COUNT).keys()].filter((v) => !g.karma.elevated[v]);
    for (let n = 0; n < max && alive(); n++) {
      await B.toPrompt();
      if (g.battle) await B.fight();
      const left = short();
      if (!left.length) break;
      // The dead raised by a healer (300 each): the purse filled first where it is short (Story's cheat, Modern's fights).
      const dead = g.s.members.slice(0, g.s.size).filter((m) => m.status === 'D').length;
      // One raising's at a time, the grind kept short (it raises the dead itself as the gold comes): the tasks go on.
      if (dead && g.s.gold < 300) await B.funds({ low: 300, want: 320, max: 1500, keep: `${keep}-funds` });
      await B.mend();
      await B.fed();
      // A virtue at 99: elevated at its shrine (three cycles), the nearest first.
      const ready = left.filter((v) => !eighth(v) && meter(v) === 99 && g.s.runes & (1 << v) && (tries[`eighth ${v}`] ?? 0) < 3);
      if (ready.length) {
        const at = (v) => (v === 6 ? [B.gates()[4].x, B.gates()[4].y] : shrineSquare(v));
        ready.sort((a, b) => worldFar(...at(a)) - worldFar(...at(b)));
        const v = ready[0];
        tries[`eighth ${v}`] = (tries[`eighth ${v}`] ?? 0) + 1;
        const r = await shrineVisit(v, 3);
        steps.push([g.s.moves, `eighth ${virtueNames()[v]}`, r]);
        B.note('karma eighth', { virtue: virtueNames()[v], r, elevated: g.karma.elevated[v] });
        if (g.karma.elevated[v]) {
          // Saved where it can be (not in a town or a fight), so the kept save is this elevation's, not an older one.
          for (let k = 0; k < 6 && !(await B.save()) && alive(); k++) {
            await B.toPrompt();
            if (g.battle) await B.fight();
            if (g.town) await B.leave();
            else await B.pass(1);
          }
          await B.keep(`${keep}-eighth-${v}`);
          await B.keepLog();
        }
        continue;
      }
      const tasks = B.karmaTasks(left);
      if (!tasks.length) {
        B.note('karma quest: nothing open the bot can do', { left: left.map((v) => virtueNames()[v]) });
        break;
      }
      const best = tasks[0];
      const before = g.karma.done.length + g.karma.forfeit.length;
      const was = meters();
      let r;
      try {
        r = await best.run();
      } catch (e) {
        r = `error: ${e.message}`;
      }
      await B.toPrompt();
      if (g.town) await B.leave();
      const gained = g.karma.done.length + g.karma.forfeit.length - before;
      const moved = meters().some((k, v) => k !== was[v]);
      // A task that did nothing new counts against it; one that did is tried again while open.
      tries[best.key] = gained || moved ? 0 : (tries[best.key] ?? 0) + 1;
      if (best.key === 'fights') tries.fights = (tries.fights ?? 0) + 1;
      const row = [
        g.s.moves,
        best.key,
        typeof r === 'object' ? JSON.stringify(r)?.slice(0, 80) : r,
        gained,
        best.ids.slice(0, 6).join(' '),
      ];
      steps.push(row);
      if (steps.length > 400) steps.splice(0, steps.length - 400);
      B.note('karma task', { task: best.key, r: row[2], gained, karma: meters().join(',') });
      if (n % 6 === 5) {
        await B.save();
        await B.keep(`${keep}-quest`);
        await B.keepLog();
      }
    }
    const out = B.karmaState();
    void B.post(`${keep}-state`, JSON.stringify(out, null, 1));
    B.note('karma quest done', { karma: meters().join(','), elevated: g.karma.elevated.join(',') });
    return out.map((x) => `${x.name} ${x.elevated ? 'Eighth' : x.meter}`);
  };
  /**
   * Gold for the virtues' buying (the reagents' honesty, justice and honor, the alms' compassion), in every mode: where
   * the purse holds under `low`, the grind's fights beside Lord British's castle (B.grind: auto combat, the chests
   * taken) till it holds `want`, so a full run never stalls on an empty purse (the owner's, 2026-11-28). A save kept
   * after. What the grind did, or null where the purse was enough.
   */
  B.funds = async ({ low = 40, want = 400, keep = 'funds', max = 6000 } = {}) => {
    if (g.s.gold >= low || !alive()) return null;
    B.note('funds', { gold: g.s.gold, want });
    if (B.playerCheats()) {
      for (let i = 0; i < 4 && g.s.gold < want; i++) await B.cheat(/^Gold \+500$/);
      B.note('funds done', { gold: g.s.gold, by: 'cheat' });
      return { gold: g.s.gold, by: 'cheat' };
    }
    if (g.town) await B.leave();
    const r = await B.grind({ until: () => g.s.gold >= want, max, keep });
    if (g.town) await B.leave();
    await B.save();
    await B.keep(keep);
    await B.keepLog();
    B.note('funds done', { gold: g.s.gold, r });
    return r;
  };
  /**
   * The grinds by the Cheats page (the owner's, 2026-11-28: "grind cheats"), on by default, so a full walkthrough never
   * stalls on one: the virtues the raise wants to 99 (Raise a virtue), the purse (Gold +500), Classic's valor and
   * levels (Raise a virtue's Valor, Raise every level). What is earned by play - the places, words, runes, stones,
   * the shrines' elevations, the companions, the end - is still played. False plays the grinds as before.
   */
  B.grindCheats = true;
  /** Each virtue of `want` short of 99 (and no Eighth) raised to 99 by the cheat, a save kept after. The karma after. */
  B.cheatVirtues = async (want, keep = 'raise') => {
    const names = virtueNames();
    for (const v of want) if (wants(v)) await B.cheat(/^Raise a virtue/, new RegExp(`^${names[v]}$`));
    B.note('virtues by cheat', { want, karma: meters() });
    await B.save();
    await B.keep(`${keep}-cheat`);
    await B.keepLog();
    return meters();
  };
  /** Classic's grind by the cheats: valor to 99, the levels till the Avatar's hit points are `maxHp`. What came of it. */
  B.cheatGrind = async ({ valor = 99, maxHp = 800, keep = 'grind' } = {}) => {
    if (g.options.rules === 'classic' && g.s.karma[2] !== 0 && g.s.karma[2] < valor)
      await B.cheat(/^Raise a virtue/, new RegExp(`^${virtueNames()[2]}$`));
    for (let i = 0; i < 8 && g.s.members[0].maxHp < maxHp; i++) {
      const hp = g.s.members[0].maxHp;
      await B.cheat(/^Raise every level$/);
      if (g.s.members[0].maxHp === hp) break; // the cheat not offered (the development tier off), or the top
    }
    const out = { valor: meter(2), maxHp: g.s.members[0].maxHp, by: 'cheat' };
    B.note('grind by cheat', out);
    await B.save();
    await B.keep(`${keep}-cheat`);
    return out;
  };
  // --- Classic's grind (1985's rules, Ruling-free: the port's own code read): valor is a coin a victory over an evil
  // foe (virtue.ts DEEDS.victory), a room in a dungeon none (roomCleared), and experience goes to the killer alone
  // (blows.ts giveXp), so the Avatar's own kills make the levels - 100 hit points a level, a level each doubling from
  // 100 (lordBritish.ts levelFor), raised by Lord British - and the join gate is the Avatar's hit points against the
  // party's size (talk.ts join: 100 * size + 100), so the eighth companion wants level 8 (6400). Blood is asked of an
  // Avatar of 400 or more (care.ts BLOOD_AT).
  /** The level the experience `xp` makes (lordBritish.ts levelFor: 100, 200, 400 ... to 8). */
  const levelOf = (xp) => {
    let level = 1;
    for (let at = 100; at <= xp && level < 8; at <<= 1) level++;
    return level;
  };
  /** Whether Lord British would raise the Avatar's level now (the experience is past the hit points' level). */
  const levelDue = () => levelOf(g.s.members[0].xp) * 100 > g.s.members[0].maxHp;
  /** Where Classic's full run ends its grind: valor 99 and the eighth companion's level (800 hit points). */
  B.grindTarget = { valor: 99, maxHp: 800 };
  /** A grassy square a few steps from Lord British's castle, on its land: where the grind waits for the creatures. */
  const grindSpot = (near = 3, far = 6) => {
    const [cx, cy] = B.square(1);
    const region = B.region(cx, cy);
    let best = null;
    for (let dy = -far; dy <= far; dy++)
      for (let dx = -far; dx <= far; dx++) {
        const [x, y] = [(cx + dx) & 0xff, (cy + dy) & 0xff];
        const d = Math.abs(dx) + Math.abs(dy);
        if (d < near || d > far || B.worldTile(g.world, x, y) !== 0x04 || B.region(x, y) !== region) continue;
        if (!best || d < best[2]) best = [x, y, d];
      }
    return best;
  };
  /**
   * Fights sought in Britannia beside Lord British's castle till `until()` (or `max` turns): turns passed on the grass
   * a few steps from its gate, the creatures that come fought (auto combat), their chests taken; Lord British seen
   * whenever a level is due or the party is under half, a healer for the poisoned and the dead; food bought where short.
   * A save kept every `every` turns. { turns, fights, valor, xp, maxHp }.
   */
  B.grind = async ({ until = () => false, max = 30000, keep = 'grind', every = 600 } = {}) => {
    await mods;
    const s = () => g.s;
    // Two spots: beside the gate, and a score of squares off - gone to by turns where the creatures leave the party be
    // (Britannia's four slots held by ones that never come; the window moved on clears them, wanderers.ts).
    const spots = [grindSpot(), grindSpot(18, 26)].filter(Boolean);
    let spot = spots[0];
    if (!spot) return 'no spot';
    const [f0, t0] = [B.log.fights, s().moves];
    let turns = 0;
    let lastKeep = s().moves;
    let noLevel = 0;
    let lbAfter = 0;
    let [lastFights, idle, hunted] = [B.log.fights, 0, 0];
    const home = B.region(spot[0], spot[1]);
    /** The nearest evil land creature in Britannia's slots on the castle's land, within 16 squares: [x, y] or null. */
    const prey = () => {
      const n = liveMonsters;
      let best = null;
      for (let i = 0; i < 8; i++) {
        const t = n.baseTile[i];
        if (t < 0x90 || notEvilFoe(t) || B.region(n.x[i], n.y[i]) !== home) continue;
        const d = wrapFar(n.x[i], n.y[i], s().x, s().y);
        if (d <= 16 && (!best || d < best[2])) best = [n.x[i], n.y[i], d];
      }
      return best;
    };
    B.note('grind', { spot, valor: meter(2), xp: s().members[0].xp });
    while (turns < max && alive() && !until()) {
      await B.toPrompt();
      const mem = s().members.slice(0, s().size);
      // The dead are gone to a healer for only with a raising's gold (300): broke, the fights go on to earn it (Modern
      // takes no Gold cheat - a grind for gold with two dead went to Lord British and back for ever).
      const deadPaid = mem.some((m) => m.status === 'D') && s().gold >= 300;
      if (levelDue() || deadPaid || mem.some((m) => m.status !== 'D' && m.hp < m.maxHp * 0.5)) {
        if (deadPaid || mem.some((m) => m.status === 'P')) await B.mend();
        const hp0 = s().members[0].maxHp;
        // Lord British not reached a while ago (his floor's way shut): the grind goes on, resting outside, a while.
        if (s().moves < lbAfter && !deadPaid) {
          if (g.town) await B.leave();
          if (!(await B.rest(0.5))) await B.pass(1);
          turns++;
          continue;
        }
        const met = await B.lordBritish();
        if (met !== 'talked') {
          lbAfter = s().moves + 150;
          B.note('grind: no audience', { met });
        }
        if (g.town) await B.leave();
        // A level due that his audience never gives: noted, and the grind goes on without it.
        if (levelDue() && s().members[0].maxHp === hp0 && ++noLevel >= 3) {
          B.note('no level', { xp: s().members[0].xp, maxHp: hp0 });
          return 'no level';
        }
        continue;
      }
      // Food bought only with the gold for it (B.mend's provision: over 60), else the fights go on to earn it - a
      // grind for gold (B.funds) never caught asking a shop for what the purse cannot pay.
      if (mem.some((m) => m.status === 'P') || (s().food < 3000 && s().gold > 60)) {
        await B.mend({ below: 0.5 });
        if (g.town) await B.leave();
        turns++; // counted, so a cure the purse cannot pay ends in `max` rather than for ever
        continue;
      }
      if (g.town) {
        await B.leave();
        continue;
      }
      // Creatures that never come (slots held by ones wandering, or walled off): the nearest evil one on this land
      // gone to and attacked (an evil foe costs no virtue), once the creatures have let the party be a while.
      if (B.log.fights !== lastFights) [lastFights, idle] = [B.log.fights, 0];
      const foe = idle > 12 ? prey() : null;
      if (!foe && idle > 60 && spots.length > 1) {
        spot = spot === spots[0] ? spots[1] : spots[0];
        idle = 0;
        B.note('grind moved', { spot });
      }
      if (foe) {
        const d = DIRS.find(([, dx, dy]) => ((s().x + dx) & 0xff) === foe[0] && ((s().y + dy) & 0xff) === foe[1]);
        if (d && (await B.cmd(new RegExp(`^Attack \\(${DIR_WORD[d[0]]}\\)$`)))) await B.toPrompt(20000);
        else {
          await B.closeMenus();
          const way = B.path(foe[0], foe[1], { near: true });
          if (way?.length) await B.step(way[0]);
          else await B.pass(1);
        }
        hunted++;
      } else if (s().x !== spot[0] || s().y !== spot[1]) {
        if (!(await B.walk(spot[0], spot[1], { budget: 60 }))) await B.pass(1);
      } else await B.pass(1);
      idle++;
      turns++;
      if (s().moves - lastKeep >= every && !g.battle && !g.town) {
        lastKeep = s().moves;
        await B.save();
        // A save each three thousand moves kept under its own name (a stall's save before it, to go back to).
        await B.keep(`${keep}-${Math.floor(s().moves / 3000)}`);
        await B.keepLog(`${keep}-log`);
        B.note('grinding', { hunted, fights: B.log.fights - f0, valor: meter(2), xp: s().members[0].xp, maxHp: s().members[0].maxHp });
      }
    }
    const out = {
      turns: s().moves - t0,
      fights: B.log.fights - f0,
      valor: meter(2),
      xp: s().members[0].xp,
      maxHp: s().members[0].maxHp,
    };
    B.note('grind done', out);
    return out;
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
      const had = (B.log.eighthLog ?? []).find(([mv, vv]) => vv === v && mv >= since)?.[0] ?? null;
      out[name] = {
        from: rows[0]?.[2] ?? meter(v),
        first,
        at99,
        eighth: had,
        moves: first !== null && at99 !== null ? at99 - first : null,
      };
    });
    return out;
  };

  // --- Things and below (plan 12d): means, the ship kept, Search's things by their moons, the balloon by the wind,
  // the dungeons in the first person.
  /** A fight's step that went nowhere ("Blocked!", which takes no turn): the member, square and key, its turn passed next. */
  let pressBlocked = null;
  const press = async (name, ms = 3000) => {
    await B.ready(ms);
    const b = g.battle;
    const who = b?.turn;
    const at = b && who >= 0 ? b.party[who] : null;
    const key = at ? `${who},${at.x},${at.y},${name}` : null;
    // The same step from the same square already blocked this turn (a room's walk out pressing into a wall on every
    // turn, Despise in the full run of 2026-12-12): the turn passed.
    if (key && key === pressBlocked) {
      pressBlocked = null;
      await B.passTurn();
      B.observe();
      return;
    }
    B.key(name);
    await sleep(40);
    await B.ready(ms);
    if (key) {
      const now = g.battle?.party[g.battle.turn];
      pressBlocked = g.battle && g.battle.turn === who && now && now.x === at.x && now.y === at.y ? key : null;
    }
    B.observe();
  };
  /** Bit `b` of the party's things (search.ts ITEM). */
  const holds = (b) => (g.s.items & (1 << b)) !== 0;
  const ITEMS = { skull: 0, castSkull: 1, candle: 2, book: 3, bell: 4, keyC: 5, keyL: 6, keyT: 7, horn: 8, wheel: 9 };
  /** The places (1-16) with a shop of `kind` the party can reach by foot or gate (by sea aboard), the nearest first. */
  const shopsOf = (kind) => {
    const from = g.town ? B.square(g.s.location) : [g.s.x, g.s.y];
    const here = B.region(...from);
    const aboard = B.ship();
    const reach = (loc) => {
      const r = B.region(...B.square(loc));
      return aboard || r === here || r < 0 || B.gateRoute(here, r) !== null;
    };
    const at = g.data.exe.shops[kind].byPlace.map((h, i) => (h ? i + 1 : 0)).filter((l) => l && reach(l));
    return at.sort((a, b) => worldFar(...B.square(a)) - worldFar(...B.square(b)));
  };
  /**
   * The party's means kept: food to `food` rations (packs of 25, as the purse allows past a reserve of `reserve`
   * gold), torches and keys to `torches` and `keys` at the nearest guild. What was bought.
   */
  B.provision = async ({ food = 600, torches = 12, keys = 8, reserve = 150, cures = 0, ranged = 0 } = {}) => {
    const out = {};
    const s = liveS;
    // Cure mixed ahead (`cures` of them): Modern's poison stops at one hit point, but nothing mends while it lasts.
    if (cures && s.mixtures[B.spellIndex('Cure')] < cures / 2 && s.gold > reserve + 100) out.cure = await B.readySpell('Cure', cures);
    // With the grind cheats, food by the cheat alone (the owner's: the grocer is a sink of gold, nothing to test).
    if (B.playerCheats()) {
      for (let i = 0; i < 12 && s.food < food * 100 && !g.battle; i++) await B.cheat(/^Food \+100$/);
      out.food = { cheat: Math.floor(s.food / 100) };
    }
    const packs = B.playerCheats() ? 0 : Math.min(99, Math.ceil((food * 100 - s.food) / 2500));
    // The nearest grocer's, the next where its merchant is not met across the counter.
    for (const loc of packs > 0 && s.gold > reserve ? shopsOf('food').slice(0, 3) : []) {
      if (!(await B.into(loc))) continue;
      const price = g.data.exe.shops.food.prices[g.data.exe.shops.food.byPlace[loc - 1] - 1] ?? 25;
      const n = Math.max(1, Math.min(packs, Math.floor((s.gold - reserve) / price)));
      out.food = await B.shop('food', { packs: n });
      if (typeof out.food === 'object') break;
    }
    const goods = g.data.exe.shops.guild.goods;
    const want = [];
    for (let k = 0; k < 4 && s.torches + k * 5 < torches; k++) want.push(new RegExp(`^${goods[0]}`, 'i'));
    if (s.keys < keys) want.push(new RegExp(`^${goods[2]}`, 'i'));
    // Ranged weapons in the stock for fights whose foes no sword reaches (a serpent off the rail): `ranged` of the kind
    // most of the party may ready, bought where a weaponsmith sells it.
    const R = g.data.exe.weaponRanged;
    const rangedHeld = [3, 7, 8, 11, 13, 14].reduce((n, w) => n + s.weapons[w], 0);
    if (ranged && rangedHeld < ranged && s.gold > reserve + 200) {
      const members = s.members.slice(0, s.size);
      const kinds = [8, 7, 3]
        .filter((w) => R[w])
        .map((w) => [w, members.filter((m) => (0x80 >> m.cls) & g.data.exe.weaponClasses[w]).length]);
      kinds.sort((a, b) => b[1] - a[1]);
      for (const loc of shopsOf('weapons').slice(0, 2)) {
        if (!(await B.into(loc))) continue;
        out.ranged = await B.shop('weapons', {
          buy: new RegExp(`^${g.data.exe.weaponNames[kinds[0][0]]}`),
          n: ranged - rangedHeld,
          ready: -1,
        });
        if ([3, 7, 8, 11, 13, 14].reduce((n, w) => n + s.weapons[w], 0) > rangedHeld) break;
      }
    }
    for (const loc of want.length && s.gold > reserve ? shopsOf('guild').slice(0, 2) : []) {
      if (!(await B.into(loc))) continue;
      out.guild = await B.shop('guild', { goods: want });
      if (typeof out.guild === 'object') break;
    }
    if (g.town) await B.leave();
    B.note('provisioned', { food: Math.floor(s.food / 100), torches: s.torches, keys: s.keys, gold: s.gold, out });
    return out;
  };
  /** Every member's weapon (`kind` 'weapon') or armour readied to number `w` where the party has it: the menus. */
  B.readyAll = async (kind, w) => {
    const names = kind === 'weapon' ? g.data.exe.weaponNames : g.data.exe.armourNames;
    const done = [];
    for (let i = 0; i < g.s.size && alive(); i++) {
      const m = g.s.members[i];
      if ((kind === 'weapon' ? m.weapon : m.armour) === w) continue;
      await B.toPrompt();
      if (!(await B.cmd(kind === 'weapon' ? /^Ready weapon$/ : /^Wear armour$/))) continue;
      await B.drive(
        (menu, st) => {
          if (menu.title === 'Who') return st.who ? null : ((st.who = true), i);
          const at = menu.labels.findIndex((l) => l.startsWith(names[w]));
          return at >= 0 && !st.picked ? ((st.picked = true), at) : null;
        },
        { max: 40 },
      );
      if ((kind === 'weapon' ? m.weapon : m.armour) === w) done.push(m.name);
    }
    B.note('readied', { kind, w, done });
    return done;
  };

  // The ship kept (Ruling 1).
  /** Where the party's ship lies (aboard: under the party), kept in the log. */
  const markShip = () => {
    if (B.ship()) B.log.ship = [g.s.x, g.s.y];
  };
  /**
   * To (x, y) by ship: aboard the nearest one (hunted where none can be reached), sailed there - the way kept two squares
   * off whirlpools and twisters (bot.path) - hove to where the hull is low and no foe is near. Whether there aboard.
   */
  B.sailTo = async (x, y) => {
    await B.toPrompt();
    if (g.town) await B.leave();
    // A ship whose water never reaches (x, y) left: ashore first.
    if (B.ship() && !shipServes(g.s.x, g.s.y, x, y) && !(await B.ashore())) return false;
    if (!B.ship()) {
      const reach = B.shipsFor(x, y).some(([sx, sy]) => walkableTo(sx, sy));
      if (!reach) {
        // To the ship's land first, where one lies by a shore of another land (a ride), or ferried there.
        const side = shipShore(B.region(g.s.x, g.s.y), x, y);
        if (side) await B.travel(...side, { hunt: false });
        else if (await B.ferry(x, y)) {
          const again = shipShore(B.region(g.s.x, g.s.y), x, y);
          if (again) await B.travel(...again, { hunt: false });
        }
      }
      if (!(await B.toShip(x, y)) && !(await B.huntShip())) return false;
    }
    if (!shipServes(g.s.x, g.s.y, x, y)) return false;
    markShip();
    for (let k = 0; k < 6 && alive(); k++) {
      if (g.s.x === x && g.s.y === y) break;
      // Mended first (a healer by a shore: the ship goes there too).
      if (k === 0 && !mending) {
        await mendFirst();
        if (g.town) await B.leave();
        if (!B.ship() && !(await B.toShip(x, y))) return false;
      }
      await B.heaveTo();
      if (!(await B.walk(x, y, { budget: 1500 }))) continue;
    }
    markShip();
    return B.ship() && g.s.x === x && g.s.y === y;
  };
  /** Aboard with the hull under 30 and no creature within eight: turns passed till it mends to 45 (C_1C53: one in four). */
  B.heaveTo = async () => {
    const near = () => {
      const n = liveMonsters;
      for (let i = 0; i < 8; i++) if (n.baseTile[i] && wrapFar(n.x[i], n.y[i], g.s.x, g.s.y) <= 8) return true;
      return false;
    };
    if (!B.ship() || g.s.hull >= 30) return false;
    B.note('heave to', { hull: g.s.hull });
    await B.waitUntil(() => !B.ship() || g.s.hull >= 45 || near(), 300);
    return true;
  };
  /** The wheel mounted (Use, aboard a whole ship): the hull 99. Whether it was. */
  B.mountWheel = async () => {
    if (!holds(ITEMS.wheel) || !B.ship() || g.s.hull !== 50) return false;
    await B.use(/^Wheel/i);
    B.note('wheel', { hull: g.s.hull });
    return g.s.hull === 99;
  };

  // Search's things (Ruling 6, 7).
  /** Search's table (D_2920) with what each needs and whether it is had: [{ what, place, x, y, moons, avatar, held }]. */
  B.thingRows = () => {
    const s = liveS;
    const avatar = [0, 1, 2, 3, 4, 5, 6, 7].every(eighth);
    const bit = { bell: 4, book: 3, candle: 2, horn: 8, wheel: 9, skull: 0 };
    return g.data.exe.items.search.finds
      .filter((f) => f.what !== 'rune')
      .map((f) => ({
        ...f,
        moons: ['mandrake', 'nightshade', 'skull', 'blackStone'].includes(f.what),
        avatar: f.what === 'mysticArmour' || f.what === 'mysticWeapons',
        held:
          f.what in bit
            ? holds(bit[f.what]) || (f.what === 'skull' && holds(ITEMS.castSkull))
            : f.what === 'blackStone'
              ? (s.stones & 0x80) !== 0
              : f.what === 'whiteStone'
                ? (s.stones & 0x40) !== 0
                : f.what === 'mysticArmour'
                  ? s.armours[7] > 0 || s.members.slice(0, s.size).some((m) => m.armour === 7)
                  : f.what === 'mysticWeapons'
                    ? s.weapons[15] > 0 || s.members.slice(0, s.size).some((m) => m.weapon === 15)
                    : (B.log.found ?? []).includes(`${f.what}.${f.place}.${f.x}.${f.y}`),
        avatarNow: avatar,
      }));
  };
  /** Both moons new (phase 0: search.ts newMoons) - passed turns in Britannia, out of any place, till they are. */
  B.newMoons = async () => {
    const m = () => U.play?.moons;
    const now = () => m() && m().trammelPhase === 0 && m().feluccaPhase === 0;
    if (now()) return true;
    if (g.town) await B.leave();
    const ahead = B.moonsAhead(8192).findIndex((x) => x.tp === 0 && x.fp === 0);
    B.note('new moons', { wait: ahead });
    if (ahead < 0) return false;
    return B.waitUntil(now, ahead + 64);
  };
  /**
   * The thing of Search's table `what` (its first row not had: `at` for another) searched for: to its square - by ship
   * for one on the water, into its place for one there (a locked door jimmied with a key on the way) - the new moons
   * waited for where they matter, Search. Whether found (the bit, the stone, the arms, or the find logged).
   */
  B.searchAt = async (what, { at = 0 } = {}) => {
    await mods;
    const rows = B.thingRows().filter((r) => r.what === what);
    const row = rows[at] ?? rows[0];
    if (!row) return false;
    if (row.held && !['mandrake', 'nightshade', 'telescope'].includes(what)) return true;
    await B.mend();
    const water = row.place === 0 && g.data.world[row.y * 256 + row.x] < 0x02;
    if (row.place) {
      if (!(await B.into(row.place))) return false;
      if (!(await B.walk(row.x, row.y, { budget: 800 }))) return false;
    } else if (water) {
      if (!(await B.sailTo(row.x, row.y))) return false;
    } else if (!(await B.travel(row.x, row.y))) return false;
    if (row.moons) {
      const [x, y] = [g.s.x, g.s.y];
      if (!(await B.newMoons())) return false;
      // A step aside while waiting (a fight's field) put right.
      if (g.s.x !== x || g.s.y !== y) await B.walk(x, y, { budget: 100 });
    }
    await B.moment(`find-${what}`);
    const before = JSON.stringify([g.s.items, g.s.stones, g.s.reagents, g.s.weapons[15], g.s.armours[7]]);
    if (what === 'telescope') {
      await B.toPrompt();
      await B.cmd(/^Search$/);
      // The knob: A (the castle), the vision paged through.
      await B.drive((m) => (m.labels[0] === 'A' ? 0 : null), { max: 40 });
    } else await B.search();
    // A reagent's tier is the moves' sixteens (search.ts reagentReady: moves & 0xF0), and the moons come round new
    // every 512 moves - the same sixteens each time. Classic holds one tier for both (lastFound): one found at a
    // window's start bars the other's at every later start (plan 12d's mandrake, twice "Nothing Here!" after the
    // nightshade); Story and Modern hold each its own (virtue.found, the owner's ruling after 12d). The next sixteen of
    // the same window tried.
    const sameTier = () => JSON.stringify([g.s.reagents]) === JSON.stringify([JSON.parse(before)[2]]);
    const lastTier = () => (g.options.rules === 'classic' ? g.s.lastFound : g.virtue.found[what === 'mandrake' ? 1 : 0]);
    if ((what === 'mandrake' || what === 'nightshade') && sameTier() && (g.s.moves & 0xf0) === lastTier()) {
      const [x, y] = [g.s.x, g.s.y];
      const tier = g.s.moves & 0xf0;
      await B.waitUntil(() => (g.s.moves & 0xf0) !== tier, 20);
      if (g.s.x !== x || g.s.y !== y) await B.walk(x, y, { budget: 40 });
      if (U.play?.moons?.trammelPhase === 0 && U.play.moons.feluccaPhase === 0) await B.search();
    }
    const found = JSON.stringify([g.s.items, g.s.stones, g.s.reagents, g.s.weapons[15], g.s.armours[7]]) !== before || what === 'telescope';
    if (found) (B.log.found ??= []).push(`${what}.${row.place}.${row.x}.${row.y}`);
    B.note(found ? 'found' : 'not found', { what, at: [row.place, row.x, row.y] });
    return found;
  };
  /** The Abyss's mouth (abyss.ts ABYSS_MOUTH), where the skull is cast in (use.ts): the only square the bot uses it on. */
  const MOUTH = [0xe9, 0xe9];
  /**
   * The skull cast into the Abyss (Ruling 6): to the mouth's square, Use, the skull - refused anywhere else, where it
   * would be held aloft and every virtue lose 5 (an Eighth). Whether it was cast.
   */
  B.castSkull = async () => {
    if (!holds(ITEMS.skull)) return holds(ITEMS.castSkull);
    // By the inlet's fleet's run, as bot.openAbyss (a plain voyage into the inlet meets the fleet's broadsides and is
    // given up), then on to the mouth.
    if (g.town) await B.leave();
    if (B.region(g.s.x, g.s.y) !== B.region(...MOUTH)) {
      await endReady;
      if (!(await B.runFleet())) return false;
    }
    if (!(await B.travel(...MOUTH))) return false;
    await B.toPrompt();
    if (g.s.location !== 0 || g.s.x !== MOUTH[0] || g.s.y !== MOUTH[1]) return false;
    await B.moment('quest-skull-cast');
    // At the mouth the line is the skull's word alone (held aloft elsewhere it is marked "!": use.ts held).
    await B.use(/^Skull$/i);
    B.note(holds(ITEMS.castSkull) ? 'skull cast' : 'skull not cast');
    return holds(ITEMS.castSkull);
  };

  // The balloon (Ruling 3).
  const BALLOON = 0x18;
  const GRASS = 0x04;
  /** Whether a chest lies within `far` squares of the party in Britannia. */
  const chestsNear = (far) => {
    const n = liveMonsters;
    for (let i = 8; i < 32; i++) if (n.baseTile[i] === 0x3c && wrapFar(n.x[i], n.y[i], g.s.x, g.s.y) <= far) return true;
    return false;
  };
  /** The balloon in Britannia's table: [x, y] or null. */
  B.balloonAt = () => {
    const n = g.s.location === 0 ? g.monsters : g.outMonsters;
    for (let i = 0; i < 32; i++) if (n.baseTile[i] === BALLOON) return [n.x[i], n.y[i]];
    return null;
  };
  const aboardBalloon = () => g.s.transport === BALLOON;
  /** Each poisoned member cured by Cure where a mixture and a caster are (no healer's gold). How many. */
  /** Each dead member raised by Resurrect (Cast, the caster with the most magic, the member) while mixtures and magic last. How many. */
  B.raiseAll = async () => {
    const sp = B.spellIndex('Resurrect');
    let n = 0;
    for (let i = 0; i < g.s.size && alive(); i++)
      if (g.s.members[i].status === 'D' && g.s.mixtures[sp] > 0 && casterFor(sp) >= 0) {
        await B.toPrompt();
        if ((await B.cast('Resurrect', { target: i })) && g.s.members[i].status !== 'D') n++;
      }
    if (n) B.note('raised below', { n, hp: g.s.members.slice(0, g.s.size).map((x) => `${x.hp}${x.status}`) });
    return n;
  };
  B.cureAll = async () => {
    const sp = B.spellIndex('Cure');
    let n = 0;
    for (let i = 0; i < g.s.size && alive(); i++)
      if (g.s.members[i].status === 'P' && g.s.mixtures[sp] > 0 && casterFor(sp) >= 0) {
        await B.toPrompt();
        if (await B.cast('Cure', { target: i })) n++;
      }
    return n;
  };
  /** Aboard the balloon (walked to, Board). Whether aboard. */
  B.toBalloon = async () => {
    for (let tries = 0; tries < 4 && alive(); tries++) {
      await B.toPrompt();
      if (aboardBalloon()) return true;
      const at = B.balloonAt();
      if (!at) return false;
      if (B.onHorse()) await B.cmd(/^Dismount$/);
      if (!(await B.walk(at[0], at[1], { budget: 2000 }))) continue;
      // A chest on the balloon's square is what Board would find first (the things' topmost): taken first.
      await B.loot(0);
      await B.cmd(/^Board$/);
    }
    await B.toPrompt();
    return aboardBalloon();
  };
  /**
   * The balloon flown by the wind (move.ts drift: wind 0 east, 1 south, 2 west, 3 north; it turns a quarter one turn
   * in 64) toward (tx, ty): aloft while the wind brings it nearer on an axis still to go, landed on grass when it does
   * not, waiting there for a better wind - till `arrive(x, y)` (the square itself by default: Search works aloft). Each
   * turn a pass. Whether it arrived; `land` lands it there (grass).
   */
  B.fly = async (tx, ty, { arrive = (x, y) => x === tx && y === ty, land = false, max = 12000 } = {}) => {
    if (!(await B.toBalloon())) return false;
    const s = liveS;
    const t0 = s.moves;
    B.note('fly', { from: [s.x, s.y], to: [tx, ty] });
    for (let k = 0; k < max && alive(); k++) {
      await B.toPrompt();
      if (!aboardBalloon() || g.s.location !== 0) return false;
      const here = B.worldTile(g.world, s.x, s.y);
      if (arrive(s.x, s.y)) {
        if (land && s.flying && here === GRASS) await B.cmd(/^Land balloon$/);
        B.note('flown', { at: [s.x, s.y], turns: s.moves - t0 });
        return true;
      }
      const wind = U.play.wind;
      const [ex, ey] = [signed8(tx - s.x), signed8(ty - s.y)];
      const useful = (wind === 0 && ex > 0) || (wind === 2 && ex < 0) || (wind === 1 && ey > 0) || (wind === 3 && ey < 0);
      if (s.flying && !useful && here === GRASS) await B.cmd(/^Land balloon$/);
      else if (!s.flying && useful) await B.cmd(/^(Klimb|Climb)$/);
      else if (!s.flying && chestsNear(3)) {
        // Landed among the chests the fights leave: taken, that they never fill the things' slots and the balloon's
        // with it (combat.ts freeSlot: all full, a random thing's taken).
        await B.cmd(/^(X-it|Disembark)$/);
        await B.toPrompt();
        await B.loot(3);
        await B.toBalloon();
      } else if (!s.flying && (await B.patched({ under: 2 }))) {
        // Landed and hurt, patched by the cheat where it may be (bot.patched) rather than camped: a camp in the wilds is
        // ambushed asleep, and Classic's run lost seven of eight so on its way to Cove (2026-12-07).
      } else if (
        !s.flying &&
        s.members.slice(0, s.size).some((m) => m.status !== 'D' && m.hp < m.maxHp / 2) &&
        Math.floor(s.moves / 100) !== s.lastCamp
      ) {
        // Landed and hurt, waiting for the wind: off the balloon to camp (Hole up), the poisoned cured, aboard again.
        await B.cmd(/^(X-it|Disembark)$/);
        await B.toPrompt();
        await B.cureAll();
        await B.rest(0.5);
        await B.toBalloon();
      } else await B.pass(1);
    }
    return false;
  };
  /** Down Lord British's castle's ladder on its first floor's second row (0x1C) into Hythloth. Whether below. */
  const intoHythloth = async () => {
    if (!(await B.into(1))) return false;
    await B.toFloor(1);
    let at = null;
    for (let x = 0; x < 32 && !at; x++) if (g.town.map[2 * 32 + x] === 0x1c) at = [x, 2];
    if (!at || !(await B.walk(at[0], at[1], { budget: 400 }))) return false;
    await B.cmd(/^Descend$/);
    await B.toPrompt(3000);
    return g.inDungeon;
  };
  /**
   * The balloon had: Hythloth crossed from Lord British's castle's ladder (dungeon.ts intoHythloth) - down to its
   * deepest level and up again, as its maps are made - and left by its own mouth, in a valley the mountains close,
   * where the balloon waits (town.ts leave). Whether aboard.
   */
  B.balloon = async () => {
    if (B.balloonAt() && (await B.toBalloon())) return true;
    await B.mend();
    await B.readySpell('Dispel', 8);
    if (!(await intoHythloth())) return false;
    const r = await B.dungeon([{ out: true, loc: 0x17 }]);
    B.note('balloon', { r, at: B.balloonAt() });
    return B.toBalloon();
  };
  /** The white stone: the balloon flown over its square amid the mountains (Search's table), Search aloft. */
  B.whiteStone = async () => {
    await B.moment('quest-white-stone');
    if (g.s.stones & 0x40) return true;
    const row = B.thingRows().find((r) => r.what === 'whiteStone');
    if (!(await B.balloon())) return false;
    if (!(await B.fly(row.x, row.y))) return false;
    await B.search();
    B.note(g.s.stones & 0x40 ? 'white stone' : 'no white stone');
    // Down on grass of the castle's land and off the balloon, or on to Cove where its candle is still wanted.
    if (holds(ITEMS.candle)) await B.alight();
    return (g.s.stones & 0x40) !== 0;
  };
  /** Aboard the balloon: flown to grass of the land of Lord British's castle, landed, and left (X-it). Whether on foot. */
  B.alight = async () => {
    if (!aboardBalloon()) return true;
    const main = B.region(...B.square(1));
    const [lx, ly] = B.square(6);
    if (!(await B.fly(lx, ly, { arrive: (x, y) => B.region(x, y) === main && B.worldTile(g.world, x, y) === GRASS, land: true })))
      return false;
    await B.toPrompt();
    if (g.s.flying) await B.cmd(/^Land balloon$/);
    await B.cmd(/^(X-it|Disembark)$/);
    await B.toPrompt();
    return !aboardBalloon();
  };
  /**
   * Cove's candle by the balloon (Ruling 3): flown to grass of Cove's land, landed, X-it, Cove entered and its candle
   * searched for, back aboard, and flown to grass of the land of Lord British's castle, landed and left. Whether held.
   */
  B.cove = async () => {
    await B.moment('quest-cove-candle');
    if (holds(ITEMS.candle)) return true;
    if (!(await B.toBalloon()) && !(await B.balloon())) return false;
    const [cx, cy] = B.square(16);
    const isle = B.region(cx, cy);
    const grassOf = (r) => (x, y) => B.region(x, y) === r && B.worldTile(g.world, x, y) === GRASS;
    if (!(await B.fly(cx, cy, { arrive: grassOf(isle), land: true }))) return false;
    await B.cmd(/^(X-it|Disembark)$/);
    await B.toPrompt();
    const got = await B.searchAt('candle');
    if (g.town) await B.leave();
    if (!(await B.toBalloon())) return got;
    const [lx, ly] = B.square(6);
    const main = B.region(...B.square(1));
    if (await B.fly(lx, ly, { arrive: grassOf(main), land: true })) {
      await B.cmd(/^(X-it|Disembark)$/);
      await B.toPrompt();
    }
    return got;
  };
  /** The black stone: gate 0's square (Search's table) at the new moons, where the gate stands open onto itself. */
  B.blackStone = async () => {
    await B.moment('quest-black-stone');
    if (g.s.stones & 0x80) return true;
    return B.searchAt('blackStone');
  };

  // Below ground (Ruling 5): the dungeons in the first person.
  let dmods = null;
  const dReady = Promise.all([
    import('/tests/u4/dungeonWalk.ts'),
    import('/src/u4/data/dungeons.ts'),
    import('/src/u4/game/dungeon.ts'),
    import('/src/u4/game/levelMap.ts'),
    import('/src/u4/game/search.ts'),
    import('/src/u4/game/combat.ts'),
  ]).then(([walk, files, dungeon, levelMap, search, combat]) => (dmods = { walk, files, dungeon, levelMap, search, combat }));
  let dfiles = null;
  const dungeonFiles = () =>
    (dfiles ??= new Map(dmods.dungeon.DUNGEON_FILES.map((n, i) => [0x11 + i, dmods.files.readDungeon(g.data.files.get(`${n}.DNG`))])));
  /** The level `z` of dungeon `loc`: as it stands where the party is, else its file's. */
  const dLevel = (loc, z) => (loc === g.s.location && g.dungeon ? g.dungeon.levels[z] : dungeonFiles().get(loc).levels[z]);
  /** A place in the walk: [loc, z, x, y, f] - a cell (f -1), or a room's cell come into going f (dungeonWalk.ts). */
  const dLand = (loc, z, x, y, f) => ((dLevel(loc, z)[y * 8 + x] & 0xf0) === 0xd0 ? [loc, z, x, y, f] : [loc, z, x, y, -1]);
  const dMoves = ([loc, z, x, y, f]) => {
    const D = dmods.dungeon;
    if (f >= 0)
      // Its energy fields a way only for a party that can Dispel them (plan 12e: the Abyss's rooms used up the mixtures).
      return dmods.walk
        .roomExits(dungeonFiles(), loc, z, x, y, f, g.s.size, canDispel())
        .filter(([, side]) => !roomBarred.has(`${loc},${z},${x},${y},${side}`))
        .map(([to, side]) => {
          const [nx, ny] = D.stepFrom(x, y, side);
          return [side, dLand(to, z, nx, ny, side)];
        });
    const out = [];
    const c = dLevel(loc, z)[y * 8 + x];
    for (let d = 0; d < 4; d++) {
      const [nx, ny] = D.stepFrom(x, y, d);
      const n = dLevel(loc, z)[ny * 8 + nx];
      // An energy field (0xA1) a way only for a party that can Dispel it.
      if (D.canAdvance(n) || (n === 0xa1 && canDispel())) out.push([d, dLand(loc, z, nx, ny, d)]);
    }
    if (D.ladderUp(c) && z > 0) out.push(['up', [loc, z - 1, x, y, -1]]);
    if (D.ladderUp(c) && z === 0) out.push(['out', [0, -1, loc, 0, -1]]);
    if (D.ladderDown(c) && z < 7) out.push(['down', [loc, z + 1, x, y, -1]]);
    return out;
  };
  /**
   * A room's sides the party could not get out by as the field stood (a stalled room left by another: bot.roomFight),
   * `loc,z,x,y,side`: no way in the walk's plans after.
   */
  const roomBarred = new Set();
  /** Times the bars were lifted on a level (`loc,z`), the planner finding no way with them. */
  const barsLifted = {};
  /** Whether Dispel can be cast now: a mixture held and a member awake with its magic. */
  const canDispel = () => {
    const sp = B.spellIndex('Dispel');
    return g.s.mixtures[sp] > 0 && casterFor(sp) >= 0;
  };
  /** The first move of the shortest way from `from` to a place `reached(at)` holds of, and its length; null for none. */
  const dPlan = (from, reached) => {
    if (reached(from)) return { first: 'here', length: 0 };
    const key = (n) => n.join(',');
    const firsts = new Map();
    const dist = new Map([[key(from), 0]]);
    const queue = [from];
    for (let h = 0; h < queue.length; h++) {
      const at = queue[h];
      const k = key(at);
      for (const [move, to] of dMoves(at)) {
        const tk = key(to);
        if (dist.has(tk)) continue;
        dist.set(tk, dist.get(k) + 1);
        firsts.set(tk, k === key(from) ? move : firsts.get(k));
        if (reached(to)) return { first: firsts.get(tk), length: dist.get(tk) };
        if (to[0] !== 0) queue.push(to);
      }
    }
    return null;
  };
  /** Whether a goal is met: a stone held, a key's part held, the party out, a cell stood on. */
  const goalMet = (goal) => {
    const s = liveS;
    if (goal.out) {
      const at = (l) => s.x === B.square(l)[0] && s.y === B.square(l)[1];
      return !g.inDungeon && s.location === 0 && (goal.locs ? goal.locs.some(at) : goal.loc === undefined || at(goal.loc));
    }
    if (goal.stone !== undefined) return (s.stones & (1 << goal.stone)) !== 0;
    if (goal.deepest !== undefined)
      return g.karma.done.includes(`a:deepest:${goal.deepest}`) || (g.inDungeon && s.location === 0x11 + goal.deepest && s.z === 7);
    if (goal.key !== undefined) return holds([ITEMS.keyT, ITEMS.keyL, ITEMS.keyC][goal.key]);
    // An Abyss altar (plan 12e): answered, and the party on a level below it (the eighth: the chamber begun) - never a
    // level reached by another ladder with the altar still unanswered (Review Focus 3).
    if (goal.abyss !== undefined) {
      if (goal.abyss === 7) return codexBegun;
      return s.location === ABYSS_LOC && g.inDungeon && altarAnswered(goal.abyss) && s.z > goal.abyss;
    }
    return s.location === goal.loc && s.z === goal.z && s.x === goal.x && s.y === goal.y;
  };
  // The Abyss (plan 12e).
  const ABYSS_LOC = 0x18;
  const ALTAR = 0xb0;
  /** Whether the party has come into the Codex's chamber this descent (its first page seen). */
  let codexBegun = false;
  /** Whether an altar of the Abyss's level `z` has been answered this descent: a cell the file has an altar is a ladder down now. */
  const altarAnswered = (z) => {
    if (g.s.location !== ABYSS_LOC || !g.dungeon) return false;
    const file = dungeonFiles().get(ABYSS_LOC).levels[z];
    const live = g.dungeon.levels[z];
    // A creature standing there keeps its mark in the cell's low nibble (dungeon.ts markOf): the kind is the high one.
    for (let i = 0; i < 64; i++) if (file[i] === ALTAR && (live[i] & 0xf0) === 0x20) return true;
    return false;
  };
  /** Where an Abyss altar's goal is reached: an altar of its level as it stands, else (answered) the level below. */
  const abyssAt = (z) => (at) => {
    if (at[0] !== ABYSS_LOC || at[4] >= 0) return false;
    // An altar with a creature on it still the goal (grid runs 1 and 2, 2026-12-19: level 1's altar stood on, its cell
    // 0xB2, and the plan found no way).
    if (!altarAnswered(z)) return at[1] === z && (dLevel(ABYSS_LOC, z)[at[3] * 8 + at[2]] & 0xf0) === ALTAR;
    return at[1] === z + 1;
  };
  /** Where a goal is reached in the walk's places. */
  const goalAt = (goal) => (at) => {
    // Out: by any dungeon's way up, or by `loc`'s alone (Hythloth's mouth, where the balloon waits).
    if (goal.out) return at[0] === 0 && (goal.locs ? goal.locs.includes(at[2]) : goal.loc === undefined || at[2] === goal.loc);
    return at[0] === goal.loc && at[1] === goal.z && at[2] === goal.x && at[3] === goal.y;
  };
  /**
   * Where the walk's plan ends for a goal - the same in the corridors and a room's fight (plan 12e: a room planned by
   * goalAt alone for an Abyss altar found no way, and the party left by the side it came in, again and again).
   */
  const reachedOf = (goal) => {
    if (goal.abyss !== undefined) return abyssAt(goal.abyss);
    // The key's part goal: the room's cell come into (any way): a step into it.
    if (goal.key !== undefined) return (at) => at[0] === goal.loc && at[1] === goal.z && at[2] === goal.x && at[3] === goal.y;
    return goalAt(goal);
  };
  /** The goals below now (bot.dungeon's), and the first of them not met. */
  let dList = [];
  // Below with no goal (a step other than bot.dungeon's met a room: the bot evaluated again mid-dungeon - grid run 5,
  // 2026-12-16, forty minutes between two empty rooms of Hythloth with no plan to leave either by): out.
  const curGoal = () => dList.find((x) => !goalMet(x)) ?? (g.inDungeon ? { out: true } : null);
  /** Rooms come into below, by square ("loc,z,x,y"), for roomFight's back and forth: kept across its fights. */
  const roomBacks = {};
  /**
   * In a room's fight (combat.ts): Auto combat plays while foes stand and none of the party is badly hurt (a member
   * awake under a quarter of their hit points: Ruling 5); then - or handed back - each member's turn is the bot's:
   * the key's part Used by the member on the altar room's middle (5, 5) where the goal is one, the rest walked out by
   * the side the plan leaves by (all by one: combat.ts sameExit) - a foe in the way struck, a field dispelled.
   */
  B.roomFight = async () => {
    // In the Abyss the bot plays every turn (abyssTurn: Heal, then the sword); elsewhere auto combat till the walk out.
    let auto = g.s.location !== ABYSS_LOC;
    // Auto combat seen at All in this fight: Off after that is its hand-back.
    let wasAll = g.options.autoCombat === 'all';
    /** The member whose turn waits, and since when (auto combat's turn left to the player). */
    let waitedOn = [-1, 0];
    /** The Abyss's turns with nothing on the field changed (a stalled room), and the field as last seen. */
    let stall = 0;
    let stallSig = '';
    /** The Abyss's member turns since a foe last lost hit points or fell, and the foes' least total yet (foes x 1000 + hit points). */
    let noBlow = 0;
    let foesLeast = Infinity;
    let leaving = false;
    /** Slay every foe used in this fight already (once a fight: a room that stalls again is walked out of). */
    let slain = false;
    /** The plan's side out as the walk out began (the foes gone, no member out yet): barred here if left by another. */
    let planSide = null;
    /** Times the bot turned Auto combat on in this fight: the game turning it off again each time is its hand-back. */
    let asked = 0;
    /** The room in play ("loc,z,x,y"): walked straight into the next room, the fight goes on - its own stall, Slay and way out. */
    let roomAt = null;
    /** Handed-back turns passed in a row with no blow landed, and the foes' hit points as last seen. */
    let idlePasses = 0;
    let idleSig = '';
    // Rooms walked into, by square, across fights (roomBacks): two rooms walked between for ever (Hythloth's level 6,
    // rooms 7, 8 and 9), or one fled from and come back to each move (its dragon, level 3).
    const roomVisits = roomBacks;
    for (let n = 0; n < 6000 && g.battle && alive(); n++) {
      const b = g.battle;
      const s = liveS;
      const here = `${s.location},${s.z},${s.x},${s.y}`;
      if (b.room && roomAt === null) roomVisits[here] = (roomVisits[here] ?? 0) + 1;
      if (b.room && here !== roomAt) {
        // Level 6's rooms 39 and 40 (water and void between their halves): "out by any side" kept from a room before,
        // each left by the side the party came in by, back into the other, for ever.
        if (roomAt !== null) B.note('room: into the next', { from: roomAt, to: here, room: b.room.number });
        if (roomAt !== null) roomVisits[here] = (roomVisits[here] ?? 0) + 1;
        roomAt = here;
        [stall, stallSig, leaving, slain, planSide] = [0, '', false, false, null];
        [noBlow, foesLeast] = [0, Infinity];
      }
      const foes = b.foes.some(Boolean);
      // A room come back to again and again with its foes standing (walked out of each time, weak or handed back): with
      // the grind cheats, Slay every foe (development tier, no karma), recorded as the Abyss's stalls are.
      // Without the cheats, the room fought out where it stands, the turns the plain fight's (step toward, strike, pass),
      // then walked out of as an empty room (the full run of 2026-12-12: Deceit's rooms 1 and 2 walked between for ever).
      if (b.room && foes && !slain && !B.grindCheats && (roomVisits[here] ?? 0) >= 3 && B.waiting() && b.turn >= 0) {
        slain = true;
        B.note('room: back and forth, fought out', { room: b.room.number, at: here, visits: roomVisits[here] });
        roomVisits[here] = 0;
        await B.closeMenus();
        if (g.options.autoCombat !== 'off') await B.autoCombat('off');
        await B.fight({ asRoom: false });
        continue;
      }
      if (b.room && foes && !slain && B.grindCheats && (roomVisits[here] ?? 0) >= 3 && B.waiting() && b.turn >= 0) {
        slain = true;
        B.note('room: back and forth, slain', { room: b.room.number, at: here, visits: roomVisits[here] });
        roomVisits[here] = 0;
        await B.cheatHere(/^Slay every foe$/);
        continue;
      }
      // Badly hurt: the party still on the field has under a third of its hit points left (Ruling 5).
      const onField = s.members.slice(0, s.size).filter((m, i) => b.party[i]);
      // In the Abyss a room is fought out (plan 12e: walking out under the foes' blows cost three members at once, the
      // foes following and striking while the members' turns went on steps).
      const weak = s.location !== ABYSS_LOC && onField.reduce((n, m) => n + m.hp, 0) < onField.reduce((n, m) => n + m.maxHp, 0) / 3;
      if (g.options.autoCombat === 'all') wasAll = true;
      if (auto && (!foes || weak || (wasAll && g.options.autoCombat === 'off'))) {
        auto = false;
        B.note('room: out', { foes, weak });
      }
      // Auto combat turned on again and again, and the game turning it off each time (no foe it can reach: Deceit's
      // phantoms behind sleep fields - 12e's full run asked for ever): the game's hand-back, the turns the bot's.
      if (auto && g.options.autoCombat !== 'all' && asked > 4) {
        auto = false;
        B.note('room: out', { foes, weak, handedBack: true });
        continue;
      }
      if (auto && g.options.autoCombat !== 'all') {
        // A member's turn up: its menu's Auto combat line till All.
        if (B.waiting() && b.turn >= 0 && !B.menu()) {
          asked++;
          B.key('A');
          await sleep(80);
          await B.ready(2000);
          // (Its line "Auto: Allies" where the box is too narrow for "Auto combat: Allies": playList.ts fitLine.)
          if (!(await B.pick(/^Auto( combat)?: (Off|Allies)$/))) {
            await B.closeMenus();
            await B.autoCombat('all');
          }
        }
        await sleep(60);
        continue;
      }
      if (auto) {
        // A turn auto combat leaves to the player (a foe beside that the weapon cannot strike, autocombat.ts): taken
        // after a moment - the first Attack, else Pass.
        if (B.waiting() && b.turn >= 0 && !B.menu()) {
          if (waitedOn[0] !== b.turn) waitedOn = [b.turn, performance.now()];
          else if (performance.now() - waitedOn[1] > 1500) {
            B.key('A');
            await sleep(80);
            await B.ready(2000);
            if (!(await B.pickAttack())) {
              await B.passTurn();
              // Turns handed back and passed with no blow landed (ghosts in the walls, out of every reach: Destard in
              // the full run of 2026-12-12): auto combat given up, the room walked out of.
              const sig = JSON.stringify(b.foes.map((f) => f && f.hp));
              idlePasses = sig === idleSig ? idlePasses + 1 : 0;
              idleSig = sig;
              if (idlePasses > 2 * s.size) {
                auto = false;
                B.note('room: auto idle, out', { passes: idlePasses });
              }
            } else idlePasses = 0;
            waitedOn = [-1, 0];
          }
        } else waitedOn = [-1, 0];
        await sleep(80);
        B.observe();
        continue;
      }
      // The bot's turns: auto combat off first (B twice in quick succession while it plays).
      if (g.options.autoCombat !== 'off') {
        if (B.waiting() && b.turn >= 0 && !B.menu()) {
          B.key('A');
          await sleep(80);
          await B.ready(2000);
          for (let k = 0; k < 3 && g.options.autoCombat !== 'off' && B.menu(); k++) await B.pick(/^Auto( combat)?:/);
          await B.closeMenus();
          // The line not found (a shortened label the pattern missed: A and B pressed for ever in 12e's full run): by Pause.
          if (g.options.autoCombat !== 'off') await B.autoCombat('off');
        } else {
          B.key('B');
          await sleep(120);
          B.key('B');
          await sleep(200);
        }
        continue;
      }
      if (!(B.waiting() && b.turn >= 0)) {
        if (B.waiting() && !B.menu()) B.key('B');
        await sleep(60);
        B.observe();
        continue;
      }
      if (B.menu()) {
        await B.closeMenus();
        continue;
      }
      const at = b.party[b.turn];
      if (foes && s.location === ABYSS_LOC) {
        // A room where nothing changes for six rounds (foes beyond fields and water, the way barred, no Dispel left):
        // out by any side the field as it is allows (12d's walk out).
        const sig = JSON.stringify([b.party, b.foes.map((f) => f && [f.x, f.y, f.hp])]);
        stall = sig === stallSig ? stall + 1 : 0;
        stallSig = sig;
        // Foes moving about while no blow lands is a stall too (grid run 6, 2026-12-17: Modern's party, no gold for
        // magic weapons, every member's blow short of the magic axe passed - abyssTurn - on level 4 among Gremlins and
        // Daemons that shuffled about the room, twenty minutes): twelve rounds with no foe hurt, out as from a stall.
        const foesNow = b.foes.reduce((t, f) => (f ? t + 1000 + f.hp : t), 0);
        noBlow = foesNow < foesLeast ? 0 : noBlow + 1;
        foesLeast = Math.min(foesLeast, foesNow);
        if (noBlow > 12 * s.size && !leaving && stall <= 6 * s.size) B.note('room: no blow lands', { turns: noBlow });
        if ((stall > 6 * s.size || noBlow > 12 * s.size) && !leaving) {
          // With the grind cheats, Slay every foe and on (the owner's, 2026-11-28), each time recorded for the tests to
          // come (bot.slainReport): the pilot's Abyss rooms are not yet played through, the game's play as 1985's.
          if (B.grindCheats && !slain) {
            slain = true;
            recordStall(stall);
            await B.cheatHere(/^Slay every foe$/);
            stall = 0;
            continue;
          }
          leaving = true;
          B.note('room: stalled, out');
        }
        if (leaving) {
          // A foe in reach struck before any step out: in a crowded room the way out is mostly the party's own or a foe
          // off to the side, and a step there is "Blocked!" while the foes strike on (12e's wipe on the Abyss's fifth
          // level: a hundred and seventy seconds of bumps, one blow struck, no foe hurt).
          // (A member whose blows cannot land here, abyssTurn's magic-axe rule, strikes nothing: it steps.)
          if (s.members[b.turn]?.weapon >= 11 && (await strikeInReach())) continue;
          await fieldTake(fieldSide(at));
          continue;
        }
        await abyssTurn(at);
        continue;
      }
      // The key's part: the member on (5, 5) Uses the stones; one walked there first where none stands on it.
      const part = curGoal()?.key;
      const room = b.room;
      if (part !== undefined && room.altar === part && !holds([ITEMS.keyT, ITEMS.keyL, ITEMS.keyC][part]) && !foes) {
        if (at.x === 5 && at.y === 5) {
          // Used (the turn spent), or the stones lacking: then on out, never the same turn waited on again.
          if (await B.useKeyStones(part)) continue;
          dList = dList.filter((x) => x.key !== part);
          await fieldTake(fieldSide(at));
          continue;
        }
        const onMiddle = b.party.some((p) => p && p.x === 5 && p.y === 5);
        if (!onMiddle) {
          const st = fieldStep(at, -1, 5, 5);
          if (st !== null) {
            await fieldTake(st);
            continue;
          }
        }
      }
      // Out by the plan's side; where nothing on the field changes for six rounds (that side barred: a trigger behind
      // an energy field and no Dispel to clear it, the members bumping the wall), by any side open as the field is.
      // The members' magic in it too: one at the front of a row of fields with too little for the next waits for it to
      // come back (a point a round), and that is no stall.
      // A room whose plan's side no member can come to (level 6's room 40: void between its halves) left by another: that
      // side barred at this square, or the plan sends the party back in by the side it came, and out, for ever.
      const out = b.room.exitX || b.room.exitY;
      if (!foes && !out && planSide === null) {
        planSide = planFirst() ?? -1;
        // No way from here with sides barred (bot.dungeon lifts its bars only between fights, and rooms walked straight
        // into one another are one fight: the Abyss compared, 2026-12-17 - run 3's maxxed, level 6's rooms 42 and 43 for
        // over an hour, 43's north barred, the only way on): the bars lifted here too, as often a level.
        const liftKey = `${s.location},${s.z}`;
        if (planSide < 0 && roomBarred.size && (barsLifted[liftKey] ?? 0) < 3) {
          barsLifted[liftKey] = (barsLifted[liftKey] ?? 0) + 1;
          B.note('room: no way, bars lifted', { n: roomBarred.size, at: liftKey });
          roomBarred.clear();
          planSide = planFirst() ?? -1;
        }
        // Two empty rooms whose plans each send the party into the other (grid run 5, 2026-12-16: Hythloth's lowest
        // level, rooms 12 and 13, forty minutes between them): the side taken from here barred after six visits, the
        // plan made again without it (no way then ends the walk: bot.dungeon's bars, lifted a few times a level).
        if (planSide >= 0 && (roomVisits[here] ?? 0) >= 6) {
          roomBarred.add(`${here},${planSide}`);
          B.note('room: back and forth, side barred', { at: here, barred: planSide, visits: roomVisits[here] });
          roomVisits[here] = 0;
          planSide = planFirst() ?? -1;
        }
      }
      if (out && planSide !== null && planSide >= 0) {
        const side = roomSidesNow()[0];
        if (side !== planSide) {
          roomBarred.add(`${s.location},${s.z},${s.x},${s.y},${planSide}`);
          B.note('room: side not reached, barred', { at: [s.location, s.z, s.x, s.y], barred: planSide, out: side });
        }
        planSide = -1;
      }
      const sig = JSON.stringify([b.party, b.foes.map((f) => f && [f.x, f.y, f.hp]), [...b.field], s.members.map((m) => m.mp)]);
      stall = sig === stallSig ? stall + 1 : 0;
      stallSig = sig;
      // Twelve rounds: a caster's magic comes back a point a round, and the room's way may want it again.
      if (stall > 12 * s.size && !leaving) {
        leaving = true;
        const side = roomSidesNow()[0];
        roomBarred.add(`${s.location},${s.z},${s.x},${s.y},${side}`);
        B.note('room: stalled, out by any side', { barred: side, ...roomState() });
      }
      // Still nothing changed long after (Story's run, 2026-12-07: Covetous's altar room of Love, Insects and a Dragon,
      // forty minutes unmoved, not seen again in its replay): with the grind cheats, Slay every foe once, the room's
      // state noted for a look later; the party then walks out as from an empty room.
      if (stall > 36 * s.size && leaving && foes && B.grindCheats && !slain) {
        slain = true;
        B.note('room: stalled leaving, slain', roomState());
        recordStall(stall);
        await B.cheatHere(/^Slay every foe$/);
        stall = 0;
        continue;
      }
      const anySide = () => [0, 1, 2, 3].map((side) => fieldStep(at, side)).find((st) => st !== null) ?? null;
      if (leaving && !(b.room.exitX || b.room.exitY)) await fieldTake(anySide());
      // The foes gone: out round the members, the one who can Dispel first where a field bars the way (as the Abyss's
      // walk out: a member with no magic stood before the field with the mage behind, bumping it in Wrong's eighth level).
      else if (!foes) await abyssWalkOut(at);
      else {
        // No way out (foes on every way, the rest of the party gone ahead): a foe in reach struck rather than the turn
        // passed for ever (Destard in the full run of 2026-12-12: Iolo alone among three ghosts, Pass x56).
        const side = fieldSide(at);
        if (side === null) {
          B.key('A');
          await sleep(80);
          await B.ready(2000);
          if (!(await B.pickAttack())) {
            await B.closeMenus();
            await B.passTurn();
          }
        } else await fieldTake(side);
      }
    }
    B.observe();
    return 'room left';
  };
  /** A room fight as it stands, for a stall's note: the members' and foes' squares (z asleep), the exit taken, the field. */
  const roomState = () => {
    const b = g.battle;
    return {
      party: b.party.map((p) => (p ? `${p.x},${p.y}` : '-')).join(' '),
      foes: b.foes
        .filter(Boolean)
        .map((f) => `${f.base.toString(16)}@${f.x},${f.y}${f.asleep ? 'z' : ''}:${f.hp}`)
        .join(' '),
      exit: [b.room.exitX, b.room.exitY],
      turn: b.turn,
      field: Array.from({ length: 11 }, (_, y) =>
        Array.from(b.field.slice(11 * y, 11 * y + 11), (t) => t.toString(16).padStart(2, '0')).join(''),
      ).join('/'),
    };
  };
  /** For a look from outside: the room sides barred, and in a room the sides it would leave by, the facing. */
  B.roomDebug = () => ({ barred: [...roomBarred], sides: g.battle?.room ? roomSidesNow() : null, facing: g.s.facing });
  /** In a room: the plan's side out (W N E S), or null where the plan has no way. */
  const planFirst = () => {
    const s = liveS;
    const goal = curGoal();
    const way = goal && dPlan([s.location, s.z, s.x, s.y, s.facing], reachedOf(goal));
    return way && typeof way.first === 'number' ? way.first : null;
  };
  /** In a room: the side to leave by (W N E S) - the exit set, else the plan's, else any. */
  const roomSidesNow = () => {
    const b = g.battle;
    const room = b.room;
    if (room.exitX || room.exitY) return [room.exitX < 0 ? 0 : room.exitX > 0 ? 2 : room.exitY < 0 ? 1 : 3];
    const s = liveS;
    const sides = [0, 1, 2, 3];
    const goal = curGoal();
    if (goal) {
      const way = dPlan([s.location, s.z, s.x, s.y, s.facing], reachedOf(goal));
      if (way && typeof way.first === 'number') return [way.first, ...sides.filter((x) => x !== way.first)];
    }
    return sides;
  };
  const isField = (t) => t >= 0x44 && t <= 0x47;
  /** Whether (x, y) of the room in play is a trigger's square that only lays what no one walks (a field, a wall). */
  const closerAt = (x, y) => {
    const here = (g.battle?.room?.triggers ?? []).filter((t) => t.tile && t.at[0] === x && t.at[1] === y);
    return here.length > 0 && here.every((t) => !B.walkable(t.tile));
  };
  /** The first step (facing W N E S) from `at` off the field by `side`, or onto (tx, ty); through fields with `fields`. */
  const fieldStep = (at, side, tx = -1, ty = -1, fields = false, aroundParty = false) => {
    const b = g.battle;
    // `aroundParty`: the party's own squares walls too (a way through a teammate is a pass each turn).
    const held = (x, y) => aroundParty && b.party.some((p) => p && p !== at && p.x === x && p.y === y);
    const seen = new Map([[at.y * 11 + at.x, -1]]);
    const queue = [[at.x, at.y]];
    const STEPS = [
      [0, -1, 0],
      [1, 0, -1],
      [2, 1, 0],
      [3, 0, 1],
    ];
    for (let h = 0; h < queue.length; h++) {
      const [x, y] = queue[h];
      for (const [f, dx, dy] of STEPS) {
        const [nx, ny] = [x + dx, y + dy];
        const first = seen.get(y * 11 + x) < 0 ? f : seen.get(y * 11 + x);
        if (nx < 0 || ny < 0 || nx > 10 || ny > 10) {
          if (f === side) return first;
          continue;
        }
        if (nx === tx && ny === ty) return first;
        const t = b.field[ny * 11 + nx];
        // An innocent's square no way through in a fight the party began (a step into a foe strikes it: that would cost an
        // Eighth); an evil foe's is struck on the way, as before.
        const innocentAt = b.provoked && b.foes.some((f) => f && f.x === nx && f.y === ny && notEvilFoe(f.base));
        // A trigger that lays a field (energy round its square: a chest in a ring, the 12e spot check) never stepped on:
        // with no Dispel the member stood there is shut in for good, and the room never ends.
        if (closerAt(nx, ny) && !(nx === tx && ny === ty)) continue;
        if (seen.has(ny * 11 + nx) || !(B.walkable(t) || (fields && isField(t))) || innocentAt || held(nx, ny)) continue;
        seen.set(ny * 11 + nx, first);
        queue.push([nx, ny]);
      }
    }
    return null;
  };
  /** The step toward the side out (by the field as it is, then through its fields; a trigger's square to open it). */
  const fieldSide = (at) => {
    const b = g.battle;
    const sides = roomSidesNow();
    const openers = (b.room?.triggers ?? []).filter(
      (t) =>
        t.tile &&
        B.walkable(t.tile) &&
        !(t.at[0] === at.x && t.at[1] === at.y) &&
        [t.to1, t.to2].some(([px, py]) => px | py && !B.walkable(b.field[py * 11 + px])),
    );
    // Round the party's own first (12e: every way out ran through a teammate, and every turn passed), then through them.
    for (const around of [true, false]) {
      for (const fields of [false, true]) {
        const st = fieldStep(at, sides[0], -1, -1, fields, around);
        if (st !== null) return st;
        for (const t of openers) {
          const s2 = fieldStep(at, -1, t.at[0], t.at[1], fields, around);
          if (s2 !== null) return s2;
        }
      }
      for (const side of sides.slice(1)) {
        const st = fieldStep(at, side, -1, -1, false, around);
        if (st !== null) return st;
      }
    }
    return null;
  };
  /** A fight's menus answered by `policy` (as bot.drive's, but in the fight: never bot.fight again), till none is up. */
  const fightMenus = async (policy, { max = 20 } = {}) => {
    const st = {};
    for (let k = 0; k < max && alive(); k++) {
      await B.ready(2000);
      const m = B.menu();
      if (!m) return;
      if (await B.eighthAsked()) continue;
      if (m.title === 'All is lost') return B.closeMenus();
      const want = policy(m, st);
      if (want === null || want === undefined || !(await B.pick(want))) {
        B.key('B');
        await sleep(60);
      }
    }
  };
  /**
   * An Abyss room's stall recorded before the cheat ends it (B.log.slain, and screenshots/u4-pilot/slain.json): when
   * (moves, the clock), where (place, level, the level's square, the room's number), why (the member turns nothing on
   * the field changed), the foes (tile, square, hit points, asleep), the party (square, state, hit points, magic) and
   * the field as it stood - for tests of those rooms later.
   */
  const recordStall = (turns) => {
    const s = liveS;
    const b = g.battle;
    const hex = (n) => n.toString(16).padStart(2, '0');
    const rec = {
      n: (B.log.slain?.length ?? 0) + 1,
      moves: s.moves,
      at: new Date().toISOString(),
      place: { loc: s.location, level: s.z + 1, x: s.x, y: s.y, room: b.room?.number ?? null },
      why: { stalled: turns, rule: 'no change on the field for 6 rounds of member turns' },
      foes: b.foes.filter(Boolean).map((f) => ({ tile: hex(f.tile), base: hex(f.base), x: f.x, y: f.y, hp: f.hp, asleep: f.asleep })),
      party: s.members
        .slice(0, s.size)
        .map((m, i) => ({ name: m.name, at: b.party[i] ? [b.party[i].x, b.party[i].y] : null, status: m.status, hp: m.hp, mp: m.mp })),
      mixtures: {
        dispel: s.mixtures[B.spellIndex('Dispel')],
        heal: s.mixtures[B.spellIndex('Heal')],
        resurrect: s.mixtures[B.spellIndex('Resurrect')],
      },
      field: Array.from({ length: 11 }, (_, y) => Array.from({ length: 11 }, (_, x) => hex(b.field[y * 11 + x])).join(' ')),
    };
    (B.log.slain ??= []).push(rec);
    B.note('room: stalled, slain', { n: rec.n, place: rec.place, foes: rec.foes.length });
    void B.post('slain', JSON.stringify(B.log.slain, null, 1));
  };
  /**
   * Whether a dead member stands to be raised by Resurrect below: none dead, or a mixture and a living member whose
   * magic can come to its cost (move.ts manaCap: the magic comes back a point a move, so a drained caster waits).
   */
  const raiseable = () => {
    const s = liveS;
    const sp = B.spellIndex('Resurrect');
    const dead = s.members.slice(0, s.size).some((m) => m.status === 'D');
    if (!dead) return true;
    const cost = g.data.exe.spellMp[sp];
    return s.mixtures[sp] > 0 && s.members.slice(0, s.size).some((m) => m.status !== 'D' && B.manaCap(m.cls, m.int) >= cost);
  };
  /**
   * The dead raised by the Full restore cheat where none living can (raiseable), recorded first (B.log.restored, and
   * screenshots/u4-pilot/restored.json): when (moves, the clock), where (place, level, square), why (the cost, each
   * living member's magic and its cap, the Resurrect mixtures), the party as it stood, and the fight that last killed
   * (the last 'fight' note's foe and move). Whether it raised any.
   */
  const restoreDead = async () => {
    const s = liveS;
    const sp = B.spellIndex('Resurrect');
    const lastFight = [...(B.log.events ?? [])].reverse().find((e) => e.what === 'fight');
    const rec = {
      n: (B.log.restored?.length ?? 0) + 1,
      moves: s.moves,
      at: new Date().toISOString(),
      place: { loc: s.location, level: s.z + 1, x: s.x, y: s.y },
      why: {
        cost: g.data.exe.spellMp[sp],
        resurrect: s.mixtures[sp],
        rule: s.mixtures[sp] > 0 ? "no living member can reach Resurrect's magic" : 'no Resurrect mixed',
      },
      party: s.members.slice(0, s.size).map((m) => ({ name: m.name, status: m.status, hp: m.hp, mp: m.mp, cap: B.manaCap(m.cls, m.int) })),
      lastFight: lastFight ? { foe: lastFight.foe, moves: lastFight.moves } : null,
    };
    (B.log.restored ??= []).push(rec);
    B.note('dead: none can raise, restored', { n: rec.n, place: rec.place, dead: rec.party.filter((m) => m.status === 'D').length });
    void B.post('restored', JSON.stringify(B.log.restored, null, 1));
    await B.toPrompt();
    await B.cheatHere(/^Full restore$/);
    return s.members.slice(0, s.size).every((m) => m.status !== 'D');
  };
  /** The Full restores (B.log.restored), by place (level, square): how often each, the dead each time. */
  B.restoreReport = () => {
    const by = new Map();
    for (const r of B.log.restored ?? []) {
      const key = `loc ${r.place.loc} level ${r.place.level} (${r.place.x},${r.place.y})`;
      const e = by.get(key) ?? { key, times: 0, moves: [], dead: [] };
      e.times++;
      e.moves.push(r.moves);
      e.dead.push(r.party.filter((m) => m.status === 'D').map((m) => m.name));
      by.set(key, e);
    }
    return [...by.values()];
  };
  /** The stalls the cheat ended (B.log.slain), by place (level, square, room): how often each. */
  B.slainReport = () => {
    const by = new Map();
    for (const r of B.log.slain ?? []) {
      const key = `loc ${r.place.loc} level ${r.place.level} (${r.place.x},${r.place.y}) room ${r.place.room}`;
      const e = by.get(key) ?? { key, times: 0, moves: [], foes: new Set() };
      e.times++;
      e.moves.push(r.moves);
      r.foes.forEach((f) => e.foes.add(f.base));
      by.set(key, e);
    }
    return [...by.values()].map((e) => ({ ...e, foes: [...e.foes] }));
  };
  /** The member's turn passed (bot.passTurn). */
  const passTurn = () => B.passTurn();
  /** The member's turn: the first Attack its menu offers (a foe in reach, never the innocent's "Attack!"). Whether struck. */
  const strikeInReach = async () => {
    B.key('A');
    await sleep(80);
    await B.ready(2000);
    if (B.menu() && (await B.pickAttack())) return true;
    await B.closeMenus();
    return false;
  };
  const FACING_KEY = ['left', 'up', 'right', 'down'];
  const FACING_WORD = ['west', 'north', 'east', 'south'];
  /** A member's step `f` (W N E S) taken: a foe there struck (Attack), a field there dispelled (Cast), else the d-pad; null passes. */
  /**
   * `clear`: the way this step is on crosses no field (fieldStep's or toward's without fields) - the square before a
   * field is then no one's to keep (level 7's room 51: Julia, short of Dispel, kept off the floor beside a field she
   * never had to cross, Shamino with the magic behind her in a gap a square wide, every turn passed).
   */
  const fieldTake = async (f, { clear = false } = {}) => {
    const b = g.battle;
    const at = b.party[b.turn];
    if (f === null) return passTurn();
    const [nx, ny] = [at.x + [-1, 0, 1, 0][f], at.y + [0, -1, 0, 1][f]];
    if (b.foes.some((foe) => foe && foe.x === nx && foe.y === ny)) {
      B.key('A');
      await sleep(80);
      await B.ready(2000);
      // Ranged Ultima V's one Attack (Story and Modern's default) where Ultima IV's lines a way at a time are not offered:
      // its crosshair opens on the nearest foe (Destard in the full run of 2026-12-12: Iolo passed 244 turns among ghosts).
      if (!(await B.pick(new RegExp(`^Attack \\(${FACING_WORD[f]}\\)$`))) && !(await B.pickAttack())) {
        await B.closeMenus();
        return passTurn();
      }
      return;
    }
    // A field that bars the way (energy: no walking it) dispelled; sleep, poison and fire walked through.
    if (nx >= 0 && ny >= 0 && nx <= 10 && ny <= 10 && isField(b.field[ny * 11 + nx]) && !B.walkable(b.field[ny * 11 + nx])) {
      const sp = B.spellIndex('Dispel');
      if (g.s.mixtures[sp] > 0 && g.s.members[b.turn].mp >= g.data.exe.spellMp[sp]) {
        const ways = g.data.exe.magic.ways; // North, South, East, West
        const way = [ways[3], ways[0], ways[2], ways[1]][f];
        B.key('A');
        await sleep(80);
        await B.ready(2000);
        await B.pick(/^Cast$/);
        await fightMenus((m, st) => (m.title === 'Spells' && !st.sp ? ((st.sp = 1), m.labels[sp]) : m.labels.includes(way) ? way : null), {
          max: 12,
        });
        return;
      }
      // This member cannot dispel it (no magic for it): aside, onto open ground no one holds, that one behind who can
      // comes up to it - else the members queue behind for ever, each turn "Blocked!" (12e's deadlock on the Abyss's
      // fifth level: Julia in front with 15 magic, an energy field before her).
      // To either side first, else back (the square before a field may be a corridor's end: only back is open).
      const aside = asideOf(at, f, true);
      return aside !== null ? press(FACING_KEY[aside]) : passTurn();
    }
    const j = b.party.findIndex((p) => p && p.x === nx && p.y === ny);
    if (j >= 0) {
      // One of the party in the way, stuck before a field they cannot dispel: aside, that they may step back and one
      // with the magic come up (12e: Geoffrey with none at the bottleneck, Julia short of it behind him, all passing).
      if (besideBar(nx, ny) && !dispeller(j)) {
        const aside = asideOf(at, f, false);
        if (aside !== null) return press(FACING_KEY[aside]);
      }
      // Else the turn passed rather than a step into them ("Blocked!").
      return passTurn();
    }
    // The square before a field that bars the way kept for one who can dispel it, where one in the fight can.
    if (!clear && besideBar(nx, ny) && !dispeller(b.turn) && b.party.some((p, i) => p && dispeller(i))) return passTurn();
    return press(FACING_KEY[f]);
  };
  /** A field no one walks (energy) at square (x, y) of the fight's field. */
  const barAt = (x, y) =>
    x >= 0 && y >= 0 && x <= 10 && y <= 10 && isField(g.battle.field[y * 11 + x]) && !B.walkable(g.battle.field[y * 11 + x]);
  /** Square (x, y) beside such a field. */
  const besideBar = (x, y) =>
    [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ].some(([dx, dy]) => barAt(x + dx, y + dy));
  /** Whether member `i` could cast Dispel now (awake, a mixture, the magic). */
  const dispeller = (i) => {
    const sp = B.spellIndex('Dispel');
    const m = g.s.members[i];
    return (m.status === 'G' || m.status === 'P') && g.s.mixtures[sp] > 0 && m.mp >= g.data.exe.spellMp[sp];
  };
  /** A way (W N E S) off `at` to either side of `f`, else (`back`) behind: open ground no one holds, no field. Or null. */
  const asideOf = (at, f, back) => {
    const b = g.battle;
    for (const d of back ? [(f + 1) % 4, (f + 3) % 4, (f + 2) % 4] : [(f + 1) % 4, (f + 3) % 4]) {
      const [x, y] = [at.x + [-1, 0, 1, 0][d], at.y + [0, -1, 0, 1][d]];
      if (x < 0 || y < 0 || x > 10 || y > 10) continue;
      const t = b.field[y * 11 + x];
      if (!B.walkable(t) || isField(t)) continue;
      if (b.party.some((p) => p && p.x === x && p.y === y) || b.foes.some((foe) => foe && foe.x === x && foe.y === y)) continue;
      return d;
    }
    return null;
  };
  /**
   * A member's turn in an Abyss room (plan 12e: auto combat casts nothing, and rooms chained door to door leave no prompt
   * to heal between them): Heal on the most hurt on the field under half their hit points where a mixture and this
   * member's magic allow; else the first Attack the menu offers (a foe in reach, never the innocent's "Attack!"); else a
   * step toward the nearest foe not innocent; else Pass.
   */
  /**
   * The maxxed robot (the owner's, 2026-12-17: End game taken at the Abyss's mouth, bot.abyssRun's 'maxxed'), or the
   * grind robot's play (false): the magic spent freely and the party kept whole by Full restore.
   */
  B.maxxed = false;
  /** Full restores taken in the room in play (its square): a few a room at most. */
  let maxRestores = { at: '', n: 0 };
  /**
   * A maxxed member's turn, its Commands menu up (abyssTurn): Full restore where two are down, or one down or badly
   * hurt with no magic left among the living to Heal (Resurrect fails in a fight: magic.ts), three times a room at
   * most; else Heal on the most hurt under three quarters, Tremor where two foes or more stand, Sleep where three or more
   * are awake. Aimed spells (Missile, Fireball, Iceball, Kill) are left: the bot has no aim. Whether the turn was taken.
   */
  const maxxedTurn = async (me) => {
    const b = g.battle;
    const s = liveS;
    const mem = s.members.slice(0, s.size);
    const cost = (name) => g.data.exe.spellMp[B.spellIndex(name)];
    const can = (name) => s.mixtures[B.spellIndex(name)] > 0 && me.mp >= cost(name);
    const here = `${s.location},${s.z},${s.x},${s.y}`;
    if (maxRestores.at !== here) maxRestores = { at: here, n: 0 };
    const dead = mem.filter((m) => m.status === 'D').length;
    const low = mem.some((m) => m.status !== 'D' && m.hp < m.maxHp * 0.3);
    const drained = !mem.some((m) => m.status !== 'D' && m.mp >= cost('Heal'));
    if ((dead >= 2 || ((dead || low) && drained)) && maxRestores.n < 3) {
      maxRestores.n++;
      await B.closeMenus();
      await B.cheatHere(/^Full restore$/);
      return true;
    }
    const cast = async (name, who = null) => {
      if (!(B.menu() && (await B.pick(/^Cast$/)))) return false;
      const sp = B.spellIndex(name);
      await fightMenus(
        (m, st) => {
          if (m.title === 'Spells' && !st.sp) return ((st.sp = 1), m.labels[sp]);
          if (who !== null && (m.title === 'Who' || (m.labels.length === s.size && m.labels[who] === s.members[who].name))) return who;
          return null;
        },
        { max: 8 },
      );
      (B.log.maxCasts ??= {})[name] = (B.log.maxCasts[name] ?? 0) + 1;
      return true;
    };
    const hurt = mem
      .map((m, i) => [i, m])
      .filter(([i, m]) => b.party[i] && m.status !== 'D' && m.hp < m.maxHp * 0.75)
      .sort((a, c) => a[1].hp / a[1].maxHp - c[1].hp / c[1].maxHp);
    if (hurt.length && can('Heal')) return cast('Heal', hurt[0][0]);
    const foes = b.foes.filter(Boolean);
    if (foes.length >= 2 && can('Tremor')) return cast('Tremor');
    if (foes.filter((f) => !f.asleep).length >= 3 && can('Sleep')) return cast('Sleep');
    return false;
  };
  const abyssTurn = async (at) => {
    const b = g.battle;
    const s = liveS;
    const me = s.members[b.turn];
    const sp = B.spellIndex('Heal');
    const hurt = s.members
      .slice(0, s.size)
      .map((m, i) => [i, m])
      .filter(([i, m]) => b.party[i] && m.status !== 'D' && m.hp < m.maxHp * 0.5)
      .sort((a, c) => a[1].hp / a[1].maxHp - c[1].hp / c[1].maxHp);
    B.key('A');
    await sleep(80);
    await B.ready(2000);
    if (B.maxxed && (await maxxedTurn(me))) return;
    if (hurt.length && s.mixtures[sp] > 0 && me.mp >= g.data.exe.spellMp[sp] && (await B.pick(/^Cast$/))) {
      const who = hurt[0][0];
      await fightMenus(
        (m, st) => {
          if (m.title === 'Spells' && !st.sp) return ((st.sp = 1), m.labels[sp]);
          if (m.title === 'Who' || (m.labels.length === s.size && m.labels[who] === s.members[who].name)) return who;
          return null;
        },
        { max: 8 },
      );
      return;
    }
    // Undead where two or more of the undead stand unfrightened (magic.ts SPL_Undead: each half the time down to the
    // fleeing 23): the Abyss's Phantoms and Ghosts killed most of the 12e run's members.
    const us = B.spellIndex('Undead');
    const undead = b.foes.filter((f) => f && UNDEAD_TILES.has(f.base) && f.hp > 23).length;
    if (undead >= 2 && s.mixtures[us] > 0 && me.mp >= g.data.exe.spellMp[us] && B.menu() && (await B.pick(/^Cast$/))) {
      await fightMenus((m, st) => (m.title === 'Spells' && !st.sp ? ((st.sp = 1), m.labels[us]) : null), { max: 6 });
      return;
    }
    // A weapon below the magic axe misses every blow here (combat.ts): such a member strikes nothing and waits.
    const hits = me.weapon >= 11;
    if (hits && B.menu() && (await B.pickAttack())) return;
    const f = hits ? stepBesideFoe(at) : null;
    await B.closeMenus();
    await B.ready(2000);
    if (f !== null) return press(FACING_KEY[f]);
    // No foe this member can come at (beyond an energy field, the run's Daemons): out by the plan's side, as a room
    // is left once its foes are gone - a room left costs nothing (combat.ts fleeCosts).
    if (!foeReachable()) return abyssWalkOut(at);
    // Others can, this one boxed in by them: the turn passed by the menu's Pass (B in a fight only shuts a menu, and
    // the turn waited for ever: the full run's stalls on the Abyss's first and eighth levels, 2026-11-28).
    return passTurn();
  };
  /**
   * The squares (y * 11 + x) of the way from member square `from` to `side` or, failing that, to the first of
   * `openers` it reaches - through fields, round the foes, not round the members; null for none.
   */
  const pathFrom = (from, side, openers) => {
    const b = g.battle;
    const foesAt = new Set(b.foes.filter(Boolean).map((f) => f.y * 11 + f.x));
    const search = (tx, ty) => {
      const prev = new Map([[from.y * 11 + from.x, -1]]);
      const queue = [from.y * 11 + from.x];
      for (let h = 0; h < queue.length; h++) {
        const i = queue[h];
        const [x, y] = [i % 11, Math.floor(i / 11)];
        for (const [f, dx, dy] of [
          [0, -1, 0],
          [1, 0, -1],
          [2, 1, 0],
          [3, 0, 1],
        ]) {
          const [nx, ny] = [x + dx, y + dy];
          const out = nx < 0 || ny < 0 || nx > 10 || ny > 10;
          if ((out && f === side && tx < 0) || (nx === tx && ny === ty)) {
            const path = out ? [] : [ny * 11 + nx];
            for (let k = i; k !== -1 && k !== from.y * 11 + from.x; k = prev.get(k)) path.push(k);
            return path;
          }
          if (out) continue;
          const j = ny * 11 + nx;
          if (prev.has(j) || foesAt.has(j) || closerAt(nx, ny) || !(B.walkable(b.field[j]) || isField(b.field[j]))) continue;
          prev.set(j, i);
          queue.push(j);
        }
      }
      return null;
    };
    const first = search(-1, -1);
    if (first) return first;
    for (const t of openers) {
      const p = search(t.at[0], t.at[1]);
      if (p) return p;
    }
    return null;
  };
  /**
   * The walk out of an Abyss room whose foes no member can come at: toward the plan's side, else a trigger that opens
   * a way, else any side - round the members and foes (12d's fieldStep walks through them: a mage pressed into a Zorn
   * in rock for a hundred turns in the 12e run), through fields, an energy field in the way dispelled by a member who
   * can (else the turn passed, for one who can).
   */
  const abyssWalkOut = async (at) => {
    const b = g.battle;
    const s = liveS;
    const taken = new Set();
    b.party.forEach((p) => p && taken.add(p.y * 11 + p.x));
    b.foes.forEach((f) => f && taken.add(f.y * 11 + f.x));
    const sides = roomSidesNow();
    const openers = (b.room?.triggers ?? []).filter(
      (t) => t.tile && B.walkable(t.tile) && [t.to1, t.to2].some(([px, py]) => px | py && !B.walkable(b.field[py * 11 + px])),
    );
    /** The first step toward `side` (or onto (tx, ty)), round what stands, through fields: [facing, a field first]. */
    const toward = (side, tx = -1, ty = -1, round = true, fields = true) => {
      const seen = new Map([[at.y * 11 + at.x, -1]]);
      const queue = [at.y * 11 + at.x];
      for (let h = 0; h < queue.length; h++) {
        const i = queue[h];
        const [x, y] = [i % 11, Math.floor(i / 11)];
        for (const [f, dx, dy] of [
          [0, -1, 0],
          [1, 0, -1],
          [2, 1, 0],
          [3, 0, 1],
        ]) {
          const [nx, ny] = [x + dx, y + dy];
          const first = seen.get(i) < 0 ? f : seen.get(i);
          if (nx < 0 || ny < 0 || nx > 10 || ny > 10) {
            if (f === side) return first;
            continue;
          }
          const j = ny * 11 + nx;
          if (nx === tx && ny === ty) return first;
          if (seen.has(j) || (round && taken.has(j)) || closerAt(nx, ny) || !(B.walkable(b.field[j]) || (fields && isField(b.field[j]))))
            continue;
          seen.set(j, first);
          queue.push(j);
        }
      }
      return null;
    };
    /** Whether the way `ways` found last crosses no field. */
    let clear = false;
    const ways = (round) => {
      // A way with no field to cross first (Wrong's second level: a lone bard with no magic passed eleven thousand turns
      // before two energy fields straight ahead, a clear way round them beside him), then through fields.
      let f = null;
      for (const fields of [false, true]) {
        if (f === null) f = toward(sides[0], -1, -1, round, fields);
        for (const t of openers) if (f === null && !(t.at[0] === at.x && t.at[1] === at.y)) f = toward(-1, t.at[0], t.at[1], round, fields);
        if (f !== null && !fields) clear = true;
      }
      return f;
    };
    // Where the way needs an energy field dispelled, the member who can cast Dispel goes, and the rest stand off its
    // path (the 12e run: two members with no magic stood in the one square before the field, and the mage behind them).
    const sp0 = B.spellIndex('Dispel');
    const canDispel = (i) => s.mixtures[sp0] > 0 && s.members[i].mp >= g.data.exe.spellMp[sp0] && s.members[i].status !== 'S';
    // The one with the most magic (Despise's eighth level: three fields in a row a square wide, and the first caster
    // found had magic for one - stood in the row with no more, the room stalled and the way was given up).
    const caster = b.party.reduce((best, p, i) => (p && canDispel(i) && (best < 0 || s.members[i].mp > s.members[best].mp) ? i : best), -1);
    // A member who can cast it goes on its own way (the one with the most magic stood behind one who had spent his
    // before the last field, in the same row).
    if (caster >= 0 && caster !== b.turn && !canDispel(b.turn)) {
      const c = b.party[caster];
      const path = pathFrom(c, sides[0], openers);
      if (path && path.some((i) => isField(b.field[i]) && !B.walkable(b.field[i]))) {
        if (!path.includes(at.y * 11 + at.x)) return passTurn();
        const off = [0, 1, 2, 3].find((d) => {
          const [nx, ny] = [at.x + [-1, 0, 1, 0][d], at.y + [0, -1, 0, 1][d]];
          const j = ny * 11 + nx;
          return nx >= 0 && ny >= 0 && nx <= 10 && ny <= 10 && !taken.has(j) && !path.includes(j) && B.walkable(b.field[j]);
        });
        if (off !== undefined) return press(FACING_KEY[off]);
        // No square off the path beside: on along it toward the field (the path runs from the way out back to the
        // caster), to step off further on - Despise's eighth level: a fighter in a corridor a square wide ahead of the
        // mage, every member passing for good.
        const me = path.indexOf(at.y * 11 + at.x);
        const on = [0, 1, 2, 3].find((d) => {
          const [nx, ny] = [at.x + [-1, 0, 1, 0][d], at.y + [0, -1, 0, 1][d]];
          const j = ny * 11 + nx;
          const k = path.indexOf(j);
          return k >= 0 && k < me && !taken.has(j) && B.walkable(b.field[j]) && !isField(b.field[j]);
        });
        return on === undefined ? passTurn() : press(FACING_KEY[on]);
      }
    }
    let f = ways(true);
    const wayClear = f !== null && clear;
    // The plan's way barred only by who stands in it: wait (the room's first side taken sets the side for all) - by the
    // menu's Pass: B at a turn only cancels, and level 7's room 51 held Geoffrey's turn for good behind Julia, in a gap
    // a square wide, whose turn never came. Every wait here passes the turn.
    if (f === null && ways(false) !== null) return passTurn();
    for (const side of sides.slice(1)) if (f === null) f = toward(side);
    if (f === null) return passTurn();
    const [nx, ny] = [at.x + [-1, 0, 1, 0][f], at.y + [0, -1, 0, 1][f]];
    const t = nx >= 0 && ny >= 0 && nx <= 10 && ny <= 10 ? b.field[ny * 11 + nx] : -1;
    const sp = B.spellIndex('Dispel');
    // An energy field ahead and no Dispel this member can cast: the turn passed (another may).
    if (t >= 0 && isField(t) && !B.walkable(t) && !(s.mixtures[sp] > 0 && s.members[b.turn].mp >= g.data.exe.spellMp[sp]))
      return passTurn();
    return fieldTake(f, { clear: wayClear });
  };
  /** magic.ts UNDEAD: the creatures Undead frightens (Ghost, Skeleton, Zombie, Phantom). */
  const UNDEAD_TILES = new Set([0x9c, 0xbc, 0xc4, 0xe4]);
  /**
   * A foe a blow may strike: not the innocent's, nor one on ground no blow enters (combat.ts unstruck: Ghosts stood in
   * a room's rock in the 12e run, beside three members who passed their turns).
   */
  const struckable = (f) => {
    const b = g.battle;
    return !!f && !(b.provoked && notEvilFoe(f.base)) && !dmods.combat.unstruck(b.field[f.y * 11 + f.x]);
  };
  /** Whether any member able to strike here can come beside a foe a blow strikes (or stands beside one). */
  const foeReachable = () => {
    const b = g.battle;
    return b.party.some((p, i) => {
      if (!p || g.s.members[i].weapon < 11) return false;
      const near = b.foes.some((f) => struckable(f) && Math.abs(f.x - p.x) + Math.abs(f.y - p.y) === 1);
      return near || stepBesideFoe(p) !== null;
    });
  };
  /**
   * The first step (W N E S) toward a square beside the nearest foe not innocent, by the field's walkable squares (fire,
   * poison, sleep and lava too: a lava lizard stood on lava with only a sling beside it in the 12e run; never an energy
   * field), never through a member's or a foe's square; null where none is reached (or this member is beside one).
   */
  const stepBesideFoe = (at) => {
    const b = g.battle;
    const taken = new Set();
    b.party.forEach((p) => p && taken.add(p.y * 11 + p.x));
    b.foes.forEach((f) => f && taken.add(f.y * 11 + f.x));
    const goals = new Set();
    for (const f of b.foes)
      if (struckable(f))
        for (const [dx, dy] of [
          [-1, 0],
          [1, 0],
          [0, -1],
          [0, 1],
        ]) {
          const [x, y] = [f.x + dx, f.y + dy];
          if (x >= 0 && y >= 0 && x <= 10 && y <= 10) goals.add(y * 11 + x);
        }
    if (goals.has(at.y * 11 + at.x)) return null;
    const seen = new Map([[at.y * 11 + at.x, -1]]);
    const queue = [at.y * 11 + at.x];
    for (let h = 0; h < queue.length; h++) {
      const i = queue[h];
      const [x, y] = [i % 11, Math.floor(i / 11)];
      for (const [f, dx, dy] of [
        [0, -1, 0],
        [1, 0, -1],
        [2, 1, 0],
        [3, 0, 1],
      ]) {
        const [nx, ny] = [x + dx, y + dy];
        const j = ny * 11 + nx;
        if (nx < 0 || ny < 0 || nx > 10 || ny > 10 || seen.has(j) || taken.has(j) || closerAt(nx, ny)) continue;
        // What a member walks onto (fire, poison, sleep and lava too: hurt, not barred); an energy field bars.
        if (!B.walkable(b.field[j])) continue;
        const first = seen.get(i) < 0 ? f : seen.get(i);
        if (goals.has(j)) return first;
        seen.set(j, first);
        queue.push(j);
      }
    }
    return null;
  };
  /**
   * The key's part at an altar room (use.ts C_01E1): Use, the stones, and the four colours of KEY_COLOURS[part] from
   * the menus (A-D), in turn. Whether the part is held after.
   */
  B.useKeyStones = async (part) => {
    const colours = g.data.exe.items.stoneColours;
    const mask = dmods.search.KEY_COLOURS[part];
    const want = colours.filter((_, i) => mask & (1 << i));
    if (want.some((c) => !(g.s.stones & (1 << colours.indexOf(c))))) {
      B.note('key: stones lacking', { part });
      return false;
    }
    B.key('A');
    await sleep(80);
    await B.ready(2000);
    if (!(await B.pick(/^Use$/))) return false;
    await fightMenus(
      (m, st) => {
        if (!st.stones) {
          const i = m.labels.findIndex((l) => /^Stones?$/i.test(l));
          if (i >= 0) return ((st.stones = 1), i);
        }
        if (/^[A-D]$/.test(m.title)) {
          const c = want.find((w) => m.labels.includes(w));
          return c ?? null;
        }
        return null;
      },
      { max: 20 },
    );
    const got = holds([ITEMS.keyT, ITEMS.keyL, ITEMS.keyC][part]);
    B.note(got ? 'key part' : 'no key part', { part });
    return got;
  };
  /** At the prompt below: a command of A's menu (Commands). */
  const dCmd = async (label) => {
    await B.ready();
    if (!B.menu()) {
      B.key('A');
      await sleep(80);
      await B.ready();
    }
    const ok = await B.pick(label);
    if (!ok) await B.closeMenus();
    return ok;
  };
  /**
   * Below ground in the first person, goal after goal (`goals`: { stone: i } an altar's stone searched for, { key: altar }
   * the part at that altar room, { loc, z, x, y } a cell, { out: true } out by level 1's way up), planned afresh each
   * press as dungeonWalk.ts plans (the level as it stands, the rooms' sides for the party's size from the files): the
   * d-pad to turn and advance (by the compass where the whole map is up), A's menu to Klimb, Descend, Search, Cast Dispel
   * at a field, Ignite a torch in the dark; fights by bot.fight (a room's by bot.roomFight). 'done', 'raised', 'stuck'.
   */
  B.dungeon = async (goals, { budget = 30000, levels = null } = {}) => {
    /** `levels`: a shot and a kept save (that prefix and the level) each time the party comes onto a new level. */
    let lastZ = levels && g.inDungeon ? -1 : null;
    /** The move a heal was last tried on (once a move: the caster's magic comes back a point a move). */
    let healTried = -1;
    let healStocked = null;
    let raisedAt = -1;
    let restoredAt = -1;
    /** The move the heal to 0.85 before a room was last tried on (its own: the 0.7 heal's marks every move). */
    let roomHealAt = -1;
    let curedAt = -1;
    /** The turns passed before the room ahead, waiting for the casters' magic (Ruling 3 of plan 12e). */
    let waitedFor = 0;
    await mods;
    await dReady;
    const D = dmods.dungeon;
    const t0 = performance.now();
    const deaths = B.log.deaths;
    B.note('below', { goals: goals.map((x) => JSON.stringify(x)).join(' ') });
    // A stone's goal: the altar of the dungeon the party is in.
    const resolve = (goal) => {
      if (goal.stone === undefined || goal.loc !== undefined) return goal;
      const loc = 0x11 + goal.stone;
      const lv = dungeonFiles().get(loc).levels;
      for (let z = 0; z < 8; z++) for (let i = 0; i < 64; i++) if (lv[z][i] >> 4 === 0xb) return { ...goal, loc, z, x: i & 7, y: i >> 3 };
      return goal;
    };
    // A dungeon's deepest level (Valor's act): a way up on its eighth level, where the way down from the seventh comes out.
    const deepRoom = (goal) => {
      if (goal.deepest === undefined || goal.loc !== undefined) return goal;
      const loc = 0x11 + goal.deepest;
      const lv = dungeonFiles().get(loc).levels[7];
      for (let i = 0; i < 64; i++) if (lv[i] >> 4 === 1 || lv[i] >> 4 === 3) return { ...goal, loc, z: 7, x: i & 7, y: i >> 3 };
      return goal;
    };
    const keyRoom = (goal) => {
      if (goal.key === undefined || goal.loc !== undefined) return goal;
      // An altar room of the part on level 8 (room 15: x 3 Love, less Truth, more Courage) of the dungeon the party is in.
      // This dungeon's first, else another's (its sides lead between them: ALTAR_LINKS).
      for (const loc of [g.s.location, 0x17, 0x11, 0x12, 0x13, 0x14, 0x15, 0x16]) {
        const lv = dungeonFiles().get(loc)?.levels[7];
        for (let i = 0; lv && i < 64; i++) {
          const x = i & 7;
          if (lv[i] === 0xdf && (x === 3 ? 1 : x < 3 ? 0 : 2) === goal.key) return { ...goal, loc, z: 7, x, y: i >> 3 };
        }
      }
      return goal;
    };
    const list = goals.map(resolve).map(deepRoom);
    dList = list;
    let stuck = 0;
    // Where the party stood, and for how many presses with no fight: a walk that goes nowhere ends 'stuck'.
    let still = [null, 0];
    for (let k = 0; k < budget && alive(); k++) {
      if (B.log.deaths !== deaths) return 'raised';
      const goal = list.find((x) => !goalMet(x));
      if (!goal) {
        B.note('below done', { seconds: Math.round((performance.now() - t0) / 1000) });
        return 'done';
      }
      if (goal.key !== undefined && goal.loc === undefined && g.inDungeon) Object.assign(goal, keyRoom(goal));
      if (g.battle) {
        await B.fight();
        waitedFor = 0; // each room its own wait for the casters' magic
        continue;
      }
      await B.ready(4000);
      if (!g.inDungeon) {
        if (goal.out && g.s.location === 0) continue;
        return g.s.location === 1 ? 'raised' : 'out';
      }
      if (B.menu()) {
        await B.closeMenus();
        continue;
      }
      if (!B.atPrompt()) {
        // A page waiting (a message, the orb's question): A turns it.
        B.key('A');
        await sleep(60);
        continue;
      }
      const s = liveS;
      if (lastZ !== null && s.z > lastZ) {
        lastZ = s.z;
        B.note('level', { z: s.z + 1, hp: s.members.slice(0, s.size).map((m) => `${m.hp}${m.status}`) });
        await B.shot(`${levels}-${s.z + 1}`);
        if (await B.save()) await B.keep(`${levels}-${s.z + 1}`);
        await B.keepLog();
        continue;
      }
      const spot = `${s.location}.${s.z}.${s.x}.${s.y}.${s.facing}`;
      still = still[0] === spot ? [spot, still[1] + 1] : [spot, 0];
      if (still[1] > (g.s.mixtures[B.spellIndex('Dispel')] > 0 && !canDispel() ? 120 : 40)) {
        B.note('below: going nowhere', { at: spot, goal: JSON.stringify(goal) });
        return 'stuck';
      }
      // Auto combat All again for the corridors' fights (a room's walk out turns it off).
      if (g.options.autoCombat !== 'all') {
        await B.autoCombat('all');
        continue;
      }
      // A chest underfoot (a creature's, below: no town's): opened by the first awake.
      if ((D.here(g) & 0xf0) === 0x40) {
        if (await dCmd(/^Get chest$/)) {
          const who = s.members.slice(0, s.size).findIndex((m) => m.status === 'G' || m.status === 'P');
          if (B.menu()) await B.pick(Math.max(0, who));
          B.log.chests = (B.log.chests ?? 0) + 1;
          continue;
        }
      }
      // In the Abyss, Heal where a member is under 0.7 (mixtures and magic as they last), then a camp where the party is
      // under half its hit points (Ruling 3 of plan 12e): once a hundred moves.
      // The dead raised first where Resurrect is mixed (the 12e run went on down three short, none raised).
      if (goal.abyss !== undefined && raisedAt !== s.moves && (raisedAt = s.moves) && (await B.raiseAll())) continue;
      // The dead none living can ever raise (Resurrect's 45 magic past every living member's cap, or no mixture left):
      // with the grind cheats, Full restore, each recorded (bot.restoreReport) for tests of those losses later.
      if (
        goal.abyss !== undefined &&
        B.playerCheats() &&
        restoredAt !== s.moves &&
        !raiseable() &&
        (restoredAt = s.moves) >= 0 &&
        (await restoreDead())
      )
        continue;
      // Heal's mixtures topped up in the Abyss where they run low (grid run 4, 2026-12-16: 99 spent by the fifth level,
      // the party walked on at a tenth of its hit points into a room that slew it): by the cheat where the run takes
      // them, else from the reagents carried (bot.readySpell), once a level.
      if (goal.abyss !== undefined && healStocked !== s.z && s.mixtures[B.spellIndex('Heal')] < 15) {
        healStocked = s.z;
        // (No shop below: without the cheats, only what the reagents carried make.)
        const sp = B.spellIndex('Heal');
        const can = Math.min(99 - s.mixtures[sp], ...recipeOf(sp).map((r) => s.reagents[r]));
        if (B.grindCheats ? await B.readySpell('Heal', 99) : can > 0 && (await B.mix('Heal', can))) continue;
      }
      if (goal.abyss !== undefined && healTried !== s.moves && (healTried = s.moves) && (await B.healAll(0.7))) continue;
      // The poisoned cured where Cure is mixed (poison takes a point a move and nothing mends while it lasts).
      if (goal.abyss !== undefined && curedAt !== s.moves && (curedAt = s.moves) && (await B.cureAll())) continue;
      if (goal.abyss !== undefined && s.lastCamp !== Math.floor(s.moves / 100) && partyBelow(0.5)) {
        await dCmd(/^(Camp|Hole up)$/);
        await B.campWait();
        B.note('camped below', { z: s.z, hp: s.members.slice(0, s.size).map((m) => m.hp) });
        continue;
      }
      // Light where it is dark and torches are held.
      if (s.flying === 0 && s.torches > 0) {
        await dCmd(/^Ignite torch( \(?x\d+\)?)?$/); // (the torches held on its line: playList.ts counted)
        continue;
      }
      const way = dPlan([s.location, s.z, s.x, s.y, -1], reachedOf(goal));
      if (!way) {
        // No way while no caster has the magic for Dispel (a field the only way on): turns passed for it to come back
        // (Classic's lower levels have little magic), a while longer before giving up.
        const waitMagic = g.s.mixtures[B.spellIndex('Dispel')] > 0 && !canDispel();
        // A room's sides barred when it was left by another (bot.roomFight) the only way on: lifted and tried again, a
        // few times a level (grid run 1, 2026-12-16: the Abyss's first level, its chain of rooms, barred after a weak
        // walk out of the first, and the run given up at its mouth).
        const liftKey = `${s.location},${s.z}`;
        if (roomBarred.size && (barsLifted[liftKey] ?? 0) < 3) {
          barsLifted[liftKey] = (barsLifted[liftKey] ?? 0) + 1;
          B.note('below: bars lifted', { n: roomBarred.size, at: liftKey });
          roomBarred.clear();
          continue;
        }
        if (++stuck > (waitMagic ? 80 : 3)) {
          B.note('below: no way', { at: [s.location, s.z, s.x, s.y], goal: JSON.stringify(goal) });
          return 'stuck';
        }
        await press('B');
        continue;
      }
      stuck = 0;
      // In the Abyss, before a step into a room (its fight comes at once, and rooms open door to door): Heal to 0.85,
      // turns passed for the casters' magic where the mixtures last (forty a room at most) - Ruling 3 of plan 12e.
      if (goal.abyss !== undefined && typeof way.first === 'number') {
        const [nx, ny] = D.stepFrom(s.x, s.y, way.first);
        const room = (dLevel(s.location, s.z)[ny * 8 + nx] & 0xf0) === 0xd0;
        const sp = B.spellIndex('Heal');
        if (room && partyBelow(0.85) && g.s.mixtures[sp] > 0 && waitedFor < 40) {
          if (roomHealAt !== s.moves && (roomHealAt = s.moves) >= 0 && (await B.healAll(0.85))) continue;
          waitedFor++;
          still = [null, 0]; // a wait, not a walk that goes nowhere
          await press('B');
          continue;
        }
        if (!room) waitedFor = 0;
      }
      if (way.first === 'here') {
        if (goal.abyss !== undefined) {
          // On the altar: its question answered; the eighth's, the chamber played to its end (or the party sent out).
          const r = await B.answerAltar(goal.abyss);
          if (goal.abyss === 7 && r !== 'no effect') return r;
        } else if (goal.stone !== undefined)
          await dCmd(/^Search( \(altar\))?$/); // named by what it does there (dungeonPlay.ts)
        else if (goal.key !== undefined) await press('B');
        else if (!goal.out) return 'done';
        continue;
      }
      if (way.first === 'up' || way.first === 'out') {
        await dCmd(/^(Klimb|Climb)$/);
        continue;
      }
      if (way.first === 'down') {
        await dCmd(/^Descend$/);
        continue;
      }
      const f = way.first;
      if (dmods.levelMap.byCompass(g)) {
        await press(FACING_KEY[f]);
        continue;
      }
      if (s.facing !== f) {
        await press(((f - s.facing) & 3) === 1 ? 'right' : 'left');
        continue;
      }
      if (D.ahead(g) === 0xa1) {
        if (!(await B.cast('Dispel'))) await press('B');
        continue;
      }
      await press('up');
    }
    return 'budget';
  };
  /** The dungeon of location `loc` (17-23) entered from its square on foot. Whether below. */
  B.enterDungeon = async (loc) => {
    await B.toPrompt();
    if (g.inDungeon && g.s.location === loc) return true;
    if (g.town) await B.leave();
    if (!(await B.travel(...B.square(loc)))) return false;
    if (B.ship()) await B.cmd(/^(X-it|Disembark)$/);
    if (B.onHorse()) await B.cmd(/^Dismount$/);
    await B.toPrompt();
    await B.cmd(/^Enter$/);
    await B.ready(4000);
    return g.inDungeon;
  };
  /**
   * The dungeons (17-22) whose way up comes out on Lord British's castle's land or one the gates reach from it: the ways
   * out a walk below may take (plan 12d: out by Shame's, on its isle of four squares, the party was left with no ship).
   */
  B.goodExits = () => {
    const home = B.region(...B.square(1));
    return [0x11, 0x12, 0x13, 0x14, 0x15, 0x16].filter((l) => {
      const r = B.region(...B.square(l));
      return r === home || (r >= 0 && B.gateRoute(r, home) !== null);
    });
  };
  /** A dungeon's stone (dungeons 17-22: stone loc - 17): in, to its altar, Search, out again. What came of it. */
  B.stoneAt = async (loc, { keep = 'stone' } = {}) => {
    const i = loc - 0x11;
    if (g.s.stones & (1 << i)) return 'held';
    await B.mend();
    await B.readySpell('Dispel', 6);
    if (!(await B.enterDungeon(loc))) return 'not entered';
    // Out by its own way up, or by one on the castle's land (never another isle's).
    const r = await B.dungeon([{ stone: i }, { out: true, locs: [...new Set([loc, ...B.goodExits()])] }]);
    B.note('stone', { loc, r, held: (g.s.stones & (1 << i)) !== 0 });
    if (!g.inDungeon && !g.battle) {
      await B.toPrompt();
      if (g.s.location === 0) {
        await B.save();
        await B.keep(`${keep}-${loc}`);
        await B.keepLog();
      }
    }
    return r;
  };
  /**
   * A dungeon (17-23) taken to its deepest level, its eighth (Valor's act, the owner's 2026-12-18): in, down, and out by
   * its own way up or one on the castle's land, as a stone's push (stoneAt). What came of it.
   */
  B.deepestAt = async (loc, { keep = 'deepest' } = {}) => {
    const d = loc - 0x11;
    if (g.karma.done.includes(`a:deepest:${d}`)) return 'reached';
    await B.mend();
    await B.readySpell('Dispel', 6);
    if (!(await B.enterDungeon(loc))) return 'not entered';
    const r = await B.dungeon([{ deepest: d }, { out: true, locs: [...new Set([loc, ...B.goodExits()])] }], { levels: `${keep}-${loc}` });
    B.note('deepest', { loc, r, reached: g.karma.done.includes(`a:deepest:${d}`) });
    if (!g.inDungeon && !g.battle) {
      await B.toPrompt();
      if (g.s.location === 0) {
        await B.save();
        await B.keep(`${keep}-${loc}`);
        await B.keepLog();
      }
    }
    return r;
  };
  /**
   * The key's three parts (Ruling 4): into Hythloth from the castle, down to its eighth level, each part's altar room
   * (its stones Used on the middle), and out by Hythloth's mouth. What came of it.
   */
  B.keyParts = async () => {
    await B.moment('quest-key-parts');
    await dReady;
    const missing = [0, 1, 2].filter((p) => !holds([ITEMS.keyT, ITEMS.keyL, ITEMS.keyC][p]));
    if (!missing.length) return 'held';
    // Only the parts whose four stones are all held (each wants the white one too): else nothing to Use them for.
    const parts = missing.filter((p) => (g.s.stones & dmods.search.KEY_COLOURS[p]) === dmods.search.KEY_COLOURS[p]);
    if (!parts.length) return 'stones lacking';
    await B.mend();
    await B.readySpell('Dispel', 8);
    // Down from where the party stands where its land has a dungeon's way in (an isle's: Shame's), else Hythloth from
    // the castle; out by a way up on the castle's land.
    const here = B.region(...(g.town ? B.square(g.s.location) : [g.s.x, g.s.y]));
    // Only a dungeon whose eighth level holds every part's altar room wanted (grid run 2, 2026-12-16: down Despise, whose
    // eighth level has Love's alone, the walk to Truth's in Hythloth went nowhere): else Hythloth from the castle.
    const altarsIn = (l) => {
      const lv = dungeonFiles().get(l)?.levels[7];
      return parts.every((p) => lv?.some((t, i) => t === 0xdf && ((i & 7) === 3 ? 1 : (i & 7) < 3 ? 0 : 2) === p));
    };
    const local = [0x11, 0x12, 0x13, 0x14, 0x15, 0x16].find((l) => B.region(...B.square(l)) === here && altarsIn(l));
    // Below in a dungeon without the altars wanted (a run resumed in Despise): up and out first, X-it where mixed.
    if (g.inDungeon && g.s.location !== 0x17 && !altarsIn(g.s.location)) {
      if (g.s.mixtures[B.spellIndex('X-it')] > 0) await B.cast('X-it');
      if (g.inDungeon) await B.dungeon([{ out: true }]);
      if (g.inDungeon) return 'stuck below';
    }
    // Below already (taken up there): on from where the party stands.
    // Tried again where a fight on the way or the horse turned the party from the door (Story's and Modern's runs gave
    // up here twice, a step from Despise's).
    for (let t = 0; t < 3 && !g.inDungeon && alive(); t++) {
      if (local) await B.enterDungeon(local);
      else await intoHythloth();
    }
    if (!g.inDungeon) return 'not below';
    const r = await B.dungeon([...parts.map((p) => ({ key: p })), { out: true, locs: B.goodExits() }]);
    B.note('key parts', { r, items: g.s.items });
    return r;
  };

  // --- The end (plan 12e): bell, book and candle at the mouth, the Abyss's altars, the Codex's chamber, the ending.
  let endMods = null;
  const endReady = Promise.all([import('/src/u4/data/codexText.ts'), import('/src/u4/game/abyss.ts')]).then(
    ([codexText, abyss]) => (endMods = { codexText, abyss }),
  );
  /** Whether the party has under `f` of its hit points in all (the dead counted at none). */
  const partyBelow = (f) => {
    const m = g.s.members.slice(0, g.s.size);
    return m.reduce((n, x) => n + (x.status === 'D' ? 0 : x.hp), 0) < f * m.reduce((n, x) => n + x.maxHp, 0);
  };
  /** The Use list's line for a thing (use.ts held: its word from AVATAR.EXE's list, capitalised), as a pattern. */
  const useLine = (what) => {
    const w = g.data.exe.items.use.words.find((x) => x.what === what)?.word ?? what;
    return new RegExp(`^${w}$`, 'i');
  };
  /**
   * The Abyss opened (use.ts C_0487, C_04C0, C_0501): to the mouth's square on foot, then the bell rung, the book read
   * and the candle lit there, in that order - each only where it is still to be used. Whether the mouth is open.
   */
  B.openAbyss = async () => {
    await endReady;
    const A = endMods.abyss;
    await B.toPrompt();
    if (A.abyssOpen(g) && A.atMouth(g)) return true;
    // The Abyss compared's runs start at the mouth (bot.abyssRun): there by Go to... where the party stands elsewhere
    // (grid run 1's late save, 2026-12-17: the isle's inlet crowded with the pirates' parked ships, the fleet's run
    // swapping from ship to ship and never ashore).
    if (B.mouthByCheat && !g.inDungeon && !A.atMouth(g)) {
      if (g.town) await B.leave();
      await B.cheat(/^Go to\.\.\.$/, new RegExp(`^${g.data.exe.placeNames[ABYSS_LOC - 1]}$`));
      await B.toPrompt();
      B.note('to the mouth by cheat', { at: A.atMouth(g) });
    }
    // By sea (the isle's inlet is the only way, and its fleet waits there: bot.runFleet), then on to the mouth.
    if (g.town) await B.leave();
    // The fleet's run failed (the ship sunk, or none to sail): no voyage into the inlet by other means.
    if (B.region(g.s.x, g.s.y) !== B.region(...MOUTH) && !(await B.runFleet())) return false;
    if (!(await B.travel(...MOUTH))) return false;
    await B.toPrompt();
    if (B.ship()) await B.cmd(/^(X-it|Disembark)$/);
    if (B.onHorse()) await B.cmd(/^Dismount$/);
    await B.toPrompt();
    if (!A.atMouth(g)) return false;
    await B.moment('abyss-mouth');
    // The skull cast in while the party stands here (every virtue up 10, gone for good).
    if (holds(ITEMS.skull)) {
      await B.use(/^Skull$/i);
      B.note(holds(ITEMS.castSkull) ? 'skull cast' : 'skull not cast');
    }
    for (const what of ['bell', 'book', 'candle']) {
      if (g.s.items & (1 << A.USED[what])) continue;
      await B.use(useLine(what));
      B.note(g.s.items & (1 << A.USED[what]) ? `${what} used` : `${what} not used`);
    }
    if (A.abyssOpen(g)) await B.shot('e-mouth-open');
    return A.abyssOpen(g) && A.atMouth(g);
  };
  /**
   * The pirate fleet at the Abyss's inlet (wanderers.ts afterStep, C_280A: a step east onto the inlet's square brings
   * AVATAR.EXE's eight pirates into the lagoon beyond). The only way to the isle by sea is that square, the inlet a
   * channel a square wide between mountains (WORLD.MAP), and a ship that waits in the lagoon or the channel is sunk by
   * the fleet's broadsides (the 12e run's first descents: four deaths, one with the wheel's hull of 99 waiting in the
   * channel). So the ship waits west of the inlet, the fleet not yet come, for a wind that does not hold her back going
   * east (move.ts windLets: into it one move in four), takes the wheel's hull, and runs east along the inlet's row
   * through the lagoon to its east shore (the fleet's eight lie off that row, none lined up across its bows at the
   * start), X-its and steps ashore. Whether ashore on the isle.
   */
  B.runFleet = async ({ windWait = 400 } = {}) => {
    const [ix, iy] = [0xdd, 0xe0];
    const W = g.data.world;
    // The lagoon's east shore on the inlet's row: the first land east of the inlet.
    let shore = ix + 1;
    while (shore < ix + 20 && W[iy * 256 + shore] < 0x02) shore++;
    // Aboard in the lagoon already (a run before given up there, boxed in by the ships left): on from where she lies.
    const inside = !!B.ship() && g.s.x >= ix && g.s.x < shore && Math.abs(g.s.y - iy) <= 8;
    if (!inside && !(await B.sailTo(ix - 1, iy))) return false;
    if (!inside) await B.mountWheel();
    const deaths = B.log.deaths;
    // A wind that blows from the east (U.play.wind 2: toward the west) holds the ship back: waited out here.
    if (!inside) await B.waitUntil(() => U.play?.wind !== 2 || !B.ship(), windWait);
    B.note('fleet', { hull: g.s.hull, wind: U.play?.wind });
    // East, a press at a time (a ship turns before she sails another way; the wind may hold her): to the square before
    // the shore, then X-it and ashore.
    // Each press planned afresh over the lagoon's water round whatever stands on it (a pirate, or a ship a beaten one
    // left - the run's fourth sinking was a ship pressed east against one for twenty turns under the fleet's fire); a
    // pirate in the way and beside, attacked (boarded).
    const n = liveMonsters;
    const craftAt = (x, y) =>
      [...Array(32).keys()].some((i) => n.baseTile[i] >= 0x10 && n.baseTile[i] <= 0x13 && n.x[i] === x && n.y[i] === y);
    const takenAt = (x, y) => [...Array(32).keys()].some((i) => n.baseTile[i] && n.x[i] === x && n.y[i] === y);
    const near = (x, y) => DIRS.map(([name, dx, dy]) => [name, x + dx, y + dy]);
    const inLagoon = (x, y) => x >= ix && x < shore && Math.abs(y - iy) <= 8 && sailable(W[y * 256 + x]);
    /**
     * The squares a party on foot crosses to the shore: the landing (the water before it), and the ships left on the
     * lagoon joined to it - a beaten pirate's ship or a sunk party's lay on the landing itself in the run, and a ship
     * cannot sail onto another's square, but a party on foot steps across them.
     */
    const footway = () => {
      const out = new Set([`${shore - 1},${iy}`]);
      const queue = [[shore - 1, iy]];
      if (!craftAt(shore - 1, iy)) return out;
      for (let h = 0; h < queue.length; h++)
        for (const [, x, y] of near(...queue[h]))
          if (!out.has(`${x},${y}`) && inLagoon(x, y) && craftAt(x, y)) {
            out.add(`${x},${y}`);
            queue.push([x, y]);
          }
      return out;
    };
    /** Where the ship may stop to X-it: the landing if nothing stands there, else a free square beside the footway. */
    const stops = () => {
      const way = footway();
      if (!takenAt(shore - 1, iy)) return new Set([`${shore - 1},${iy}`]);
      const out = new Set();
      for (const k of way)
        for (const [, x, y] of near(...k.split(',').map(Number)))
          if (inLagoon(x, y) && !takenAt(x, y) && !way.has(`${x},${y}`)) out.add(`${x},${y}`);
      return out;
    };
    // Each press planned afresh over the lagoon's water round whatever stands on it (a pirate, or a ship a beaten one
    // left - the run's fourth sinking was a ship pressed east against one for twenty turns under the fleet's fire); a
    // pirate in the way and beside, attacked (boarded).
    const lagoonStep = (goals, from = [g.s.x, g.s.y]) => {
      const seen = new Map([[from.join(','), null]]);
      const queue = [from];
      for (let h = 0; h < queue.length; h++) {
        const [x, y] = queue[h];
        for (const [name, nx, ny] of near(x, y)) {
          const k = `${nx},${ny}`;
          if (seen.has(k) || !inLagoon(nx, ny) || takenAt(nx, ny)) continue;
          seen.set(k, seen.get(`${x},${y}`) ?? name);
          if (goals.has(k)) return seen.get(k);
          queue.push([nx, ny]);
        }
      }
      return null;
    };
    /** The steps on foot over the ships joined to the party's to one from which open water leads to a stop, or null. */
    const shipHop = () => {
      const seen = new Map([[`${g.s.x},${g.s.y}`, []]]);
      const queue = [[g.s.x, g.s.y]];
      for (let h = 0; h < queue.length; h++) {
        const [x, y] = queue[h];
        for (const [name, nx, ny] of near(x, y)) {
          const k = `${nx},${ny}`;
          if (seen.has(k) || !inLagoon(nx, ny) || !craftAt(nx, ny)) continue;
          const steps = [...seen.get(`${x},${y}`), name];
          seen.set(k, steps);
          if (lagoonStep(stops(), [nx, ny]) || stops().has(k)) return steps;
          queue.push([nx, ny]);
        }
      }
      return null;
    };
    for (let k = 0; k < 160 && alive() && B.ship() && !stops().has(`${g.s.x},${g.s.y}`); k++) {
      if (B.log.deaths !== deaths) return false;
      await B.toPrompt();
      const d = lagoonStep(stops());
      if (d) {
        await B.step(d);
        continue;
      }
      // Boxed in by the ships beaten pirates left (and mountains): out on foot across them to one with open water to
      // the landing, and aboard her.
      const hop = shipHop();
      if (hop) {
        await B.cmd(/^(X-it|Disembark)$/);
        for (const step of hop) {
          await B.toPrompt();
          await B.step(step);
        }
        await B.toPrompt();
        await B.cmd(/^Board$/);
        B.note('fleet hop', { at: [g.s.x, g.s.y], aboard: !!B.ship() });
        continue;
      }
      const beside = DIRS.find(([, dx, dy]) =>
        [...Array(8).keys()].some((i) => n.baseTile[i] === 0x80 && n.x[i] === g.s.x + dx && n.y[i] === g.s.y + dy),
      );
      if (!(beside && (await B.cmd(new RegExp(`^Attack \\(${DIR_WORD[beside[0]]}\\)$`))))) await B.pass(1);
      await B.toPrompt(20000);
    }
    if (B.log.deaths !== deaths || !B.ship() || !stops().has(`${g.s.x},${g.s.y}`)) {
      B.note('fleet run', { at: [g.s.x, g.s.y], hull: g.s.hull, sunk: B.log.deaths !== deaths });
      return false;
    }
    // Off the ship, and on foot across the footway's ships to the shore.
    const way = footway();
    await B.cmd(/^(X-it|Disembark)$/);
    for (let k = 0; k < 12 && alive() && g.s.x !== shore; k++) {
      await B.toPrompt();
      const seen = new Map([[`${g.s.x},${g.s.y}`, null]]);
      const queue = [[g.s.x, g.s.y]];
      let first = null;
      for (let h = 0; h < queue.length && !first; h++)
        for (const [name, x, y] of near(...queue[h])) {
          const key = `${x},${y}`;
          if (seen.has(key) || !(way.has(key) || (x === shore && y === iy))) continue;
          seen.set(key, seen.get(queue[h].join(',')) ?? name);
          if (x === shore && y === iy) first = seen.get(key);
          queue.push([x, y]);
        }
      if (!first) break;
      await B.step(first);
    }
    B.note('fleet run', { at: [g.s.x, g.s.y], hull: g.s.hull });
    return B.region(g.s.x, g.s.y) === B.region(...MOUTH);
  };
  /**
   * An altar of the Abyss answered (abyss.ts abyssAltar): Use stones, then the level's own virtue and stone from their
   * menus - level z's by the game's own lists (the virtues' names, the stones' colours), read now. The eighth's opens the
   * Codex's chamber, played by bot.codex(). 'answered', 'no effect', or the chamber's end.
   */
  B.answerAltar = async (z) => {
    await endReady;
    const virtue = virtueNames()[z];
    const colour = g.data.exe.items.stoneColours[z];
    await B.shot(`e-altar-${z + 1}`);
    await B.moment(`abyss-altar-${z + 1}`);
    if (!(await dCmd(/^Use stones$/))) return 'no effect';
    const st = {};
    for (let k = 0; k < 12 && alive(); k++) {
      await B.ready(3000);
      const m = B.menu();
      if (!m) break;
      if (!st.virtue && m.labels.includes(virtue)) {
        st.virtue = await B.pick(virtue);
        continue;
      }
      if (st.virtue && !st.colour && m.labels.includes(colour)) {
        st.colour = await B.pick(colour);
        if (z === 7) break;
        continue;
      }
      // A menu neither answer is on: left (B is 1985's empty answer: nothing said, nothing lost).
      await B.closeMenus();
      break;
    }
    if (z === 7 && st.colour) return B.codex();
    await B.ready(3000);
    const ok = altarAnswered(z);
    (B.log.altars ??= []).push([g.s.moves, z + 1, ok]);
    B.note(ok ? 'altar answered' : 'altar: no effect', { level: z + 1 });
    return ok ? 'answered' : 'no effect';
  };
  /**
   * The Codex's chamber (codex.ts C_31F4), every menu answered by its title from the game's own lists: the Word by the
   * passage's syllables in order (each list's next, the word so far in its title), each of the eleven by its place in
   * the list of answers (question q's line q: the virtues, then the principles), the last spelt from the infinity
   * word's letters (the runes' letters offered), then Done; every page turned with A (never a bare A at a menu: Review
   * Focus 1). The log and pictures kept before the ending's last press, which reloads the page to the title. 'the end',
   * 'sent out', or why it stopped.
   */
  /** codex.ts ending: the voice's pages, the vertigo's, the circle's - every page but the congratulations (the files'). */
  const endingPages = () => g.data.exe.end.ending.length;
  B.codex = async () => {
    await endReady;
    await B.moment('codex');
    codexBegun = true;
    const exe = g.data.exe;
    const parts = endMods.codexText.syllables(exe.codex.passage);
    const answers = [...virtueNames(), ...exe.codex.principles.map((p) => p.charAt(0).toUpperCase() + p.slice(1))];
    const infinity = exe.codex.infinity.toUpperCase();
    const t0 = performance.now();
    const k0 = B.log.keys;
    let asked = 0;
    /** The ending's pages turned since the last answer was taken, or null before it. */
    let ending = null;
    const shot = new Set();
    const once = async (name) => {
      if (shot.has(name)) return;
      shot.add(name);
      await B.shot(name);
    };
    B.note('codex', { size: g.s.size, karma: meters().join(',') });
    for (let n = 0; n < 4000 && alive(); n++) {
      if (!g.inDungeon && g.s.location === 0) {
        B.note('codex: sent out', { asked, at: [g.s.x, g.s.y] });
        codexBegun = false;
        return 'sent out';
      }
      await B.ready(4000);
      const m = B.menu();
      if (m) {
        await sleep(150);
        if (m.title.startsWith('Word:')) {
          await once('e-codex-word');
          const word = m.title.slice(5).trim().toLowerCase();
          const i = parts.findIndex((_, k) => parts.slice(0, k).join('').toLowerCase() === word);
          const next = parts[i];
          if (i < 0 || !m.labels.includes(next)) {
            B.note('codex: syllable not offered', { picked: word.length, of: parts.length });
            return 'syllable not heard';
          }
          await B.pick(next);
        } else if (m.title === 'Answer') {
          // Question q's answer is the list's line q (codex.ts answers); the questions come in order, a right answer
          // the next (the screen's rows mix the log with the panel's, so the question is counted, not read).
          if (asked === 0 || asked === 7) await once(`e-codex-question-${asked + 1}`);
          if (!(await B.pick(answers[asked]))) {
            B.note('codex: answer not offered', { q: asked });
            return 'answer not offered';
          }
          asked++;
        } else if (m.title.startsWith('Answer:')) {
          await once('e-codex-last');
          const picked = m.title.slice(7).trim().toUpperCase();
          const whole = m.labels.find((l) => l.toUpperCase() === infinity);
          if (picked === infinity) {
            await B.pick('Done');
            ending = 0;
          } else if (!picked && whole) {
            // The whole word offered (Story's and Modern's six, or Cheats' Add word): chosen, the answer taken.
            await B.pick(whole);
            ending = 0;
          } else {
            const letter = m.labels.find((l) => l.toUpperCase() === infinity[picked.length]);
            if (!letter) {
              B.note('codex: letter not offered', { at: picked.length });
              return 'letter not offered';
            }
            await B.pick(letter);
          }
        } else {
          B.note('codex: a menu not the chamber’s', { title: m.title });
          return 'unknown menu';
        }
        continue;
      }
      if (!B.waiting()) {
        await sleep(100);
        continue;
      }
      // A page waiting for a key. After the last answer the ending's pages, counted (codex.ts ending: ten pages, then the
      // congratulations, whose press reloads the page): pictures at the symbol, the stone circle and the last; the log
      // kept before the last press.
      if (ending !== null) {
        ending++;
        if (ending === 1) await once('e-ending-symbol');
        // The circle of stones shown with the page after the voice's six and the vertigo's (codex.ts VOICE_PAGES).
        if (ending === 8) await once('e-ending-stones');
        if (ending >= endingPages() + 1) {
          await once('e-congratulations');
          const row = { seconds: Math.round((performance.now() - t0) / 1000), keys: B.log.keys - k0, moves: g.s.moves };
          B.log.end = row;
          B.note('the end', row);
          await B.keepLog('e-log');
          await B.keepLog();
          if (B.endingHold) await sleep(B.endingHold);
          B.key('A');
          return 'the end';
        }
      }
      B.key('A');
      // bot.endingHold (ms): each ending page held that long before its key, for pictures of it (the end's check).
      await sleep(ending !== null && B.endingHold ? B.endingHold : 200);
    }
    return 'budget';
  };
  /**
   * Each member awake under `below` of their hit points healed by Heal (Cast, the caster with the most magic, the
   * member), the most hurt first, while mixtures and magic last. How many were healed.
   */
  B.healAll = async (below = 0.7) => {
    const sp = B.spellIndex('Heal');
    let n = 0;
    for (let k = 0; k < 16 && alive(); k++) {
      const m = g.s.members.slice(0, g.s.size);
      const hurt = m
        .map((x, i) => [i, x.hp / x.maxHp])
        .filter(([i, f]) => f < below && m[i].status !== 'D')
        .sort((a, b) => a[1] - b[1]);
      if (!hurt.length || g.s.mixtures[sp] < 1 || casterFor(sp) < 0) break;
      const hp = m[hurt[0][0]].hp;
      if (!(await B.cast('Heal', { target: hurt[0][0] }))) break;
      if (m[hurt[0][0]].hp > hp) n++;
    }
    if (n) B.note('healed', { n, hp: g.s.members.slice(0, g.s.size).map((x) => `${x.hp}${x.status}`) });
    return n;
  };
  /** Ruling 1 of plan 12e: mended (Lord British for any member under 0.8), food, torches, Dispel and Cure, before the Abyss. */
  B.endMeans = async () => {
    // From the Abyss's isle (no shop, no gate): aboard the ship first, that every shore's shops and healers are in reach.
    await B.toPrompt();
    // The ship left by the mouth may be gone (a pirate's broadside clears whatever thing its shot meets, C_5569): a
    // pirate's taken from the shore then (bot.huntShip), as 12d's Ruling 1 hunts again for a ship lost.
    if (!g.town && !B.ship() && !(shopsOf('guild').length && shopsOf('healer').length)) {
      if (!(await B.toShip())) {
        B.note('end: no ship, hunting');
        await B.huntShip({ max: 3000 });
      }
    }
    await B.mend({ below: 0.8 });
    // With the players' cheats, the purse and the torches by them first (the Abyss compared, 2026-12-17: run 3's grind
    // came to the mouth with no gold, bought no torch, and was stuck in the dark of the first level).
    if (B.playerCheats()) {
      await B.funds({ low: 1000, want: 1500, keep: 'end-funds' });
      for (let i = 0; i < 3 && g.s.torches < 20; i++) await B.cheat(/^Gems, keys, torches$/);
    }
    await B.provision({ food: 600, torches: 20, keys: 0, cures: 20 });
    // The Abyss's rooms want many (the 12e run's descents used 12 Dispels and 55 Heals by its fifth level).
    await B.readySpell('Dispel', 30);
    // Heal for the Abyss's corridors between its rooms (auto combat casts nothing; camps come once a hundred moves).
    await B.readySpell('Heal', 120);
    await B.readySpell('Undead', 30);
    await B.readySpell('Resurrect', 20);
    await B.readySpell('Cure', 30);
    if (partyBelow(0.8)) await B.mend({ below: 0.8 });
    return { torches: g.s.torches, dispel: g.s.mixtures[B.spellIndex('Dispel')], food: Math.floor(g.s.food / 100) };
  };
  /** Into the Abyss (opened first) and down its eight altars to the Codex: what came of it (bot.dungeon's, the chamber's). */
  B.abyss = async ({ levels = 'e-level' } = {}) => {
    await dReady;
    await endReady;
    if (!(g.inDungeon && g.s.location === ABYSS_LOC)) {
      if (!(await B.openAbyss())) return 'not open';
      await B.toPrompt();
      codexBegun = false;
      await B.cmd(/^Enter$/);
      await B.ready(4000);
      if (!g.inDungeon) return 'not entered';
      B.note('into the abyss');
    }
    return B.dungeon(
      [...Array(8).keys()].map((z) => ({ abyss: z })),
      { budget: 80000, levels },
    );
  };
  /**
   * The leg of plan 12e from where it stands (`save-b-skull-cast`): the means, the mouth opened, the Abyss and the
   * Codex - again after a raising, three descents at most (Ruling 4). A save kept after each step (`keep` its prefix),
   * the seconds, moves and deaths in `bot.log.leg`. What came of it.
   */
  B.end = async ({ keep = 'e', descents = 3 } = {}) => {
    await endReady;
    const out = [];
    const step = async (name, run) => {
      const [t0, m0, d0, k0] = [performance.now(), g.s.moves, B.log.deaths, B.log.keys];
      let r;
      try {
        r = await run();
      } catch (e) {
        r = `error: ${e.message}`;
      }
      const row = {
        step: name,
        r: JSON.stringify(r)?.slice(0, 120),
        seconds: Math.round((performance.now() - t0) / 1000),
        moves: g.s.moves - m0,
        keys: B.log.keys - k0,
        deaths: B.log.deaths - d0,
      };
      (B.log.leg ??= []).push(row);
      out.push(row);
      B.note('leg', row);
      if (r !== 'the end' && !g.battle && (await B.toPrompt(3000))) {
        if (g.town) await B.leave();
        await B.save();
        await B.keep(`${keep}-${name}`);
        await B.keepLog(`${keep}-log`);
      }
      return r;
    };
    for (let d = 0; d < descents && alive(); d++) {
      const inside = g.inDungeon && g.s.location === ABYSS_LOC;
      const mixed = (name, n) => g.s.mixtures[B.spellIndex(name)] >= n;
      if (!inside && (partyBelow(0.8) || g.s.torches < 10 || !mixed('Dispel', 20) || !mixed('Heal', 60)))
        await step(d ? `means-${d}` : 'means', () => B.endMeans());
      if (!inside && !endMods.abyss.abyssOpen(g)) await step('open', () => B.openAbyss());
      const r = await step(d ? `abyss-${d}` : 'abyss', () => B.abyss({ levels: `${keep}-level` }));
      if (r === 'the end') return out;
      // Raised, sent out, or the mouth not reached (a voyage lost at sea): again, from where the party stands.
      if (!['raised', 'sent out', 'not open', 'not entered', 'out'].includes(r)) return out;
    }
    return out;
  };

  /** Whether every setting of `set` is the game's now. */
  const settingsHeld = (set) => Object.entries(set).every(([k, v]) => g.options[k] === v);
  /**
   * Settings `set` put over the game's, as the Pause menu's lines put them (menu.ts optionsMenu): kept, applied, the view
   * drawn again in them. 'set', or 'not all held' (a look this install has not: Upgrade VGA without the Upgrade).
   */
  B.useSettings = async (set) => {
    const { saveOptions } = await import('/src/game/settings.ts');
    // The settings that lay the screen out (pause.ts screenOf): changed, the screen laid out again as the Pause menu
    // does (play.ts relayout) - else the other interface's panel line was left under the new one (2026-12-19: the
    // food line twice after Enhanced -> Retro, in the bot's screenshots alone).
    const screen = () => [g.options.tileSet, g.options.tiles, g.options.font].join();
    const was = screen();
    Object.assign(g.options, set);
    saveOptions(g.options);
    g.hooks.applyOptions?.(g.options);
    if (g.inPlay && screen() !== was) await g.play?.relayout?.();
    g.play?.settingChanged?.();
    U.play?.refresh?.();
    const held = settingsHeld(set);
    B.note('settings', { held, tiles: g.options.tiles, tileSet: g.options.tileSet, rules: g.options.rules });
    return held ? 'set' : 'not all held';
  };
  /** The machine's settings in every grid run: the effects heard and no music, nothing paused or slowed. */
  const GRID_MACHINE = { musicLevel: 0, effectsLevel: 8, autoPause: false, batterySaver: false, input: 'controller', maxInput: 'medium' };
  /**
   * The test grid (the owner's, 2026-12-16): eight full runs, one for each of Ultima IV's looks, from the updated game
   * whole (1) to the most retro (8, Apple //e's green under Retro and Classic), every value of every setting played in
   * one of them, Quick fights on in all; each run's gypsy reading a virtue of its own, all eight openings among them.
   * `virtue` is its index (virtue.ts: Honesty 0 ... Humility 7).
   */
  const ENHANCED = { tileSet: 'standard', dungeonMap: 'small' };
  const RETRO = { tileSet: 'original', smoothMotion: false, statusLetters: false, dungeonView: 'mini' };
  const GRID_RUN = (rules, virtue, look) => ({ rules, virtue, settings: { ...look, rules, quickFights: true, ...GRID_MACHINE } });
  B.GRID = {
    1: GRID_RUN('modern', 5, {
      ...ENHANCED,
      tiles: 'modern-pc',
      ranged: 'u5',
      autoAim: true,
      dialog: 'play',
      font: 'sixtyfour',
      soundChoice: 'classical',
      shader: 'Off',
      smoothMotion: true,
      statusLetters: false,
      dungeonView: 'mini',
    }),
    2: GRID_RUN('story', 1, {
      ...ENHANCED,
      tiles: 'pc-ega',
      ranged: 'u5',
      autoAim: true,
      dialog: 'play',
      font: 'legible',
      soundChoice: 'electronic',
      shader: 'Hyllian CRT',
      smoothMotion: true,
      statusLetters: true,
      dungeonView: 'full',
    }),
    3: GRID_RUN('modern', 0, {
      ...ENHANCED,
      tiles: 'pc-vga',
      ranged: 'u4',
      autoAim: false,
      dialog: 'log',
      font: 'dyslexic',
      soundChoice: 'ambient',
      shader: 'Aperture grille',
      smoothMotion: false,
      statusLetters: false,
      dungeonView: 'mini',
    }),
    4: GRID_RUN('classic', 2, {
      ...ENHANCED,
      tiles: 'c64',
      ranged: 'u5',
      autoAim: true,
      dialog: 'log',
      font: 'dos',
      soundChoice: 'upgrade',
      shader: 'CRT',
      smoothMotion: true,
      statusLetters: true,
      dungeonView: 'full',
    }),
    5: GRID_RUN('story', 6, {
      ...RETRO,
      tiles: 'pc-cga',
      ranged: 'u5',
      autoAim: true,
      dialog: 'play',
      font: 'sixtyfour',
      soundChoice: 'ambient',
      shader: 'Sameboy LCD',
      dungeonMap: 'small',
    }),
    6: GRID_RUN('modern', 3, {
      ...RETRO,
      tiles: 'apple2',
      ranged: 'u4',
      autoAim: false,
      dialog: 'log',
      font: 'legible',
      soundChoice: 'electronic',
      shader: 'Scanlines',
      dungeonMap: 'full',
    }),
    7: GRID_RUN('classic', 4, {
      ...RETRO,
      tiles: 'apple2c',
      ranged: 'u4',
      autoAim: true,
      dialog: 'play',
      font: 'dyslexic',
      soundChoice: 'classical',
      shader: 'Soft glow',
      dungeonMap: 'small',
    }),
    8: GRID_RUN('classic', 7, {
      ...RETRO,
      tiles: 'apple2e',
      ranged: 'u4',
      autoAim: false,
      dialog: 'log',
      font: 'dos',
      soundChoice: 'upgrade',
      shader: 'Aperture grille',
      dungeonMap: 'off',
    }),
  };
  /** Grid run `n`'s name: its number and look ('8-apple2e'), its saves' prefix and its moments' folder. */
  B.gridName = (n) => `${n}-${B.GRID[n].settings.tiles}`;
  /**
   * Grid run `n` (B.GRID) from the title, or on from where it stands after a reload: its rules, its virtue's reading, its
   * settings, its saves kept as `g<n>-...`, its status as `status-g<n>`, its story moments in showcase4/full/<n>-<look>/.
   * `only`: the full run's steps to play (bot.fullRun).
   */
  B.gridRun = async (n, { only = null } = {}) => {
    const run = B.GRID[n];
    if (!run) throw new Error(`No grid run ${n}`);
    // A fresh log for another run's page, or after a run's end (run 5 began on run 2's log, its steps skipped).
    if ((B.log.grid != null && B.log.grid !== n) || B.log.run?.some((r) => r.step === 'end' && r.done)) B.newLog();
    B.log.grid = n;
    B.momentRun = B.gridName(n);
    B.statusName = `status-g${n}`;
    await B.useSettings(GRID_MACHINE);
    const rules = { modern: /^Modern/, story: /^Story/, classic: /^Classic/ }[run.rules];
    const { TILES_NAMES } = await import('/src/game/settings.ts');
    const lookName = TILES_NAMES[run.settings.tiles];
    // Classic's Look line by its name (bot.pick tests a label with `test`).
    const look = { test: (label) => label.startsWith(lookName) };
    return B.fullRun({ keep: `g${n}`, rules, virtue: virtueNames()[run.virtue], settings: run.settings, look, only });
  };

  /**
   * The Abyss compared (the owner's, 2026-12-17): grid run `n`'s story moment at the Abyss's mouth taken up from the
   * title - its save put back as Manage Saves' Import keeps one, its game's settings with it, the grid's machine
   * settings - then the end played (bot.end), in `scenario` 'grind' (the run's own gear, the players' cheats for gold,
   * food and Full restore as ever) or 'maxxed' (End game taken first, the magic spent freely: bot.maxxed). Its moments
   * are not kept again. What came of it, posted as `a<n>-<scenario>-result` too: finished or not, the deepest level of
   * the Abyss, the seconds, moves, fights and deaths, Slay every foe's rooms, the cheats taken, the spells the maxxed
   * cast, and the virtues the save held.
   */
  B.abyssRun = async (n, scenario = 'grind', { moment = 'abyss-mouth' } = {}) => {
    if (!B.GRID[n]) throw new Error(`No grid run ${n}`);
    if (!['grind', 'maxxed'].includes(scenario)) throw new Error(`No scenario ${scenario}`);
    if (g.inPlay) throw new Error('From the title (a page loaded afresh).');
    B.newLog();
    B.log.abyssRun = { n, scenario, moment };
    B.momentRun = null;
    B.mouthByCheat = true;
    B.statusName = `status-a${n}-${scenario}`;
    B.maxxed = false;
    const res = await fetch(`${SERVER}/moment?run=${encodeURIComponent(B.gridName(n))}&name=${moment}`);
    if (!res.ok) throw new Error(`No moment ${moment} for run ${n}`);
    const { readImport } = await import('/src/game/transfer.ts');
    const { settings, ...save } = readImport(await res.text());
    const storage = await import('/src/game/storage.ts');
    if (!storage.localSave.put(JSON.stringify(save))) throw new Error('The save would not be put back');
    await B.useSettings({ ...(settings ?? {}), ...GRID_MACHINE });
    await B.journeyOnward();
    if (!g.inPlay) throw new Error('Not taken up');
    const t0 = performance.now();
    const at0 = { moves: g.s.moves, karma: meters(), rules: g.options.rules, gold: g.s.gold, food: Math.floor(g.s.food / 100) };
    let deepest = 0;
    const deep = setInterval(() => {
      if (g.inDungeon && g.s.location === ABYSS_LOC) deepest = Math.max(deepest, g.s.z + 1);
    }, 500);
    let r;
    try {
      if (scenario === 'maxxed') {
        await B.cheat(/^End game$/);
        B.maxxed = true;
      }
      r = await B.end({ keep: `a${n}-${scenario}` });
    } catch (e) {
      r = `error: ${e.message}`;
    } finally {
      clearInterval(deep);
    }
    const out = {
      n,
      scenario,
      finished: Array.isArray(r) && r.some((x) => x.r === '"the end"'),
      deepest,
      seconds: Math.round((performance.now() - t0) / 1000),
      moves: g.s.moves - at0.moves,
      fights: B.log.fights ?? 0,
      deaths: B.log.deaths ?? 0,
      slain: B.log.slain?.length ?? 0,
      cheats: B.log.cheats ?? {},
      casts: B.log.maxCasts ?? {},
      altars: B.log.altars ?? [],
      start: at0,
      r,
    };
    await B.post(`a${n}-${scenario}-result`, JSON.stringify(out));
    await B.keepLog(`a${n}-${scenario}-log`);
    return out;
  };

  /**
   * The run whole from the title (plan 12e, Task 3): 12a-12e's legs as their plans played them, step by step - each
   * skipped once its end is had, so a reload or a stop resumes at the first not done (evaluate the bot, journey onward,
   * `bot.fullRun()` again). The title (a new game in Modern, The Reading's Choose of Honor: Ruling 6), 12b's places and
   * words, 12c's runes, virtues, shrines and companions, 12d's things and below (bot.below), 12e's end (bot.end). A save
   * kept after each step (`keep` its prefix), its seconds, moves, keys, fights and deaths in `bot.log.run`. `only`: the
   * steps to play (their names). What came of each.
   */
  B.fullRun = async ({ keep = 'f', only = null, rules = /^Modern/, reading = null, virtue = null, settings = null, look = null } = {}) => {
    // Every module the steps' checks read loaded first: a run resumed just after the bot is evaluated again in play
    // (grid run 1, 2026-12-16) read the talk's before it was there.
    await Promise.all([mods, talkReady, wordsReady, shopsReady, kReady, endReady]);
    const s = () => g.s;
    const toured = () => (B.log.toured ??= []);
    /** The places 12b plays: every one but Cove (Lock Lake's: 12d's) - Buccaneer's Den and Serpent's Hold by ship. */
    const PLACES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];
    const placesLeft = () => PLACES.filter((l) => !toured().includes(l) && (B.log.tourTries?.[l] ?? 0) < 2);
    // Every virtue an Eighth (window.u4.karma: Classic's 0, Story's and Modern's elevation).
    const allEighths = () => [0, 1, 2, 3, 4, 5, 6, 7].every(eighth);
    // Classic's humility by the raise's humble answers too (B.round), where 12b's places left it short.
    const raiseWant = () => (g.options.rules === 'classic' ? [0, 1, 3, 4, 5, 6, 7] : [0, 1, 3, 4, 5, 6]);
    // Classic's valor by the grind too; Story's is played (the karma quest's victories), the grind its levels alone.
    const grindDone = () =>
      (g.options.rules !== 'classic' || meter(2) >= B.grindTarget.valor || eighth(2)) && s().members[0].maxHp >= B.grindTarget.maxHp;
    const steps = [
      [
        'title',
        // In play already: never a new game over it (its name's keys would go into the game).
        () => g.inPlay,
        async () =>
          // Honor's by default (12b's paladin): the virtue's name from the files (D_1E98[151 + 5]).
          // Classic has no Choose: the same virtue's card taken wherever the gypsy lays it.
          // `virtue` (a grid run's): the gypsy consulted, that virtue's card taken at every table.
          (
            await B.newGame(
              virtue
                ? { rules, reading: 'cards', cards: virtue, look }
                : { rules, reading: reading ?? virtueNames()[5], cards: reading ?? virtueNames()[5] },
            ),
            {
              name: s().members[0].name,
              rules: g.options.rules,
              virtue: virtueNames()[s().members[0].cls],
            }
          ),
      ],
      // A grid run's settings (bot.gridRun) over the preset's, put back after a reload as well.
      ['settings', () => !settings || settingsHeld(settings), () => B.useSettings(settings)],
      [
        'places',
        () => placesLeft().length === 0,
        async () => {
          const out = [];
          // The nearest first each time (another land weighed as a ride or a voyage).
          for (let left = placesLeft(); left.length && alive(); left = placesLeft()) {
            left.sort((a, b) => worldFar(...B.square(a)) - worldFar(...B.square(b)));
            const loc = left[0];
            (B.log.tourTries ??= {})[loc] = (B.log.tourTries[loc] ?? 0) + 1;
            await B.mend();
            const r = await B.tour([loc], { keep: `${keep}-tour` });
            if (r[0]?.place && r[0].place !== 'not reached' && r[0].place !== 'not entered') toured().push(loc);
            out.push([loc, r[0]?.place]);
            if (s().food < 10000) await B.provision({ food: 300, torches: 0, keys: 0 });
          }
          return out;
        },
      ],
      // Story's and Modern's first spells as a player comes to them, once the towns are seen and the purse can buy their
      // reagents (the owner's, 2026-12-18: the runs mixed nothing till the karma quest, Spirituality's mixes left open):
      // a spell for each reagent not yet mixed, and those that work where the party stands cast. Tried twice at most.
      [
        'spells',
        () =>
          g.options.rules === 'classic' ||
          (B.log.spellTries ?? 0) >= 2 ||
          !openIds('a:mix:').some(
            (id) => Number(id.slice(id.lastIndexOf(':') + 1)) < 6 || s().reagents[Number(id.slice(id.lastIndexOf(':') + 1))] > 0,
          ),
        async () => {
          if (s().gold < 150) return 'purse short';
          B.log.spellTries = (B.log.spellTries ?? 0) + 1;
          await B.mend();
          const r = await B.firstSpells({ mixes: openIds('a:mix:'), casts: openIds('a:spell:') });
          return { r, mixed: g.karma.done.filter((id) => id.startsWith('a:mix:')).length };
        },
      ],
      [
        'words',
        () => B.wordsNeeded().missing.length === 0 && !Object.keys(B.revisits()).length,
        async () => (await B.revisitAll({ keep: `${keep}-revisit` }), B.wordsNeeded()),
      ],
      ['lordBritish', () => B.log.run?.some((r) => r.step === 'lordBritish'), () => B.lordBritish()],
      ['runes', () => B.runeRows().every((r) => r.held), () => B.runes({ keep: `${keep}-runes` })],
      [
        // Classic: the join gate is the Avatar's own hit points (talk.ts join; Story's and Modern's the party's level,
        // since 2026-12-19 for Story), so the Avatar's levels by kills (B.grind) - Classic's the killer's alone (blows.ts
        // giveXp) - and valor by victories (a coin each).
        'grind',
        () => g.options.rules !== 'classic' || grindDone(),
        () =>
          B.grindCheats ? B.cheatGrind({ ...B.grindTarget, keep: `${keep}-grind` }) : B.grind({ until: grindDone, keep: `${keep}-grind` }),
      ],
      ['join', () => s().size >= 8 || !B.companions().some((c) => c.now), () => B.joinAll({ keep: `${keep}-join` })],
      [
        'raise',
        // Valor and humility come by the fights and the humble answers on the way (12b's); the rest by the hub's rounds.
        // Story's and Modern's: the karma quest (bot.karmaQuest), which elevates each virtue as it reaches 99.
        () => (g.options.rules === 'classic' ? raiseWant().every((v) => meter(v) >= 99 || eighth(v)) : allEighths()),
        () => B.raise({ want: raiseWant(), rounds: 60, keep: `${keep}-raise` }),
      ],
      [
        'shrines',
        () => allEighths(),
        () => (g.options.rules === 'classic' ? B.shrineTour({ keep: `${keep}-shrine` }) : B.karmaQuest({ keep: `${keep}-karma` })),
      ],
      ['join2', () => s().size >= 8 || !B.companions().some((c) => c.now), () => B.joinAll({ keep: `${keep}-join` })],
      [
        'below',
        () => s().stones === 0xff && [ITEMS.keyT, ITEMS.keyL, ITEMS.keyC].every(holds) && (holds(ITEMS.castSkull) || holds(ITEMS.skull)),
        () => B.below({ keep: `${keep}-b` }),
      ],
      [
        // The places only a ship reaches (Serpent's Hold, Buccaneer's Den) that 12b's tour gave up on, played once the
        // below leg has had a ship: the Word's syllables and the mantras the end needs may be there (Classic's run
        // came to the end without the syllable of courage).
        'shipPlaces',
        () => B.wordsNeeded().missing.length === 0 || PLACES.every((l) => toured().includes(l)) || (B.log.shipPlaceTries ?? 0) >= 2,
        async () => {
          B.log.shipPlaceTries = (B.log.shipPlaceTries ?? 0) + 1;
          const left = PLACES.filter((l) => !toured().includes(l));
          const r = await B.tour(left, { keep: `${keep}-tour` });
          r.forEach((x, i) => x?.place && x.place !== 'not reached' && x.place !== 'not entered' && toured().push(left[i]));
          await B.revisitAll({ keep: `${keep}-revisit` });
          return [r, B.wordsNeeded()];
        },
      ],
      // A syllable of the Word still unheard: its keeper talked to (journalHints.ts SYLLABLE_KEEPERS) - Classic's run
      // came to the Codex without the syllable of love, the lord of Empath Abbey never talked to on its tour.
      [
        'keepers',
        () => B.wordsNeeded().missing.every((w) => !w.startsWith('syllable')),
        async () => {
          const { SYLLABLE_KEEPERS } = await import('/src/u4/game/journalHints.ts');
          const out = [];
          for (const [i, [loc, rec]] of SYLLABLE_KEEPERS.entries())
            if (!g.journal.syllables.includes(i)) out.push([loc, rec, await B.talkAt(loc, rec), g.journal.syllables.includes(i)]);
          if (g.town) await B.leave();
          return out;
        },
      ],
      // Story's and Modern's virtues still short after below (its things, depths and fights fill some): the quest again.
      ['karma2', () => allEighths(), () => B.karmaQuest({ keep: `${keep}-karma` })],
      // Cove's candle first where the below leg came out without it (below's end does not wait on it).
      [
        'end',
        () => false,
        async () => (holds(ITEMS.candle) || (await B.below({ keep: `${keep}-b`, only: ['cove'] })), B.end({ keep: `${keep}-e` })),
      ],
    ];
    const out = [];
    B.log.run ??= [];
    for (const [name, done, run] of steps) {
      if (!alive()) break;
      if (only && !only.includes(name)) continue;
      if (name !== 'title' && !g.inPlay) break;
      // The rules the run began in kept to the end: a change (a save taken up under other settings) stops the run.
      if (name !== 'title') {
        B.log.runRules ??= g.options.rules;
        if (g.options.rules !== B.log.runRules) {
          B.note('rules changed', { was: B.log.runRules, now: g.options.rules });
          out.push({ step: name, r: `rules changed: ${B.log.runRules} to ${g.options.rules}` });
          break;
        }
      }
      if (done()) continue;
      B.task = `fullRun:${name}`;
      const [t0, m0, d0, k0, f0, p0] = [performance.now(), g.s.moves, B.log.deaths, B.log.keys, B.log.fights, B.log.patched ?? 0];
      let r;
      try {
        r = await run();
      } catch (e) {
        r = `error: ${e.message}`;
      }
      // The ending's last press has reloaded the page (Review Focus 2): nothing pressed after it.
      const ended = Array.isArray(r) && r.some((x) => x.r === '"the end"');
      if (g.inPlay && !ended) {
        await B.toPrompt();
        if (g.town) await B.leave();
        // Left below by a step (grid run 2, 2026-12-16: the key's walk out ended on Wrong's sixth level, and the end's
        // every try failed there at once): X-it where mixed, else the way up walked - never out of the Abyss.
        if (g.inDungeon && g.s.location !== 0x18) {
          if (g.s.mixtures[B.spellIndex('X-it')] > 0) await B.cast('X-it');
          if (g.inDungeon) await B.dungeon([{ out: true }]);
          B.note('out of below', { out: !g.inDungeon });
        }
      }
      const row = {
        step: name,
        r: JSON.stringify(r)?.slice(0, 160),
        done: ended || done(),
        seconds: Math.round((performance.now() - t0) / 1000),
        moves: g.s.moves - m0,
        keys: B.log.keys - k0,
        fights: B.log.fights - f0,
        deaths: B.log.deaths - d0,
        patched: (B.log.patched ?? 0) - p0,
      };
      B.log.run.push(row);
      out.push(row);
      B.note('run', row);
      if (ended) break;
      // The end without the stones and the key's parts is a voyage to the isle for nothing: stopped here.
      if (name === 'below' && !row.done) break;
      if (g.inPlay && !g.battle && !g.inDungeon) {
        await B.save();
        await B.keep(`${keep}-${name}`);
        await B.keepLog(`${keep}-log`);
      }
    }
    return out;
  };

  /**
   * The leg of plan 12d (Ruling 4's order), step by step from where it stands - each step skipped once its end is had,
   * a save kept after each (`keep` its prefix) and its seconds and moves logged (`bot.log.leg`): means, the eighth
   * companion, a ship and its wheel, the last shrines, the mystic arms, Search's things, the skull cast, the six
   * dungeons' stones, the balloon and the white stone, Cove's candle, the black stone, the key's parts. `only`: the steps
   * to play (their names). What came of each.
   */
  B.below = async ({ keep = 'b', only = null } = {}) => {
    const s = () => g.s;
    // Each guild tried in turn (provision's nearest-reachable pick missed Buccaneer's Den's, by ship), the keys alone.
    const keysFirst = async () => {
      const goods = g.data.exe.shops.guild.goods;
      const guilds = g.data.exe.shops.guild.byPlace.map((h, i) => (h ? i + 1 : 0)).filter(Boolean);
      for (const loc of guilds) {
        if (s().keys >= 2 || s().gold < 50) break;
        if (await B.into(loc)) await B.shop('guild', { goods: [new RegExp(`^${goods[2]}`, 'i')] });
      }
      if (g.town) await B.leave();
      B.note('keys', { keys: s().keys });
    };
    const has = (b) => holds(b);
    const steps = [
      ['means', () => false, async () => (await B.mend(), await B.provision({ cures: 8, ranged: 4 }))],
      ['geoffrey', () => s().size >= 8 || !B.companions().some((c) => c.now), () => B.joinAll({ keep: `${keep}-join` })],
      ['wheel', () => has(ITEMS.wheel), () => B.searchAt('wheel')],
      ['hull', () => !has(ITEMS.wheel) || s().hull === 99 || !B.ship(), () => B.mountWheel()],
      ['shrines', () => [0, 1, 2, 3, 4, 5, 6, 7].every(eighth), () => B.shrineTour({ keep: `${keep}-shrine` })],
      ['mysticWeapons', () => B.thingRows().find((r) => r.what === 'mysticWeapons').held, () => B.searchAt('mysticWeapons')],
      ['mysticArmour', () => B.thingRows().find((r) => r.what === 'mysticArmour').held, () => B.searchAt('mysticArmour')],
      [
        'ready',
        () =>
          s()
            .members.slice(0, s().size)
            .every((m) => m.weapon === 15 || !s().weapons[15]),
        async () => [await B.readyAll('weapon', 15), await B.readyAll('armour', 7)],
      ],
      ['bell', () => has(ITEMS.bell), () => B.searchAt('bell')],
      ['book', () => has(ITEMS.book), () => B.searchAt('book')],
      ['telescope', () => (B.log.found ?? []).some((f) => f.startsWith('telescope')), () => B.searchAt('telescope')],
      ['skull', () => has(ITEMS.skull) || has(ITEMS.castSkull), () => B.searchAt('skull')],
      // The skull is cast at the mouth on the way into the Abyss (bot.openAbyss): a trip to the isle now, before the
      // stones, left the party there with no ship (a beaten pirate's broadside clears the one left at the landing).
      ['nightshade', () => (B.log.found ?? []).some((f) => f.startsWith('nightshade')), () => B.searchAt('nightshade')],
      ['mandrake', () => (B.log.found ?? []).some((f) => f.startsWith('mandrake')), () => B.searchAt('mandrake')],
      // With the grind cheats, the eight stones by the cheat (the owner's, 2026-11-28, after Deceit's crossing was played
      // by hand once: its sleep fields by Dispel, the stone Searched from its altar): the key's parts still made below.
      ['stones', () => s().stones === 0xff || !B.grindCheats, () => B.cheat(/^The stones$/)],
      ...[0x11, 0x12, 0x13, 0x14, 0x15, 0x16].map((loc) => [
        `stone${loc}`,
        () => (s().stones & (1 << (loc - 0x11))) !== 0,
        async () => (await B.provision({ food: 400, torches: 8, keys: 4, cures: 8 }), await B.stoneAt(loc, { keep: `${keep}-stone` })),
      ]),
      ['balloon', () => (s().stones & 0x40) !== 0, () => B.whiteStone()],
      // Hythloth's ladder in Lord British's castle is behind a locked door: keys bought first where none are held (a
      // bump never jimmies, Jimmy from the menu spends one; the means' purse may have bought none).
      ['cove', () => has(ITEMS.candle), async () => (await keysFirst(), await B.cove())],
      ['blackStone', () => (s().stones & 0x80) !== 0, () => B.blackStone()],
      ['key', () => [ITEMS.keyT, ITEMS.keyL, ITEMS.keyC].every(has), async () => (await keysFirst(), await B.keyParts())],
    ];
    const out = [];
    B.log.leg ??= [];
    // Taken up below ground (a reload mid-dungeon, its goal had): out by any way up first, every step after being above.
    if (g.inDungeon && g.s.location !== 0x18) await B.dungeon([{ out: true }]);
    for (const [name, done, run] of steps) {
      if (!alive()) break;
      if (only && !only.includes(name)) continue;
      if (done()) continue;
      const [t0, m0, d0] = [performance.now(), g.s.moves, B.log.deaths];
      let r;
      // A step the party died in (raised at Lord British's, the step's goal not had) tried again, three tries in all:
      // Cove's candle was lost so twice on 2026-12-07 (Hythloth's crossing in Modern, the flight in Classic).
      let tries = 0;
      for (let dead = d0; tries < 3 && alive(); tries++) {
        try {
          r = await run();
        } catch (e) {
          r = `error: ${e.message}`;
        }
        await B.toPrompt();
        if (g.town) await B.leave();
        if (done() || B.log.deaths === dead) break;
        dead = B.log.deaths;
      }
      const row = {
        step: name,
        tries: Math.min(tries + 1, 3),
        r: JSON.stringify(r)?.slice(0, 120),
        done: done(),
        seconds: Math.round((performance.now() - t0) / 1000),
        moves: g.s.moves - m0,
        deaths: B.log.deaths - d0,
      };
      B.log.leg.push(row);
      out.push(row);
      B.note('leg', row);
      if (!g.inDungeon && !g.battle) {
        await B.save();
        await B.keep(`${keep}-${name}`);
        await B.keepLog(`${keep}-log`);
      }
    }
    return out;
  };
  /** Where the run stands, for a look from the console: the place, the fight, hit points, stones, things, the last events. */
  B.status = () => {
    const s = liveS;
    const b = g.battle;
    return {
      at: [s.location, s.z, s.x, s.y],
      rules: g.options.rules,
      moves: s.moves,
      fight: b ? { room: !!b.room, foes: b.foes.filter(Boolean).length } : null,
      hp: s.members
        .slice(0, s.size)
        .map((m) => m.hp + m.status)
        .join(' '),
      stones: s.stones,
      items: s.items,
      karma: meters().join(','),
      gold: s.gold,
      food: Math.floor(s.food / 100),
      deaths: B.log.deaths,
      events: B.log.events.slice(-8).map((e) => `${e.moves} ${e.what} ${e.foe ?? e.step ?? ''}`),
      spinning: B.spinning,
    };
  };

  // --- Pictures and the report.
  /** A PNG of the canvas, posted to web/tools/pilot/shots.mjs: screenshots/<name>.png at the repository's root. */
  B.shot = async (name) => {
    const c = document.getElementById('screen');
    const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
    // No shots.mjs listening: the picture is lost, never the run (the end's chamber takes pictures between presses).
    try {
      await fetch('http://localhost:5198/?name=' + encodeURIComponent(name), { method: 'POST', body: blob });
    } catch {
      B.note('no shot', { name });
      return null;
    }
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

  /**
   * Where the run stands posted to serve.mjs every half minute (screenshots/u4-pilot/status.json): for a session's
   * watcher outside the page (plan 12e). `bot.task` is the step running, set by bot.fullRun and bot.end; `bot.statusName`
   * another file's name, for a second page beside the first (Steam's copy).
   */
  const poster = setInterval(() => {
    if (!alive()) return clearInterval(poster);
    if (!g.inPlay) return;
    const st = { ...B.status(), task: B.task ?? null, keys: B.log.keys, fights: B.log.fights, wall: Date.now() };
    void B.post(B.statusName ?? 'status', JSON.stringify(st));
  }, 30000);

  B.observe();
  return 'bot ready';
})();
