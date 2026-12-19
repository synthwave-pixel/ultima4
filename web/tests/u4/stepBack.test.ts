import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { fight } from '../../src/u4/game/combat.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { enter } from '../../src/u4/game/town.ts';
import { DECEIT, inDungeon } from './dungeonHelpers.ts';
import { field } from './fightHelpers.ts';
import { memoryStore, party, SP } from './magicHelpers.ts';
import { script } from './menuScript.ts';

/** Honor's place among the karma (AVATAR.EXE's virtues' order). */
const HONOR = 5;

/**
 * B one level back (the port's): on Ready's wares to the member asked, on the member to the Commands menu it was
 * asked from, on the Spells list to the caster or the Commands menu, on a spell's own question to the Spells list -
 * and at the bare prompt, as Ultima V's, a pass, but for a B on the heels of one that backed out of a menu.
 */

beforeEach(memoryStore);
afterEach(() => useStore());

const ranOut = (play: Promise<unknown>) => expect(play).rejects.toThrow(/ran out of keys/);
const titles = (seen: { title: string }[]): string[] => seen.map((m) => m.title);

describe('B one level back, out of a fight', () => {
  it('Ready weapon: the wares, the member, Commands, the prompt - then B passes', async () => {
    const { g, p } = party(2);
    g.s.weapons[6] = 1;
    const moves = g.s.moves;
    const seen = script(g, p, [Pad.A, 'Ready weapon', 'M1', Pad.B, Pad.B, Pad.B]);
    await ranOut(new U4Play(g).run());
    expect(titles(seen)).toEqual(['Commands', 'Who', 'Ready weapon', 'Who', 'Commands']);
    expect(g.s.moves).toBe(moves);
    const again = party(2);
    script(again.g, again.p, [Pad.A, 'Ready weapon', 'M1', Pad.B, Pad.B, Pad.B, Pad.B]);
    await ranOut(new U4Play(again.g).run());
    expect(again.g.s.moves).toBe(moves + 1);
  });

  it('Cast: the Spells list to the caster, the caster to Commands; a caster unasked or a party of one from the spells to Commands', async () => {
    const { g, p } = party(2);
    Object.assign(g.s.members[1], { cls: 0, mp: 50 }); // two who could cast: the caster asked
    g.s.mixtures[SP.Light] = 1;
    const seen = script(g, p, [Pad.A, 'Cast', Pad.A, Pad.B, Pad.B]);
    await ranOut(new U4Play(g).run());
    expect(titles(seen)).toEqual(['Commands', 'Player', 'Spells', 'Player', 'Commands']);
    const lone = party(2); // the second with no magic: the first casts unasked (fewerQuestions.test.ts)
    lone.g.s.mixtures[SP.Light] = 1;
    const seenLone = script(lone.g, lone.p, [Pad.A, 'Cast', Pad.B]);
    await ranOut(new U4Play(lone.g).run());
    expect(titles(seenLone)).toEqual(['Commands', 'Spells', 'Commands']);
    const one = party(1);
    one.g.s.mixtures[SP.Light] = 1;
    const seenOne = script(one.g, one.p, [Pad.A, 'Cast', Pad.B]);
    await ranOut(new U4Play(one.g).run());
    expect(titles(seenOne)).toEqual(['Commands', 'Spells', 'Commands']);
  });

  it("a spell's own question to the Spells list, nothing spent", async () => {
    const { g, p } = party(2);
    g.s.mixtures[SP.Heal] = 1;
    const seen = script(g, p, [Pad.A, 'Cast', `${g.data.exe.spellNames[SP.Heal]} x1`, Pad.B]); // the caster unasked
    await ranOut(new U4Play(g).run());
    expect(titles(seen).slice(-2)).toEqual(['Who', 'Spells']);
    expect([g.s.mixtures[SP.Heal], g.s.members[0].mp]).toEqual([1, 50]);
  });

  it('Stats: the member to Commands', async () => {
    const { g, p } = party(2);
    const seen = script(g, p, [Pad.A, 'Stats', Pad.B]);
    await ranOut(new U4Play(g).run());
    expect(titles(seen)).toEqual(['Commands', 'Stats for', 'Commands']);
  });

  it('a letter (Classic R) asks the member, and B there is the prompt, as ever', async () => {
    const { g, p } = party(2);
    g.options.input = 'letters';
    const moves = g.s.moves;
    const seen = script(g, p, [0x52, Pad.B]);
    await ranOut(new U4Play(g).run());
    expect(titles(seen)).toEqual(['Who']);
    expect(g.s.moves).toBe(moves);
  });
});

