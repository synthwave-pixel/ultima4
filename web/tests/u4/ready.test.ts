import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { readAvatarExe } from '../../src/u4/data/avatarExe.ts';
import { newOrder, readyArm, readyCommand, wareLines, type ArmsView } from '../../src/u4/game/arms.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { DECEIT, inDungeon } from './dungeonHelpers.ts';
import { steamFiles, u4Files } from './helpers.ts';
import { memoryStore, party } from './magicHelpers.ts';
import { script } from './menuScript.ts';

/**
 * CMD_Ready (C_7631), CMD_Wear (C_7732) and CMD_NewOrder (C_7034) out of a fight: on A's menu and 1985's R, W and N,
 * in Britannia, the places and below ground; who by a member menu, what from the party's stock; the turn spent when done.
 */

beforeEach(memoryStore);
afterEach(() => useStore());

const STAFF = 1;
/** AVATAR.EXE's tables (magicHelpers' game data). */
const data = () => party(1).g.data.exe;
const SWORD = 6;
const LEATHER = 2;
const ranOut = (play: Promise<unknown>) => expect(play).rejects.toThrow(/ran out of keys/);
/** The log, its line breaks one space. */
const log = (p: { log: string }): string => p.log.replace(/\s+/g, ' ');
/** Whether the log says each of `lines`, in order (the panel's own prints between, the log's wrapping one space). */
function says(p: { log: string }, lines: string[]): boolean {
  let at = 0;
  for (const l of lines) {
    at = log(p).indexOf(l, at);
    if (at < 0) return false;
    at += l.length;
  }
  return true;
}

describe('the commands’ words (U4_LOCAT.C, U4_Q_N_V.C), read from AVATAR.EXE', () => {
  it('reads each as it lies, the control bytes left out, the same in GOG’s and Steam’s', () => {
    const words = {
      readyWeapon: 'Ready a weapon',
      forWho: 'for:',
      wearArmour: 'Wear Armour',
      a: 'A ',
      mayNot: ' may NOT use ',
      newOrder: 'New Order!',
      exchange: 'Exchange #',
      with: '    with #',
      mustLead: ', You must lead!',
      readyWeaponFight: 'Ready Weapon!',
    };
    expect(readAvatarExe(u4Files().get('AVATAR.EXE')).arms).toEqual(words);
    expect(readAvatarExe(steamFiles().get('AVATAR.EXE')).arms).toEqual(words);
  });
});

