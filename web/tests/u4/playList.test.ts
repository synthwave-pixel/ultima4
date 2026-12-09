import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { fight } from '../../src/u4/game/combat.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { chooseInPlay, fitLine, listWidth, playRows } from '../../src/u4/game/playList.ts';
import { DECEIT, inDungeon } from './dungeonHelpers.ts';
import { field } from './fightHelpers.ts';
import { memoryStore, party } from './magicHelpers.ts';
import { script } from './menuScript.ts';

/**
 * The lists of play as boxes low in the view (the port's, as Ultima V's offers.ts playRows): framed as a talk's menu
 * is, the map going on round them; in a fight at the top where the member whose turn it is stands in the field's
 * lower half.
 */

beforeEach(memoryStore);
afterEach(() => useStore());

const ranOut = (play: Promise<unknown>) => expect(play).rejects.toThrow(/ran out of keys/);

describe('where the lists go (playRows)', () => {
  it('low in the view out of a fight', () => {
    const { g } = party(2);
    expect(playRows(g)).toEqual({ first: 14, last: 21 });
  });

  it('in a fight, low while the member whose turn it is stands in the upper half, at the top below it', () => {
    const { g, b } = field([[8, 2]], 2);
    b.turn = 0;
    b.party[0] = { x: 2, y: 5, prevX: 2, prevY: 5 };
    expect(playRows(g)).toEqual({ first: 14, last: 21 });
    b.party[0] = { x: 2, y: 6, prevX: 2, prevY: 6 };
    expect(playRows(g)).toEqual({ first: 2, last: 9 });
  });

  it('at the top in a shrine, clear of the Avatar seated low before the altar (the owner’s, 2026-12-09)', () => {
    const { g } = party(1);
    g.chromePlace = 'shrine';
    expect(playRows(g)).toEqual({ first: 2, last: 9 });
    g.chromePlace = null;
    expect(playRows(g)).toEqual({ first: 14, last: 21 });
  });
});

describe('a line fitted to the box (fitLine)', () => {
  it('as it is where it fits; the count without brackets, Auto for Auto combat, else cut', () => {
    expect(fitLine('Ready weapon', 18)).toBe('Ready weapon');
    expect(fitLine('Peer at a gem (x12)', 18)).toBe('Peer at a gem x12');
    expect(fitLine('Auto combat: Allies', 18)).toBe('Auto: Allies');
    expect(fitLine('Abcdefghijklmnopqrstuvwxyz', 18)).toBe('Abcdefghijklmnopqr');
  });

  it('the width: the box less its scroll marks, and two more for Classic input’s letters', () => {
    const { g } = party(1);
    expect(listWidth(g, true)).toBe(18);
    g.options.input = 'letters';
    expect(listWidth(g, true)).toBe(16);
    expect(listWidth(g, false)).toBe(18);
  });
});

describe('the lists open as boxes, the map going on round them', () => {
  /** Whether a box lay over the view (g.covers' 'menu', menu.ts talkBox) while the menu titled `title` was up. */
  function boxed(g: { covers: Map<string, unknown>; menuShown: { title: string } | null }, seen: Map<string, boolean>): void {
    const m = g.menuShown;
    if (m && !seen.has(m.title)) seen.set(m.title, g.covers.has('menu'));
  }

  it("Britannia's Commands, then Ready weapon's wares", async () => {
    const { g, p } = party(1);
    g.s.weapons[6] = 1;
    const seen = new Map<string, boolean>();
    const keys = [Pad.A];
    p.next = () => {
      boxed(g, seen);
      if (g.menuShown?.title === 'Commands' && !seen.has('walked')) {
        const at = g.menuShown.labels.indexOf('Ready weapon');
        if (g.menuShown.at < at) return K.Down;
        seen.set('walked', true);
        return Pad.A;
      }
      return keys.shift();
    };
    await ranOut(new U4Play(g).run());
    expect(seen.get('Commands')).toBe(true);
    expect([...seen.keys()].some((t) => /Ready/i.test(t) && seen.get(t))).toBe(true);
  });

  it("below ground, the dungeon's Commands", async () => {
    const { g, p } = inDungeon(DECEIT, 1);
    const seen = new Map<string, boolean>();
    const keys = [Pad.A];
    p.next = () => (boxed(g, seen), keys.shift());
    await ranOut(new U4Play(g).run());
    expect(seen.get('Commands')).toBe(true);
  });

  it("a fight's Commands", async () => {
    const { g, p, view } = field([[8, 2]], 1);
    g.inPlay = true;
    const seen = new Map<string, boolean>();
    const keys = [Pad.A];
    p.next = () => (boxed(g, seen), keys.shift());
    await ranOut(fight(g, view));
    expect(seen.get('Commands')).toBe(true);
  });

  it("a line's note shown as a card on the panel while the bar is on it, the panel put back after", async () => {
    const { g, p } = party(1);
    new U4Play(g);
    g.inPlay = true;
    let panels = 0;
    let card = '';
    const keys = [K.Down, Pad.B]; // down onto the noted line, then B
    p.next = () => {
      if (g.menuShown?.at === 1)
        card = p.rows
          .slice(1, 9)
          .map((r) => r.slice(24, 40).join(''))
          .join('|');
      return keys.shift();
    };
    const at = await chooseInPlay(g, 'Commands', [{ label: 'Plain' }, { label: 'Noted', note: 'What this line does.' }], 0, () => panels++);
    expect(at).toBe(-1);
    expect(card.replace(/[|\s]+/g, ' ')).toContain('What this line does.');
    expect(panels).toBeGreaterThan(0);
  });
});