describe('B one level back, in a fight', () => {
  it('Ready weapon: the wares to Commands, no turn spent', async () => {
    const { g, p, view, said } = field([[8, 2]], 1);
    g.s.weapons[6] = 1;
    const seen = script(g, p, [Pad.A, 'Ready weapon', Pad.B]);
    await ranOut(fight(g, view));
    expect(titles(seen)).toEqual(['Commands', 'Ready weapon', 'Commands']);
    expect(said).not.toContain('Pass');
  });

  it('Cast: the Spells list to Commands', async () => {
    const { g, p, view } = field([[8, 2]], 1);
    g.s.members[0].mp = 50;
    g.s.mixtures[SP.Light] = 1;
    const seen = script(g, p, [Pad.A, 'Cast', Pad.B]);
    await ranOut(fight(g, view));
    expect(titles(seen)).toEqual(['Commands', 'Spells', 'Commands']);
  });
});

describe('B at the bare prompt (Ultima V’s)', () => {
  it('a B hard on the heels of a menu’s B is that press bounced, ignored; later, it passes', async () => {
    for (const [gap, passed] of [
      [100, 0],
      [300, 1],
    ]) {
      const { g, p } = party(2);
      let now = 1000;
      p.now = () => now;
      const moves = g.s.moves;
      const keys = [Pad.A, Pad.B, Pad.B];
      p.next = () => {
        const k = keys.shift();
        if (keys.length === 0) now += gap; // the second B, `gap` ms after the first
        return k;
      };
      await ranOut(new U4Play(g).run());
      expect(g.s.moves, `${gap} ms`).toBe(moves + passed);
    }
  });
});

const CHEST = 0x3c;

/** A party of `size` in Britannia on a chest (slot 10). */
function onChest(size: number): ReturnType<typeof party> {
  const it = party(size);
  const n = it.g.monsters;
  [n.baseTile[10], n.tile[10], n.x[10], n.y[10]] = [CHEST, CHEST, it.g.s.x, it.g.s.y];
  return it;
}