describe('Ready and Wear out of a fight, by pad', () => {
  it('readies a sword from the stock for a fighter: the staff back in the pack, the turn spent, 1985’s words', async () => {
    const { g, p } = party(2); // M0 a mage, M1 a fighter
    g.s.members[1].weapon = STAFF;
    g.s.weapons[SWORD] = 1;
    const moves = g.s.moves;
    const sword = g.data.exe.weaponNames[SWORD];
    script(g, p, [Pad.A, 'Ready weapon', 'M1', `${sword} (1)`]);
    await ranOut(new U4Play(g).run());
    expect([g.s.members[1].weapon, g.s.weapons[SWORD], g.s.weapons[STAFF]]).toEqual([SWORD, 0, 1]);
    expect(g.s.moves).toBe(moves + 1);
    expect(says(p, ['Ready a weapon', 'for: M1', sword])).toBe(true);
  });

  it('greys a ware the class may not ready, its note 1985’s refusal; a party of one is asked no member', async () => {
    const { g, p } = party(1);
    g.s.weapons[SWORD] = 2;
    const seen = script(g, p, [Pad.A, 'Ready weapon']);
    await ranOut(new U4Play(g).run());
    const what = seen.find((m) => m.title === 'Ready weapon');
    const names = g.data.exe.weaponNames;
    // (The staff the mage holds listed too, the bar on it.)
    expect(what?.labels).toEqual([names[0], `${names[STAFF]} (in hand)`, `${names[SWORD]} (2)`]);
    expect(what?.enabled).toEqual([true, true, false]);
    expect(seen.map((m) => m.title)).not.toContain('Who');
    const lines = wareLines(g, 'weapon', 0);
    expect(lines[2]).toMatchObject({ rest: true, note: `A ${g.data.exe.classNames[0]} may NOT use a ${g.data.exe.weaponNames[SWORD]}` });
  });

  it('wears leather from the stock', async () => {
    const { g, p } = party(2);
    g.s.armours[LEATHER] = 1;
    const leather = g.data.exe.armourNames[LEATHER];
    script(g, p, [Pad.A, 'Wear armour', 'M1', `${leather} (1)`]);
    await ranOut(new U4Play(g).run());
    expect([g.s.members[1].armour, g.s.armours[LEATHER]]).toEqual([LEATHER, 0]);
    expect(says(p, ['Wear Armour', 'for: M1', leather])).toBe(true);
  });

  it('spends no turn where B backs out of either menu', async () => {
    for (const keys of [
      [Pad.A, 'Ready weapon', Pad.B],
      [Pad.A, 'Ready weapon', 'M1', Pad.B],
    ]) {
      const { g, p } = party(2);
      const [moves, weapon] = [g.s.moves, g.s.members[1].weapon];
      script(g, p, keys);
      await ranOut(new U4Play(g).run());
      expect([g.s.moves, g.s.members[1].weapon]).toEqual([moves, weapon]);
    }
  });

  it('opens the list on what the member holds, listed even with none in the pack; taking it again spends no turn', async () => {
    for (const rules of ['classic', 'story', 'modern'] as const) {
      const { g, p } = party(2);
      g.options.rules = rules;
      g.s.members[1].weapon = STAFF;
      g.s.weapons.fill(0);
      g.s.weapons[SWORD] = 1;
      const moves = g.s.moves;
      const seen = script(g, p, [Pad.A, 'Ready weapon', 'M1', Pad.A]);
      await ranOut(new U4Play(g).run());
      const list = seen.find((m) => m.title === 'Ready weapon')!;
      const names = g.data.exe.weaponNames;
      expect(list.labels).toEqual([names[0], `${names[STAFF]} (in hand)`, `${names[SWORD]} (1)`]);
      expect(list.at).toBe(1);
      expect([g.s.members[1].weapon, g.s.weapons[STAFF], g.s.weapons[SWORD], g.s.moves]).toEqual([STAFF, 0, 1, moves]);
    }
  });

  it('opens Wear armour on the armour worn, and wearing it again spends no turn', async () => {
    const { g, p } = party(2);
    g.s.members[1].armour = LEATHER;
    g.s.armours.fill(0);
    const moves = g.s.moves;
    const seen = script(g, p, [Pad.A, 'Wear armour', 'M1', Pad.A]);
    await ranOut(new U4Play(g).run());
    const list = seen.find((m) => m.title === 'Wear armour')!;
    const names = g.data.exe.armourNames;
    expect(list.labels).toEqual([names[0], `${names[LEATHER]} (worn)`]);
    expect(list.at).toBe(1);
    expect([g.s.members[1].armour, g.s.armours[LEATHER], g.s.moves]).toEqual([LEATHER, 0, moves]);
  });

  it('readies below ground too', async () => {
    const { g, p } = inDungeon(DECEIT, 2);
    g.s.weapons[SWORD] = 1;
    script(g, p, [Pad.A, 'Ready weapon', 'M1', `${g.data.exe.weaponNames[SWORD]} (1)`]);
    await ranOut(new U4Play(g).run());
    expect(g.s.members[1].weapon).toBe(SWORD);
  });
});