describe('mana in sight: the bar on Cast or Mix in the Commands menu (Ultima V’s offers.ts)', () => {
  it('shows each member’s magic on the panel under Mana, a dash for one who casts none; off it, the hit points', async () => {
    for (const tileSet of ['standard', 'original'] as const) {
      const { g, p } = party(2);
      g.options.tileSet = tileSet;
      const panels: Record<string, string> = {};
      const seen = script(g, p, [Pad.A, 'Journal']); // the bar walked down past Cast and Mix
      const next = p.next!;
      p.next = () => {
        const m = g.menuShown;
        const line = m?.title === 'Commands' ? m.labels[m.at] : '';
        if (line && !(line in panels))
          panels[line] = p.rows
            .slice(0, 3)
            .map((r) => r.slice(24, 40).join(''))
            .join('|');
        return next();
      };
      await ranOut(new U4Play(g).run());
      expect(seen.length).toBeGreaterThan(0);
      if (tileSet === 'standard') {
        expect(panels.Cast).toContain('Mana');
        expect(panels.Cast).toContain('50/60');
        expect(panels.Mix).toContain('50/60');
      } else expect(panels.Cast).toContain('M:50');
      expect(panels.Cast, tileSet).toMatch(/M1 +(M: )?-/);
      expect(panels.Search ?? panels.Journal).not.toContain('Mana');
      expect(panels.Search ?? panels.Pass).toContain('100');
    }
  });
});

describe('the Commands lines that spend something say how many are held (Ultima V’s “Ignite torch (x4)”)', () => {
  /** The Commands menu's labels as first shown. */
  async function commands(g: ReturnType<typeof party>['g'], p: ReturnType<typeof party>['p']): Promise<string[]> {
    p.keys.push(Pad.A);
    await ranOut(new U4Play(g).run());
    return g.menuShown?.labels ?? [];
  }

  it('gems on Peer; none, no count, the line grey', async () => {
    const it = party(1);
    it.g.s.gems = 5;
    expect(await commands(it.g, it.p)).toContain('Peer at a gem (x5)');
    const none = party(1);
    none.g.s.gems = 0;
    expect(await commands(none.g, none.p)).toContain('Peer at a gem');
  });

  it('torches on Ignite torch below, and gems', async () => {
    const it = inDungeon(DECEIT, 1);
    it.g.s.torches = 4;
    it.g.s.gems = 12;
    const labels = await commands(it.g, it.p);
    expect(labels).toContain('Ignite torch (x4)');
    expect(labels).toContain('Peer at a gem x12');
  });

  it('fitLine: a way in brackets loses them before the line is cut', () => {
    expect(fitLine('Pick lock (east) (x2)', 18)).toBe('Pick lock east x2');
    expect(fitLine('Pick lock (east) (x12)', 16)).toBe('Pick lock east'); // the count gone before the words are cut
  });
});