describe('a command from a Commands menu named once its first question is answered: B leaves no echo', () => {
  it('Ready weapon and Wear armour: B at the member, or at the wares for a party of one', async () => {
    const t = party(1).g.data.exe.arms;
    for (const [line, word] of [
      ['Ready weapon', t.readyWeapon.trim()],
      ['Wear armour', t.wearArmour.trim()],
    ])
      for (const size of [1, 2]) {
        const { g, p } = party(size);
        script(g, p, [Pad.A, line, Pad.B]);
        await ranOut(new U4Play(g).run());
        expect(p.log, `${line}, a party of ${size}`).not.toContain(word);
      }
    // Answered: named first, then whose, then what.
    const { g, p } = party(2);
    // (The list opens on what M1 holds: up to Hands.)
    script(g, p, [Pad.A, 'Ready weapon', 'M1', K.Up, Pad.A]);
    await ranOut(new U4Play(g).run());
    const at = p.log.indexOf(t.readyWeapon.trim());
    expect(at).toBeGreaterThanOrEqual(0);
    expect(p.log.indexOf(`${t.forWho} M1`)).toBeGreaterThan(at);
    const one = party(1);
    script(one.g, one.p, [Pad.A, 'Ready weapon', K.Up, Pad.A]);
    await ranOut(new U4Play(one.g).run());
    expect(one.p.log).toContain(t.readyWeapon.trim());
    expect(one.p.log.indexOf(`${t.forWho} M0`)).toBeGreaterThan(one.p.log.indexOf(t.readyWeapon.trim()));
  });

  it('Cast: B at the caster, or at the spells for a party of one; a caster taken names it once', async () => {
    const word = party(1).g.data.exe.magic.lines.castSpell.trim();
    for (const size of [1, 2]) {
      const { g, p } = party(size);
      g.s.mixtures[SP.Light] = 1;
      script(g, p, [Pad.A, 'Cast', Pad.B]);
      await ranOut(new U4Play(g).run());
      expect(p.log, `a party of ${size}`).not.toContain(word);
    }
    const { g, p } = party(2);
    Object.assign(g.s.members[1], { cls: 0, mp: 50 }); // two who could cast: the caster asked
    g.s.mixtures[SP.Light] = 1;
    script(g, p, [Pad.A, 'Cast', Pad.A, Pad.B, Pad.A, Pad.B, Pad.B]);
    await ranOut(new U4Play(g).run());
    expect(p.log.split(word)).toHaveLength(2); // once, though the caster was asked twice
  });

  it('Cast in a fight: B at the spells', async () => {
    const { g, p, view, said } = field([[8, 2]], 1);
    g.s.members[0].mp = 50;
    g.s.mixtures[SP.Light] = 1;
    script(g, p, [Pad.A, 'Cast', Pad.B]);
    await ranOut(fight(g, view));
    expect(said.join('\n')).not.toContain(g.data.exe.magic.lines.castSpell.trim());
    // A spell taken: named, once, before the spell's own name.
    const cast = field([[8, 2]], 1);
    cast.g.s.members[0].mp = 50;
    cast.g.s.mixtures[SP.Light] = 1;
    script(cast.g, cast.p, [Pad.A, 'Cast', `${cast.g.data.exe.spellNames[SP.Light]} x1`]);
    await ranOut(fight(cast.g, cast.view));
    const word = cast.g.data.exe.magic.lines.castSpell.trim();
    expect(cast.said.filter((t) => t.includes(word))).toHaveLength(1);
    expect(cast.said.findIndex((t) => t.includes(word))).toBeLessThan(
      cast.said.findIndex((t) => t.startsWith(`${cast.g.data.exe.spellNames[SP.Light]}!`)),
    );
  });

  it('Get chest asks no one, in Britannia and below: named, then its opener (fewerQuestions.test.ts)', async () => {
    const up = onChest(2);
    script(up.g, up.p, [Pad.A, 'Get chest']);
    await ranOut(new U4Play(up.g).run());
    expect(up.p.log).toMatch(/Get Chest![\s\S]*M\d opens\./);
    const below = inDungeon(DECEIT, 2);
    const s = below.g.s;
    [s.x, s.y, s.z, s.facing, s.flying] = [3, 3, 0, 1, 99];
    below.g.dungeon!.levels[0].fill(0);
    below.g.dungeon!.levels[0][3 * 8 + 3] = 0x40;
    below.g.options.input = 'controller';
    script(below.g, below.p, [Pad.A, 'Get chest']);
    await ranOut(new U4Play(below.g).run());
    expect(below.p.log).toContain(below.g.data.exe.dungeon.lines.getChest.trim());
    expect(below.p.log).toMatch(/M\d opens\./);
  });
});

describe('Get chest under Story: Who opens? first, then the Eighth', () => {
  /** A party of `size` in Story on Moonglow's own chest, an Eighth of Honor held (taking it would lose it). */
  function onTownChest(size: number): ReturnType<typeof party> {
    const it = party(size);
    const g = it.g;
    g.options.rules = 'story';
    g.s.karma.fill(50);
    g.s.karma[HONOR] = 0;
    [g.s.x, g.s.y] = g.data.exe.places[4];
    enter(g, () => {});
    for (let i = 0; i < 32; i++) g.monsters.movement[i] = 0;
    const at = g.town!.map.indexOf(CHEST);
    [g.s.x, g.s.y] = [at % 32, at >> 5];
    return it;
  }

  it('asks Who opens? (the keyboard’s G) before Lose an Eighth?, and B at it asks no Eighth', async () => {
    const asked = onTownChest(2);
    asked.g.options.input = 'letters';
    const seen = script(asked.g, asked.p, [0x47, 'M1', 'No']);
    await ranOut(new U4Play(asked.g).run());
    expect(titles(seen)).toEqual([asked.g.data.exe.dungeon.lines.whoOpens, 'Lose an Eighth?']);
    expect(asked.g.s.karma[HONOR]).toBe(0);
    const backed = onTownChest(2);
    backed.g.options.input = 'letters';
    const again = script(backed.g, backed.p, [0x47, Pad.B]);
    await ranOut(new U4Play(backed.g).run());
    expect(titles(again)).not.toContain('Lose an Eighth?');
    // The A menu's Steal chest asks no one: the Eighth alone.
    const menu = onTownChest(2);
    const fromA = script(menu.g, menu.p, [Pad.A, 'Steal chest', 'No']);
    await ranOut(new U4Play(menu.g).run());
    expect(titles(fromA)).toEqual(['Commands', 'Lose an Eighth?']);
    expect(menu.g.s.karma[HONOR]).toBe(0);
  });
});