describe('the ware under the bar as a card on the panel (Ultima V’s readyCard): how it weighs against what is held', () => {
  /** The panel's rows 0-8 (the box's border too) while the bar is on line `at` of the ware list titled `title`. */
  function cardAt(
    keys: (string | number)[],
    title: string,
    label: string,
    setup: (g: ReturnType<typeof party>['g']) => void,
    fightToo = false,
  ) {
    const { g, p } = party(2);
    setup(g);
    let card = '';
    const seen = script(g, p, keys);
    const next = p.next!;
    p.next = () => {
      const m = g.menuShown;
      if (m?.title === title && m.labels[m.at] === label && !card)
        card = p.rows
          .slice(0, 9)
          .map((r) => r.slice(24, 40).join(''))
          .join('|');
      return next();
    };
    return { g, p, seen, run: () => new U4Play(g).run(), card: () => card, fightToo };
  }

  it('a sword for a fighter with a staff: better, by how much; for a mage, the class’s refusal', async () => {
    const sword = `${data().weaponNames[SWORD]} (1)`;
    const it = cardAt([Pad.A, 'Ready weapon', 'M1', sword], 'Ready weapon', sword, (g) => {
      g.s.members[1].weapon = STAFF;
      g.s.weapons[SWORD] = 1;
    });
    await ranOut(it.run());
    const v = data().weaponValues;
    expect(it.card()).toContain(`Now: ${data().weaponNames[STAFF]}`);
    expect(it.card()).toContain(`+${v[SWORD] - v[STAFF]}`);
    const mage = cardAt([Pad.A, 'Ready weapon', 'M0', sword], 'Ready weapon', sword, (g) => {
      g.s.weapons[SWORD] = 1;
    });
    await ranOut(mage.run());
    expect(mage.card().replace(/[|\s]+/g, ' ')).toContain('may NOT use');
  });
});

describe('New Order out of a fight, by pad', () => {
  it('swaps two companions - their names, classes and so their looks with them - the Avatar not offered', async () => {
    const { g, p } = party(4);
    g.s.members[2].cls = 4;
    g.s.members[3].cls = 6;
    const moves = g.s.moves;
    const seen = script(g, p, [Pad.Start, 'Party order', 'M2', 'M3']);
    await ranOut(new U4Play(g).run());
    // Picked on the party panel (memberPick.ts): the whole party there, the Avatar never to be chosen, nor the first again.
    const pickable = (title: string) => {
      const m = seen.find((s) => s.title === title)!;
      return m.labels.filter((_, i) => m.enabled[i]);
    };
    expect(pickable('Exchange')).toEqual(['M1', 'M2', 'M3']);
    expect(pickable('With')).toEqual(['M1', 'M3']);
    expect(g.s.members.slice(0, 4).map((m) => [m.name, m.cls])).toEqual([
      ['M0', 0],
      ['M1', 2],
      ['M3', 6],
      ['M2', 4],
    ]);
    expect(g.s.moves).toBe(moves + 1);
    expect(says(p, ['New Order!', 'Exchange #3', 'with #4'])).toBe(true);
  });

  it('is never on A’s menu (the Pause menu’s Party order), and N says the Avatar must lead with fewer than two companions', async () => {
    const { g, p } = party(4);
    const seen = script(g, p, [Pad.A, Pad.B]);
    await ranOut(new U4Play(g).run());
    expect(seen[0].labels).not.toContain('New order');
    const keyed = party(2);
    keyed.g.options.input = 'letters';
    keyed.p.keys.push(0x4e);
    await ranOut(new U4Play(keyed.g).run());
    expect(says(keyed.p, ['New Order!', 'M0, You must lead!'])).toBe(true);
  });
});

describe('1985’s keys, with letters', () => {
  it('R, W and N: a member’s digit, a ware’s letter', async () => {
    const { g, p } = party(3);
    g.options.input = 'letters';
    g.s.weapons[SWORD] = 1;
    g.s.armours[LEATHER] = 1;
    // R 2 G (the sword: A + 6), W 3 C (leather: A + 2), N 2 3.
    p.keys.push(0x52, 0x32, 0x47, 0x57, 0x33, 0x43, 0x4e, 0x32, 0x33);
    await ranOut(new U4Play(g).run());
    expect([g.s.members[1].name, g.s.members[1].armour, g.s.members[2].name, g.s.members[2].weapon]).toEqual(['M2', LEATHER, 'M1', SWORD]);
  });

  it('Escape at the member’s menu is no command', async () => {
    const { g, p } = party(2);
    g.options.input = 'letters';
    const moves = g.s.moves;
    p.keys.push(0x52, K.Escape);
    await ranOut(new U4Play(g).run());
    expect(g.s.moves).toBe(moves);
  });
});

describe('readying and the order, beneath the menus', () => {
  it('puts the one put away back in the pack no further than 99', () => {
    const { g } = party(2);
    g.s.members[1].weapon = STAFF;
    g.s.weapons[STAFF] = 99;
    g.s.weapons[SWORD] = 1;
    readyArm(g, 'weapon', 1, SWORD);
    expect([g.s.weapons[STAFF], g.s.weapons[SWORD], g.s.members[1].weapon]).toEqual([99, 0, SWORD]);
  });

  /** A screen recording each call, and what the party then is. */
  function recording(g: ReturnType<typeof party>['g']): ArmsView & { calls: string[] } {
    const calls: string[] = [];
    return {
      calls,
      say: (t) => void calls.push(`say:${t}`),
      draw: () => void calls.push(`draw:${g.s.members[1].name}`),
      panel: () => void calls.push(`panel:${g.s.members[1].name}:${g.s.members[1].weapon}`),
    };
  }

  it('draws the view and the panel again once New Order has exchanged its two', async () => {
    const { g, p } = party(3);
    const view = recording(g);
    script(g, p, ['M1', 'M2']);
    expect(await newOrder(g, view)).toBe(true);
    expect(view.calls.slice(-2)).toEqual(['draw:M2', `panel:M2:${g.s.members[1].weapon}`]);
  });

  it('draws the panel again once a ware is readied, the lists titled as the Commands lines that open them', async () => {
    const { g, p } = party(2);
    g.s.weapons[SWORD] = 1;
    const view = recording(g);
    const seen = script(g, p, ['M1', `${g.data.exe.weaponNames[SWORD]} (1)`]);
    expect(await readyCommand(g, view, 'weapon')).toBe(true);
    expect(view.calls).toContain(`panel:M1:${SWORD}`);
    expect(seen.map((m) => m.title)).toContain('Ready weapon');
    const wear = party(2);
    const worn = script(wear.g, wear.p, ['M1', Pad.B, Pad.B]); // B on the wares: the member again (B one level back)
    await readyCommand(wear.g, recording(wear.g), 'armour');
    expect(worn.map((m) => m.title)).toContain('Wear armour');
  });
});

describe('below ground: the keys and the pad', () => {
  it('R, W and N with letters, as in Britannia', async () => {
    const { g, p } = inDungeon(DECEIT, 3);
    g.options.input = 'letters';
    g.s.weapons[SWORD] = 1;
    g.s.armours[LEATHER] = 1;
    p.keys.push(0x52, 0x32, 0x47, 0x57, 0x33, 0x43, 0x4e, 0x32, 0x33);
    await ranOut(new U4Play(g).run());
    expect([g.s.members[1].name, g.s.members[1].armour, g.s.members[2].name, g.s.members[2].weapon]).toEqual(['M2', LEATHER, 'M1', SWORD]);
  });

  it('Wear armour from A’s menu', async () => {
    const { g, p } = inDungeon(DECEIT, 2);
    g.s.armours[LEATHER] = 1;
    script(g, p, [Pad.A, 'Wear armour', 'M1', `${g.data.exe.armourNames[LEATHER]} (1)`]);
    await ranOut(new U4Play(g).run());
    expect(g.s.members[1].armour).toBe(LEATHER);
  });
});
